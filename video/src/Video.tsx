import type { ReactNode } from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Browser, Bg, C, Callout, Camera, clamp, Count, ease, Glitch, Label, Laptop, Logo, MONO, SCREEN_H, SCREEN_W, SceneFade, Seal, type Seg, segsFrames, Source, Typed, useRamp, useSpring, VT } from "./ui";

/** Cuts of each recorded clip, in seconds into the clip. The waits while the model writes are cut out. */
export const CLIP: Record<string, Seg[]> = {
  hero: [{ from: 0.4, to: 7.4 }],
  drainer: [
    { from: 1.0, to: 4.0 },
    { from: 17.6, to: 27.0 },
  ],
  approvals: [
    { from: 0.3, to: 3.0 },
    { from: 15.0, to: 20.6 },
  ],
  tx: [{ from: 10.4, to: 16.4 }],
  lang: [{ from: 0.6, to: 6.0 }],
};

/** Scene lengths in frames (30fps). The voiceover script is timed to these. */
export const SCENES = {
  hook: 150,
  money: 150,
  thieves: 270,
  popup: 210,
  reveal: 135,
  hero: segsFrames(CLIP.hero),
  drainer: segsFrames(CLIP.drainer),
  approvals: segsFrames(CLIP.approvals),
  tx: segsFrames(CLIP.tx),
  lang: segsFrames(CLIP.lang),
  honest: 270,
  cta: 255,
} as const;

export const TOTAL = Object.values(SCENES).reduce((a, b) => a + b, 0);

/** Each scene's voiceover line: where it sits in public/vo.mp3 (seconds) and how far into the scene it starts. */
const VO: Record<keyof typeof SCENES, { from: number; to: number; lead: number }> = {
  hook: { from: 0.0, to: 3.48, lead: 0.2 },
  money: { from: 3.83, to: 8.21, lead: 0.2 },
  thieves: { from: 8.6, to: 16.55, lead: 0.3 },
  popup: { from: 17.04, to: 23.21, lead: 0.3 },
  reveal: { from: 23.77, to: 26.0, lead: 0.6 },
  hero: { from: 26.46, to: 32.99, lead: 0.3 },
  drainer: { from: 33.43, to: 45.13, lead: 0.3 },
  approvals: { from: 45.51, to: 52.43, lead: 0.4 },
  tx: { from: 52.99, to: 56.06, lead: 1.2 },
  lang: { from: 56.55, to: 60.49, lead: 0.5 },
  honest: { from: 60.99, to: 68.01, lead: 0.4 },
  cta: { from: 68.52, to: 75.39, lead: 0.4 },
};

/* ───────────── 1. hook: how many people own crypto ───────────── */

function Hook() {
  const f = useCurrentFrame();
  const label = useRamp(70, 95);
  const zoom = interpolate(f, [0, SCENES.hook], [1.04, 1], clamp);
  return (
    <Bg from="#06200f" to={C.bg} glow="rgba(57,255,140,.25)">
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `scale(${zoom})` }}>
        <div style={{ fontFamily: MONO, fontSize: 30, color: C.muted, marginBottom: 20 }}>
          <Typed text="> counting people who own crypto…" start={2} cps={1.6} />
        </div>
        <div style={{ fontFamily: VT, fontSize: 250, lineHeight: 1, color: C.green, textShadow: `0 0 60px ${C.green}88` }}>
          <Count to={741000000} start={14} dur={60} />
        </div>
        <div style={{ opacity: label, transform: `translateY(${(1 - label) * 20}px)`, fontFamily: VT, fontSize: 78, color: C.ink, textTransform: "uppercase", marginTop: 10 }}>
          people owned crypto in 2025
        </div>
        <Source style={{ marginTop: 34, opacity: label }}>Crypto.com, Global Crypto Ownership 2025</Source>
      </AbsoluteFill>
    </Bg>
  );
}

/* ───────────── 2. money is moving onchain ───────────── */

const CHAINS = ["ethereum.svg", "base.png", "arbitrum.svg", "optimism.svg", "polygon.svg"];

function Money() {
  const f = useCurrentFrame();
  const t = useRamp(4, 26);
  return (
    <Bg from="#0b1a5c" to="#02041a" glow="rgba(64,110,255,.45)">
      {/* drifting chain logos */}
      {CHAINS.map((c, i) => {
        const s = useSpring(10 + i * 6, 14, 120);
        const ang = (i / CHAINS.length) * Math.PI * 2 + f / 120;
        const r = 560;
        return (
          <div key={c} style={{ position: "absolute", left: 960 + Math.cos(ang) * r * 1.25 - 55, top: 540 + Math.sin(ang) * r * 0.62 - 55, transform: `scale(${s})`, opacity: 0.95 }}>
            <div style={{ width: 110, height: 110, borderRadius: 999, background: "rgba(255,255,255,.96)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 50px rgba(120,150,255,.5)" }}>
              <Logo src={c} h={c === "base.png" ? 110 : 66} style={c === "base.png" ? { borderRadius: 999 } : undefined} />
            </div>
          </div>
        );
      })}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <Label color="#9fb6ff">and real money moves onchain</Label>
        <div style={{ opacity: t, transform: `scale(${0.9 + t * 0.1})`, fontFamily: VT, fontSize: 220, lineHeight: 1, color: "#ffffff", textShadow: "0 0 60px rgba(120,150,255,.8)", marginTop: 16 }}>
          $<Count to={390} start={8} dur={36} />B
        </div>
        <div style={{ opacity: t, fontFamily: VT, fontSize: 64, color: "#dfe6ff", textTransform: "uppercase" }}>in stablecoin payments in 2025</div>
        <Source style={{ marginTop: 30, opacity: t }} color="rgba(220,230,255,.6)">
          McKinsey, 2025
        </Source>
      </AbsoluteFill>
    </Bg>
  );
}

/* ───────────── 3. the thieves ───────────── */

function Thieves() {
  const f = useCurrentFrame();
  const SLAM = 166;
  const first = interpolate(f, [0, SLAM - 10, SLAM], [1, 1, 0], clamp);
  const second = useSpring(SLAM, 10, 200);
  const shake = f > SLAM && f < SLAM + 12 ? Math.sin(f * 3) * 10 : 0;
  const flash = interpolate(f, [SLAM, SLAM + 4, SLAM + 18], [0, 0.7, 0], clamp);
  return (
    <Bg from="#3a0010" to="#090002" glow="rgba(255,59,92,.4)">
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: first }}>
        <Label color="#ff8da0">so do the thieves</Label>
        <Glitch at={52} len={14}>
          <div style={{ fontFamily: VT, fontSize: 230, lineHeight: 1, color: C.red, textShadow: `0 0 70px ${C.red}aa`, marginTop: 14 }}>
            $<Count to={494000000} start={40} dur={60} />
          </div>
        </Glitch>
        <div style={{ fontFamily: VT, fontSize: 66, color: "#ffe3e8", textTransform: "uppercase" }}>
          drained from <Count to={332000} start={40} dur={60} /> people in 2024
        </div>
        <Source style={{ marginTop: 30 }} color="rgba(255,220,226,.6)">
          Scam Sniffer, Wallet Drainer Report
        </Source>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: f >= SLAM ? 1 : 0, transform: `translateX(${shake}px)` }}>
        <div style={{ transform: `scale(${1.6 - second * 0.6})`, opacity: second, textAlign: "center" }}>
          <div style={{ fontFamily: VT, fontSize: 280, lineHeight: 0.9, color: "#fff", textShadow: `0 0 80px ${C.red}` }}>$6.5M</div>
          <div style={{ fontFamily: VT, fontSize: 92, color: C.red, textTransform: "uppercase", textShadow: `0 0 40px ${C.red}99` }}>taken with one signature</div>
          <Source style={{ marginTop: 26 }} color="rgba(255,220,226,.6)">
            Scam Sniffer, largest single Permit phish of 2025
          </Source>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "#fff", opacity: flash, mixBlendMode: "overlay" }} />
    </Bg>
  );
}

/* ───────────── 4. the popup nobody can read ───────────── */

const HEX = [
  '"primaryType": "PermitBatch",',
  '"domain": { "name": "Permit2", "chainId": 1 },',
  '"spender": "0x8bE1a3C5e7F9b1D3a5C7…c0d7",',
  '"token": "0xA0b86991c6218b36c1d1…eB48",',
  '"amount": "0xffffffffffffffffffffffff…",',
  '"token": "0xC02aaA39b223FE8D0A0e…6Cc2",',
  '"amount": "0xffffffffffffffffffffffff…",',
  '"expiration": "1828000000", "nonce": "0"',
];

function Popup() {
  const f = useCurrentFrame();
  const pop = useSpring(4, 14, 150);
  const cx = interpolate(f, [110, 168], [1500, 1078], { ...clamp, easing: ease });
  const cy = interpolate(f, [110, 168], [1000, 838], { ...clamp, easing: ease });
  const q = useRamp(170, 188);
  return (
    <Bg from="#1a1d22" to="#08090b" grid={false} glow="rgba(160,170,190,.18)">
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "absolute", top: 90, fontFamily: VT, fontSize: 90, color: "#fff", textTransform: "uppercase", opacity: q, transform: `translateY(${(1 - q) * 20}px)` }}>
          Would you sign this?
        </div>
        <div style={{ transform: `scale(${0.85 + pop * 0.15}) translateY(${(1 - pop) * 60}px)`, opacity: pop, width: 640, borderRadius: 22, background: "#f6f6f4", color: "#1b1b1f", boxShadow: "0 50px 120px rgba(0,0,0,.6)", overflow: "hidden", fontFamily: "Helvetica, Arial, sans-serif", marginTop: 90 }}>
          <div style={{ padding: "22px 26px", borderBottom: "1px solid #e2e2e2", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 99, background: "linear-gradient(135deg,#f9a03f,#e6417a)" }} />
            <div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>Signature request</div>
              <div style={{ fontSize: 17, color: "#777" }}>airdrop-claim.xyz</div>
            </div>
          </div>
          <div style={{ padding: "18px 26px", fontFamily: MONO, fontSize: 17, lineHeight: 1.65, color: "#444", height: 300, overflow: "hidden" }}>
            <div style={{ transform: `translateY(${-Math.max(0, f - 20) * 0.6}px)` }}>
              {[...HEX, ...HEX].map((l, i) => (
                <div key={i} style={{ whiteSpace: "nowrap" }}>
                  {l}
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 14, padding: "18px 26px 26px" }}>
            <div style={{ flex: 1, height: 58, borderRadius: 99, border: "2px solid #2b59ff", color: "#2b59ff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700 }}>Cancel</div>
            <div style={{ flex: 1, height: 58, borderRadius: 99, background: "#2b59ff", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700, boxShadow: f > 168 ? "0 0 0 6px rgba(43,89,255,.25)" : "none" }}>Sign</div>
          </div>
        </div>
        {/* cursor */}
        <svg width="44" height="44" viewBox="0 0 24 24" style={{ position: "absolute", left: cx, top: cy, filter: "drop-shadow(0 3px 6px rgba(0,0,0,.6))" }}>
          <path d="M4 2l16 9.5-7.2 1.6L9.6 20z" fill="#fff" stroke="#000" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        <div style={{ position: "absolute", bottom: 70, fontFamily: MONO, fontSize: 30, color: "#c9ced8", opacity: useRamp(62, 80) }}>
          Every wallet shows you this. Almost nobody can read it.
        </div>
      </AbsoluteFill>
    </Bg>
  );
}

/* ───────────── 5. reveal ───────────── */

function Reveal() {
  const f = useCurrentFrame();
  const s = useSpring(2, 11, 130);
  const word = useRamp(16, 36);
  const tag = useRamp(40, 62);
  const ring = interpolate(f, [0, 40], [0, 1], { ...clamp, easing: ease });
  return (
    <Bg from="#0a3a1c" to={C.bg} glow="rgba(57,255,140,.45)">
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "absolute", width: 300 + ring * 1400, height: 300 + ring * 1400, borderRadius: 9999, border: `3px solid ${C.green}`, opacity: 1 - ring }} />
        <div style={{ transform: `scale(${s}) rotate(${(1 - s) * -25}deg)` }}>
          <Seal size={220} />
        </div>
        <div style={{ marginTop: 30, fontFamily: VT, fontSize: 150, letterSpacing: "0.08em", color: C.ink, textShadow: `0 0 40px ${C.green}`, opacity: word, clipPath: `inset(0 ${100 - word * 100}% 0 0)` }}>
          SIGNET<span style={{ color: C.green, opacity: Math.floor(f / 12) % 2 ? 1 : 0.2 }}>_</span>
        </div>
        <div style={{ fontFamily: MONO, fontSize: 40, color: C.ink2, opacity: tag, transform: `translateY(${(1 - tag) * 16}px)` }}>Know what you&apos;re signing.</div>
      </AbsoluteFill>
    </Bg>
  );
}

/* ───────────── app scenes ───────────── */

const STAGE_W = SCREEN_W + 300;
const STAGE_H = 22 + 52 + SCREEN_H + 30 + 34;
/** Screen coords (in the 1440×900 recording) → stage coords. */
const sx = (x: number) => 150 + 22 + x;
const sy = (y: number) => 22 + 52 + y;
const WIDE = { x: STAGE_W / 2, y: STAGE_H / 2, s: 0.92 };
const at = (x: number, y: number, s: number) => ({ x: sx(x), y: sy(y), s });

function AppScene({ clip, from, to, shots, children, rise = true }: { clip: keyof typeof CLIP; from: string; to: string; shots: { f: number; x: number; y: number; s: number }[]; children?: ReactNode; rise?: boolean }) {
  const up = useSpring(0, 18, 110);
  return (
    <Bg from={from} to={to}>
      <div style={{ position: "absolute", inset: 0, transform: rise ? `translateY(${(1 - up) * 500}px)` : undefined }}>
        <Camera shots={shots} w={STAGE_W} h={STAGE_H}>
          <Laptop>
            <Browser clip={clip} segs={CLIP[clip]} />
          </Laptop>
        </Camera>
      </div>
      {children}
    </Bg>
  );
}

function Hero() {
  return (
    <AppScene
      clip="hero"
      from="#08301a"
      to="#010402"
      shots={[
        { f: 0, ...WIDE },
        { f: 45, ...WIDE },
        { f: 95, ...at(1006, 470, 1.7) },
        { f: 180, ...at(1006, 490, 1.7) },
        { f: 210, ...at(900, 470, 1.3) },
      ]}
    >
      <Callout at={18} out={88} x={120} y={90}>
        <span style={{ color: C.green }}>&gt;</span> paste a wallet, a tx, or a signature
      </Callout>
      <Callout at={110} out={204} x={960} y={940} align="center">
        raw input <span style={{ color: C.green }}>→</span> plain language <span style={{ color: C.green }}>→</span> verdict
      </Callout>
    </AppScene>
  );
}

function Drainer() {
  return (
    <AppScene
      clip="drainer"
      from="#2a0710"
      to="#050102"
      shots={[
        { f: 0, ...WIDE },
        { f: 40, ...WIDE },
        { f: 72, ...at(560, 380, 1.25) },
        { f: 112, ...at(720, 500, 1.6) },
        { f: 216, ...at(720, 500, 1.6) },
        { f: 262, ...at(880, 200, 1.75) },
        { f: 292, ...at(880, 210, 1.75) },
        { f: 322, ...at(720, 620, 1.5) },
        { f: 371, ...at(720, 600, 1.3) },
      ]}
    >
      <Callout at={12} out={58} x={120} y={90}>
        <span style={{ color: C.green }}>&gt;</span> &ldquo;a site says I have an airdrop to claim&rdquo;
      </Callout>
      <Callout at={62} out={150} x={120} y={940} color={C.red}>
        <span style={{ color: C.red }}>!!</span> a plain wallet gets unlimited USDC + WETH
      </Callout>
      <Callout at={164} out={244} x={1800} y={90} align="right" color={C.red}>
        verdict <span style={{ color: C.red }}>computed by code</span>, not guessed
      </Callout>
    </AppScene>
  );
}

function Approvals() {
  return (
    <AppScene
      clip="approvals"
      from="#06282c"
      to="#010505"
      rise={false}
      shots={[
        { f: 0, ...at(720, 200, 1.45) },
        { f: 70, ...at(720, 200, 1.45) },
        { f: 110, ...at(720, 420, 1.35) },
        { f: 150, ...at(720, 420, 1.35) },
        { f: 185, ...at(1050, 230, 1.75) },
        { f: 240, ...at(1050, 200, 1.75) },
        { f: 269, ...at(900, 260, 1.35) },
      ]}
    >
      <Callout at={8} out={74} x={120} y={940} color="#5ce1e6">
        <span style={{ color: "#5ce1e6" }}>⌘K</span> &nbsp;what have I approved?
      </Callout>
      <Callout at={190} out={262} x={120} y={940} color="#5ce1e6">
        real revoke buttons <span style={{ color: "#5ce1e6" }}>·</span> signed in your own wallet
      </Callout>
    </AppScene>
  );
}

function Tx() {
  return (
    <AppScene
      clip="tx"
      from="#2a2206"
      to="#050401"
      rise={false}
      shots={[
        { f: 0, ...at(720, 450, 1.1) },
        { f: 30, ...at(720, 420, 1.35) },
        { f: 70, ...at(720, 420, 1.35) },
        { f: 115, ...at(720, 240, 1.7) },
        { f: 180, ...at(720, 250, 1.75) },
      ]}
    >
      <Callout at={110} out={175} x={1800} y={940} align="right" color={C.amber}>
        every token movement, <span style={{ color: C.amber }}>drawn</span>
      </Callout>
    </AppScene>
  );
}

function Lang() {
  return (
    <AppScene
      clip="lang"
      from="#1d0b3a"
      to="#04010a"
      rise={false}
      shots={[
        { f: 0, ...at(720, 300, 1.2) },
        { f: 30, ...at(720, 300, 1.2) },
        { f: 70, ...at(720, 545, 1.55) },
        { f: 162, ...at(760, 560, 1.65) },
      ]}
    >
      <div style={{ position: "absolute", top: 70, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 26 }}>
        <div style={{ padding: "16px 30px", background: "rgba(4,1,10,.85)", border: "2px solid #b38cff", borderRadius: 8, boxShadow: "0 0 50px rgba(179,140,255,.4)" }}>
          <Logo src="openui-wordmark-white.svg" h={50} />
        </div>
      </div>
      <Callout at={60} out={158} x={960} y={950} align="center" color="#b38cff">
        the model&apos;s whole job: <span style={{ color: "#b38cff" }}>~200 tokens of OpenUI Lang</span>
      </Callout>
    </AppScene>
  );
}

/* ───────────── how it stays honest ───────────── */

function Column({ i, tag, title, body, logos, at }: { i: number; tag: string; title: string; body: string; logos: ReactNode; at: number }) {
  const s = useSpring(at, 16, 130);
  return (
    <div style={{ flex: 1, opacity: s, transform: `translateY(${(1 - s) * 60}px)`, border: `2px solid ${C.paperInk}22`, background: "#f7faf3", borderRadius: 6, padding: 36, display: "flex", flexDirection: "column", gap: 18, boxShadow: "0 30px 60px rgba(4,23,11,.12)" }}>
      <div style={{ fontFamily: MONO, fontSize: 20, letterSpacing: "0.2em", color: C.paperGreen }}>STAGE 0{i} · {tag}</div>
      <div style={{ fontFamily: VT, fontSize: 84, lineHeight: 0.9, color: C.paperInk, textTransform: "uppercase" }}>{title}</div>
      <div style={{ fontFamily: MONO, fontSize: 24, lineHeight: 1.5, color: "#2f4a38", flex: 1 }}>{body}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 22, minHeight: 60 }}>{logos}</div>
    </div>
  );
}

function Honest() {
  const f = useCurrentFrame();
  const head = useRamp(0, 20);
  const guard = useSpring(190, 14, 140);
  return (
    <Bg from="#f7faf3" to="#e4ece0" grid={false} scan={false} vignette={false}>
      <AbsoluteFill style={{ padding: "90px 120px", gap: 40 }}>
        <div style={{ opacity: head }}>
          <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.22em", color: C.paperGreen }}>[ PROTOCOL ] HOW IT STAYS HONEST</div>
          <div style={{ fontFamily: VT, fontSize: 110, lineHeight: 0.9, color: C.paperInk, textTransform: "uppercase", marginTop: 10 }}>The AI never touches a number.</div>
        </div>
        <div style={{ display: "flex", gap: 30, flex: 1 }}>
          <Column
            i={1}
            at={30}
            tag="CODE"
            title="Decode"
            body="Allowances, logs, balances and prices come from chain reads and Monid."
            logos={
              <>
                <Logo src="monid.svg" h={56} style={{ borderRadius: 12 }} />
                <span style={{ fontFamily: MONO, fontSize: 26, color: C.paperInk }}>Monid</span>
                <Logo src="defillama.png" h={50} style={{ borderRadius: 99 }} />
                <span style={{ fontFamily: MONO, fontSize: 26, color: C.paperInk }}>DefiLlama</span>
              </>
            }
          />
          <Column
            i={2}
            at={70}
            tag="MODEL"
            title="Lay out"
            body="It writes a few lines of OpenUI Lang. Every value points at a fact. It can arrange, never invent."
            logos={<Logo src="openui-wordmark.svg" h={50} />}
          />
          <Column i={3} at={110} tag="YOU" title="Act" body="Revoke calldata is built by code and signed in your own wallet. Signet never holds keys." logos={<span style={{ fontFamily: MONO, fontSize: 26, color: C.paperGreen }}>approve(spender, 0) → your wallet</span>} />
        </div>
        <div style={{ opacity: guard, transform: `translateY(${(1 - guard) * 20}px)`, display: "flex", alignItems: "center", gap: 20, fontFamily: MONO, fontSize: 28, color: C.paperInk }}>
          <span style={{ background: C.paperInk, color: C.paper, padding: "6px 14px", letterSpacing: "0.14em", fontSize: 20 }}>NUMBER GUARD</span>
          If the model types a number the code didn&apos;t compute, it&apos;s flagged on screen:
          <span style={{ color: "#c8102e", background: "rgba(200,16,46,.1)", textDecoration: "underline dotted", padding: "0 6px", opacity: f > 205 ? 1 : 0 }}>$9,999</span>
        </div>
      </AbsoluteFill>
    </Bg>
  );
}

/* ───────────── call to action ───────────── */

function Cta() {
  const f = useCurrentFrame();
  const a = useSpring(4, 14, 120);
  const url = useRamp(30, 50);
  const logos = useRamp(70, 95);
  const foot = useRamp(110, 130);
  return (
    <Bg from="#0a3a1c" to={C.bg} glow="rgba(57,255,140,.35)">
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ transform: `scale(${0.9 + a * 0.1})`, opacity: a, display: "flex", alignItems: "center", gap: 30 }}>
          <Seal size={120} />
          <div style={{ fontFamily: VT, fontSize: 130, color: C.ink, textTransform: "uppercase", textShadow: `0 0 40px ${C.green}` }}>
            Check it before you sign<span style={{ color: C.green, opacity: Math.floor(f / 12) % 2 ? 1 : 0.15 }}>▌</span>
          </div>
        </div>
        <div style={{ opacity: url, marginTop: 34, padding: "18px 40px", border: `2px solid ${C.green}`, borderRadius: 6, fontFamily: MONO, fontSize: 46, color: C.green, boxShadow: `0 0 50px ${C.green}55` }}>
          signet-peach-nine.vercel.app
        </div>
        <div style={{ opacity: url, marginTop: 22, display: "flex", alignItems: "center", gap: 14, fontFamily: MONO, fontSize: 30, color: C.ink2 }}>
          <Logo src="github.svg" h={32} /> github.com/successaje/signet <span style={{ color: C.muted }}>· open source, MIT</span>
        </div>
        <div style={{ opacity: logos, marginTop: 70, display: "flex", alignItems: "center", gap: 46 }}>
          <span style={{ fontFamily: MONO, fontSize: 22, letterSpacing: "0.2em", color: C.muted }}>BUILT WITH</span>
          <Logo src="openui-wordmark-white.svg" h={46} />
          <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Logo src="monid.svg" h={50} style={{ borderRadius: 12 }} />
            <span style={{ fontFamily: MONO, fontSize: 32, color: C.ink }}>Monid</span>
          </span>
          <span style={{ width: 2, height: 46, background: "rgba(57,255,140,.25)" }} />
          {CHAINS.map((c) => (
            <div key={c} style={{ width: 54, height: 54, borderRadius: 99, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Logo src={c} h={c === "base.png" ? 54 : 32} style={c === "base.png" ? { borderRadius: 99 } : undefined} />
            </div>
          ))}
        </div>
        <div style={{ opacity: foot, position: "absolute", bottom: 40, fontFamily: MONO, fontSize: 17, color: "rgba(230,255,238,.45)", textAlign: "center", lineHeight: 1.6 }}>
          Sources: Crypto.com (ownership, 2025) · McKinsey (stablecoin payments, 2025) · Scam Sniffer (drainer losses 2024–25)
          <br />
          OpenUI Buildathon 2026 · Not financial advice.
        </div>
      </AbsoluteFill>
    </Bg>
  );
}

/* ───────────── timeline ───────────── */

const ORDER: [keyof typeof SCENES, () => ReactNode][] = [
  ["hook", Hook],
  ["money", Money],
  ["thieves", Thieves],
  ["popup", Popup],
  ["reveal", Reveal],
  ["hero", Hero],
  ["drainer", Drainer],
  ["approvals", Approvals],
  ["tx", Tx],
  ["lang", Lang],
  ["honest", Honest],
  ["cta", Cta],
];

export function SignetVideo() {
  let at = 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {ORDER.map(([k, Scene], i) => {
        const from = at;
        at += SCENES[k];
        return (
          <Sequence key={k} from={from} durationInFrames={SCENES[k]} name={k}>
            <SceneFade dur={SCENES[k]} inLen={i === 0 ? 1 : 10} outLen={i === ORDER.length - 1 ? 20 : 8}>
              <Scene />
            </SceneFade>
            <Sequence from={Math.round(VO[k].lead * 30)} layout="none">
              <Audio src={staticFile("vo.mp3")} trimBefore={Math.round(VO[k].from * 30)} trimAfter={Math.round(VO[k].to * 30) + 4} />
            </Sequence>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
