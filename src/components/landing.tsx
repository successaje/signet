"use client";

import { ArrowRight, ChevronDown, Cpu, FileCode2, KeyRound, Plus, Radar, ShieldAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SAMPLES } from "@/lib/demo/samples";
import { spotlight } from "./chrome";
import { Seal } from "./seal";

/* ───────────────────────────── hex rain ───────────────────────────── */

/** Falling hex behind the hero. Colour comes from the theme accent; it pauses when off screen or reduced motion is on. */
export function HexRain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d")!;
    const chars = "0123456789abcdef";
    const step = 16;
    let drops: number[] = [];
    const size = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
      drops = Array.from({ length: Math.ceil(canvas.width / step) }, () => Math.random() * -60);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    const timer = setInterval(() => {
      if (!visible) return;
      const css = getComputedStyle(document.documentElement);
      const accent = css.getPropertyValue("--brass").trim() || "#39ff8c";
      const bg = css.getPropertyValue("--bg").trim() || "#020503";
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      ctx.font = "13px var(--font-jetbrains), monospace";
      drops.forEach((d, i) => {
        ctx.fillStyle = accent;
        ctx.globalAlpha = Math.random() > 0.97 ? 1 : 0.55;
        ctx.fillText(chars[(Math.random() * 16) | 0], i * step, d * step);
        drops[i] = d * step > canvas.height && Math.random() > 0.975 ? 0 : d + 1;
      });
      ctx.globalAlpha = 1;
    }, 60);
    return () => {
      clearInterval(timer);
      ro.disconnect();
      io.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.22] [mask-image:linear-gradient(to_bottom,black_30%,transparent)] dark:opacity-[0.3]" />;
}

/* ───────────────────────────── hero ───────────────────────────── */

const BOOT = ["signet v1.0 · 5 chains online · monid uplink OK", "decoder: EIP-712 · Permit2 · Seaport · ERC-20/721/1155", "model: layout only · numbers: computed by code"];

function BootLog() {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= BOOT.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), 380);
    return () => clearTimeout(t);
  }, [shown]);
  return (
    <div className="space-y-1 text-[12px] leading-relaxed text-faint">
      {BOOT.slice(0, shown).map((l) => (
        <motion.div key={l} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }}>
          <span className="text-brass">&gt;</span> {l.split(" · ").map((p, i) => (
            <span key={p}>
              {i ? " · " : ""}
              {/OK|online|code/.test(p) ? <b className="font-medium text-brass">{p}</b> : p}
            </span>
          ))}
        </motion.div>
      ))}
    </div>
  );
}

export function Hero({ children, onTry }: { children: ReactNode; onTry: (value: string) => void }) {
  return (
    <section className="relative">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div>
          <BootLog />
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="glow mt-5 font-display text-[58px] uppercase leading-[0.86] text-ink sm:text-[96px]"
          >
            <span className="glitch" data-text="Know what">
              Know what
            </span>
            <br />
            you&apos;re<br />
            <span className="text-brass">signing</span>
            <span className="cursor" />
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-6 max-w-lg text-[14.5px] leading-[1.8] text-ink-2">
            Paste a wallet, a transaction or a signature request. The decoder reads the chain, the model arranges the readout, and every answer is a working screen. No number is ever invented.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="mt-8">
            {children}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[12px]">
              <span className="text-faint">try:</span>
              {[
                ["vitalik.eth", "vitalik.eth", "/?input=vitalik.eth"],
                [
                  "a swap tx",
                  "https://etherscan.io/tx/0xcc8eb94de0b631ef3bc29912e86f2528745269cc16026d89172f28e7422dd044",
                  "/?input=0xcc8eb94de0b631ef3bc29912e86f2528745269cc16026d89172f28e7422dd044",
                ],
                ["a drainer signature", SAMPLES.find((s) => s.id === "drainer")!.input, "/?sample=drainer"],
              ].map(([label, value, href]) => (
                // A real link, so a click that lands before the page is interactive still runs the check
                // (the app reads ?input / ?sample on load). Once interactive, it runs in place.
                <a
                  key={label}
                  href={href}
                  onClick={(e) => {
                    e.preventDefault();
                    onTry(value);
                  }}
                  className="focus-ring rounded-sm border border-line px-2.5 py-1 text-muted transition hover:border-brass hover:text-brass"
                >
                  ./{label.replace(/ /g, "_")}
                </a>
              ))}
            </div>
          </motion.div>
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4, duration: 0.6 }}>
          <Decoder />
        </motion.div>
      </div>
    </section>
  );
}

/* ───────────────────────────── the decoder showcase ───────────────────────────── */

type Tone = "bad" | "warn" | "good" | "info";
interface Scenario {
  id: string;
  tab: string;
  source: string;
  raw: string[];
  reads: { key: string; value: string; tone: Tone }[];
  verdict: { level: "danger" | "safe"; title: string; note: string };
}

const SCENARIOS: Scenario[] = [
  {
    id: "sign",
    tab: "signature",
    source: "airdrop-claim.xyz · eth_signTypedData_v4",
    raw: [
      '"primaryType": "PermitBatch",',
      '"verifyingContract": "0x000000000022D473…8BA3",',
      '"spender": "0x8bE1a3C5e7F9b1D3a5C7…c0d7",',
      '"token": "0xA0b8…eB48", "amount": "0xffff…ffff",',
      '"token": "0xC02a…6Cc2", "amount": "0xffff…ffff",',
      '"expiration": "1828000000"',
    ],
    reads: [
      { key: "type", value: "Permit2 batch allowance", tone: "info" },
      { key: "via", value: "Uniswap Permit2 (known)", tone: "good" },
      { key: "spender", value: "PLAIN WALLET · no contract code", tone: "bad" },
      { key: "grant", value: "UNLIMITED USDC", tone: "bad" },
      { key: "grant", value: "UNLIMITED WETH", tone: "bad" },
      { key: "expires", value: "in 11 months", tone: "warn" },
    ],
    verdict: { level: "danger", title: "Do not sign", note: "worst case −$7,046" },
  },
  {
    id: "wallet",
    tab: "wallet",
    source: "0x4B2f…7e90 · approvals via monid · surf",
    raw: ["approve(0x7C3e…9a41, 2²⁵⁶−1)       USDC", "approve(0x5F1a…8f10, 2²⁵⁶−1)       WETH", "setApprovalForAll(0x2D9e…5F72)  LUMEN", "approve(Permit2, 2²⁵⁶−1)           USDC", "approve(UniswapV3Router, 500e18)  DAI"],
    reads: [
      { key: "critical", value: "plain wallet can take $4,210", tone: "bad" },
      { key: "high", value: "unknown contract · $2,836", tone: "bad" },
      { key: "high", value: "can move every LUMEN NFT", tone: "warn" },
      { key: "medium", value: "known · unlimited · large balance", tone: "warn" },
      { key: "low", value: "known protocol · limited", tone: "good" },
    ],
    verdict: { level: "danger", title: "3 to revoke", note: "$7,046 exposed · 1 click each" },
  },
  {
    id: "tx",
    tab: "transaction",
    source: "0x9f3c…2f40 · Universal Router · execute()",
    raw: ["Transfer    USDC  you → router    2500.00", "Transfer    USDC  router → pool   2500.00", "Transfer    WETH  pool → router   1.6201", "Withdrawal  WETH  router          1.6201", "Call        ETH   router → you    1.6201"],
    reads: [
      { key: "sent", value: "−2,500 USDC", tone: "info" },
      { key: "route", value: "USDC / WETH pool", tone: "info" },
      { key: "out", value: "1.6201 WETH from the pool", tone: "info" },
      { key: "unwrap", value: "WETH → ETH", tone: "info" },
      { key: "received", value: "+1.6201 ETH", tone: "good" },
    ],
    verdict: { level: "safe", title: "Clear", note: "fair price · fee $0.84" },
  },
];

const TONE_COLOR: Record<Tone, string> = { bad: "var(--danger)", warn: "var(--caution)", good: "var(--safe)", info: "var(--ink-2)" };

function Typed({ text, speed = 14 }: { text: string; speed?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= text.length) return;
    const t = setTimeout(() => setN((x) => x + 2), speed);
    return () => clearTimeout(t);
  }, [n, text, speed]);
  return (
    <>
      {text.slice(0, n)}
      {n < text.length ? <span className="text-brass">▌</span> : null}
    </>
  );
}

function Decoder() {
  const [which, setWhich] = useState(0);
  const [step, setStep] = useState(0);
  const s = SCENARIOS[which];
  const total = s.raw.length + 1;

  useEffect(() => {
    const done = step > total;
    const t = setTimeout(
      () => {
        if (done) {
          setWhich((w) => (w + 1) % SCENARIOS.length);
          setStep(0);
        } else setStep((x) => x + 1);
      },
      done ? 3400 : step === 0 ? 500 : 640,
    );
    return () => clearTimeout(t);
  }, [step, total]);

  const pick = (i: number) => {
    setWhich(i);
    setStep(0);
  };
  const danger = s.verdict.level === "danger";

  return (
    <div className="card glow-box relative overflow-hidden" onPointerMove={spotlight}>
      {/* title bar */}
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-[11px] uppercase tracking-[0.16em]">
        <span className="flex items-center gap-2 text-muted">
          <Radar size={13} className="text-brass" /> <span className="hidden sm:inline">live decoder</span>
        </span>
        <div className="flex gap-1">
          {SCENARIOS.map((x, i) => (
            <button
              key={x.id}
              type="button"
              onClick={() => pick(i)}
              className={`focus-ring relative overflow-hidden rounded-sm px-1.5 py-1 transition sm:px-2 ${i === which ? "text-bg" : "text-faint hover:text-ink"}`}
            >
              {i === which ? <motion.span layoutId="decoder-tab" className="absolute inset-0 bg-brass" /> : null}
              <span className="relative">{x.tab}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="border-b border-dashed border-line px-4 py-2 text-[11.5px] text-faint">
        <span className="text-brass">$</span> signet decode <span className="text-ink-2">{s.source}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* raw */}
        <div className="relative border-line p-4 sm:border-r">
          <div className="label mb-3">raw input</div>
          <div className="space-y-1.5 font-mono text-[11.5px] leading-snug">
            {s.raw.map((line, i) => {
              const state = step > i + 1 ? "done" : step === i + 1 ? "now" : "todo";
              return (
                <div
                  key={`${s.id}-${i}`}
                  className="relative -mx-2 truncate rounded-sm px-2 py-0.5 transition-colors duration-300"
                  style={{
                    background: state === "now" ? "var(--brass-soft)" : "transparent",
                    color: state === "todo" ? "var(--faint)" : state === "now" ? "var(--ink)" : "var(--muted)",
                  }}
                >
                  {state === "now" ? <span className="absolute -left-1 text-brass">▶</span> : null}
                  {line}
                </div>
              );
            })}
          </div>
          {/* the scan beam */}
          {step <= s.raw.length ? (
            <motion.div
              key={`${s.id}-beam`}
              className="pointer-events-none absolute inset-x-0 h-8"
              style={{ background: "linear-gradient(180deg, transparent, var(--brass-soft), transparent)" }}
              animate={{ top: `${18 + Math.min(step, s.raw.length) * 13}%` }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
            />
          ) : null}
        </div>

        {/* readout */}
        <div className="border-t border-line p-4 sm:border-t-0">
          <div className="label mb-3">signet reads</div>
          <div className="min-h-[156px] space-y-1.5 text-[12px]">
            {s.reads.slice(0, Math.max(0, step)).map((r, i) => (
              <div key={`${s.id}-r-${i}`} className="flex gap-2">
                <span className="w-[64px] shrink-0 text-faint">{r.key}</span>
                <span style={{ color: TONE_COLOR[r.tone] }}>
                  <Typed text={r.value} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* verdict */}
      <div className="relative h-[76px] border-t border-line">
        <AnimatePresence mode="wait">
          {step > total - 1 ? (
            <motion.div
              key={`${s.id}-verdict`}
              className="flex h-full items-center justify-between gap-4 px-4"
              style={{ background: danger ? "var(--danger-soft)" : "var(--safe-soft)" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex items-center gap-3">
                <motion.div initial={{ scale: 1.8, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 320, damping: 14 }}>
                  <Seal size={40} color={danger ? "var(--danger)" : "var(--safe)"} glyph={danger ? "!" : "✓"} />
                </motion.div>
                <div>
                  <div className="text-[10.5px] uppercase tracking-[0.18em]" style={{ color: danger ? "var(--danger)" : "var(--safe)" }}>
                    {danger ? "!! threat detected" : "status: clear"}
                  </div>
                  <div className="font-display text-[30px] uppercase leading-none text-ink" style={{ textShadow: `0 0 16px ${danger ? "color-mix(in srgb, var(--danger) 55%, transparent)" : "var(--glow)"}` }}>
                    {s.verdict.title}
                  </div>
                </div>
              </div>
              <span className="text-right text-[12px]" style={{ color: danger ? "var(--danger)" : "var(--safe)" }}>
                {s.verdict.note}
              </span>
            </motion.div>
          ) : (
            <motion.div key="wait" className="flex h-full items-center gap-3 px-4 text-[12px] text-faint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span className="size-3 animate-spin rounded-sm border border-line-strong border-t-brass" />
              decoding {Math.min(step, s.raw.length)}/{s.raw.length}
            </motion.div>
          )}
        </AnimatePresence>
        {/* progress */}
        <motion.div key={`${s.id}-bar`} className="absolute bottom-0 left-0 h-px bg-brass" initial={{ width: "0%" }} animate={{ width: `${Math.min(100, (step / total) * 100)}%` }} transition={{ duration: 0.5 }} />
      </div>
    </div>
  );
}

/* ───────────────────────────── ticker ───────────────────────────── */

const TICKER = ["ERC-20 approvals", "Permit2 PermitBatch", "EIP-2612 permits", "DAI permits", "setApprovalForAll", "Seaport listings", "blind eth_sign", "Sign-In with Ethereum", "Uniswap swaps", "ERC-721 · ERC-1155", "WETH wrap / unwrap", "Ethereum · Base · Arbitrum · Optimism · Polygon"];

export function Ticker() {
  return (
    <div className="fade-x mx-auto mt-20 max-w-6xl overflow-hidden border-y border-line py-3.5">
      <div className="flex w-max animate-marquee gap-10 text-[12px] uppercase tracking-[0.16em] text-muted">
        {[...TICKER, ...TICKER].map((t, i) => (
          <span key={i} className="flex items-center gap-10 whitespace-nowrap">
            {t}
            <span className="text-brass">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────────── section heading ───────────────────────────── */

function Heading({ n, label, title, sub }: { n: string; label: string; title: ReactNode; sub?: string }) {
  return (
    <div className="mb-10 max-w-2xl">
      <div className="label">
        <b>[ {n} ]</b> {label}
      </div>
      <h2 className="glow mt-3 font-display text-[44px] uppercase leading-[0.92] text-ink sm:text-[60px]">{title}</h2>
      {sub ? <p className="mt-4 text-[14px] leading-[1.8] text-ink-2">{sub}</p> : null}
    </div>
  );
}

/* ───────────────────────────── the stakes ───────────────────────────── */

const STAKES = [
  { n: "741M", label: "people owned crypto in 2025", src: "Crypto.com", href: "https://crypto.com/us/company-news/global-cryptocurrency-ownership-reaches-741-million-in-2025" },
  { n: "332K", label: "people lost $494M to wallet drainers in 2024", src: "Scam Sniffer", href: "https://drops.scamsniffer.io/scam-sniffer-2025-crypto-phishing-losses-fall-83-to-84-million/" },
  { n: "$6.5M", label: "taken with one Permit signature in 2025", src: "Scam Sniffer", href: "https://drops.scamsniffer.io/scam-sniffer-2025-crypto-phishing-losses-fall-83-to-84-million/" },
  { n: "158K", label: "personal wallets compromised in 2025", src: "Chainalysis via The Block", href: "https://www.theblock.co/post/382477/crypto-hack-2025-chainalysis" },
];

export function Stakes() {
  return (
    <section className="mx-auto mt-28 max-w-6xl">
      <div className="label">
        <b>[ 00 ]</b> the stakes
      </div>
      <h2 className="glow mt-3 max-w-4xl font-display text-[40px] uppercase leading-[0.95] text-ink sm:text-[56px]">
        Money is moving onchain. <span className="text-danger" style={{ textShadow: "0 0 18px color-mix(in srgb, var(--danger) 45%, transparent)" }}>So are the thieves.</span>
      </h2>
      <div className="mt-10 grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {STAKES.map((x, i) => (
          <motion.a
            key={x.n}
            href={x.href}
            target="_blank"
            rel="noopener noreferrer"
            onPointerMove={spotlight}
            className="spot group flex flex-col bg-surface p-5"
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
          >
            <span className="font-display text-[64px] leading-none" style={{ color: i ? "var(--danger)" : "var(--brass)", textShadow: `0 0 20px color-mix(in srgb, ${i ? "var(--danger)" : "var(--brass)"} 40%, transparent)` }}>
              {x.n}
            </span>
            <span className="mt-2 flex-1 text-[13.5px] leading-relaxed text-ink-2">{x.label}</span>
            <span className="mt-4 text-[10.5px] uppercase tracking-[0.16em] text-faint transition group-hover:text-brass">src: {x.src} ↗</span>
          </motion.a>
        ))}
      </div>
      <p className="mt-6 max-w-2xl text-[14px] leading-[1.8] text-muted">
        Drainer victims don&apos;t hand over a password. They click <span className="text-ink">Sign</span> on a request they can&apos;t read. If this is how the next billion people hold money, reading a signature can&apos;t be an expert skill.
      </p>
    </section>
  );
}

/* ───────────────────────────── samples ───────────────────────────── */

const SAMPLE_ART: Record<string, ReactNode> = {
  approvals: (
    <div className="space-y-1.5 text-[11px]">
      {[
        ["USDC → 0x7C3e…", "critical", "var(--danger)"],
        ["WETH → 0x5F1a…", "high", "var(--caution)"],
        ["USDT → Uniswap", "low", "var(--safe)"],
      ].map(([a, b, c]) => (
        <div key={a} className="flex items-center justify-between gap-2">
          <span className="truncate text-ink-2">{a}</span>
          <span className="flex items-center gap-2">
            <span style={{ color: c }}>{b}</span>
            <span className="rounded-sm border px-1.5 text-[10px]" style={{ borderColor: c, color: c }}>
              revoke
            </span>
          </span>
        </div>
      ))}
    </div>
  ),
  swap: (
    <svg viewBox="0 0 220 64" className="w-full" aria-hidden>
      {[
        [8, 22],
        [86, 22],
        [164, 4],
        [164, 40],
      ].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="48" height="20" rx="2" fill="var(--surface-2)" stroke={i === 0 ? "var(--brass)" : "var(--line-strong)"} />
      ))}
      <path d="M56 32H84M134 32C150 32 148 14 162 14M134 32C150 32 148 50 162 50" fill="none" stroke="var(--brass)" strokeDasharray="3 4" className="animate-dash" />
      <text x="32" y="35.5" fontSize="8" textAnchor="middle" fill="var(--ink)" fontFamily="var(--font-jetbrains)">you</text>
      <text x="110" y="35.5" fontSize="8" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--font-jetbrains)">router</text>
      <text x="188" y="17.5" fontSize="8" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--font-jetbrains)">pool</text>
      <text x="188" y="53.5" fontSize="8" textAnchor="middle" fill="var(--ink-2)" fontFamily="var(--font-jetbrains)">weth</text>
    </svg>
  ),
  drainer: (
    <div className="relative text-[11px]">
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <span className="text-faint">to</span>
        <span className="text-danger">plain wallet</span>
        <span className="text-faint">grant</span>
        <span className="text-ink-2">unlimited USDC, WETH</span>
        <span className="text-faint">worst</span>
        <span className="text-danger">−$7,046</span>
      </div>
      <span className="absolute -top-1 right-0 rotate-[-8deg] border-2 border-danger px-1.5 font-display text-[16px] uppercase leading-tight text-danger">do not sign</span>
    </div>
  ),
};

export function Samples({ onPick, busy }: { onPick: (id: string) => void; busy: boolean }) {
  return (
    <section id="samples" className="mx-auto mt-28 max-w-6xl scroll-mt-24">
      <Heading n="01" label="samples" title={<>Three questions.<br />Three screens.</>} sub="Run a sample to see the full flow: the decoder, the model's layout, and the working screen. Sample data is labelled as sample data everywhere." />
      <div className="grid gap-4 md:grid-cols-3">
        {SAMPLES.map((s, i) => (
          <motion.a
            key={s.id}
            href={`/?sample=${s.id}`}
            aria-disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              if (!busy) onPick(s.id);
            }}
            onPointerMove={spotlight}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08, duration: 0.5 }}
            className="card spot focus-ring group flex flex-col p-5 text-left transition aria-disabled:opacity-60"
          >
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em]">
              <span className="text-brass">./{s.kind === "tx" ? "tx" : s.kind === "sign" ? "sign" : "wallet"}</span>
              <span className="text-faint">0{i + 1}</span>
            </div>
            <div className="mt-4 rounded-sm border border-line bg-surface-2/60 p-3">{SAMPLE_ART[s.id]}</div>
            <div className="mt-5 font-display text-[30px] uppercase leading-none text-ink">{s.title}</div>
            <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">{s.blurb}</p>
            <div className="mt-5 inline-flex items-center gap-2 text-[12.5px] uppercase tracking-[0.12em] text-brass">
              run sample <ArrowRight size={14} className="transition group-hover:translate-x-1" />
            </div>
          </motion.a>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────────── how it works ───────────────────────────── */

const STAGES = [
  {
    icon: <Cpu size={16} />,
    who: "code",
    title: "Decode",
    body: "Live allowances, decoded logs, EIP-712 fields and balances come from chain reads. Monid supplies wallet history, labels and DefiLlama prices.",
    log: ["allowance(owner, 0x7C3e…) → 2²⁵⁶−1", "getCode(0x7C3e…) → 0x  (no code)", "monid · surf /wallet/history → 200"],
  },
  {
    icon: <FileCode2 size={16} />,
    who: "model",
    title: "Lay out",
    body: "The model reads a digest and writes a couple hundred tokens of OpenUI Lang. Every value is a reference into the facts, so it can arrange them but never invent one.",
    log: ['c = Query("signet_case", {id})', "v = Verdict(c.summary)", 't = ApprovalTable(c.rows, "risky")'],
  },
  {
    icon: <KeyRound size={16} />,
    who: "you",
    title: "Act",
    body: "Revoke buttons send calldata built by code to your own wallet for review. Signet never holds keys and never signs anything for you.",
    log: ["approve(0x7C3e…, 0)", "→ wallet: review & sign", "✓ revoke sent"],
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="mx-auto mt-32 max-w-6xl scroll-mt-24">
      <Heading n="02" label="protocol" title={<>An answer<br />you can check.</>} sub="Chatbots that explain transactions can be wrong with total confidence. Signet splits the job three ways, and each part only does what it can be trusted with." />
      <div className="relative grid gap-4 md:grid-cols-3">
        <div className="pointer-events-none absolute left-0 right-0 top-[38px] hidden h-px bg-[linear-gradient(90deg,transparent,var(--brass),transparent)] opacity-40 md:block" />
        {STAGES.map((s, i) => (
          <motion.div key={s.title} className="card spot flex flex-col p-5" onPointerMove={spotlight} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>
            <div className="flex items-center justify-between">
              <span className="grid size-9 place-items-center rounded-sm border border-brass bg-bg text-brass glow-box">{s.icon}</span>
              <span className="text-[11px] uppercase tracking-[0.16em] text-faint">
                stage 0{i + 1} · <span className="text-brass">{s.who}</span>
              </span>
            </div>
            <div className="mt-5 font-display text-[34px] uppercase leading-none text-ink">{s.title}</div>
            <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">{s.body}</p>
            <div className="mt-5 space-y-1 rounded-sm border border-line bg-bg/60 p-3 font-mono text-[11px]">
              {s.log.map((l) => (
                <div key={l} className="truncate text-ink-2">
                  <span className="text-faint">$</span> {l}
                </div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <motion.div className="card spot flex flex-col gap-5 p-5 sm:flex-row sm:items-center" onPointerMove={spotlight} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}>
          <Seal size={54} glyph="#" />
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em] text-brass">number guard</div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">
              If the model ever types a number the code didn&apos;t compute, it is flagged on screen, like{" "}
              <span className="px-0.5 underline decoration-dotted decoration-[1.5px] underline-offset-[3px]" style={{ textDecorationColor: "var(--danger)", background: "var(--danger-soft)", color: "var(--danger)" }}>
                $9,999
              </span>
              , so you know not to trust it.
            </p>
          </div>
        </motion.div>
        <motion.div className="card p-5 font-mono text-[11.5px]" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}>
          <div className="mb-2 flex justify-between text-[11px] uppercase tracking-[0.16em]">
            <span className="text-brass">receipts</span>
            <span className="text-faint">per wallet scan</span>
          </div>
          {[
            ["monid · surf /wallet/history", "$0.012"],
            ["monid · surf /wallet/history", "$0.012"],
            ["rpc · multicall allowance", "free"],
            ["monid · defillama prices", "free"],
          ].map(([a, b], i) => (
            <div key={i} className="flex justify-between border-b border-dashed border-line py-1 last:border-0">
              <span className="text-ink-2">
                <span className="text-safe">●</span> {a}
              </span>
              <span className="text-faint">{b}</span>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

/* ───────────────────────────── what it catches ───────────────────────────── */

const THREATS = [
  { sev: "critical", name: "Approvals to plain wallets", sig: "approve(EOA, 2²⁵⁶−1)", body: "Legitimate apps are contracts. An approval to a wallet with no code is how drainers collect." },
  { sev: "critical", name: "Permit2 drainer batches", sig: "PermitBatch{ spender: EOA }", body: "One gasless signature that hands a stranger several tokens at once, often from fake airdrop sites." },
  { sev: "critical", name: "Zero-price NFT listings", sig: "Seaport{ consideration: [] }", body: "A listing that sells your NFTs for nothing, dressed up as a login or a claim." },
  { sev: "critical", name: "Blind hash signing", sig: "eth_sign(0x3f9a…)", body: "Signing an opaque 32-byte hash can authorise anything. Signet refuses to call it safe." },
  { sev: "high", name: "Collection-wide NFT access", sig: "setApprovalForAll(op, true)", body: "An unknown operator that can move every NFT in a collection, now and later." },
  { sev: "medium", name: "Forgotten unlimited approvals", sig: "allowance = 2²⁵⁶−1", body: "Fine on day one, dangerous if that app is ever exploited. Signet ranks them by value at risk." },
];

export function Catches() {
  return (
    <section id="catches" className="mx-auto mt-32 max-w-6xl scroll-mt-24">
      <Heading n="03" label="threat signatures" title={<>What it<br />catches.</>} sub="Every rule is code you can read in the repo, not a model's opinion. Each one leads to a working action: revoke it, or don't sign." />
      <div className="grid gap-px overflow-hidden rounded-sm border border-line bg-line md:grid-cols-2 lg:grid-cols-3">
        {THREATS.map((t, i) => {
          const c = t.sev === "critical" ? "var(--danger)" : t.sev === "high" ? "var(--caution)" : "var(--brass)";
          return (
            <motion.div key={t.name} onPointerMove={spotlight} className="spot group bg-surface p-5" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
              <div className="flex items-center justify-between text-[10.5px] uppercase tracking-[0.18em]">
                <span className="flex items-center gap-2" style={{ color: c }}>
                  <ShieldAlert size={13} /> {t.sev}
                </span>
                <span className="text-faint">sig.0{i + 1}</span>
              </div>
              <div className="mt-4 text-[15px] font-medium text-ink">{t.name}</div>
              <div className="mt-2 inline-block rounded-sm px-1.5 py-0.5 font-mono text-[11.5px]" style={{ background: `color-mix(in srgb, ${c} 12%, transparent)`, color: c }}>
                {t.sig}
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-muted">{t.body}</p>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

/* ───────────────────────────── faq ───────────────────────────── */

const FAQ = [
  ["Does Signet ever touch my keys?", "No. It reads public chain data. A revoke is a transaction that code builds and your own wallet shows you to review and sign. Signet can't send anything on its own."],
  ["Can the AI get my numbers wrong?", "The model never sees a value it could copy wrong. It only writes layout that points at facts computed by code. If it types a number of its own, the number guard flags it on screen."],
  ["Where does the data come from?", "Direct RPC reads for allowances, balances, receipts and code. Monid for wallet history, address labels and DefiLlama prices. Every answer has a Receipts tab listing each call."],
  ["Which chains and formats work?", "Ethereum, Base, Arbitrum, Optimism and Polygon. Addresses, ENS names, explorer links, tx hashes, EIP-712 JSON, eth_sendTransaction requests and personal_sign messages."],
  ["Is it free?", "Yes, and the code is MIT licensed. A wallet scan costs about two cents of Monid credits on the server."],
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="mx-auto mt-32 grid max-w-6xl scroll-mt-24 gap-10 lg:grid-cols-[0.8fr_1.2fr]">
      <Heading n="04" label="faq" title={<>Questions,<br />answered.</>} />
      <div className="divide-y divide-line border-y border-line">
        {FAQ.map(([q, a], i) => (
          <div key={q}>
            <button type="button" onClick={() => setOpen(open === i ? null : i)} className="focus-ring flex w-full items-center justify-between gap-4 py-5 text-left">
              <span className="flex gap-3 text-[14.5px] text-ink">
                <span className="text-brass">{open === i ? "−" : "+"}</span>
                {q}
              </span>
              <ChevronDown size={16} className={`shrink-0 text-faint transition ${open === i ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {open === i ? (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <p className="pb-5 pl-6 text-[13.5px] leading-[1.8] text-muted">{a}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────────── call to action ───────────────────────────── */

export function Cta({ onStart }: { onStart: () => void }) {
  return (
    <section className="mx-auto mt-32 max-w-6xl">
      <div className="card relative overflow-hidden px-6 py-14 text-center sm:px-14">
        <HexRain />
        <div className="relative">
          <div className="label">
            <b>[ 05 ]</b> before you click sign
          </div>
          <h2 className="glow mx-auto mt-4 max-w-3xl font-display text-[52px] uppercase leading-[0.9] text-ink sm:text-[84px]">
            Check it first<span className="cursor" />
          </h2>
          <p className="mx-auto mt-5 max-w-md text-[14px] leading-relaxed text-ink-2">Ten seconds now beats a drained wallet later. Paste anything your wallet is about to sign.</p>
          <button type="button" onClick={onStart} className="focus-ring glow-box mt-8 inline-flex h-12 items-center gap-2 rounded-sm bg-brass px-6 text-[13px] font-bold uppercase tracking-[0.16em] text-bg transition hover:brightness-110">
            <Plus size={16} /> Start a check
          </button>
        </div>
      </div>
    </section>
  );
}
