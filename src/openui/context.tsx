import { createContext, useContext } from "react";
import type { AnyCase, Unsigned } from "@/lib/facts";

/** What generated components can reach in the host app: the case, the wallet, and the conversation. */
export interface SignetHost {
  case: AnyCase | null;
  /** Number-like strings that appear in the case: prose may only use these. */
  verified: Set<string>;
  ask: (question: string) => void;
  revoke: (call: Unsigned) => Promise<void>;
  revoking: Record<string, "pending" | "done" | "error">;
}

export const SignetContext = createContext<SignetHost>({
  case: null,
  verified: new Set(),
  ask: () => {},
  revoke: async () => {},
  revoking: {},
});

export const useSignet = () => useContext(SignetContext);

const NUMBER = /\$?\d[\d,]*(?:\.\d+)?%?[KMB]?/g;

export function normalizeNumber(token: string): string {
  return token.replace(/[$,%]/g, "").replace(/\.0+$/, "").toUpperCase();
}

/** Every number-like token in the case, normalised, so prose can be checked against it. */
export function verifiedNumbers(value: unknown): Set<string> {
  const set = new Set<string>();
  const text = JSON.stringify(value ?? {});
  for (const m of text.match(NUMBER) ?? []) set.add(normalizeNumber(m));
  return set;
}

/** Splits prose into plain text and number tokens, marking numbers the case doesn't contain. */
export function guardText(text: string, verified: Set<string>): { text: string; verified: boolean | null }[] {
  const parts: { text: string; verified: boolean | null }[] = [];
  let last = 0;
  for (const m of text.matchAll(NUMBER)) {
    const i = m.index ?? 0;
    if (i > last) parts.push({ text: text.slice(last, i), verified: null });
    const n = normalizeNumber(m[0]);
    // Single digits ("two steps", "step 1") are wording, not data.
    const ok = n.length === 1 || verified.has(n);
    parts.push({ text: m[0], verified: ok });
    last = i + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), verified: null });
  return parts;
}
