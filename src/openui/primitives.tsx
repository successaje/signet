import { motion } from "motion/react";
import { useState, type ReactNode } from "react";
import type { Level, Party, Risk, Tone } from "@/lib/facts";
import { guardText, useSignet } from "./context";

export const LEVEL: Record<Level, { label: string; banner: string; color: string; soft: string; glyph: string }> = {
  safe: { label: "Looks safe", banner: "■ status: clear", color: "var(--safe)", soft: "var(--safe-soft)", glyph: "✓" },
  caution: { label: "Be careful", banner: "▲ caution: review before you continue", color: "var(--caution)", soft: "var(--caution-soft)", glyph: "!" },
  danger: { label: "Danger", banner: "!! threat detected", color: "var(--danger)", soft: "var(--danger-soft)", glyph: "✕" },
};

export const RISK: Record<Risk, { label: string; color: string; soft: string }> = {
  critical: { label: "Critical", color: "var(--danger)", soft: "var(--danger-soft)" },
  high: { label: "High", color: "var(--caution)", soft: "var(--caution-soft)" },
  medium: { label: "Medium", color: "var(--brass)", soft: "var(--brass-soft)" },
  low: { label: "Low", color: "var(--safe)", soft: "var(--safe-soft)" },
};

export const TONE: Record<Tone, string> = {
  neutral: "var(--ink)",
  good: "var(--safe)",
  warn: "var(--caution)",
  bad: "var(--danger)",
};

/** Every generated block enters the same way: a short rise and fade, so a streaming answer reads as one motion. */
export function Enter({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

export function Chip({ color, soft, children, className }: { color: string; soft: string; children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-[3px] text-[11.5px] font-medium tracking-wide ${className ?? ""}`}
      style={{ color, background: soft, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 22%, transparent)` }}
    >
      {children}
    </span>
  );
}

export function RiskChip({ risk }: { risk: Risk }) {
  const r = RISK[risk];
  return (
    <Chip color={r.color} soft={r.soft}>
      <span className="size-1.5 rounded-sm" style={{ background: r.color }} />
      {r.label}
    </Chip>
  );
}

/** A token's avatar: a gradient derived from its address, with the symbol's first letter. Deterministic and logo-free. */
export function TokenAvatar({ address, symbol, size = 34 }: { address: string; symbol: string; size?: number }) {
  const h = parseInt(address.slice(2, 8) || "a0b0c0", 16);
  const a = h % 360;
  const b = (a + 40 + (h % 80)) % 360;
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-sm font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: `radial-gradient(circle at 30% 25%, hsl(${a} 75% 68%), hsl(${b} 60% 38%))`,
        boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.18), 0 2px 6px -2px rgb(0 0 0 / 0.4)",
      }}
      aria-hidden
    >
      {symbol.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

/** `spender`: the party is being given access, so a plain wallet is the drainer pattern and shows red. */
export function PartyBadge({ party, spender }: { party: Party; spender?: boolean }) {
  if (party.isContract === false)
    return spender ? (
      <Chip color="var(--danger)" soft="var(--danger-soft)">
        Plain wallet
      </Chip>
    ) : (
      <Chip color="var(--muted)" soft="var(--surface-2)">
        Wallet
      </Chip>
    );
  if (party.known)
    return (
      <Chip color="var(--safe)" soft="var(--safe-soft)">
        ✓ Known
      </Chip>
    );
  if (party.isContract)
    return (
      <Chip color="var(--muted)" soft="var(--surface-2)">
        Unverified contract
      </Chip>
    );
  return null;
}

export function Address({ value, className }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      title="Copy address"
      onClick={() => {
        navigator.clipboard?.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      }}
      className={`focus-ring rounded font-mono text-[12px] text-muted transition hover:text-ink ${className ?? ""}`}
    >
      {copied ? "Copied" : `${value.slice(0, 6)}…${value.slice(-4)}`}
    </button>
  );
}

/** Prose the model wrote. Any number in it that the case doesn't contain is marked as unverified. */
export function Guarded({ text }: { text: string }) {
  const { verified } = useSignet();
  return (
    <>
      {guardText(text, verified).map((part, i) =>
        part.verified === false ? (
          <span
            key={i}
            title="Signet's code didn't compute this number. Treat it with care."
            className="cursor-help rounded-sm px-0.5 underline decoration-dotted decoration-[1.5px] underline-offset-[3px]"
            style={{ textDecorationColor: "var(--danger)", background: "var(--danger-soft)" }}
          >
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h3 className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">{children}</h3>
      {aside}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">{children}</div>;
}
