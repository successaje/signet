import { arbitrum, base, mainnet, optimism, polygon, type Chain } from "viem/chains";

/** The chains Signet reads. One entry per chain: viem config, public RPC, and the ids other services use. */
export interface ChainInfo {
  key: ChainKey;
  name: string;
  chain: Chain;
  /** Public RPC used when no SIGNET_RPC_<KEY> env var is set. */
  rpc: string;
  /** Chain name in DefiLlama coin ids (`ethereum:0x…`). */
  llama: string;
  /** Chain name Surf (via Monid) expects. */
  surf: string;
  explorer: string;
  nativeSymbol: string;
  /** DefiLlama id for the native coin's price. */
  nativePriceId: string;
}

export type ChainKey = "ethereum" | "base" | "arbitrum" | "optimism" | "polygon";

export const CHAINS: Record<ChainKey, ChainInfo> = {
  ethereum: {
    key: "ethereum",
    name: "Ethereum",
    chain: mainnet,
    rpc: "https://ethereum-rpc.publicnode.com",
    llama: "ethereum",
    surf: "ethereum",
    explorer: "https://etherscan.io",
    nativeSymbol: "ETH",
    nativePriceId: "coingecko:ethereum",
  },
  base: {
    key: "base",
    name: "Base",
    chain: base,
    rpc: "https://base-rpc.publicnode.com",
    llama: "base",
    surf: "base",
    explorer: "https://basescan.org",
    nativeSymbol: "ETH",
    nativePriceId: "coingecko:ethereum",
  },
  arbitrum: {
    key: "arbitrum",
    name: "Arbitrum",
    chain: arbitrum,
    rpc: "https://arbitrum-one-rpc.publicnode.com",
    llama: "arbitrum",
    surf: "arbitrum",
    explorer: "https://arbiscan.io",
    nativeSymbol: "ETH",
    nativePriceId: "coingecko:ethereum",
  },
  optimism: {
    key: "optimism",
    name: "Optimism",
    chain: optimism,
    rpc: "https://optimism-rpc.publicnode.com",
    llama: "optimism",
    surf: "optimism",
    explorer: "https://optimistic.etherscan.io",
    nativeSymbol: "ETH",
    nativePriceId: "coingecko:ethereum",
  },
  polygon: {
    key: "polygon",
    name: "Polygon",
    chain: polygon,
    rpc: "https://polygon-bor-rpc.publicnode.com",
    llama: "polygon",
    surf: "polygon",
    explorer: "https://polygonscan.com",
    nativeSymbol: "POL",
    nativePriceId: "coingecko:polygon-ecosystem-token",
  },
};

export const CHAIN_KEYS = Object.keys(CHAINS) as ChainKey[];

export function isChainKey(value: unknown): value is ChainKey {
  return typeof value === "string" && value in CHAINS;
}

export function chainById(id: number): ChainInfo | undefined {
  return Object.values(CHAINS).find((c) => c.chain.id === id);
}

export function rpcUrl(key: ChainKey): string {
  return process.env[`SIGNET_RPC_${key.toUpperCase()}`] || CHAINS[key].rpc;
}
