import { describe, expect, it } from "vitest";
import { analyzeApprovals } from "@/lib/analyze/approvals";
import { analyzeTx } from "@/lib/analyze/tx";
import { analyzeTypedData } from "@/lib/analyze/sign";

// Hits real RPCs and Monid. Run with: LIVE=1 npx vitest run tests/live.test.ts
const live = process.env.LIVE ? describe : describe.skip;

live("live analyzers", () => {
  it("approvals", async () => {
    const c = await analyzeApprovals("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "ethereum", (s) => console.log("·", s));
    console.log(JSON.stringify({ summary: c.summary, rows: c.rows.slice(0, 3), coverage: c.coverage, receipts: c.receipts }, null, 1).slice(0, 3500));
    expect(c.summary.headline).toBeTruthy();
  });
  it("tx", async () => {
    const c = await analyzeTx("0xcc8eb94de0b631ef3bc29912e86f2528745269cc16026d89172f28e7422dd044", "ethereum", undefined, (s) => console.log("·", s));
    console.log(JSON.stringify({ summary: c.summary, method: c.method, changes: c.changes, flow: c.flow, flags: c.flags }, null, 1).slice(0, 3000));
    // USDC in, ETH paid back by an internal call (no log): both sides must show.
    expect(c.summary.headline).toMatch(/^Swapped [\d,.]+ USDC for [\d.]+ ETH$/);
    expect(c.changes.map((x) => `${x.direction}:${x.symbol}`).sort()).toEqual(["in:ETH", "out:USDC"]);
  });
  it("tx through the sender's own contract", async () => {
    const c = await analyzeTx("0xe616af297969b734a3bbff51a7ba3cf5b59eedb0d5fad753dcbe371a81e33600", "ethereum");
    expect(c.summary.headline).toMatch(/^Its contract .+ swapped .+ WETH for .+ USDC$/);
    expect(c.changes.every((x) => x.owner)).toBe(true);
  });
  it("plain ETH drain from a 7702-delegated wallet", async () => {
    const c = await analyzeTx("0x229790b8895f36e3bc878d421162b2e6d2ae95d5fe82f687d599813e6b29f7f4", "ethereum");
    expect(c.from.isContract).toBe(false);
    expect(c.from.delegate?.name).toBe("MetaMask 7702 Delegator");
    expect(c.summary.headline).toMatch(/^Sent 2\.0802 ETH to 0x7d3f/);
    expect(c.summary.detail).toMatch(/sent a plain transfer to/);
    expect(c.summary.level).toBe("caution");
    expect(c.flags.map((f) => f.title)).toEqual(expect.arrayContaining(["Sent to an unknown wallet", "The sender is a 7702 smart account"]));
  });
  it("typed data permit2 to an EOA", async () => {
    const c = await analyzeTypedData(
      {
        domain: { name: "Permit2", chainId: 1, verifyingContract: "0x000000000022D473030F116dDEE9F6B43aC78BA3" },
        types: { PermitSingle: [], PermitDetails: [] },
        primaryType: "PermitSingle",
        message: {
          details: { token: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", amount: "1461501637330902918203684832716283019655932542975", expiration: "1830000000", nonce: "0" },
          spender: "0x9a1D7d5b7E1Ae2D8f1bE9E3b0b0aA0Fb1a5c6E11",
          sigDeadline: "1830000000",
        },
      },
      "ethereum",
      "0x47ac0Fb4F2D84898e4D9E7b4DaB3C24507a6D503",
      (s) => console.log("·", s),
    );
    console.log(JSON.stringify({ summary: c.summary, permissions: c.permissions, changes: c.changes, flags: c.flags }, null, 1).slice(0, 3000));
    expect(c.summary.level).toBe("danger");
  });
});
