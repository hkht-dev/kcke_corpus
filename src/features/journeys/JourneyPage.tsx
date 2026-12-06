/* /journeys/:slug — one guided journey: what it covers, where it goes on the map, and the itinerary as a winding
   path of stops. The itinerary is virtualised against the window, so a journey of thousands of stops stays light. */
import { Component, Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Link, useLocation, useNavigationType, useParams, useSearchParams } from "react-router-dom";
import { useWindowVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, Check, Clock, LocateFixed, MapPin, Play, RotateCcw, Undo2 } from "lucide-react";
import { ErrorState, Loading, Page, PageHeader } from "@/components/ui";
import { usePlaces } from "@/lib/data";
import { to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { fmtDay, fmtDuration, fmtPart, fmtRange, isUnitSection, nf, pl, readMinutes, sparkOf, withJourney, type Journey, type Section, type Stop } from "./definitions";
import { progressOf, useProgress, useVisited, type Entry } from "./progress";
import { useJourneys } from "./useJourneys";
import { GROUPS, KIND, KindBadge, KindLegend, ProgressRing, Spark } from "./parts";

/** How long "Undo" stays on screen after the progress of a journey was cleared. */
const UNDO_MS = 9000;
/** The row heights measured on the reader's last visit to each journey in this session, with the window width they
    belong to. Coming back from a stop with the browser's Back button, the itinerary is laid out as it was, so the
    position the router restores is the stop the reader left from (with estimated heights alone it was several stops off). */
const measuredRows = new Map<string, { width: number; items: VirtualItem[] }>();
const NO_ROWS: VirtualItem[] = [];
/** History entries whose ?at= stop the page has brought into view: Back and Forward to them keep the reader's own place. */
const atShown = new Set<string>();
/** ?at=<yyyy-mm-dd>: the stop of that day, else the first one after it (the earliest later date; on a tie the first in the
    itinerary). -1 for anything that is not a real day, or a day after the last dated stop: the page opens at its start. */
function stopAt(j: Journey, day: string | null): number {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return -1;
  const [y, m, d] = day.split("-").map(Number);
  if (!new Date(Date.UTC(y, m - 1, d)).toISOString().startsWith(day)) return -1;
  let at = -1;
  j.stops.forEach((s, i) => { if (s.date && s.date >= day && (at < 0 || s.date < j.stops[at].date!)) at = i; });
  return at;
}

/* ---------- the shared 2D map, owned by another feature: loaded lazily and optional ---------- */
interface MapPlace { lat: number; lng: number; weight: number; label?: string; slug?: string }
interface MapProps {
  places: MapPlace[]; height?: number;
  legs?: { a: [number, number]; b: [number, number]; hot?: boolean }[]; labels?: number; unit?: string | readonly [one: string, many: string];
  activeSlug?: string | null; center?: { lat: number; lng: number } | null; ariaLabel?: string; className?: string;
}
const MiniMap = lazy(async () => {
  const m = (await import("@/features/timeplace/MiniMap")) as { MiniMap?: unknown; default?: unknown };
  return { default: (m.MiniMap ?? m.default) as ComponentType<MapProps> };
});
class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function JourneyPage() {
  const { slug = "" } = useParams();
  const { bySlug, list, pending, error } = useJourneys();
  if (pending) return <Page wide><Loading label="Loading the journey…" /></Page>;
  const j = bySlug.get(slug);
  if (!j) {
    return (
      <Page wide>
        <PageHeader crumbs={[{ label: "Journeys", to: to.journeys() }, { label: "Not found" }]} title="Journey not found" lede="No journey with this address can be built from the current indexes." />
        {error ? <ErrorState error={error} /> : null}
        <Link to={to.journeys()} className="btn btn-primary mt-4 max-sm:h-11"><ArrowLeft className="size-4" />All journeys</Link>
      </Page>
    );
  }
  return <JourneyView key={j.slug} j={j} list={list} />;
}

type Row = { t: "h"; si: number } | { t: "s"; i: number; label?: string };
const MAX_LEGS = 240;

function JourneyView({ j, list }: { j: Journey; list: Journey[] }) {
  const reduce = useReducedMotion();
  const visited = useVisited(j.slug);
  const toggle = useProgress((s) => s.toggle);
  const reset = useProgress((s) => s.reset);
  const restore = useProgress((s) => s.restore);
  // Reset clears at once and offers Undo for a few seconds (the pattern of the saved items), instead of the browser's own question box.
  const [cleared, setCleared] = useState<Entry | null>(null);
  useEffect(() => { if (!cleared) return; const t = window.setTimeout(() => setCleared(null), UNDO_MS); return () => window.clearTimeout(t); }, [cleared]);
  const clearProgress = () => { const e = useProgress.getState().p[j.slug]; if (!e) return; reset(j.slug); setCleared(e); };
  const places = usePlaces().data;
  const { done, total, next, ratio } = useMemo(() => progressOf(j, visited), [j, visited]);
  const complete = total > 0 && done >= total;
  const spark = sparkOf(j);
  const group = GROUPS.find((g) => g.key === j.group);

  /* ---------- rows of the itinerary: section headings and stops ---------- */
  const { rows, rowOfStop, rowOfSection, headless } = useMemo(() => {
    const rows: Row[] = []; const rowOfStop = new Array<number>(j.stops.length).fill(0); const rowOfSection: number[] = [];
    // When every section holds a single stop (a chapter a day), the heading moves onto the card.
    const headless = j.sections.length > 0 && j.sections.every((s) => s.count === 1);
    if (!j.sections.length) j.stops.forEach((_, i) => { rowOfStop[i] = rows.length; rows.push({ t: "s", i }); });
    else j.sections.forEach((sec, si) => {
      rowOfSection[si] = rows.length;
      if (!headless) rows.push({ t: "h", si });
      for (let i = sec.start; i < sec.start + sec.count; i++) { rowOfStop[i] = rows.length; rows.push({ t: "s", i, label: headless ? sec.label : undefined }); }
    });
    return { rows, rowOfStop, rowOfSection, headless };
  }, [j]);
  const sectionStats = useMemo(() => j.sections.map((sec) => {
    let d = 0; let words = 0;
    for (let i = sec.start; i < sec.start + sec.count; i++) { const s = j.stops[i]; if (visited.has(s.id)) d++; words += s.words ?? 0; }
    return { done: d, words };
  }), [j, visited]);
  const units = useMemo(() => { const u = j.sections.filter(isUnitSection); return { n: u.length, each: u.length ? Math.round(u.reduce((n, s) => n + s.count, 0) / u.length) : 0 }; }, [j]);
  const wordsLeft = useMemo(() => j.stops.reduce((w, s) => w + (visited.has(s.id) ? 0 : s.words ?? 0), 0), [j, visited]);

  /* ---------- window virtualiser ---------- */
  const listRef = useRef<HTMLDivElement>(null);
  const aboveRef = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  const [knownRows] = useState(() => { const m = measuredRows.get(j.slug); return m && m.width === window.innerWidth ? m.items : NO_ROWS; });
  useLayoutEffect(() => {
    const el = listRef.current; if (!el) return;
    const update = () => setMargin(Math.round(el.getBoundingClientRect().top + window.scrollY));
    update();
    // Everything above the list (map, chart, section chips) changes height as it loads; the list must know where it starts.
    const ro = new ResizeObserver(update); if (aboveRef.current) ro.observe(aboveRef.current);
    window.addEventListener("resize", update);
    return () => { ro.disconnect(); window.removeEventListener("resize", update); };
  }, []);
  const virt = useWindowVirtualizer({
    // The list starts from the top of the page. Left to itself it takes the window's position at its first render —
    // still that of the page the reader comes from (far down the gallery, or the end of the neighbouring journey) —
    // and writes it back after the router has scrolled to the top, so the journey opened in the middle of its itinerary.
    // Coming back with the browser's Back button, the router restores the saved position after this.
    initialOffset: 0, initialMeasurementsCache: knownRows,
    count: rows.length, overscan: 8, scrollMargin: margin, scrollPaddingStart: 76,
    estimateSize: (i) => { const r = rows[i]; return r.t === "h" ? 84 : j.stops[r.i].snippet ? 156 : 118; },
    getItemKey: (i) => { const r = rows[i]; return r.t === "h" ? `h${r.si}` : j.stops[r.i].id; },
    // The site sets `scroll-behavior: smooth` on <html>; jumps and measurement corrections of the list must not animate.
    scrollToFn: (offset, { adjustments = 0 }) => window.scrollTo({ top: offset + adjustments, behavior: "instant" }),
  });
  useEffect(() => () => { measuredRows.set(j.slug, { width: window.innerWidth, items: virt.takeSnapshot() }); }, [j.slug, virt]);
  const scrollToRow = useCallback((row: number) => virt.scrollToIndex(row, { align: "start" }), [virt]);
  const onToggle = useCallback((id: string) => toggle(j.slug, id), [toggle, j.slug]);

  /* ---------- ?at=<yyyy-mm-dd>: the stop of that day (or the first after it) is marked as the current step and brought
     into view when the reader arrives by a link — not on Back, Forward or a reload, which return to the reader's own
     place. Until the reader scrolls, taps or presses a key it is kept in view while the parts above the list load. ---------- */
  const [sp] = useSearchParams(); const loc = useLocation(); const how = useNavigationType();
  const atDay = sp.get("at");
  const atStop = useMemo(() => stopAt(j, atDay), [j, atDay]);
  const arrival = useRef<{ key: string; live: boolean } | null>(null);
  useEffect(() => {
    if (atStop < 0) return;
    if (arrival.current?.key !== loc.key) {
      const opened = (performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
      arrival.current = { key: loc.key, live: how !== "POP" || (!atShown.has(loc.key) && (opened === undefined || opened === "navigate")) };
      atShown.add(loc.key);
    }
    if (arrival.current.live) scrollToRow(rowOfStop[atStop]);
  }, [atStop, margin, loc.key, how, rowOfStop, scrollToRow]);
  useEffect(() => {
    const own = () => { if (arrival.current) arrival.current.live = false; };
    const by = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    for (const e of by) window.addEventListener(e, own, { passive: true });
    return () => { for (const e of by) window.removeEventListener(e, own); };
  }, []);

  /* ---------- map: places of the stops, and the route between consecutive places on dated paths ---------- */
  const map = useMemo(() => {
    const n = new Map<string, number>(); for (const s of j.stops) if (s.placeSlug) n.set(s.placeSlug, (n.get(s.placeSlug) ?? 0) + 1);
    const known = new Map((places ?? []).map((p) => [p.slug, p]));
    const pts: (MapPlace & { slug: string; label: string })[] = [];
    for (const [slug, weight] of n) { const p = known.get(slug); if (p && p.lat != null && p.lng != null) pts.push({ lat: p.lat, lng: p.lng, weight, label: p.name, slug }); }
    pts.sort((a, b) => b.weight - a.weight);
    const legs: NonNullable<MapProps["legs"]> = [];
    if (j.chrono && pts.length > 1) {
      const at = new Map(pts.map((p) => [p.slug, p])); const seen = new Set<string>(); let prev: string | null = null;
      for (const s of j.stops) {
        if (!s.placeSlug || !at.has(s.placeSlug) || s.placeSlug === prev) continue;
        if (prev) { const key = prev < s.placeSlug ? `${prev}|${s.placeSlug}` : `${s.placeSlug}|${prev}`; if (!seen.has(key) && legs.length < MAX_LEGS) { seen.add(key); const a = at.get(prev)!, b = at.get(s.placeSlug)!; legs.push({ a: [a.lng, a.lat], b: [b.lng, b.lat] }); } }
        prev = s.placeSlug;
      }
    }
    return { pts, legs, named: n.size };
  }, [j, places]);
  const single = map.pts.length === 1 ? map.pts[0] : null;

  const nextStop = next >= 0 ? j.stops[next] : undefined;
  const cta = complete || !nextStop
    ? { href: withJourney(j.stops[0].href, j.slug, 1), label: "Read again from the first stop" }
    : { href: withJourney(nextStop.href, j.slug, next + 1), label: done ? `Continue at stop ${nf(next + 1)}` : "Start the journey" };

  const siblings = useMemo(() => list.filter((x) => x.group === j.group && x.family === j.family), [list, j]);
  const at = siblings.indexOf(j); const before = at > 0 ? siblings[at - 1] : undefined; const after = at >= 0 && at < siblings.length - 1 ? siblings[at + 1] : undefined;

  const chart = spark ? (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="label">{spark.mode === "words" ? "Words" : "Stops"} per {spark.unit}</h2>
        <KindLegend j={j} />
      </div>
      <Spark data={spark} height={76} legend={false} onPick={(b) => { if (b.first >= 0) scrollToRow(rowOfStop[b.first]); }} />
    </div>
  ) : null;

  return (
    <Page wide>
      <div ref={aboveRef}>
      <PageHeader crumbs={[{ label: "Journeys", to: to.journeys() }, ...(group ? [{ label: group.label, to: to.journeys() }] : []), { label: j.title }]}
        eyebrow={j.family} title={j.title} lede={j.blurb}
        // back to what the path is about, where the site shows it: the place, the year on the timeline, the verse, the book…
        actions={j.subject ? <Link to={j.subject.href} className="btn max-sm:h-11"><ArrowUpRight aria-hidden className="size-4" />{j.subject.label}</Link> : undefined} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* progress, call to action, facts */}
        <section aria-label="Progress" className={cn("card flex flex-col gap-5 p-5 sm:p-6", map.pts.length || chart ? "lg:col-span-5" : "lg:col-span-12", complete && "border-accent/50")}>
          <div className="flex items-center gap-4">
            <motion.div key={complete ? "complete" : "going"} initial={reduce ? false : { scale: 0.86 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }}>
              <ProgressRing value={ratio} size={84} stroke={7} label={complete ? "Journey complete" : `${done} of ${total} stops visited`} />
            </motion.div>
            <div className="min-w-0">
              <div className="font-display text-2xl font-semibold leading-tight text-ink">{complete ? "Journey complete" : done ? <><span className="tabular-nums">{nf(done)}</span> of <span className="tabular-nums">{nf(total)}</span> stops</> : <><span className="tabular-nums">{nf(total)}</span> stops ahead</>}</div>
              <div className="mt-0.5 text-sm text-muted">
                {complete ? `Every one of the ${nf(total)} stops is marked as visited.`
                  : wordsLeft > 0 ? `${fmtDuration(wordsLeft)} of reading ${done ? "left" : "in all"}, at 200 words a minute.`
                    : `${pl(total - done, "stop")} to go.`}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={cta.href} className="btn btn-primary h-11 pl-4 pr-5">
              <Play aria-hidden className="size-4" />{cta.label}
            </Link>
            {!complete && next >= 0 && (
              <button type="button" onClick={() => scrollToRow(rowOfStop[next])} className="btn h-11">
                <LocateFixed aria-hidden className="size-4" />Show in itinerary
              </button>
            )}
            {done > 0 && (
              <button type="button" onClick={clearProgress} title="Clear your progress on this journey (you can undo it)" className="btn btn-ghost h-11 px-3">
                <RotateCcw aria-hidden className="size-4" />Reset
              </button>
            )}
          </div>
          {cleared && (
            <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-raised/60 px-3 py-2 text-sm text-muted">
              <span className="min-w-0 flex-1">Progress on this journey cleared ({pl(progressOf(j, cleared.v).done, "stop")}).</span>
              <button type="button" className="btn btn-sm max-sm:h-11" onClick={() => { restore(j.slug, cleared); setCleared(null); }}><Undo2 aria-hidden className="size-4" />Undo</button>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-line pt-5 text-sm">
            <Fact label="Stops" value={nf(total)} sub={<KindLegend j={j} />} wide />
            {j.words > 0 && <Fact label="Reading time" value={fmtDuration(j.words)} sub={`${nf(j.words)} words at 200 a minute`} />}
            {units.n > 1 && <Fact label={`${j.unit[0].toUpperCase()}${j.unit.slice(1)}s`} value={nf(units.n)} sub={units.each > 1 ? `${nf(units.each)} stops each on average` : undefined} />}
            {j.first && j.last && <Fact label="Dates" value={fmtRange(j.first, j.last)} wide />}
            {map.named > 0 && <Fact label="Places" value={nf(map.named)} sub={map.pts.length < map.named ? `${nf(map.pts.length)} on the map` : undefined} />}
          </dl>
          {j.note && <p className="text-xs leading-relaxed text-faint"><span className="font-semibold text-muted">How this path is built. </span>{j.note}</p>}
        </section>

        {/* map and the shape of the journey */}
        {(map.pts.length > 0 || chart) && (
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
        {map.pts.length > 0 && (
          <section aria-label="Places on this journey" className="card flex min-w-0 flex-col overflow-hidden">
            <Boundary fallback={<div className="grid h-40 place-items-center px-6 text-center text-sm text-faint">The map is not available right now. The places are listed below.</div>}>
              <Suspense fallback={<div className="grid h-[300px] place-items-center text-sm text-faint">Loading the map…</div>}>
                <MiniMap places={map.pts} height={300} legs={map.legs} labels={single ? 1 : 4} unit={["stop", "stops"]} activeSlug={single?.slug ?? null}
                  center={single ? { lat: single.lat, lng: single.lng } : null} ariaLabel={`Map of the places on “${j.title}”`} />
              </Suspense>
            </Boundary>
            <ul className="scrollbar-thin flex gap-1.5 overflow-x-auto border-t border-line p-3">
              {map.pts.slice(0, 14).map((p) => (
                <li key={p.slug} className="shrink-0">
                  <Link to={to.place(p.slug)} className="chip whitespace-nowrap hover:border-accent/50 hover:text-ink max-sm:min-h-11 max-sm:px-3"><MapPin aria-hidden className="size-3" />{p.label}<span className="tabular-nums text-faint">{nf(p.weight)}</span></Link>
                </li>
              ))}
              {map.pts.length > 14 && <li className="chip shrink-0 whitespace-nowrap">+{nf(map.pts.length - 14)} more</li>}
            </ul>
          </section>
        )}
        {chart && <section aria-label="Shape of the journey" className="card flex flex-1 flex-col justify-center p-5 sm:p-6">{chart}</section>}
        </div>
        )}
      </div>

      {/* itinerary */}
      <div className="mb-4 mt-10 flex flex-wrap items-end justify-between gap-3">
        <h2 className="h-section">Itinerary</h2>
        <p className="text-sm text-muted">Tick a stop on the path to mark it as visited.</p>
      </div>
      {!headless && j.sections.length > 1 && (
        <nav aria-label="Jump to a section" className="scrollbar-thin -mx-4 mb-2 flex gap-1.5 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
          {j.sections.map((sec, si) => {
            const full = sectionStats[si].done >= sec.count;
            return (
              <button key={si} type="button" onClick={() => scrollToRow(rowOfSection[si])} title={sec.sub}
                className={cn("chip h-8 shrink-0 whitespace-nowrap hover:border-accent/50 hover:text-ink max-sm:h-11 max-sm:px-3", full && "border-accent/50 bg-accent-soft text-ink")}>
                {full && <Check aria-hidden className="size-3 text-accent" strokeWidth={3} />}{sec.label}<span className="tabular-nums text-faint">{nf(sec.count)}</span>
              </button>
            );
          })}
        </nav>
      )}
      </div>

      <div ref={listRef} className="relative" style={{ height: virt.getTotalSize() }}>
        {virt.getVirtualItems().map((v) => {
          const row = rows[v.index];
          return (
            <div key={v.key} data-index={v.index} ref={virt.measureElement} className="absolute left-0 top-0 w-full" style={{ transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
              {row.t === "h"
                ? <SectionRow sec={j.sections[row.si]} stats={sectionStats[row.si]} first={v.index === 0} lit={visited.has(j.stops[j.sections[row.si].start].id)} />
                : <StopRow stop={j.stops[row.i]} n={row.i + 1} slug={j.slug} label={row.label} visited={visited.has(j.stops[row.i].id)} isNext={row.i === next && !complete}
                    first={v.index === 0} last={v.index === rows.length - 1} onToggle={onToggle} at={row.i === atStop && atDay ? atDay : undefined} />}
            </div>
          );
        })}
      </div>

      {complete && (
        <motion.section aria-label="Journey complete" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="card mt-6 flex flex-wrap items-center gap-4 border-accent/50 bg-accent-soft/40 p-5 sm:p-6">
          <ProgressRing value={1} size={56} stroke={5} label="Journey complete" />
          <div className="min-w-0 flex-1">
            <div className="font-display text-xl font-semibold text-ink">You have walked this whole path</div>
            <p className="text-sm text-muted">{pl(total, "stop")}{j.words > 0 ? ` · ${fmtDuration(j.words)} of reading` : ""}{j.first && j.last ? ` · ${fmtRange(j.first, j.last)}` : ""}</p>
          </div>
          <Link to={to.journeys()} className="btn max-sm:h-11">Choose another journey<ArrowRight aria-hidden className="size-4" /></Link>
        </motion.section>
      )}

      {(before || after) && (
        <nav aria-label="Neighbouring journeys" className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {before ? <Neighbour j={before} dir="prev" /> : <span className="hidden sm:block" />}
          {after && <Neighbour j={after} dir="next" />}
        </nav>
      )}
    </Page>
  );
}

function Fact({ label, value, sub, wide }: { label: string; value: ReactNode; sub?: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("min-w-0", wide && "col-span-2")}>
      <dt className="label">{label}</dt>
      <dd className="mt-0.5 font-display text-xl font-semibold tabular-nums text-ink">{value}</dd>
      {sub && <dd className="mt-1 text-xs text-muted">{sub}</dd>}
    </div>
  );
}

function Neighbour({ j, dir }: { j: Journey; dir: "prev" | "next" }) {
  return (
    <Link to={to.journey(j.slug)} className={cn("card group flex items-center gap-3 p-4 transition-colors hover:border-accent/60 focus-visible:border-accent", dir === "next" && "sm:flex-row-reverse sm:text-right")}>
      {dir === "prev" ? <ArrowLeft aria-hidden className="size-4 shrink-0 text-faint group-hover:text-accent" /> : <ArrowRight aria-hidden className="size-4 shrink-0 text-faint group-hover:text-accent" />}
      <span className="min-w-0">
        <span className="label block">{dir === "prev" ? "Previous" : "Next"} · {j.family}</span>
        <span className="block truncate font-display text-lg font-semibold text-ink group-hover:text-accent">{j.title}</span>
      </span>
    </Link>
  );
}

/* ---------- the path ----------
   Each row draws its own piece of the path in a 64×100 box stretched to the row: it enters and leaves at the centre
   with a vertical tangent and swings out to the stop's node, so consecutive rows of any height join smoothly. */
const RAIL = "relative w-14 shrink-0 sm:w-20";
const pathProps = { fill: "none", strokeWidth: 3, strokeLinecap: "round" as const, vectorEffect: "non-scaling-stroke" as const };

function SectionRow({ sec, stats, first, lit }: { sec: Section; stats: { done: number; words: number }; first: boolean; lit: boolean }) {
  const full = stats.done >= sec.count;
  return (
    <div className="flex items-stretch gap-2 sm:gap-4">
      <div className={RAIL} aria-hidden>
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 64 100" preserveAspectRatio="none">
          <path d={first ? "M32,50 L32,100" : "M32,0 L32,100"} stroke={lit ? "var(--accent)" : "var(--line)"} strokeDasharray={lit ? undefined : "1 7"} {...pathProps} />
        </svg>
        <span className={cn("absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2", full ? "border-accent bg-accent" : lit ? "border-accent bg-bg" : "border-line bg-bg")} />
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5 pb-4 pt-7">
        <h3 className="h-card">{sec.label}</h3>
        {sec.sub && <span className="min-w-0 text-sm text-muted">{sec.sub}</span>}
        <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-xs tabular-nums text-faint">
          {full && <Check aria-hidden className="size-3.5 text-accent" strokeWidth={3} />}
          {nf(stats.done)}/{nf(sec.count)} visited{stats.words > 0 ? ` · ${fmtDuration(stats.words)}` : ""}
        </span>
      </div>
    </div>
  );
}

const StopRow = memo(function StopRow({ stop, n, slug, label, visited, isNext, first, last, onToggle, at }: {
  stop: Stop; n: number; slug: string; label?: string; visited: boolean; isNext: boolean; first: boolean; last: boolean; onToggle: (id: string) => void;
  /** the day of ?at=, on the stop the page was opened at */ at?: string;
}) {
  const x = n % 2 ? 21 : 43;                     // the path swings left and right of the centre line (32)
  const k = KIND[stop.kind];
  const stroke = visited ? "var(--accent)" : "var(--line)";
  const dash = visited ? undefined : "1 7";
  return (
    <div className="flex items-stretch gap-2 sm:gap-4">
      <div className={RAIL}>
        <svg aria-hidden className="absolute inset-0 h-full w-full" viewBox="0 0 64 100" preserveAspectRatio="none">
          {!first && <path d={`M32,0 C32,24 ${x},22 ${x},50`} stroke={stroke} strokeDasharray={dash} {...pathProps} />}
          {!last && <path d={`M${x},50 C${x},78 32,76 32,100`} stroke={stroke} strokeDasharray={dash} {...pathProps} />}
        </svg>
        <button type="button" role="checkbox" aria-checked={visited} onClick={() => onToggle(stop.id)}
          aria-label={`${visited ? "Visited" : "Not visited"}: stop ${n}, ${stop.title}`} title={visited ? "Visited — click to unmark" : "Mark as visited"}
          style={{ left: `${(x / 64) * 100}%` }}
          className={cn("group/node absolute top-1/2 grid size-8 after:absolute after:-inset-1.5 after:rounded-full after:content-[''] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 outline-none transition-[transform,background-color,border-color] duration-200 hover:scale-110 focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg sm:size-9",
            visited ? "border-accent bg-accent text-accent-ink" : isNext ? "border-accent bg-surface text-accent" : "border-line bg-surface text-faint hover:border-accent hover:text-accent")}>
          {isNext && !visited && <span aria-hidden className="absolute -inset-1.5 animate-ping rounded-full border border-accent/50 [animation-duration:2.4s]" />}
          {visited ? <Check className="size-4" strokeWidth={3} /> : <><k.Icon className="size-4 group-hover/node:hidden" /><Check className="hidden size-4 group-hover/node:block" strokeWidth={3} /></>}
        </button>
      </div>
      <div className="min-w-0 flex-1 pb-3">
        <article className={cn("card group relative p-4 transition-[border-color,box-shadow,background-color] hover:border-accent/60 hover:shadow-md sm:px-5",
          visited && "bg-raised/50", isNext && !visited && "border-accent/60 ring-4 ring-accent-soft", at && "border-accent bg-accent-soft/30")}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <KindBadge stop={stop} />
            {label && <span className="label">{label}</span>}
            {at && <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent"><LocateFixed aria-hidden className="size-3" />From {fmtDay(at)}</span>}
            {isNext && !visited && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">Next stop</span>}
            {visited && <span className="inline-flex items-center gap-1 text-xs font-medium text-muted"><Check aria-hidden className="size-3 text-accent" strokeWidth={3} />Visited</span>}
            <span className="ml-auto text-xs tabular-nums text-faint" aria-hidden>{nf(n)}</span>
          </div>
          <h4 className="mt-1.5 font-sans text-base font-semibold leading-snug text-ink">
            <Link to={withJourney(stop.href, slug, n)} aria-current={at ? "step" : undefined} className="outline-none after:absolute after:inset-0 after:rounded-2xl group-hover:text-accent focus-visible:after:ring-2 focus-visible:after:ring-accent/60">{stop.title}</Link>
          </h4>
          {stop.snippet && <p className="mt-1 line-clamp-2 font-serif text-[15px] leading-relaxed text-muted">{stop.snippet.replace(/\*+/g, "")}</p>}
          {(stop.date || stop.datePart || stop.place || stop.words) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-muted">
              {(stop.date || stop.datePart) && <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden className="size-3.5 text-faint" />{stop.date ? fmtDay(stop.date) : fmtPart(stop.datePart!)}</span>}
              {stop.place && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden className="size-3.5 text-faint" />{stop.place}</span>}
              {!!stop.words && <span className="inline-flex items-center gap-1.5"><Clock aria-hidden className="size-3.5 text-faint" />{nf(stop.words)} words · {nf(readMinutes(stop.words))} min</span>}
            </div>
          )}
        </article>
      </div>
    </div>
  );
});
