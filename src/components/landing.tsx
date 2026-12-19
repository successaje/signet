"use client";

import { motion } from "motion/react";
import { SAMPLES } from "@/lib/demo/samples";
import { Seal } from "./seal";

const LEVEL_COLOR = { approvals: "var(--danger)", tx: "var(--safe)", sign: "var(--danger)" } as const;
const LEVEL_GLYPH = { approvals: "!", tx: "✓", sign: "✕" } as const;

export function Hero() {
  return (
    <div className="relative mx-auto max-w-3xl pt-14 text-center sm:pt-20">
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 -z-10 -translate-x-1/2 opacity-[0.07]"
        initial={{ rotate: -12, scale: 0.9, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 0.07 }}
        transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <Seal size={560} />
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-6 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12.5px] text-muted shadow-card">
        <span className="size-1.5 rounded-full bg-safe" />
        Code computes every number. The model only lays out the screen.
      </motion.div>
      <motion.h1
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
        className="font-display text-[52px] leading-[0.98] tracking-[-0.02em] text-ink sm:text-[80px]"
      >
        Know what you&apos;re <em className="text-brass">signing</em>.
      </motion.h1>
      <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }} className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
        Paste a wallet, a transaction or a signature request. Signet reads the chain and answers with a working screen: revoke buttons, flow diagrams, permission slips.
      </motion.p>
    </div>
  );
}

export function Samples({ onPick, busy }: { onPick: (id: string) => void; busy: boolean }) {
  return (
    <section id="samples" className="mx-auto mt-16 max-w-5xl scroll-mt-24">
      <div className="mb-5 flex items-end justify-between">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">Or start with a sample</h2>
        <span className="text-[12.5px] text-faint">Sample data, clearly marked</span>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {SAMPLES.map((s, i) => (
          <motion.button
            key={s.id}
            type="button"
            disabled={busy}
            onClick={() => onPick(s.id)}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08, duration: 0.5 }}
            whileHover={{ y: -3 }}
            className="card focus-ring group relative overflow-hidden p-6 text-left transition hover:border-line-strong disabled:opacity-60"
          >
            <div className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full opacity-0 blur-2xl transition group-hover:opacity-100" style={{ background: `color-mix(in srgb, ${LEVEL_COLOR[s.kind]} 18%, transparent)` }} />
            <Seal size={44} color={LEVEL_COLOR[s.kind]} glyph={LEVEL_GLYPH[s.kind]} />
            <div className="mt-5 font-display text-[25px] leading-tight text-ink">{s.title}</div>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{s.blurb}</p>
            <div className="mt-5 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-brass">
              Try it <span className="transition group-hover:translate-x-1">→</span>
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
}

const STEPS = [
  {
    n: "I",
    title: "Code reads the chain",
    body: "Live allowances, decoded logs, EIP-712 fields and balances come from RPC reads. Monid supplies wallet history, address labels and DefiLlama prices.",
    art: (
      <div className="space-y-1.5 font-mono text-[11.5px]">
        <div className="text-muted">allowance(owner, spender)</div>
        <div className="text-ink">→ 115792089…  <span className="text-danger">unlimited</span></div>
        <div className="text-muted">getCode(spender)</div>
        <div className="text-ink">→ 0x  <span className="text-danger">plain wallet</span></div>
      </div>
    ),
  },
  {
    n: "II",
    title: "The model picks the screen",
    body: "It reads a digest and writes a few lines of OpenUI Lang. Every value is a reference to the facts, so it can arrange them but can't invent them.",
    art: (
      <div className="space-y-1 font-mono text-[11.5px]">
        <div><span className="text-brass">c</span> = <b className="text-ink">Query</b>(<span className="text-safe">&quot;signet_case&quot;</span>…)</div>
        <div><span className="text-brass">v</span> = <b className="text-ink">Verdict</b>(c.summary)</div>
        <div><span className="text-brass">t</span> = <b className="text-ink">ApprovalTable</b>(c.rows)</div>
      </div>
    ),
  },
  {
    n: "III",
    title: "You act, in your own wallet",
    body: "Revoke buttons send calldata built by code to your wallet to review. Signet never holds keys and never signs anything for you.",
    art: (
      <div className="flex items-center justify-between rounded-xl border border-line bg-surface-2 px-3 py-2.5">
        <span className="text-[12.5px] text-ink">USDC → 0x7C3e…9a41</span>
        <span className="rounded-full bg-danger px-3 py-1 text-[12px] font-semibold text-white">Revoke</span>
      </div>
    ),
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto mt-28 max-w-5xl scroll-mt-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-[40px] leading-tight text-ink sm:text-[52px]">An answer you can check.</h2>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
          Chatbots that explain transactions can be wrong with total confidence. Signet splits the job: code does the arithmetic, the model chooses the layout.
        </p>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <motion.div key={s.n} className="card flex flex-col p-6" initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>
            <div className="font-display text-[22px] italic text-brass">{s.n}</div>
            <div className="mt-2 text-[17px] font-semibold text-ink">{s.title}</div>
            <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted">{s.body}</p>
            <div className="mt-6 rounded-xl border border-line bg-surface-2/50 p-4">{s.art}</div>
          </motion.div>
        ))}
      </div>
      <motion.div className="card mt-4 flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}>
        <Seal size={52} color="var(--safe)" glyph="✓" />
        <div className="flex-1">
          <div className="text-[16px] font-semibold text-ink">The number guard</div>
          <p className="mt-1 text-[14px] leading-relaxed text-muted">
            If the model ever types a number the code didn&apos;t compute, Signet marks it on screen, like{" "}
            <span className="rounded-sm px-0.5 underline decoration-dotted decoration-[1.5px] underline-offset-[3px]" style={{ textDecorationColor: "var(--danger)", background: "var(--danger-soft)" }}>
              $9,999
            </span>
            , so you know not to trust it.
          </p>
        </div>
      </motion.div>
    </section>
  );
}
