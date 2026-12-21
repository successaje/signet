import { chainById, CHAINS, type ChainKey } from "./chains";

/** What the user pasted, decided by code before any model sees it. */
export type Subject =
  | { kind: "address"; address: string; chain?: ChainKey }
  | { kind: "ens"; name: string; chain?: ChainKey }
  | { kind: "tx"; hash: string; chain?: ChainKey }
  | { kind: "typed-data"; data: TypedData; chain?: ChainKey; signer?: string }
  | { kind: "tx-request"; request: TxRequest; chain?: ChainKey }
  | { kind: "message"; message: string; signer?: string }
  | { kind: "unknown"; reason: string };

export interface TypedData {
  domain: Record<string, unknown>;
  types: Record<string, { name: string; type: string }[]>;
  primaryType: string;
  message: Record<string, unknown>;
}

export interface TxRequest {
  from?: string;
  to: string;
  data?: string;
  value?: string;
  chainId?: number | string;
  /** EIP-5792 wallet_sendCalls: several calls the wallet runs together after one confirmation. */
  calls?: { to: string; data?: string; value?: string }[];
  /** EIP-7702 authorizations (type-4 transaction): each points the signer's address at a contract's code. */
  authorizations?: { address: string; chainId?: number | string }[];
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const HASH = /^0x[0-9a-fA-F]{64}$/;

const EXPLORER_HOSTS: Record<string, ChainKey> = {
  "etherscan.io": "ethereum",
  "basescan.org": "base",
  "arbiscan.io": "arbitrum",
  "optimistic.etherscan.io": "optimism",
  "polygonscan.com": "polygon",
};

export function classify(raw: string, chainHint?: ChainKey): Subject {
  const input = raw.trim();
  if (!input) return { kind: "unknown", reason: "Nothing was pasted." };

  // Explorer links: https://etherscan.io/tx/0x…, /address/0x…
  const url = tryUrl(input);
  if (url) {
    const host = url.hostname.replace(/^www\./, "");
    const chain = EXPLORER_HOSTS[host] ?? chainHint;
    const tx = url.pathname.match(/\/tx\/(0x[0-9a-fA-F]{64})/);
    if (tx) return { kind: "tx", hash: tx[1], chain };
    const addr = url.pathname.match(/\/(?:address|token)\/(0x[0-9a-fA-F]{40})/);
    if (addr) return { kind: "address", address: addr[1], chain };
  }

  if (ADDRESS.test(input)) return { kind: "address", address: input, chain: chainHint };
  if (HASH.test(input)) return { kind: "tx", hash: input, chain: chainHint };
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/i.test(input)) return { kind: "ens", name: input.toLowerCase(), chain: chainHint };

  const json = tryJson(input);
  if (json !== undefined) return fromJson(json, chainHint);

  // A bare hex blob is what blind signing (eth_sign) looks like.
  if (/^0x[0-9a-fA-F]+$/.test(input)) return { kind: "message", message: input };

  return {
    kind: "unknown",
    reason: "Signet reads wallet addresses, ENS names, transaction hashes, explorer links, and signature requests (JSON).",
  };
}

function fromJson(json: unknown, chainHint?: ChainKey): Subject {
  // JSON-RPC envelopes: { method, params } from a wallet's raw request view.
  if (isObject(json) && typeof json.method === "string" && Array.isArray(json.params)) {
    const method = json.method;
    const params = json.params as unknown[];
    if (method.startsWith("eth_signTypedData")) {
      const [signer, data] = params;
      const parsed = typeof data === "string" ? tryJson(data) : data;
      if (isTypedData(parsed)) return typedData(parsed, chainHint, typeof signer === "string" ? signer : undefined);
    }
    if (method === "eth_sendTransaction" && isObject(params[0])) return fromJson(params[0], chainHint);
    if (method === "wallet_sendCalls" && isObject(params[0])) return fromSendCalls(params[0], chainHint);
    if (method === "personal_sign" && typeof params[0] === "string")
      return { kind: "message", message: params[0], signer: typeof params[1] === "string" ? params[1] : undefined };
    if (method === "eth_sign" && typeof params[1] === "string")
      return { kind: "message", message: params[1], signer: typeof params[0] === "string" ? params[0] : undefined };
  }

  // [signer, typedData] as some dapps log it.
  if (Array.isArray(json) && json.length === 2) {
    const parsed = typeof json[1] === "string" ? tryJson(json[1]) : json[1];
    if (isTypedData(parsed)) return typedData(parsed, chainHint, typeof json[0] === "string" ? json[0] : undefined);
  }

  if (isTypedData(json)) return typedData(json, chainHint);

  if (isObject(json) && Array.isArray(json.calls)) return fromSendCalls(json, chainHint);

  if (isObject(json) && typeof json.to === "string" && ADDRESS.test(json.to)) {
    const request: TxRequest = {
      from: typeof json.from === "string" ? json.from : undefined,
      to: json.to,
      data: typeof json.data === "string" ? json.data : typeof json.input === "string" ? json.input : "0x",
      value: json.value != null ? String(json.value) : undefined,
      chainId: (json.chainId as number | string | undefined) ?? undefined,
    };
    const auths = Array.isArray(json.authorizationList) ? json.authorizationList.filter(isObject) : [];
    const authorizations = auths
      .map((a) => ({ address: String(a.address ?? a.contractAddress ?? ""), chainId: a.chainId as number | string | undefined }))
      .filter((a) => ADDRESS.test(a.address));
    if (authorizations.length) request.authorizations = authorizations;
    return { kind: "tx-request", request, chain: chainFromId(request.chainId) ?? chainHint };
  }

  return { kind: "unknown", reason: "That JSON isn't a typed-data signature request or a transaction request." };
}

function fromSendCalls(o: Record<string, unknown>, chainHint?: ChainKey): Subject {
  const calls = (o.calls as unknown[])
    .filter(isObject)
    .filter((c) => typeof c.to === "string" && ADDRESS.test(c.to))
    .map((c) => ({ to: c.to as string, data: typeof c.data === "string" ? c.data : "0x", value: c.value != null ? String(c.value) : undefined }));
  if (!calls.length) return { kind: "unknown", reason: "That wallet_sendCalls request has no calls Signet can read." };
  const from = typeof o.from === "string" ? o.from : undefined;
  const chainId = (o.chainId as number | string | undefined) ?? undefined;
  return { kind: "tx-request", request: { from, to: calls[0].to, data: "0x", chainId, calls }, chain: chainFromId(chainId) ?? chainHint };
}

function typedData(data: TypedData, chainHint?: ChainKey, signer?: string): Subject {
  return { kind: "typed-data", data, chain: chainFromId(data.domain.chainId as number | string) ?? chainHint, signer };
}

export function chainFromId(id: number | string | undefined | null): ChainKey | undefined {
  if (id == null) return undefined;
  const n = typeof id === "string" ? Number(id.startsWith("0x") ? parseInt(id, 16) : id) : id;
  return chainById(n)?.key;
}

function isTypedData(value: unknown): value is TypedData {
  return (
    isObject(value) &&
    isObject(value.domain) &&
    isObject(value.types) &&
    typeof value.primaryType === "string" &&
    isObject(value.message)
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function tryJson(input: string): unknown {
  if (!/^[[{]/.test(input)) return undefined;
  try {
    return JSON.parse(input);
  } catch {
    return undefined;
  }
}

function tryUrl(input: string): URL | null {
  if (!/^https?:\/\//i.test(input)) return null;
  try {
    return new URL(input);
  } catch {
    return null;
  }
}

/** The question Signet answers when the user only pastes something. */
export function defaultQuestion(subject: Subject): string {
  switch (subject.kind) {
    case "address":
    case "ens":
      return "What have I approved, and what could drain me?";
    case "tx":
      return "What happened in this transaction?";
    case "typed-data":
    case "tx-request":
    case "message":
      return "What am I about to sign?";
    default:
      return "";
  }
}

export const SUPPORTED_CHAINS = Object.values(CHAINS).map((c) => ({ key: c.key, name: c.name }));
