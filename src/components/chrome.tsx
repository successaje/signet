"use client";

import { ArrowUpRight, Command, CornerDownLeft, FileSignature, Moon, Plus, Search, Sun, Wallet, Workflow, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { useTheme } from "next-themes";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { Seal, Wordmark } from "./seal";

const noop = () => () => {};
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

/** Feeds the cursor position to `.spot` cards so they catch light where you point. */
export function spotlight(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/* ───────────────────────────── backdrop ───────────────────────────── */

export function Backdrop() {
  return (
    <div className="backdrop overflow-hidden" aria-hidden>
      <div className="orb -left-40 -top-56" style={{ background: "color-mix(in srgb, var(--brass) 22%, transparent)" }} />
      <div className="orb -right-48 top-24" style={{ background: "color-mix(in srgb, var(--safe) 10%, transparent)", animationDelay: "-9s", width: 460, height: 460 }} />
    </div>
  );
}

/* ───────────────────────────── theme ───────────────────────────── */

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const dark = mounted ? resolvedTheme === "dark" : true;
  return (
    <button
      type="button"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="focus-ring relative grid size-9 place-items-center overflow-hidden rounded-sm text-ink-2 transition hover:bg-surface-2 hover:text-ink"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={dark ? "moon" : "sun"} initial={{ y: 14, opacity: 0, rotate: -40 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: -14, opacity: 0, rotate: 40 }} transition={{ duration: 0.25 }}>
          {dark ? <Moon size={16} strokeWidth={1.8} /> : <Sun size={16} strokeWidth={1.8} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/* ───────────────────────────── wallet ───────────────────────────── */

function avatar(address: string) {
  const a = parseInt(address.slice(2, 6), 16) % 360;
  const b = parseInt(address.slice(6, 10), 16) % 360;
  return `conic-gradient(from 90deg, hsl(${a} 70% 60%), hsl(${b} 70% 45%), hsl(${a} 70% 60%))`;
}

export function WalletButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const mounted = useMounted();
  if (!mounted) return <div className="h-9 w-[132px] rounded-sm bg-surface-2" />;
  if (isConnected && address)
    return (
      <button
        type="button"
        onClick={() => disconnect()}
        title="Disconnect"
        className="focus-ring group inline-flex h-9 items-center gap-2 rounded-sm border border-line bg-surface pl-1.5 pr-3.5 text-[13px] font-medium text-ink transition hover:border-line-strong"
      >
        <span className="size-6 rounded-sm" style={{ background: avatar(address) }} />
        <span className="whitespace-nowrap font-mono group-hover:hidden">
          {address.slice(0, 6)}…{address.slice(-4)}
        </span>
        <span className="hidden group-hover:inline">Disconnect</span>
      </button>
    );
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => connectors[0] && connect({ connector: connectors[0] })}
      className="focus-ring glow-box inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-sm border border-brass px-3.5 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-brass transition hover:bg-brass hover:text-bg disabled:opacity-60"
    >
      <Wallet size={14} strokeWidth={2} />
      <span className="hidden sm:inline">{isPending ? "linking…" : "connect"}</span>
      <span className="sm:hidden">{isPending ? "…" : "Connect"}</span>
    </button>
  );
}

/* ───────────────────────────── header ───────────────────────────── */

const NAV = [
  { href: "#samples", label: "samples" },
  { href: "#how", label: "protocol" },
  { href: "#catches", label: "threats" },
  { href: "#faq", label: "faq" },
];

export function Header({ onHome, onPalette, landing }: { onHome: () => void; onPalette: () => void; landing: boolean }) {
  const { scrollYProgress, scrollY } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 30 });
  const [scrolled, setScrolled] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  useEffect(() => scrollY.on("change", (y) => setScrolled(y > 12)), [scrollY]);

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5">
      <motion.div
        className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-sm pl-4 pr-2 transition-[background,box-shadow,border-color] duration-300"
        style={{
          background: scrolled ? "color-mix(in srgb, var(--surface) 72%, transparent)" : "transparent",
          border: `1px solid ${scrolled ? "var(--line)" : "transparent"}`,
          boxShadow: scrolled ? "var(--shadow-card)" : "none",
          backdropFilter: scrolled ? "blur(18px) saturate(1.4)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(18px) saturate(1.4)" : "none",
        }}
      >
        <button type="button" onClick={onHome} className="focus-ring rounded-lg" aria-label="Signet home">
          <Wordmark />
        </button>

        {landing ? (
          <nav className="hidden items-center whitespace-nowrap text-[12px] uppercase tracking-[0.12em] lg:flex" onMouseLeave={() => setHover(null)}>
            {NAV.map((n) => (
              <a key={n.href} href={n.href} onMouseEnter={() => setHover(n.href)} className="relative rounded-sm px-3 py-1.5 text-muted transition hover:text-ink">
                {hover === n.href ? <motion.span layoutId="nav-hover" className="absolute inset-0 rounded-sm bg-surface-2" transition={{ type: "spring", stiffness: 400, damping: 32 }} /> : null}
                <span className="relative"><span className="text-brass">./</span>{n.label}</span>
              </a>
            ))}
          </nav>
        ) : null}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPalette}
            className="focus-ring hidden h-9 items-center gap-2 whitespace-nowrap rounded-sm border border-line bg-surface/60 pl-3 pr-1.5 text-[11.5px] uppercase tracking-[0.12em] text-muted transition hover:border-line-strong hover:text-ink md:inline-flex"
          >
            <Search size={13} />
            run
            <span className="kbd">⌘K</span>
          </button>
          <button type="button" onClick={onPalette} aria-label="Quick actions" className="focus-ring grid size-9 place-items-center rounded-sm text-ink-2 hover:bg-surface-2 md:hidden">
            <Command size={16} />
          </button>
          <a href="https://github.com/successaje/signet" target="_blank" rel="noreferrer" aria-label="Source on GitHub" className="focus-ring hidden size-9 place-items-center rounded-sm text-ink-2 transition hover:bg-surface-2 hover:text-ink sm:grid">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
            </svg>
          </a>
          <ThemeToggle />
          <WalletButton />
        </div>
      </motion.div>
      <motion.div className="pointer-events-none fixed inset-x-0 top-0 h-[2px] origin-left" style={{ scaleX: progress, background: "linear-gradient(90deg, transparent, var(--brass))" }} />
    </header>
  );
}

/* ───────────────────────────── command palette ───────────────────────────── */

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon: ReactNode;
  run: () => void;
}

export function CommandPalette({ open, onClose, actions }: { open: boolean; onClose: () => void; actions: PaletteAction[] }) {
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? actions.filter((a) => `${a.label} ${a.hint ?? ""} ${a.group}`.toLowerCase().includes(t)) : actions;
  }, [q, actions]);
  const active = Math.min(index, Math.max(0, list.length - 1));

  const choose = (a?: PaletteAction) => {
    if (!a) return;
    onClose();
    setQ("");
    setTimeout(a.run, 60);
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[14vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--bg)_55%,transparent)] backdrop-blur-sm" />
          <motion.div
            role="dialog"
            aria-label="Quick actions"
            className="card relative w-full max-w-lg overflow-hidden shadow-pop"
            initial={{ y: -12, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -8, scale: 0.98, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            onAnimationComplete={() => input.current?.focus()}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search size={16} className="text-faint" />
              <input
                ref={input}
                value={q}
                autoFocus
                onChange={(e) => {
                  setQ(e.target.value);
                  setIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setIndex((i) => Math.min(i + 1, list.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setIndex((i) => Math.max(i - 1, 0));
                  } else if (e.key === "Enter") choose(list[active]);
                  else if (e.key === "Escape") onClose();
                }}
                placeholder="Type a command, or paste an address…"
                className="h-13 min-w-0 flex-1 bg-transparent py-4 text-[15px] text-ink outline-none placeholder:text-faint"
              />
              <span className="kbd">esc</span>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {list.length === 0 ? <li className="px-3 py-6 text-center text-[13.5px] text-muted">No matches.</li> : null}
              {list.map((a, i) => (
                <li key={a.id}>
                  {i === 0 || list[i - 1].group !== a.group ? <div className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-faint">{a.group}</div> : null}
                  <button
                    type="button"
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => choose(a)}
                    className={`relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition ${i === active ? "text-ink" : "text-ink-2"}`}
                  >
                    {i === active ? <motion.span layoutId="palette-active" className="absolute inset-0 rounded-xl bg-surface-2" transition={{ type: "spring", stiffness: 500, damping: 36 }} /> : null}
                    <span className="relative grid size-7 place-items-center rounded-lg border border-line bg-surface text-brass">{a.icon}</span>
                    <span className="relative flex-1">{a.label}</span>
                    {a.hint ? <span className="relative text-[12px] text-faint">{a.hint}</span> : null}
                    {i === active ? <CornerDownLeft size={14} className="relative text-faint" /> : null}
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-[11.5px] text-faint">
              <span className="flex items-center gap-1.5">
                <span className="kbd">↑</span>
                <span className="kbd">↓</span> to move · <span className="kbd">↵</span> to run
              </span>
              <span className="flex items-center gap-1.5">
                <Seal size={14} /> Signet
              </span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export const PALETTE_ICONS = { plus: <Plus size={14} />, sign: <FileSignature size={14} />, flow: <Workflow size={14} />, shield: <ShieldCheck size={14} />, wallet: <Wallet size={14} />, out: <ArrowUpRight size={14} /> };

/* ───────────────────────────── footer ───────────────────────────── */

export function Footer() {
  const cols = [
    {
      title: "Product",
      links: [
        ["Samples", "#samples"],
        ["How it works", "#how"],
        ["What it catches", "#catches"],
        ["FAQ", "#faq"],
      ],
    },
    {
      title: "Built with",
      links: [
        ["OpenUI", "https://www.openui.com"],
        ["Monid", "https://monid.ai"],
        ["viem", "https://viem.sh"],
        ["Next.js", "https://nextjs.org"],
      ],
    },
    {
      title: "Project",
      links: [
        ["Source on GitHub", "https://github.com/successaje/signet"],
        ["Architecture", "https://github.com/successaje/signet/blob/main/docs/ARCHITECTURE.md"],
        ["OpenUI Buildathon", "https://www.burnthechat.com"],
      ],
    },
  ];
  return (
    <footer className="relative mt-32 overflow-hidden border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-10 pt-16 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-muted">
            Signet never asks for your keys and never sends a transaction for you. Every revoke is built by code and signed in your own wallet.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-sm border border-line bg-surface px-3 py-1.5 text-[12px] text-muted">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-sm bg-safe opacity-60" />
              <span className="relative size-2 rounded-sm bg-safe" />
            </span>
            Reading 5 chains live
          </div>
        </div>
        {cols.map((c) => (
          <div key={c.title} className="text-[13.5px]">
            <div className="mb-4 text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">{c.title}</div>
            <ul className="space-y-2.5">
              {c.links.map(([label, href]) => (
                <li key={label}>
                  <a className="group inline-flex items-center gap-1 text-ink-2 transition hover:text-ink" href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
                    {label}
                    {href.startsWith("http") ? <ArrowUpRight size={12} className="opacity-0 transition group-hover:opacity-60" /> : null}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="pointer-events-none select-none px-5" aria-hidden>
        <div className="text-outline mx-auto max-w-6xl translate-y-[18%] text-center font-display text-[clamp(120px,26vw,380px)] uppercase leading-[0.8] tracking-[0.02em]">Signet</div>
      </div>
      <div className="relative border-t border-line bg-bg/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-[12px] text-faint">
          <span>Not financial advice. Signet explains; you decide.</span>
          <span>MIT licensed · Made for the OpenUI Buildathon</span>
        </div>
      </div>
    </footer>
  );
}

/* ───────────────────────────── toasts ───────────────────────────── */

interface Toast {
  id: number;
  tone: "good" | "bad" | "neutral";
  text: string;
}
const ToastContext = createContext<(tone: Toast["tone"], text: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastHost({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((tone: Toast["tone"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed left-1/2 top-20 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-sm border border-line bg-surface px-4 py-2.5 text-[13.5px] text-ink shadow-pop"
            >
              <span className="size-2 rounded-sm" style={{ background: t.tone === "good" ? "var(--safe)" : t.tone === "bad" ? "var(--danger)" : "var(--brass)" }} />
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
