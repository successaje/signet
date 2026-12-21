import { getAddress, type Hex } from "viem";
import type { Flag } from "../facts";
import { shortAddr } from "../format";
import { knownLabel } from "../known";
import { decodeCall, type Decoded, type Field } from "./calls";

/**
 * EIP-7702 and the batches it enables. After Pectra a wallet can point its address at a contract's
 * code (an authorization), and apps can ask it to run several calls behind one confirmation
 * (wallet_sendCalls, EIP-5792). Both turned into phishing: the $1.54M loss of Aug 2025 was a batch
 * of transfers and approvals signed as one prompt.
 */

/** wallet_sendCalls: every call decoded, merged into one picture of what the single confirmation allows. */
export function decodeBatch(calls: { to: string; data?: string; value?: string }[]): Decoded {
  const out: Decoded = { what: `Batch of ${calls.length} call${calls.length === 1 ? "" : "s"} (wallet_sendCalls)`, grants: [], outflows: [], flags: [], fields: [], understood: true };
  const unread: string[] = [];
  calls.forEach((c, i) => {
    const d = decodeCall(c.to, (c.data ?? "0x") as Hex, c.value ? BigInt(c.value) : 0n);
    out.grants.push(...d.grants);
    out.outflows.push(...d.outflows);
    out.flags.push(...d.flags);
    out.fields.push({ name: `Call ${i + 1}`, value: `${d.what} on ${getAddress(c.to)}` }, ...d.fields);
    out.headline ??= d.headline;
    if (!d.understood) unread.push(`call ${i + 1} (${shortAddr(getAddress(c.to))})`);
  });
  const moving = out.grants.length + out.outflows.length;
  if (calls.length > 1 && moving)
    out.flags.push({
      severity: "warn",
      title: `${calls.length} actions behind one confirmation`,
      detail: `Your wallet would run all of these together. A batch like this hid the transfers in the $1.54M EIP-7702 phishing of Aug 2025. Every approval and transfer in it is listed below; sign only if you expected each one.`,
    });
  if (unread.length) {
    out.understood = false;
    out.flags.push({ severity: "warn", title: "Signet can't fully decode part of this batch", detail: `It can't read ${unread.join(", ")}. Only continue if you trust those contracts.` });
  }
  return out;
}

/** EIP-7702 authorizations: whose code this address would run from now on. */
export function decodeAuthorizations(auths: { address: string; chainId?: number | string }[]): { flags: Flag[]; fields: Field[]; headline?: string; what: string } {
  const flags: Flag[] = [];
  const fields: Field[] = [];
  let headline: string | undefined;
  for (const a of auths) {
    const delegate = getAddress(a.address);
    const name = knownLabel(delegate);
    const everyChain = a.chainId != null && Number(a.chainId) === 0;
    fields.push({ name: "Delegates this wallet to", value: `${name ? `${name} · ` : ""}${delegate}${everyChain ? " · on every chain" : ""}` });
    if (/^0x0{40}$/i.test(delegate)) {
      flags.push({ severity: "info", title: "This removes a 7702 delegation", detail: "The address goes back to being a plain wallet. That is always safe." });
      headline ??= "Removes this wallet's smart-account code";
    } else if (name) {
      flags.push({ severity: "info", title: `Upgrades this wallet to a smart account (${name})`, detail: "A known delegate. The wallet keeps its address and key, and can run batches from now on. Check each batch you're asked to sign." });
      headline ??= `Upgrades this wallet to a ${name} smart account`;
    } else {
      flags.push({
        severity: "critical",
        title: "Hands your wallet to unknown code",
        detail: `A 7702 authorization makes your address run ${shortAddr(delegate)}'s code. Whoever wrote that code can move everything in the wallet, now and later, until you delegate again. Wallets only ask for this from their own settings, never from a website.`,
      });
      headline = `Don't sign: this hands your wallet to ${shortAddr(delegate)}`;
    }
    if (everyChain)
      flags.push({ severity: "warn", title: "Valid on every chain", detail: "This authorization has chain ID 0, so it applies on every EVM chain where this address exists." });
  }
  return { flags, fields, headline, what: auths.length === 1 ? "EIP-7702 delegation" : `${auths.length} EIP-7702 delegations` };
}

/** MetaMask Delegation Framework: a signed Delegation lets `delegate` act for a smart account within its caveats. */
export function decodeDelegation(m: Record<string, unknown>): { flags: Flag[]; fields: Field[]; headline: string; what: string } {
  const delegate = getAddress(String(m.delegate));
  const caveats = Array.isArray(m.caveats) ? (m.caveats as Record<string, unknown>[]) : [];
  const fields: Field[] = [{ name: "Delegate", value: delegate }];
  if (typeof m.delegator === "string") fields.push({ name: "Delegator (your account)", value: getAddress(m.delegator) });
  caveats.forEach((c, i) => fields.push({ name: `Caveat ${i + 1}`, value: `enforcer ${typeof c.enforcer === "string" ? getAddress(c.enforcer) : "?"}` }));
  if (!caveats.length)
    return {
      what: "Delegation with no limits",
      headline: `Don't sign: ${shortAddr(delegate)} could act as your account with no limits`,
      fields,
      flags: [
        {
          severity: "critical",
          title: "A delegation with no caveats",
          detail: `${shortAddr(delegate)} could make any call from your account, including moving every token in it, for as long as the delegation stands.`,
        },
      ],
    };
  return {
    what: `Delegation with ${caveats.length} caveat${caveats.length === 1 ? "" : "s"}`,
    headline: `Lets ${shortAddr(delegate)} act for your account, within ${caveats.length} limit${caveats.length === 1 ? "" : "s"}`,
    fields,
    flags: [
      {
        severity: "warn",
        title: "Signet can't read the caveats",
        detail: "Caveats are the limits on what the delegate may do. Signet lists their enforcer contracts but can't yet say what each allows, so check them in the app that asked.",
      },
    ],
  };
}
