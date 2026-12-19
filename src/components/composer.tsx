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
    <div className="card relative p-2 shadow-pop">
      <div className="rounded-[14px] border border-line bg-surface-2/60 transition focus-within:border-line-strong focus-within:bg-surface">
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
          placeholder="Paste a wallet, a transaction hash, or a signature request…"
          className="block min-h-[64px] w-full resize-none bg-transparent px-5 pt-5 pb-2 font-mono text-[14.5px] leading-relaxed text-ink outline-none placeholder:font-sans placeholder:text-faint"
        />
        <div className="flex min-h-9 items-center gap-2 px-4 pb-3">
          <AnimatePresence mode="popLayout">
            {value.trim() ? (
              <motion.span
                key={recognised ? subject.kind : "unknown"}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[12px] font-medium"
                style={{ background: recognised ? "var(--brass-soft)" : "var(--danger-soft)", color: recognised ? "var(--brass)" : "var(--danger)" }}
              >
                <span className="size-1.5 rounded-full" style={{ background: "currentColor" }} />
                {recognised ? KIND_LABEL[subject.kind] : "Not recognised"}
                {detail ? <span className="font-mono opacity-70">{detail}</span> : null}
              </motion.span>
            ) : (
              <span className="text-[12px] text-faint">Address · ENS · tx hash · explorer link · EIP-712 JSON · tx request</span>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="flex flex-col gap-2 p-2 pt-3 sm:flex-row sm:items-center">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={recognised ? defaultQuestion(subject) : "Ask anything about it (optional)"}
          className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-[14.5px] text-ink outline-none placeholder:text-faint"
        />
        <div className="flex items-center gap-2">
          <label className="relative">
            <span className="sr-only">Chain</span>
            <select
              value={chain}
              onChange={(e) => onChain(e.target.value as ChainKey)}
              className="focus-ring h-11 appearance-none rounded-xl border border-line bg-surface pl-3.5 pr-9 text-[13.5px] text-ink-2 outline-none transition hover:border-line-strong"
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
            className="focus-ring inline-flex h-11 items-center gap-2 rounded-xl bg-brass px-5 text-[14px] font-semibold text-[#1a1408] shadow-[0_10px_30px_-12px_var(--brass)] transition hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
          >
            {busy ? (
              <>
                <span className="size-3.5 animate-spin rounded-full border-2 border-[#1a1408]/30 border-t-[#1a1408]" /> Reading
              </>
            ) : (
              <>
                Check it <span aria-hidden>→</span>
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
      <div className="card flex items-center gap-2 p-1.5 shadow-pop backdrop-blur-xl" style={{ background: "color-mix(in srgb, var(--surface) 88%, transparent)" }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && q.trim() && !busy) {
              onAsk(q.trim());
              setQ("");
            }
          }}
          placeholder="Ask a follow-up about this…"
          className="h-11 min-w-0 flex-1 bg-transparent px-4 text-[14.5px] text-ink outline-none placeholder:text-faint"
        />
        <button
          type="button"
          disabled={!q.trim() || busy}
          onClick={() => {
            onAsk(q.trim());
            setQ("");
          }}
          className="focus-ring h-10 rounded-[12px] bg-ink px-4 text-[13.5px] font-semibold text-bg transition hover:opacity-90 disabled:opacity-30"
        >
          Ask
        </button>
      </div>
    </div>
  );
}
