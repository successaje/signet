import { getAddress } from "viem";
import { CHAINS, type ChainKey } from "../chains";
import type { Flag } from "../facts";
import { shortAddr } from "../format";
import { monidEnabled, monidWalletHistory, type Receipt, type SurfHistoryItem } from "../monid";
import type { Field } from "./calls";

/**
 * Address poisoning: an attacker makes an address that starts and ends like one you use, sends you a
 * dust or zero-value transfer from it so it shows up in your history, and waits for you to copy it.
 * Wallets shorten addresses to 0x1234…abcd, so the ends are all most people check.
 *
 * Each recipient is compared with the sender's own address and every address in their recent
 * history (Monid · Surf). Real lookalikes are made on purpose; a chance match of five or more
 * characters at the ends is about one in a million per pair.
 */

/** How many hex characters two addresses share at the start and at the end (after 0x). */
export function endsMatch(a: string, b: string): { start: number; end: number } {
  const x = a.toLowerCase().slice(2);
  const y = b.toLowerCase().slice(2);
  let start = 0;
  while (start < 40 && x[start] === y[start]) start++;
  let end = 0;
  while (end < 40 && x[39 - end] === y[39 - end]) end++;
  return { start, end };
}

/** A different address that would pass a glance: both ends match, five or more characters between them. */
export function isLookalike(a: string, b: string): boolean {
  if (a.toLowerCase() === b.toLowerCase()) return false;
  const { start, end } = endsMatch(a, b);
  return start >= 2 && end >= 2 && start + end >= 5;
}

// One wallet's history is often needed twice in a row (a check, then a follow-up): keep it for five minutes.
const cache = new Map<string, { at: number; rows: SurfHistoryItem[] }>();
async function recentHistory(owner: string, chain: ChainKey, receipts: Receipt[]): Promise<SurfHistoryItem[] | null> {
  const key = `${chain}:${owner.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 5 * 60_000) return hit.rows;
  // Surf wants a lowercase address, and sometimes answers a run with no output: one retry clears most of those.
  const rows = (await monidWalletHistory(owner.toLowerCase(), CHAINS[chain].surf, receipts, 3)) ?? (await monidWalletHistory(owner.toLowerCase(), CHAINS[chain].surf, receipts, 3));
  if (rows) cache.set(key, { at: Date.now(), rows });
  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  return rows;
}

export async function checkRecipients(
  chain: ChainKey,
  owner: string | undefined,
  recipients: string[],
  receipts: Receipt[],
): Promise<{ flags: Flag[]; fields: Field[]; suspect?: string }> {
  const flags: Flag[] = [];
  let suspect: string | undefined;
  const fields: Field[] = [];
  const targets = [...new Set(recipients.filter(Boolean).map((r) => r.toLowerCase()))].filter((r) => r !== owner?.toLowerCase());
  if (!targets.length) return { flags, fields };
  if (!owner) {
    fields.push({ name: "Lookalike check", value: "Needs the sender's address (from) to compare with their history" });
    return { flags, fields };
  }
  const me = owner.toLowerCase();
  const history = monidEnabled() ? await recentHistory(owner, chain, receipts) : null;
  const sentTo = new Set((history ?? []).filter((h) => h.from_address === me).map((h) => h.to_address));
  const seen = new Set<string>();
  for (const h of history ?? []) for (const a of [h.from_address, h.to_address]) if (a && a !== me) seen.add(a);
  const fromThem = new Map<string, number[]>();
  for (const h of history ?? []) if (h.to_address === me) fromThem.set(h.from_address, [...(fromThem.get(h.from_address) ?? []), Number(h.value) || 0]);

  for (const r of targets) {
    // The owner's own address counts too: people send to themselves between wallets, and poisoners copy it.
    const best = [me, ...seen]
      .filter((a) => isLookalike(r, a))
      .map((a) => ({ a, ...endsMatch(r, a) }))
      .sort((x, y) => y.start + y.end - (x.start + x.end))[0];
    const dustOnly = !sentTo.has(r) && (fromThem.get(r)?.every((v) => v < 0.001) ?? false);
    if (best) {
      const serious = best.start + best.end >= 7 || dustOnly;
      if (serious) suspect ??= r;
      const own = best.a === me;
      flags.push({
        severity: serious ? "critical" : "warn",
        title: own ? "The recipient looks like your own address" : "The recipient looks like an address you've used",
        detail: `${shortAddr(getAddress(r))} shares ${best.start} characters at the start and ${best.end} at the end with ${own ? "your address" : "an address from your history"}, ${shortAddr(getAddress(best.a))}, but it's a different address. Check every character before sending.${dustOnly ? " It has only ever sent you dust, which is how poisoners plant their address in your history." : ""}`,
      });
    } else if (dustOnly)
      flags.push({
        severity: "warn",
        title: "This address has only ever sent you dust",
        detail: `${shortAddr(getAddress(r))} appears in your history only as the sender of zero or near-zero transfers, and you've never sent to it. Poisoners do this so their address sits in your history, ready to be copied.`,
      });
    else if (sentTo.has(r)) flags.push({ severity: "info", title: "You've sent to this address before", detail: `${shortAddr(getAddress(r))} is in your recent outgoing history.` });
  }
  if (!history) {
    fields.push({ name: "Lookalike check", value: `Compared with your own address only (${monidEnabled() ? "history unavailable" : "history needs a Monid key"})` });
    return { flags, fields, suspect };
  }
  fields.push({ name: "Lookalike check", value: `Compared with your address and ${seen.size} addresses from your last ${history.length} transactions (Monid · Surf)` });
  return { flags, fields, suspect };
}
