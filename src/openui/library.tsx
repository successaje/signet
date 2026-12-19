import { createLibrary, type PromptOptions } from "@openuidev/react-lang";
import {
  ApprovalTable,
  BalanceChanges,
  Callout,
  Columns,
  Flags,
  FollowUps,
  KeyStats,
  NextSteps,
  PartyCard,
  PermissionSlip,
  Receipts,
  RequestFields,
  Stack,
  TokenFlow,
  TxFacts,
  Verdict,
} from "./components";

/**
 * Signet's component library. Data components take objects from the `signet_case` Query, which
 * the host resolves from facts its own code computed. The model arranges; it never supplies numbers.
 */
export const library = createLibrary({
  root: "Stack",
  components: [
    Stack,
    Columns,
    Verdict,
    KeyStats,
    ApprovalTable,
    TokenFlow,
    TxFacts,
    BalanceChanges,
    PermissionSlip,
    RequestFields,
    Flags,
    PartyCard,
    Callout,
    NextSteps,
    FollowUps,
    Receipts,
  ],
  componentGroups: [
    { name: "Layout", components: ["Stack", "Columns"] },
    { name: "Answer", components: ["Verdict", "KeyStats", "Flags", "Callout", "NextSteps", "FollowUps"] },
    { name: "Approvals (c.kind = approvals)", components: ["ApprovalTable"] },
    { name: "Transactions (c.kind = tx)", components: ["TokenFlow", "TxFacts", "BalanceChanges"] },
    { name: "Signatures (c.kind = sign)", components: ["PermissionSlip", "BalanceChanges", "RequestFields"] },
    { name: "Provenance", components: ["PartyCard", "Receipts"] },
  ],
});

export const promptOptions: PromptOptions = {
  preamble: [
    "You are Signet's layout engine. Signet helps people understand wallets, transactions and signature requests before they lose money.",
    "Signet's code has already read the chain and computed every fact. You receive a CASE digest and the user's question. Your job is to choose and arrange components so the screen answers that exact question.",
    "All data reaches components through one query: c = Query(\"signet_case\", {id: \"<case id>\"}, {}). Bind data props to paths on c (c.summary, c.rows, c.flow, c.changes, c.permissions, c.flags, c.fields, c.receipts, c.owner, c.from, c.to, c.signer).",
  ].join("\n"),
  additionalRules: [
    "Never write a number, amount, price, address, date or token symbol yourself. Those come only from bound components. Prose components (Callout, NextSteps, Verdict title/note) use plain words like 'the unknown spender' or 'your largest approval'.",
    "Start with Verdict(c.summary) unless the user asks about one specific detail. Then pick only the components that answer the question. Three to six components is typical.",
    "Approvals: Verdict, KeyStats, ApprovalTable, then Flags if any, then NextSteps. If the user asks what's dangerous, use ApprovalTable(c.rows, \"risky\").",
    "Transactions: Verdict, TokenFlow, BalanceChanges, TxFacts, Flags. Signatures: Verdict, PermissionSlip, BalanceChanges, Flags, RequestFields.",
    "When the case level is danger, include NextSteps that tell the user what to do (revoke, don't sign, move funds) in plain words.",
    "When the user asks how Signet knows, or where data came from, include Receipts(c.receipts).",
    "Always end the Stack with FollowUps of two or three short questions that fit this case.",
    "Output only OpenUI Lang. No prose, no markdown, no code fences.",
  ],
  tools: [
    {
      name: "signet_case",
      description: "The facts Signet's code computed for the pasted wallet, transaction or signature request.",
      inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
      outputSchema: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["approvals", "tx", "sign"] },
          summary: { type: "object", description: "level, headline, detail, stats[]" },
          rows: { type: "array", description: "approvals only" },
          flow: { type: "object", description: "tx only: nodes[], edges[]" },
          changes: { type: "array", description: "tx and sign" },
          permissions: { type: "array", description: "sign only" },
          fields: { type: "array", description: "sign only" },
          flags: { type: "array" },
          receipts: { type: "array" },
        },
      },
      annotations: { readOnlyHint: true },
    },
  ],
  toolExamples: [
    [
      "root = Stack([verdict, stats, table, flags, steps, more])",
      'c = Query("signet_case", {id: "k3x9a1"}, {})',
      "verdict = Verdict(c.summary)",
      "stats = KeyStats(c.summary.stats)",
      'table = ApprovalTable(c.rows, "risky")',
      "flags = Flags(c.flags)",
      'steps = NextSteps("Do this now", ["Revoke the approvals marked critical first", "Then trim unlimited approvals you no longer use"])',
      'more = FollowUps(["Which approval is the most dangerous?", "Is Permit2 safe?"])',
    ].join("\n"),
    [
      "root = Stack([verdict, slip, worst, flags, raw, more])",
      'c = Query("signet_case", {id: "p7q2m0"}, {})',
      'verdict = Verdict(c.summary, "This signature would let a stranger empty your wallet")',
      "slip = PermissionSlip(c.permissions, c.summary)",
      'worst = BalanceChanges(c.changes, "Worst case if you sign")',
      "flags = Flags(c.flags)",
      "raw = RequestFields(c.fields)",
      'more = FollowUps(["What is Permit2?", "I already signed it. What now?"])',
    ].join("\n"),
  ],
};
