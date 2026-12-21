import { encodeFunctionData, encodePacked, erc20Abi, parseAbi, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { analyzeTxRequest, analyzeTypedData } from "../src/lib/analyze/sign";
import { safeAbi } from "../src/lib/analyze/safe";

const live = process.env.LIVE ? describe : describe.skip;
const SAFE = "0x1Db92e2EeBC8E0c075a02BeA49a2935BcD2dFCF4"; // Bybit's former cold wallet Safe
const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const EOA = "0x9a1d7d5b7e1ae2d8f1be9e3b0b0aa0fb1a5c6e11";
const MULTISEND = "0x40A2aCCbd92BCA938b02010E17A5b8929b49130D";

const safeTx = (message: Record<string, unknown>) => ({
  domain: { chainId: 1, verifyingContract: SAFE },
  types: { SafeTx: [] },
  primaryType: "SafeTx",
  message: { value: "0", safeTxGas: "0", baseGas: "0", gasPrice: "0", gasToken: "0x0000000000000000000000000000000000000000", refundReceiver: "0x0000000000000000000000000000000000000000", nonce: "71", ...message },
});
const exec = (to: string, data: Hex, operation = 0) =>
  encodeFunctionData({ abi: safeAbi, functionName: "execTransaction", args: [to as Hex, 0n, data, operation, 0n, 0n, 0n, "0x0000000000000000000000000000000000000000", "0x0000000000000000000000000000000000000000", "0x"] });

live("Safe decoding (live RPC)", () => {
  it("Bybit's payload: a delegatecall dressed as a transfer", async () => {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: ["0xbDd077f651EBe7f7b3cE16fe5F2b025BE2969516", 0n] });
    const c = await analyzeTypedData(safeTx({ to: "0x96221423681A6d52E184D440a8eFCEbB105C7242", data, operation: 1 }) as never, "ethereum");
    expect(c.summary.level).toBe("danger");
    expect(c.summary.headline).toBe("Don't sign: this hands the Safe to 0x9622…7242");
    expect(c.flags[0].title).toMatch(/Delegatecall/);
  });
  it("a plain USDC payment from the Safe", async () => {
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [EOA, 1_000_000_000n] });
    const c = await analyzeTypedData(safeTx({ to: USDC, data, operation: 0 }) as never, "ethereum");
    expect(c.summary.level).toBe("safe");
    expect(c.summary.headline).toBe("Sends 1,000 USDC");
    expect(c.what).toBe("Safe transaction: transfer");
  });
  it("execTransaction adding an owner", async () => {
    const inner = encodeFunctionData({ abi: safeAbi, functionName: "addOwnerWithThreshold", args: [EOA, 1n] });
    const c = await analyzeTxRequest({ to: SAFE, data: exec(SAFE, inner) }, "ethereum");
    expect(c.summary.level).toBe("caution");
    expect(c.summary.headline).toMatch(/^Adds 0x9a1d…6e11 as an owner of 0x1db9…fcf4 \(threshold 1\)$/i);
  });
  it("MultiSend batch hiding an approval to a plain wallet", async () => {
    const approve = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [EOA, 2n ** 256n - 1n] });
    const pay = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [EOA, 5_000_000n] });
    const pack = (data: Hex) => encodePacked(["uint8", "address", "uint256", "uint256", "bytes"], [0, USDC, 0n, BigInt((data.length - 2) / 2), data]);
    const batch = encodeFunctionData({ abi: parseAbi(["function multiSend(bytes transactions)"]), functionName: "multiSend", args: [`0x${pack(approve).slice(2)}${pack(pay).slice(2)}` as Hex] });
    const c = await analyzeTypedData(safeTx({ to: MULTISEND, data: batch, operation: 1 }) as never, "ethereum");
    expect(c.what).toBe("Safe batch of 2 calls (MultiSend)");
    expect(c.summary.level).toBe("danger");
    expect(c.summary.headline).toMatch(/^Don't sign: 0x9a1d…6e11 could take/);
  });
  it("Radiant-style ownership transfer", async () => {
    const data = encodeFunctionData({ abi: parseAbi(["function transferOwnership(address)"]), functionName: "transferOwnership", args: [EOA] });
    const c = await analyzeTypedData(safeTx({ to: USDC, data, operation: 0 }) as never, "ethereum");
    expect(c.summary.level).toBe("caution");
    expect(c.summary.headline).toMatch(/^Hands control of 0xa0b8…eb48 to 0x9a1d…6e11$/i);
  });
});
