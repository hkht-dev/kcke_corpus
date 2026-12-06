/**
 * Where the gaps are: one picture per collection that still has texts without a knowledge file.
 *   · MonthFigure   a dated collection month by month (letters 1966–1977): one column per month, waiting texts hatched on top,
 *                   months with waiting texts shaded and named
 *   · GroupFigure   a collection by its books (songs by song book): one bar per book, waiting hatched, not planned dotted
 *   · CompleteLines the collections with nothing waiting, one line each
 * Lengths are linear, every figure has its unit, a legend and a table twin, and every mark leads to the list of its texts.
 */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CircleCheck } from "lucide-react";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { s4Groups, s4To, type S4Collection, type S4CollectionKey, type S4Group, type S4Rows } from "@/lib/stage4";
import {
  COLL_SHORT, COLL_UNIT, CoverageMeter, DataTable, Figure, Legend, SERIES, TipRows, coverageLegend, monthWords, plural, useTip, waitingOf,
} from "./parts";

/** Address of the list of a collection's texts, narrowed to one group (and, if asked, to the waiting ones). */
export const listHref = (collection: S4CollectionKey, by?: string | null, key?: string | null, waitingOnly?: boolean) => {
  const p = new URLSearchParams();
  if (waitingOnly) p.set("st", "waiting");
  if (by && key) { p.set("by", by); p.set("g", key); }
  const q = p.toString();
  return `${s4To.collection(collection)}${q ? `?${q}` : ""}#list`;
};

/** The group set a collection's gaps are drawn by. */
export const GAP_SET: Record<S4CollectionKey, string> = { verses: "division", lectures: "month", letters: "month", prose: "book", songs: "songbook" };

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(Math.round(el.clientWidth));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Round steps for a linear axis from 0: at most five steps above zero. */
function axisTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const pow = 10 ** Math.floor(Math.log10(max));   // 105 → 100
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => Number.isInteger(s) && max / s <= 5) ?? pow;
  const out: number[] = [];
  for (let v = 0; v < max + step; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

/* ───────────────────────────── month by month ───────────────────────────── */

interface Month { key: string; year: number; month: number; files: number; complete: number; partial: number; waiting: number }
interface Run { from: number; to: number; waiting: number }

function buildMonths(groups: S4Group[]) {
  const dated: Month[] = [], odd: S4Group[] = [];
  for (const g of groups) {
    const m = /^(\d{4})-(\d{2})$/.exec(g.key), mm = m ? Number(m[2]) : 0;
    if (m && mm >= 1 && mm <= 12) dated.push({ key: g.key, year: Number(m[1]), month: mm, files: g.files, complete: g.complete, partial: g.partial, waiting: g.none });
    else odd.push(g);
  }
  if (!dated.length) return null;
  const total = dated.reduce((a, d) => a + d.files, 0);
  const perYear = new Map<number, { files: number; gaps: number }>();
  for (const d of dated) { const y = perYear.get(d.year) ?? { files: 0, gaps: 0 }; y.files += d.files; y.gaps += d.waiting + d.partial; perYear.set(d.year, y); }
  const years = [...perYear.keys()].sort((a, b) => a - b);
  // The axis begins with the first year that holds a real share of the texts (half a percent) or a gap; the thin years before it are told in words.
  const first = years.find((y) => { const v = perYear.get(y)!; return v.gaps > 0 || v.files >= total * 0.005; }) ?? years[0];
  const last = years[years.length - 1];
  const at = new Map(dated.map((d) => [d.key, d]));
  const months: Month[] = [];
  for (let y = first; y <= last; y++) for (let m = 1; m <= 12; m++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    months.push(at.get(key) ?? { key, year: y, month: m, files: 0, complete: 0, partial: 0, waiting: 0 });
  }
  const early = dated.filter((d) => d.year < first);
  const runs: Run[] = [];
  months.forEach((m, i) => {
    if (m.waiting + m.partial <= 0) return;
    const r = runs[runs.length - 1];
    if (r && i - r.to <= 4) { r.to = i; r.waiting += m.waiting + m.partial; } else runs.push({ from: i, to: i, waiting: m.waiting + m.partial });   // months up to three apart read as one stretch
  });
  return {
    dated, odd, months, runs, first, last,
    max: months.reduce((a, m) => Math.max(a, m.files), 0),
    early: { files: early.reduce((a, d) => a + d.files, 0), from: early.length ? early[0].year : first, to: first - 1 },
    oddFiles: odd.reduce((a, g) => a + g.files, 0), oddGaps: odd.reduce((a, g) => a + g.none + g.partial, 0),
  };
}
/** The drawing's height before its box is measured: the box is the page width less the page and card padding (R1 wide page). */
const guessHeight = () => (typeof window === "undefined" ? 264 : window.innerWidth - (window.innerWidth >= 640 ? 100 : 66) >= 640 ? 264 : 224);
const runWords = (months: Month[], r: Run, short = false) => (r.from === r.to ? monthWords(months[r.from].key, short) : `${monthWords(months[r.from].key, short)} – ${monthWords(months[r.to].key, short)}`);

/** A dated collection month by month. `selected` outlines one month (the one the list below is narrowed to). */
export function MonthFigure({ coll, selected, className, as }: { coll: S4Collection; selected?: string | null; className?: string; as?: "h2" | "h3" }) {
  const set = coll.groups.find((g) => g.by === "month");
  const groups = useMemo(() => s4Groups(set), [set]);
  const model = useMemo(() => buildMonths(groups), [groups]);
  const [box, width] = useWidth<HTMLDivElement>();
  const tip = useTip();
  const navigate = useNavigate();
  if (!set || !model) return null;
  const { months, runs, max } = model;
  const [one, many] = COLL_UNIT[coll.key], color = SERIES[coll.key], name = COLL_SHORT[coll.key];
  const waiting = coll.none + coll.partial;
  const waitingMonths = model.dated.filter((d) => d.waiting + d.partial > 0);
  // "all between November 1974 and May 1975" — said only when the one stretch on the chart really holds every waiting text
  const only = runs.length === 1 && model.oddGaps === 0 ? runs[0] : null;
  const where = !only ? "" : only.from === only.to ? `, all in ${monthWords(months[only.from].key)}` : `, all between ${monthWords(months[only.from].key)} and ${monthWords(months[only.to].key)}`;

  // geometry (CSS pixels: the drawing is as wide as its box)
  const H = width >= 640 ? 264 : 224, L = 38, R = 6, T = 36, B = 24;
  const pw = Math.max(0, width - L - R), ph = H - T - B, step = months.length ? pw / months.length : 0;
  const gap = step >= 6 ? 1.5 : step >= 3.2 ? 0.6 : 0, bw = Math.max(step - gap, 0.5);
  const ticks = axisTicks(max), top = ticks[ticks.length - 1];
  const yOf = (v: number) => T + ph - (v / top) * ph, hOf = (v: number) => (v / top) * ph;
  const yearW = step * 12, every = yearW > 0 ? Math.max(1, Math.ceil(34 / yearW)) : 1;
  const hatch = `mh-${coll.key}`, thin = bw < 4;
  let labelEdge = -Infinity;

  const tipOf = (m: Month): ReactNode => (
    <TipRows title={monthWords(m.key)} foot="Select to list this month"
      rows={[[name, nf(m.files)], ["Have a file", nf(m.complete)], ...(m.partial ? [["Partly extracted", nf(m.partial)] as [string, ReactNode]] : []), ["Waiting", nf(m.waiting)]]} />
  );

  return (
    <Figure as={as} className={className} title={`${name}, month by month`}
      lede={<>
        One column per month, as tall as the number of {many} dated in it; a column lists its {many} (in the Table view every month is a link).{" "}
        {waiting > 0
          ? <>The hatched tops are {many} still waiting, and their months are shaded: <span className="font-medium text-ink">{nf(waiting)}</span> in all{where}.</>
          : <>Every {one} has its knowledge file.</>}
      </>}
      legend={<Legend items={coverageLegend(color, { partial: coll.partial > 0, waiting: waiting > 0 })} />}
      chart={
        <div>
          <div ref={box} className="min-w-0">
            {/* until the box is measured, hold the drawing's height: a page restored to a scroll position (back / forward)
                must not grow above the reader after the router has put them there */}
            {width === 0 && <div aria-hidden style={{ height: guessHeight() }} />}
            {width > 0 && (
              <svg width={width} height={H} role="img" className="block select-none overflow-visible"
                aria-label={`${name} by month, ${model.first} to ${model.last}: ${nf(coll.complete)} of ${nf(coll.stage3Files)} have their knowledge file${waiting ? `; ${nf(waiting)} are waiting, in ${runs.map((r) => runWords(months, r)).join(" and ")}` : ""}. The Table view lists every month.`}>
                <defs>
                  <pattern id={hatch} patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
                    <rect width="1.7" height="5" fill="var(--ink)" fillOpacity="0.78" />
                  </pattern>
                </defs>
                <text x={0} y={11} fontSize="11" fill="var(--faint)">{many} a month</text>
                {ticks.map((t) => (
                  <g key={t}>
                    <line x1={L} x2={L + pw} y1={yOf(t)} y2={yOf(t)} stroke="var(--line)" strokeWidth="1" />
                    <text x={L - 6} y={yOf(t) + 4} fontSize="11" textAnchor="end" fill="var(--faint)">{nf(t)}</text>
                  </g>
                ))}
                {Array.from({ length: model.last - model.first + 1 }, (_, k) => {
                  const x = L + k * yearW;
                  return (
                    <g key={k}>
                      <line x1={x} x2={x} y1={T + ph} y2={T + ph + 4} stroke="var(--line-strong)" strokeWidth="1" />
                      {k % every === 0 && <text x={x + yearW / 2} y={H - 6} fontSize="11" textAnchor="middle" fill="var(--faint)">{model.first + k}</text>}
                    </g>
                  );
                })}
                {/* months with waiting texts: a shaded column, so that even one waiting letter is seen */}
                {months.map((m, i) => (m.waiting + m.partial > 0 ? <rect key={m.key} x={L + i * step} y={T} width={Math.max(step, 1.5)} height={ph} fill="var(--ink)" fillOpacity="0.09" /> : null))}
                {months.map((m, i) => {
                  if (!m.files) return null;
                  const x = L + i * step + gap / 2;
                  const hw = m.waiting > 0 ? Math.max(hOf(m.waiting), 2.5) : 0, hp = m.partial > 0 ? Math.max(hOf(m.partial), 2.5) : 0, hc = Math.max(hOf(m.files) - hw - hp, 0);
                  const yTop = T + ph - hc - hp - hw;
                  return (
                    <g key={m.key}>
                      {hc > 0 && <rect x={x} y={T + ph - hc} width={bw} height={hc} fill={color} />}
                      {hp > 0 && <rect x={x} y={T + ph - hc - hp} width={bw} height={hp} fill="var(--warn)" />}
                      {hw > 0 && (thin
                        ? <rect x={x} y={yTop} width={bw} height={hw} fill="var(--ink)" fillOpacity="0.8" />
                        : <><rect x={x} y={yTop} width={bw} height={hw} fill="var(--surface)" /><rect x={x + 0.5} y={yTop + 0.5} width={Math.max(bw - 1, 0.5)} height={Math.max(hw - 1, 0.5)} fill={`url(#${hatch})`} stroke="var(--ink)" strokeOpacity="0.7" strokeWidth="1" /></>)}
                    </g>
                  );
                })}
                {/* each stretch of waiting months is named above the plot */}
                {runs.map((r) => {
                  const x0 = L + r.from * step, x1 = L + (r.to + 1) * step, mid = (x0 + x1) / 2;
                  const long = `${nf(r.waiting)} waiting · ${runWords(months, r, true)}`, shortLabel = `${nf(r.waiting)} waiting`;
                  const text = long.length * 6.4 <= pw * 0.7 ? long : shortLabel, w = text.length * 6.4;
                  const left = Math.min(Math.max(mid - w / 2, L), L + pw - w);
                  const show = left >= labelEdge + 10;
                  if (show) labelEdge = left + w;
                  return (
                    <g key={r.from}>
                      <path d={`M${x0} ${T - 2} V${T - 6} H${Math.max(x1, x0 + 2)} V${T - 2}`} fill="none" stroke="var(--ink)" strokeOpacity="0.7" strokeWidth="1.25" />
                      {show && <text x={left} y={T - 12} fontSize="12" fontWeight="600" fill="var(--ink)">{text}</text>}
                    </g>
                  );
                })}
                {selected && months.map((m, i) => (m.key === selected ? <rect key="sel" x={L + i * step - 1} y={T - 1} width={Math.max(step, 1.5) + 2} height={ph + 2} fill="none" stroke="var(--accent)" strokeWidth="1.5" rx="2" /> : null))}
                {months.map((m, i) => (m.files ? (
                  <rect key={m.key} x={L + i * step} y={T} width={step} height={ph} fill="transparent" className="cursor-pointer"
                    onPointerEnter={(e) => tip.show(e.currentTarget, tipOf(m))} onPointerLeave={tip.hide}
                    onClick={() => { tip.hide(); navigate(listHref(coll.key, "month", m.key, false)); }} />
                ) : null))}
              </svg>
            )}
            {tip.node}
          </div>
          {waitingMonths.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">Waiting, by month:</span>
              {waitingMonths.slice(0, 12).map((m) => (
                <Link key={m.key} to={listHref(coll.key, "month", m.key, true)} className="chip min-h-11 px-3 text-sm text-ink hover:border-accent/60 hover:text-accent sm:min-h-7">
                  {monthWords(m.key)} <span className="tabular-nums text-muted">{nf(m.waiting + m.partial)}</span>
                </Link>
              ))}
              {waitingMonths.length > 12 && <Link to={listHref(coll.key, null, null, true)} className="inline-flex min-h-11 items-center font-medium text-accent hover:underline sm:min-h-0">and {nf(waitingMonths.length - 12)} more months</Link>}
            </div>
          )}
        </div>
      }
      table={
        <DataTable caption={`${name} by month: how many have their knowledge file`} numeric={[1, 2, 3]}
          head={["Month", name, "Have a file", "Waiting"]}
          rows={[...model.dated.map((d) => ({ key: d.key, label: monthWords(d.key), files: d.files, complete: d.complete, none: d.waiting + d.partial })),
            ...model.odd.map((g) => ({ key: g.key, label: /^\d{4}-00$/.test(g.key) ? monthWords(g.key) : g.label, files: g.files, complete: g.complete, none: g.none + g.partial }))]
            .map((r) => [<Link key="l" to={listHref(coll.key, "month", r.key, false)} className="text-accent underline-offset-4 hover:underline">{r.label}</Link>, nf(r.files), nf(r.complete), nf(r.none)])} />
      }
      footer={(model.early.files > 0 || model.oddFiles > 0) ? (
        <>
          Not on the chart:{" "}
          {[model.early.files > 0 ? `${plural(model.early.files, one, many)} of ${model.early.from === model.early.to ? model.early.from : `${model.early.from}–${model.early.to}`}` : "",
            model.oddFiles > 0 ? `${plural(model.oddFiles, one, many)} without a month or a date` : ""].filter(Boolean).join(" and ")}
          {model.oddGaps > 0 ? <> — {nf(model.oddGaps)} of them {model.oddGaps === 1 ? "is" : "are"} waiting.</> : <> — all of them have their knowledge file.</>}{" "}
          <Link to={listHref(coll.key, null, null, waiting > 0)} className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap font-medium text-accent hover:underline sm:inline sm:min-h-0">{waiting > 0 ? `List the ${nf(waiting)} waiting ${waiting === 1 ? one : many}` : `List the ${many}`} <ArrowRight aria-hidden className="inline-block size-3.5 align-[-0.15em]" /></Link>
        </>
      ) : undefined} />
  );
}

/* ───────────────────────────── book by book ───────────────────────────── */

interface Bar { key: string; label: string; files: number; complete: number; partial: number; waiting: number; excluded: number }

/** Texts without a planned file, per group — the group sets do not carry this, the rows do (a row that expects no part). */
function excludedByGroup(rows: S4Rows | undefined, by: string): Map<number, number> | null {
  const gi = rows?.gi[by];
  if (!rows || !gi) return null;
  const out = new Map<number, number>();
  rows.cols.exp.forEach((e, i) => { if (e === 0 && gi[i] >= 0) out.set(gi[i], (out.get(gi[i]) ?? 0) + 1); });
  return out;
}

/**
 * A collection by its books (or chapters): one bar per group, as long as its number of texts. Sets of more than forty groups
 * show only the groups that have a gap. `rows` is needed when some texts have no planned file (songs), to tell them from the waiting ones.
 */
export function GroupFigure({ coll, rows, selected, className, as }: { coll: S4Collection; rows?: S4Rows; selected?: string | null; className?: string; as?: "h2" | "h3" }) {
  const by = GAP_SET[coll.key];
  const set = coll.groups.find((g) => g.by === by) ?? coll.groups.find((g) => g.cell) ?? coll.groups[0];
  const groups = useMemo(() => s4Groups(set), [set]);
  const skipped = useMemo(() => (coll.excluded > 0 && set ? excludedByGroup(rows, set.by) : new Map<number, number>()), [coll.excluded, rows, set]);
  const [all, setAll] = useState(false);
  const bars = useMemo(() => {
    if (!skipped) return null;
    const out: Bar[] = groups.map((g) => { const x = skipped.get(g.index) ?? 0; return { key: g.key, label: g.label, files: g.files, complete: g.complete, partial: g.partial, waiting: Math.max(0, g.none - x), excluded: x }; });
    const shown = out.length > 40 ? out.filter((b) => b.complete < b.files) : out;
    return { shown: shown.sort((a, b) => b.files - a.files), hidden: out.length - shown.length };
  }, [groups, skipped]);
  if (!set) return null;
  const [one, many] = COLL_UNIT[coll.key], color = SERIES[coll.key], name = COLL_SHORT[coll.key];
  const unit = set.label.toLowerCase(), waiting = waitingOf(coll);
  const max = bars ? bars.shown.reduce((a, b) => Math.max(a, b.files), 0) : 0;
  const words = (b: Bar) => {
    if (b.complete >= b.files) return `all ${nf(b.files)} extracted`;
    const parts = [b.complete > 0 ? `${nf(b.complete)} of ${nf(b.files)}` : "", b.partial > 0 ? `${nf(b.partial)} partly` : "", b.waiting > 0 ? `${nf(b.waiting)} waiting` : "", b.excluded > 0 ? `${nf(b.excluded)} not planned` : ""];
    return parts.filter(Boolean).join(" · ");
  };
  const FOLD = 10;

  return (
    <Figure as={as} className={className} title={`${name}, by ${unit}`}
      lede={<>
        One bar per {unit}, as long as its number of {many}{max > 0 && <> (the longest: {nf(max)})</>}.{" "}
        {coll.complete === 0
          ? <>None of the {many} has been extracted yet: <span className="font-medium text-ink">{nf(waiting)}</span> are waiting{coll.excluded > 0 && <>, and for {nf(coll.excluded)} no knowledge file is planned</>}.</>
          : <><span className="font-medium text-ink">{nf(waiting)}</span> {waiting === 1 ? `${one} is` : `${many} are`} waiting{coll.excluded > 0 && <>; for {nf(coll.excluded)} no knowledge file is planned</>}.</>}
        {bars && bars.hidden > 0 && <> The {nf(bars.hidden)} complete {unit}s are left out.</>}
      </>}
      legend={<Legend items={coverageLegend(color, { partial: coll.partial > 0, excluded: coll.excluded > 0 })} />}
      chart={!bars ? <div aria-hidden className="space-y-3">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="skeleton block h-4 w-full" />)}</div> : (
        <div>
          <ul className="gap-x-10 lg:columns-2">
            {bars.shown.map((b, i) => (
              <li key={b.key} className={cn("break-inside-avoid", !all && i >= FOLD && "max-lg:hidden")}>
                <Link to={listHref(coll.key, set.by, b.key, false)} aria-current={b.key === selected ? "true" : undefined}
                  className={cn("group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-1.5 text-sm outline-none transition-colors hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_auto]",
                    b.key === selected && "bg-accent-soft")}>
                  <span className="order-1 line-clamp-2 text-pretty text-ink [overflow-wrap:anywhere] group-hover:text-accent" title={b.label}>{b.label}</span>
                  <span className="order-3 col-span-2 block sm:order-2 sm:col-span-1">
                    <span className="block" style={{ width: `${max ? Math.max((b.files / max) * 100, 1.5) : 0}%` }}>
                      <CoverageMeter complete={b.complete} partial={b.partial} waiting={b.waiting} excluded={b.excluded} color={color} />
                    </span>
                  </span>
                  <span className="order-2 whitespace-nowrap text-right text-xs tabular-nums text-muted sm:order-3">{words(b)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {bars.shown.length > FOLD && (
            <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="btn btn-sm mt-3 h-11 lg:hidden">{all ? `Show the ${FOLD} largest only` : `Show all ${nf(bars.shown.length)} ${unit}s`}</button>
          )}
        </div>
      )}
      table={
        <DataTable caption={`${name} by ${unit}: how many have their knowledge file`} numeric={coll.excluded > 0 ? [1, 2, 3, 4] : [1, 2, 3]}
          head={[set.label, name, "Have a file", "Waiting", ...(coll.excluded > 0 ? ["Not planned"] : [])]}
          rows={(bars?.shown ?? []).map((b) => [
            <Link key="l" to={listHref(coll.key, set.by, b.key, false)} className="text-accent underline-offset-4 hover:underline">{b.label}</Link>,
            nf(b.files), nf(b.complete), nf(b.waiting + b.partial), ...(coll.excluded > 0 ? [nf(b.excluded)] : []),
          ])} />
      }
      footer={<Link to={listHref(coll.key, null, null, waiting > 0)} className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap font-medium text-accent hover:underline sm:inline sm:min-h-0">{waiting > 0 ? `List the ${nf(waiting)} waiting ${waiting === 1 ? one : many}` : `List the ${many}`} <ArrowRight aria-hidden className="inline-block size-3.5 align-[-0.15em]" /></Link>} />
  );
}

/** The picture of one collection's gaps: by month where it is dated and every text is to be extracted, by book otherwise. */
export function GapFigure({ coll, rows, selected, className, as }: { coll: S4Collection; rows?: S4Rows; selected?: string | null; className?: string; as?: "h2" | "h3" }) {
  const monthly = GAP_SET[coll.key] === "month" && coll.excluded === 0 && coll.groups.some((g) => g.by === "month");
  return monthly ? <MonthFigure coll={coll} selected={selected} className={className} as={as} /> : <GroupFigure coll={coll} rows={rows} selected={selected} className={className} as={as} />;
}

/* ───────────────────────────── nothing waiting ───────────────────────────── */

/** "23,773 segments in 22,949 files: 138 recordings are kept under two ids and share their files; 1 more file is not counted" */
function partsWords(c: S4Collection): string {
  const parts = `${nf(c.parts.found)} ${c.partPlural === "chunks" ? "parts" : c.partPlural}`;
  if (c.stage4Files === c.parts.found) return parts;
  const extra = c.stage4Files - c.parts.distinctFound;
  const why = [c.aliases > 0 ? `${nf(c.aliases)} recordings are kept under two ids and share their files` : "", extra > 0 ? `${nf(extra)} more file${extra === 1 ? " is" : "s are"} not counted` : ""].filter(Boolean).join("; ");
  return `${parts} in ${nf(c.stage4Files)} files${why ? `: ${why}` : ""}`;
}

/** The collections in which every text has its knowledge file: one line each. */
export function CompleteLines({ colls, className }: { colls: S4Collection[]; className?: string }) {
  if (!colls.length) return null;
  return (
    <ul className={cn("card grid grid-cols-1 divide-y divide-line overflow-hidden md:divide-x md:divide-y-0", colls.length >= 3 ? "md:grid-cols-3" : colls.length === 2 ? "md:grid-cols-2" : "", className)}>
      {colls.map((c) => {
        const [, many] = COLL_UNIT[c.key];
        return (
          <li key={c.key} className="min-w-0">
            <Link to={s4To.collection(c.key)} className="group flex min-h-14 items-center gap-3 px-4 py-3 outline-none transition-colors hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
              <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
              <span className="min-w-0 flex-1 text-sm text-muted">
                <span className="font-medium text-ink group-hover:text-accent">{COLL_SHORT[c.key]}</span> — all {nf(c.stage3Files)} {many} have their knowledge file
                {c.parts.expected > c.stage3Files && <span className="text-faint"> ({partsWords(c)})</span>}
              </span>
              <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: SERIES[c.key] }} />
              <ArrowRight aria-hidden className="size-4 shrink-0 text-faint group-hover:text-accent" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
