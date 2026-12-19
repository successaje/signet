import { ImageResponse } from "next/og";

export const alt = "Signet: know what you're signing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The share card: the promise, and the three screens Signet answers with. */
export default function OpengraphImage() {
  const cards = [
    { color: "#ff3b5c", label: "What have I approved?", line: "1 approval could drain $4,210" },
    { color: "#39ff8c", label: "What happened in this tx?", line: "Swapped 2,500 USDC for 1.62 ETH" },
    { color: "#ff3b5c", label: "What am I about to sign?", line: "Don't sign: a stranger takes $7,046" },
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "radial-gradient(circle at 80% 0%, #0c2a16 0%, #020503 60%)", padding: "64px 72px", color: "#e6ffee", fontFamily: "sans-serif", border: "2px solid #164d2a" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 56, height: 56, borderRadius: 6, border: "3px solid #39ff8c", background: "#07170d", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 700, color: "#39ff8c" }}>S</div>
          <div style={{ fontSize: 36, letterSpacing: 8, fontWeight: 700 }}>SIGNET_</div>
          <div style={{ marginLeft: "auto", fontSize: 20, color: "#6fae86", letterSpacing: 3 }}>&gt; 5 CHAINS ONLINE · MONID UPLINK OK</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 68, lineHeight: 1, letterSpacing: 1, display: "flex", alignItems: "center" }}>
            KNOW WHAT YOU&apos;RE&nbsp;<span style={{ color: "#39ff8c" }}>SIGNING</span><span style={{ width: 30, height: 60, marginLeft: 10, background: "#39ff8c", opacity: 0.85 }} />
          </div>
          <div style={{ marginTop: 22, fontSize: 30, color: "#b2f5c8" }}>Paste a wallet, a transaction or a signature. Get a working screen.</div>
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {cards.map((c) => (
            <div key={c.label} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10, padding: "22px 24px", borderRadius: 3, background: "#040d07", border: "1px solid #164d2a" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 20, color: "#6fae86" }}>
                <div style={{ width: 12, height: 12, borderRadius: 1, background: c.color }} />
                {c.label}
              </div>
              <div style={{ fontSize: 24, color: c.color }}>{c.line}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
