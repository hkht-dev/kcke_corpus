/* The globe: places as points, the journeys between them as arcs, and a month-by-month time machine.
   The 3D globe (WebGL, a heavy chunk) arrives after the page is up; until then — and wherever WebGL is missing — the same
   places, arcs and marker are drawn by the light SVG map. Every number on this page is counted from the records themselves:
   talks are recordings, and everything follows the site-wide time lens (months, places, arcs and the running totals). */
import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Globe2, Map as MapIcon, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useJourney, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub, Place } from "@/lib/types";
import { fmtDate, to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { MiniMap, type MiniMapLeg } from "./MiniMap";
import type { GArc, GPoint } from "./Globe3D";
import {
  DAY, KEY_DATES, LetterRow, MONTHS, NO_TALLY, TALKS_LETTERS, TalkRow, VirtualList, canRender3D, distanceKm, fmtRange, iconBtn, isIso, isoToMs, pad2,
  partialDate, placeInLens, sortTalksForDay, usePlaceTallies, useSize, useThemeColors, useWorld,
} from "./shared";

const Globe3D = lazy(() => import("./Globe3D"));
/* Months are numbered from January 1947, the first year of the records. Without a lens the time machine runs from the
   year of the voyage west to the last records; with a lens it runs over the lens period. */
const M0 = 1947;
const ymOf = (i: number) => `${M0 + Math.floor(i / 12)}-${pad2((i % 12) + 1)}`;
const idxOf = (s: string | null | undefined) => { const m = s?.match(/^(\d{4})-(\d{2})/); if (!m || +m[2] < 1 || +m[2] > 12) return null; const i = (+m[1] - M0) * 12 + (+m[2] - 1); return i >= 0 ? i : null; };
const START = idxOf("1965-01")!, END = idxOf("1977-11")!, VOYAGE = idxOf("1965-08")!;
const lastDay = (ym: string) => `${ym}-${pad2(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate())}`;
const dayMonth = (iso: string) => fmtDate(iso, { day: "numeric", month: "short" });
const VIEW0 = { lat: 22, lng: 58 };      // where both the placeholder and the 3D globe first look

class Boundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function GlobePage() {
  const places = usePlaces(); const journey = useJourney(); const world = useWorld();
  const colors = useThemeColors();
  const [params, setParams] = useSearchParams();
  const lens = useLensFilter();
  const { tallies, talks, letters, isLoading: recordsLoading } = usePlaceTallies(lens);
  const [monthRaw, setMonth] = useState<number | null>(() => idxOf(params.get("m")));      // null: the last month of the range
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(() => params.get("place"));
  const [webgl] = useState(canRender3D);
  const [mode, setMode] = useState<"3d" | "2d">(webgl ? "3d" : "2d");
  const [failed, setFailed] = useState<null | "webgl" | "load">(webgl ? null : "webgl");
  const [focusN, setFocusN] = useState(0);
  const [setStage, { w, h }] = useSize<HTMLDivElement>();
  const [setSlider, { w: sliderW }] = useSize<HTMLDivElement>();

  const bySlug = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p])), [places.data]);
  const geo = (slug: string | null | undefined): Place | null => { const p = slug ? bySlug.get(slug) : null; return p && p.lat != null && p.lng != null ? p : null; };
  const stays = useMemo(() => (journey.data ?? []).filter((s) => isIso(s.from) && isIso(s.to)), [journey.data]);

  /* the months the time machine covers */
  const [lo, hi] = useMemo<[number, number]>(() => {
    if (!lens.active) return [START, END];
    const b = Math.max(0, Math.min(END, lens.to ? idxOf(lens.to) ?? END : END));
    const a = lens.from ? idxOf(lens.from) ?? 0 : idxOf(stays[0]?.from) ?? 0;
    return [Math.max(0, Math.min(a, b)), b];
  }, [lens, stays]);
  const month = monthRaw == null ? hi : Math.max(lo, Math.min(hi, monthRaw));
  const monthRef = useRef(month); monthRef.current = month;
  const ym = ymOf(month); const monthStart = `${ym}-01`; const monthEnd = lastDay(ym);
  const year = M0 + Math.floor(month / 12); const monthName = MONTHS[month % 12];

  /* what was spoken and written, month by month (a record dated to a month only is listed in that month, after the days) */
  const buckets = useMemo(() => {
    const m = new Map<string, { L: LectureStub[]; T: LetterStub[]; loose: { L?: LectureStub; T?: LetterStub }[] }>();
    const get = (k: string) => { let b = m.get(k); if (!b) m.set(k, (b = { L: [], T: [], loose: [] })); return b; };
    const monthOnly = (l: { d: string | null; dp?: string }) => { const p = partialDate(l); return p && p.length === 7 && (!lens.active || ((!lens.to || `${p}-01` <= lens.to) && (!lens.from || lastDay(p) >= lens.from))) ? p : null; };
    for (const l of talks ?? []) { if (isIso(l.d)) { if (lens.test(l.d)) get(l.d.slice(0, 7)).L.push(l); } else { const p = monthOnly(l); if (p) get(p).loose.push({ L: l }); } }
    for (const l of letters ?? []) { if (isIso(l.d)) { if (lens.test(l.d)) get(l.d.slice(0, 7)).T.push(l); } else { const p = monthOnly(l); if (p) get(p).loose.push({ T: l }); } }
    return m;
  }, [talks, letters, lens]);
  const activity = useMemo(() => {
    const a = Array.from({ length: hi - lo + 1 }, (_, k) => { const b = buckets.get(ymOf(lo + k)); return b ? b.L.length + b.T.length + b.loose.length : 0; });
    return { a, max: Math.max(1, ...a) };
  }, [buckets, lo, hi]);
  const bucket = buckets.get(ym);
  const nTalks = (bucket?.L.length ?? 0) + (bucket?.loose.filter((x) => x.L).length ?? 0), nLetters = (bucket?.T.length ?? 0) + (bucket?.loose.filter((x) => x.T).length ?? 0);
  type Row = { k: string; d: string | null; L?: LectureStub; T?: LetterStub };
  const rows = useMemo<Row[]>(() => {
    if (!bucket) return [];
    const byDay = new Map<string, { L: LectureStub[]; T: LetterStub[] }>();
    for (const l of bucket.L) { const e = byDay.get(l.d!) ?? { L: [], T: [] }; e.L.push(l); byDay.set(l.d!, e); }
    for (const l of bucket.T) { const e = byDay.get(l.d!) ?? { L: [], T: [] }; e.T.push(l); byDay.set(l.d!, e); }
    const out: Row[] = [];
    for (const d of [...byDay.keys()].sort()) { const e = byDay.get(d)!; for (const l of sortTalksForDay(e.L)) out.push({ k: l.id, d, L: l }); for (const l of e.T) out.push({ k: l.id, d, T: l }); }
    for (const x of bucket.loose) out.push({ k: (x.L ?? x.T!).id, d: null, L: x.L, T: x.T });
    return out;
  }, [bucket]);

  /* the journey: stays, and the moves from one place to the next (dated by the first record at the new place) */
  const inLensSpan = (a: string, b: string) => !lens.active || ((!lens.to || a <= lens.to) && (!lens.from || b >= lens.from));
  const monthStays = useMemo(() => stays.filter((s) => s.from <= monthEnd && s.to >= monthStart), [stays, monthStart, monthEnd]);
  const whereabouts = useMemo(() => {
    const days = new Map<string, number>();
    for (const s of monthStays) { const a = Math.max(isoToMs(s.from), isoToMs(monthStart)), b = Math.min(isoToMs(s.to), isoToMs(monthEnd)); days.set(s.place, (days.get(s.place) ?? 0) + Math.max(1, Math.round((b - a) / DAY) + 1)); }
    return [...days.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthStays, monthStart, monthEnd]);
  // where the marker stands: the place with most days this month, or else the last place on record before it
  const here = useMemo(() => {
    const dom = whereabouts.find(([slug]) => geo(slug));
    if (dom) return { p: geo(dom[0])!, kind: whereabouts.length > 1 ? "mostly in" : "in" };
    let last: Place | null = null;
    for (const s of stays) { if (s.from > monthEnd) break; const p = geo(s.place); if (p) last = p; }
    return last ? { p: last, kind: "last recorded in" } : null;
  }, [whereabouts, stays, monthEnd, bySlug]); // eslint-disable-line react-hooks/exhaustive-deps
  const legsAll = useMemo(() => {
    const out: { key: string; a: Place; b: Place; date: string; km: number }[] = []; let prev: Place | null = null;
    for (const s of stays) {
      const p = geo(s.place); if (!p) continue;
      if (prev && prev.slug !== p.slug) out.push({ key: [prev.slug, p.slug].sort().join("|"), a: prev, b: p, date: s.from, km: distanceKm({ lat: prev.lat!, lng: prev.lng! }, { lat: p.lat!, lng: p.lng! }) });
      prev = p;
    }
    return out;
  }, [stays, bySlug]); // eslint-disable-line react-hooks/exhaustive-deps
  const arcPool = useMemo(() => new Map<string, GArc>(), [legsAll]);
  const { arcs, legs2d, visited, legCount, km, monthLegs } = useMemo(() => {
    const seen = new Map<string, GArc>(); const visited = new Set<string>(); let legCount = 0, km = 0; const monthLegs: typeof legsAll = [];
    for (const s of stays) { if (s.from > monthEnd) break; if (inLensSpan(s.from, s.to)) visited.add(s.place); }
    for (const l of legsAll) {
      if (l.date > monthEnd) break;
      if (!lens.test(l.date)) continue;
      legCount++; km += l.km;
      let a = arcPool.get(l.key);
      if (!a) arcPool.set(l.key, (a = { key: l.key, a: { lat: l.a.lat!, lng: l.a.lng! }, b: { lat: l.b.lat!, lng: l.b.lng! }, hot: false }));
      if (!seen.has(l.key)) { a.hot = false; seen.set(l.key, a); }
      if (l.date >= monthStart) { monthLegs.push(l); a.hot = true; a.a = { lat: l.a.lat!, lng: l.a.lng! }; a.b = { lat: l.b.lat!, lng: l.b.lng! }; }
    }
    const arcs = [...seen.values()];
    const legs2d: MiniMapLeg[] = arcs.map((a) => ({ a: [a.a.lng, a.a.lat], b: [a.b.lng, a.b.lat], hot: a.hot }));
    return { arcs, legs2d, visited, legCount, km, monthLegs };
  }, [legsAll, stays, monthStart, monthEnd, arcPool, lens]); // eslint-disable-line react-hooks/exhaustive-deps

  /* places: counted from the records inside the lens; until those have loaded the index's own figures size the points, without a number */
  const points = useMemo<GPoint[]>(() => (places.data ?? []).filter((p) => p.lat != null && p.lng != null).flatMap((p) => {
    const t = tallies?.get(p.slug); const n = tallies ? (t ? t.talks + t.letters : 0) : placeInLens(p, lens) ? p.lectures + p.letters : 0;
    if (!n && !visited.has(p.slug)) return [];
    return [{ slug: p.slug, name: p.name, lat: p.lat!, lng: p.lng!, weight: Math.max(1, n), visited: visited.has(p.slug), note: tallies ? `${nf(n)} ${TALKS_LETTERS[n === 1 ? 0 : 1]}` : "" }];
  }), [places.data, visited, lens, tallies]);
  const mapPlaces = useMemo(() => points.map((p) => ({ lat: p.lat, lng: p.lng, weight: p.weight, label: p.name, slug: p.slug })), [points]);
  const current = useMemo(() => (here ? { lat: here.p.lat!, lng: here.p.lng!, name: here.p.name, label: here.p.name } : null), [here]);
  const sel = selected ? bySlug.get(selected) ?? null : null;
  const selTally = sel ? tallies?.get(sel.slug) ?? (tallies ? NO_TALLY : null) : null;
  const focus = useMemo(() => {
    if (focusN === 0) return null;
    const p = sel && sel.lat != null ? sel : here?.p; return p ? { lat: p.lat!, lng: p.lng!, altitude: sel ? 1.25 : 1.9, n: focusN } : null;
  }, [focusN]); // eslint-disable-line react-hooks/exhaustive-deps

  /* the story of the month: journeys made in it, and a key date if one falls in it */
  const keyDates = useMemo(() => KEY_DATES.filter((k) => k.date.slice(0, 7) === ym), [ym]);

  /* play loop + URL */
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => { if (monthRef.current >= hi) setPlaying(false); else setMonth(monthRef.current + 1); }, 1150);
    return () => window.clearInterval(id);
  }, [playing, hi]);
  useEffect(() => { if (playing || month !== hi) setFocusN((n) => n + 1); }, [month, here?.p.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (month === hi) next.delete("m"); else next.set("m", ym);
      if (selected) next.set("place", selected); else next.delete("place");
      if (next.toString() !== new URLSearchParams(window.location.search).toString()) setParams(next, { replace: true, preventScrollReset: true });
    }, 350);
    return () => window.clearTimeout(t);
  }, [month, selected, hi]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => { if (!playing && month >= hi) setMonth(lens.active ? lo : Math.max(lo, VOYAGE)); setSelected(null); setPlaying((p) => !p); };
  const pick = (slug: string) => { setPlaying(false); setSelected(slug); setFocusN((n) => n + 1); };
  const step = (d: number) => { setPlaying(false); setMonth(Math.max(lo, Math.min(hi, month + d))); };

  const error = places.error ?? journey.error;
  const use3d = mode === "3d" && webgl && !failed;
  const stageH = Math.max(h, 320);
  const unit = tallies ? TALKS_LETTERS : "";
  const flat = <MiniMap places={mapPlaces} legs={legs2d} current={current} activeSlug={selected} labels={w < 640 ? 5 : 14} zoomable height={stageH} onSelect={(p) => p.slug && pick(p.slug)} unit={unit} ariaLabel="Map of the places Śrīla Prabhupāda visited, with the journeys between them" className="rounded-none" />;
  // the light stand-in while the 3D chunk is on its way: the same data on an SVG half-globe, framed like the 3D view
  const standIn = (
    <>
      <MiniMap places={mapPlaces} legs={legs2d} current={current} activeSlug={selected} labels={w < 640 ? 4 : 9} center={sel && sel.lat != null ? { lat: sel.lat, lng: sel.lng! } : current && month !== hi ? current : VIEW0} globeFill={0.7} height={stageH}
        onSelect={(p) => p.slug && pick(p.slug)} unit={unit} ariaLabel="Globe of the places Śrīla Prabhupāda visited, with the journeys between them" className="rounded-none" />
      <div role="status" className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full border border-line bg-surface/90 px-3 py-1 text-xs text-muted shadow-sm">Loading the 3D globe…</div>
    </>
  );
  // slider geometry: the thumb travels between 8 px insets; ticks and bars are placed on the same travel
  const span = Math.max(1, hi - lo);
  const ticks = useMemo(() => {
    const every = span < 30 ? 3 : 12; const all: number[] = [];
    for (let i = lo; i <= hi; i++) if (i % every === 0) all.push(i);
    const room = Math.max(2, Math.floor(Math.max(sliderW, 200) / (every === 3 ? 58 : 44))); const stepN = Math.max(1, Math.ceil(all.length / room));
    return all.filter((_, k) => k % stepN === 0).map((i) => ({ i, label: every === 3 ? `${MONTHS[i % 12].slice(0, 3)} ${M0 + Math.floor(i / 12)}` : String(M0 + Math.floor(i / 12)) }));
  }, [lo, hi, span, sliderW]);
  const at = (i: number) => `calc(8px + (100% - 16px) * ${(i - lo) / span})`;
  const outside = lens.active && ((!!lens.to && monthStart > lens.to) || (!!lens.from && monthEnd < lens.from));

  return (
    <Page wide>
      <PageHeader eyebrow="Place" title="The journey on a globe"
        lede="Where the dated talks and letters place Śrīla Prabhupāda, month by month. Press play to follow the journey, or select a place to see what was spoken and written there."
        actions={webgl && !failed ? (
          <div className="flex rounded-full border border-line bg-surface p-0.5 text-sm" role="group" aria-label="Map style">
            <button type="button" aria-pressed={mode === "3d"} onClick={() => setMode("3d")} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 focus-visible:outline-2 focus-visible:outline-accent", mode === "3d" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}><Globe2 className="size-3.5" aria-hidden />Globe</button>
            <button type="button" aria-pressed={mode === "2d"} onClick={() => setMode("2d")} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1 focus-visible:outline-2 focus-visible:outline-accent", mode === "2d" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}><MapIcon className="size-3.5" aria-hidden />Flat map</button>
          </div>
        ) : undefined} />
      <LensBanner className="mb-4" />
      {error ? <ErrorState error={error} /> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="card relative overflow-hidden">
            <div ref={setStage} className="relative h-[58vh] min-h-[340px] w-full lg:h-[calc(100vh-330px)] lg:min-h-[460px]" style={{ background: "radial-gradient(ellipse at 50% 40%, var(--raised), var(--surface) 70%)" }}>
              {places.isLoading ? <div className="absolute inset-0 grid place-items-center"><Loading label="Finding the places…" /></div>
                : use3d && w > 0 ? (
                  <Boundary fallback={flat} onError={() => setFailed("load")}>
                    <Suspense fallback={standIn}>
                      {world.data ? <Globe3D world={world.data} points={points} arcs={arcs} current={current} focus={focus} activeSlug={selected} colors={colors} width={w} height={stageH} onSelect={pick} onFail={() => setFailed("webgl")} /> : standIn}
                    </Suspense>
                  </Boundary>
                ) : flat}
              <div className="pointer-events-none absolute left-4 top-3">
                <div className="font-display text-4xl font-semibold tabular-nums leading-none text-ink sm:text-5xl">{year}</div>
                <div className="mt-1 text-sm font-medium uppercase tracking-[0.18em] text-accent">{monthName}</div>
                {here && <div className="mt-2 text-sm text-muted">{here.kind} <span className="font-medium text-ink">{here.p.name}</span></div>}
              </div>
              <dl className="pointer-events-none absolute right-4 top-3 text-right text-xs text-muted tabular-nums">
                <div><dd className="inline font-semibold text-ink">{nf(visited.size)}</dd> <dt className="inline">{visited.size === 1 ? "place" : "places"} so far</dt></div>
                <div><dd className="inline font-semibold text-ink">{nf(legCount)}</dd> <dt className="inline">{legCount === 1 ? "journey" : "journeys"} between them</dt></div>
                {km >= 1 && <div><dd className="inline font-semibold text-ink">{nf(km < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 1000) * 1000)} km</dd> <dt className="inline">in straight lines</dt></div>}
              </dl>
              {(monthLegs.length > 0 || keyDates.length > 0) && (
                <ul className="pointer-events-none absolute bottom-3 left-3 max-w-[min(26rem,calc(100%-4.5rem))] space-y-0.5 rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted shadow-sm backdrop-blur-sm" aria-label={`In ${monthName} ${year}`}>
                  {keyDates.map((k) => <li key={k.date}><span className="tabular-nums text-faint">{dayMonth(k.date)}</span> <span className="font-medium text-ink">{k.label}</span> <span className="text-faint">· from the biography</span></li>)}
                  {monthLegs.slice(0, 3).map((l, i) => <li key={l.date + i}><span className="tabular-nums text-faint">{dayMonth(l.date)}</span> <span className="font-medium text-ink">{l.a.name} → {l.b.name}</span> <span className="tabular-nums text-faint">· {nf(Math.round(l.km / 10) * 10)} km</span></li>)}
                  {monthLegs.length > 3 && <li className="text-faint">and {nf(monthLegs.length - 3)} more {monthLegs.length - 3 === 1 ? "journey" : "journeys"} this month</li>}
                </ul>
              )}
            </div>

            {/* time machine */}
            <div className="border-t border-line p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <button type="button" className={iconBtn} aria-label="Previous month" onClick={() => step(-1)} disabled={month <= lo}><SkipBack className="size-4" /></button>
                <button type="button" onClick={toggle} aria-label={playing ? "Pause" : month >= hi ? "Play the journey from the start" : "Play the journey from this month"} className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
                </button>
                <button type="button" className={iconBtn} aria-label="Next month" onClick={() => step(1)} disabled={month >= hi}><SkipForward className="size-4" /></button>
                <div ref={setSlider} className="relative ml-1 h-12 min-w-0 flex-1">
                  <svg className="absolute top-0 h-7" style={{ left: `calc(8px - (100% - 16px) / ${2 * span})`, width: `calc((100% - 16px) * ${(span + 1) / span})` }} viewBox={`0 0 ${span + 1} 28`} preserveAspectRatio="none" aria-hidden>
                    {activity.a.map((v, k) => v > 0 && <rect key={k} x={k + 0.12} width={0.76} y={28 - Math.max(1.5, (v / activity.max) * 27)} height={Math.max(1.5, (v / activity.max) * 27)} fill={lo + k === month ? "var(--ink)" : lo + k < month ? "var(--accent)" : "var(--faint)"} opacity={lo + k <= month ? 0.95 : 0.4} />)}
                  </svg>
                  <input type="range" min={lo} max={hi} step={1} value={month} onChange={(e) => { setPlaying(false); setMonth(+e.target.value); }}
                    aria-label="Month" aria-valuetext={`${monthName} ${year}${here ? `, ${here.kind} ${here.p.name}` : ""}`} className="absolute inset-x-0 top-5 h-4 w-full cursor-pointer accent-[var(--accent)]" />
                  <div className="absolute inset-x-0 bottom-0 h-3.5 text-[10px] tabular-nums text-faint" aria-hidden>
                    {ticks.map((t) => <button key={t.i} type="button" tabIndex={-1} onClick={() => { setPlaying(false); setMonth(t.i); }} className="absolute top-0 -translate-x-1/2 whitespace-nowrap hover:text-accent" style={{ left: at(t.i) }}>{t.label}</button>)}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-snug text-faint">
                Bars: talks and letters per month (tallest {nf(activity.max)}). Journeys are read from where consecutive dated records were made; distances are great-circle lines between those places.
                {failed === "webgl" && <> This device cannot draw the 3D globe, so the flat map is shown; everything else on the page works the same.</>}
                {failed === "load" && <> The 3D globe could not be loaded, so the flat map is shown; reload the page to try again.</>}
              </p>
            </div>
          </div>

          {/* side panel */}
          <aside className="flex min-h-0 flex-col gap-4" aria-live={playing ? "off" : "polite"}>
            {sel && (
              <div className="card relative p-4">
                <button type="button" aria-label="Close place" onClick={() => setSelected(null)} className="absolute right-3 top-3 grid size-7 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"><X className="size-4" /></button>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{sel.country || "Place"}</div>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">{sel.name}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><dt className="text-xs text-faint">Talks</dt><dd className="font-display text-xl tabular-nums text-ink">{selTally ? nf(selTally.talks) : "…"}</dd></div>
                  <div><dt className="text-xs text-faint">Letters</dt><dd className="font-display text-xl tabular-nums text-ink">{selTally ? nf(selTally.letters) : "…"}</dd></div>
                  <div><dt className="text-xs text-faint">First record</dt><dd className="text-ink">{selTally ? (selTally.first ? fmtDate(selTally.first, { day: "numeric", month: "short", year: "numeric" }) : "—") : "…"}</dd></div>
                  <div><dt className="text-xs text-faint">Last record</dt><dd className="text-ink">{selTally ? (selTally.last ? fmtDate(selTally.last, { day: "numeric", month: "short", year: "numeric" }) : "—") : "…"}</dd></div>
                </dl>
                {lens.active && <p className="mt-2 text-xs text-faint">Within {lens.label}.</p>}
                <Link to={to.place(sel.slug)} className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Open {sel.name} <ArrowRight className="size-4" aria-hidden /></Link>
              </div>
            )}
            <div className="card flex min-h-0 flex-1 flex-col p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-ink">{monthName} {year}</h2>
                <Link to={`${to.timeline()}?from=${monthStart}&to=${monthEnd}`} className="text-xs text-accent hover:underline">On the timeline</Link>
              </div>
              <div className="mt-1 text-xs tabular-nums text-muted">{recordsLoading ? "Counting…" : `${nf(nTalks)} ${nTalks === 1 ? "talk" : "talks"} · ${nf(nLetters)} ${nLetters === 1 ? "letter" : "letters"}`}</div>
              {whereabouts.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {whereabouts.map(([slug, n]) => { const p = bySlug.get(slug); return (
                    <button key={slug} type="button" onClick={() => pick(slug)} aria-pressed={selected === slug} title={`${p?.name ?? slug}: records on a stay covering ${n} ${n === 1 ? "day" : "days"} of this month`} className={cn("chip transition-colors hover:border-accent hover:text-ink", selected === slug && "border-accent text-ink")}>
                      {p?.name ?? slug} <span className="tabular-nums text-faint">{n} {n === 1 ? "day" : "days"}</span>
                    </button>
                  ); })}
                </div>
              )}
              <div className="mt-3 min-h-0 flex-1">
                {recordsLoading ? <Loading /> : rows.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted">{outside ? "This month lies outside the time lens." : "No dated talks or letters survive from this month."}</p>
                ) : (
                  <VirtualList items={rows} height="min(52vh, 520px)" estimate={64} resetKey={ym} getKey={(r) => r.k}
                    render={(r, i) => (
                      <div>
                        {(i === 0 || rows[i - 1].d !== r.d) && (r.d
                          ? <Link to={to.day(r.d)} className="mt-2 block px-3 text-[11px] font-semibold uppercase tracking-wider text-faint hover:text-accent">{fmtDate(r.d, { weekday: "short", day: "numeric", month: "short" })}</Link>
                          : <div className="mt-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-faint">Day not recorded</div>)}
                        {r.L ? <TalkRow l={r.L} showDate={false} /> : <LetterRow l={r.T!} showDate={false} />}
                      </div>
                    )} />
                )}
              </div>
              {monthStays.length > 0 && <p className="mt-2 border-t border-line pt-2 text-[11px] text-faint">Stays this month: {monthStays.slice(0, 4).map((s) => `${bySlug.get(s.place)?.name ?? s.place} (${fmtRange(s.from, s.to)})`).join(" · ")}{monthStays.length > 4 ? ` · and ${nf(monthStays.length - 4)} more` : ""}</p>}
            </div>
          </aside>
        </div>
      )}
    </Page>
  );
}
