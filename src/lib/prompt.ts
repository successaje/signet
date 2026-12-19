import { generateSystemPrompt } from "@openuidev/lang-core";
import librarySpec from "@/generated/spec.json";
import type { AnyCase } from "./facts";

const { promptOptions, ...library } = librarySpec as typeof librarySpec & { promptOptions: Record<string, unknown> };

export const SYSTEM_PROMPT = generateSystemPrompt({
  library: library as Parameters<typeof generateSystemPrompt>[0] extends { library: infer L } ? L : never,
  promptOptions: promptOptions as never,
});

/**
 * What the model sees about the case: enough to choose a layout, never the raw calldata.
 * Values are included so it knows the story; the rules forbid copying them into prose.
 */
export function digest(c: AnyCase): string {
  const base = { id: c.id, kind: c.kind, chain: c.chainName, level: c.summary.level, headline: c.summary.headline, flags: c.flags.map((f) => `${f.severity}: ${f.title}`) };
  switch (c.kind) {
    case "approvals":
      return JSON.stringify({
        ...base,
        owner: c.owner.label,
        approvals: c.rows.length,
        byRisk: countBy(c.rows.map((r) => r.risk)),
        top: c.rows.slice(0, 6).map((r) => ({ token: r.token.symbol, spender: r.spender.label, plainWallet: r.spender.isContract === false, known: r.spender.known, risk: r.risk, unlimited: r.unlimited })),
        coverage: c.coverage,
      });
    case "tx":
      return JSON.stringify({ ...base, method: c.method, status: c.status, movements: c.flow.edges.length, addresses: c.flow.nodes.length, changes: c.changes.length });
    case "sign":
      return JSON.stringify({
        ...base,
        format: c.format,
        what: c.what,
        permissions: c.permissions.map((p) => ({ spender: p.spender.label, plainWallet: p.spender.isContract === false, unlimited: p.unlimited, kind: p.kindLabel })),
        changes: c.changes.length,
        fields: c.fields.length,
      });
  }
}

export function userMessage(question: string, c: AnyCase): string {
  return [
    `Question: ${question}`,
    `CASE ${digest(c)}`,
    `Bind data with: c = Query("signet_case", {id: "${c.id}"}, {})`,
  ].join("\n\n");
}

function countBy(values: string[]) {
  return values.reduce<Record<string, number>>((acc, v) => ({ ...acc, [v]: (acc[v] ?? 0) + 1 }), {});
}
