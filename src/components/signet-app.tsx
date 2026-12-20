"use client";

import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Hex } from "viem";
import { useAccount, useConnect, useSendTransaction, useSwitchChain } from "wagmi";
import type { ChainKey } from "@/lib/chains";
import { SAMPLES } from "@/lib/demo/samples";
import type { AnyCase, Unsigned } from "@/lib/facts";
import { Answer, type Turn } from "./answer";
import { Backdrop, CommandPalette, Footer, Header, PALETTE_ICONS, ToastHost, useToast, type PaletteAction } from "./chrome";
import { Composer, FollowUpBar } from "./composer";
import { Catches, Cta, Faq, HexRain, Hero, HowItWorks, Samples, Stakes, Ticker } from "./landing";

type Event =
  | { t: "subject"; kind: string; label: string; question: string }
  | { t: "stage"; text: string }
  | { t: "case"; case: AnyCase }
  | { t: "delta"; text: string }
  | { t: "done"; mode: "live" | "replay"; model?: string }
  | { t: "error"; message: string };

export default function SignetApp() {
  return (
    <ToastHost>
      <App />
    </ToastHost>
  );
}

function App() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [chain, setChain] = useState<ChainKey>("ethereum");
  const [revoking, setRevoking] = useState<Record<string, "pending" | "done" | "error">>({});
  const toast = useToast();
  const busy = turns.some((t) => t.status === "analyzing" || t.status === "streaming");
  const top = useRef<HTMLDivElement>(null);

  const update = (id: string, fn: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));

  const run = useCallback(
    async (payload: { input?: string; question?: string; sample?: string; case?: AnyCase }, reset: boolean) => {
      const id = Math.random().toString(36).slice(2);
      const startedAt = Date.now();
      const turn: Turn = { id, question: payload.question ?? "", label: "Reading", stages: [], case: payload.case ?? null, program: "", status: "analyzing", startedAt };
      setTurns((ts) => (reset ? [turn] : [...ts, turn]));
      setTimeout(() => document.getElementById(`turn-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
      try {
        const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, chain }) });
        if (!res.body) throw new Error("No response from Signet.");
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line) continue;
            const e = JSON.parse(line) as Event;
            const at = Date.now();
            update(id, (t) => {
              switch (e.t) {
                case "subject":
                  return { ...t, label: e.label === "Same case" ? "Follow-up" : e.label, question: e.question || t.question };
                case "stage":
                  return { ...t, stages: [...t.stages, { text: e.text, at }] };
                case "case":
                  return { ...t, case: e.case };
                case "delta":
                  return { ...t, status: "streaming", program: t.program + e.text, firstPaintMs: t.firstPaintMs ?? at - t.startedAt };
                case "done":
                  return { ...t, status: "done", mode: e.mode, model: e.model };
                case "error":
                  return { ...t, status: "error", error: e.message };
              }
            });
          }
        }
        update(id, (t) => (t.status === "streaming" || t.status === "analyzing" ? { ...t, status: t.program ? "done" : "error", error: t.error ?? (t.program ? undefined : "The answer stopped early. Try again.") } : t));
      } catch (error) {
        update(id, (t) => ({ ...t, status: "error", error: error instanceof Error ? error.message : "Something went wrong." }));
      }
    },
    [chain],
  );

  const latestCase = [...turns].reverse().find((t) => t.case)?.case ?? null;
  const ask = useCallback(
    (question: string) => {
      if (!latestCase || busy) return;
      run({ question, case: latestCase }, false);
    },
    [latestCase, busy, run],
  );

  /* wallet: revoke = calldata built by code, reviewed and signed in the user's wallet */
  const { isConnected, chainId } = useAccount();
  const { connectAsync, connectors } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const { sendTransactionAsync } = useSendTransaction();
  const revoke = useCallback(
    async (call: Unsigned, sample?: boolean) => {
      const key = `${call.to}:${call.data}`;
      if (sample) {
        toast("neutral", "Sample data: nothing was sent. Paste your own wallet to revoke for real.");
        return;
      }
      try {
        setRevoking((r) => ({ ...r, [key]: "pending" }));
        if (!isConnected) {
          if (!connectors[0]) throw new Error("No browser wallet found.");
          await connectAsync({ connector: connectors[0] });
        }
        if (chainId !== call.chainId) await switchChainAsync({ chainId: call.chainId });
        const hash = await sendTransactionAsync({ to: call.to as Hex, data: call.data as Hex, chainId: call.chainId });
        setRevoking((r) => ({ ...r, [key]: "done" }));
        toast("good", `Revoke sent · ${hash.slice(0, 10)}…`);
      } catch (error) {
        setRevoking((r) => ({ ...r, [key]: "error" }));
        const msg = (error as { shortMessage?: string })?.shortMessage ?? (error instanceof Error ? error.message : "Revoke failed");
        toast("bad", /reject|denied/i.test(msg) ? "You rejected it in your wallet." : msg.slice(0, 90));
      }
    },
    [isConnected, chainId, connectors, connectAsync, switchChainAsync, sendTransactionAsync, toast],
  );

  const host = useMemo(() => ({ ask, revoke, revoking }), [ask, revoke, revoking]);
  const home = useCallback(() => {
    if (/[?&](sample|input)=/.test(window.location.search)) window.history.replaceState(null, "", window.location.pathname);
    setTurns([]);
    setInput("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const focusComposer = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => document.querySelector<HTMLTextAreaElement>("textarea")?.focus(), 450);
  }, []);
  const pickSample = useCallback(
    (sid: string) => {
      const s = SAMPLES.find((x) => x.id === sid)!;
      setInput(s.input);
      run({ sample: sid, question: s.question }, true);
    },
    [run],
  );

  // Links like /?sample=drainer or /?input=vitalik.eth start a check on load. The landing chips use
  // them, so a click made before the page is interactive isn't lost. The URL is left as it is while the
  // check shows: Next routes replaceState through its router, which would remount the page and drop it.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const sample = params.get("sample");
    const given = params.get("input")?.trim();
    if (!sample && !given) return;
    if (sample && SAMPLES.some((x) => x.id === sample)) pickSample(sample);
    else if (given) {
      setInput(given);
      run({ input: given }, true);
    }
  }, [pickSample, run]);

  /* ⌘K: quick actions */
  const [palette, setPalette] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const actions = useMemo<PaletteAction[]>(
    () => [
      { id: "new", group: "Check", label: "New check", hint: "paste anything", icon: PALETTE_ICONS.plus, run: () => (turns.length ? home() : focusComposer()) },
      ...SAMPLES.map((s) => ({ id: `s-${s.id}`, group: "Samples", label: s.title, hint: s.label, icon: s.kind === "tx" ? PALETTE_ICONS.flow : s.kind === "sign" ? PALETTE_ICONS.sign : PALETTE_ICONS.shield, run: () => pickSample(s.id) })),
      { id: "vitalik", group: "Samples", label: "Scan a live wallet", hint: "vitalik.eth", icon: PALETTE_ICONS.wallet, run: () => { setInput("vitalik.eth"); run({ input: "vitalik.eth" }, true); } },
      { id: "theme", group: "Settings", label: resolvedTheme === "dark" ? "Switch to printout (light)" : "Switch to terminal (dark)", icon: PALETTE_ICONS.shield, run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark") },
      { id: "gh", group: "Links", label: "Source on GitHub", hint: "successaje/signet", icon: PALETTE_ICONS.out, run: () => window.open("https://github.com/successaje/signet", "_blank", "noopener") },
    ],
    [turns.length, home, focusComposer, pickSample, run, resolvedTheme, setTheme],
  );

  return (
    <div className="min-h-dvh">
      <Backdrop />
      <Header onHome={home} onPalette={() => setPalette(true)} landing={turns.length === 0} />
      <CommandPalette open={palette} onClose={() => setPalette(false)} actions={actions} />
      <main className="px-5" ref={top}>
        <AnimatePresence mode="wait" initial={false}>
          {turns.length === 0 ? (
            <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
              <div className="relative -mx-5 px-5">
                <HexRain />
                <Hero
                  onTry={(v) => {
                    setInput(v);
                    const s = SAMPLES.find((x) => x.input === v);
                    if (s) run({ sample: s.id, question: s.question }, true);
                    else run({ input: v }, true);
                  }}
                >
                  <Composer value={input} onChange={setInput} chain={chain} onChain={setChain} busy={busy} autoFocus onSubmit={(i, q) => run({ input: i, question: q || undefined }, true)} />
                </Hero>
              </div>
              <Ticker />
              <Stakes />
              <Samples busy={busy} onPick={pickSample} />
              <HowItWorks />
              <Catches />
              <Faq />
              <Cta onStart={focusComposer} />
            </motion.div>
          ) : (
            <motion.div key="thread" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-4xl pt-8">
              <div className="mb-10 flex items-center justify-between gap-3">
                <button type="button" onClick={home} className="focus-ring inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-sm border border-line bg-surface px-3.5 py-1.5 text-[13px] text-ink-2 transition hover:text-ink">
                  <span aria-hidden>←</span> ./new_check
                </button>
                <span className="truncate font-mono text-[12px] text-faint">{input.length > 70 ? `${input.slice(0, 70).replace(/\s+/g, " ")}…` : input}</span>
              </div>
              <div className="space-y-16">
                {turns.map((t) => (
                  <div key={t.id} id={`turn-${t.id}`} className="scroll-mt-24">
                    <Answer turn={t} host={{ ...host, revoke: (call) => revoke(call, t.case?.sample) }} onAsk={ask} />
                  </div>
                ))}
              </div>
              {latestCase ? <FollowUpBar onAsk={ask} busy={busy} /> : null}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}
