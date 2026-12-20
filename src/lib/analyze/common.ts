import { getAddress, type Address } from "viem";
import type { ChainKey } from "../chains";
import { CHAINS } from "../chains";
import type { Party } from "../facts";
import { shortAddr } from "../format";
import { erc20Abi, knownLabel } from "../known";
import { monidLabels, monidPrices, type Receipt } from "../monid";
import { client } from "../rpc";

export interface TokenMeta {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
}

/** Times an RPC step and records it as a receipt. */
export async function rpcStep<T>(receipts: Receipt[], endpoint: string, fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  const receipt: Receipt = { source: "rpc", provider: "rpc", endpoint, ok: false, costUsd: 0, ms: 0 };
  receipts.push(receipt);
  try {
    const out = await fn();
    receipt.ok = true;
    return out;
  } finally {
    receipt.ms = Date.now() - started;
  }
}

/** Symbol, name and decimals for each token, in one multicall. Unknown fields fall back sensibly. */
export async function tokenMeta(chain: ChainKey, tokens: string[]): Promise<Map<string, TokenMeta>> {
  const unique = [...new Set(tokens.map((t) => t.toLowerCase()))];
  const c = client(chain);
  const calls = unique.flatMap((t) => [
    { address: t as Address, abi: erc20Abi, functionName: "symbol" as const },
    { address: t as Address, abi: erc20Abi, functionName: "name" as const },
    { address: t as Address, abi: erc20Abi, functionName: "decimals" as const },
  ]);
  const results = calls.length ? await c.multicall({ contracts: calls, allowFailure: true }) : [];
  const map = new Map<string, TokenMeta>();
  unique.forEach((t, i) => {
    const [s, n, d] = results.slice(i * 3, i * 3 + 3);
    const symbol = s?.status === "success" ? String(s.result) : shortAddr(t);
    map.set(t, {
      address: getAddress(t),
      symbol,
      name: n?.status === "success" ? String(n.result) : symbol,
      decimals: d?.status === "success" ? Number(d.result) : 18,
    });
  });
  return map;
}

/** EIP-7702 delegation designator: 0xef0100 followed by the delegate's 20-byte address. */
export function delegateOf(code: string | null | undefined): string | null {
  return code && /^0xef0100[0-9a-f]{40}$/i.test(code) ? getAddress(`0x${code.slice(8)}`) : null;
}

/** Whether each address has code, plus a human label: known protocol, Monid label, or short address. */
export async function profileParties(
  chain: ChainKey,
  addresses: string[],
  receipts: Receipt[],
): Promise<Map<string, Party>> {
  const unique = [...new Set(addresses.filter(Boolean).map((a) => a.toLowerCase()))];
  const c = client(chain);
  const [codes, labels] = await Promise.all([
    rpcStep(receipts, "eth_getCode", () =>
      Promise.all(unique.map((a) => c.getCode({ address: a as Address }).catch(() => null))),
    ),
    monidLabels(unique.filter((a) => !knownLabel(a)), receipts),
  ]);
  const map = new Map<string, Party>();
  unique.forEach((a, i) => {
    const known = knownLabel(a);
    const label = labels.get(a);
    const name = known ?? label?.entity_name ?? undefined;
    const code = codes[i];
    const delegate = delegateOf(code);
    map.set(a, {
      address: getAddress(a),
      label: name ?? shortAddr(getAddress(a)),
      name,
      // viem returns undefined for an address with no code (a plain wallet); null means the read failed.
      // A 7702-delegated address is still a wallet with its own key: its code is only a pointer.
      isContract: code === null ? null : delegate ? false : Boolean(code && code !== "0x"),
      known: Boolean(known),
      ...(delegate ? { delegate: { address: delegate, name: knownLabel(delegate) } } : {}),
    });
    if (label?.labels?.some((l) => /scam|phish|exploit|drain|hack/i.test(l))) {
      map.get(a)!.name = `${name ?? "Flagged address"} (flagged: ${label.labels.join(", ")})`;
    }
  });
  return map;
}

export function isFlagged(party: Party | undefined): boolean {
  return Boolean(party?.name && /flagged:/i.test(party.name));
}

/** USD prices for tokens on a chain (and optionally the native coin), keyed by lowercased token address. */
export async function priceTokens(
  chain: ChainKey,
  tokens: string[],
  receipts: Receipt[],
  includeNative = false,
): Promise<{ token: Map<string, number>; native: number | null }> {
  const info = CHAINS[chain];
  const ids = tokens.map((t) => `${info.llama}:${t.toLowerCase()}`);
  if (includeNative) ids.push(info.nativePriceId);
  const prices = await monidPrices(ids, receipts);
  const token = new Map<string, number>();
  for (const t of tokens) {
    const p = prices[`${info.llama}:${t.toLowerCase()}`];
    if (p) token.set(t.toLowerCase(), p.price);
  }
  return { token, native: prices[info.nativePriceId.toLowerCase()]?.price ?? null };
}

export function caseId(): string {
  return Math.random().toString(36).slice(2, 10);
}
