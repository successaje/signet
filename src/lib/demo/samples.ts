import { encodeFunctionData, getAddress, type Address } from "viem";

const a = (x: string) => getAddress(x.toLowerCase());
import type { AnyCase, ApprovalsCase, SignCase, TxCase } from "../facts";
import { erc20Abi, nftAbi } from "../known";

/**
 * Three sample cases, labelled as samples everywhere they appear. The addresses of spenders and
 * wallets are made up; token contracts are the real ones so the numbers read naturally.
 * Each carries a recorded program, replayed when no OpenUI key is configured.
 */

const USDC = a("0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48");
const WETH = a("0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2");
const USDT = a("0xdAC17F958D2ee523a2206206994597C13D831ec7");
const DAI = a("0x6B175474E89094C44Da98b954EedeAC495271d0F");
const LUMEN = a("0x3B5a7f6D3a11c1A0e2f0b3fA6c3C9d1E8b6a4F21");
const DRAINER = a("0x7C3e8a5D1f2B4c6E9a0d3F5b7C9e1A2b4D6f9a41");
const UNKNOWN = a("0x5F1a9c3E7b2D4f6A8c0E1b3D5f7A9c2E4b6D8f10");
const OPERATOR = a("0x2D9e4B6a8C0f1E3b5D7a9C1e3F5b7D9a1C3e5F72");
const PERMIT2 = a("0x000000000022D473030F116dDEE9F6B43aC78BA3");
const UNIV3 = a("0xE592427A0AEce92De3Edee1F18E0157C05861564");
const ONEINCH = a("0x111111125421cA6dc452d289314280a0f8842A65");
const OWNER = a("0x4B2f9d8E1a3C5e7F9b0D2a4C6e8F0b1D3a5C7e90");

const revoke20 = (token: string, spender: string, symbol: string, label: string) => ({
  chainId: 1,
  to: token,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [spender as Address, 0n] }),
  label: `Revoke ${label} on ${symbol}`,
});

const party = (address: string, label: string, isContract: boolean | null, known: boolean, name?: string) => ({ address, label, isContract, known, name });

const approvals: ApprovalsCase = {
  kind: "approvals",
  id: "__ID__",
  sample: true,
  chain: "ethereum",
  chainName: "Ethereum",
  owner: party(OWNER, "Sample wallet", false, false),
  coverage: "Sample data. Paste any real wallet address for a live scan.",
  summary: {
    level: "danger",
    headline: "1 approval could drain $4,210 right now",
    detail: "Revoking them costs one transaction each and protects $7,046.",
    stats: [
      { label: "Live approvals", value: "6" },
      { label: "Unlimited", value: "5", tone: "warn" },
      { label: "Critical or high", value: "3", tone: "bad" },
      { label: "Exposed to risky spenders", value: "$7,046", tone: "bad", hint: "$12,068 across all approvals" },
      { label: "Already revoked", value: "2", tone: "good" },
    ],
  },
  rows: [
    {
      id: "erc20-usdc-drainer",
      kind: "erc20",
      token: { address: USDC, symbol: "USDC", name: "USD Coin", decimals: 6 },
      spender: party(DRAINER, "0x7C3e…9a41", false, false),
      allowanceText: "Unlimited",
      unlimited: true,
      balanceText: "4,210.55 USDC",
      valueAtRiskUsd: 4210,
      valueAtRiskText: "$4,210",
      risk: "critical",
      reasons: ["The spender is an ordinary wallet, not a contract. This is how drainers collect approvals.", "The allowance is unlimited."],
      lastSeenText: "3 days ago",
      revoke: revoke20(USDC, DRAINER, "USDC", "0x7C3e…9a41"),
    },
    {
      id: "erc20-weth-unknown",
      kind: "erc20",
      token: { address: WETH, symbol: "WETH", name: "Wrapped Ether", decimals: 18 },
      spender: party(UNKNOWN, "0x5F1a…8f10", true, false),
      allowanceText: "Unlimited",
      unlimited: true,
      balanceText: "1.84 WETH",
      valueAtRiskUsd: 2836,
      valueAtRiskText: "$2,836",
      risk: "high",
      reasons: ["Signet doesn't recognise this contract.", "The allowance is unlimited."],
      lastSeenText: "4 months ago",
      revoke: revoke20(WETH, UNKNOWN, "WETH", "0x5F1a…8f10"),
    },
    {
      id: "nft-lumen-operator",
      kind: "nft",
      token: { address: LUMEN, symbol: "LUMEN", name: "Lumen Keys", decimals: 0 },
      spender: party(OPERATOR, "0x2D9e…5F72", true, false),
      allowanceText: "Every NFT in the collection",
      unlimited: true,
      balanceText: "—",
      valueAtRiskUsd: 0,
      valueAtRiskText: "NFTs",
      risk: "high",
      reasons: ["Signet doesn't recognise this contract.", "It can move every NFT in the collection."],
      lastSeenText: "1 year ago",
      revoke: {
        chainId: 1,
        to: LUMEN,
        data: encodeFunctionData({ abi: nftAbi, functionName: "setApprovalForAll", args: [OPERATOR as Address, false] }),
        label: "Revoke 0x2D9e…5F72 on LUMEN",
      },
    },
    {
      id: "erc20-usdc-permit2",
      kind: "erc20",
      token: { address: USDC, symbol: "USDC", name: "USD Coin", decimals: 6 },
      spender: party(PERMIT2, "Uniswap Permit2", true, true, "Uniswap Permit2"),
      allowanceText: "Unlimited",
      unlimited: true,
      balanceText: "4,210.55 USDC",
      valueAtRiskUsd: 4210,
      valueAtRiskText: "$4,210",
      risk: "medium",
      reasons: ["Recognised as Uniswap Permit2.", "Unlimited, and it covers a large balance. Lower it if you don't use it often."],
      lastSeenText: "8 months ago",
      revoke: revoke20(USDC, PERMIT2, "USDC", "Uniswap Permit2"),
    },
    {
      id: "erc20-usdt-univ3",
      kind: "erc20",
      token: { address: USDT, symbol: "USDT", name: "Tether USD", decimals: 6 },
      spender: party(UNIV3, "Uniswap V3 Router", true, true, "Uniswap V3 Router"),
      allowanceText: "Unlimited",
      unlimited: true,
      balanceText: "312.4 USDT",
      valueAtRiskUsd: 312,
      valueAtRiskText: "$312",
      risk: "low",
      reasons: ["Recognised as Uniswap V3 Router.", "Unlimited, but the spender is a known protocol."],
      lastSeenText: "2 years ago",
      revoke: revoke20(USDT, UNIV3, "USDT", "Uniswap V3 Router"),
    },
    {
      id: "erc20-dai-1inch",
      kind: "erc20",
      token: { address: DAI, symbol: "DAI", name: "Dai Stablecoin", decimals: 18 },
      spender: party(ONEINCH, "1inch Router v6", true, true, "1inch Router v6"),
      allowanceText: "500 DAI",
      unlimited: false,
      balanceText: "1,020 DAI",
      valueAtRiskUsd: 500,
      valueAtRiskText: "$500",
      risk: "low",
      reasons: ["Recognised as 1inch Router v6."],
      lastSeenText: "6 months ago",
      revoke: revoke20(DAI, ONEINCH, "DAI", "1inch Router v6"),
    },
  ],
  flags: [
    { severity: "critical", title: "Approvals to plain wallets", detail: "USDC can be moved by an address with no contract code. Legitimate apps don't ask for this." },
    { severity: "warn", title: "Collection-wide NFT access", detail: "1 unrecognised operator can move every NFT in LUMEN." },
    { severity: "info", title: "Large unlimited approvals to known apps", detail: "These are legitimate, but if that app is ever exploited, the whole balance is exposed." },
  ],
  receipts: [
    { source: "monid", provider: "surf", endpoint: "/wallet/history", ok: true, costUsd: 0.012, ms: 1430 },
    { source: "rpc", provider: "rpc", endpoint: "eth_getTransactionByHash", ok: true, costUsd: 0, ms: 380 },
    { source: "rpc", provider: "rpc", endpoint: "multicall allowance / isApprovedForAll", ok: true, costUsd: 0, ms: 410 },
    { source: "rpc", provider: "rpc", endpoint: "eth_getCode", ok: true, costUsd: 0, ms: 220 },
    { source: "monid", provider: "surf", endpoint: "/wallet/labels/batch", ok: true, costUsd: 0.012, ms: 2276 },
    { source: "monid", provider: "defillama", endpoint: "/free/prices/current/{coins}", ok: true, costUsd: 0, ms: 610 },
  ],
};

const ROUTER = a("0x66a9893cC07D91D95644AEDD05D03f95e1dBA8Af");
const POOL = a("0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640");

const swap: TxCase = {
  kind: "tx",
  id: "__ID__",
  sample: true,
  chain: "ethereum",
  chainName: "Ethereum",
  hash: "0x9f3c5e7a1b2d4f6a8c0e2b4d6f8a1c3e5b7d9f0a2c4e6b8d0f1a3c5e7b9d2f40",
  explorerUrl: "https://etherscan.io",
  method: "execute (Universal Router)",
  status: "success",
  timeText: "Dec 18, 2026",
  feeText: "0.00054 ETH ($0.84)",
  from: party(OWNER, "Sample wallet", false, false),
  to: party(ROUTER, "Uniswap Universal Router v2", true, true, "Uniswap Universal Router v2"),
  summary: {
    level: "safe",
    headline: "Swapped 2,500 USDC for 1.6201 ETH",
    detail: "Sample wallet called execute on Uniswap Universal Router v2 · Dec 18, 2026",
    stats: [
      { label: "Status", value: "Succeeded", tone: "good" },
      { label: "Assets moved", value: "4" },
      { label: "Addresses involved", value: "4" },
      { label: "Network fee", value: "$0.84" },
    ],
  },
  flow: {
    nodes: [
      { id: "n0", address: OWNER, label: "You", role: "focus" },
      { id: "n1", address: ROUTER, label: "Uniswap Universal Router", role: "contract" },
      { id: "n2", address: POOL, label: "USDC / WETH pool", role: "contract" },
      { id: "n3", address: WETH, label: "WETH contract", role: "contract" },
    ],
    edges: [
      { from: "n0", to: "n1", symbol: "USDC", amountText: "2,500 USDC", usd: 2499.6, usdText: "$2,500", kind: "erc20" },
      { from: "n1", to: "n2", symbol: "USDC", amountText: "2,500 USDC", usd: 2499.6, usdText: "$2,500", kind: "erc20" },
      { from: "n2", to: "n1", symbol: "WETH", amountText: "1.6201 WETH", usd: 2496.8, usdText: "$2,497", kind: "erc20" },
      { from: "n1", to: "n3", symbol: "WETH", amountText: "1.6201 WETH", usd: 2496.8, usdText: "$2,497", kind: "erc20" },
      { from: "n1", to: "n0", symbol: "ETH", amountText: "1.6201 ETH", usd: 2496.8, usdText: "$2,497", kind: "native" },
    ],
  },
  changes: [
    { symbol: "USDC", name: "USD Coin", direction: "out", amountText: "−2,500 USDC", usdText: "$2,500", beforeText: "6,710.55 USDC", afterText: "4,210.55 USDC", share: 0.37 },
    { symbol: "ETH", name: "Ether", direction: "in", amountText: "+1.6201 ETH", usdText: "$2,497", beforeText: "0.41 ETH", afterText: "2.0301 ETH", share: 0.8 },
  ],
  flags: [{ severity: "info", title: "Fair price", detail: "The value out and the value in differ by less than 0.2%, which is the pool fee plus price movement." }],
  receipts: [
    { source: "rpc", provider: "rpc", endpoint: "eth_getTransaction + receipt", ok: true, costUsd: 0, ms: 340 },
    { source: "monid", provider: "surf", endpoint: "/onchain/tx", ok: true, costUsd: 0.012, ms: 1210 },
    { source: "rpc", provider: "rpc", endpoint: "eth_getCode", ok: true, costUsd: 0, ms: 190 },
    { source: "monid", provider: "defillama", endpoint: "/free/prices/current/{coins}", ok: true, costUsd: 0, ms: 540 },
  ],
};

const DRAINER_EOA = a("0x8bE1a3C5e7F9b1D3a5C7e9F1b3D5a7C9e1F3c0d7");

const drainer: SignCase = {
  kind: "sign",
  id: "__ID__",
  sample: true,
  chain: "ethereum",
  chainName: "Ethereum",
  format: "typed-data",
  what: "Permit2 PermitBatch",
  signer: party(OWNER, "Sample wallet", false, false),
  summary: {
    level: "danger",
    headline: "Don't sign: 0x8bE1…c0d7 could take $7,046",
    detail: "Signing moves nothing by itself. It hands out permission, which can be used later without asking you again.",
    stats: [
      { label: "Grants access", value: "2 tokens", tone: "warn" },
      { label: "Worst case loss", value: "$7,046", tone: "bad" },
      { label: "Expires", value: "in 11 months", tone: "neutral" },
    ],
  },
  permissions: [
    { spender: party(DRAINER_EOA, "0x8bE1…c0d7", false, false), token: { address: USDC, symbol: "USDC" }, amountText: "Unlimited USDC", unlimited: true, expiresText: "in 11 months", worstCaseUsdText: "$4,210", kindLabel: "Permit2 allowance" },
    { spender: party(DRAINER_EOA, "0x8bE1…c0d7", false, false), token: { address: WETH, symbol: "WETH" }, amountText: "Unlimited WETH", unlimited: true, expiresText: "in 11 months", worstCaseUsdText: "$2,836", kindLabel: "Permit2 allowance" },
  ],
  changes: [
    { symbol: "USDC", name: "USD Coin", direction: "out", amountText: "up to −4,210.55 USDC", usdText: "$4,210", beforeText: "4,210.55 USDC", afterText: "0 USDC", share: 1 },
    { symbol: "WETH", name: "Wrapped Ether", direction: "out", amountText: "up to −1.84 WETH", usdText: "$2,836", beforeText: "1.84 WETH", afterText: "0 WETH", share: 1 },
  ],
  fields: [
    { name: "Requested by contract", value: "Permit2 (0x0000…8BA3)" },
    { name: "Signature valid until", value: "in 30 minutes" },
    { name: "spender", value: DRAINER_EOA },
    { name: "details[0].token", value: USDC },
    { name: "details[0].amount", value: "1461501637330902918203684832716283019655932542975 (max)" },
    { name: "details[1].token", value: WETH },
    { name: "details[1].amount", value: "1461501637330902918203684832716283019655932542975 (max)" },
  ],
  flags: [
    { severity: "critical", title: "The spender is a plain wallet, not an app", detail: "0x8bE1…c0d7 would be able to take Unlimited USDC and Unlimited WETH. Real apps never ask you to approve a personal wallet. This is a drainer." },
    { severity: "info", title: "No gas, no warning", detail: "A signature costs nothing and sends no transaction, so many wallets show it as harmless. That's why drainers prefer them." },
  ],
  receipts: [
    { source: "code", provider: "signet", endpoint: "EIP-712 decode (Permit2 PermitBatch)", ok: true, costUsd: 0, ms: 2 },
    { source: "rpc", provider: "rpc", endpoint: "eth_getCode", ok: true, costUsd: 0, ms: 210 },
    { source: "rpc", provider: "rpc", endpoint: "multicall balanceOf", ok: true, costUsd: 0, ms: 300 },
    { source: "monid", provider: "defillama", endpoint: "/free/prices/current/{coins}", ok: true, costUsd: 0, ms: 520 },
  ],
};

const drainerRequest = JSON.stringify(
  {
    domain: { name: "Permit2", chainId: 1, verifyingContract: PERMIT2 },
    primaryType: "PermitBatch",
    types: { PermitBatch: [{ name: "details", type: "PermitDetails[]" }, { name: "spender", type: "address" }, { name: "sigDeadline", type: "uint256" }] },
    message: {
      details: [
        { token: USDC, amount: "1461501637330902918203684832716283019655932542975", expiration: "1828000000", nonce: "0" },
        { token: WETH, amount: "1461501637330902918203684832716283019655932542975", expiration: "1828000000", nonce: "0" },
      ],
      spender: DRAINER_EOA,
      sigDeadline: "1797706000",
    },
  },
  null,
  2,
);

export interface Sample {
  id: string;
  kind: AnyCase["kind"];
  title: string;
  blurb: string;
  label: string;
  input: string;
  question: string;
  stages: string[];
  case: AnyCase;
  program: string;
}

export const SAMPLES: Sample[] = [
  {
    id: "approvals",
    kind: "approvals",
    title: "What have I approved?",
    blurb: "Six live approvals, one to a plain wallet. Revoke buttons included.",
    label: "Sample wallet",
    input: OWNER,
    question: "What have I approved, and what could drain me?",
    stages: ["Reading wallet history through Monid", "Decoding 8 approval transactions", "Reading live allowances on-chain", "Profiling 6 live approvals", "Pricing tokens through Monid · DefiLlama", "Scoring risk"],
    case: approvals,
    program: [
      "root = Stack([verdict, stats, table, flags, steps, more])",
      'c = Query("signet_case", {id: "__ID__"}, {})',
      "verdict = Verdict(c.summary)",
      "stats = KeyStats(c.summary.stats)",
      'table = ApprovalTable(c.rows, "all")',
      "flags = Flags(c.flags)",
      'steps = NextSteps("Do this now", ["Revoke the approval to the plain wallet first: it is the drainer pattern", "Revoke the unrecognised WETH spender and the NFT operator next", "Keep known protocols, but trim unlimited approvals you rarely use"])',
      'more = FollowUps(["Which one is the most dangerous?", "Is Permit2 safe to keep?", "How does Signet know this?"])',
    ].join("\n"),
  },
  {
    id: "swap",
    kind: "tx",
    title: "What happened in this tx?",
    blurb: "A Uniswap swap decoded from its logs and drawn as a diagram.",
    label: "Transaction",
    input: swap.hash,
    question: "What happened in this transaction?",
    stages: ["Fetching the transaction from Ethereum", "Decoding 9 event logs", "Identifying every address and token", "Pricing through Monid · DefiLlama"],
    case: swap,
    program: [
      "root = Stack([verdict, flow, bal, facts, flags, more])",
      'c = Query("signet_case", {id: "__ID__"}, {})',
      "verdict = Verdict(c.summary)",
      "flow = TokenFlow(c.flow)",
      "bal = BalanceChanges(c.changes)",
      "facts = TxFacts(c)",
      "flags = Flags(c.flags)",
      'more = FollowUps(["Did I get a fair price?", "Did this swap leave any approvals behind?"])',
    ].join("\n"),
  },
  {
    id: "drainer",
    kind: "sign",
    title: "What am I about to sign?",
    blurb: "A Permit2 signature from a fake airdrop site. It's a drainer.",
    label: "PermitBatch signature",
    input: drainerRequest,
    question: "A site says I have an airdrop to claim. What am I about to sign?",
    stages: ["Decoding an EIP-712 PermitBatch request", "Profiling the spender and pricing tokens through Monid"],
    case: drainer,
    program: [
      "root = Stack([verdict, slip, worst, flags, steps, raw, more])",
      'c = Query("signet_case", {id: "__ID__"}, {})',
      'verdict = Verdict(c.summary, "This is not an airdrop claim. It hands a stranger your tokens.")',
      "slip = PermissionSlip(c.permissions, c.summary)",
      'worst = BalanceChanges(c.changes, "Worst case if you sign")',
      "flags = Flags(c.flags)",
      'steps = NextSteps("What to do", ["Reject the request in your wallet", "Close the site and don\'t reconnect your wallet to it", "If you already signed, revoke Permit2 access for these tokens now"])',
      "raw = RequestFields(c.fields)",
      'more = FollowUps(["I already signed it. What now?", "What is Permit2?"])',
    ].join("\n"),
  },
];
