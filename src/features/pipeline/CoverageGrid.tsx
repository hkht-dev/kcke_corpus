/**
 * The maintainers' map of one collection (inside the closed "Technical details" section): one cell per chapter / month /
 * songbook (the fine "cell" group set) or one meter row per year / book / folder (the coarse sets). Coverage is a state
 * (complete · partial · none · not extracted yet) and is drawn with shape as well as the status colours; the magnitudes
 * (concepts, claims, size…) use one sequential hue. Every cell is a button: click (or Enter) opens the list of its texts.
 * The Table view carries the same numbers as rows. The readers' picture of the gaps is in Gaps.tsx.
 */
import { useMemo, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { s4Bytes, s4Groups, s4Pct, type S4Collection, type S4Group, type S4GroupSet } from "@/lib/stage4";
import { COLL_SHORT, CoverageMeter, DataTable, Figure, Legend, SELECT, TipRows, hatchStyle, useTip, type ChartView } from "./parts";

export type Metric = "coverage" | "concepts" | "claims" | "rels" | "bytes" | "files";
export const METRICS: { value: Metric; label: string }[] = [
  { value: "coverage", label: "Coverage (stage 4 exists)" },
  { value: "concepts", label: "Concept nodes" },
  { value: "claims", label: "Claim nodes" },
  { value: "rels", label: "Relationship records" },
  { value: "bytes", label: "Stage 4 size" },
  { value: "files", label: "Stage 3 files" },
];
export const isMetric = (m: string | null): m is Metric => !!m && METRICS.some((x) => x.value === m);
const SEQ = "var(--chart-1)";   // the one sequential hue

const value = (g: S4Group, m: Metric) => (m === "bytes" ? g.bytes : m === "files" ? g.files : m === "coverage" ? g.complete : g.counts[m]);
const fmt = (n: number, m: Metric) => (m === "bytes" ? s4Bytes(n) : nf(n));
type State = "complete" | "partial" | "none" | "pending";
const stateOf = (g: S4Group, pending: boolean): State => (pending ? "pending" : g.none + g.partial === 0 ? "complete" : g.complete + g.partial > 0 ? "partial" : "none");
const STATE_WORDS: Record<State, string> = { complete: "all have stage 4", partial: "some have stage 4", none: "none has stage 4", pending: "not extracted yet" };

function cellStyle(g: S4Group, m: Metric, max: number, pending: boolean): { className: string; style?: CSSProperties } {
  if (m === "coverage") {
    const st = stateOf(g, pending);
    if (st === "complete") return { className: "bg-success" };
    if (st === "partial") return { className: "", style: hatchStyle };
    if (st === "none") return { className: "border border-danger bg-transparent" };
    return { className: "border border-dashed border-line-strong bg-transparent" };
  }
  const v = value(g, m);
  if (!v || !max) return { className: "border border-line bg-transparent" };
  const pct = Math.round(14 + 86 * Math.sqrt(v / max));
  return { className: "", style: { background: `color-mix(in oklab, ${SEQ} ${pct}%, var(--raised))` } };
}

function tipFor(g: S4Group, coll: S4Collection, sectionLabel: string | undefined, pending: boolean) {
  const title = sectionLabel && sectionLabel !== g.label ? `${sectionLabel} · ${g.label}` : g.label;
  return (
    <TipRows title={title} foot="Select to list these texts"
      rows={[
        ["Stage 3 files", nf(g.files)],
        ["With stage 4", pending ? "not extracted yet" : `${nf(g.complete)} (${s4Pct(g.complete, g.files)})`],
        ...(g.partial ? [["Partly", nf(g.partial)] as [string, ReactNode]] : []),
        ...(g.none && !pending ? [["Missing", nf(g.none)] as [string, ReactNode]] : []),
        [`${coll.partPlural[0].toUpperCase()}${coll.partPlural.slice(1)} found`, `${nf(g.found)} of ${nf(g.expected)}`],
        ...(g.found ? ([["Concepts", nf(g.counts.concepts)], ["Claims", nf(g.counts.claims)], ["Relationships", nf(g.counts.rels)], ["Stage 4 size", s4Bytes(g.bytes)]] as [string, ReactNode][]) : []),
      ]} />
  );
}
const cellLabel = (g: S4Group, coll: S4Collection, sectionLabel: string | undefined, pending: boolean) =>
  `${sectionLabel && sectionLabel !== g.label ? `${sectionLabel}, ` : ""}${g.label}: ${pending ? `${nf(g.files)} files, not extracted yet` : `${nf(g.complete)} of ${nf(g.files)} ${coll.label.toLowerCase()} files have stage 4`}${g.found ? `, ${nf(g.counts.concepts)} concepts` : ""}`;

const MONTH_INITIALS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

interface Row { key: string; label: string; cells: (S4Group | null)[] }
/** Lay the groups out in rows: by section; month sets become a calendar (Jan…Dec, then "?" for an unknown month). */
function layout(set: S4GroupSet, groups: S4Group[]): { rows: Row[]; calendar: boolean; unknownMonth: boolean } {
  const calendar = set.by === "month";
  const bySection = new Map<string, S4Group[]>();
  for (const g of groups) { const a = bySection.get(g.section); if (a) a.push(g); else bySection.set(g.section, [g]); }
  const order: [string, string][] = set.sections?.length ? set.sections : [...bySection.keys()].map((k) => [k, k]);
  const seen = new Set(order.map(([k]) => k));
  for (const k of bySection.keys()) if (!seen.has(k)) order.push([k, k]);
  const unknownMonth = calendar && groups.some((g) => /-00$/.test(g.key));
  const rows: Row[] = [];
  for (const [key, label] of order) {
    const gs = bySection.get(key);
    if (!gs) continue;
    if (calendar && /^\d{4}$/.test(key)) {
      const slots: (S4Group | null)[] = Array.from({ length: unknownMonth ? 13 : 12 }, () => null);
      for (const g of gs) { const mm = Number(g.key.slice(5, 7)); if (mm >= 1 && mm <= 12) slots[mm - 1] = g; else if (unknownMonth) slots[12] = g; }
      rows.push({ key, label, cells: slots });
    } else rows.push({ key, label, cells: gs });
  }
  return { rows, calendar, unknownMonth };
}

export function CoverageFigure({ coll, by, metric, selected, onSelect, onBy, onMetric, view, onView, lead }: {
  coll: S4Collection; by: string | null; metric: Metric; selected: string | null;
  onSelect: (key: string | null, by: string) => void; onBy: (by: string) => void; onMetric: (m: Metric) => void;
  view?: ChartView; onView?: (v: ChartView) => void; lead?: ReactNode;
}) {
  const set = coll.groups.find((g) => g.by === by) ?? coll.groups.find((g) => g.cell) ?? coll.groups[0];
  const groups = useMemo(() => s4Groups(set), [set]);
  const pending = !coll.folder;
  const max = useMemo(() => groups.reduce((m, g) => Math.max(m, value(g, metric)), 0), [groups, metric]);
  const tip = useTip();
  const sectionLabels = useMemo(() => new Map(set?.sections ?? []), [set]);
  const sel = selected ? groups.find((g) => g.key === selected) : undefined;
  if (!set) return null;

  const controls = (
    <>
      {lead}
      <label className="inline-flex items-center gap-1.5 text-xs text-muted">Group by
        <select value={set.by} onChange={(e) => onBy(e.target.value)} className={SELECT}>
          {coll.groups.map((g) => <option key={g.by} value={g.by}>{g.label}</option>)}
        </select>
      </label>
      <label className="inline-flex items-center gap-1.5 text-xs text-muted">Show
        <select value={metric} onChange={(e) => onMetric(e.target.value as Metric)} className={SELECT}>
          {METRICS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </label>
    </>
  );

  const legend = metric === "coverage" ? (
    <Legend items={pending ? [{ label: "Not extracted yet", dashed: true }] : [
      { label: "All files have stage 4", color: "var(--success)" },
      { label: "Some have", style: hatchStyle },
      { label: "None has", hollow: true },
    ]} />
  ) : (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
      <span>0</span>
      <span aria-hidden className="flex gap-0.5">{[0.02, 0.15, 0.4, 0.7, 1].map((t) => <span key={t} className="size-2.5 rounded-[3px]" style={{ background: `color-mix(in oklab, ${SEQ} ${Math.round(14 + 86 * Math.sqrt(t))}%, var(--raised))` }} />)}</span>
      <span>{fmt(max, metric)} {METRICS.find((m) => m.value === metric)?.label.toLowerCase()} per cell (square-root scale)</span>
    </div>
  );

  const table = (
    <DataTable caption={`${COLL_SHORT[coll.key]} by ${set.label.toLowerCase()}: coverage and contents`} numeric={[2, 3, 4, 5, 6, 7, 8, 9, 10]}
      head={[set.label, "Within", "Stage 3 files", "Complete", "Partial", "None", `${coll.partPlural} found / expected`, "Concepts", "Claims", "Relationships", "Stage 4 size"]}
      rows={groups.map((g) => [
        <button key="b" type="button" onClick={() => onSelect(g.key, set.by)} className="text-left text-accent underline-offset-4 hover:underline">{g.label}</button>,
        sectionLabels.get(g.section) ?? g.section, nf(g.files), nf(g.complete), nf(g.partial), nf(g.none), `${nf(g.found)} / ${nf(g.expected)}`, nf(g.counts.concepts), nf(g.counts.claims), nf(g.counts.rels), s4Bytes(g.bytes),
      ])} />
  );

  return (
    <Figure title={`Map of every ${set.label.toLowerCase()} · ${COLL_SHORT[coll.key]}`} view={view} onView={onView}
      lede={set.cell
        ? <>One cell per {set.label.toLowerCase()}. {pending ? "Nothing in this collection has been extracted yet." : coll.none + coll.partial === 0 ? "Every cell is complete." : "Hollow and hatched cells are where stage 4 is missing."} Select a cell to open the list of its texts.</>
        : <>One row per {set.label.toLowerCase()}. Select a row to open the list of its texts.</>}
      controls={controls} legend={legend} table={table}
      chart={<>{set.cell ? <Cells set={set} groups={groups} coll={coll} metric={metric} max={max} pending={pending} selected={selected} onSelect={onSelect} tip={tip} /> : <Bars set={set} groups={groups} coll={coll} metric={metric} max={max} pending={pending} selected={selected} onSelect={onSelect} />}{tip.node}</>}
      footer={sel ? (
        <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="font-medium text-ink">{sectionLabels.get(sel.section) && sectionLabels.get(sel.section) !== sel.label ? `${sectionLabels.get(sel.section)} · ` : ""}{sel.label}</span>
          {pending ? `${nf(sel.files)} files, not extracted yet` : `${nf(sel.complete)} of ${nf(sel.files)} files have stage 4`}
          <button type="button" onClick={() => onSelect(null, set.by)} className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-muted hover:border-accent/60 hover:text-accent"><X aria-hidden className="size-3" /> Clear</button>
        </span>
      ) : undefined} />
  );
}

interface Common { set: S4GroupSet; groups: S4Group[]; coll: S4Collection; metric: Metric; max: number; pending: boolean; selected: string | null; onSelect: (key: string | null, by: string) => void }

function Cells({ set, groups, coll, metric, max, pending, selected, onSelect, tip }: Common & { tip: ReturnType<typeof useTip> }) {
  const { rows, calendar, unknownMonth } = useMemo(() => layout(set, groups), [set, groups]);
  const sectionLabels = useMemo(() => new Map(set.sections ?? []), [set]);
  const box = useRef<HTMLDivElement>(null);
  // roving tabindex: the map is one tab stop, the arrow keys move between cells
  const flat = useMemo(() => rows.flatMap((r, ri) => r.cells.map((g, ci) => (g ? { g, ri, ci } : null)).filter((x): x is { g: S4Group; ri: number; ci: number } => !!x)), [rows]);
  const current = selected && flat.some((f) => f.g.key === selected) ? selected : flat[0]?.g.key;
  const focusKey = (key: string) => box.current?.querySelector<HTMLButtonElement>(`[data-cell="${CSS.escape(key)}"]`)?.focus();
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, key: string) => {
    const i = flat.findIndex((f) => f.g.key === key);
    if (i < 0) return;
    let j = -1;
    if (e.key === "ArrowRight") j = Math.min(i + 1, flat.length - 1);
    else if (e.key === "ArrowLeft") j = Math.max(i - 1, 0);
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = flat.length - 1;
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const dir = e.key === "ArrowDown" ? 1 : -1, here = flat[i];
      const target = flat.filter((f) => f.ri === here.ri + dir);
      if (target.length) j = flat.indexOf(target.reduce((a, b) => (Math.abs(b.ci - here.ci) < Math.abs(a.ci - here.ci) ? b : a)));
    }
    if (j >= 0 && j !== i) { e.preventDefault(); focusKey(flat[j].g.key); }
  };
  const wideLabels = !calendar && rows.some((r) => r.label.length > 6);
  const rowGrid = wideLabels ? "sm:grid-cols-[13rem_minmax(0,1fr)]" : "grid-cols-[3.75rem_minmax(0,1fr)]";
  return (
    <div ref={box} role="group" aria-label={`${COLL_SHORT[coll.key]} by ${set.label.toLowerCase()}. Arrow keys move between cells, Enter lists the texts.`} className="min-w-0">
      {calendar && (
        <div aria-hidden className={cn("mb-1 grid items-center gap-x-3", rowGrid)}>
          <span />
          <span className="flex gap-0.5">{[...MONTH_INITIALS, ...(unknownMonth ? ["?"] : [])].map((m, i) => <span key={i} className="w-[1.125rem] text-center text-[11px] text-faint">{m}</span>)}</span>
        </div>
      )}
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.key || "all"} className={cn("grid items-start gap-x-3 gap-y-1", r.label ? rowGrid : "")}>
            {r.label && <div className="truncate text-xs leading-[1.125rem] text-muted" title={r.label}>{r.label}</div>}
            <div className="flex flex-wrap gap-0.5">
              {r.cells.map((g, i) => {
                if (!g) return <span key={`gap${i}`} aria-hidden className="size-[1.125rem]" />;
                const c = cellStyle(g, metric, max, pending);
                const on = g.key === selected;
                const sl = sectionLabels.get(g.section);
                return (
                  <button key={g.key} type="button" data-cell={g.key} tabIndex={g.key === current ? 0 : -1} aria-pressed={on} aria-label={cellLabel(g, coll, sl, pending)}
                    onClick={() => onSelect(on ? null : g.key, set.by)} onKeyDown={(e) => onKey(e, g.key)}
                    onPointerEnter={(e) => tip.show(e.currentTarget, tipFor(g, coll, sl, pending))} onPointerLeave={tip.hide}
                    onFocus={(e) => tip.show(e.currentTarget, tipFor(g, coll, sl, pending))} onBlur={tip.hide}
                    className={cn("size-[1.125rem] rounded-[4px] outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-surface", c.className, on && "ring-2 ring-ink ring-offset-1 ring-offset-surface")}
                    style={c.style} />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Bars({ set, groups, coll, metric, max, pending, selected, onSelect }: Common) {
  return (
    <ul className="space-y-1">
      {groups.map((g) => {
        const on = g.key === selected, v = value(g, metric);
        return (
          <li key={g.key}>
            <button type="button" aria-pressed={on} onClick={() => onSelect(on ? null : g.key, set.by)}
              className={cn("grid w-full grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-raised/70 focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto]", on && "bg-raised")}>
              <span className="truncate text-ink" title={g.label}>{g.label}</span>
              {metric === "coverage"
                ? <CoverageMeter complete={g.complete} partial={g.partial} waiting={g.none} label={`${g.label}: ${STATE_WORDS[stateOf(g, pending)]}`} />
                : <span aria-hidden className="block h-2.5 rounded-full bg-raised"><span className="block h-full rounded-full" style={{ width: `${max ? Math.max((v / max) * 100, v ? 1 : 0) : 0}%`, background: SEQ }} /></span>}
              <span className="text-right text-xs text-muted">
                {metric === "coverage" ? (pending ? `${nf(g.files)} · not extracted yet` : `${nf(g.complete)} of ${nf(g.files)} · ${s4Pct(g.complete, g.files)}`) : fmt(v, metric)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
