import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, Orbit, RotateCcw, Search, X } from "lucide-react";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { usePlaces } from "@/lib/data";
import { fmtDate, fold, to } from "@/lib/refs";
import { useTimeLens } from "@/lib/store";
import { cn } from "@/lib/cn";
import { ForceGraph, type FGHandle, type FGLink, type FGNode } from "./ForceGraph";
import { toConstellation, useCorrespondence, useRecordingNet, yearOf, type CorrRow, type NetNode, type PeopleNet } from "./lib";

const key = (s: string, t: string) => `${s}|${t}`;
const LETTERS = "--c-letters", TALKS = "--c-lectures";
const THRESHOLDS = [2, 3, 4, 6, 10, 20];
const dual = "pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-accent [&::-moz-range-track]:bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-accent max-sm:[&::-webkit-slider-thumb]:size-6 max-sm:[&::-moz-range-thumb]:size-6 [&:focus-visible::-webkit-slider-thumb]:ring-2 [&:focus-visible::-webkit-slider-thumb]:ring-ink [&:focus-visible::-moz-range-thumb]:ring-2 [&:focus-visible::-moz-range-thumb]:ring-ink";

/** Two-thumb year scrubber with a little histogram of activity per year behind the track. */
function YearRange({ min, max, value, onChange, hist }: { min: number; max: number; value: [number, number]; onChange: (v: [number, number]) => void; hist: Map<number, number> }) {
  const [a, b] = value;
  const span = Math.max(1, max - min);
  const pct = (y: number) => ((y - min) / span) * 100;
  const top = Math.max(1, ...hist.values());
  const years = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div className="min-w-0">
      <div className="flex h-8 items-end gap-px px-2" aria-hidden>
        {years.map((y) => (
          <div key={y} className={cn("flex-1 rounded-t-[3px]", y >= a && y <= b ? "bg-accent/50" : "bg-line")} style={{ height: `${Math.max(6, ((hist.get(y) ?? 0) / top) * 100)}%` }} />
        ))}
      </div>
      <div className="relative mx-2 h-5 max-sm:h-11">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-line" />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${pct(a)}%`, right: `${100 - pct(b)}%` }} />
        <input type="range" aria-label="From year" min={min} max={max} step={1} value={a} onChange={(e) => onChange([Math.min(Number(e.target.value), b), b])} className={dual} />
        <input type="range" aria-label="To year" min={min} max={max} step={1} value={b} onChange={(e) => onChange([a, Math.max(Number(e.target.value), a)])} className={dual} />
      </div>
      <div className="flex justify-between px-1 text-[11px] tabular-nums text-faint" aria-hidden>
        {/* every year keeps its place, so each label stands under its own year; a phone writes every other one and the last */}
        {years.map((y) => <span key={y} className={cn(y !== min && y !== max && ((y - min) % 2 === 1 || max - y < 2) && "max-sm:invisible", y >= a && y <= b && "text-muted")}>{`’${String(y).slice(2)}`}</span>)}
      </div>
    </div>
  );
}

function PersonRow({ name, sub, value, max, color, onClick }: { name: string; sub?: string; value: number; max: number; color: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: `var(${color})` }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-ink group-hover:text-accent">{name}</span>
          <span className="mt-1 block h-1 overflow-hidden rounded-full bg-raised" aria-hidden><span className="block h-full rounded-full bg-muted/60" style={{ width: `${Math.max(4, (value / Math.max(1, max)) * 100)}%` }} /></span>
        </span>
        <span className="shrink-0 text-right text-xs tabular-nums text-muted">{nf(value)}{sub && <span className="block text-[11px] text-faint max-sm:text-xs">{sub}</span>}</span>
      </button>
    </li>
  );
}

function NetworkView({ net, perFile }: { net: PeopleNet; perFile: boolean }) {
  const graph = useRef<FGHandle>(null);
  const lens = useTimeLens();
  const [minW, setMinW] = useState(4);
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [local, setLocal] = useState<[number, number] | null>(null);

  const { yMin, yMax, hist, byId } = useMemo(() => {
    const hist = new Map<number, number>();
    for (const l of net.links) for (const [y, n] of Object.entries(l.years)) hist.set(Number(y), (hist.get(Number(y)) ?? 0) + n);
    const ys = [...hist.keys()];
    return { yMin: ys.length ? Math.min(...ys) : 1966, yMax: ys.length ? Math.max(...ys) : 1977, hist, byId: new Map(net.nodes.map((n) => [n.id, n])) };
  }, [net]);

  // the global time lens drives the scrubber until the reader moves it here
  useEffect(() => setLocal(null), [lens.from, lens.to]);
  const lf = yearOf(lens.from), lt = yearOf(lens.to);
  const lensOn = !!(lens.from || lens.to);
  const clampY = (y: number) => Math.min(yMax, Math.max(yMin, y));
  // the thumbs always sit on the scale; the period itself may reach beyond it (a lens on, say, 1950–60)
  const [a, b] = local ?? [clampY(lf ?? yMin), clampY(lt ?? yMax)];
  const lo = local ? (a <= yMin ? -Infinity : a) : lf ?? -Infinity;
  const hi = local ? (b >= yMax ? Infinity : b) : lt ?? Infinity;
  const full = lo <= yMin && hi >= yMax;

  const colorOf = useCallback((n: NetNode) => (n.letters > n.talks ? LETTERS : TALKS), []);
  const nodes = useMemo<FGNode[]>(() => net.nodes.map((n) => ({
    id: n.id, label: n.name, r: 4 + Math.sqrt(n.letters + n.talks) * 0.8, color: colorOf(n),
    sub: `${nf(n.letters)} letters · ${nf(n.talks)} talks`,
  })), [net, colorOf]);
  const links = useMemo<FGLink[]>(() => net.links.filter((l) => l.w >= minW).map((l) => ({ s: l.s, t: l.t, w: l.w })), [net, minW]);

  /** weights inside the chosen period (open-ended at the ends of the scale, so undated talks count when nothing is cut off) */
  const period = useMemo(() => {
    const w = new Map<string, number>();
    const degree = new Map<string, number>();
    const active = new Set<string>();
    for (const l of net.links) {
      let n = 0;
      if (full) n = l.w; else for (const [y, c] of Object.entries(l.years)) { const yy = Number(y); if (yy >= lo && yy <= hi) n += c; }
      if (!n) continue;
      w.set(key(l.s, l.t), n);
      degree.set(l.s, (degree.get(l.s) ?? 0) + n); degree.set(l.t, (degree.get(l.t) ?? 0) + n);
    }
    for (const n of net.nodes) {
      const f = yearOf(n.first) ?? -Infinity, l = yearOf(n.last) ?? Infinity;
      if (full || (f <= hi && l >= lo)) active.add(n.id);
    }
    return { w, degree, active };
  }, [net, lo, hi, full]);

  const nodeAlpha = useCallback((id: string) => (period.active.has(id) ? 1 : 0.1), [period]);
  const linkAlpha = useCallback((l: FGLink) => { const n = period.w.get(key(l.s, l.t)) ?? 0; return n ? 0.1 + 0.5 * Math.min(1, Math.sqrt(n / 40)) : 0.02; }, [period]);

  const matches = useMemo(() => {
    const f = fold(q.trim());
    return f.length < 2 ? [] : net.nodes.filter((n) => fold(n.name).includes(f)).slice(0, 8);
  }, [q, net]);
  const choose = (id: string) => { setSel(id); setQ(""); graph.current?.focus(id); };

  const person = sel ? byId.get(sel) : undefined;
  const partners = useMemo(() => {
    if (!sel) return [];
    const out: { n: NetNode; all: number; inPeriod: number }[] = [];
    for (const l of net.links) {
      if (l.s !== sel && l.t !== sel) continue;
      const o = byId.get(l.s === sel ? l.t : l.s);
      if (o) out.push({ n: o, all: l.w, inPeriod: period.w.get(key(l.s, l.t)) ?? 0 });
    }
    return out.sort((x, y) => y.inPeriod - x.inPeriod || y.all - x.all);
  }, [sel, net, byId, period]);
  const hubs = useMemo(() => [...period.degree.entries()].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([id, d]) => ({ n: byId.get(id)!, d })).filter((h) => h.n), [period, byId]);
  const shown = partners.filter((p) => full || p.inPeriod > 0).slice(0, 14);
  const fmtP = (x: number, y: number) => (x === y ? String(x) : `${x}–${String(y).slice(2)}`);
  const periodLabel = !local && lensOn ? fmtP(lf ?? Math.min(yMin, lt ?? yMin), lt ?? Math.max(yMax, lf ?? yMax)) : fmtP(a, b);

  return (
    <>
      <div className="card mb-4 grid grid-cols-1 gap-x-6 gap-y-4 p-4 lg:grid-cols-[minmax(0,260px)_minmax(0,1fr)_auto] lg:items-end">
        <div className="relative">
          <label htmlFor="net-q" className="label mb-1.5 block">Find a person</label>
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface pl-3.5 pr-1.5 focus-within:border-accent">
            <Search className="size-4 shrink-0 text-faint" aria-hidden />
            <input id="net-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Tamāla Kṛṣṇa" autoComplete="off"
              onKeyDown={(e) => { if (e.key === "Enter" && matches[0]) choose(matches[0].id); if (e.key === "Escape") setQ(""); }}
              className="h-10 w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-faint max-sm:h-11" />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="grid size-7 shrink-0 place-items-center rounded-full text-faint hover:text-ink max-sm:size-11"><X className="size-4" /></button>}
          </div>
          {q.trim().length >= 2 && (
            <ul className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-line bg-raised p-1 shadow-e3">
              {matches.length === 0 && <li className="px-3 py-2 text-sm text-muted">No one by that name in the network.</li>}
              {matches.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => choose(n.id)} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-left text-sm hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11">
                    <span className="truncate text-ink">{n.name}</span><span className="shrink-0 text-xs tabular-nums text-faint">{nf(n.letters)} letters · {nf(n.talks)} talks</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex min-h-6 flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-baseline gap-2"><span className="label">Period</span><span className="text-sm font-semibold tabular-nums text-ink">{periodLabel}</span></span>
            <span className="flex items-center gap-2 text-muted">
              {lensOn && !local && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">following the time lens</span>}
              {((lensOn && local) || (!lensOn && !full)) && <button type="button" onClick={() => setLocal(null)} className="inline-flex items-center gap-1 hover:text-accent max-sm:min-h-11"><RotateCcw className="size-3" />{lensOn ? "Back to the lens" : "All years"}</button>}
              {local && lensOn && !full && <button type="button" onClick={() => setLocal([yMin, yMax])} className="hover:text-accent max-sm:min-h-11">All years</button>}
            </span>
          </div>
          <YearRange min={yMin} max={yMax} value={[a, b]} onChange={setLocal} hist={hist} />
        </div>
        <div>
          <label htmlFor="net-w" className="label mb-1.5 block">Linked when together in</label>
          <select id="net-w" value={minW} onChange={(e) => setMinW(Number(e.target.value))} className="h-10 rounded-full border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none max-sm:h-11">
            {THRESHOLDS.map((t) => <option key={t} value={t}>{t}+ talks</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card relative overflow-hidden">
          <ForceGraph ref={graph} nodes={nodes} links={links} selectedId={sel} nodeAlpha={nodeAlpha} linkAlpha={linkAlpha} labelTop={12} labelMinR={17}
            onNodeClick={(id) => setSel((s) => (s === id ? null : id))}
            ariaLabel={`Network of ${net.nodes.length} people: circles sized by letters received plus talks spoken in, joined when two people spoke in the same recorded talks. The twelve largest circles carry their names; the panel beside the graph lists the most connected people, and “Find a person” reaches every one of them.`}
            className="h-[62vh] min-h-[420px] w-full lg:h-[70vh] lg:max-h-[780px]" />
          <div className="pointer-events-none absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted backdrop-blur">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-lectures" />Mostly in talks</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-letters" />Mostly letters</span>
            <span className="flex items-center gap-1.5"><span className="flex items-end gap-0.5"><span className="size-1.5 rounded-full bg-faint" /><span className="size-3 rounded-full bg-faint" /></span>letters + talks</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 rounded bg-muted" />spoke together</span>
          </div>
        </div>

        <aside className="card flex max-h-[70vh] min-h-0 flex-col overflow-hidden lg:max-h-[780px]" aria-live="polite">
          {person ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="border-b border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="label">Person</div>
                    <h2 className="h-card mt-0.5 truncate">{person.name}</h2>
                  </div>
                  <button type="button" aria-label="Close person panel" onClick={() => setSel(null)} className="grid size-8 shrink-0 place-items-center rounded-full text-faint hover:bg-raised hover:text-ink max-sm:size-11"><X className="size-4" /></button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-xl bg-raised/50 p-3"><dt className="text-xs text-muted">Letters received</dt><dd className="mt-0.5 font-display text-2xl font-semibold leading-none tabular-nums text-ink">{nf(person.letters)}</dd></div>
                  <div className="rounded-xl bg-raised/50 p-3"><dt className="text-xs text-muted">Talks spoken in</dt><dd className="mt-0.5 font-display text-2xl font-semibold leading-none tabular-nums text-ink">{nf(person.talks)}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-muted">In the record from {fmtDate(person.first, { year: "numeric", month: "short" })} to {fmtDate(person.last, { year: "numeric", month: "short" })}.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to={to.person(person.id)} className="btn btn-primary btn-sm max-sm:h-11">Open page<ArrowUpRight className="size-4" /></Link>
                  <Link to={toConstellation("person", person.id)} className="btn btn-sm max-sm:h-11"><Orbit className="size-4" />Constellation</Link>
                </div>
              </div>
              <div className="scrollbar-thin min-h-0 flex-1 overflow-auto p-2">
                <h3 className="label px-2 pb-1 pt-2">Most often in the same talks{full ? "" : ` · ${periodLabel}`}</h3>
                {shown.length === 0
                  ? <p className="px-2 py-3 text-sm text-muted">{partners.length ? "No shared talks in this period." : person.talks ? "No one shared two or more talks with this person." : "Known from letters only — no recorded conversations."}</p>
                  : <ul>{shown.map((p) => <PersonRow key={p.n.id} name={p.n.name} value={full ? p.all : p.inPeriod} max={full ? shown[0].all : shown[0].inPeriod} color={colorOf(p.n)} sub="talks" onClick={() => choose(p.n.id)} />)}</ul>}
              </div>
            </div>
          ) : (
            <div className="scrollbar-thin min-h-0 flex-1 overflow-auto p-4">
              <h2 className="h-card">Who was in the room</h2>
              <p className="mt-2 text-sm text-muted">
                {nf(net.nodes.length)} people who appear at least three times in the letters and conversations. A line joins two people who spoke in the same recorded talks; {nf(links.length)} such ties are drawn. Correspondents who were never recorded in conversation drift at the rim.
              </p>
              <p className="mt-2 text-xs text-faint">
                {perFile
                  ? "Talks are counted per transcript file here; a recording that is kept in two files counts twice."
                  : "A recording that the archive keeps in two transcript files counts once, with the speakers of either file."}
              </p>
              <p className="mt-2 text-sm text-muted">Select a circle for that person’s details. To zoom, use the buttons, pinch, or hold Ctrl (⌘ on a Mac) while scrolling; drag the background to move the picture and a circle to pull the web. On a touch screen, two fingers move and zoom.</p>
              <h3 className="label mb-1 mt-5 px-2">Most connected · {periodLabel}</h3>
              {hubs.length === 0 ? <p className="px-2 text-sm text-muted">No shared conversations in this period.</p>
                : <ul>{hubs.map((h) => <PersonRow key={h.n.id} name={h.n.name} value={h.d} max={hubs[0].d} color={colorOf(h.n)} sub="shared" onClick={() => choose(h.n.id)} />)}</ul>}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- correspondence heat-strip */
type Tip = { x: number; y: number; name: string; year: number; n: number } | null;
/** Letters to one person in one year, in five steps (the most in the index is 49). The lightest step is 40 % of the letters colour. */
const HEAT: { from: number; label: string; pct: number }[] = [
  { from: 1, label: "1", pct: 40 }, { from: 2, label: "2–4", pct: 54 }, { from: 5, label: "5–9", pct: 68 }, { from: 10, label: "10–19", pct: 84 }, { from: 20, label: "20 or more", pct: 100 },
];
const heatOf = (n: number) => { let p = HEAT[0].pct; for (const h of HEAT) if (n >= h.from) p = h.pct; return `color-mix(in oklab, var(--c-letters) ${p}%, var(--raised))`; };

const StripRow = memo(function StripRow({ row, rank, years, lo, hi, place, onTip, onOpen }: {
  row: CorrRow; rank: number; years: number[]; lo: number; hi: number; place?: string;
  onTip: (t: Tip) => void; onOpen: (slug: string) => void;
}) {
  return (
    <tr className="group cursor-pointer" onClick={() => onOpen(row.slug)}>
      <th scope="row" className="py-0.5 pr-2 text-left font-normal">
        <div className="flex items-baseline gap-2 max-sm:items-center">
          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-faint">{rank}</span>
          <span className="min-w-0">
            <Link to={to.person(row.slug)} onClick={(e) => e.stopPropagation()} className="block truncate text-sm text-ink hover:text-accent group-hover:text-accent max-sm:flex max-sm:min-h-11 max-sm:items-center">{row.name}</Link>
            {place && <span className="hidden truncate text-xs text-faint lg:block">mostly from {place}</span>}
          </span>
        </div>
      </th>
      {years.map((y) => {
        const n = row.byYear[String(y)] ?? 0;
        const inside = y >= lo && y <= hi;
        return (
          <td key={y} className="p-0">
            <div
              onMouseEnter={(e) => { const r = e.currentTarget.getBoundingClientRect(); onTip({ x: r.left + r.width / 2, y: r.top, name: row.name, year: y, n }); }}
              onMouseLeave={() => onTip(null)}
              className={cn("h-6 rounded-[4px] transition-opacity max-sm:h-11", !n && "bg-raised/50", !inside && "opacity-25")}
              style={n ? { background: heatOf(n) } : undefined}
            />
            <span className="sr-only">{n} in {y}</span>
          </td>
        );
      })}
      <td className="py-0.5 pl-2 text-right text-sm tabular-nums text-muted">{nf(row.total)}</td>
    </tr>
  );
});

function CorrespondenceStrip({ rows }: { rows: CorrRow[] }) {
  const navigate = useNavigate();
  const lens = useTimeLens();
  const places = usePlaces();
  const [sort, setSort] = useState<"total" | "first">("total");
  const [tip, setTip] = useState<Tip>(null);
  const years = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const r of rows) for (const y of Object.keys(r.byYear)) { lo = Math.min(lo, Number(y)); hi = Math.max(hi, Number(y)); }
    return lo <= hi ? Array.from({ length: hi - lo + 1 }, (_, i) => lo + i) : [];
  }, [rows]);
  const placeName = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p.name])), [places.data]);
  const sorted = useMemo(() => {
    const r = [...rows];
    if (sort === "first") r.sort((x, y) => (x.first ?? "9999").localeCompare(y.first ?? "9999") || y.total - x.total);
    else r.sort((x, y) => y.total - x.total || x.name.localeCompare(y.name));
    return r;
  }, [rows, sort]);
  const lo = yearOf(lens.from) ?? -Infinity, hi = yearOf(lens.to) ?? Infinity;
  const open = useCallback((slug: string) => navigate(to.person(slug)), [navigate]);
  const loose = rows.reduce((s, r) => s + r.undated, 0);

  return (
    <section className="mt-14" aria-labelledby="corr-h">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="corr-h" className="h-section">Who was written to, when, and how often</h2>
          <p className="mt-2 max-w-3xl text-muted">The {rows.length} people who received the most letters. Each cell is one year; the deeper the colour, the more letters that year.</p>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-line bg-surface p-1" role="group" aria-label="Sort recipients">
          <button type="button" aria-pressed={sort === "total"} onClick={() => setSort("total")} className={cn("tab max-sm:min-h-11", sort === "total" && "is-active")}>Most letters</button>
          <button type="button" aria-pressed={sort === "first"} onClick={() => setSort("first")} className={cn("tab max-sm:min-h-11", sort === "first" && "is-active")}>First letter</button>
        </div>
      </div>
      <div className="card p-3 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
          <span className="label">Letters in a year</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-raised/50 ring-1 ring-inset ring-line" aria-hidden />none</span>
          {HEAT.map((h) => <span key={h.from} className="flex items-center gap-1.5 tabular-nums"><span className="size-3 rounded-[3px]" style={{ background: heatOf(h.from) }} aria-hidden />{h.label}</span>)}
          {(lens.from || lens.to) && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">years outside the time lens are dimmed</span>}
        </div>
        <table className="w-full table-fixed border-separate border-spacing-x-0.5 border-spacing-y-0.5">
          <caption className="sr-only">Letters per year to the {rows.length} most written-to people</caption>
          <thead>
            <tr className="text-xs text-faint">
              <th scope="col" className="w-[36%] pb-1 text-left font-normal sm:w-56">Recipient</th>
              {years.map((y) => <th key={y} scope="col" className="pb-1 text-center font-normal tabular-nums"><span className="sm:hidden">{String(y).slice(2)}</span><span className="hidden sm:inline">{y}</span></th>)}
              <th scope="col" className="w-11 pb-1 text-right font-normal">Total</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r, i) => <StripRow key={r.slug} row={r} rank={i + 1} years={years} lo={lo} hi={hi} place={r.places[0] ? placeName.get(r.places[0][0]) : undefined} onTip={setTip} onOpen={open} />)}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-faint">
          A letter addressed to several of these people counts in the row of each.
          {loose > 0 && <> The totals include the letters without a full date ({nf(loose)} across these rows); those stand in no year.</>}
        </p>
      </div>
      {tip && (
        <div role="presentation" className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-e2" style={{ left: tip.x, top: tip.y - 6 }}>
          <div className="font-medium text-ink">{tip.name} · {tip.year}</div>
          <div className="tabular-nums text-muted">{tip.n === 0 ? "No letters" : `${tip.n} letter${tip.n === 1 ? "" : "s"}`}</div>
        </div>
      )}
    </section>
  );
}

export default function NetworkPage() {
  const net = useRecordingNet();
  const corr = useCorrespondence();
  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "People", to: to.people() }, { label: "Network" }]}
        eyebrow="People"
        title="Correspondence & conversation network"
        lede="The circle around Śrīla Prabhupāda, drawn from the record itself: who spoke in the same conversations, who received letters, and how both changed from year to year."
        actions={<Link to={toConstellation()} className="btn max-sm:h-11"><Orbit className="size-4" />Constellation</Link>}
      />
      {net.isLoading ? <Loading label="Drawing the network…" /> : net.error || !net.data ? <ErrorState error={net.error ?? "The network index has not been generated yet (run scripts/build_graph.py)."} /> : <NetworkView net={net.data} perFile={net.perFile} />}
      {corr.data && corr.data.length > 0 && <CorrespondenceStrip rows={corr.data} />}
      {corr.error != null && !corr.isLoading && <div className="mt-10"><ErrorState error={corr.error} /></div>}
    </Page>
  );
}
