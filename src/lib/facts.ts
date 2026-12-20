/**
 * The facts Signet's code computes. The model never writes these values: it reads a digest,
 * picks components, and binds them to these objects through Query(). Shared by server and browser.
 */
import type { Receipt } from "./monid";

export type Level = "safe" | "caution" | "danger";
export type Risk = "critical" | "high" | "medium" | "low";
export type Tone = "neutral" | "good" | "warn" | "bad";
export type CaseKind = "approvals" | "tx" | "sign";

export interface Stat {
  label: string;
  value: string;
  tone?: Tone;
  hint?: string;
}

export interface Flag {
  severity: "info" | "warn" | "critical";
  title: string;
  detail: string;
}

export interface Party {
  address: string;
  label: string;
  /** Known protocol name, or Monid label, when there is one. */
  name?: string;
  isContract: boolean | null;
  known: boolean;
  /** For a wallet upgraded under EIP-7702: the contract its code points to, and that contract's name if known. */
  delegate?: { address: string; name?: string };
}

export interface Summary {
  level: Level;
  /** Written by code from the facts, e.g. "2 approvals could drain $4,210 right now". */
  headline: string;
  detail: string;
  stats: Stat[];
}

export interface Unsigned {
  chainId: number;
  to: string;
  data: string;
  value?: string;
  label: string;
}

export interface ApprovalRow {
  id: string;
  kind: "erc20" | "nft" | "permit2";
  token: { address: string; symbol: string; name: string; decimals: number };
  spender: Party;
  allowanceText: string;
  unlimited: boolean;
  balanceText: string;
  valueAtRiskUsd: number;
  valueAtRiskText: string;
  expiresText?: string;
  risk: Risk;
  reasons: string[];
  txHash?: string;
  lastSeen?: number;
  lastSeenText?: string;
  /** Calldata built by code that sets this allowance to zero. */
  revoke: Unsigned;
}

export interface ApprovalsCase {
  kind: "approvals";
  id: string;
  chain: string;
  chainName: string;
  owner: Party;
  summary: Summary;
  rows: ApprovalRow[];
  flags: Flag[];
  coverage: string;
  receipts: Receipt[];
  sample?: boolean;
}

export interface FlowNode {
  id: string;
  address: string;
  label: string;
  role: "focus" | "contract" | "wallet" | "burn" | "mint";
  /** Replaces the role word on the node's second line, e.g. "Uniswap V3" for a pool. */
  tag?: string;
}

export interface FlowEdge {
  from: string;
  to: string;
  symbol: string;
  amountText: string;
  usd: number | null;
  usdText: string;
  kind: "native" | "erc20" | "nft";
}

export interface Change {
  symbol: string;
  name?: string;
  direction: "in" | "out" | "none";
  amountText: string;
  usdText: string;
  beforeText?: string;
  afterText?: string;
  /** 0..1, how much of the balance this change moves. Drives the bar in BalanceDiff. */
  share?: number;
  /** Whose balance this is, when it isn't the wallet being looked at (e.g. the contract it called). */
  owner?: string;
}

export interface TxCase {
  kind: "tx";
  id: string;
  chain: string;
  chainName: string;
  hash: string;
  explorerUrl: string;
  summary: Summary;
  from: Party;
  to: Party | null;
  method: string;
  status: "success" | "reverted";
  timeText: string;
  feeText: string;
  flow: { nodes: FlowNode[]; edges: FlowEdge[] };
  changes: Change[];
  flags: Flag[];
  receipts: Receipt[];
  sample?: boolean;
}

export interface Permission {
  spender: Party;
  token: { address: string; symbol: string };
  amountText: string;
  unlimited: boolean;
  expiresText: string;
  worstCaseUsdText: string;
  kindLabel: string;
}

export interface SignCase {
  kind: "sign";
  id: string;
  chain: string;
  chainName: string;
  format: "typed-data" | "transaction" | "message";
  /** What the request is, in words: "Permit2 PermitSingle", "setApprovalForAll", "Seaport listing". */
  what: string;
  site?: string;
  signer: Party | null;
  summary: Summary;
  permissions: Permission[];
  changes: Change[];
  fields: { name: string; value: string }[];
  flags: Flag[];
  receipts: Receipt[];
  sample?: boolean;
}

export type AnyCase = ApprovalsCase | TxCase | SignCase;
