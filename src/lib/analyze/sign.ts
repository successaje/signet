import { getAddress, hexToString, isHex, type Address, type Hex } from "viem";
import { CHAINS, type ChainKey } from "../chains";
import type { TxRequest, TypedData } from "../classify";
import type { Change, Flag, Party, Permission, SignCase, Stat } from "../facts";
import { fmtNumber, fmtRelative, fmtToken, fmtUsd, isUnlimited, shortAddr, toNumber } from "../format";
import { erc20Abi, PERMIT2 } from "../known";
import type { Receipt } from "../monid";
import { client } from "../rpc";
import { decodeCall, type Decoded, type Grant, type Outflow } from "./calls";
import { caseId, isFlagged, priceTokens, profileParties, rpcStep, tokenMeta } from "./common";
import { decodeAuthorizations, decodeBatch, decodeDelegation } from "./eip7702";
import { checkRecipients } from "./lookalike";
import { decodeSafeExec, decodeSafeTx, isSafeExec } from "./safe";

type Stage = (text: string) => void;

/* ───────────────────────── typed data (EIP-712) ───────────────────────── */

export async function analyzeTypedData(data: TypedData, chain: ChainKey, signerHint?: string, stage: Stage = () => {}): Promise<SignCase> {
  const receipts: Receipt[] = [];
  const m = data.message as Record<string, unknown>;
  const domain = data.domain as Record<string, unknown>;
  const verifying = String(domain.verifyingContract ?? "").toLowerCase();
  const grants: Grant[] = [];
  const outflows: Outflow[] = [];
  const fields: { name: string; value: string }[] = [];
  const flags: Flag[] = [];
  let what = data.primaryType;
  let signer = signerHint ?? (str(m.owner) || str(m.holder) || str(m.offerer) || str(m.from)) ?? undefined;
  let headline: string | undefined;

  stage(`Decoding an EIP-712 ${data.primaryType} request`);
  const pt = data.primaryType;
  if (pt === "Permit" && "spender" in m && ("value" in m || "allowed" in m)) {
    const allowedDai = "allowed" in m;
    what = allowedDai ? "DAI-style permit" : "ERC-20 permit (EIP-2612)";
    grants.push({
      token: verifying,
      spender: str(m.spender)!,
      amount: allowedDai ? (m.allowed ? 2n ** 256n - 1n : 0n) : big(m.value),
      expiration: num(m.deadline ?? m.expiry),
      kindLabel: "Spend permission",
    });
  } else if (verifying === PERMIT2 && (pt === "PermitSingle" || pt === "PermitBatch")) {
    what = `Permit2 ${pt}`;
    const details = (pt === "PermitSingle" ? [m.details] : (m.details as unknown[])) as Record<string, unknown>[];
    for (const d of details)
      grants.push({ token: str(d.token)!, spender: str(m.spender)!, amount: big(d.amount), expiration: num(d.expiration), kindLabel: "Permit2 allowance" });
    fields.push({ name: "Signature valid until", value: fmtRelative(num(m.sigDeadline)) });
  } else if (verifying === PERMIT2 && pt.startsWith("Permit") && pt.includes("TransferFrom")) {
    what = `Permit2 ${pt}`;
    const permitted = (Array.isArray(m.permitted) ? m.permitted : [m.permitted]) as Record<string, unknown>[];
    for (const p of permitted)
      grants.push({ token: str(p.token)!, spender: str(m.spender)!, amount: big(p.amount), expiration: num(m.deadline), kindLabel: "One-time transfer" });
    flags.push({ severity: "info", title: "One-time transfer signature", detail: "The spender can pull these tokens once, immediately, without another prompt." });
  } else if (pt === "OrderComponents" && Array.isArray(m.offer)) {
    what = "Seaport order (marketplace listing)";
    const offerer = str(m.offerer)?.toLowerCase();
    signer = signer ?? offerer;
    let paidToOfferer = 0n;
    let paymentToken = "native";
    for (const o of m.offer as Record<string, unknown>[]) {
      const itemType = Number(o.itemType);
      if (itemType >= 2) outflows.push({ token: str(o.token)!.toLowerCase(), amount: null, tokenId: String(o.identifierOrCriteria) });
      else outflows.push({ token: itemType === 0 ? "native" : str(o.token)!.toLowerCase(), amount: big(o.startAmount) });
    }
    for (const c of m.consideration as Record<string, unknown>[]) {
      if (str(c.recipient)?.toLowerCase() === offerer && Number(c.itemType) <= 1) {
        paidToOfferer += big(c.startAmount);
        paymentToken = Number(c.itemType) === 0 ? "native" : str(c.token)!.toLowerCase();
      }
    }
    const nfts = outflows.filter((o) => o.amount === null).length;
    fields.push({ name: "Order expires", value: fmtRelative(num(m.endTime)) });
    fields.push({ name: "You receive", value: paidToOfferer === 0n ? "Nothing" : paymentToken === "native" ? fmtToken(paidToOfferer, 18, CHAINS[chain].nativeSymbol) : `${paidToOfferer} units of ${shortAddr(paymentToken)}` });
    if (nfts && paidToOfferer === 0n)
      flags.push({ severity: "critical", title: "You'd give your NFTs away for nothing", detail: `This listing hands over ${nfts} NFT${nfts === 1 ? "" : "s"} and pays you zero. It's the most common NFT drainer signature.` });
  } else if (pt === "Delegation" && str(m.delegate)) {
    const d = decodeDelegation(m);
    what = d.what;
    headline = d.headline;
    flags.push(...d.flags);
    fields.push(...d.fields);
  } else if (pt === "SafeTx" && str(m.to) && verifying) {
    // A Safe owner's approval of a multisig transaction. The assets at stake are the Safe's, not the owner's.
    const d = decodeSafeTx(verifying, {
      to: str(m.to)!,
      value: big(m.value),
      data: (str(m.data) ?? "0x") as Hex,
      operation: Number(m.operation ?? 0),
      gasPrice: big(m.gasPrice),
      gasToken: str(m.gasToken),
      refundReceiver: str(m.refundReceiver),
    });
    if (signer) fields.push({ name: "Signed by (Safe owner)", value: signer });
    signer = verifying;
    what = d.what;
    headline = d.headline;
    grants.push(...d.grants);
    outflows.push(...d.outflows);
    flags.push(...d.flags);
    fields.push(...d.fields);
    if (!d.understood)
      flags.push({ severity: "warn", title: "Signet can't fully decode the call inside", detail: "The Safe would call a contract Signet can't read. Only approve it if you know exactly what that call does." });
  } else {
    what = `${pt} (unrecognised type)`;
    flags.push({ severity: "warn", title: "Signet can't model this signature type", detail: "Read every field below and only sign if you trust the site that asked." });
  }

  // Raw fields, flattened, so nothing in the request is hidden.
  for (const [k, v] of Object.entries(m)) if (typeof v !== "object") fields.push({ name: k, value: String(v) });
  if (domain.name) fields.unshift({ name: "Requested by contract", value: `${domain.name}${verifying ? ` (${shortAddr(verifying)})` : ""}` });

  return assemble({ chain, format: "typed-data", what, signer, grants, outflows, fields, flags, receipts, stage, headline });
}

/* ───────────────────────── transaction requests ───────────────────────── */

export async function analyzeTxRequest(req: TxRequest, chain: ChainKey, stage: Stage = () => {}): Promise<SignCase> {
  const receipts: Receipt[] = [];
  const to = req.to.toLowerCase();
  const data = (req.data ?? "0x") as Hex;
  const value = req.value ? BigInt(req.value) : 0n;
  const grants: Grant[] = [];
  const outflows: Outflow[] = [];
  const flags: Flag[] = [];
  const fields: { name: string; value: string }[] = [{ name: "To", value: getAddress(to) }];
  stage("Decoding the transaction calldata");
  // A Safe's execTransaction is decoded down to the call the Safe itself would make.
  const safeCall = isSafeExec(data);
  const batch = req.calls?.length ? decodeBatch(req.calls) : null;
  let d: Decoded;
  try {
    d = batch ?? (safeCall ? decodeSafeExec(to, data) : decodeCall(to, data, value));
  } catch {
    d = decodeCall(to, data, value);
  }
  let what = d.what;
  let headline = d.headline;
  grants.push(...d.grants);
  outflows.push(...d.outflows);
  flags.push(...d.flags);
  fields.push(...d.fields);
  // A type-4 transaction also re-points the sender's address at a contract's code (EIP-7702).
  if (req.authorizations?.length) {
    const a = decodeAuthorizations(req.authorizations);
    flags.unshift(...a.flags);
    fields.unshift(...a.fields);
    what = data === "0x" && !batch ? a.what : `${a.what} + ${what}`;
    headline = a.headline ?? headline;
  }

  if (batch) fields.push({ name: "Simulation", value: "Not run: a batch runs as one unit in your wallet" });
  else if (req.from) {
    stage("Simulating the call against the latest block");
    const c = client(chain);
    try {
      await rpcStep(receipts, "eth_call (simulation)", () => c.call({ account: req.from as Address, to: to as Address, data, value }));
      fields.push({ name: "Simulation", value: "Would succeed at the latest block" });
    } catch (error) {
      const reason = error instanceof Error ? (error as { shortMessage?: string }).shortMessage ?? error.message : "reverted";
      fields.push({ name: "Simulation", value: `Would revert: ${reason.slice(0, 140)}` });
      if (safeCall)
        flags.push({ severity: "info", title: "Not executable yet", detail: "The simulation reverted. For a Safe this usually means not every owner signature is in yet." });
      else flags.push({ severity: "warn", title: "This transaction would fail", detail: "The simulation reverted, so you'd pay the network fee for nothing." });
    }
  }
  if (!d.understood && data !== "0x" && !batch)
    flags.push({ severity: "warn", title: "Signet can't fully decode this call", detail: `It calls ${what} on ${shortAddr(to)}. Only continue if you trust that contract.` });
  if (data.length > 2) fields.push({ name: "Calldata", value: `${data.slice(0, 66)}${data.length > 66 ? "…" : ""}` });
  if (grants.length && what.startsWith("Contract call")) what = "Approval";

  return assemble({ chain, format: "transaction", what, signer: safeCall ? to : req.from, grants, outflows, fields, flags, receipts, stage, callee: to, headline });
}

/* ───────────────────────── raw messages (personal_sign / eth_sign) ───────────────────────── */

export function analyzeMessage(message: string, chain: ChainKey, signer?: string): SignCase {
  const flags: Flag[] = [];
  const fields: { name: string; value: string }[] = [];
  let text = message;
  let blind = false;
  if (isHex(message)) {
    if (message.length === 66) blind = true;
    else {
      try {
        const decoded = hexToString(message as Hex);
        if (/^[\x09\x0a\x0d\x20-\x7e]*$/.test(decoded)) text = decoded;
        else blind = true;
      } catch {
        blind = true;
      }
    }
  }
  if (blind) {
    flags.push({
      severity: "critical",
      title: "Blind signature: you can't see what this authorises",
      detail: "A raw 32-byte hash can be a signed transaction or an order. Wallets warn about eth_sign for this reason. Don't sign it.",
    });
  } else {
    fields.push({ name: "Message", value: text.slice(0, 600) });
    if (/wants you to sign in with your ethereum account/i.test(text))
      flags.push({ severity: "info", title: "Sign-In with Ethereum", detail: "This proves you own the address. It can't move funds. Check the domain matches the site you're on." });
  }
  const level = blind ? "danger" : "safe";
  return {
    kind: "sign",
    id: caseId(),
    chain,
    chainName: CHAINS[chain].name,
    format: "message",
    what: blind ? "Blind hash signature (eth_sign)" : "Plain-text message",
    signer: signer ? party(signer) : null,
    summary: {
      level,
      headline: blind ? "Don't sign: this is a blind signature" : "A plain message: signing it can't move your funds",
      detail: blind ? "Nothing on screen tells you what the hash commits you to." : "It's text you can read. No approval or transfer is created.",
      stats: [
        { label: "Moves funds", value: blind ? "Unknown" : "No", tone: blind ? "bad" : "good" },
        { label: "Grants access", value: blind ? "Unknown" : "No", tone: blind ? "bad" : "good" },
      ],
    },
    permissions: [],
    changes: [],
    fields,
    flags,
    receipts: [{ source: "code", provider: "signet", endpoint: "message decode", ok: true, costUsd: 0, ms: 0 }],
  };
}

/* ───────────────────────── shared assembly ───────────────────────── */

async function assemble(ctx: {
  chain: ChainKey;
  format: SignCase["format"];
  what: string;
  signer?: string;
  grants: Grant[];
  outflows: Outflow[];
  fields: { name: string; value: string }[];
  flags: Flag[];
  receipts: Receipt[];
  stage: Stage;
  callee?: string;
  /** A decoder's own headline, for calls that aren't about tokens. A drainer headline still wins. */
  headline?: string;
}): Promise<SignCase> {
  const { chain, grants, outflows, flags, receipts } = ctx;
  const info = CHAINS[chain];
  const c = client(chain);
  const signer = ctx.signer ? getAddress(ctx.signer) : undefined;
  const fungible = [...new Set([...grants.filter((g) => g.amount !== null).map((g) => g.token.toLowerCase()), ...outflows.filter((o) => o.amount !== null && o.token !== "native").map((o) => o.token)])];
  const nftTokens = [...new Set([...grants.filter((g) => g.amount === null).map((g) => g.token.toLowerCase()), ...outflows.filter((o) => o.amount === null).map((o) => o.token)])];
  const spenders = [...new Set(grants.map((g) => g.spender.toLowerCase()))];

  ctx.stage("Profiling the spender and pricing tokens through Monid");
  const [meta, parties, prices, balances, nativeBal] = await Promise.all([
    tokenMeta(chain, [...fungible, ...nftTokens]),
    profileParties(chain, [...spenders, ...(ctx.callee ? [ctx.callee] : []), ...(signer ? [signer] : [])], receipts),
    priceTokens(chain, fungible, receipts, outflows.some((o) => o.token === "native")),
    signer && fungible.length
      ? rpcStep(receipts, "multicall balanceOf", () =>
          c.multicall({ allowFailure: true, contracts: fungible.map((t) => ({ address: t as Address, abi: erc20Abi, functionName: "balanceOf" as const, args: [signer] })) }),
        )
      : Promise.resolve([]),
    signer && outflows.some((o) => o.token === "native") ? c.getBalance({ address: signer }).catch(() => null) : Promise.resolve(null),
  ]);
  const balanceOf = new Map(fungible.map((t, i) => [t, balances[i]?.status === "success" ? (balances[i].result as bigint) : null]));

  // What the signer could lose: the spender's maximum take, capped by what the wallet holds today.
  const permissions: Permission[] = grants.map((g) => {
    const t = g.token.toLowerCase();
    const m = meta.get(t);
    const d = m?.decimals ?? 18;
    const spender = parties.get(g.spender.toLowerCase()) ?? party(g.spender);
    const unlimited = g.amount === null || isUnlimited(g.amount, d);
    const bal = balanceOf.get(t);
    // With no signer to read a balance from, an unlimited grant has no meaningful dollar figure: it's all of it.
    const take = g.amount === null || (unlimited && bal == null) ? null : bal == null ? g.amount : unlimited || g.amount > bal ? bal : g.amount;
    const price = prices.token.get(t);
    const worst = take == null || price == null ? null : toNumber(take, d) * price;
    return {
      spender,
      token: { address: getAddress(t), symbol: m?.symbol ?? shortAddr(t) },
      amountText: g.amount === null ? "Every NFT in the collection" : unlimited ? `Unlimited ${m?.symbol ?? ""}`.trim() : fmtToken(g.amount, d, m?.symbol),
      unlimited,
      expiresText: g.expiration ? fmtRelative(g.expiration) : g.amount === null ? "until revoked" : "never",
      worstCaseUsdText: g.amount === null ? "All NFTs in it" : unlimited && bal == null ? `all your ${m?.symbol ?? "tokens"}` : worst == null ? "Unpriced" : fmtUsd(worst),
      kindLabel: g.kindLabel,
    };
  });

  const changes: Change[] = [];
  for (const p of permissions) {
    const t = p.token.address.toLowerCase();
    const m = meta.get(t);
    const bal = balanceOf.get(t);
    if (bal == null || !m) continue;
    const g = grants.find((x) => x.token.toLowerCase() === t)!;
    const take = g.amount === null ? 0n : p.unlimited || g.amount > bal ? bal : g.amount;
    const price = prices.token.get(t);
    changes.push({
      symbol: m.symbol,
      name: m.name,
      direction: take > 0n ? "out" : "none",
      amountText: take > 0n ? `up to −${fmtToken(take, m.decimals, m.symbol)}` : "No change",
      usdText: price == null ? "" : fmtUsd(toNumber(take, m.decimals) * price),
      beforeText: fmtToken(bal, m.decimals, m.symbol),
      afterText: fmtToken(bal - take, m.decimals, m.symbol),
      share: bal === 0n ? 0 : Number((take * 1000n) / bal) / 1000,
    });
  }
  for (const o of outflows) {
    if (o.amount === null) {
      changes.push({ symbol: meta.get(o.token)?.symbol ?? "NFT", name: meta.get(o.token)?.name, direction: "out", amountText: `−1 NFT (#${o.tokenId})`, usdText: "" });
      continue;
    }
    const isNative = o.token === "native";
    const d = isNative ? 18 : (meta.get(o.token)?.decimals ?? 18);
    const sym = isNative ? info.nativeSymbol : (meta.get(o.token)?.symbol ?? shortAddr(o.token));
    const bal = isNative ? nativeBal : (balanceOf.get(o.token) ?? null);
    const price = isNative ? prices.native : prices.token.get(o.token);
    changes.push({
      symbol: sym,
      direction: "out",
      amountText: `−${fmtToken(o.amount, d, sym)}`,
      usdText: price == null ? "" : fmtUsd(toNumber(o.amount, d) * price),
      beforeText: bal == null ? undefined : fmtToken(bal, d, sym),
      afterText: bal == null ? undefined : fmtToken(bal > o.amount ? bal - o.amount : 0n, d, sym),
      share: bal ? Math.min(1, Number((o.amount * 1000n) / (bal || 1n)) / 1000) : undefined,
    });
  }

  for (const p of permissions) {
    if (p.spender.isContract === false || isFlagged(p.spender))
      flags.unshift({
        severity: "critical",
        title: `The spender is ${isFlagged(p.spender) ? "flagged as malicious" : "a plain wallet, not an app"}`,
        detail: `${p.spender.label} would be able to take ${p.amountText}. Real apps never ask you to approve a personal wallet. This is a drainer.`,
      });
    else if (!p.spender.known && p.unlimited)
      flags.push({ severity: "warn", title: `Unlimited access for an unrecognised contract`, detail: `${p.spender.label} could take ${p.token.symbol} from this wallet at any time until you revoke it.` });
  }

  // Address poisoning: does any recipient only look like an address the signer knows?
  const recipients = outflows.map((o) => o.to).filter((t): t is string => Boolean(t) && t !== ctx.callee);
  const look = await checkRecipients(chain, signer, recipients, receipts);
  flags.unshift(...look.flags.filter((f) => f.severity === "critical"));
  flags.push(...look.flags.filter((f) => f.severity !== "critical"));
  ctx.fields.push(...look.fields);
  if (look.suspect && !ctx.headline) ctx.headline = `Don't send: ${shortAddr(getAddress(look.suspect))} only looks like an address you know`;

  const critical = flags.some((f) => f.severity === "critical");
  const warn = flags.some((f) => f.severity === "warn");
  const level = critical ? "danger" : warn ? "caution" : "safe";
  const worstTotal = permissions.reduce((s, p) => s + (Number(p.worstCaseUsdText.replace(/[^0-9.]/g, "")) || 0), 0);
  const primary = permissions[0];
  const headline = ctx.headline && !(critical && primary)
    ? ctx.headline
    : critical
    ? primary
      ? `Don't sign: ${primary.spender.label} could take ${primary.worstCaseUsdText === "Unpriced" ? primary.amountText : primary.worstCaseUsdText}`
      : "Don't sign this"
    : primary
      ? `Lets ${primary.spender.label} spend ${primary.amountText}`
      : outflows.length
        ? `Sends ${changes.filter((x) => x.direction === "out").map((x) => x.amountText.replace("−", "")).join(" + ")}`
        : `${ctx.what}`;

  const stats: Stat[] = [
    { label: "Grants access", value: permissions.length ? `${fmtNumber(permissions.length, 0)} token${permissions.length === 1 ? "" : "s"}` : "No", tone: permissions.length ? "warn" : "good" },
    { label: "Worst case loss", value: permissions.some((p) => /^all /i.test(p.worstCaseUsdText)) ? "Everything it covers" : permissions.length ? fmtUsd(worstTotal) : changes.length ? changes.map((x) => x.usdText).filter(Boolean).join(" + ") || "—" : "$0", tone: critical ? "bad" : permissions.length ? "warn" : "good" },
    { label: "Expires", value: primary?.expiresText ?? "—", tone: primary?.expiresText === "never" ? "warn" : "neutral" },
  ];

  return {
    kind: "sign",
    id: caseId(),
    chain,
    chainName: info.name,
    format: ctx.format,
    what: ctx.what,
    signer: signer ? (parties.get(signer.toLowerCase()) ?? party(signer)) : null,
    summary: {
      level,
      headline,
      detail:
        ctx.format === "typed-data" && permissions.length
          ? "Signing moves nothing by itself. It hands out permission, which can be used later without asking you again."
          : critical
            ? "Everything above was decoded by Signet's code, not guessed."
            : "Decoded and checked against the latest block.",
      stats,
    },
    permissions,
    changes,
    fields: ctx.fields,
    flags,
    receipts,
  };
}

function party(address: string): Party {
  return { address: getAddress(address), label: shortAddr(getAddress(address)), isContract: null, known: false };
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v ? v : undefined;
}
function big(v: unknown): bigint {
  try {
    return BigInt(v as string | number);
  } catch {
    return 0n;
  }
}
function num(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

