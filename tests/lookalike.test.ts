import { encodeFunctionData, erc20Abi } from "viem";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The wallet that lost 1,155 WBTC to address poisoning in May 2024 (PeckShield: 0x1E22…8FD5).
const VICTIM = "0x1e227979f0b5bc691a70deaed2e0f39a6f538fd5";
// A real address in its history that has only ever sent it dust, and imitates its own address.
const DUSTER = "0x1e202652f85eefa2672c39c4d40f8d3b81012dd5";
const FRIEND = "0x2552d16492f68f1949ebdcfb71aca22b2ae5177f"; // a real recipient of the victim's sends
const FRIEND_TWIN = "0x2552aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa177f";

// Rows shaped like Monid · Surf /wallet/history, taken from the victim's real history.
const ROWS = [
  { tx_hash: "0x01", tx_type: "receive", from_address: DUSTER, to_address: VICTIM, value: "0.00001", timestamp: 1756083647 },
  { tx_hash: "0x02", tx_type: "send", from_address: VICTIM, to_address: FRIEND, value: "30.9", timestamp: 1716000000 },
];
const history = vi.fn(async () => ROWS);
vi.mock("../src/lib/monid", async (load) => ({ ...(await load<typeof import("../src/lib/monid")>()), monidEnabled: () => true, monidWalletHistory: () => history() }));
const { checkRecipients, endsMatch, isLookalike } = await import("../src/lib/analyze/lookalike");

describe("lookalike matching", () => {
  it("counts matching characters at both ends", () => {
    expect(endsMatch(VICTIM, DUSTER)).toEqual({ start: 3, end: 2 });
    expect(isLookalike(VICTIM, DUSTER)).toBe(true);
  });
  it("ignores the same address and unrelated ones", () => {
    expect(isLookalike(VICTIM, VICTIM.toUpperCase().replace("0X", "0x"))).toBe(false);
    expect(isLookalike(VICTIM, "0xd8da6bf26964af9d7eed9e03e53415d37aa96045")).toBe(false);
  });
});

describe("checking recipients against history", () => {
  beforeEach(() => history.mockClear());
  it("the real dust address that imitates the victim is critical", async () => {
    const r = await checkRecipients("ethereum", VICTIM, [DUSTER], []);
    expect(r.suspect).toBe(DUSTER);
    expect(r.flags[0]).toMatchObject({ severity: "critical", title: "The recipient looks like your own address" });
    expect(r.flags[0].detail).toMatch(/only ever sent you dust/);
  });
  it("a twin of an address the wallet really paid", async () => {
    const r = await checkRecipients("base", VICTIM, [FRIEND_TWIN], []);
    expect(r.flags[0]).toMatchObject({ severity: "critical", title: "The recipient looks like an address you've used" });
  });
  it("an address the wallet has paid before", async () => {
    const r = await checkRecipients("arbitrum", VICTIM, [FRIEND], []);
    expect(r.suspect).toBeUndefined();
    expect(r.flags).toEqual([expect.objectContaining({ severity: "info", title: "You've sent to this address before" })]);
  });
  it("says what it compared, and asks for a sender when there is none", async () => {
    const r = await checkRecipients("optimism", VICTIM, ["0xd8da6bf26964af9d7eed9e03e53415d37aa96045"], []);
    expect(r.flags).toEqual([]);
    expect(r.fields[0].value).toBe("Compared with your address and 2 addresses from your last 2 transactions (Monid · Surf)");
    expect((await checkRecipients("ethereum", undefined, [DUSTER], [])).fields[0].value).toMatch(/Needs the sender's address/);
  });
});

// The whole path, with live RPC: a send request to a 4 + 4 lookalike of the sender's own address.
const live = process.env.LIVE ? describe : describe.skip;
live("lookalike in a signature request (live RPC)", () => {
  it("stamps Don't send", async () => {
    const { analyzeTxRequest } = await import("../src/lib/analyze/sign");
    const fake = `0x1e22${"0".repeat(32)}8fd5`;
    const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [fake as `0x${string}`, 1_000_000n] });
    const c = await analyzeTxRequest({ from: VICTIM, to: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", data }, "polygon");
    expect(c.summary.level).toBe("danger");
    expect(c.summary.headline).toMatch(/^Don't send: 0x1e22…8fd5 only looks like an address you know$/i);
  });
});
