import type { CSSProperties } from "react";

/**
 * Signet's mark: a chamfered terminal badge with a pixel glyph, the cipher-era signet ring.
 * `color` tints the whole badge, so the same mark doubles as the verdict indicator.
 */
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
  const id = `hatch-${glyph.charCodeAt(0)}-${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      style={{ filter: `drop-shadow(0 0 ${Math.max(4, size / 6)}px color-mix(in srgb, ${color} 55%, transparent))`, ...style }}
      aria-hidden
    >
      <defs>
        <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="1" fill={color} opacity="0.22" />
        </pattern>
      </defs>
      <path d="M14 2H50L62 14V50L50 62H14L2 50V14Z" fill="none" stroke={color} strokeWidth="2.5" />
      <path d="M17 8H47L56 17V47L47 56H17L8 47V17Z" fill={`url(#${id})`} />
      <path d="M17 8H47L56 17V47L47 56H17L8 47V17Z" fill={color} opacity="0.1" />
      <rect x="29" y="0" width="6" height="4" fill={color} />
      <rect x="29" y="60" width="6" height="4" fill={color} />
      <rect x="0" y="29" width="4" height="6" fill={color} />
      <rect x="60" y="29" width="4" height="6" fill={color} />
      <text
        x="32"
        y="33.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-vt323), monospace"
        fontSize={glyph.length > 1 ? 22 : 40}
        fill={color}
      >
        {glyph}
      </text>
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap ${className ?? ""}`}>
      <Seal size={28} />
      <span className="glow font-display text-[30px] leading-none tracking-[0.06em] text-ink">
        SIGNET<span className="cursor" style={{ width: "0.45em", height: "0.12em", verticalAlign: "0" }} />
      </span>
    </span>
  );
}
