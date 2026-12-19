import { loadFont as loadVT } from "@remotion/google-fonts/VT323";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const VT = loadVT().fontFamily;
export const MONO = loadMono("normal", { weights: ["400", "500", "700"] }).fontFamily;

export const C = {
  bg: "#020503",
  green: "#39ff8c",
  ink: "#e6ffee",
  ink2: "#b2f5c8",
  muted: "#6fae86",
  red: "#ff3b5c",
  amber: "#ffc53d",
  paper: "#eef2ea",
  paperInk: "#04170b",
  paperGreen: "#08833f",
};

export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0→1 over [a,b] with a smooth ease. */
export function useRamp(a: number, b: number, e = ease) {
  const f = useCurrentFrame();
  return interpolate(f, [a, b], [0, 1], { ...clamp, easing: e });
}

export function useSpring(delay = 0, damping = 16, stiffness = 140) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping, stiffness } });
}

/* ───────── backgrounds ───────── */

export function Bg({ from, to, grid = true, scan = true, vignette = true, glow, children }: { from: string; to: string; grid?: boolean; scan?: boolean; vignette?: boolean; glow?: string; children?: ReactNode }) {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 90% at 50% 0%, ${from} 0%, ${to} 70%)`, overflow: "hidden" }}>
      {grid ? (
        <AbsoluteFill
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            backgroundPosition: `0 ${f * 0.6}px`,
            maskImage: "radial-gradient(70% 70% at 50% 45%, black, transparent)",
          }}
        />
      ) : null}
      {glow ? <div style={{ position: "absolute", width: 1100, height: 1100, left: 410, top: -300, borderRadius: 9999, background: glow, filter: "blur(160px)", opacity: 0.55 }} /> : null}
      {children}
      {scan ? (
        <AbsoluteFill style={{ pointerEvents: "none", backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 1px, transparent 1px 3px)", mixBlendMode: "multiply" }} />
      ) : null}
      {vignette ? <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.55))" }} /> : null}
    </AbsoluteFill>
  );
}

/* ───────── type ───────── */

export function Label({ children, color = C.green, style }: { children: ReactNode; color?: string; style?: CSSProperties }) {
  return (
    <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.22em", textTransform: "uppercase", color, ...style }}>
      {children}
    </div>
  );
}

/** Counts up to `to`, formatted with separators. */
export function Count({ to, start, dur = 40, prefix = "", suffix = "", style }: { to: number; start: number; dur?: number; prefix?: string; suffix?: string; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const v = interpolate(f, [start, start + dur], [0, to], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <span style={{ fontVariantNumeric: "tabular-nums", ...style }}>
      {prefix}
      {Math.round(v).toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

/** Types text out from `start`, `cps` characters per frame. */
export function Typed({ text, start, cps = 1.2, cursor = true, style }: { text: string; start: number; cps?: number; cursor?: boolean; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const n = Math.max(0, Math.floor((f - start) * cps));
  const blink = Math.floor(f / 15) % 2 === 0;
  return (
    <span style={style}>
      {text.slice(0, n)}
      {cursor ? <span style={{ opacity: n < text.length || blink ? 1 : 0, color: C.green }}>▌</span> : null}
    </span>
  );
}

/** RGB-split glitch for a few frames around `at`. */
export function Glitch({ children, at, len = 10, style }: { children: ReactNode; at: number; len?: number; style?: CSSProperties }) {
  const f = useCurrentFrame();
  const on = f >= at && f < at + len && f % 3 !== 0;
  const dx = on ? ((f * 37) % 9) - 4 : 0;
  return (
    <div style={{ position: "relative", ...style }}>
      {on ? <div style={{ position: "absolute", inset: 0, color: C.red, transform: `translate(${dx}px, 0)`, opacity: 0.8, clipPath: `inset(${(f * 13) % 60}% 0 ${(f * 7) % 30}% 0)` }}>{children}</div> : null}
      {on ? <div style={{ position: "absolute", inset: 0, color: "#33ccff", transform: `translate(${-dx}px, 0)`, opacity: 0.7, clipPath: `inset(${(f * 5) % 40}% 0 ${(f * 11) % 50}% 0)` }}>{children}</div> : null}
      <div style={{ position: "relative" }}>{children}</div>
    </div>
  );
}

export function Source({ children, color = "rgba(230,255,238,.55)", style }: { children: ReactNode; color?: string; style?: CSSProperties }) {
  return <div style={{ fontFamily: MONO, fontSize: 18, letterSpacing: "0.08em", color, ...style }}>src: {children}</div>;
}

export function Logo({ src, h = 48, style }: { src: string; h?: number; style?: CSSProperties }) {
  return <Img src={staticFile(`logos/${src}`)} style={{ height: h, width: "auto", ...style }} />;
}

/* ───────── seal ───────── */

export function Seal({ size = 160, color = C.green, glyph = "S" }: { size?: number; color?: string; glyph?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ filter: `drop-shadow(0 0 ${size / 8}px ${color})` }}>
      <path d="M34 4h32l30 30v32L66 96H34L4 66V34z" fill="#07170d" stroke={color} strokeWidth="4" />
      <path d="M38 16h24l22 22v24L62 84H38L16 62V38z" fill="none" stroke={color} strokeOpacity=".35" strokeWidth="2" />
      <text x="50" y="52" textAnchor="middle" dominantBaseline="central" fontFamily={VT} fontSize="56" fill={color}>
        {glyph}
      </text>
    </svg>
  );
}

/* ───────── device frames ───────── */

export const SCREEN_W = 1440;
export const SCREEN_H = 900;

export type Seg = { from: number; to: number; rate?: number };
export const segFrames = (s: Seg) => Math.round(((s.to - s.from) / (s.rate ?? 1)) * 30);
export const segsFrames = (segs: Seg[]) => segs.reduce((a, s) => a + segFrames(s), 0);

/** A browser window playing the recorded app. `segs` are cut together back to back (seconds into the clip). */
export function Browser({ clip, segs, url = "signet-peach-nine.vercel.app", children }: { clip: string; segs: Seg[]; url?: string; children?: ReactNode }) {
  let at = 0;
  return (
    <div style={{ width: SCREEN_W, borderRadius: 16, overflow: "hidden", background: "#0b0f0c", boxShadow: "0 0 0 1.5px rgba(57,255,140,.25), 0 60px 160px rgba(0,0,0,.65), 0 0 120px rgba(57,255,140,.12)" }}>
      <div style={{ height: 52, display: "flex", alignItems: "center", gap: 10, padding: "0 20px", background: "#111612", borderBottom: "1px solid rgba(57,255,140,.12)" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <div key={c} style={{ width: 14, height: 14, borderRadius: 99, background: c }} />
        ))}
        <div style={{ marginLeft: 180, flex: 1, maxWidth: 760, height: 32, borderRadius: 8, background: "#060a07", border: "1px solid rgba(57,255,140,.14)", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, fontFamily: MONO, fontSize: 17, color: C.muted }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.green} strokeWidth="2.4"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          {url}
        </div>
      </div>
      <div style={{ position: "relative", width: SCREEN_W, height: SCREEN_H, background: C.bg }}>
        {segs.map((s, i) => {
          const from = at;
          const len = segFrames(s);
          at += len;
          return (
            <Sequence key={i} from={from} durationInFrames={i === segs.length - 1 ? len + 30 : len} layout="none">
              <OffthreadVideo src={staticFile(`clips/${clip}.mp4`)} trimBefore={Math.round(s.from * 30)} playbackRate={s.rate ?? 1} muted style={{ position: "absolute", inset: 0, width: SCREEN_W, height: SCREEN_H, display: "block" }} />
            </Sequence>
          );
        })}
        {children}
      </div>
    </div>
  );
}

/** A laptop around a Browser. */
export function Laptop({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ padding: 22, paddingBottom: 30, borderRadius: "30px 30px 0 0", background: "linear-gradient(180deg,#1b201c,#0c0f0d)", boxShadow: "0 0 0 2px #2a312c inset" }}>{children}</div>
      <div style={{ width: SCREEN_W + 300, height: 34, borderRadius: "0 0 30px 30px", background: "linear-gradient(180deg,#2b312d,#121513)", boxShadow: "0 40px 80px rgba(0,0,0,.6)", position: "relative" }}>
        <div style={{ position: "absolute", left: "50%", top: 0, width: 220, height: 12, transform: "translateX(-50%)", borderRadius: "0 0 12px 12px", background: "#0d100e" }} />
      </div>
    </div>
  );
}

export type Shot = { f: number; x: number; y: number; s: number };

/**
 * Camera over a 1920×1080 stage: each shot says which point of the content (x,y in content px)
 * should sit at frame centre, at scale s. Frames between shots ease.
 */
export function Camera({ shots, w, h, children }: { shots: Shot[]; w: number; h: number; children: ReactNode }) {
  const f = useCurrentFrame();
  const fs = shots.map((s) => s.f);
  const pick = (k: "x" | "y" | "s") => (shots.length === 1 ? shots[0][k] : interpolate(f, fs, shots.map((s) => s[k]), { ...clamp, easing: Easing.inOut(Easing.cubic) }));
  const x = pick("x");
  const y = pick("y");
  const s = pick("s");
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", width: w, height: h, left: 960 - x * s, top: 540 - y * s, transform: `scale(${s})`, transformOrigin: "0 0" }}>{children}</div>
    </AbsoluteFill>
  );
}

/** Caption chip that slides in at `at` and out at `out`. */
export function Callout({ at, out, children, x, y, color = C.green, align = "left" }: { at: number; out: number; children: ReactNode; x: number; y: number; color?: string; align?: "left" | "right" | "center" }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inn = spring({ frame: f - at, fps, config: { damping: 15, stiffness: 160 } });
  const o = interpolate(f, [out - 8, out], [1, 0], clamp);
  const tx = align === "right" ? "-100%" : align === "center" ? "-50%" : "0";
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(${tx}, ${(1 - inn) * 30}px)`,
        opacity: inn * o,
        padding: "16px 24px",
        background: "rgba(2,5,3,.86)",
        border: `2px solid ${color}`,
        borderRadius: 6,
        boxShadow: `0 0 40px ${color}55, 0 20px 50px rgba(0,0,0,.5)`,
        fontFamily: MONO,
        fontSize: 30,
        color: C.ink,
        whiteSpace: "nowrap",
        backdropFilter: "blur(6px)",
      }}
    >
      {children}
    </div>
  );
}

/** Scene fade-through-black with a horizontal scan wipe. */
export function SceneFade({ dur, children, inLen = 10, outLen = 10 }: { dur: number; children: ReactNode; inLen?: number; outLen?: number }) {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, inLen, dur - outLen, dur], [0, 1, 1, 0], clamp);
  const wipe = interpolate(f, [0, inLen + 4], [0, 100], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ opacity: a, clipPath: `inset(0 0 ${100 - wipe}% 0)` }}>
      {children}
      {f < inLen + 4 ? <div style={{ position: "absolute", left: 0, right: 0, top: `${wipe}%`, height: 4, background: C.green, boxShadow: `0 0 30px ${C.green}` }} /> : null}
    </AbsoluteFill>
  );
}
