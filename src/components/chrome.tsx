"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { Wordmark } from "./seal";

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
      className="focus-ring relative grid size-9 place-items-center overflow-hidden rounded-full border border-line bg-surface text-ink-2 transition hover:text-ink"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.svg
          key={dark ? "moon" : "sun"}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          initial={{ y: 14, opacity: 0, rotate: -40 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={{ y: -14, opacity: 0, rotate: 40 }}
          transition={{ duration: 0.25 }}
        >
          {dark ? (
            <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </>
          )}
        </motion.svg>
      </AnimatePresence>
    </button>
  );
}

/* ───────────────────────────── wallet ───────────────────────────── */

export function WalletButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const mounted = useMounted();
  if (!mounted) return <div className="h-9 w-[124px] rounded-full border border-line bg-surface" />;
  if (isConnected && address)
    return (
      <button
        type="button"
        onClick={() => disconnect()}
        title="Disconnect"
        className="focus-ring group inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface pl-2 pr-3.5 text-[13px] font-medium text-ink transition hover:border-line-strong"
      >
        <span className="size-5 rounded-full" style={{ background: `conic-gradient(from 90deg, hsl(${parseInt(address.slice(2, 6), 16) % 360} 70% 60%), hsl(${parseInt(address.slice(6, 10), 16) % 360} 70% 45%), hsl(${parseInt(address.slice(2, 6), 16) % 360} 70% 60%))` }} />
        <span className="font-mono group-hover:hidden">{address.slice(0, 6)}…{address.slice(-4)}</span>
        <span className="hidden group-hover:inline">Disconnect</span>
      </button>
    );
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => connectors[0] && connect({ connector: connectors[0] })}
      className="focus-ring inline-flex h-9 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-semibold text-bg transition hover:opacity-90 disabled:opacity-60"
    >
      {isPending ? "Connecting…" : "Connect wallet"}
    </button>
  );
}

/* ───────────────────────────── header & footer ───────────────────────────── */

export function Header({ onHome }: { onHome: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-40 transition-all duration-300 ${scrolled ? "border-b border-line bg-[color-mix(in_srgb,var(--bg)_78%,transparent)] backdrop-blur-xl" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <button type="button" onClick={onHome} className="focus-ring rounded-lg" aria-label="Signet home">
          <Wordmark />
        </button>
        <nav className="hidden items-center gap-7 text-[13.5px] text-muted md:flex">
          <a href="#how" className="transition hover:text-ink">How it works</a>
          <a href="#samples" className="transition hover:text-ink">Samples</a>
          <a href="https://github.com/successaje/signet" target="_blank" rel="noreferrer" className="transition hover:text-ink">GitHub</a>
        </nav>
        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <WalletButton />
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-28 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-muted">
            Signet never asks for your keys and never sends a transaction for you. Every revoke is built by code and signed in your own wallet.
          </p>
        </div>
        <div className="text-[13.5px]">
          <div className="mb-3 text-[12px] uppercase tracking-[0.14em] text-faint">Built with</div>
          <ul className="space-y-2 text-ink-2">
            <li><a className="hover:text-ink" href="https://www.openui.com" target="_blank" rel="noreferrer">OpenUI: the answer is a screen</a></li>
            <li><a className="hover:text-ink" href="https://monid.ai" target="_blank" rel="noreferrer">Monid: wallet history, labels, prices</a></li>
            <li><a className="hover:text-ink" href="https://viem.sh" target="_blank" rel="noreferrer">viem: reading the chain</a></li>
          </ul>
        </div>
        <div className="text-[13.5px]">
          <div className="mb-3 text-[12px] uppercase tracking-[0.14em] text-faint">Project</div>
          <ul className="space-y-2 text-ink-2">
            <li><a className="hover:text-ink" href="https://github.com/successaje/signet" target="_blank" rel="noreferrer">Source on GitHub</a></li>
            <li><a className="hover:text-ink" href="https://github.com/successaje/signet/blob/main/docs/ARCHITECTURE.md" target="_blank" rel="noreferrer">Architecture</a></li>
            <li><a className="hover:text-ink" href="https://www.burnthechat.com" target="_blank" rel="noreferrer">Built for Burn The Chat</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-[12px] text-faint">
          <span>Not financial advice. Signet explains; you decide.</span>
          <span>MIT licensed</span>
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
      <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-line bg-surface px-4 py-2.5 text-[13.5px] text-ink shadow-pop"
            >
              <span className="size-2 rounded-full" style={{ background: t.tone === "good" ? "var(--safe)" : t.tone === "bad" ? "var(--danger)" : "var(--brass)" }} />
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
