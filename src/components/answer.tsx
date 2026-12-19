"use client";

import { Renderer, type OpenUIError } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import type { AnyCase } from "@/lib/facts";
import { ReceiptList } from "@/openui/components";
import { SignetContext, verifiedNumbers, type SignetHost } from "@/openui/context";
import { library } from "@/openui/library";

export interface Turn {
  id: string;
  question: string;
  label: string;
  stages: { text: string; at: number }[];
  case: AnyCase | null;
  program: string;
  status: "analyzing" | "streaming" | "done" | "error";
  error?: string;
  mode?: "live" | "replay";
  model?: string;
  startedAt: number;
  firstPaintMs?: number;
}

export function Answer({ turn, host, onAsk }: { turn: Turn; host: Omit<SignetHost, "case" | "verified">; onAsk: (q: string) => void }) {
  const [view, setView] = useState<"screen" | "source" | "receipts">("screen");
  const [errors, setErrors] = useState<OpenUIError[]>([]);
  const verified = useMemo(() => verifiedNumbers(turn.case), [turn.case]);
  const value = useMemo<SignetHost>(() => ({ ...host, case: turn.case, verified }), [host, turn.case, verified]);
  const tools = useMemo(() => ({ signet_case: async () => turn.case }), [turn.case]);
  const streaming = turn.status === "streaming";
  const tokens = Math.round(turn.program.length / 3.6);

  return (
    <section className="scroll-mt-24">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[12px] text-muted">
            <span className="rounded-sm bg-surface-2 px-2.5 py-0.5 font-medium text-ink-2">{turn.label}</span>
            {turn.case ? <span>{turn.case.chainName}</span> : null}
            {turn.case?.sample ? (
              <span className="rounded-sm px-2.5 py-0.5 font-medium" style={{ background: "var(--brass-soft)", color: "var(--brass)" }}>
                Sample data
              </span>
            ) : null}
          </div>
          <h2 className="font-display text-[28px] uppercase leading-[1] text-ink sm:text-[36px]">
            <span className="text-brass">&gt; </span>
            {turn.question}
          </h2>
        </div>
        {turn.program ? (
          <div className="flex rounded-sm border border-line bg-surface p-0.5 text-[12.5px]">
            {(["screen", "source", "receipts"] as const).map((v) => (
              <button key={v} type="button" onClick={() => setView(v)} className={`focus-ring relative rounded-sm px-3 py-1.5 capitalize transition ${view === v ? "text-ink" : "text-muted hover:text-ink"}`}>
                {view === v ? <motion.span layoutId={`view-${turn.id}`} className="absolute inset-0 rounded-sm bg-surface-2" /> : null}
                <span className="relative uppercase tracking-[0.1em]">{v === "source" ? "openui lang" : v}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <Pipeline turn={turn} />

      <AnimatePresence>
        {turn.status === "error" ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card mt-4 flex gap-4 p-5" style={{ borderColor: "color-mix(in srgb, var(--danger) 30%, var(--line))" }}>
            <span className="grid size-7 shrink-0 place-items-center rounded-sm bg-danger text-[13px] font-bold text-white">!</span>
            <div>
              <div className="text-[15px] font-semibold text-ink">Signet couldn&apos;t finish this one</div>
              <p className="mt-1 text-[14px] text-ink-2">{turn.error}</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {turn.program ? (
        <div className="mt-4">
          <div className={view === "screen" ? "" : "hidden"}>
            <SignetContext.Provider value={value}>
              <Renderer
                response={turn.program}
                library={library}
                isStreaming={streaming}
                toolProvider={tools}
                onError={(e) => setErrors(e.filter((x) => (x as { severity?: string }).severity !== "warning"))}
                onAction={(event) => {
                  if (event.type === "continue_conversation" && event.humanFriendlyMessage) onAsk(event.humanFriendlyMessage);
                  if (event.type === "open_url" && typeof event.params?.url === "string") window.open(event.params.url, "_blank", "noopener");
                }}
              />
            </SignetContext.Provider>
          </div>
          {view === "source" ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3 text-[12.5px] text-muted">
                <span>What the model wrote: layout only, every value is a reference to <span className="font-mono text-ink-2">c</span></span>
                <span className="num">
                  ≈{tokens} tokens{turn.model ? ` · ${turn.model}` : ""}
                  {turn.mode === "replay" ? " · recorded" : ""}
                </span>
              </div>
              <pre className="overflow-x-auto px-5 py-4 font-mono text-[12.5px] leading-[1.75] text-ink-2">
                <Highlight code={turn.program} />
              </pre>
            </motion.div>
          ) : null}
          {view === "receipts" && turn.case ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <ReceiptList receipts={turn.case.receipts} />
              {"coverage" in turn.case && turn.case.coverage ? <p className="mt-3 px-1 text-[12.5px] text-muted">{turn.case.coverage}</p> : null}
            </motion.div>
          ) : null}
          {errors.length && !streaming ? (
            <p className="mt-3 text-[12px] text-faint">
              {errors.length} layout issue{errors.length === 1 ? "" : "s"} skipped: {errors.map((e) => e.message ?? (e as { code?: string }).code).slice(0, 2).join("; ")}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Pipeline({ turn }: { turn: Turn }) {
  const [open, setOpen] = useState(false);
  const failed = turn.status === "error" && !turn.case;
  const done = turn.status !== "analyzing";
  const shown = done && !open ? [] : turn.stages;
  const elapsed = turn.stages.length ? turn.stages[turn.stages.length - 1].at - turn.startedAt : 0;
  return (
    <div className="card px-5 py-3.5">
      <button type="button" onClick={() => setOpen(!open)} className="focus-ring flex w-full items-center justify-between gap-3 text-left" disabled={!done}>
        <span className="flex items-center gap-3 text-[13.5px]">
          {failed ? (
            <span className="grid size-5 place-items-center rounded-sm bg-danger-soft text-[11px] text-danger">✕</span>
          ) : done ? (
            <span className="grid size-5 place-items-center rounded-sm bg-safe-soft text-[11px] text-safe">✓</span>
          ) : (
            <span className="size-4 animate-spin rounded-sm border-2 border-line-strong border-t-brass" />
          )}
          <span className="text-ink">{failed ? (turn.stages.length ? `Stopped at: ${turn.stages.at(-1)!.text}` : "Stopped before reading the chain") : done ? "Facts computed by code" : (turn.stages.at(-1)?.text ?? "Reading the chain")}</span>
          {done && !failed ? <span className="num hidden text-faint sm:inline">{turn.stages.length} steps · {(elapsed / 1000).toFixed(1)}s</span> : null}
        </span>
        {done && turn.stages.length ? <span className="shrink-0 text-[12px] text-faint">{open ? "Hide" : "Steps"}</span> : null}
      </button>
      <AnimatePresence initial={false}>
        {shown.length ? (
          <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 space-y-1.5 border-t border-line pt-3">
              {shown.map((s, i) => (
                <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className="flex items-center justify-between gap-3 text-[13px]">
                  <span className="flex items-center gap-2.5 text-ink-2">
                    <span className="size-1.5 rounded-sm" style={{ background: i === shown.length - 1 && !done ? "var(--brass)" : "var(--safe)" }} />
                    {s.text}
                  </span>
                  <span className="num text-[11.5px] text-faint">+{((s.at - turn.startedAt) / 1000).toFixed(1)}s</span>
                </motion.li>
              ))}
            </div>
          </motion.ol>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** Tiny OpenUI Lang highlighter: identifiers, components, strings, references. */
function Highlight({ code }: { code: string }) {
  return (
    <>
      {code.split("\n").map((line, i) => {
        const m = line.match(/^(\s*)([$\w]+)(\s*=\s*)(.*)$/);
        if (!m) return <div key={i}>{line || " "}</div>;
        const [, ws, name, eq, rest] = m;
        const parts = rest.split(/("(?:[^"\\]|\\.)*")/g);
        return (
          <div key={i}>
            {ws}
            <span style={{ color: "var(--brass)" }}>{name}</span>
            <span className="text-faint">{eq}</span>
            {parts.map((p, j) =>
              p.startsWith('"') ? (
                <span key={j} style={{ color: "var(--safe)" }}>{p}</span>
              ) : (
                <span key={j}>
                  {p.split(/(\b[A-Z][A-Za-z]+(?=\())/g).map((q, k) =>
                    /^[A-Z][A-Za-z]+$/.test(q) ? (
                      <span key={k} className="font-semibold text-ink">{q}</span>
                    ) : (
                      <span key={k}>{q}</span>
                    ),
                  )}
                </span>
              ),
            )}
          </div>
        );
      })}
    </>
  );
}
