import { createPublicClient, http, type PublicClient } from "viem";
import { CHAINS, rpcUrl, type ChainKey } from "./chains";

const clients = new Map<ChainKey, PublicClient>();

/** A cached viem client per chain, batching calls through Multicall3. */
export function client(key: ChainKey): PublicClient {
  let c = clients.get(key);
  if (!c) {
    c = createPublicClient({
      chain: CHAINS[key].chain,
      transport: http(rpcUrl(key), { timeout: 15_000, retryCount: 2, batch: true }),
      batch: { multicall: true },
    }) as PublicClient;
    clients.set(key, c);
  }
  return c;
}
