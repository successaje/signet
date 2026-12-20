import { motion } from "motion/react";
import { useMemo, useState } from "react";
import type { FlowEdge, FlowNode } from "@/lib/facts";

const NODE_W = 168;
const NODE_H = 52;
const COL_GAP = 190;
const ROW_GAP = 40;
const PAD = 24;

const ROLE: Record<FlowNode["role"], { ring: string; fill: string; tag: string }> = {
  focus: { ring: "var(--brass)", fill: "var(--brass-soft)", tag: "Sender" },
  contract: { ring: "var(--line-strong)", fill: "var(--surface-2)", tag: "Contract" },
  wallet: { ring: "var(--line-strong)", fill: "var(--surface)", tag: "Wallet" },
  burn: { ring: "var(--danger)", fill: "var(--danger-soft)", tag: "Burn" },
  mint: { ring: "var(--line-strong)", fill: "var(--surface-2)", tag: "Mint / burn" },
};

/**
 * Where the tokens went: the sender on the left, then every address in order of distance from it.
 * Each edge is one movement decoded from the transaction's logs.
 */
export function FlowDiagram({ nodes, edges }: { nodes: FlowNode[]; edges: FlowEdge[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const layout = useMemo(() => place(nodes, edges), [nodes, edges]);
  const labels = useMemo(() => {
    const out = edges.map((e, i) => {
      const a = layout.pos.get(e.from);
      const b = layout.pos.get(e.to);
      if (!a || !b) return null;
      const twin = edges.slice(0, i).filter((x) => (x.from === e.from && x.to === e.to) || (x.from === e.to && x.to === e.from)).length;
      const c = curve(a, b, twin);
      const w = Math.min(170, ((e.amountText?.length ?? 0) + (e.usdText?.length ?? 0)) * 6.3 + 34);
      return { ...c, lx: c.mx, ly: c.my, w };
    });
    // Nudge pills apart so no two overlap; earlier edges keep their place.
    for (let pass = 0; pass < 4; pass++)
      for (let i = 0; i < out.length; i++)
        for (let j = 0; j < i; j++) {
          const p = out[i];
          const q = out[j];
          if (!p || !q) continue;
          const dx = Math.abs(p.lx - q.lx);
          const dy = p.ly - q.ly;
          if (dx < (p.w + q.w) / 2 + 4 && Math.abs(dy) < 30) p.ly = q.ly + (dy >= 0 ? 30 : -30);
        }
    return out;
  }, [edges, layout]);
  if (!nodes.length) return null;
  const { pos, width } = layout;
  const lowest = Math.max(layout.height, ...labels.map((l) => (l ? l.ly + 26 : 0)));
  const highest = Math.min(0, ...labels.map((l) => (l ? l.ly - 26 : 0)));
  const height = lowest - highest;

  return (
    <div className="relative overflow-x-auto">
      <svg viewBox={`0 ${highest} ${width} ${height}`} className="mx-auto block w-full" style={{ minWidth: Math.min(width, 520), maxHeight: 520 }} role="img" aria-label="Token flow diagram">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--ink-2)" />
          </marker>
        </defs>

        {edges.map((e, i) => {
          const l = labels[i];
          if (!l) return null;
          const { d, lx: mx, ly: my } = l;
          const color = e.kind === "native" ? "var(--brass)" : e.kind === "nft" ? "var(--caution)" : "var(--ink-2)";
          const dim = hover !== null && hover !== i;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ opacity: dim ? 0.25 : 1, transition: "opacity .2s" }}>
              <motion.path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={1.6}
                strokeOpacity={0.55}
                markerEnd="url(#arrow)"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, delay: 0.25 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
              />
              <path d={d} fill="none" stroke={color} strokeWidth={2} strokeDasharray="3 9" strokeLinecap="round" className="animate-dash" />
              <motion.g initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6 + i * 0.12 }} style={{ transformOrigin: `${mx}px ${my}px` }}>
                <foreignObject x={mx - 80} y={my - 17} width={160} height={34}>
                  <div className="flex h-full items-center justify-center">
                    <span className="num inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink shadow-card">
                      {e.amountText}
                      {e.usdText ? <span className="text-muted">{e.usdText}</span> : null}
                    </span>
                  </div>
                </foreignObject>
              </motion.g>
            </g>
          );
        })}

        {nodes.map((n, i) => {
          const p = pos.get(n.id);
          if (!p) return null;
          const r = ROLE[n.role];
          return (
            <motion.g key={n.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08, duration: 0.4 }}>
              <title>{`${n.label}${n.tag ? ` · ${n.tag}` : ""} · ${n.address}`}</title>
              <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={2} fill="var(--surface)" stroke={r.ring} strokeWidth={n.role === "focus" ? 1.5 : 1} />
              <rect x={p.x} y={p.y} width={NODE_W} height={NODE_H} rx={2} fill={r.fill} />
              <text x={p.x + 14} y={p.y + 21} fontSize={13} fontWeight={560} fill="var(--ink)">
                {truncate(n.label, 18)}
              </text>
              <text x={p.x + 14} y={p.y + 38} fontSize={10.5} fill="var(--muted)" fontFamily="var(--font-jetbrains)">
                {n.tag ?? r.tag} · {n.address.slice(0, 6)}…{n.address.slice(-4)}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
}

function place(nodes: FlowNode[], edges: FlowEdge[]) {
  const focus = nodes.find((n) => n.role === "focus") ?? nodes[0];
  const depth = new Map<string, number>([[focus.id, 0]]);
  const queue = [focus.id];
  while (queue.length) {
    const id = queue.shift()!;
    for (const e of edges) {
      const other = e.from === id ? e.to : e.to === id ? e.from : null;
      if (other && !depth.has(other)) {
        depth.set(other, Math.min(depth.get(id)! + 1, 3));
        queue.push(other);
      }
    }
  }
  for (const n of nodes) if (!depth.has(n.id)) depth.set(n.id, 1);
  const cols = new Map<number, string[]>();
  for (const n of nodes) {
    const d = depth.get(n.id)!;
    cols.set(d, [...(cols.get(d) ?? []), n.id]);
  }
  const maxRows = Math.max(...[...cols.values()].map((c) => c.length));
  const height = PAD * 2 + maxRows * NODE_H + (maxRows - 1) * ROW_GAP + 30;
  const ncols = Math.max(...cols.keys()) + 1;
  const width = PAD * 2 + ncols * NODE_W + (ncols - 1) * COL_GAP;
  const pos = new Map<string, { x: number; y: number }>();
  for (const [d, ids] of cols) {
    const colH = ids.length * NODE_H + (ids.length - 1) * ROW_GAP;
    const top = (height - colH) / 2;
    ids.forEach((id, i) => pos.set(id, { x: PAD + d * (NODE_W + COL_GAP), y: top + i * (NODE_H + ROW_GAP) }));
  }
  return { pos, width, height };
}

function curve(a: { x: number; y: number }, b: { x: number; y: number }, twin: number) {
  const ay = a.y + NODE_H / 2;
  const by = b.y + NODE_H / 2;
  const bend = twin * 34 * (twin % 2 ? 1 : -1);
  if (b.x > a.x) {
    const x1 = a.x + NODE_W;
    const x2 = b.x - 4;
    const cx = (x1 + x2) / 2;
    return { d: `M${x1},${ay + bend / 3} C${cx},${ay + bend} ${cx},${by + bend} ${x2},${by + bend / 3}`, mx: cx, my: (ay + by) / 2 + bend };
  }
  if (b.x < a.x) {
    const x1 = a.x;
    const x2 = b.x + NODE_W + 4;
    const cx = (x1 + x2) / 2;
    const lift = 46 + Math.abs(bend);
    return { d: `M${x1},${ay + 12} C${cx},${ay + lift} ${cx},${by + lift} ${x2},${by + 12}`, mx: cx, my: (ay + by) / 2 + lift * 0.75 };
  }
  // Same column: loop out to the right.
  const x = a.x + NODE_W;
  const out = 70 + Math.abs(bend);
  return { d: `M${x},${ay} C${x + out},${ay} ${x + out},${by} ${x + 4},${by}`, mx: x + out * 0.75, my: (ay + by) / 2 };
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
