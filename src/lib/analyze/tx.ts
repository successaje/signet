import { decodeEventLog, getAddress, parseAbi, zeroAddress, type Address, type Hex, type Log } from "viem";
import { CHAINS, traceUrl, type ChainKey } from "../chains";
import type { Change, Flag, FlowEdge, FlowNode, Party, TxCase } from "../facts";
import { fmtDate, fmtNumber, fmtToken, fmtUsd, isUnlimited, shortAddr, toNumber } from "../format";
import { eventsAbi, KNOWN_SELECTORS } from "../known";
import { checkRecipients } from "./lookalike";
import { monidRun, type Receipt } from "../monid";
import { client } from "../rpc";
import { caseId, isFlagged, priceTokens, profileParties, rpcStep, tokenMeta } from "./common";

type Stage = (text: string) => void;

interface Movement {
  kind: "native" | "erc20" | "nft";
  token: string;
  from: string;
  to: string;
  amount: bigint;
  tokenId?: bigint;
}

interface ApprovalEvent {
  token: string;
  owner: string;
  spender: string;
  amount: bigint | null;
  all?: boolean;
}

const WETH_LIKE = new Set([
  "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  "0x4200000000000000000000000000000000000006",
  "0x82af49447d8a07e3bd95bd0d56f35241523fbab1",
  "0x7ceb23fd6bc0add59e62ac25578270cff1b9f619",
]);

export async function analyzeTx(hash: string, chain: ChainKey, perspective?: string, stage: Stage = () => {}): Promise<TxCase> {
  const receipts: Receipt[] = [];
  const c = client(chain);
  const info = CHAINS[chain];

  stage(`Fetching the transaction from ${info.name}`);
  const [tx, receipt] = await rpcStep(receipts, "eth_getTransaction + receipt", () =>
    Promise.all([c.getTransaction({ hash: hash as Hex }), c.getTransactionReceipt({ hash: hash as Hex })]),
  );
  const block = await rpcStep(receipts, "eth_getBlockByNumber", () => c.getBlock({ blockNumber: receipt.blockNumber }));
  // Surf (via Monid) attaches entity labels to the sender and recipient.
  const surfTx = monidRun<{ data?: { from_label?: { entity_name?: string }; to_label?: { entity_name?: string } } }>(
    "surf",
    "/onchain/tx",
    { queryParams: { hash, chain: info.surf, include: "labels" } },
    receipts,
    8_000,
  );

  stage(`Decoding ${receipt.logs.length} event logs`);
  const movements: Movement[] = [];
  const approvals: ApprovalEvent[] = [];
  if (tx.value > 0n && tx.to) movements.push({ kind: "native", token: "native", from: tx.from, to: tx.to, amount: tx.value });
  for (const log of receipt.logs) decodeLog(log, movements, approvals);
  // ETH sent by contracts (a router paying out a swap, a refund) leaves no log: read it from the call trace.
  stage("Tracing internal ETH transfers");
  const internal = await internalTransfers(chain, hash, receipts);
  if (internal) movements.push(...internal);

  const focus = (perspective ?? tx.from).toLowerCase();
  const tokens = [...new Set([...movements.filter((m) => m.kind !== "native").map((m) => m.token), ...approvals.map((a) => a.token)])];
  const addresses = [...new Set([tx.from, tx.to ?? zeroAddress, ...movements.flatMap((m) => [m.from, m.to]), ...approvals.map((a) => a.spender)])]
    .map((a) => a.toLowerCase())
    .filter((a) => a !== zeroAddress);

  stage("Identifying every address and token");
  const [meta, parties, prices, labels] = await Promise.all([
    tokenMeta(chain, tokens),
    profileParties(chain, addresses, receipts),
    (stage("Pricing through Monid · DefiLlama"), priceTokens(chain, tokens.filter((t) => movements.some((m) => m.token === t && m.kind === "erc20")), receipts, true)),
    surfTx,
  ]);
  const fromName = labels?.data?.from_label?.entity_name;
  const toName = labels?.data?.to_label?.entity_name;
  if (fromName) parties.get(tx.from.toLowerCase())!.name ??= fromName;
  if (toName && tx.to) parties.get(tx.to.toLowerCase())!.name ??= toName;
  const tags = await namePools(chain, parties, receipts);
  for (const [addr, p] of parties)
    if (WETH_LIKE.has(addr)) {
      p.name = "WETH contract";
      tags.set(addr, "Wrap / unwrap");
      p.label = p.name;
    }

  const usdOf = (m: Movement): number | null => {
    if (m.kind === "nft") return null;
    if (m.kind === "native") return prices.native == null ? null : toNumber(m.amount, 18) * prices.native;
    const p = prices.token.get(m.token);
    const d = meta.get(m.token)?.decimals ?? 18;
    return p == null ? null : toNumber(m.amount, d) * p;
  };
  const symbolOf = (m: Movement) => (m.kind === "native" ? info.nativeSymbol : (meta.get(m.token)?.symbol ?? shortAddr(m.token)));
  const amountText = (m: Movement) =>
    m.kind === "nft"
      ? `#${m.tokenId?.toString() ?? "?"}`
      : m.kind === "native"
        ? fmtToken(m.amount, 18, info.nativeSymbol)
        : fmtToken(m.amount, meta.get(m.token)?.decimals ?? 18, symbolOf(m));

  // Flow graph: one node per address, one edge per movement.
  const nodeOf = new Map<string, FlowNode>();
  const node = (addr: string): FlowNode => {
    const a = addr.toLowerCase();
    let n = nodeOf.get(a);
    if (!n) {
      const p = parties.get(a);
      const role: FlowNode["role"] =
        a === zeroAddress ? "mint" : a === focus ? "focus" : a === "0x000000000000000000000000000000000000dead" ? "burn" : p?.isContract ? "contract" : "wallet";
      n = {
        id: `n${nodeOf.size}`,
        address: a === zeroAddress ? zeroAddress : getAddress(a),
        label: a === focus ? "You" : a === zeroAddress ? "Minted / burned" : (p?.name ?? shortAddr(getAddress(a))),
        role,
        tag: tags.get(a),
      };
      nodeOf.set(a, n);
    }
    return n;
  };
  node(focus);
  const edges: FlowEdge[] = movements.map((m) => {
    const usd = usdOf(m);
    return { from: node(m.from).id, to: node(m.to).id, symbol: symbolOf(m), amountText: amountText(m), usd, usdText: usd == null ? "" : fmtUsd(usd), kind: m.kind };
  });

  // Net change per asset for one address. WETH and ETH stay separate lines.
  const netChanges = (who: string, owner?: string): Change[] => {
    const net = new Map<string, { m: Movement; delta: bigint; nftOut: number; nftIn: number }>();
    for (const m of movements) {
      const key = m.kind === "nft" ? `nft:${m.token}` : m.token;
      const entry = net.get(key) ?? { m, delta: 0n, nftOut: 0, nftIn: 0 };
      if (m.from.toLowerCase() === who) {
        if (m.kind === "nft") entry.nftOut++;
        else entry.delta -= m.amount;
      }
      if (m.to.toLowerCase() === who) {
        if (m.kind === "nft") entry.nftIn++;
        else entry.delta += m.amount;
      }
      net.set(key, entry);
    }
    const out: Change[] = [];
    for (const { m, delta, nftIn, nftOut } of net.values()) {
      if (m.kind === "nft") {
        const n = nftIn - nftOut;
        if (n !== 0)
          out.push({ symbol: symbolOf(m), name: meta.get(m.token)?.name, direction: n > 0 ? "in" : "out", amountText: `${n > 0 ? "+" : "−"}${Math.abs(n)} NFT`, usdText: "", owner });
        continue;
      }
      if (delta === 0n) continue;
      const abs = delta < 0n ? -delta : delta;
      const usd = usdOf({ ...m, amount: abs });
      out.push({
        symbol: symbolOf(m),
        name: m.kind === "native" ? info.nativeSymbol : meta.get(m.token)?.name,
        direction: delta > 0n ? "in" : "out",
        amountText: `${delta > 0n ? "+" : "−"}${amountText({ ...m, amount: abs })}`,
        usdText: usd == null ? "" : fmtUsd(usd),
        owner,
      });
    }
    return out;
  };

  let changes = netChanges(focus);
  // A wallet that only pays gas to its own contract (bots, smart accounts, batchers): the contract is
  // where the assets moved, so show its balances instead of an empty list.
  let actor: Party | null = null;
  if (!changes.length && !perspective && tx.to) {
    const contract = parties.get(tx.to.toLowerCase());
    const theirs = contract?.isContract ? netChanges(tx.to.toLowerCase(), contract.label) : [];
    if (theirs.length) {
      changes = theirs;
      actor = contract!;
    }
  }
  // Assets that ended up with someone else, e.g. swap proceeds sent to another wallet.
  const sentOut = new Set(changes.filter((c) => c.direction === "out").map((c) => c.symbol));
  const elsewhere = [...nodeOf.keys()]
    .filter((a) => a !== focus && a !== zeroAddress && a !== actor?.address.toLowerCase() && parties.get(a)?.isContract === false)
    .map((a) => ({ party: parties.get(a)!, ins: netChanges(a).filter((c) => c.direction === "in" && !sentOut.has(c.symbol)) }))
    .filter((x) => x.ins.length);

  const fee = receipt.gasUsed * (receipt.effectiveGasPrice ?? 0n);
  const feeUsd = prices.native == null ? null : toNumber(fee, 18) * prices.native;
  const selector = tx.input.slice(0, 10);
  const method = KNOWN_SELECTORS[tx.input === "0x" ? "0x" : selector] ?? (await lookupSelector(selector));
  const status = receipt.status === "success" ? "success" : "reverted";
  const from = parties.get(tx.from.toLowerCase())!;
  const to = tx.to ? (parties.get(tx.to.toLowerCase()) ?? null) : null;

  const flags = txFlags({ status, changes, approvals, parties, meta, focus, to });
  // Address poisoning, after the fact: did the focus wallet pay an address that only looks familiar?
  const paid = [...new Set(movements.filter((m) => m.from.toLowerCase() === focus && parties.get(m.to.toLowerCase())?.isContract === false).map((m) => m.to.toLowerCase()))];
  const look = await checkRecipients(chain, focus, paid, receipts);
  flags.unshift(...look.flags.filter((f) => f.severity === "critical"));
  flags.push(...look.flags.filter((f) => f.severity !== "critical" && f.severity !== "info"));
  const outs = changes.filter((x) => x.direction === "out");
  const ins = changes.filter((x) => x.direction === "in");
  const level = flags.some((f) => f.severity === "critical") ? "danger" : flags.some((f) => f.severity === "warn") ? "caution" : "safe";
  const headline = headlineFor(status, outs, ins, approvals, method, to, actor, elsewhere[0]);
  if (!internal && outs.length && !ins.length)
    flags.push({
      severity: "info",
      title: "Internal ETH transfers weren't checked",
      detail: "The call trace wasn't available, so ETH a contract may have paid back isn't shown. Check the explorer link before assuming nothing came back.",
    });
  if (from.delegate)
    flags.push({
      severity: "info",
      title: "The sender is a 7702 smart account",
      detail: `${from.label} is an ordinary wallet whose code points to ${from.delegate.name ?? shortAddr(from.delegate.address)} (EIP-7702). Its own key still signs, and this transaction was signed with it.`,
    });
  if (actor)
    flags.push({
      severity: "info",
      title: "The wallet acted through its own contract",
      detail: `${from.label} only paid the fee. The assets moved in and out of ${actor.label}, so the balances shown are that contract's.`,
    });

  return {
    kind: "tx",
    id: caseId(),
    chain,
    chainName: info.name,
    hash,
    explorerUrl: `${info.explorer}/tx/${hash}`,
    from,
    to,
    method,
    status,
    timeText: fmtDate(Number(block.timestamp)),
    feeText: `${fmtToken(fee, 18, info.nativeSymbol)}${feeUsd == null ? "" : ` (${fmtUsd(feeUsd)})`}`,
    summary: {
      level,
      headline,
      // "execute (Universal Router) on Uniswap Universal Router v2" says the contract twice: drop the hint once it's named.
      detail: `${
        tx.input === "0x" && to ? `${from.label} sent a plain transfer to ${to.label}` : `${from.label} called ${to?.name ? method.replace(/\s*\(.*\)$/, "") : method} on ${to?.label ?? "a new contract"}`
      } · ${fmtDate(Number(block.timestamp))}`,
      stats: [
        { label: "Status", value: status === "success" ? "Succeeded" : "Reverted", tone: status === "success" ? "good" : "bad" },
        { label: "Assets moved", value: fmtNumber(movements.length, 0) },
        { label: "Addresses involved", value: fmtNumber(nodeOf.size, 0) },
        { label: "Network fee", value: feeUsd == null ? fmtToken(fee, 18, info.nativeSymbol) : fmtUsd(feeUsd) },
      ],
    },
    flow: { nodes: [...nodeOf.values()], edges },
    changes,
    flags,
    receipts,
  };
}

function decodeLog(log: Log, movements: Movement[], approvals: ApprovalEvent[]) {
  const token = log.address.toLowerCase();
  try {
    const ev = decodeEventLog({ abi: eventsAbi, data: log.data, topics: log.topics, strict: false });
    switch (ev.eventName) {
      case "Transfer": {
        const a = ev.args as { from: string; to: string; value?: bigint };
        // ERC-721 Transfer has the token id as a third indexed topic and no data.
        if (log.topics.length === 4) movements.push({ kind: "nft", token, from: a.from, to: a.to, amount: 1n, tokenId: BigInt(log.topics[3]!) });
        else if (a.value != null) movements.push({ kind: "erc20", token, from: a.from, to: a.to, amount: a.value });
        break;
      }
      case "TransferSingle": {
        const a = ev.args as { from: string; to: string; id: bigint; value: bigint };
        movements.push({ kind: "nft", token, from: a.from, to: a.to, amount: a.value, tokenId: a.id });
        break;
      }
      case "TransferBatch": {
        const a = ev.args as { from: string; to: string; ids: bigint[]; values: bigint[] };
        a.ids.forEach((id, i) => movements.push({ kind: "nft", token, from: a.from, to: a.to, amount: a.values[i] ?? 1n, tokenId: id }));
        break;
      }
      case "Approval": {
        const a = ev.args as { owner: string; spender: string; value?: bigint };
        if (log.topics.length === 3) approvals.push({ token, owner: a.owner, spender: a.spender, amount: a.value ?? null });
        break;
      }
      case "ApprovalForAll": {
        const a = ev.args as { owner: string; operator: string; approved: boolean };
        if (a.approved) approvals.push({ token, owner: a.owner, spender: a.operator, amount: null, all: true });
        break;
      }
      case "Deposit":
      case "Withdrawal":
        // WETH wrap/unwrap: WETH goes to (or comes from) the WETH contract itself; the ETH side is the
        // tx value or an internal call from the trace, so the diagram reads WETH in, ETH out.
        if (WETH_LIKE.has(token)) {
          const a = ev.args as { dst?: string; src?: string; wad: bigint };
          if (ev.eventName === "Deposit") movements.push({ kind: "erc20", token, from: token, to: a.dst!, amount: a.wad });
          else movements.push({ kind: "erc20", token, from: a.src!, to: token, amount: a.wad });
        }
        break;
    }
  } catch {
    // An event Signet doesn't model.
  }
}

const poolAbi = parseAbi(["function token0() view returns (address)", "function token1() view returns (address)", "function factory() view returns (address)"]);

/** Factories whose pools get the protocol's name; any other pair contract is just "A / B pool". */
const POOL_FACTORIES: Record<string, string> = {
  "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f": "Uniswap V2",
  "0x1f98431c8ad98523631ae4a59f267346ea31f984": "Uniswap V3",
  "0xc0aee478e3658e2610c5f7a4a2e1777ce9e4f2ac": "SushiSwap",
  "0x8909dc15e40173ff4699343b6eb8132c65e18ec6": "Uniswap V2",
  "0x33128a8fc17869897dce68ed026d694621f6fdfd": "Uniswap V3",
};

/**
 * Names unnamed contracts that are AMM pairs from their two tokens ("USDC / WETH pool"), and returns
 * the protocol, when the factory is a known one, as a tag for the diagram ("Uniswap V3").
 */
async function namePools(chain: ChainKey, parties: Map<string, Party>, receipts: Receipt[]): Promise<Map<string, string>> {
  const tags = new Map<string, string>();
  const unnamed = [...parties.entries()].filter(([, p]) => p.isContract && !p.name).map(([a]) => a);
  if (!unnamed.length) return tags;
  const c = client(chain);
  const calls = unnamed.flatMap((a) => (["token0", "token1", "factory"] as const).map((functionName) => ({ address: a as Address, abi: poolAbi, functionName })));
  const res = await rpcStep(receipts, "pool token0 / token1 / factory", () => c.multicall({ contracts: calls, allowFailure: true })).catch(() => []);
  const pools = unnamed
    .map((a, i) => ({ a, t0: res[i * 3], t1: res[i * 3 + 1], f: res[i * 3 + 2] }))
    .filter((x) => x.t0?.status === "success" && x.t1?.status === "success")
    .map((x) => ({ a: x.a, t0: String(x.t0!.result).toLowerCase(), t1: String(x.t1!.result).toLowerCase(), f: x.f?.status === "success" ? String(x.f.result).toLowerCase() : "" }));
  if (!pools.length) return tags;
  const meta = await tokenMeta(chain, pools.flatMap((p) => [p.t0, p.t1])).catch(() => new Map());
  for (const p of pools) {
    const pair = `${meta.get(p.t0)?.symbol ?? shortAddr(p.t0)} / ${meta.get(p.t1)?.symbol ?? shortAddr(p.t1)}`;
    const party = parties.get(p.a)!;
    party.name = `${pair} pool`;
    party.label = party.name;
    tags.set(p.a, POOL_FACTORIES[p.f] ?? "Pool");
  }
  return tags;
}

interface CallFrame {
  from: string;
  to?: string;
  value?: string;
  type?: string;
  error?: string;
  calls?: CallFrame[];
}

/** Native transfers made inside the transaction, from a callTracer trace. Null if the trace isn't available. */
async function internalTransfers(chain: ChainKey, hash: string, receipts: Receipt[]): Promise<Movement[] | null> {
  const started = Date.now();
  const receipt: Receipt = { source: "rpc", provider: "rpc", endpoint: "debug_traceTransaction (callTracer)", ok: false, costUsd: 0, ms: 0 };
  receipts.push(receipt);
  try {
    let trace: CallFrame | undefined;
    // Free trace endpoints drop the odd request: try twice before giving up.
    for (let attempt = 0; attempt < 2 && !trace; attempt++) {
      trace = await fetch(traceUrl(chain), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "debug_traceTransaction", params: [hash, { tracer: "callTracer" }] }),
        signal: AbortSignal.timeout(6_000),
      })
        .then((r) => r.json() as Promise<{ result?: CallFrame }>)
        .then((j) => j.result)
        .catch(() => undefined);
    }
    if (!trace) return null;
    receipt.ok = true;
    const out: Movement[] = [];
    // The top frame's value is tx.value, already counted. Reverted frames moved nothing.
    const walk = (f: CallFrame) => {
      for (const c of f.calls ?? []) {
        if (c.error) continue;
        const v = c.value ? BigInt(c.value) : 0n;
        if (v > 0n && c.to && (c.type === "CALL" || c.type === "CALLCODE" || c.type === undefined))
          out.push({ kind: "native", token: "native", from: c.from, to: c.to, amount: v });
        walk(c);
      }
    };
    walk(trace);
    return out;
  } catch {
    return null;
  } finally {
    receipt.ms = Date.now() - started;
  }
}

async function lookupSelector(selector: string): Promise<string> {
  try {
    const res = await fetch(`https://www.4byte.directory/api/v1/signatures/?hex_signature=${selector}&ordering=created_at`, {
      signal: AbortSignal.timeout(4_000),
    });
    const json = (await res.json()) as { results?: { text_signature: string }[] };
    const sig = json.results?.[0]?.text_signature;
    return sig ? sig.split("(")[0] : selector;
  } catch {
    return selector;
  }
}

function headlineFor(
  status: string,
  outs: Change[],
  ins: Change[],
  approvals: ApprovalEvent[],
  method: string,
  to: Party | null,
  actor: Party | null,
  elsewhere?: { party: Party; ins: Change[] },
): string {
  if (status !== "success") return `Reverted: ${method} failed and nothing moved except the fee`;
  const list = (cs: Change[]) => cs.map((c) => c.amountText.replace(/^[+−]/, "")).join(" + ");
  if (actor && outs.length && ins.length) return `Its contract ${actor.label} swapped ${list(outs)} for ${list(ins)}`;
  if (outs.length && ins.length) return `Swapped ${list(outs)} for ${list(ins)}`;
  if (outs.length && elsewhere) return `Swapped ${list(outs)} for ${list(elsewhere.ins)}, paid to ${elsewhere.party.label}`;
  if (outs.length) return `Sent ${list(outs)}${to ? ` ${to.isContract ? "via" : "to"} ${to.label}` : ""}`;
  if (ins.length) return `Received ${list(ins)}`;
  if (approvals.length) return `Granted ${approvals.length} approval${approvals.length === 1 ? "" : "s"}`;
  return `Called ${method}${to ? ` on ${to.label}` : ""}`;
}

function txFlags(ctx: {
  status: string;
  changes: Change[];
  approvals: ApprovalEvent[];
  parties: Map<string, Party>;
  meta: Map<string, { symbol: string; decimals: number }>;
  focus: string;
  to: Party | null;
}): Flag[] {
  const flags: Flag[] = [];
  if (ctx.status !== "success") flags.push({ severity: "warn", title: "The transaction reverted", detail: "Nothing changed hands, but the network fee was still paid." });
  const outs = ctx.changes.filter((c) => c.direction === "out");
  const ins = ctx.changes.filter((c) => c.direction === "in");
  if (outs.length && !ins.length && ctx.to && !ctx.to.known && ctx.to.isContract)
    flags.push({
      severity: "warn",
      title: "Assets left, nothing came back",
      detail: `The sender gave up ${outs.map((o) => o.symbol).join(", ")} and received nothing in this transaction. Expected for a payment, a drain sign otherwise.`,
    });
  for (const a of ctx.approvals) {
    if (a.owner.toLowerCase() !== ctx.focus) continue;
    const spender = ctx.parties.get(a.spender.toLowerCase());
    const symbol = ctx.meta.get(a.token)?.symbol ?? shortAddr(a.token);
    const unlimited = a.all || (a.amount != null && isUnlimited(a.amount, ctx.meta.get(a.token)?.decimals ?? 18));
    if (spender?.isContract === false || isFlagged(spender))
      flags.push({ severity: "critical", title: `${symbol} approved to a plain wallet`, detail: `${spender?.label} can now move ${unlimited ? "all of" : "some of"} this ${symbol}. Revoke it now.` });
    else if (!spender?.known && unlimited)
      flags.push({ severity: "warn", title: `Unlimited ${symbol} approval granted`, detail: `${spender?.label ?? "An unknown contract"} can move every ${symbol} this wallet holds, now and later.` });
  }
  if (outs.length && !ins.length && ctx.to && !ctx.to.known && ctx.to.isContract === false && !ctx.approvals.length)
    flags.push({
      severity: "warn",
      title: "Sent to an unknown wallet",
      detail: `${outs.map((o) => o.symbol).join(", ")} went to ${ctx.to.label}, a wallet Signet has no label for. One transaction can't show whether the owner meant it. If they didn't, the key or seed phrase is exposed: anything left in the wallet should move to a new one.`,
    });
  return flags;
}
