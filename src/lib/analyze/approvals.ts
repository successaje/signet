import { decodeFunctionData, encodeFunctionData, getAddress, type Address, type Hex } from "viem";
import { CHAINS, type ChainKey } from "../chains";
import type { ApprovalRow, ApprovalsCase, Flag, Party, Risk, Stat } from "../facts";
import { fmtNumber, fmtRelative, fmtToken, fmtUsd, isUnlimited, shortAddr, toNumber } from "../format";
import { COMMON_TOKENS, erc20Abi, KNOWN_SPENDERS, nftAbi, PERMIT2, permit2Abi } from "../known";
import { monidEnabled, monidWalletHistory, type Receipt } from "../monid";
import { client } from "../rpc";
import { caseId, isFlagged, priceTokens, profileParties, rpcStep, tokenMeta } from "./common";

type Stage = (text: string) => void;

interface Candidate {
  kind: "erc20" | "nft" | "permit2";
  token: string;
  spender: string;
  txHash?: string;
  timestamp?: number;
}

const RISK_ORDER: Record<Risk, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export async function analyzeApprovals(owner: string, chain: ChainKey, stage: Stage = () => {}): Promise<ApprovalsCase> {
  const receipts: Receipt[] = [];
  const ownerAddr = getAddress(owner);
  const c = client(chain);
  const info = CHAINS[chain];

  // 1. Find every approval the wallet ever granted. Monid's Surf feed classifies approve
  //    transactions; code decodes each one's calldata to learn the token and spender.
  const candidates = new Map<string, Candidate>();
  let coverage = "";
  if (monidEnabled()) {
    stage("Reading wallet history through Monid");
    const history = await monidWalletHistory(ownerAddr, info.surf, receipts);
    const approves = (history ?? []).filter((h) => h.tx_type === "approve").slice(0, 80);
    if (history) coverage = `Approvals found in the wallet's last ${history.length} transactions (Monid · Surf).`;
    if (approves.length) {
      stage(`Decoding ${approves.length} approval transactions`);
      const txs = await rpcStep(receipts, "eth_getTransactionByHash", () =>
        Promise.all(approves.map((h) => c.getTransaction({ hash: h.tx_hash as Hex }).catch(() => null))),
      );
      txs.forEach((tx, i) => {
        if (!tx?.to) return;
        for (const cand of decodeApproval(tx.to, tx.input)) {
          const key = `${cand.kind}:${cand.token}:${cand.spender}`;
          if (!candidates.has(key)) candidates.set(key, { ...cand, txHash: approves[i].tx_hash, timestamp: approves[i].timestamp });
        }
      });
    }
  }
  if (!coverage) {
    // No indexer: check the chain's most-used tokens against well-known spenders.
    coverage = "Quick scan: common tokens checked against well-known spenders. Add a Monid key for the full history.";
  }
  stage("Checking popular tokens against well-known spenders");
  for (const token of COMMON_TOKENS[chain]) {
    for (const spender of Object.keys(KNOWN_SPENDERS)) {
      const key = `erc20:${token.toLowerCase()}:${spender}`;
      if (!candidates.has(key)) candidates.set(key, { kind: "erc20", token: token.toLowerCase(), spender });
    }
  }

  // 2. Read what is live right now, from the chain itself.
  stage("Reading live allowances on-chain");
  const list = [...candidates.values()];
  const reads = await rpcStep(receipts, "multicall allowance / isApprovedForAll", () =>
    c.multicall({
      allowFailure: true,
      contracts: list.map((cand) =>
        cand.kind === "erc20"
          ? { address: cand.token as Address, abi: erc20Abi, functionName: "allowance" as const, args: [ownerAddr, cand.spender as Address] }
          : cand.kind === "nft"
            ? { address: cand.token as Address, abi: nftAbi, functionName: "isApprovedForAll" as const, args: [ownerAddr, cand.spender as Address] }
            : { address: PERMIT2 as Address, abi: permit2Abi, functionName: "allowance" as const, args: [ownerAddr, cand.token as Address, cand.spender as Address] },
      ),
    }),
  );

  const now = Date.now() / 1000;
  const live: { cand: Candidate; amount: bigint; expiration?: number }[] = [];
  let revokedCount = 0;
  list.forEach((cand, i) => {
    const r = reads[i];
    if (r?.status !== "success") return;
    if (cand.kind === "erc20") {
      const amount = r.result as bigint;
      if (amount > 0n) live.push({ cand, amount });
      else if (cand.txHash) revokedCount++;
    } else if (cand.kind === "nft") {
      if (r.result === true) live.push({ cand, amount: 1n });
      else if (cand.txHash) revokedCount++;
    } else {
      const [amount, expiration] = r.result as readonly [bigint, number, number];
      if (amount > 0n && Number(expiration) > now) live.push({ cand, amount, expiration: Number(expiration) });
      else if (cand.txHash) revokedCount++;
    }
  });

  // 3. Context for every live approval: token, balance, price, and who the spender is.
  stage(`Profiling ${live.length} live approvals`);
  const tokens = [...new Set(live.map((l) => l.cand.token))];
  const [meta, parties, balances, prices] = await Promise.all([
    tokenMeta(chain, tokens),
    profileParties(chain, live.map((l) => l.cand.spender), receipts),
    rpcStep(receipts, "multicall balanceOf", () =>
      c.multicall({
        allowFailure: true,
        contracts: tokens.map((t) => ({ address: t as Address, abi: erc20Abi, functionName: "balanceOf" as const, args: [ownerAddr] })),
      }),
    ),
    (stage("Pricing tokens through Monid · DefiLlama"), priceTokens(chain, tokens, receipts)),
  ]);
  const balanceOf = new Map(tokens.map((t, i) => [t, balances[i]?.status === "success" ? (balances[i].result as bigint) : 0n]));

  stage("Scoring risk");
  const rows: ApprovalRow[] = live.map(({ cand, amount, expiration }) => {
    const m = meta.get(cand.token) ?? { address: getAddress(cand.token), symbol: shortAddr(cand.token), name: "Unknown token", decimals: 18 };
    const spender = parties.get(cand.spender.toLowerCase())!;
    const balance = balanceOf.get(cand.token) ?? 0n;
    const price = prices.token.get(cand.token) ?? null;
    const unlimited = cand.kind === "nft" ? true : isUnlimited(amount, m.decimals);
    const exposed = cand.kind === "nft" ? 0n : unlimited || amount > balance ? balance : amount;
    const valueAtRiskUsd = cand.kind === "nft" || price == null ? 0 : toNumber(exposed, m.decimals) * price;
    const { risk, reasons } = scoreApproval(cand.kind, spender, unlimited, valueAtRiskUsd);
    return {
      id: `${cand.kind}-${cand.token.slice(2, 8)}-${cand.spender.slice(2, 8)}`,
      kind: cand.kind,
      token: { address: m.address, symbol: m.symbol, name: m.name, decimals: m.decimals },
      spender,
      allowanceText: cand.kind === "nft" ? "Every NFT in the collection" : unlimited ? "Unlimited" : fmtToken(amount, m.decimals, m.symbol),
      unlimited,
      balanceText: cand.kind === "nft" ? "—" : fmtToken(balance, m.decimals, m.symbol),
      valueAtRiskUsd,
      valueAtRiskText: cand.kind === "nft" ? "NFTs" : price == null ? "Unpriced" : fmtUsd(valueAtRiskUsd),
      expiresText: expiration ? fmtRelative(expiration) : undefined,
      risk,
      reasons,
      txHash: cand.txHash,
      lastSeen: cand.timestamp,
      lastSeenText: cand.timestamp ? fmtRelative(cand.timestamp) : undefined,
      revoke: revokeCall(cand, info.chain.id, m.symbol, spender.label),
    };
  });
  rows.sort((a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk] || b.valueAtRiskUsd - a.valueAtRiskUsd);

  const ownerParty: Party = { address: ownerAddr, label: shortAddr(ownerAddr), isContract: false, known: false };
  return {
    kind: "approvals",
    id: caseId(),
    chain,
    chainName: info.name,
    owner: ownerParty,
    summary: summarize(rows, revokedCount),
    rows,
    flags: approvalFlags(rows),
    coverage,
    receipts,
  };
}

/** Token and spender from an approval transaction's calldata. Code, not a guess. */
export function decodeApproval(to: string, input: Hex): Omit<Candidate, "txHash" | "timestamp">[] {
  const target = to.toLowerCase();
  try {
    if (target === PERMIT2) {
      const d = decodeFunctionData({ abi: permit2Abi, data: input });
      if (d.functionName === "approve") return [{ kind: "permit2", token: (d.args[0] as string).toLowerCase(), spender: (d.args[1] as string).toLowerCase() }];
      return [];
    }
    const sel = input.slice(0, 10);
    if (sel === "0xa22cb465") {
      const d = decodeFunctionData({ abi: nftAbi, data: input });
      if (d.functionName === "setApprovalForAll" && d.args[1]) return [{ kind: "nft", token: target, spender: (d.args[0] as string).toLowerCase() }];
      return [];
    }
    const d = decodeFunctionData({ abi: erc20Abi, data: input });
    if (d.functionName === "approve" || d.functionName === "increaseAllowance")
      return [{ kind: "erc20", token: target, spender: (d.args[0] as string).toLowerCase() }];
    if (d.functionName === "permit") return [{ kind: "erc20", token: target, spender: (d.args[1] as string).toLowerCase() }];
  } catch {
    // Not an approval we can decode.
  }
  return [];
}

export function scoreApproval(
  kind: Candidate["kind"],
  spender: Party,
  unlimited: boolean,
  valueAtRiskUsd: number,
): { risk: Risk; reasons: string[] } {
  const reasons: string[] = [];
  if (isFlagged(spender)) {
    reasons.push("The spender is labelled as malicious.");
    return { risk: "critical", reasons };
  }
  if (spender.isContract === false) {
    reasons.push("The spender is an ordinary wallet, not a contract. This is how drainers collect approvals.");
    return { risk: "critical", reasons };
  }
  if (!spender.known) {
    reasons.push("Signet doesn't recognise this contract.");
    if (kind === "nft") {
      reasons.push("It can move every NFT in the collection.");
      return { risk: "high", reasons };
    }
    if (unlimited) {
      reasons.push("The allowance is unlimited.");
      return { risk: valueAtRiskUsd > 0 ? "high" : "medium", reasons };
    }
    return { risk: "medium", reasons };
  }
  reasons.push(`Recognised as ${spender.name}.`);
  if (unlimited && valueAtRiskUsd >= 1000) {
    reasons.push("Unlimited, and it covers a large balance. Lower it if you don't use it often.");
    return { risk: "medium", reasons };
  }
  if (unlimited) reasons.push("Unlimited, but the spender is a known protocol.");
  return { risk: "low", reasons };
}

function revokeCall(cand: Candidate, chainId: number, symbol: string, spenderLabel: string) {
  if (cand.kind === "nft") {
    return {
      chainId,
      to: getAddress(cand.token),
      data: encodeFunctionData({ abi: nftAbi, functionName: "setApprovalForAll", args: [cand.spender as Address, false] }),
      label: `Revoke ${spenderLabel} on ${symbol}`,
    };
  }
  if (cand.kind === "permit2") {
    return {
      chainId,
      to: getAddress(PERMIT2),
      data: encodeFunctionData({ abi: permit2Abi, functionName: "lockdown", args: [[{ token: cand.token as Address, spender: cand.spender as Address }]] }),
      label: `Revoke ${spenderLabel}'s Permit2 access to ${symbol}`,
    };
  }
  return {
    chainId,
    to: getAddress(cand.token),
    data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [cand.spender as Address, 0n] }),
    label: `Revoke ${spenderLabel} on ${symbol}`,
  };
}

function summarize(rows: ApprovalRow[], revokedCount: number) {
  const critical = rows.filter((r) => r.risk === "critical");
  const high = rows.filter((r) => r.risk === "high");
  const risky = [...critical, ...high];
  const unlimited = rows.filter((r) => r.unlimited).length;
  const exposedUsd = risky.reduce((s, r) => s + r.valueAtRiskUsd, 0);
  const totalUsd = rows.reduce((s, r) => s + r.valueAtRiskUsd, 0);
  const level = critical.length ? "danger" : high.length ? "caution" : "safe";

  let headline: string;
  if (rows.length === 0) headline = "No live approvals found";
  else if (critical.length)
    headline = `${critical.length} approval${critical.length === 1 ? "" : "s"} could drain ${fmtUsd(critical.reduce((s, r) => s + r.valueAtRiskUsd, 0))} right now`;
  else if (high.length) headline = `${high.length} approval${high.length === 1 ? "" : "s"} to unrecognised contracts`;
  else headline = `${rows.length} live approval${rows.length === 1 ? "" : "s"}, all to known protocols`;

  const detail =
    rows.length === 0
      ? "Nothing can move this wallet's tokens without a new signature."
      : risky.length
        ? `Revoking ${risky.length === 1 ? "it" : "them"} costs one transaction each and protects ${fmtUsd(exposedUsd)}.`
        : "Nothing urgent. Unlimited approvals are still worth trimming over time.";

  const stats: Stat[] = [
    { label: "Live approvals", value: fmtNumber(rows.length, 0) },
    { label: "Unlimited", value: fmtNumber(unlimited, 0), tone: unlimited ? "warn" : "good" },
    { label: "Critical or high", value: fmtNumber(risky.length, 0), tone: risky.length ? "bad" : "good" },
    { label: "Exposed to risky spenders", value: fmtUsd(exposedUsd), tone: exposedUsd > 0 ? "bad" : "good", hint: `${fmtUsd(totalUsd)} across all approvals` },
  ];
  if (revokedCount) stats.push({ label: "Already revoked", value: fmtNumber(revokedCount, 0), tone: "good" });
  return { level, headline, detail, stats } as ApprovalsCase["summary"];
}

function approvalFlags(rows: ApprovalRow[]): Flag[] {
  const flags: Flag[] = [];
  const eoa = rows.filter((r) => r.spender.isContract === false);
  if (eoa.length)
    flags.push({
      severity: "critical",
      title: "Approvals to plain wallets",
      detail: `${eoa.map((r) => r.token.symbol).join(", ")} can be moved by an address with no contract code. Legitimate apps don't ask for this.`,
    });
  const nft = rows.filter((r) => r.kind === "nft" && !r.spender.known);
  if (nft.length)
    flags.push({
      severity: "warn",
      title: "Collection-wide NFT access",
      detail: `${nft.length} unrecognised operator${nft.length === 1 ? "" : "s"} can move every NFT in ${nft.map((r) => r.token.symbol).join(", ")}.`,
    });
  const bigKnown = rows.filter((r) => r.spender.known && r.unlimited && r.valueAtRiskUsd >= 1000);
  if (bigKnown.length)
    flags.push({
      severity: "info",
      title: "Large unlimited approvals to known apps",
      detail: "These are legitimate, but if that app is ever exploited, the whole balance is exposed.",
    });
  return flags;
}
