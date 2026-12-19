"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CHAINS, CHAIN_KEYS, type ChainKey } from "@/lib/chains";
import { classify, defaultQuestion } from "@/lib/classify";

const KIND_LABEL: Record<string, string> = {
  address: "Wallet address",
  ens: "ENS name",
  tx: "Transaction hash",
  "typed-data": "Signature request",
  "tx-request": "Transaction request",
  message: "Message to sign",
};

export function Composer({
  onSubmit,
  busy,
  value,
  onChange,
  chain,
  onChain,
  autoFocus,
}: {
  onSubmit: (input: string, question: string) => void;
  busy: boolean;
  value: string;
  onChange: (v: string) => void;
  chain: ChainKey;
  onChain: (c: ChainKey) => void;
  autoFocus?: boolean;
}) {
  const [question, setQuestion] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const subject = useMemo(() => classify(value, chain), [value, chain]);
  const recognised = subject.kind !== "unknown";
  const detail =
    subject.kind === "typed-data"
      ? subject.data.primaryType
      : subject.kind === "address" || subject.kind === "tx"
        ? `${(subject.kind === "address" ? subject.address : subject.hash).slice(0, 8)}…`
        : subject.kind === "ens"
          ? subject.name
          : "";

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 260)}px`;
  }, [value]);

  const submit = () => {
    if (!value.trim() || busy) return;
    onSubmit(value, question.trim());
  };

  return (
    <div className="card glow-border relative p-2 shadow-pop" data-active={busy ? "true" : undefined}>
      <span className="absolute -top-2 left-4 bg-bg px-2 text-[10.5px] uppercase tracking-[0.2em] text-brass">[ input ]</span>
      <div className="relative rounded-sm border border-line bg-bg/50 transition focus-within:border-line-strong">
        <span className="pointer-events-none absolute left-4 top-[19px] text-[15px] text-brass">&gt;</span>
        <textarea
          ref={area}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey || (!e.shiftKey && !value.includes("\n") && !value.trim().startsWith("{")))) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          spellCheck={false}
          placeholder="paste 0x… | ens | tx hash | explorer link | eip-712 json"
          className="block min-h-[64px] w-full resize-none bg-transparent pb-2 pl-9 pr-5 pt-[18px] font-mono text-[14px] leading-relaxed text-ink caret-[var(--brass)] outline-none placeholder:text-faint"
        />
        <div className="flex min-h-9 items-center gap-2 px-4 pb-3">
          <AnimatePresence mode="popLayout">
            {value.trim() ? (
              <motion.span
                key={recognised ? subject.kind : "unknown"}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="inline-flex items-center gap-2 rounded-sm px-2 py-1 text-[11px] font-medium uppercase tracking-[0.12em]"
                style={{ background: recognised ? "var(--brass-soft)" : "var(--danger-soft)", color: recognised ? "var(--brass)" : "var(--danger)" }}
              >
                <span className="size-1.5 rounded-sm" style={{ background: "currentColor" }} />
                {recognised ? `detected: ${KIND_LABEL[subject.kind]}` : "unrecognised input"}
                {detail ? <span className="font-mono opacity-70">{detail}</span> : null}
              </motion.span>
            ) : (
              <span className="text-[11px] uppercase tracking-[0.12em] text-faint">◆ auto-detect · 5 chains</span>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="flex flex-col gap-2 p-2 pt-3 sm:flex-row sm:items-center">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={recognised ? `? ${defaultQuestion(subject)}` : "? ask anything about it (optional)"}
          className="h-11 min-w-0 flex-1 rounded-sm bg-transparent px-3 text-[13.5px] text-ink outline-none placeholder:text-faint"
        />
        <div className="flex items-center gap-2">
          <label className="relative">
            <span className="sr-only">Chain</span>
            <select
              value={chain}
              onChange={(e) => onChain(e.target.value as ChainKey)}
              className="focus-ring h-11 appearance-none rounded-sm border border-line bg-bg pl-3.5 pr-9 text-[12.5px] uppercase tracking-[0.08em] text-ink-2 outline-none transition hover:border-line-strong"
            >
              {CHAIN_KEYS.map((k) => (
                <option key={k} value={k}>
                  {CHAINS[k].name}
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-faint" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m6 9 6 6 6-6" /></svg>
          </label>
          <motion.button
            type="button"
            onClick={submit}
            disabled={!value.trim() || busy}
            whileTap={{ scale: 0.97 }}
            className="focus-ring glow-box inline-flex h-11 items-center gap-2 rounded-sm bg-brass px-5 text-[12.5px] font-bold uppercase tracking-[0.16em] text-bg transition hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
          >
            {busy ? (
              <>
                <span className="size-3.5 animate-spin rounded-sm border-2 border-bg/30 border-t-bg" /> Decoding
              </>
            ) : (
              <>
                Decode <span aria-hidden>↵</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </div>
  );
}

export function FollowUpBar({ onAsk, busy }: { onAsk: (q: string) => void; busy: boolean }) {
  const [q, setQ] = useState("");
  return (
    <div className="sticky bottom-4 z-30 mt-8">
      <div className="card glow-border flex items-center gap-2 p-1.5 pl-4 shadow-pop backdrop-blur-xl" style={{ background: "color-mix(in srgb, var(--surface) 92%, transparent)" }}>
        <span className="text-brass">&gt;</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && q.trim() && !busy) {
              onAsk(q.trim());
              setQ("");
            }
          }}
          placeholder="ask a follow-up about this…"
          className="h-11 min-w-0 flex-1 bg-transparent px-2 text-[13.5px] text-ink caret-[var(--brass)] outline-none placeholder:text-faint"
        />
        <button
          type="button"
          disabled={!q.trim() || busy}
          onClick={() => {
            onAsk(q.trim());
            setQ("");
          }}
          className="focus-ring h-10 rounded-sm bg-brass px-4 text-[12px] font-bold uppercase tracking-[0.14em] text-bg transition hover:brightness-110 disabled:opacity-30"
        >
          Ask ↵
        </button>
      </div>
    </div>
  );
}
