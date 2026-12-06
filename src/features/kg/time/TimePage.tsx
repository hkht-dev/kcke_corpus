/* /knowledge/time — Themes over time: how the subject areas and concepts of the teachings rise and fall across the years,
   in the dated talks and letters. Every figure is a share of what was recorded in a year (its talk segments, or its
   letters), never a raw count, and the base is shown first. Everything here is AI-extracted and pending review; every
   subject area and concept links to its page, and through it to the passages it comes from. */
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Plus, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { useStats } from "@/lib/data";
import { to } from "@/lib/refs";
import { useTimeLens } from "@/lib/store";
import { lensLabel, useLensFilter } from "@/features/shell/TimeLens";
import { kgTo, useKgTimeline, type ConceptSearchRow, type KgTimeline } from "@/lib/kg";
import { Empty, Loading, Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { ConceptSearch, KgPreparing, Section, human, labelOf, useMedia } from "../atlas/shared";
import { ShapeMark, pct, points } from "../asked/viz";
import { AreaPanel, BaseChart, CompareChart, Spark, slotColor, slotShape, type Line } from "./charts";
import {
  KIND, KINDS, MAX_LINES, MIN_AREA_PARTS, MIN_MENTIONS, MIN_PARTS, addLine, areasOf, axisOf, dropLine, moversOf, partsTagged, pooled, readView,
  sameName, shareAt, spanLabel, tagDensity, thin, writeIds, type Area, type Concept, type Kind, type Row,
} from "./lib";

type Patch = Record<string, string | null>;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const TRENDS = to.exploreView("trends");

/* ------------------------------------------------------------------ a row of choices (one look: the .tab of R7) */
function Choice<T extends string>({ value, options, onChange, label, className }: {
  value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; label: string; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = options[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length].value;
    onChange(next);
    requestAnimationFrame(() => (ref.current?.querySelector(`[data-v="${next}"]`) as HTMLElement | null)?.focus());
  };
  return (
    <div ref={ref} role="radiogroup" aria-label={label} onKeyDown={onKey} className={cn("inline-flex flex-wrap items-center gap-1 rounded-full border border-line bg-surface p-1", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" data-v={o.value} aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} title={o.title} onClick={() => onChange(o.value)}
          className="tab gap-1.5 px-3 py-1 text-[0.8125rem] max-md:min-h-11 aria-checked:[&_.text-faint]:text-current">
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ the page */
export default function TimePage() {
  const q = useKgTimeline();
  const [sp, setSp] = useSearchParams();
  /** Discrete choices add a history entry, so Back undoes them; the page keeps its scroll position. */
  const set = useCallback((patch: Patch) => {
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null) n.delete(k); else n.set(k, v); }
      return n;
    }, { preventScrollReset: true });
  }, [setSp]);
  const head = (
    <>
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Themes over time" }]} eyebrow="Knowledge layer" title="Themes over time"
        lede={<>How the subject areas and concepts of the teachings rise and fall across the years, in the dated talks and letters, as the knowledge layer records them. Every figure is a share of what was recorded in a year — of its talk segments, or of its letters — so a year does not weigh more because more of it was recorded.</>} />
      <KgNotice className="mb-6" />
    </>
  );
  if (q.isError) return <Page wide className="pb-14">{head}<KgPreparing what="Themes over time" /></Page>;
  if (!q.data) return <Page wide className="pb-14">{head}<Loading label="Reading the years…" /></Page>;
  return <Page wide className="pb-14">{head}<Body tl={q.data} sp={sp} set={set} /></Page>;
}

function Body({ tl, sp, set }: { tl: KgTimeline; sp: URLSearchParams; set: (p: Patch) => void }) {
  const navigate = useNavigate();
  const view = useMemo(() => readView(sp, tl), [sp, tl]);
  const { kind } = view;
  const K = KIND[kind], ax = axisOf(tl);
  const areas = useMemo(() => areasOf(tl, kind), [tl, kind]);
  const movers = useMemo(() => moversOf(tl, kind, 8), [tl, kind]);
  const byId = useMemo(() => new Map(tl.concepts.map((c) => [c.id, c] as const)), [tl]);
  const lines = useMemo<Line[]>(() => view.ids.flatMap((id, slot) => {
    const c = id ? byId.get(id) : undefined;
    return c ? [{ id: c.id, slot, c, shares: ax.idx.map((i) => shareAt(c[kind], tl.parts[kind], i)) }] : [];
  }), [view.ids, byId, ax, kind, tl]);
  const [notice, setNotice] = useState("");
  const searchRows = useSearchRows(tl);

  const setIds = (ids: (string | null)[]) => set({ c: writeIds(ids, tl, kind) });
  const add = (id: string) => {
    const label = byId.get(id)?.label ?? id;
    if (view.ids.includes(id)) { setNotice(`“${label}” is already in the comparison.`); return; }
    const next = addLine(view.ids, id);
    if (!next) { setNotice(`The comparison holds ${MAX_LINES} concepts at most: remove one to add “${label}”.`); return; }
    setNotice(`“${label}” added to the comparison.`);
    setIds(next);
  };
  const remove = (id: string) => { setNotice(`“${byId.get(id)?.label ?? id}” removed from the comparison.`); setIds(dropLine(view.ids, id)); };
  const toggle = (id: string) => (view.ids.includes(id) ? remove(id) : add(id));
  const full = view.ids.filter(Boolean).length >= MAX_LINES;
  const early = spanLabel(tl, ax.early), late = spanLabel(tl, ax.late), span = spanLabel(tl, ax.idx);
  // the header's time lens narrows the lists of this area, but a theme over time needs every year: say so (A5b-29)
  const lens = useLensFilter(); const clearLens = useTimeLens((st) => st.clearLens);
  const dens = useMemo(() => tagDensity(tl, kind), [tl, kind]);
  const thinYears = dens.thin.map((d) => d.year).join(", ");
  const thinNote = dens.thin.length ? <> The shares of {thinYears} run lower partly because {dens.thin.length === 1 ? "that year’s" : "those years’"} {K.many} are tagged more thinly (see “What each year holds”).</> : null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Choice<Kind> label="Figures from" value={kind} onChange={(k) => set({ in: k === "t" ? "t" : null })}
          options={KINDS.map((k) => ({ value: k.k, label: <><span aria-hidden className="size-2 rounded-full" style={{ background: k.color }} />{k.label}<span className="tabular-nums text-faint">{nf(ax.idx.reduce((s, i) => s + tl.parts[k.k][i], 0))}</span></>, title: `Shares of the ${k.many} of each year` }))} />
        <p className="text-sm text-muted">Every figure below is a share of the {K.many} of a year, {span}.</p>
      </div>
      {lens.active && (
        <p role="note" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-2 text-sm text-muted max-sm:py-1">
          <span>The time lens is set to <b className="font-semibold text-ink">{lensLabel(lens.from, lens.to, true)}</b>. These curves always cover {span}: a theme is followed across all the years, so the lens does not narrow this page.</span>
          <button type="button" onClick={clearLens} className="inline-flex items-center font-medium text-accent underline-offset-4 hover:underline max-sm:min-h-11">Clear the lens</button>
        </p>
      )}

      <Base tl={tl} kind={kind} />

      <Section title="Subject areas" className="!mt-12"
        hint={<Choice label="Subject areas as" value={view.areasTable ? "table" : "chart"} onChange={(v) => set({ areas: v === "table" ? "table" : null })} options={[{ value: "chart", label: "Charts" }, { value: "table", label: "Table" }]} />}>
        <p className="measure mb-5 text-sm text-muted">
          For each of the {nf(areas.rose.length + areas.steady.length + areas.fell.length)} subject areas with at least {nf(MIN_AREA_PARTS)} tagged {K.many}: the share of each year’s {K.many} tagged with it. Each small chart has its own scale, marked at its top line. The figures compare {early} with {late}; the change is in percentage points, and a change under a tenth of the earlier share counts as steady.{thinNote} Press a chart to open the subject area.
        </p>
        {view.areasTable ? <AreasTable tl={tl} kind={kind} /> : (
          <div className="space-y-8">
            <AreaGroup tl={tl} kind={kind} rows={areas.rose} title="Rising" icon={ArrowUpRight} />
            <AreaGroup tl={tl} kind={kind} rows={areas.steady} title="Held steady" icon={ArrowRight} />
            <AreaGroup tl={tl} kind={kind} rows={areas.fell} title="Fading" icon={ArrowDownRight} />
          </div>
        )}
        {areas.few.length > 0 && (
          <p className="mt-5 text-xs leading-relaxed text-faint">
            Too few tagged {K.many} for a chart (fewer than {nf(MIN_AREA_PARTS)}):{" "}
            {areas.few.map((a, i) => <span key={a.slug}>{i > 0 && ", "}<Link to={kgTo.domain(a.slug)} className="text-muted underline-offset-4 hover:text-accent hover:underline">{labelOf(a.tag)}</Link> <span className="tabular-nums">({nf(partsTagged(a, kind))})</span></span>)}.
          </p>
        )}
      </Section>

      <Section title="Concepts that rose and fell" className="!mt-12">
        <p className="measure mb-5 text-sm text-muted">
          Of the {nf(tl.concepts.length)} concepts most mentioned in the dated talks and letters, those whose share of the {K.many} moved most from {early} to {late}, in percentage points. The base: {nf(pooled(tl.parts[kind], tl.parts[kind], ax.early).n)} {K.many} in {early}, {nf(pooled(tl.parts[kind], tl.parts[kind], ax.late).n)} in {late}; the counts in brackets are the {K.many} that mention the concept. Press + to draw a concept in the comparison below.
        </p>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MoverList tl={tl} kind={kind} title="Rising" icon={ArrowUpRight} rows={movers.rose} ids={view.ids} full={full} onToggle={toggle} />
          <MoverList tl={tl} kind={kind} title="Fading" icon={ArrowDownRight} rows={movers.fell} ids={view.ids} full={full} onToggle={toggle} />
        </div>
        {full && <p className="mt-3 text-xs text-muted">The comparison below holds {MAX_LINES} concepts, its most: remove one there (×) to add another.</p>}
        <p className="mt-3 text-xs leading-relaxed text-faint">
          {nf(movers.considered)} concepts were compared. Left out: {nf(movers.small)} with fewer than {MIN_MENTIONS} mentions in the two periods together, and {nf(movers.twins)} whose name the extraction also records under another entry of comparable size — the digest does not merge names, so such a curve may only show which name was chosen in which years.
        </p>
      </Section>

      <Section title="Compare concepts" className="!mt-12"
        hint={<span className="flex flex-wrap items-center gap-2">
          {sp.get("c") != null && <button type="button" onClick={() => { setNotice("The opening set is back."); set({ c: null }); }} className="btn btn-sm max-md:min-h-11">Opening set</button>}
          {lines.length > 0 && <button type="button" onClick={() => { setNotice("Every line removed."); set({ c: "" }); }} className="btn btn-sm max-md:min-h-11">Clear</button>}
          <Choice label="Comparison as" value={view.cmpTable ? "table" : "chart"} onChange={(v) => set({ cmp: v === "table" ? "table" : null })} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
        </span>}>
        <p className="measure mb-5 text-sm text-muted">
          Up to {MAX_LINES} of the {nf(tl.concepts.length)} concepts against each other: the share of each year’s {K.many} that mention them. {sp.get("c") == null ? <>It opens on a set chosen to show curves of different shapes. </> : null}Press a line or a name to open the concept and the passages it comes from; a year read on the chart, or a year of the table, leads to the questions asked in the talks of that year.{thinNote}
        </p>
        <div className="card p-4 sm:p-6">
          <ConceptSearch rows={searchRows} onPick={(r) => add(r[0])} placeholder="Add a concept — try “gurukula”" className="max-w-md" limit={10} />
          <p role="status" aria-live="polite" className={cn("text-xs text-muted", notice && "mt-2")}>{notice}</p>
          {lines.length > 0 && <Legend tl={tl} kind={kind} lines={lines} onRemove={remove} />}
          <div className="mt-4">
            {!lines.length ? (
              <Empty title="No concept chosen" action={<button type="button" onClick={() => set({ c: null })} className="btn">Show the opening set</button>}>
                Add a concept with the search above, or press + beside a concept in the lists.
              </Empty>
            ) : view.cmpTable ? <CompareTable tl={tl} kind={kind} lines={lines} /> : (
              <CompareChart tl={tl} kind={kind} lines={lines} onOpen={(id) => navigate(kgTo.concept(id))} height={300} />
            )}
          </div>
          {lines.length > 0 && <Twins tl={tl} lines={lines} />}
        </div>
      </Section>
    </>
  );
}

function useSearchRows(tl: KgTimeline): ConceptSearchRow[] {
  return useMemo(() => tl.concepts.map((c) => [c.id, c.label, c.type, c.n] as ConceptSearchRow), [tl]);
}

/* ------------------------------------------------------------------ the base */
function Base({ tl, kind }: { tl: KgTimeline; kind: Kind }) {
  const K = KIND[kind], ax = axisOf(tl);
  const stats = useStats().data;
  const wide = useMedia("(min-width: 1024px)");
  const parts = ax.idx.reduce((s, i) => s + tl.parts[kind][i], 0), units = ax.idx.reduce((s, i) => s + tl.units[kind][i], 0);
  const e = pooled(tl.parts[kind], tl.parts[kind], ax.early).n, l = pooled(tl.parts[kind], tl.parts[kind], ax.late).n;
  const early = spanLabel(tl, ax.early), late = spanLabel(tl, ax.late);
  const thinYears = ax.idx.filter((i) => thin(tl, kind, i)).map((i) => tl.years[i]);
  const before = tl.years.map((y, i) => ({ y, n: tl.parts[kind][i] })).filter((r) => r.y < ax.years[0]);
  const beforeN = before.reduce((s, r) => s + r.n, 0), beforeMax = Math.max(0, ...before.map((r) => r.n));
  // the mix of recordings: classes against everything else, from the talk index (recordings, not segments)
  const mix = useMemo(() => {
    if (!stats || kind !== "l") return null;
    const share = (idx: number[]) => {
      let cl = 0, all = 0;
      for (const i of idx) { const b = stats.byYear[String(tl.years[i])]; if (!b) continue; cl += b.byCat.regular_class ?? 0; all += Object.values(b.byCat).reduce((a, n) => a + n, 0); }
      return all ? cl / all : null;
    };
    const a = share(ax.early), b = share(ax.late);
    return a != null && b != null ? { a, b } : null;
  }, [stats, kind, tl, ax]);
  const out = tl.leftOut;
  const dens = useMemo(() => tagDensity(tl, kind), [tl, kind]);
  const one = (n: number) => n.toFixed(1);
  return (
    <section aria-labelledby="time-base" className="card mt-6 p-4 sm:p-6">
      <h2 id="time-base" className="h-card">What each year holds</h2>
      {/* on a phone the chart comes first, the notes under it */}
      <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="min-w-0 max-lg:order-last">
        <ul className="space-y-2 text-sm leading-relaxed text-muted">
          {kind === "l"
            ? <li>Talks are counted in segments, the parts their transcripts are cut into: {nf(parts)} segments from {nf(units)} dated talks, about {Math.round(parts / Math.max(1, units))} to a talk.</li>
            : <li>Letters are counted one by one: {nf(parts)} letters of {spanLabel(tl, ax.idx)}{beforeN > 0 ? <>, and {nf(beforeN)} before {ax.years[0]} (never more than {nf(beforeMax)} in a year)</> : null}.</li>}
          <li>A subject area or a concept counts once in each {K.one} that carries it; its share in a year is that count divided by the year’s {K.many}. {cap(late)} {l >= e ? <>hold {(l / Math.max(1, e)).toFixed(1)} times as many {K.many} as {early}</> : <>hold fewer {K.many} than {early}</>}: raw counts would mostly show that.</li>
          <li>{thinYears.length
            ? <>A year with fewer than {MIN_PARTS} {K.many} gets no share: {thinYears.join(", ")} {thinYears.length === 1 ? "is" : "are"} greyed and marked “too few”.</>
            : <>A year with fewer than {MIN_PARTS} {K.many} would get no share; every year from {ax.years[0]} has more.</>}</li>
          {dens.thin.map((d) => (
            <li key={d.year}>The {K.many} of {d.year} are tagged more thinly than those of a typical year: {one(d.tags)} subject-area tags and {one(d.mentions)} concept mentions each, against {one(dens.typical.tags)} and {one(dens.typical.mentions)}. The shares of {d.year} therefore run lower partly for that reason — read a fall into {d.year} with care.</li>
          ))}
          {mix && <li>What was recorded changes too: classes on the scriptures are {Math.round(mix.a * 100)}% of the recordings of {early} and {Math.round(mix.b * 100)}% of {late}; the rest are conversations, walks and other occasions, so subjects of conversation rise partly for that reason. <Link to={TRENDS} className="text-accent underline underline-offset-2 hover:decoration-2">Talks by kind, year by year</Link></li>}
          <li className="text-faint">Not on the time axis: {nf(out.v.units)} verses and {nf(out.b.units)} book chapters, which carry no date{out.t.units ? <>, and {nf(out.t.units)} letters</> : null}{out.l.units ? <>{out.t.units ? " and" : ", and"} {nf(out.l.units)} talks</> : null}{out.t.units || out.l.units ? " without a known year" : ""}.</li>
        </ul>
      </div>
      <div className="min-w-0">
        <h3 className="font-sans text-base font-semibold text-ink">{cap(K.many)} per year</h3>
        <p className="mb-3 mt-0.5 text-xs text-muted">Each column: the {K.many} of one year, the base of every share on this page.</p>
        <BaseChart tl={tl} kind={kind} height={wide ? 236 : 176} />
      </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ subject areas */
function AreaGroup({ tl, kind, rows, title, icon: Icon }: { tl: KgTimeline; kind: Kind; rows: Row<Area>[]; title: string; icon: LucideIcon }) {
  if (!rows.length) return null;
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 font-sans text-base font-semibold text-ink">
        <Icon aria-hidden className="size-4 text-muted" />{title}<span className="text-sm font-normal tabular-nums text-muted">{rows.length}</span>
      </h3>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {rows.map((r) => <li key={r.item.slug} className="min-w-0"><AreaPanel tl={tl} kind={kind} row={r} /></li>)}
      </ul>
    </div>
  );
}

const TH = "label whitespace-nowrap px-2 py-2 text-right font-semibold";
function AreasTable({ tl, kind }: { tl: KgTimeline; kind: Kind }) {
  const K = KIND[kind], ax = axisOf(tl), areas = areasOf(tl, kind);
  const early = spanLabel(tl, ax.early), late = spanLabel(tl, ax.late);
  const groups: [string, Row<Area>[]][] = [["Rising", areas.rose], ["Held steady", areas.steady], ["Fading", areas.fell]];
  return (
    <div className="card scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[60rem] border-collapse text-sm tabular-nums">
        <caption className="sr-only">Share of the {K.many} of each year tagged with each subject area, {spanLabel(tl, ax.idx)}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className={cn(TH, "sticky left-0 z-10 bg-surface text-left")}>Subject area</th>
            {ax.years.map((y) => <th key={y} scope="col" className={TH}>{y}</th>)}
            <th scope="col" className={TH}>{early}</th><th scope="col" className={TH}>{late}</th><th scope="col" className={TH}>Change</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line bg-raised/40">
            <th scope="row" className="sticky left-0 z-10 bg-surface px-2 py-1.5 text-left font-normal text-muted">{cap(K.many)} (the base)</th>
            {ax.idx.map((i) => <td key={i} className={cn("px-2 py-1.5 text-right", thin(tl, kind, i) ? "text-faint" : "text-muted")}>{nf(tl.parts[kind][i])}</td>)}
            <td className="px-2 py-1.5 text-right text-muted">{nf(pooled(tl.parts[kind], tl.parts[kind], ax.early).n)}</td>
            <td className="px-2 py-1.5 text-right text-muted">{nf(pooled(tl.parts[kind], tl.parts[kind], ax.late).n)}</td><td />
          </tr>
          {groups.map(([g, rows]) => rows.length > 0 && [
            <tr key={g}><th scope="colgroup" colSpan={ax.years.length + 4} className="label px-2 pb-1 pt-4 text-left">{g}</th></tr>,
            ...rows.map((r) => (
              <tr key={r.item.slug} className="border-t border-line/60 hover:bg-[var(--hover)]">
                <th scope="row" className="sticky left-0 z-10 max-w-[16rem] bg-surface px-2 py-1.5 text-left font-normal max-md:py-0">
                  <Link to={kgTo.domain(r.item.slug)} className="text-ink hover:text-accent hover:underline max-md:flex max-md:min-h-11 max-md:items-center">{labelOf(r.item.tag)}</Link>
                </th>
                {r.shares.map((v, j) => <td key={j} className="px-2 py-1.5 text-right text-ink" title={`${nf(r.item[kind][ax.idx[j]])} of ${nf(tl.parts[kind][ax.idx[j]])}`}>{v == null ? <span className="text-faint" title="too few for a share">–</span> : pct(v)}</td>)}
                <td className="px-2 py-1.5 text-right text-muted">{pct(r.early.share ?? 0)}</td>
                <td className="px-2 py-1.5 text-right text-muted">{pct(r.late.share ?? 0)}</td>
                <td className="px-2 py-1.5 text-right font-semibold text-ink">{points(r.delta)}</td>
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ concepts that rose and fell */
function MoverList({ tl, kind, title, icon: Icon, rows, ids, full, onToggle }: {
  tl: KgTimeline; kind: Kind; title: string; icon: LucideIcon; rows: Row<Concept>[]; ids: (string | null)[]; full: boolean; onToggle: (id: string) => void;
}) {
  const K = KIND[kind], ax = axisOf(tl);
  const early = spanLabel(tl, ax.early), late = spanLabel(tl, ax.late);
  return (
    <section aria-label={`${title}: the concepts whose share moved most`} className="card min-w-0 p-4 sm:p-5">
      <h3 className="h-card flex items-center gap-2"><Icon aria-hidden className="size-4 text-muted" />{title}</h3>
      <p className="mt-0.5 text-xs text-muted">Share of the {K.many} · {early} → {late} · change in points</p>
      {rows.length ? (
        <ol className="mt-2 divide-y divide-line">
          {rows.map((r, i) => {
            const c = r.item, on = ids.includes(c.id);
            return (
              <li key={c.id} className="grid grid-cols-[1.1rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2.5">
                <span className="text-xs tabular-nums text-faint">{i + 1}</span>
                <div className="min-w-0">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                    <Link to={kgTo.concept(c.id)} className="relative min-w-0 font-sans text-sm font-semibold text-ink underline-offset-4 hover:text-accent hover:underline max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-3 max-md:after:content-['']">{c.label}</Link>
                    <span className="text-xs text-faint">{human(c.type)}</span>
                  </div>
                  <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                    <Link to={kgTo.concept(c.id)} tabIndex={-1} aria-hidden title={`Open “${c.label}”`} className="relative shrink-0 max-md:after:absolute max-md:after:inset-x-0 max-md:after:-inset-y-[9px] max-md:after:content-['']"><Spark shares={r.shares} color={K.color} /></Link>
                    <span className="whitespace-nowrap text-xs tabular-nums text-muted">{pct(r.early.share ?? 0)} → {pct(r.late.share ?? 0)} <span className="text-faint">({nf(r.early.n)} → {nf(r.late.n)})</span></span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums text-ink">{points(r.delta)}</span>
                  <button type="button" aria-pressed={on} disabled={!on && full} onClick={() => onToggle(c.id)}
                    aria-label={on ? `Remove “${c.label}” from the comparison` : `Add “${c.label}” to the comparison`}
                    title={on ? "In the comparison: press to remove it" : full ? `The comparison holds ${MAX_LINES} concepts at most` : "Add to the comparison"}
                    className={cn("grid size-9 place-items-center rounded-full border transition-colors max-md:size-11 disabled:cursor-not-allowed disabled:opacity-40",
                      on ? "border-accent/50 bg-accent-soft text-accent" : "border-line text-muted hover:border-line-strong hover:text-ink")}>
                    {on ? <Check aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="py-6 text-sm text-muted">No concept {title === "Rising" ? "rose" : "fell"} enough to be listed.</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ the comparison */
function Legend({ tl, kind, lines, onRemove }: { tl: KgTimeline; kind: Kind; lines: Line[]; onRemove: (id: string) => void }) {
  const K = KIND[kind], ax = axisOf(tl);
  return (
    <ul aria-label="Concepts in the comparison" className="mt-3 flex flex-wrap gap-2">
      {lines.map((l) => (
        <li key={l.id} className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-full border border-line bg-surface py-0.5 pl-3 pr-0.5 text-sm">
          <ShapeMark shape={slotShape(l.slot)} color={slotColor(l.slot)} />
          <Link to={kgTo.concept(l.id)} className="min-w-0 truncate font-medium text-ink underline-offset-4 hover:text-accent hover:underline max-md:py-3">{l.c.label}</Link>
          <span className="shrink-0 text-xs tabular-nums text-faint" title={`Mentions in the ${K.many} of ${spanLabel(tl, ax.idx)}`}>{nf(ax.idx.reduce((s, i) => s + l.c[kind][i], 0))}</span>
          <button type="button" onClick={() => onRemove(l.id)} aria-label={`Remove “${l.c.label}” from the comparison`} title="Remove from the comparison"
            className="grid size-8 shrink-0 place-items-center rounded-full text-faint transition-colors hover:bg-[var(--hover)] hover:text-ink max-md:size-11">
            <X aria-hidden className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function CompareTable({ tl, kind, lines }: { tl: KgTimeline; kind: Kind; lines: Line[] }) {
  const K = KIND[kind], ax = axisOf(tl);
  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[36rem] border-collapse text-sm tabular-nums">
        <caption className="sr-only">Share of the {K.many} of each year that mention each concept, with the number of {K.many}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className={cn(TH, "text-left")}>Year</th>
            <th scope="col" className={TH}>{cap(K.many)}</th>
            {lines.map((l) => (
              <th key={l.id} scope="col" className={cn(TH, "normal-case tracking-normal")}>
                <span className="inline-flex items-center justify-end gap-1.5"><ShapeMark shape={slotShape(l.slot)} color={slotColor(l.slot)} size={10} /><Link to={kgTo.concept(l.id)} className="text-ink hover:text-accent max-md:inline-flex max-md:min-h-11 max-md:items-center">{l.c.label}</Link></span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ax.idx.map((i, j) => (
            <tr key={i} className="border-t border-line/60 hover:bg-[var(--hover)]">
              <th scope="row" className="px-2 py-1.5 text-left font-normal text-muted">
                <Link to={`${kgTo.asked()}?y=${tl.years[i]}`} title={`The questions asked in the talks of ${tl.years[i]}`} className="underline-offset-4 hover:text-accent hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center">{tl.years[i]}</Link>
              </th>
              <td className={cn("px-2 py-1.5 text-right", thin(tl, kind, i) ? "text-faint" : "text-muted")}>{nf(tl.parts[kind][i])}{thin(tl, kind, i) ? " · too few" : ""}</td>
              {lines.map((l) => (
                <td key={l.id} className="px-2 py-1.5 text-right text-ink">
                  {l.shares[j] == null ? <span className="text-faint">–</span> : <>{pct(l.shares[j]!)} <span className="text-xs text-faint">({nf(l.c[kind][i])})</span></>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The names among the lines that the extraction also records under other entries: each line follows one entry only. */
function Twins({ tl, lines }: { tl: KgTimeline; lines: Line[] }) {
  const many = lines.map((l) => ({ l, n: sameName(tl, l.c).length })).filter((x) => x.n > 1);
  if (!many.length) return null;
  return (
    <p className="mt-4 text-xs leading-relaxed text-faint">
      Recorded under more than one entry (the digest does not merge names; each line follows one entry):{" "}
      {many.map(({ l, n }, i) => <span key={l.id}>{i > 0 && ", "}{l.c.label} ({n} entries)</span>)}. Search the name to add another entry.
    </p>
  );
}
