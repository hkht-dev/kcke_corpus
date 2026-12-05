/* The globe: places as glowing points, the journey as arcs, and a month-by-month time machine 1965–1977. */
import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Globe2, Map as MapIcon, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useJourney, useLectures, useLetters, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub, Place } from "@/lib/types";
import { fmtDate, to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { MiniMap, type MiniMapLeg } from "./MiniMap";
import type { GArc, GPoint } from "./Globe3D";
import { DAY, LetterRow, MONTHS, TALKS_LETTERS, TalkRow, VirtualList, fmtRange, iconBtn, isIso, isoToMs, pad2, placeInLens, sortTalksForDay, useSize, useThemeColors, useWorld } from "./shared";

const Globe3D = lazy(() => import("./Globe3D"));
const Y0 = 1965, MAX = (1977 - Y0) * 12 + 10; // Jan 1965 … Nov 1977
const ymOf = (i: number) => `${Y0 + Math.floor(i / 12)}-${pad2((i % 12) + 1)}`;
const idxOf = (ym: string | null) => { const m = ym?.match(/^(\d{4})-(\d{2})$/); if (!m) return null; const i = (+m[1] - Y0) * 12 + (+m[2] - 1); return i >= 0 && i <= MAX ? i : null; };

class Boundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; }
}

export default function GlobePage() {
  const places = usePlaces(); const journey = useJourney(); const lectures = useLectures(); const letters = useLetters(); const world = useWorld();
  const colors = useThemeColors();
  const [params, setParams] = useSearchParams();
  // The site-wide time lens: the month lists, the activity bars and the place points follow it; the journey itself (arcs, stays) stays whole.
  const lens = useLensFilter();
  const [month, setMonth] = useState(() => idxOf(params.get("m")) ?? idxOf(lens.to?.slice(0, 7) ?? null) ?? MAX);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(() => params.get("place"));
  const [webgl] = useState(hasWebGL);
  const [mode, setMode] = useState<"3d" | "2d">(webgl ? "3d" : "2d");
  const [failed, setFailed] = useState(false);
  const [focusN, setFocusN] = useState(0);
  const [setStage, { w, h }] = useSize<HTMLDivElement>();

  const ym = ymOf(month); const monthStart = `${ym}-01`; const monthEnd = `${ym}-31`;
  const bySlug = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p])), [places.data]);
  const geo = (slug: string | null | undefined): Place | null => { const p = slug ? bySlug.get(slug) : null; return p && p.lat != null && p.lng != null ? p : null; };

  /* month buckets */
  const buckets = useMemo(() => {
    const m = new Map<string, { L: LectureStub[]; T: LetterStub[] }>();
    const get = (k: string) => { let b = m.get(k); if (!b) m.set(k, (b = { L: [], T: [] })); return b; };
    for (const l of lectures.data ?? []) if (isIso(l.d) && lens.test(l.d)) get(l.d.slice(0, 7)).L.push(l);
    for (const l of letters.data ?? []) if (isIso(l.d) && lens.test(l.d)) get(l.d.slice(0, 7)).T.push(l);
    return m;
  }, [lectures.data, letters.data, lens]);
  const activity = useMemo(() => { const a = Array.from({ length: MAX + 1 }, (_, i) => { const b = buckets.get(ymOf(i)); return b ? b.L.length + b.T.length : 0; }); return { a, max: Math.max(1, ...a) }; }, [buckets]);
  const bucket = buckets.get(ym);
  type Row = { k: string; d: string; L?: LectureStub; T?: LetterStub };
  const rows = useMemo<Row[]>(() => {
    if (!bucket) return [];
    const byDay = new Map<string, { L: LectureStub[]; T: LetterStub[] }>();
    for (const l of bucket.L) { const e = byDay.get(l.d!) ?? { L: [], T: [] }; e.L.push(l); byDay.set(l.d!, e); }
    for (const l of bucket.T) { const e = byDay.get(l.d!) ?? { L: [], T: [] }; e.T.push(l); byDay.set(l.d!, e); }
    const out: Row[] = [];
    for (const d of [...byDay.keys()].sort()) { const e = byDay.get(d)!; for (const l of sortTalksForDay(e.L)) out.push({ k: l.id, d, L: l }); for (const l of e.T) out.push({ k: l.id, d, T: l }); }
    return out;
  }, [bucket]);

  /* journey → stays this month, legs so far */
  const stays = useMemo(() => (journey.data ?? []).filter((s) => isIso(s.from) && isIso(s.to)), [journey.data]);
  const monthStays = useMemo(() => stays.filter((s) => s.from <= monthEnd && s.to >= monthStart), [stays, monthStart, monthEnd]);
  const whereabouts = useMemo(() => {
    const days = new Map<string, number>();
    for (const s of monthStays) { const a = Math.max(isoToMs(s.from), isoToMs(monthStart)), b = Math.min(isoToMs(s.to), isoToMs(monthStart) + 31 * DAY); days.set(s.place, (days.get(s.place) ?? 0) + Math.max(1, Math.round((b - a) / DAY) + 1)); }
    return [...days.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthStays, monthStart]);
  // last known place at this point in time (so the marker persists through quiet months)
  const here = useMemo(() => {
    const dom = whereabouts.find(([slug]) => geo(slug));
    if (dom) return geo(dom[0]);
    let last: Place | null = null;
    for (const s of stays) { if (s.from > monthEnd) break; const p = geo(s.place); if (p) last = p; }
    return last;
  }, [whereabouts, stays, monthEnd, bySlug]); // eslint-disable-line react-hooks/exhaustive-deps
  const legsAll = useMemo(() => {
    const out: { key: string; a: Place; b: Place; date: string }[] = []; let prev: Place | null = null;
    for (const s of stays) { const p = geo(s.place); if (!p) continue; if (prev && prev.slug !== p.slug) out.push({ key: [prev.slug, p.slug].sort().join("|"), a: prev, b: p, date: s.from }); prev = p; }
    return out;
  }, [stays, bySlug]); // eslint-disable-line react-hooks/exhaustive-deps
  const arcPool = useMemo(() => new Map<string, GArc>(), [legsAll]);
  const { arcs, legs2d, visited, legCount } = useMemo(() => {
    const seen = new Map<string, GArc>(); const visited = new Set<string>(); let legCount = 0;
    for (const s of stays) { if (s.from > monthEnd) break; visited.add(s.place); }
    for (const l of legsAll) {
      if (l.date > monthEnd) break; legCount++;
      let a = arcPool.get(l.key);
      if (!a) arcPool.set(l.key, (a = { key: l.key, a: { lat: l.a.lat!, lng: l.a.lng! }, b: { lat: l.b.lat!, lng: l.b.lng! }, hot: false }));
      if (!seen.has(l.key)) { a.hot = false; seen.set(l.key, a); }
      if (l.date >= monthStart) { a.hot = true; a.a = { lat: l.a.lat!, lng: l.a.lng! }; a.b = { lat: l.b.lat!, lng: l.b.lng! }; }
    }
    const arcs = [...seen.values()];
    const legs2d: MiniMapLeg[] = arcs.map((a) => ({ a: [a.a.lng, a.a.lat], b: [a.b.lng, a.b.lat], hot: a.hot }));
    return { arcs, legs2d, visited, legCount };
  }, [legsAll, stays, monthStart, monthEnd, arcPool]);

  const points = useMemo<GPoint[]>(() => (places.data ?? []).filter((p) => p.lat != null && p.lng != null && placeInLens(p, lens)).map((p) => ({ slug: p.slug, name: p.name, lat: p.lat!, lng: p.lng!, weight: p.lectures + p.letters, visited: visited.has(p.slug) })), [places.data, visited, lens]);
  const mapPlaces = useMemo(() => points.map((p) => ({ lat: p.lat, lng: p.lng, weight: p.weight, label: p.name, slug: p.slug })), [points]);
  const current = useMemo(() => (here ? { lat: here.lat!, lng: here.lng!, name: here.name } : null), [here]);
  const sel = selected ? bySlug.get(selected) ?? null : null;
  const focus = useMemo(() => {
    if (focusN === 0) return null;
    const p = sel && sel.lat != null ? sel : here; return p ? { lat: p.lat!, lng: p.lng!, altitude: sel ? 1.25 : 1.9, n: focusN } : null;
  }, [focusN]); // eslint-disable-line react-hooks/exhaustive-deps

  /* play loop + URL */
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setMonth((m) => { if (m >= MAX) { setPlaying(false); return m; } return m + 1; }), 1150);
    return () => window.clearInterval(id);
  }, [playing]);
  useEffect(() => { if (playing || month !== MAX) setFocusN((n) => n + 1); }, [month, here?.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (month === MAX) next.delete("m"); else next.set("m", ym);
      if (selected) next.set("place", selected); else next.delete("place");
      if (next.toString() !== new URLSearchParams(window.location.search).toString()) setParams(next, { replace: true, preventScrollReset: true });
    }, 350);
    return () => window.clearTimeout(t);
  }, [month, selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => { if (!playing && month >= MAX) setMonth(7); setSelected(null); setPlaying((p) => !p); };
  const pick = (slug: string) => { setPlaying(false); setSelected(slug); setFocusN((n) => n + 1); };
  const step = (d: number) => { setPlaying(false); setMonth((m) => Math.max(0, Math.min(MAX, m + d))); };

  const error = places.error ?? journey.error;
  const use3d = mode === "3d" && webgl && !failed;
  const year = Y0 + Math.floor(month / 12);
  const stageH = Math.max(h, 320);
  const flat = <MiniMap places={mapPlaces} legs={legs2d} current={current} activeSlug={selected} labels={w < 640 ? 5 : 14} zoomable height={stageH} onSelect={(p) => p.slug && pick(p.slug)} unit={TALKS_LETTERS} ariaLabel="Map of Śrīla Prabhupāda's journey" className="rounded-none" />;

  return (
    <Page wide>
      <PageHeader eyebrow="Place" title="The journey on a globe"
        lede="Fourteen times around the world in twelve years. Press play to follow Śrīla Prabhupāda month by month, or click any place to see what was spoken and written there."
        actions={webgl && !failed ? (
          <div className="flex rounded-full border border-line bg-surface p-0.5 text-sm" role="group" aria-label="Map style">
            <button type="button" aria-pressed={mode === "3d"} onClick={() => setMode("3d")} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1", mode === "3d" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}><Globe2 className="size-3.5" />Globe</button>
            <button type="button" aria-pressed={mode === "2d"} onClick={() => setMode("2d")} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1", mode === "2d" ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}><MapIcon className="size-3.5" />Flat map</button>
          </div>
        ) : undefined} />
      <LensBanner className="mb-4" />
      {error ? <ErrorState error={error} /> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="card relative overflow-hidden">
            <div ref={setStage} className="relative h-[58vh] min-h-[340px] w-full lg:h-[calc(100vh-330px)] lg:min-h-[460px]" style={{ background: "radial-gradient(ellipse at 50% 40%, var(--raised), var(--surface) 70%)" }}>
              {places.isLoading || world.isLoading ? <div className="absolute inset-0 grid place-items-center"><Loading label="Preparing the globe…" /></div>
                : use3d && world.data && w > 0 ? (
                  <Boundary fallback={flat} onError={() => setFailed(true)}>
                    <Suspense fallback={<div className="absolute inset-0 grid place-items-center"><Loading label="Loading the 3D globe…" /></div>}>
                      <Globe3D world={world.data} points={points} arcs={arcs} current={current} focus={focus} activeSlug={selected} colors={colors} width={w} height={stageH} onSelect={pick} onFail={() => setFailed(true)} />
                    </Suspense>
                  </Boundary>
                ) : flat}
              <div className="pointer-events-none absolute left-4 top-3">
                <div className="font-display text-4xl font-semibold tabular-nums leading-none text-ink sm:text-5xl">{year}</div>
                <div className="mt-1 text-sm font-medium uppercase tracking-[0.18em] text-accent">{MONTHS[month % 12]}</div>
                {current && <div className="mt-2 text-sm text-muted">in <span className="font-medium text-ink">{current.name}</span></div>}
              </div>
              <div className="pointer-events-none absolute right-4 top-3 text-right text-xs text-muted tabular-nums">
                <div><span className="font-semibold text-ink">{nf(visited.size)}</span> places so far</div>
                <div><span className="font-semibold text-ink">{nf(legCount)}</span> journeys</div>
              </div>
              {(!webgl || failed) && <div className="absolute bottom-2 left-3 text-[11px] text-faint">3D is unavailable on this device — showing the flat map.</div>}
            </div>

            {/* time machine */}
            <div className="border-t border-line p-3 sm:p-4">
              <div className="flex items-center gap-2">
                <button type="button" className={iconBtn} aria-label="Previous month" onClick={() => step(-1)} disabled={month <= 0}><SkipBack className="size-4" /></button>
                <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play the journey"} className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                  {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
                </button>
                <button type="button" className={iconBtn} aria-label="Next month" onClick={() => step(1)} disabled={month >= MAX}><SkipForward className="size-4" /></button>
                <div className="relative ml-1 h-12 min-w-0 flex-1">
                  <svg className="absolute inset-x-0 top-0 h-7 w-full" viewBox={`0 0 ${MAX + 1} 28`} preserveAspectRatio="none" aria-hidden>
                    {activity.a.map((v, i) => v > 0 && <rect key={i} x={i + 0.12} width={0.76} y={28 - Math.max(1.5, (v / activity.max) * 27)} height={Math.max(1.5, (v / activity.max) * 27)} fill={i === month ? "var(--ink)" : i < month ? "var(--accent)" : "var(--faint)"} opacity={i <= month ? 0.95 : 0.4} />)}
                  </svg>
                  <input type="range" min={0} max={MAX} step={1} value={month} onChange={(e) => { setPlaying(false); setMonth(+e.target.value); }}
                    aria-label="Month" aria-valuetext={`${MONTHS[month % 12]} ${year}`} className="absolute inset-x-0 top-5 h-4 w-full cursor-pointer accent-[var(--accent)]" />
                  <div className="absolute inset-x-0 bottom-0 flex justify-between text-[10px] tabular-nums text-faint" aria-hidden>
                    {[1965, 1967, 1969, 1971, 1973, 1975, 1977].map((y) => <button key={y} type="button" tabIndex={-1} onClick={() => { setPlaying(false); setMonth(Math.min(MAX, (y - Y0) * 12)); }} className="hover:text-accent">{y}</button>)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* side panel */}
          <aside className="flex min-h-0 flex-col gap-4" aria-live="polite">
            {sel && (
              <div className="card relative p-4">
                <button type="button" aria-label="Close place" onClick={() => setSelected(null)} className="absolute right-3 top-3 grid size-7 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><X className="size-4" /></button>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{sel.country || "Place"}</div>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">{sel.name}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><dt className="text-xs text-faint">Talks</dt><dd className="font-display text-xl tabular-nums text-lectures">{nf(sel.lectures)}</dd></div>
                  <div><dt className="text-xs text-faint">Letters</dt><dd className="font-display text-xl tabular-nums text-letters">{nf(sel.letters)}</dd></div>
                  <div><dt className="text-xs text-faint">First record</dt><dd className="text-ink">{fmtDate(sel.first, { day: "numeric", month: "short", year: "numeric" })}</dd></div>
                  <div><dt className="text-xs text-faint">Last record</dt><dd className="text-ink">{fmtDate(sel.last, { day: "numeric", month: "short", year: "numeric" })}</dd></div>
                </dl>
                <Link to={to.place(sel.slug)} className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-accent-ink hover:opacity-90">Open {sel.name} <ArrowRight className="size-4" /></Link>
              </div>
            )}
            <div className="card flex min-h-0 flex-1 flex-col p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-ink">{MONTHS[month % 12]} {year}</h2>
                <Link to={`${to.timeline()}?from=${monthStart}&to=${ym}-28`} className="text-xs text-accent hover:underline">On the timeline</Link>
              </div>
              <div className="mt-1 text-xs tabular-nums text-muted">{nf(bucket?.L.length ?? 0)} talks · {nf(bucket?.T.length ?? 0)} letters</div>
              {whereabouts.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {whereabouts.map(([slug, n]) => { const p = bySlug.get(slug); return (
                    <button key={slug} type="button" onClick={() => pick(slug)} className={cn("chip transition-colors hover:border-accent hover:text-ink", selected === slug && "border-accent text-ink")}>
                      {p?.name ?? slug} <span className="tabular-nums text-faint">{n}d</span>
                    </button>
                  ); })}
                </div>
              )}
              <div className="mt-3 min-h-0 flex-1">
                {lectures.isLoading || letters.isLoading ? <Loading /> : rows.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted">{lens.active && ((!!lens.to && monthStart > lens.to) || (!!lens.from && monthEnd < lens.from)) ? "This month lies outside the time lens." : "No dated talks or letters survive from this month."}</p>
                ) : (
                  <VirtualList items={rows} height="min(52vh, 520px)" estimate={64} resetKey={ym} getKey={(r) => r.k}
                    render={(r, i) => (
                      <div>
                        {(i === 0 || rows[i - 1].d !== r.d) && <Link to={to.day(r.d)} className="mt-2 block px-3 text-[11px] font-semibold uppercase tracking-wider text-faint hover:text-accent">{fmtDate(r.d, { weekday: "short", day: "numeric", month: "short" })}</Link>}
                        {r.L ? <TalkRow l={r.L} showDate={false} /> : <LetterRow l={r.T!} showDate={false} />}
                      </div>
                    )} />
                )}
              </div>
              {monthStays.length > 0 && <p className="mt-2 border-t border-line pt-2 text-[11px] text-faint">Stays this month: {monthStays.slice(0, 4).map((s) => `${bySlug.get(s.place)?.name ?? s.place} (${fmtRange(s.from, s.to)})`).join(" · ")}{monthStays.length > 4 ? " …" : ""}</p>}
            </div>
          </aside>
        </div>
      )}
    </Page>
  );
}
