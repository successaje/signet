import { decodeFunctionData, getAddress, parseAbi, zeroAddress, type Hex } from "viem";
import { fmtToken, shortAddr } from "../format";
import { decodeCall, type Decoded } from "./calls";

/**
 * Safe (Gnosis Safe) multisig transactions. Signers approve a SafeTx (EIP-712) and the last one
 * submits execTransaction. Both carry the same four fields that decide what really happens:
 * to, value, data and operation. Operation 1 is a delegatecall, which runs another contract's
 * code with the Safe's own storage: that is how Bybit's Safe was taken over.
 */

export const safeAbi = parseAbi([
  "function execTransaction(address to, uint256 value, bytes data, uint8 operation, uint256 safeTxGas, uint256 baseGas, uint256 gasPrice, address gasToken, address refundReceiver, bytes signatures)",
  "function addOwnerWithThreshold(address owner, uint256 _threshold)",
  "function removeOwner(address prevOwner, address owner, uint256 _threshold)",
  "function swapOwner(address prevOwner, address oldOwner, address newOwner)",
  "function changeThreshold(uint256 _threshold)",
  "function enableModule(address module)",
  "function disableModule(address prevModule, address module)",
  "function setGuard(address guard)",
  "function setFallbackHandler(address handler)",
  "function multiSend(bytes transactions)",
]);

const EXEC_TRANSACTION = "0x6a761202";
const MULTI_SEND = "0x8d80ff0a";

/** Safe's official MultiSend and MultiSendCallOnly deployments (v1.3.0 and v1.4.1): delegatecall to these is how Safe batches. */
const MULTISEND = new Set(
  [
    "0xA238CBeb142c10Ef7Ad8442C6D1f9E89e07e7761",
    "0x40A2aCCbd92BCA938b02010E17A5b8929b49130D",
    "0x998739BFdAAdde7C933B942a68053933098f9EDa",
    "0xA1dabEF33b3B82c7814B6D82A79e50F4AC44102B",
    "0x38869bf66a61cF6bDB996A6aE40D5853Fd43B526",
    "0x9641d764fc13c8B624c04430C7356C1C7C8102e2",
  ].map((a) => a.toLowerCase()),
);

export interface SafeTx {
  to: string;
  value: bigint;
  data: Hex;
  operation: number;
  gasPrice?: bigint;
  gasToken?: string;
  refundReceiver?: string;
}

export function isSafeExec(data: string): boolean {
  return data.slice(0, 10).toLowerCase() === EXEC_TRANSACTION;
}

export function decodeSafeExec(safe: string, data: Hex): Decoded {
  const [to, value, inner, operation, , , gasPrice, gasToken, refundReceiver] = decodeFunctionData({ abi: safeAbi, data }).args as unknown as [
    string,
    bigint,
    Hex,
    number,
    bigint,
    bigint,
    bigint,
    string,
    string,
  ];
  return decodeSafeTx(safe, {
    to,
    value,
    data: inner,
    operation: Number(operation),
    gasPrice,
    gasToken,
    refundReceiver,
  });
}

export function decodeSafeTx(safeAddress: string, tx: SafeTx, depth = 0): Decoded {
  const safe = getAddress(safeAddress);
  const to = getAddress(tx.to);
  const op = tx.operation === 1 ? 1 : 0;
  const fields = [
    ...(depth ? [] : [{ name: "Safe", value: safe }]),
    {
      name: depth ? `Batch call ${depth}` : "Safe calls",
      value: `${to} · ${op ? "DELEGATECALL" : "CALL"}${tx.value ? ` · ${fmtToken(tx.value, 18, "ETH")}` : ""}`,
    },
  ];
  const result = op === 1 ? delegate(safe, to, tx, depth) : to.toLowerCase() === safe.toLowerCase() ? settings(safe, tx.data) : wrap(decodeCall(to, tx.data, tx.value));
  result.fields.unshift(...fields);

  if (!depth && tx.gasPrice && tx.gasPrice > 0n) {
    const receiver = tx.refundReceiver && tx.refundReceiver !== zeroAddress ? shortAddr(getAddress(tx.refundReceiver)) : "whoever submits it";
    result.flags.push({
      severity: "warn",
      title: "The Safe pays a gas refund",
      detail: `Executing this pays gas back to ${receiver}${tx.gasToken && tx.gasToken !== zeroAddress ? ` in ${shortAddr(getAddress(tx.gasToken))}` : " in ETH"}. Normal Safe transactions don't; check that you meant it.`,
    });
  }
  return result;
}

function wrap(d: Decoded): Decoded {
  return { ...d, what: `Safe transaction: ${d.what}` };
}

function delegate(safe: string, to: string, tx: SafeTx, depth: number): Decoded {
  if (MULTISEND.has(to.toLowerCase()) && tx.data.slice(0, 10).toLowerCase() === MULTI_SEND && depth === 0) {
    const packed = decodeFunctionData({ abi: safeAbi, data: tx.data }).args[0] as Hex;
    const calls = unpackMultiSend(packed);
    const out: Decoded = {
      what: `Safe batch of ${calls.length} call${calls.length === 1 ? "" : "s"} (MultiSend)`,
      grants: [],
      outflows: [],
      flags: [],
      fields: [],
      understood: true,
    };
    calls.forEach((c, i) => {
      const d = decodeSafeTx(safe, c, i + 1);
      out.grants.push(...d.grants);
      out.outflows.push(...d.outflows);
      out.flags.push(...d.flags);
      out.fields.push(...d.fields);
      out.understood &&= d.understood;
      out.headline ??= d.flags.some((f) => f.severity === "critical") ? d.headline : undefined;
    });
    return out;
  }
  return {
    what: "Safe delegatecall",
    grants: [],
    outflows: [],
    fields: [],
    understood: true,
    headline: `Don't sign: this hands the Safe to ${shortAddr(to)}`,
    flags: [
      {
        severity: "critical",
        title: "Delegatecall: another contract would run as your Safe",
        detail: `${shortAddr(to)} isn't Safe's MultiSend. With delegatecall its code runs with the Safe's own storage, so it can replace the Safe's logic, change its owners and move everything it holds. Bybit's signers approved one of these while their screen showed a normal transfer, and lost about $1.5B.`,
      },
    ],
  };
}

function settings(safe: string, data: Hex): Decoded {
  const out: Decoded = {
    what: "Safe settings change",
    grants: [],
    outflows: [],
    flags: [],
    fields: [],
    understood: true,
  };
  const s = shortAddr(safe);
  try {
    const d = decodeFunctionData({ abi: safeAbi, data });
    const a = d.args as readonly unknown[];
    const addr = (i: number) => shortAddr(getAddress(a[i] as string));
    switch (d.functionName) {
      case "addOwnerWithThreshold":
        out.headline = `Adds ${addr(0)} as an owner of ${s} (threshold ${a[1]})`;
        out.flags.push({
          severity: "warn",
          title: "This adds an owner",
          detail: `${addr(0)} would be able to sign for ${s}. Check the address character by character.`,
        });
        break;
      case "removeOwner":
        out.headline = `Removes ${addr(1)} as an owner of ${s} (threshold ${a[2]})`;
        out.flags.push({
          severity: "warn",
          title: "This removes an owner",
          detail: `Fewer people would control ${s}. Make sure the remaining owners and threshold are what you expect.`,
        });
        break;
      case "swapOwner":
        out.headline = `Replaces owner ${addr(1)} with ${addr(2)}`;
        out.flags.push({
          severity: "warn",
          title: "This replaces an owner",
          detail: `${addr(2)} would take ${addr(1)}'s place as a signer for ${s}.`,
        });
        break;
      case "changeThreshold":
        out.headline = `Sets the signing threshold of ${s} to ${a[0]}`;
        out.flags.push({
          severity: "warn",
          title: Number(a[0]) === 1 ? "One signature would be enough" : "This changes how many signatures are needed",
          detail: `After this, ${a[0]} owner signature${Number(a[0]) === 1 ? "" : "s"} can move everything in ${s}.`,
        });
        break;
      case "enableModule":
        out.headline = `Don't sign: this lets ${addr(0)} move the Safe's funds without signatures`;
        out.flags.push({
          severity: "critical",
          title: "This enables a module",
          detail: `A module can execute any transaction from ${s} with no owner signatures at all. Only enable one you deployed or audited yourself.`,
        });
        break;
      case "disableModule":
        out.headline = `Removes module ${addr(1)} from ${s}`;
        break;
      case "setGuard":
        out.headline = (a[0] as string).toLowerCase() === zeroAddress ? `Removes the transaction guard from ${s}` : `Sets ${addr(0)} as the transaction guard of ${s}`;
        out.flags.push({
          severity: "warn",
          title: "This changes the Safe's guard",
          detail: "A guard checks every transaction. A bad one can block the Safe; removing one turns those checks off.",
        });
        break;
      case "setFallbackHandler":
        out.headline = `Sets ${addr(0)} as the fallback handler of ${s}`;
        out.flags.push({
          severity: "warn",
          title: "This changes the fallback handler",
          detail: "The handler answers calls the Safe doesn't know, including signature checks for apps. Use Safe's official one unless you know why not.",
        });
        break;
      default:
        out.understood = false;
    }
  } catch {
    out.understood = false;
  }
  return out;
}

/** MultiSend packs each call as: operation (1 byte) · to (20) · value (32) · data length (32) · data. */
function unpackMultiSend(packed: Hex): SafeTx[] {
  const hex = packed.slice(2);
  const calls: SafeTx[] = [];
  let i = 0;
  while (i + 170 <= hex.length && calls.length < 50) {
    const operation = parseInt(hex.slice(i, i + 2), 16);
    const to = `0x${hex.slice(i + 2, i + 42)}`;
    const value = BigInt(`0x${hex.slice(i + 42, i + 106)}`);
    const len = Number(BigInt(`0x${hex.slice(i + 106, i + 170)}`));
    const data = `0x${hex.slice(i + 170, i + 170 + len * 2)}` as Hex;
    calls.push({ to, value, data, operation });
    i += 170 + len * 2;
  }
  return calls;
}
