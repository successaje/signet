import { decodeFunctionData, getAddress, parseAbi, type Hex } from "viem";
import type { Flag } from "../facts";
import { shortAddr } from "../format";
import { erc20Abi, KNOWN_SELECTORS, nftAbi, PERMIT2, permit2Abi } from "../known";

export interface Grant {
  token: string;
  spender: string;
  amount: bigint | null; // null = every NFT in a collection
  expiration?: number;
  kindLabel: string;
}

export interface Outflow {
  token: string; // "native" or token address
  amount: bigint | null; // null = NFT
  tokenId?: string;
  to?: string;
}

export type Field = { name: string; value: string };

/** What one contract call does, decoded by code. `understood` is false when Signet can only name the selector. */
export interface Decoded {
  what: string;
  grants: Grant[];
  outflows: Outflow[];
  flags: Flag[];
  fields: Field[];
  understood: boolean;
  /** A specific headline when the call isn't about tokens (an owner change, a delegatecall). */
  headline?: string;
}

const adminAbi = parseAbi([
  "function transferOwnership(address newOwner)",
  "function upgradeTo(address newImplementation)",
  "function upgradeToAndCall(address newImplementation, bytes data)",
]);

export function decodeCall(target: string, data: Hex, value: bigint): Decoded {
  const to = target.toLowerCase();
  const selector = data === "0x" ? "0x" : data.slice(0, 10).toLowerCase();
  const out: Decoded = {
    what: KNOWN_SELECTORS[selector] ?? `Contract call ${selector}`,
    grants: [],
    outflows: [],
    flags: [],
    fields: [],
    understood: data === "0x",
  };
  if (value > 0n) out.outflows.push({ token: "native", amount: value, to });
  try {
    if (to === PERMIT2) {
      const d = decodeFunctionData({ abi: permit2Abi, data });
      if (d.functionName === "approve") {
        out.grants.push({
          token: d.args[0] as string,
          spender: d.args[1] as string,
          amount: d.args[2] as bigint,
          expiration: Number(d.args[3]),
          kindLabel: "Permit2 allowance",
        });
        out.understood = true;
      }
    } else if (selector === "0xa22cb465") {
      const d = decodeFunctionData({ abi: nftAbi, data });
      if (d.functionName === "setApprovalForAll") {
        if (d.args[1])
          out.grants.push({
            token: to,
            spender: d.args[0] as string,
            amount: null,
            kindLabel: "Collection-wide NFT access",
          });
        else
          out.flags.push({
            severity: "info",
            title: "This removes an approval",
            detail: "Revoking access is always safe.",
          });
        out.understood = true;
      }
    } else if (selector === "0x42842e0e") {
      const d = decodeFunctionData({ abi: nftAbi, data });
      out.outflows.push({
        token: to,
        amount: null,
        tokenId: String(d.args[2]),
        to: d.args[1] as string,
      });
      out.understood = true;
    } else if (["0x095ea7b3", "0x39509351", "0xa9059cbb", "0x23b872dd"].includes(selector)) {
      const d = decodeFunctionData({ abi: erc20Abi, data });
      if (d.functionName === "approve" || d.functionName === "increaseAllowance") {
        const amount = d.args[1] as bigint;
        if (amount === 0n)
          out.flags.push({
            severity: "info",
            title: "This removes an approval",
            detail: "Setting an allowance to zero is always safe.",
          });
        else
          out.grants.push({
            token: to,
            spender: d.args[0] as string,
            amount,
            kindLabel: "Spend permission",
          });
      } else if (d.functionName === "transfer")
        out.outflows.push({
          token: to,
          amount: d.args[1] as bigint,
          to: d.args[0] as string,
        });
      else if (d.functionName === "transferFrom")
        out.outflows.push({
          token: to,
          amount: d.args[2] as bigint,
          to: d.args[1] as string,
        });
      out.understood = true;
    } else if (selector === "0xf2fde38b") {
      const owner = getAddress(decodeFunctionData({ abi: adminAbi, data }).args[0] as string);
      out.what = "Ownership transfer";
      out.understood = true;
      out.headline = `Hands control of ${shortAddr(getAddress(to))} to ${shortAddr(owner)}`;
      out.fields.push({ name: "New owner", value: owner });
      out.flags.push({
        severity: "warn",
        title: "This changes who controls a contract",
        detail: `${shortAddr(owner)} would own ${shortAddr(getAddress(to))} and could change or drain whatever it controls. Radiant Capital lost about $50M to a signature like this. Only sign if you planned this exact change and the address is the one you expect.`,
      });
    } else if (selector === "0x3659cfe6" || selector === "0x4f1ef286") {
      const impl = getAddress(decodeFunctionData({ abi: adminAbi, data }).args[0] as string);
      out.what = "Contract upgrade";
      out.understood = true;
      out.headline = `Replaces the code of ${shortAddr(getAddress(to))}`;
      out.fields.push({ name: "New implementation", value: impl });
      out.flags.push({
        severity: "warn",
        title: "This replaces a contract's code",
        detail: `${shortAddr(getAddress(to))} would run ${shortAddr(impl)} from now on. New code can do anything the contract can, including moving funds it holds.`,
      });
    }
  } catch {
    // Calldata that doesn't match its selector's ABI: leave it marked as not understood.
  }
  return out;
}
