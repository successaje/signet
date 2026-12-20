import { parseAbi, type Address } from "viem";
import type { ChainKey } from "./chains";

export const PERMIT2 = "0x000000000022d473030f116ddee9f6b43ac78ba3";

/**
 * Spenders Signet recognises. Being on this list means "this is the contract it claims to be",
 * not "unlimited approvals to it are fine": risk scoring still weighs the amount.
 * Keys are lowercased addresses; most of these are deployed at the same address on every chain.
 */
export const KNOWN_SPENDERS: Record<string, string> = {
  "0x63c0c19a282a1b52b07dd5a65b58948a07dae32b": "MetaMask 7702 Delegator",
  [PERMIT2]: "Uniswap Permit2",
  "0x7a250d5630b4cf539739df2c5dacb4c659f2488d": "Uniswap V2 Router",
  "0xe592427a0aece92de3edee1f18e0157c05861564": "Uniswap V3 Router",
  "0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45": "Uniswap Router 02",
  "0x3fc91a3afd70395cd496c647d5a6cc9d4b2b7fad": "Uniswap Universal Router",
  "0x66a9893cc07d91d95644aedd05d03f95e1dba8af": "Uniswap Universal Router v2",
  "0x1111111254eeb25477b68fb85ed929f73a960582": "1inch Router v5",
  "0x111111125421ca6dc452d289314280a0f8842a65": "1inch Router v6",
  "0xdef1c0ded9bec7f1a1670819833240f027b25eff": "0x Exchange Proxy",
  "0xc92e8bdf79f0507f65a392b0ab4667716bfe0110": "CoW Protocol Vault Relayer",
  "0x00000000000000adc04c56bf30ac9d3c0aaf14dc": "OpenSea Seaport 1.5",
  "0x0000000000000068f116a894984e2db1123eb395": "OpenSea Seaport 1.6",
  "0x1e0049783f008a0085193e00003d00cd54003c71": "OpenSea Conduit",
  "0x000000000004444c5dc75cb358380d2e3de08a90": "Uniswap V4 PoolManager",
  "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2": "Aave V3 Pool",
  "0xdef171fe48cf0115b1d80b88dc8eab59176fee57": "ParaSwap Augustus v5",
};

export function knownLabel(address: string | undefined | null): string | undefined {
  return address ? KNOWN_SPENDERS[address.toLowerCase()] : undefined;
}

/** Popular tokens per chain: the fallback scan checks these against known spenders when no indexer is available. */
export const COMMON_TOKENS: Record<ChainKey, Address[]> = {
  ethereum: [
    "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    "0x6B175474E89094C44Da98b954EedeAC495271d0F",
    "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599",
  ],
  base: ["0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", "0x4200000000000000000000000000000000000006"],
  arbitrum: ["0xaf88d065e77c8cC2239327C5EDb3A432268e5831", "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1"],
  optimism: ["0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", "0x4200000000000000000000000000000000000006"],
  polygon: ["0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619"],
};

export const erc20Abi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function increaseAllowance(address spender, uint256 addedValue) returns (bool)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function transferFrom(address from, address to, uint256 amount) returns (bool)",
  "function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s)",
]);

export const nftAbi = parseAbi([
  "function name() view returns (string)",
  "function isApprovedForAll(address owner, address operator) view returns (bool)",
  "function setApprovalForAll(address operator, bool approved)",
  "function safeTransferFrom(address from, address to, uint256 tokenId)",
  "function balanceOf(address owner) view returns (uint256)",
]);

export const permit2Abi = parseAbi([
  "function allowance(address owner, address token, address spender) view returns (uint160 amount, uint48 expiration, uint48 nonce)",
  "function approve(address token, address spender, uint160 amount, uint48 expiration)",
  "function lockdown((address token, address spender)[] approvals)",
]);

export const eventsAbi = parseAbi([
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
  "event ApprovalForAll(address indexed owner, address indexed operator, bool approved)",
  "event TransferSingle(address indexed operator, address indexed from, address indexed to, uint256 id, uint256 value)",
  "event TransferBatch(address indexed operator, address indexed from, address indexed to, uint256[] ids, uint256[] values)",
  "event Deposit(address indexed dst, uint256 wad)",
  "event Withdrawal(address indexed src, uint256 wad)",
]);

/** Function selectors Signet names without a lookup. */
export const KNOWN_SELECTORS: Record<string, string> = {
  "0x095ea7b3": "approve",
  "0x39509351": "increaseAllowance",
  "0xa22cb465": "setApprovalForAll",
  "0xa9059cbb": "transfer",
  "0x23b872dd": "transferFrom",
  "0x42842e0e": "safeTransferFrom",
  "0xd505accf": "permit",
  "0x87517c45": "approve (Permit2)",
  "0x3593564c": "execute (Universal Router)",
  "0x24856bc3": "execute (Universal Router)",
  "0x7ff36ab5": "swapExactETHForTokens",
  "0x38ed1739": "swapExactTokensForTokens",
  "0x18cbafe5": "swapExactTokensForETH",
  "0x414bf389": "exactInputSingle",
  "0xc04b8d59": "exactInput",
  "0xac9650d8": "multicall",
  "0x5ae401dc": "multicall",
  "0xd0e30db0": "deposit",
  "0x2e1a7d4d": "withdraw",
  "0x12aa3caf": "swap (1inch)",
  "0xe449022e": "uniswapV3Swap (1inch)",
  "0xfb0f3ee1": "fulfillBasicOrder (Seaport)",
  "0xe7acab24": "fulfillAdvancedOrder (Seaport)",
  "0x87201b41": "fulfillAvailableAdvancedOrders (Seaport)",
  "0x": "plain transfer",
};
