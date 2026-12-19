# Architecture

Signet answers one question per turn with a screen. The work is split so that the part that can be wrong, the model, never handles a number.

```
 paste ──► classify ──► analyze ──────────────► case ──► digest ──► model ──► OpenUI Lang ──► Renderer
            (code)      (code: RPC + Monid)    (facts)   (code)    (layout)    (stream)       │
                                                  │                                            │
                                                  └──────── signet_case Query ◄────────────────┘
                                                            resolved in the browser
```

## 1. Classify: `src/lib/classify.ts`

This step turns whatever was pasted into a typed subject: an address, an ENS name, a tx hash (including explorer URLs, which also set the chain), EIP-712 typed data, a transaction request, a message, or unknown. It accepts raw JSON, JSON-RPC envelopes (`eth_signTypedData_v4`, `eth_sendTransaction`, `personal_sign`, `eth_sign`) and `[signer, typedData]` pairs. The composer runs the same function as you type, which drives the detected-kind chip.

## 2. Analyze: `src/lib/analyze/*`

Each analyzer returns a **case**, a plain object of facts with display strings already formatted (`src/lib/facts.ts`). Formatting is done here, in code, so the model never formats a number.

| Analyzer | Reads | Produces |
| --- | --- | --- |
| `approvals.ts` | Monid · Surf wallet history (decoded approve calldata), plus common tokens × known spenders; then one multicall for live `allowance`, `isApprovedForAll` and Permit2 `allowance`; `getCode`, labels, balances and prices | `rows` (each with a risk score, reasons and **unsigned revoke calldata**), `summary`, `flags`, `coverage` |
| `tx.ts` | `getTransaction`, receipt and block; Monid · Surf `/onchain/tx` labels; 4byte for unknown selectors | `flow` (nodes and edges from every Transfer, Approval and WETH event), `changes` for the sender, fee, method |
| `sign.ts` | Pure decoding of EIP-712, calldata and messages; `getCode` and balances for the signer; an `eth_call` simulation for tx requests | `permissions` (who, what, until, worst case), worst-case `changes`, every `field` |

Every RPC read and Monid run appends a **receipt** `{source, provider, endpoint, ok, ms, costUsd}`, which the Receipts tab shows.

### Risk rules (approvals)

| Risk | When |
| --- | --- |
| critical | Spender is a plain wallet (no code), or a flagged address |
| high | Unrecognised contract with NFT collection access, or an unlimited allowance to one |
| medium | Unrecognised with a limited allowance, or a known protocol with an unlimited allowance over a large balance |
| low | Known protocol |

For signatures, an EOA spender, a Seaport listing whose consideration pays the signer nothing, and blind 32-byte hash signing are all critical.

## 3. Lay out: `src/app/api/ask/route.ts`, `src/lib/prompt.ts`

The route streams NDJSON events: `subject`, `stage` (one per analysis step, live), `case`, then `delta` chunks of OpenUI Lang, then `done` or `error`.

The model receives the system prompt that `generateSystemPrompt` builds from the generated library spec, and a short **digest** of the case: its kind, level, headline, flags and row shapes. It does not receive the raw case. Its rules forbid typing numbers, addresses or dates. It must bind data components to paths on `c`:

```
root = Stack([verdict, table, steps, more])
c = Query("signet_case", {id: "k3x9a1"}, {})
verdict = Verdict(c.summary)
table = ApprovalTable(c.rows, "risky")
steps = NextSteps("Do this now", ["Revoke the approval to the plain wallet first"])
more = FollowUps(["Which approval is the most dangerous?"])
```

Follow-up questions send the case back with the new question. The server skips analysis and asks only for a new layout.

Without a Gateway key, the three samples replay a recorded program. If the model returns nothing, the same recording is used as a fallback.

## 4. Render: `src/components/answer.tsx`, `src/openui/*`

The browser renders the stream with `<Renderer>` from `@openuidev/react-lang`. Its `toolProvider` resolves `signet_case` from the case the browser already holds, so no state is kept on the server.

The library (`src/openui/library.tsx`) holds 16 components:

- **Layout:** `Stack`, `Columns`
- **Answer:** `Verdict`, `KeyStats`, `Flags`, `Callout`, `NextSteps`, `FollowUps`
- **Approvals:** `ApprovalTable` (filters, reasons, revoke)
- **Transactions:** `TokenFlow` (an animated SVG flow diagram, `src/openui/flow.tsx`), `TxFacts`, `BalanceChanges`
- **Signatures:** `PermissionSlip`, `RequestFields`
- **Provenance:** `PartyCard`, `Receipts`

The spec at `src/generated/spec.json` is produced by `openui generate` before every `dev` and `build`. It is never written by hand.

### Number guard: `src/openui/context.tsx`

Every number found anywhere in the case is collected into a verified set. Prose props (`Callout`, `NextSteps`, the Verdict title and note) are scanned. Any number not in the set is underlined in red with an "unverified" tooltip. The rules mean this should never fire; the guard exists so you can tell if it ever does.

## 5. Act: `src/components/signet-app.tsx`

Revoke calls `{chainId, to, data}` come from the analyzer: `approve(spender, 0)`, `setApprovalForAll(operator, false)` or Permit2 `lockdown`. On click, wagmi connects the injected wallet if needed, switches chain, and calls `sendTransaction`. The user reviews and signs in their wallet. Sample cases never send anything.

## Safety rules

- The Gateway key stays on the server. The browser only talks to `/api/ask`.
- Signet never asks for, stores or signs with private keys.
- Samples are marked as sample data on every screen and can't send transactions.
- When a fact can't be read, the case says so (`coverage`, receipt notes) instead of guessing.
