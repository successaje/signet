import { encodeAbiParameters, encodeFunctionData, erc20Abi, parseAbi, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { analyze } from "../src/lib/analyze";
import { classify } from "../src/lib/classify";

const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const ME = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
const THIEF = "0x9a1d7d5b7e1ae2d8f1be9e3b0b0aa0fb1a5c6e11";
const METAMASK_DELEGATOR = "0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B";
const approve = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [THIEF, 2n ** 256n - 1n] });
const pay = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [THIEF, 25_000_000n] });
const sendCalls = { method: "wallet_sendCalls", params: [{ version: "2.0.0", chainId: "0x1", from: ME, atomicRequired: true, calls: [{ to: USDC, data: approve }, { to: USDC, data: pay }] }] };

describe("classifying 7702-era requests", () => {
  it("reads a wallet_sendCalls envelope as a batch", () => {
    const s = classify(JSON.stringify(sendCalls));
    expect(s.kind).toBe("tx-request");
    if (s.kind === "tx-request") expect(s.request.calls).toHaveLength(2);
  });
  it("reads a type-4 authorization list", () => {
    const s = classify(JSON.stringify({ from: ME, to: ME, data: "0x", authorizationList: [{ address: THIEF, chainId: "0x0", nonce: "0x1" }] }));
    expect(s.kind === "tx-request" && s.request.authorizations?.[0].address).toBe(THIEF);
  });
});

const live = process.env.LIVE ? describe : describe.skip;
const run = (input: unknown) => analyze(classify(JSON.stringify(input)), "ethereum", () => {});

live("7702 decoding (live RPC)", () => {
  it("a sendCalls batch hiding an approval and a transfer to a plain wallet", async () => {
    const c = await run(sendCalls);
    if (c.kind !== "sign") throw new Error(c.kind);
    expect(c.summary.level).toBe("danger");
    expect(c.what).toBe("Batch of 2 calls (wallet_sendCalls)");
    expect(c.flags.map((f) => f.title)).toEqual(expect.arrayContaining(["2 actions behind one confirmation", "The spender is a plain wallet, not an app"]));
  });
  it("an authorization to unknown code, valid on every chain", async () => {
    const c = await run({ from: ME, to: ME, data: "0x", authorizationList: [{ address: THIEF, chainId: "0x0", nonce: "0x1" }] });
    if (c.kind !== "sign") throw new Error(c.kind);
    expect(c.summary.level).toBe("danger");
    expect(c.summary.headline).toMatch(/^Don't sign: this hands your wallet to 0x9a1d…6e11$/i);
    expect(c.flags.map((f) => f.title)).toContain("Valid on every chain");
  });
  it("an authorization to MetaMask's delegator", async () => {
    const c = await run({ from: ME, to: ME, data: "0x", authorizationList: [{ address: METAMASK_DELEGATOR, chainId: "0x1", nonce: "0x1" }] });
    if (c.kind !== "sign") throw new Error(c.kind);
    expect(c.summary.level).toBe("safe");
    expect(c.summary.headline).toBe("Upgrades this wallet to a MetaMask 7702 Delegator smart account");
  });
  it("a smart account's own execute batch", async () => {
    const mode = `0x01${"00".repeat(31)}` as Hex;
    const exec = encodeAbiParameters([{ type: "tuple[]", components: [{ name: "target", type: "address" }, { name: "value", type: "uint256" }, { name: "callData", type: "bytes" }] }], [[{ target: USDC, value: 0n, callData: pay }]]);
    const data = encodeFunctionData({ abi: parseAbi(["function execute(bytes32 mode, bytes executionCalldata)"]), functionName: "execute", args: [mode, exec] });
    const c = await run({ from: ME, to: ME, data });
    if (c.kind !== "sign") throw new Error(c.kind);
    expect(c.what).toBe("Smart account execute (1 call)");
    expect(c.summary.headline).toBe("Sends 25 USDC");
  });
  it("a delegation signature with no caveats", async () => {
    const c = await run({
      domain: { name: "DelegationManager", version: "1", chainId: 1, verifyingContract: "0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3" },
      types: { Delegation: [] },
      primaryType: "Delegation",
      message: { delegate: THIEF, delegator: ME, authority: `0x${"ff".repeat(32)}`, caveats: [], salt: "0" },
    });
    if (c.kind !== "sign") throw new Error(c.kind);
    expect(c.summary.level).toBe("danger");
    expect(c.summary.headline).toMatch(/^Don't sign: 0x9a1d…6e11 could act as your account with no limits$/i);
  });
});
