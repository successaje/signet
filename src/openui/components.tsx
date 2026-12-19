import { defineComponent, useIsStreaming, useTriggerAction } from "@openuidev/react-lang";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { z } from "zod/v4";
import type { ApprovalRow, Change, Flag, Party, Permission, Stat, Summary } from "@/lib/facts";
import type { Receipt } from "@/lib/monid";
import { Seal } from "@/components/seal";
import { useSignet } from "./context";
import { FlowDiagram } from "./flow";
import { Address, Chip, Empty, Enter, Guarded, LEVEL, PartyBadge, RiskChip, SectionTitle, TONE, TokenAvatar } from "./primitives";

const data = (what: string) => z.any().describe(what);

/* ───────────────────────────── layout ───────────────────────────── */

export const Stack = defineComponent({
  name: "Stack",
  description: "Vertical layout. The root of every answer.",
  props: z.object({ children: z.array(z.any()) }),
  component: ({ props, renderNode }) => <div className="flex flex-col gap-4">{renderNode(props.children)}</div>,
});

export const Columns = defineComponent({
  name: "Columns",
  description: "Two components side by side on wide screens (stacks on phones). Use for pairs like PartyCard + PartyCard.",
  props: z.object({ children: z.array(z.any()) }),
  component: ({ props, renderNode }) => <div className="grid gap-4 md:grid-cols-2">{renderNode(props.children)}</div>,
});

/* ───────────────────────────── verdict ───────────────────────────── */

export const Verdict = defineComponent({
  name: "Verdict",
  description:
    "The answer in one card: a seal coloured by risk level plus a headline. Pass c.summary. `title` optionally rephrases the headline to answer the user's exact question (no numbers in it).",
  props: z.object({ summary: data("c.summary"), title: z.string().optional(), note: z.string().optional() }),
  component: ({ props }) => {
    const s = props.summary as Summary | undefined;
    if (!s?.level) return <div className="skeleton h-32" />;
    const lv = LEVEL[s.level];
    return (
      <Enter>
        <div className="card relative overflow-hidden" style={{ borderColor: `color-mix(in srgb, ${lv.color} 35%, var(--line))`, ["--tick" as string]: lv.color }}>
          <div className="flex items-center justify-between gap-3 border-b border-dashed px-6 py-2.5 text-[10.5px] uppercase tracking-[0.18em]" style={{ borderColor: `color-mix(in srgb, ${lv.color} 35%, transparent)`, color: lv.color, background: lv.soft }}>
            <span>{lv.banner}</span>
            <span className="opacity-70">verdict · computed by code</span>
          </div>
          <div className="pointer-events-none absolute -right-24 top-0 size-72 opacity-60 blur-3xl" style={{ background: lv.soft }} />
          <div className="relative flex items-start gap-4 p-6 sm:gap-6 sm:p-7">
            <div className="relative shrink-0">
              {s.level === "danger" ? <span className="absolute inset-1 animate-pulse-ring rounded-sm" style={{ background: lv.color }} /> : null}
              <motion.div initial={{ scale: 1.6, rotate: -18, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }}>
                <Seal size={64} color={lv.color} glyph={lv.glyph} />
              </motion.div>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[38px] leading-[0.95] text-ink sm:text-[50px]" style={{ textShadow: `0 0 22px color-mix(in srgb, ${lv.color} 45%, transparent)` }}>
                {s.headline}
              </h2>
              {props.title ? (
                <p className="mt-3 text-[14px] font-medium" style={{ color: lv.color }}>
                  &gt; <Guarded text={props.title} />
                </p>
              ) : null}
              <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">{props.note ? <Guarded text={props.note} /> : s.detail}</p>
            </div>
          </div>
        </div>
      </Enter>
    );
  },
});

export const KeyStats = defineComponent({
  name: "KeyStats",
  description: "A row of headline numbers computed by code. Pass c.summary.stats.",
  props: z.object({ stats: data("c.summary.stats") }),
  component: ({ props }) => {
    const stats = (props.stats as Stat[] | undefined) ?? [];
    if (!stats.length) return null;
    return (
      <Enter>
        <div className={`grid grid-cols-2 gap-3 ${stats.length >= 5 ? "md:grid-cols-5" : stats.length === 3 ? "md:grid-cols-3" : "md:grid-cols-4"}`}>
          {stats.slice(0, 5).map((s, i) => (
            <motion.div key={s.label} className="card px-4 py-3.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
              <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted">{s.label}</div>
              <div className="num mt-1.5 font-display text-[40px] leading-none" style={{ color: TONE[s.tone ?? "neutral"], textShadow: `0 0 16px color-mix(in srgb, ${TONE[s.tone ?? "neutral"]} 35%, transparent)` }}>
                {s.value}
              </div>
              {s.hint ? <div className="num mt-0.5 text-[11.5px] text-faint">{s.hint}</div> : null}
            </motion.div>
          ))}
        </div>
      </Enter>
    );
  },
});

/* ───────────────────────────── approvals ───────────────────────────── */

export const ApprovalTable = defineComponent({
  name: "ApprovalTable",
  description:
    "Live token approvals with risk, value exposed, and a real Revoke button per row (the user signs in their own wallet). Pass c.rows. `show` picks the starting filter: all, risky (critical+high) or critical.",
  props: z.object({ rows: data("c.rows"), show: z.enum(["all", "risky", "critical"]).optional(), title: z.string().optional() }),
  component: ({ props }) => <ApprovalTableView {...props} />,
});

function ApprovalTableView(props: { rows?: unknown; show?: "all" | "risky" | "critical"; title?: string }) {
    const rows = (props.rows as ApprovalRow[] | undefined) ?? [];
    const counts = { all: rows.length, risky: rows.filter((r) => r.risk === "critical" || r.risk === "high").length, critical: rows.filter((r) => r.risk === "critical").length };
    const [picked, setShow] = useState<"all" | "risky" | "critical" | null>(null);
    // The model's starting filter, unless it would hide every row.
    const wanted = props.show ?? "all";
    const show = picked ?? (counts[wanted] === 0 ? "all" : wanted);
    const [open, setOpen] = useState<string | null>(null);
    const visible = rows.filter((r) => show === "all" || r.risk === "critical" || (show === "risky" && r.risk === "high"));
    return (
      <Enter>
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <div className="text-[15px] font-semibold text-ink">{props.title ? <Guarded text={props.title} /> : "Who can move your tokens"}</div>
              <div className="text-[12.5px] text-muted">Read live from the chain. Revoking costs one transaction.</div>
            </div>
            <div className="flex rounded-sm border border-line bg-surface-2 p-0.5 text-[12.5px]">
              {(["all", "risky", "critical"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setShow(k)}
                  className={`focus-ring relative rounded-sm px-3 py-1 capitalize transition ${show === k ? "font-medium text-ink" : "text-muted hover:text-ink"}`}
                >
                  {show === k ? <motion.span layoutId={`tab-${rows.length}`} className="absolute inset-0 rounded-sm bg-surface shadow-card ring-1 ring-line-strong" /> : null}
                  <span className="relative">
                    {k} <span className="num text-faint">{counts[k]}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          {visible.length === 0 ? (
            <div className="p-5">
              <Empty>{rows.length ? "Nothing in this filter. Good news." : "No live approvals. Nothing can move these tokens without a new signature."}</Empty>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              <AnimatePresence initial={false}>
                {visible.map((r, i) => (
                  <motion.li key={r.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ delay: i * 0.04 }}>
                    <ApprovalLine row={r} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </Enter>
    );
}

function ApprovalLine({ row, open, onToggle }: { row: ApprovalRow; open: boolean; onToggle: () => void }) {
  const { revoke, revoking } = useSignet();
  const key = `${row.revoke.to}:${row.revoke.data}`;
  const state = revoking[key];
  return (
    <div className={`transition ${row.risk === "critical" ? "bg-[color-mix(in_srgb,var(--danger)_4%,transparent)]" : ""}`}>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 sm:grid-cols-[auto_minmax(0,1.5fr)_minmax(0,1fr)_7.5rem_7.5rem]">
        <TokenAvatar address={row.token.address} symbol={row.token.symbol} />
        <button type="button" onClick={onToggle} className="focus-ring min-w-0 text-left">
          <div className="flex items-center gap-2">
            <span className="truncate text-[14.5px] font-semibold text-ink">{row.token.symbol}</span>
            <span className="text-faint">→</span>
            <span className="truncate text-[14px] text-ink-2">{row.spender.label}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <PartyBadge party={row.spender} spender />
            {row.kind === "permit2" ? <Chip color="var(--muted)" soft="var(--surface-2)">Permit2</Chip> : null}
            {row.kind === "nft" ? <Chip color="var(--caution)" soft="var(--caution-soft)">NFT collection</Chip> : null}
            <span className="text-[11.5px] text-faint">{open ? "Hide details" : "Why?"}</span>
          </div>
        </button>
        <div className="hidden sm:block">
          <div className="num text-[14px] font-medium text-ink">{row.allowanceText}</div>
          <div className="num text-[12px] text-muted">Balance {row.balanceText}</div>
        </div>
        <div className="hidden text-right sm:block">
          <div className="num text-[14px] font-semibold" style={{ color: row.valueAtRiskUsd > 0 && (row.risk === "critical" || row.risk === "high") ? "var(--danger)" : "var(--ink)" }}>
            {row.valueAtRiskText}
          </div>
          <div className="mt-1 flex justify-end">
            <RiskChip risk={row.risk} />
          </div>
        </div>
        <div className="col-span-3 flex items-center justify-between gap-3 sm:col-span-1 sm:justify-end">
          <div className="sm:hidden">
            <RiskChip risk={row.risk} /> <span className="num ml-1 text-[13px] text-ink">{row.valueAtRiskText}</span>
          </div>
          <button
            type="button"
            disabled={state === "pending" || state === "done"}
            onClick={() => revoke(row.revoke)}
            className={`focus-ring rounded-sm px-4 py-2 text-[13px] font-semibold transition disabled:cursor-default ${
              state === "done"
                ? "bg-safe-soft text-safe"
                : row.risk === "critical" || row.risk === "high"
                  ? "bg-danger text-white shadow-[0_6px_20px_-8px_var(--danger)] hover:brightness-110"
                  : "border border-line-strong text-ink hover:bg-surface-2"
            }`}
          >
            {state === "pending" ? "Confirm in wallet…" : state === "done" ? "Revoked ✓" : state === "error" ? "Try again" : "Revoke"}
          </button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mx-5 mb-4 grid gap-3 rounded-xl bg-surface-2 p-4 text-[13px] sm:grid-cols-[1.3fr_1fr]">
              <ul className="space-y-1.5 text-ink-2">
                {row.reasons.map((r) => (
                  <li key={r} className="flex gap-2">
                    <span style={{ color: "var(--brass)" }}>•</span>
                    {r}
                  </li>
                ))}
              </ul>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-muted">
                <dt>Spender</dt>
                <dd><Address value={row.spender.address} /></dd>
                <dt>Token</dt>
                <dd><Address value={row.token.address} /></dd>
                {row.expiresText ? (<><dt>Expires</dt><dd className="text-ink-2">{row.expiresText}</dd></>) : null}
                {row.lastSeenText ? (<><dt>Granted</dt><dd className="text-ink-2">{row.lastSeenText}</dd></>) : null}
                <dt>Revoke tx</dt>
                <dd className="truncate font-mono text-[11.5px]">{row.revoke.data.slice(0, 10)} → {row.revoke.to.slice(0, 8)}…</dd>
              </dl>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ───────────────────────────── transactions ───────────────────────────── */

export const TokenFlow = defineComponent({
  name: "TokenFlow",
  description: "A diagram of where every token and coin went in a transaction, decoded from its logs. Pass c.flow.",
  props: z.object({ flow: data("c.flow"), title: z.string().optional() }),
  component: ({ props }) => {
    const flow = props.flow as { nodes: never[]; edges: never[] } | undefined;
    if (!flow?.nodes) return <div className="skeleton h-64" />;
    return (
      <Enter>
        <div className="card p-5">
          <SectionTitle aside={<span className="text-[12px] text-faint">{flow.edges.length} movements</span>}>{props.title ? <Guarded text={props.title} /> : "Where the tokens went"}</SectionTitle>
          {flow.edges.length ? <FlowDiagram nodes={flow.nodes} edges={flow.edges} /> : <Empty>No tokens moved in this transaction.</Empty>}
        </div>
      </Enter>
    );
  },
});

export const TxFacts = defineComponent({
  name: "TxFacts",
  description: "The transaction's receipt: status, method, time, fee, sender, recipient and explorer link. Pass c (the whole case).",
  props: z.object({ tx: data("c") }),
  component: ({ props }) => {
    const t = props.tx as { hash: string; status: string; method: string; timeText: string; feeText: string; from: Party; to: Party | null; explorerUrl: string; chainName: string } | undefined;
    if (!t?.hash) return <div className="skeleton h-28" />;
    const rows: [string, React.ReactNode][] = [
      ["Status", <span key="s" style={{ color: t.status === "success" ? "var(--safe)" : "var(--danger)" }}>{t.status === "success" ? "Succeeded" : "Reverted"}</span>],
      ["Method", <span key="m" className="font-mono text-[12.5px]">{t.method}</span>],
      ["When", t.timeText],
      ["Network fee", t.feeText],
      ["From", <span key="f" className="inline-flex items-center gap-2">{t.from.label} <PartyBadge party={t.from} /></span>],
      ["To", t.to ? <span key="t" className="inline-flex items-center gap-2">{t.to.label} <PartyBadge party={t.to} /></span> : "Contract creation"],
    ];
    return (
      <Enter>
        <div className="card p-5">
          <SectionTitle aside={<a href={t.explorerUrl} target="_blank" rel="noreferrer" className="text-[12.5px] text-brass hover:underline">View on explorer ↗</a>}>
            Receipt · {t.chainName}
          </SectionTitle>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[13.5px]">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="num text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 truncate font-mono text-[11.5px] text-faint">{t.hash}</div>
        </div>
      </Enter>
    );
  },
});

/* ───────────────────────────── balances ───────────────────────────── */

export const BalanceChanges = defineComponent({
  name: "BalanceChanges",
  description:
    "Balance before and after, per asset, with a bar for how much of the balance moves. Pass c.changes. For signatures this is the worst case if the permission is used.",
  props: z.object({ changes: data("c.changes"), title: z.string().optional() }),
  component: ({ props }) => {
    const changes = (props.changes as Change[] | undefined) ?? [];
    return (
      <Enter>
        <div className="card p-5">
          <SectionTitle>{props.title ? <Guarded text={props.title} /> : "Your balances"}</SectionTitle>
          {changes.length === 0 ? (
            <Empty>No balance changes.</Empty>
          ) : (
            <ul className="space-y-4">
              {changes.map((c, i) => (
                <li key={`${c.symbol}-${i}`} className="grid grid-cols-[auto_1fr_auto] items-center gap-4">
                  <TokenAvatar address={`0x${(c.symbol.charCodeAt(0) * 99991).toString(16).padStart(6, "0")}`} symbol={c.symbol} size={36} />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-[14.5px] font-semibold text-ink">{c.symbol}</span>
                      {c.name && c.name !== c.symbol ? <span className="truncate text-[12px] text-faint">{c.name}</span> : null}
                    </div>
                    {c.owner ? <div className="mt-0.5 truncate text-[11.5px] text-faint">held by {c.owner}</div> : null}
                    {c.beforeText ? (
                      <div className="mt-1.5">
                        <div className="num flex items-center gap-2 text-[12.5px] text-muted">
                          <span>{c.beforeText}</span>
                          <span className="text-faint">→</span>
                          <span style={{ color: c.direction === "out" && (c.share ?? 0) > 0.5 ? "var(--danger)" : "var(--ink-2)" }}>{c.afterText}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-sm bg-surface-3">
                          <motion.div
                            className="h-full rounded-sm"
                            style={{ background: c.direction === "out" ? "var(--danger)" : "var(--safe)" }}
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(2, Math.round((c.share ?? 0) * 100))}%` }}
                            transition={{ duration: 0.9, delay: 0.2 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <div className="num text-[14.5px] font-semibold" style={{ color: c.direction === "in" ? "var(--safe)" : c.direction === "out" ? "var(--danger)" : "var(--muted)" }}>
                      {c.amountText}
                    </div>
                    {c.usdText ? <div className="num text-[12px] text-muted">{c.usdText}</div> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Enter>
    );
  },
});

/* ───────────────────────────── signatures ───────────────────────────── */

export const PermissionSlip = defineComponent({
  name: "PermissionSlip",
  description:
    "What a signature request really grants, laid out as a permission slip: who can take what, how much, until when, worst case. Pass c.permissions and c.summary.",
  props: z.object({ permissions: data("c.permissions"), summary: data("c.summary") }),
  component: ({ props }) => {
    const perms = (props.permissions as Permission[] | undefined) ?? [];
    const summary = props.summary as Summary | undefined;
    if (!perms.length) return null;
    const danger = summary?.level === "danger";
    return (
      <Enter>
        <div className="card relative overflow-hidden p-0">
          <div className="border-b border-dashed border-line-strong px-6 py-4">
            <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">If you sign, you grant</div>
          </div>
          <div className="divide-y divide-dashed divide-line-strong">
            {perms.map((p, i) => (
              <div key={i} className="grid gap-5 px-6 py-5 sm:grid-cols-[1.2fr_1fr]">
                <div className="flex items-start gap-3">
                  <TokenAvatar address={p.token.address} symbol={p.token.symbol} size={40} />
                  <div>
                    <div className="font-display text-[26px] leading-tight text-ink">{p.amountText}</div>
                    <div className="mt-1 text-[13px] text-muted">{p.kindLabel}</div>
                  </div>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13.5px]">
                  <dt className="text-muted">To</dt>
                  <dd className="flex flex-wrap items-center gap-2 text-ink">
                    {p.spender.label} <PartyBadge party={p.spender} spender />
                  </dd>
                  <dt className="text-muted">Until</dt>
                  <dd className="text-ink" style={{ color: p.expiresText === "never" ? "var(--caution)" : undefined }}>{p.expiresText}</dd>
                  <dt className="text-muted">Worst case</dt>
                  <dd className="num font-semibold" style={{ color: danger ? "var(--danger)" : "var(--ink)" }}>{p.worstCaseUsdText}</dd>
                </dl>
              </div>
            ))}
          </div>
          {danger ? (
            <motion.div
              className="pointer-events-none absolute right-6 top-3 select-none rounded-md border-[3px] px-3 py-1 font-display text-[22px] uppercase tracking-[0.08em]"
              style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
              initial={{ scale: 2.4, opacity: 0, rotate: -24 }}
              animate={{ scale: 1, opacity: 0.85, rotate: -9 }}
              transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.4 }}
            >
              Do not sign
            </motion.div>
          ) : null}
        </div>
      </Enter>
    );
  },
});

export const RequestFields = defineComponent({
  name: "RequestFields",
  description: "Every field in the request, decoded, so nothing is hidden. Pass c.fields. Collapsed by default.",
  props: z.object({ fields: data("c.fields"), title: z.string().optional() }),
  component: ({ props }) => <RequestFieldsView {...props} />,
});

function RequestFieldsView(props: { fields?: unknown; title?: string }) {
    const fields = (props.fields as { name: string; value: string }[] | undefined) ?? [];
    const [open, setOpen] = useState(false);
    if (!fields.length) return null;
    return (
      <Enter>
        <div className="card">
          <button type="button" onClick={() => setOpen(!open)} className="focus-ring flex w-full items-center justify-between px-5 py-4 text-left">
            <span className="text-[14px] font-semibold text-ink">{props.title ?? "Everything in the request"}</span>
            <span className="text-[12.5px] text-muted">{open ? "Hide" : `Show ${fields.length} fields`}</span>
          </button>
          <AnimatePresence initial={false}>
            {open ? (
              <motion.dl initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="grid grid-cols-[minmax(120px,auto)_1fr] gap-x-5 gap-y-2 overflow-hidden border-t border-line px-5 py-4 text-[13px]">
                {fields.map((f, i) => (
                  <div key={i} className="contents">
                    <dt className="text-muted">{f.name}</dt>
                    <dd className="break-all font-mono text-[12px] text-ink-2">{f.value}</dd>
                  </div>
                ))}
              </motion.dl>
            ) : null}
          </AnimatePresence>
        </div>
      </Enter>
    );
}

/* ───────────────────────────── shared ───────────────────────────── */

export const Flags = defineComponent({
  name: "Flags",
  description: "Warnings code found, most severe first. Pass c.flags.",
  props: z.object({ flags: data("c.flags"), title: z.string().optional() }),
  component: ({ props }) => {
    const flags = (props.flags as Flag[] | undefined) ?? [];
    if (!flags.length) return null;
    const color = { critical: "var(--danger)", warn: "var(--caution)", info: "var(--brass)" } as const;
    const soft = { critical: "var(--danger-soft)", warn: "var(--caution-soft)", info: "var(--brass-soft)" } as const;
    const order = { critical: 0, warn: 1, info: 2 } as const;
    return (
      <Enter>
        <div className="space-y-2.5">
          {[...flags].sort((a, b) => order[a.severity] - order[b.severity]).map((f, i) => (
            <motion.div key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }} className="flex gap-3.5 rounded-2xl p-4" style={{ background: soft[f.severity], boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color[f.severity]} 20%, transparent)` }}>
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-sm text-[12px] font-bold text-white" style={{ background: color[f.severity] }}>
                {f.severity === "info" ? "i" : "!"}
              </span>
              <div>
                <div className="text-[14px] font-semibold text-ink">{f.title}</div>
                <div className="mt-0.5 text-[13.5px] leading-relaxed text-ink-2">{f.detail}</div>
              </div>
            </motion.div>
          ))}
        </div>
      </Enter>
    );
  },
});

export const PartyCard = defineComponent({
  name: "PartyCard",
  description: "Who an address is: label, contract or plain wallet, recognised or not. Pass a Party such as c.owner, c.from, c.to, c.signer or c.permissions[0].spender.",
  props: z.object({ party: data("a Party"), role: z.string() }),
  component: ({ props }) => {
    const p = props.party as Party | undefined;
    if (!p?.address) return null;
    return (
      <Enter>
        <div className="card flex items-center gap-4 p-5">
          <TokenAvatar address={p.address} symbol={p.label} size={42} />
          <div className="min-w-0">
            <div className="text-[12px] uppercase tracking-[0.14em] text-muted">{props.role}</div>
            <div className="truncate text-[15.5px] font-semibold text-ink">{p.label}</div>
            <div className="mt-1 flex items-center gap-2">
              <Address value={p.address} />
              <PartyBadge party={p} />
            </div>
          </div>
        </div>
      </Enter>
    );
  },
});

export const Callout = defineComponent({
  name: "Callout",
  description:
    "Your own short explanation, in plain words. tone: good, warn, bad or neutral. Never put numbers, amounts, addresses or dates here: they come from bound components.",
  props: z.object({ tone: z.enum(["good", "warn", "bad", "neutral"]), title: z.string(), body: z.string().optional() }),
  component: ({ props }) => {
    const c = TONE[props.tone];
    return (
      <Enter>
        <div className="card flex gap-4 p-5" style={{ borderLeft: `3px solid ${c}` }}>
          <div>
            <div className="text-[15px] font-semibold text-ink">
              <Guarded text={props.title} />
            </div>
            {props.body ? (
              <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
                <Guarded text={props.body} />
              </p>
            ) : null}
          </div>
        </div>
      </Enter>
    );
  },
});

export const NextSteps = defineComponent({
  name: "NextSteps",
  description: "What the user should do now, as 2 to 4 short imperative steps in plain words (no numbers).",
  props: z.object({ title: z.string(), steps: z.array(z.string()) }),
  component: ({ props }) => (
    <Enter>
      <div className="card p-5">
        <SectionTitle>
          <Guarded text={props.title} />
        </SectionTitle>
        <ol className="space-y-3">
          {(props.steps ?? []).map((s, i) => (
            <motion.li key={i} className="flex gap-3.5" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
              <span className="grid size-6 shrink-0 place-items-center rounded-sm border border-line-strong font-display text-[14px] italic text-brass">{i + 1}</span>
              <span className="pt-0.5 text-[14px] leading-relaxed text-ink-2">
                <Guarded text={s} />
              </span>
            </motion.li>
          ))}
        </ol>
      </div>
    </Enter>
  ),
});

export const FollowUps = defineComponent({
  name: "FollowUps",
  description: "2 or 3 short follow-up questions the user is likely to ask next. Clicking one asks it.",
  props: z.object({ questions: z.array(z.string()) }),
  component: ({ props }) => <FollowUpsView questions={props.questions} />,
});

function FollowUpsView(props: { questions?: string[] }) {
    const trigger = useTriggerAction();
    const streaming = useIsStreaming();
    return (
      <Enter>
        <div className="flex flex-wrap gap-2 pt-1">
          {(props.questions ?? []).slice(0, 3).map((q) => (
            <button
              key={q}
              type="button"
              disabled={streaming}
              onClick={() => trigger(q)}
              className="focus-ring group inline-flex items-center gap-2 rounded-sm border border-line bg-surface px-4 py-2 text-[13.5px] text-ink-2 shadow-card transition hover:border-line-strong hover:text-ink disabled:opacity-50"
            >
              {q}
              <span className="text-faint transition group-hover:translate-x-0.5 group-hover:text-brass">→</span>
            </button>
          ))}
        </div>
      </Enter>
    );
}

export const Receipts = defineComponent({
  name: "Receipts",
  description: "Where every fact came from: each Monid tool run and RPC read, with cost and time. Pass c.receipts. Use when the user asks how Signet knows.",
  props: z.object({ receipts: data("c.receipts") }),
  component: ({ props }) => <ReceiptList receipts={(props.receipts as Receipt[] | undefined) ?? []} />,
});

export function ReceiptList({ receipts }: { receipts: Receipt[] }) {
  const total = useMemo(() => receipts.reduce((s, r) => s + r.costUsd, 0), [receipts]);
  if (!receipts.length) return null;
  return (
    <div className="card p-5">
      <SectionTitle aside={<span className="num text-[12px] text-faint">Monid spend ${total.toFixed(4)}</span>}>Receipts</SectionTitle>
      <ul className="space-y-2 text-[13px]">
        {receipts.map((r, i) => (
          <li key={i} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-1.5 shrink-0 rounded-sm" style={{ background: r.ok ? "var(--safe)" : "var(--faint)" }} />
              <span className="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-[11px] uppercase tracking-wide text-muted">{r.source}</span>
              <span className="truncate font-mono text-[12px] text-ink-2">
                {r.provider === "rpc" ? "" : `${r.provider} `}
                {r.endpoint}
              </span>
            </span>
            <span className="num shrink-0 text-[12px] text-faint">
              {r.ok ? `${r.ms} ms` : (r.note ?? "skipped")}
              {r.costUsd ? ` · $${r.costUsd}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
