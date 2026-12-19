import type { CSSProperties } from "react";

/** A wax seal's outline: a circle with soft, irregular lobes. Deterministic, so server and client agree. */
function sealPath(cx: number, cy: number, r: number, amp: number, lobes: number, n = 120): string {
  let d = "";
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    const rr = r + amp * Math.sin(lobes * t) + amp * 0.35 * Math.sin(3 * t + 0.7);
    d += `${i ? "L" : "M"}${(cx + rr * Math.cos(t)).toFixed(2)},${(cy + rr * Math.sin(t)).toFixed(2)}`;
  }
  return `${d}Z`;
}

const OUTER = sealPath(32, 32, 27.5, 1.6, 11);

export function Seal({
  size = 32,
  color = "var(--brass)",
  glyph = "S",
  className,
  style,
}: {
  size?: number;
  color?: string;
  glyph?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} style={style} aria-hidden>
      <defs>
        <radialGradient id={`wax-${glyph}`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="white" stopOpacity="0.38" />
          <stop offset="55%" stopColor="white" stopOpacity="0" />
          <stop offset="100%" stopColor="black" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <path d={OUTER} fill={color} />
      <path d={OUTER} fill={`url(#wax-${glyph})`} />
      <circle cx="32" cy="32" r="19.5" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1.2" />
      <circle cx="32" cy="32" r="16.5" fill="black" fillOpacity="0.08" />
      <text
        x="32"
        y="33"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-instrument), Georgia, serif"
        fontSize={glyph.length > 1 ? 13 : 26}
        fontStyle="italic"
        fill="white"
        fillOpacity="0.92"
      >
        {glyph}
      </text>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <Seal size={30} />
      <span className="font-display text-[26px] leading-none tracking-tight text-ink">Signet</span>
    </span>
  );
}
