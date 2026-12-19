import { ImageResponse } from "next/og";

export const alt = "Signet: know what you're signing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The share card: the promise, and the three screens Signet answers with. */
export default function OpengraphImage() {
  const cards = [
    { color: "#e0644f", label: "What have I approved?", line: "1 approval could drain $4,210" },
    { color: "#5fae8a", label: "What happened in this tx?", line: "Swapped 2,500 USDC for 1.62 ETH" },
    { color: "#e0644f", label: "What am I about to sign?", line: "Don't sign: a stranger takes $7,046" },
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "radial-gradient(circle at 80% 0%, #2a2216 0%, #14110d 55%)", padding: "64px 72px", color: "#f3ece0", fontFamily: "Georgia, serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 56, height: 56, borderRadius: 999, background: "radial-gradient(circle at 38% 32%, #f0d49a, #c9a45c 55%, #8a6a2e)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontStyle: "italic", color: "#fff" }}>S</div>
          <div style={{ fontSize: 40 }}>Signet</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, lineHeight: 1, letterSpacing: -2, display: "flex" }}>
            Know what you&apos;re&nbsp;<span style={{ color: "#d9b36a", fontStyle: "italic" }}>signing.</span>
          </div>
          <div style={{ marginTop: 22, fontSize: 30, color: "#b9ad99", fontFamily: "sans-serif" }}>Paste a wallet, a transaction or a signature. Get a working screen.</div>
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {cards.map((c) => (
            <div key={c.label} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10, padding: "22px 24px", borderRadius: 20, background: "#1d1914", border: "1px solid #3a3226", fontFamily: "sans-serif" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 20, color: "#b9ad99" }}>
                <div style={{ width: 12, height: 12, borderRadius: 999, background: c.color }} />
                {c.label}
              </div>
              <div style={{ fontSize: 24, color: "#f3ece0" }}>{c.line}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
