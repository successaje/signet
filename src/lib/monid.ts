/**
 * Monid client: one API key for the onchain data Signet doesn't read straight from an RPC.
 * Every call is recorded as a receipt (provider, endpoint, cost, time) so the answer can show
 * exactly where each fact came from.
 */

export interface Receipt {
  source: "monid" | "rpc" | "code";
  provider: string;
  endpoint: string;
  ok: boolean;
  costUsd: number;
  ms: number;
  note?: string;
}

interface RunInput {
  pathParams?: Record<string, string>;
  queryParams?: Record<string, string | number>;
  body?: unknown;
}

const BASE = "https://api.monid.ai";

export function monidEnabled(): boolean {
  return Boolean(process.env.MONID_API_KEY);
}

export async function monidRun<T>(
  provider: string,
  endpoint: string,
  input: RunInput,
  receipts: Receipt[],
  timeoutMs = 12_000,
): Promise<T | null> {
  const key = process.env.MONID_API_KEY;
  if (!key) return null;
  const started = Date.now();
  const receipt: Receipt = { source: "monid", provider, endpoint, ok: false, costUsd: 0, ms: 0 };
  receipts.push(receipt);
  try {
    const res = await fetch(`${BASE}/v1/run`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ provider, endpoint, input }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json()) as {
      status?: string;
      output?: T;
      cost?: { value?: number };
      providerResponse?: { httpStatus?: number };
      message?: string;
      reason?: string;
    };
    receipt.costUsd = json.cost?.value ?? 0;
    const upstream = json.providerResponse?.httpStatus ?? res.status;
    if (json.status !== "COMPLETED" || upstream >= 400 || json.output == null) {
      // A BLOCKED run (e.g. the workspace wallet is empty) says why in `reason`.
      receipt.note = json.message ?? (json.status === "BLOCKED" && json.reason ? `blocked: ${json.reason.split(":")[0]}` : `upstream ${upstream}`);
      return null;
    }
    receipt.ok = true;
    return json.output;
  } catch (error) {
    receipt.note = error instanceof Error && error.name === "TimeoutError" ? "timed out" : "failed";
    return null;
  } finally {
    receipt.ms = Date.now() - started;
  }
}

/** Current USD prices from DefiLlama through Monid, keyed by lowercased coin id. */
export async function monidPrices(
  coinIds: string[],
  receipts: Receipt[],
): Promise<Record<string, { price: number; symbol?: string; decimals?: number }>> {
  const ids = [...new Set(coinIds)];
  if (ids.length === 0) return {};
  const viaMonid = await monidRun<{ coins: Record<string, { price: number; symbol?: string; decimals?: number }> }>(
    "defillama",
    "/free/prices/current/{coins}",
    { pathParams: { coins: ids.join(",") } },
    receipts,
  );
  let coins = viaMonid?.coins;
  if (!coins) {
    // Without a Monid key (or if it fails), read DefiLlama's public API directly.
    const started = Date.now();
    const receipt: Receipt = {
      source: "rpc",
      provider: "defillama",
      endpoint: "coins.llama.fi/prices/current",
      ok: false,
      costUsd: 0,
      ms: 0,
    };
    receipts.push(receipt);
    try {
      const res = await fetch(`https://coins.llama.fi/prices/current/${ids.join(",")}`, {
        signal: AbortSignal.timeout(8_000),
      });
      coins = ((await res.json()) as { coins: typeof coins }).coins;
      receipt.ok = Boolean(coins);
    } catch {
      coins = {};
    } finally {
      receipt.ms = Date.now() - started;
    }
  }
  const out: Record<string, { price: number; symbol?: string; decimals?: number }> = {};
  for (const [id, value] of Object.entries(coins ?? {})) out[id.toLowerCase()] = value;
  return out;
}

export interface SurfHistoryItem {
  tx_hash: string;
  tx_type: string;
  from_address: string;
  to_address: string;
  value: string;
  timestamp: number;
}

/** A wallet's recent transactions, classified by Surf (send, receive, swap, approve). */
export async function monidWalletHistory(
  address: string,
  chain: string,
  receipts: Receipt[],
  pages = 2,
): Promise<SurfHistoryItem[] | null> {
  const all: SurfHistoryItem[] = [];
  for (let page = 0; page < pages; page++) {
    const out = await monidRun<{ data?: SurfHistoryItem[] }>(
      "surf",
      "/wallet/history",
      { queryParams: { address, chain, limit: 100, offset: page * 100 } },
      receipts,
      20_000,
    );
    if (!out) return page === 0 ? null : all;
    const rows = out.data ?? [];
    all.push(...rows);
    if (rows.length < 100) break;
  }
  return all;
}

export interface SurfLabel {
  address: string;
  entity_name?: string;
  entity_type?: string;
  labels?: string[];
}

/** Entity labels (exchange, protocol, scam…) for up to 100 addresses. Best effort: short timeout. */
export async function monidLabels(addresses: string[], receipts: Receipt[]): Promise<Map<string, SurfLabel>> {
  const map = new Map<string, SurfLabel>();
  if (addresses.length === 0) return map;
  const out = await monidRun<{ data?: SurfLabel[] }>(
    "surf",
    "/wallet/labels/batch",
    { queryParams: { addresses: addresses.slice(0, 100).join(",") } },
    receipts,
    8_000,
  );
  for (const row of out?.data ?? []) {
    if (row?.address) map.set(row.address.toLowerCase(), row);
  }
  return map;
}
