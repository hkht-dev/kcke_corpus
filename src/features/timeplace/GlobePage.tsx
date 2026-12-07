/* The globe: places as points, the journeys between them as arcs, and a month-by-month time machine.
   The 3D globe (WebGL, a heavy chunk) arrives after the page is up; until then — and wherever WebGL is missing — the same
   places, arcs and marker are drawn by the light SVG map. Every number on this page is counted from the records themselves:
   talks are recordings, and everything follows the site-wide time lens (months, places, arcs and the running totals).
   The address keeps the month and the place (?m=1975-07&place=chicago); a place named there is faced when the page opens.
   Play steps a month at a time, or a stay at a time (?stay=1975-07-02): the marker then moves from place to place in the
   order of the travel record, only the journey into the stay shown is drawn moving, from where it came to where it went,
   and the side panel numbers the stays of the month, each one a step. "Copy link" copies the address. */
import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Globe2, Map as MapIcon, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub, Place, Stay } from "@/lib/types";
import { fmtDate, to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { CopyViewLink } from "@/features/explore/viz";
import { MapPlaceList, MiniMap, type MiniMapLeg } from "./MiniMap";
import type { GArc, GPoint } from "./Globe3D";
import {
  DAY, KEY_DATES, LetterRow, MONTHS, NO_TALLY, TALKS_LETTERS, TalkRow, VirtualList, canRender3D, distanceKm, fmtRange, iconBtn, isIso, isoToMs, pad2,
  partialDate, placeInLens, sortTalksForDay, usePlaceTallies, useSize, useStays, useThemeColors, useWorld,
} from "./shared";

const Globe3D = lazy(() => import("./Globe3D"));
/* Months are numbered from January 1947, the first year of the records. Without a lens the time machine runs from the
   year of the voyage west to the last records; with a lens it runs over the lens period. */
const M0 = 1947;
const ymOf = (i: number) => `${M0 + Math.floor(i / 12)}-${pad2((i % 12) + 1)}`;
const idxOf = (s: string | null | undefined) => { const m = s?.match(/^(\d{4})-(\d{2})/); if (!m || +m[2] < 1 || +m[2] > 12) return null; const i = (+m[1] - M0) * 12 + (+m[2] - 1); return i >= 0 ? i : null; };
const START = idxOf("1965-01")!, END = idxOf("1977-11")!;
const lastDay = (ym: string) => `${ym}-${pad2(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate())}`;
const dayMonth = (iso: string) => fmtDate(iso, { day: "numeric", month: "short" });
const VIEW0 = { lat: 22, lng: 58 };      // where both the placeholder and the 3D globe first look
const STEP_MS = 1150;      // one month of the journey at speed 1
const SPEEDS = [0.5, 1, 2, 4] as const;

class Boundary extends Component<{ fallback: ReactNode; onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function GlobePage() {
  const places = usePlaces(); const journey = useStays(); const world = useWorld();
  const colors = useThemeColors();
  const [params, setParams] = useSearchParams();
  const lens = useLensFilter();
  const { tallies, talks, letters, isLoading: recordsLoading } = usePlaceTallies(lens);
  // The page opens on the whole record (or the whole lens period): every place and every journey. A month is chosen with
  // the scrubber, the buttons or ?m=YYYY-MM; the scrubber's last stop, after the last month, is the whole record again.
  const [monthRaw, setMonth] = useState<number | null>(() => idxOf(params.get("m")));
  const [ready3d, setReady3d] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(() => params.get("place"));
  const [webgl] = useState(canRender3D);
  const [mode, setMode] = useState<"3d" | "2d">(webgl ? "3d" : "2d");
  const [failed, setFailed] = useState<null | "webgl" | "load">(webgl ? null : "webgl");
  const [focusN, setFocusN] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [follow, setFollow] = useState(true);
  const [byStay, setByStay] = useState(() => isIso(params.get("stay")));      // step a stay at a time, not a month
  const [shown, setShown] = useState<Stay | null>(null);      // the stay shown (kept as itself, not by its number: a new lens renumbers the route)
  const wantStay = useRef<string | null>(isIso(params.get("stay")) ? params.get("stay") : null);      // ?stay= of the address, until the stays have loaded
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
  const overview = monthRaw == null;
  const month = overview ? hi : Math.max(lo, Math.min(hi, monthRaw));      // in the overview everything up to the last month counts
  const monthRef = useRef<number | null>(null); monthRef.current = overview ? null : month;
  const ym = ymOf(month); const monthStart = overview ? "9999-12-31" : `${ym}-01`; const monthEnd = lastDay(ym);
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
  /* the stays the stay-by-stay steps walk through: inside the lens, at a place on the map, in the order of the record */
  const route = useMemo(() => stays.filter((s) => inLensSpan(s.from, s.to) && !!geo(s.place)), [stays, lens, bySlug]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownAt = shown ? route.indexOf(shown) : -1, stayAt = shownAt >= 0 ? shownAt : null;      // its number on the route, while the lens holds it
  const cur = byStay && !overview && stayAt != null ? route[stayAt] : null;
  const setStayAt = (i: number | null) => setShown(i == null ? null : route[i] ?? null);
  /** the first stay of the route that a month holds; `orNext`: else the next one after it */
  const stayFor = (m: number, orNext = true): number | null => {
    const a = `${ymOf(m)}-01`, b = lastDay(ymOf(m));
    const i = route.findIndex((s) => s.to >= a && s.from <= b); if (i >= 0 || !orNext) return i >= 0 ? i : null;
    const j = route.findIndex((s) => s.from > b); return j >= 0 ? j : null;
  };
  /** show stay i: its place, and the month shown if the stay reaches into it, else the month it begins in */
  const goStay = (i: number | null) => {
    const s = i == null ? null : route[i]; if (!s) { setStayAt(null); return; }
    setStayAt(i);
    setMonth((m) => (m != null && s.from <= lastDay(ymOf(m)) && s.to >= `${ymOf(m)}-01` ? m : Math.max(lo, Math.min(hi, idxOf(s.from) ?? lo))));
  };
  const monthStays = useMemo(() => stays.filter((s) => s.from <= monthEnd && s.to >= monthStart), [stays, monthStart, monthEnd]);
  const whereabouts = useMemo(() => {
    const days = new Map<string, number>();
    for (const s of monthStays) { const a = Math.max(isoToMs(s.from), isoToMs(monthStart)), b = Math.min(isoToMs(s.to), isoToMs(monthEnd)); days.set(s.place, (days.get(s.place) ?? 0) + Math.max(1, Math.round((b - a) / DAY) + 1)); }
    return [...days.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthStays, monthStart, monthEnd]);
  // where the marker stands: the place with most days this month, or else the last place on record before it
  const here = useMemo(() => {
    if (overview) return null;
    if (cur) { const p = geo(cur.place); if (p) return { p, kind: "in" }; }
    const dom = whereabouts.find(([slug]) => geo(slug));
    if (dom) return { p: geo(dom[0])!, kind: whereabouts.length > 1 ? "mostly in" : "in" };
    let last: Place | null = null;
    for (const s of stays) { if (s.from > monthEnd) break; const p = geo(s.place); if (p) last = p; }
    return last ? { p: last, kind: "last recorded in" } : null;
  }, [whereabouts, stays, monthEnd, bySlug, overview, cur]); // eslint-disable-line react-hooks/exhaustive-deps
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
    const edge = cur ? cur.from : monthEnd;      // a stay shown: the journey so far ends with the arrival there
    for (const s of stays) { if (s.from > edge) break; if (inLensSpan(s.from, s.to)) visited.add(s.place); }
    for (const l of legsAll) {
      if (l.date > edge) break;
      if (!lens.test(l.date)) continue;
      legCount++; km += l.km;
      let a = arcPool.get(l.key);
      if (!a) arcPool.set(l.key, (a = { key: l.key, a: { lat: l.a.lat!, lng: l.a.lng! }, b: { lat: l.b.lat!, lng: l.b.lng! }, hot: false }));
      if (!seen.has(l.key)) { a.hot = false; seen.set(l.key, a); }
      if (l.date >= monthStart) monthLegs.push(l);
      // the journeys of the month move (a stay shown: only the one into it), drawn from where it came to where it went
      if (cur ? l.date === cur.from : l.date >= monthStart) { a.hot = true; a.a = { lat: l.a.lat!, lng: l.a.lng! }; a.b = { lat: l.b.lat!, lng: l.b.lng! }; }
    }
    const arcs = [...seen.values()];
    const legs2d: MiniMapLeg[] = arcs.map((a) => ({ a: [a.a.lng, a.a.lat], b: [a.b.lng, a.b.lat], hot: a.hot }));
    return { arcs, legs2d, visited, legCount, km, monthLegs };
  }, [legsAll, stays, monthStart, monthEnd, arcPool, lens, cur]); // eslint-disable-line react-hooks/exhaustive-deps

  /* places: counted from the records inside the lens; until those have loaded the index's own figures size the points, without a number */
  const points = useMemo<GPoint[]>(() => (places.data ?? []).filter((p) => p.lat != null && p.lng != null).flatMap((p) => {
    const t = tallies?.get(p.slug); const n = tallies ? (t ? t.talks + t.letters : 0) : placeInLens(p, lens) ? p.lectures + p.letters : 0;
    if (!n && !visited.has(p.slug)) return [];
    return [{ slug: p.slug, name: p.name, lat: p.lat!, lng: p.lng!, weight: Math.max(1, n), visited: visited.has(p.slug), note: tallies ? `${nf(n)} ${TALKS_LETTERS[n === 1 ? 0 : 1]}` : "" }];
  }), [places.data, visited, lens, tallies]);
  // the flat map draws the places not reached yet as quietly as the globe does (Globe3D: faint unless visited)
  const mapPlaces = useMemo(() => points.map((p) => ({ lat: p.lat, lng: p.lng, weight: p.weight, label: p.name, slug: p.slug, dim: !p.visited })), [points]);
  const current = useMemo(() => (here ? { lat: here.p.lat!, lng: here.p.lng!, name: here.p.name, label: here.p.name } : null), [here]);
  const sel = selected ? bySlug.get(selected) ?? null : null;
  const selTally = sel ? tallies?.get(sel.slug) ?? (tallies ? NO_TALLY : null) : null;
  const focus = useMemo(() => {
    if (focusN === 0) return null;
    const p = sel && sel.lat != null ? sel : here?.p;
    // while the journey plays, the turn to the next place has to end before the month does
    return p ? { lat: p.lat!, lng: p.lng!, altitude: sel ? 1.25 : 1.9, n: focusN, ms: playing ? Math.round(Math.min(1000, (STEP_MS / speed) * 0.85)) : 1000 } : null;
  }, [focusN]); // eslint-disable-line react-hooks/exhaustive-deps
  // places with something on record that the journey never stands on (drawn faint): see the note under the scrubber
  const offJourney = useMemo(() => points.reduce((n, p) => n + (p.visited ? 0 : 1), 0), [points]);

  /* the story of the month: journeys made in it, and a key date if one falls in it */
  const keyDates = useMemo(() => (overview ? [] : KEY_DATES.filter((k) => k.date.slice(0, 7) === ym)), [ym, overview]);
  /* the whole record at a glance: totals, and the places where the most was spoken and written */
  const whole = useMemo(() => {
    let nT = 0, nL = 0; const rows: { p: Place; talks: number; letters: number }[] = [];
    for (const [slug, t] of tallies ?? []) { nT += t.talks; nL += t.letters; const p = bySlug.get(slug); if (p) rows.push({ p, talks: t.talks, letters: t.letters }); }
    rows.sort((a, b) => b.talks + b.letters - (a.talks + a.letters) || a.p.name.localeCompare(b.p.name));
    return { nT, nL, rows };
  }, [tallies, bySlug]);
  const firstMonth = useMemo(() => { const k = activity.a.findIndex((v) => v > 0); return lo + Math.max(0, k); }, [activity, lo]);

  /* play loop + URL */
  const stayRef = useRef<number | null>(null); stayRef.current = cur ? stayAt : null;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (byStay) {      // stay by stay; after the last stay: the whole record again
        const i = stayRef.current, next = i == null ? 0 : i + 1;
        if (next >= route.length) { setStayAt(null); setMonth(null); setPlaying(false); } else goStay(next);
        return;
      }
      const cur = monthRef.current;
      if (cur == null) setPlaying(false); else if (cur >= hi) { setMonth(null); setPlaying(false); } else setMonth(cur + 1);      // after the last month: the whole record again
    }, STEP_MS / speed);
    return () => window.clearInterval(id);
  }, [playing, hi, speed, byStay, route]); // eslint-disable-line react-hooks/exhaustive-deps
  // ?stay= in the address: shown as soon as the stays are known
  useEffect(() => {
    const want = wantStay.current; if (!want || !route.length) return;
    wantStay.current = null;
    const i = route.findIndex((x) => x.from <= want && x.to >= want); if (i >= 0) goStay(i);
  }, [route]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!overview && (follow || !playing)) setFocusN((n) => n + 1); }, [month, overview, here?.p.slug]); // eslint-disable-line react-hooks/exhaustive-deps
  /* A place named in the address (?place=…: "On the globe" on a place page, a shared link) is faced as soon as the
     places are known — choosing a place on the page turns the globe to it, and so must arriving with one. */
  const arrived = useRef(!params.get("place"));
  useEffect(() => { if (!arrived.current && sel) { arrived.current = true; setFocusN((n) => n + 1); } }, [sel]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (overview) next.delete("m"); else next.set("m", ym);
      if (selected) next.set("place", selected); else next.delete("place");
      if (cur) next.set("stay", cur.from); else if (!wantStay.current) next.delete("stay");
      if (next.toString() !== new URLSearchParams(window.location.search).toString()) setParams(next, { replace: true, preventScrollReset: true });
    }, 350);
    return () => window.clearTimeout(t);
  }, [month, overview, selected, cur?.from, route.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // from the whole record, play starts at the first month that has a record (stay by stay: at the first stay)
  const toggle = () => {
    if (!playing && byStay && route.length) { if (overview) goStay(0); else if (!cur) goStay(stayFor(month) ?? 0); }
    else if (!playing && overview) setMonth(firstMonth);
    setSelected(null); setPlaying((p) => !p);
  };
  const pick = (slug: string) => { setPlaying(false); setSelected(slug); setFocusN((n) => n + 1); };
  const step = (d: number) => {
    setPlaying(false);
    if (byStay && route.length) {
      if (overview) { if (d < 0) goStay(route.length - 1); return; }
      if (stayAt == null || !cur) { const k = stayFor(month); if (k == null) { if (d > 0) setMonth(null); else goStay(route.length - 1); } else goStay(d > 0 ? k : Math.max(0, k - 1)); return; }
      if (stayAt + d >= route.length) { setStayAt(null); setMonth(null); } else goStay(Math.max(0, stayAt + d));
      return;
    }
    setMonth(overview ? (d < 0 ? hi : null) : month + d > hi ? null : Math.max(lo, month + d));
  };
  /** a month chosen on the scrubber; stay by stay, its first stay is shown (a month without one is shown as a month) */
  const toMonth = (m: number | null) => { setPlaying(false); setMonth(m); setStayAt(m != null && byStay ? stayFor(m, false) : null); };
  const stepBy = (k: "month" | "stay") => { setByStay(k === "stay"); setStayAt(k === "stay" && !overview ? stayFor(month, false) : null); };
  useEffect(() => { if (mode !== "3d" || failed) setReady3d(false); }, [mode, failed]);

  const error = places.error ?? journey.error;
  const use3d = mode === "3d" && webgl && !failed;
  const stageH = Math.max(h, 320);
  const unit = tallies ? TALKS_LETTERS : "";
  const flat = <MiniMap places={mapPlaces} legs={legs2d} current={current} activeSlug={selected} labels={w < 640 ? 5 : 14} zoomable height={stageH} onSelect={(p) => p.slug && pick(p.slug)} unit={unit} ariaLabel="Map of the places Śrīla Prabhupāda visited, with the journeys between them" className="rounded-none" />;
  // the light stand-in while the 3D chunk is on its way: the same data on an SVG half-globe, framed like the 3D view
  const standIn = (
    <>
      <MiniMap places={mapPlaces} legs={legs2d} current={current} activeSlug={selected} labels={w < 640 ? 4 : 9} center={sel && sel.lat != null ? { lat: sel.lat, lng: sel.lng! } : current ?? VIEW0} globeFill={0.7} height={stageH}
        onSelect={(p) => p.slug && pick(p.slug)} unit={unit} ariaLabel="Globe of the places Śrīla Prabhupāda visited, with the journeys between them" className="rounded-none" />
      <div role="status" className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full border border-line bg-surface/90 px-3 py-1 text-xs text-muted shadow-sm">Loading the 3D globe…</div>
    </>
  );
  // slider geometry: the thumb travels between 8 px insets; ticks and bars are placed on the same travel
  // and its stops are the months lo…hi plus one last stop for the whole record
  const stops = hi - lo + 1;
  const ticks = useMemo(() => {
    const every = stops < 30 ? 3 : 12; const all: number[] = [];
    for (let i = lo; i <= hi; i++) if (i % every === 0) all.push(i);
    const name = (i: number) => (every === 3 ? `${MONTHS[i % 12].slice(0, 3)} ${M0 + Math.floor(i / 12)}` : String(M0 + Math.floor(i / 12)));
    const wide = Math.max(sliderW, 200), px = (i: number) => 8 + (wide - 16) * ((i - lo) / stops);
    let keep = all;
    if (sliderW < 520) keep = all.length > 2 ? [all[0], all[Math.floor(all.length / 2)]] : all.slice(0, 1);      // a phone: two dates and the last stop
    else { const room = Math.max(2, Math.floor(wide / (every === 3 ? 62 : 46))); const n = Math.max(1, Math.ceil(all.length / room)); keep = all.filter((_, k) => k % n === 0); }
    return keep.filter((i) => px(i) < wide - (every === 3 ? 112 : 84)).map((i) => ({ i, label: name(i) }));      // nothing under the last stop's own label
  }, [lo, hi, stops, sliderW]);
  const at = (i: number) => `calc(8px + (100% - 16px) * ${(i - lo) / stops})`;
  const wholeName = lens.active ? "Whole period" : "All years";
  const nowLabel = overview ? (lens.active ? `All of ${lens.label}` : "All years, 1947–1977")
    : cur && here ? `${fmtRange(cur.from, cur.to)}, in ${here.p.name}` : `${monthName} ${year}${here ? `, ${here.kind} ${here.p.name}` : ""}`;
  /* the stays of the month on the route, in their order (step "Stay": numbered in the side panel, each one a step) */
  const monthRoute = useMemo(() => (overview ? [] : route.flatMap((s, i) => (s.from <= monthEnd && s.to >= monthStart ? [{ s, i }] : []))), [route, monthStart, monthEnd, overview]);
  const stayNo = cur ? { n: monthRoute.findIndex((x) => x.s === cur) + 1, of: monthRoute.length } : null;
  const stayList = useRef<HTMLOListElement>(null);
  useEffect(() => {      // the stay shown stays in view inside its list (the list scrolls, never the page)
    const ol = stayList.current, b = ol?.querySelector<HTMLElement>('[aria-current="step"]');
    if (ol && b && (b.offsetTop < ol.scrollTop || b.offsetTop + b.offsetHeight > ol.scrollTop + ol.clientHeight)) ol.scrollTop = b.offsetTop - 2;
  }, [cur]);
  const outside = lens.active && ((!!lens.to && monthStart > lens.to) || (!!lens.from && monthEnd < lens.from));

  return (
    <Page wide>
      <PageHeader eyebrow="The journey, month by month" title="Globe"
        lede="Where the dated talks and letters place Śrīla Prabhupāda, month by month. Press play to follow the journey, or select a place to see what was spoken and written there."
        actions={webgl && !failed ? (
          <div className="flex rounded-full border border-line bg-surface p-0.5 text-sm" role="group" aria-label="Map style">
            <button type="button" aria-pressed={mode === "3d"} onClick={() => setMode("3d")} className={cn("flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11", mode === "3d" ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}><Globe2 className="size-3.5" aria-hidden />Globe</button>
            <button type="button" aria-pressed={mode === "2d"} onClick={() => setMode("2d")} className={cn("flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11", mode === "2d" ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}><MapIcon className="size-3.5" aria-hidden />Flat map</button>
          </div>
        ) : undefined} />
      <LensBanner className="mb-4" />
      {error ? <ErrorState error={error} /> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="card relative overflow-hidden">
            <div ref={setStage} className="relative h-[58vh] min-h-[340px] w-full lg:h-[calc(100vh-330px)] lg:min-h-[460px]" style={{ background: "radial-gradient(ellipse at 50% 40%, var(--raised), var(--surface) 70%)" }}>
              {places.isLoading ? <div className="absolute inset-0 grid place-items-center"><Loading label="Finding the places…" /></div>
                : use3d && w > 0 ? (
                  <Boundary fallback={flat} onError={() => setFailed("load")}>
                    <Suspense fallback={standIn}>
                      {/* the stand-in stays up until the 3D globe has drawn a frame at its real size */}
                      {!(ready3d && world.data) && standIn}
                      {world.data && (
                        <div className={cn("absolute inset-0 isolate", !ready3d && "pointer-events-none opacity-0")}>
                          <Globe3D world={world.data} points={points} arcs={arcs} current={current} focus={focus} activeSlug={selected} colors={colors} width={w} height={stageH} onSelect={pick} onFail={() => setFailed("webgl")} onReady={() => setReady3d(true)} />
                        </div>
                      )}
                    </Suspense>
                  </Boundary>
                ) : flat}
              <div className="pointer-events-none absolute left-4 top-3">
                {overview ? (
                  <>
                    <div className="font-display text-3xl font-semibold leading-none text-ink sm:text-4xl">{lens.active ? lens.label : "All years"}</div>
                    <div className="label mt-1.5 text-accent">{lens.active ? "The whole period" : "1947 – 1977"}</div>
                    <div className="mt-2 max-w-[13rem] text-sm text-muted max-sm:hidden">every place and journey on record</div>
                  </>
                ) : (
                  <>
                    <div className="font-display text-4xl font-semibold tabular-nums leading-none text-ink sm:text-5xl">{year}</div>
                    <div className="label mt-1 text-accent">{monthName}</div>
                    {here && <div className="mt-2 text-sm text-muted">{here.kind} <span className="font-medium text-ink">{here.p.name}</span></div>}
                    {cur && <div className="mt-0.5 text-xs tabular-nums text-faint">{fmtRange(cur.from, cur.to)}</div>}
                  </>
                )}
              </div>
              <dl className="pointer-events-none absolute right-4 top-3 text-right text-xs text-muted tabular-nums">
                <div><dd className="inline font-semibold text-ink">{nf(visited.size)}</dd> <dt className="inline">{visited.size === 1 ? "place" : "places"}{overview ? " on the journey" : " so far"}</dt></div>
                {overview && offJourney > 0 && <div><dd className="inline font-semibold text-ink">{nf(offJourney)}</dd> <dt className="inline">more with records, no stay</dt></div>}
                <div><dd className="inline font-semibold text-ink">{nf(legCount)}</dd> <dt className="inline">{legCount === 1 ? "journey" : "journeys"} between them</dt></div>
                {km >= 1 && <div><dd className="inline font-semibold text-ink">{nf(km < 1000 ? Math.round(km / 10) * 10 : Math.round(km / 1000) * 1000)} km</dd> <dt className="inline">in straight lines</dt></div>}
              </dl>
              {(monthLegs.length > 0 || keyDates.length > 0 || cur) && (
                <ul className="pointer-events-none absolute bottom-3 left-3 max-w-[min(26rem,calc(100%-4.5rem))] space-y-0.5 rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted shadow-sm backdrop-blur-sm" aria-label={`In ${monthName} ${year}`}>
                  {keyDates.map((k) => <li key={k.date}><span className="tabular-nums text-faint">{dayMonth(k.date)}</span> <span className="font-medium text-ink">{k.label}</span> <span className="text-faint">· from the biography</span></li>)}
                  {cur && stayNo && stayNo.n > 0 && here && <li><span className="font-medium text-ink">{here.p.name}</span> <span className="tabular-nums">{fmtRange(cur.from, cur.to)}</span> <span className="tabular-nums text-faint">· stay {nf(stayNo.n)} of {nf(stayNo.of)} this month</span></li>}
                  {/* a stay shown: the journeys of the month so far, the latest — the one into the stay — first */}
                  {(cur ? [...monthLegs].reverse() : monthLegs).slice(0, 3).map((l, i) => <li key={l.date + i} className={cn(cur && l.date !== cur.from && "opacity-70")}><span className="tabular-nums text-faint">{dayMonth(l.date)}</span> <span className="font-medium text-ink">{l.a.name} → {l.b.name}</span> <span className="tabular-nums text-faint">· {nf(Math.round(l.km / 10) * 10)} km</span></li>)}
                  {monthLegs.length > 3 && <li className="text-faint">and {nf(monthLegs.length - 3)} more {monthLegs.length - 3 === 1 ? "journey" : "journeys"} this month{cur ? " so far" : ""}</li>}
                </ul>
              )}
            </div>

            {/* time machine */}
            <div className="border-t border-line p-3 sm:p-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                <button type="button" className={iconBtn} aria-label={byStay ? (overview ? "Last stay of the period" : "Previous stay") : overview ? "Last month of the period" : "Previous month"} onClick={() => step(-1)} disabled={!overview && (byStay && route.length ? stayAt === 0 && !!cur : month <= lo)}><SkipBack className="size-4" /></button>
                <button type="button" onClick={toggle} aria-label={playing ? "Pause" : overview ? "Play the journey from its first month" : "Play the journey from this month"} className="btn btn-primary btn-icon btn-lg">
                  {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
                </button>
                <button type="button" className={iconBtn} aria-label={byStay ? (cur && stayAt === route.length - 1 ? wholeName : "Next stay") : !overview && month >= hi ? wholeName : "Next month"} onClick={() => step(1)} disabled={overview}><SkipForward className="size-4" /></button>
                <div className="min-w-0 flex-1 pl-1 text-sm leading-snug text-muted sm:hidden">{nowLabel}</div>
                {/* the scrubber: its own row on a phone */}
                <div ref={setSlider} className="relative h-12 min-w-0 basis-full sm:ml-1 sm:flex-1 sm:basis-0">
                  <svg className="absolute top-0 h-7" style={{ left: `calc(8px - (100% - 16px) / ${2 * stops})`, width: "calc(100% - 16px)" }} viewBox={`0 0 ${stops} 28`} preserveAspectRatio="none" aria-hidden>
                    {activity.a.map((v, k) => v > 0 && <rect key={k} x={k + 0.12} width={0.76} y={28 - Math.max(1.5, (v / activity.max) * 27)} height={Math.max(1.5, (v / activity.max) * 27)} fill={!overview && lo + k === month ? "var(--ink)" : overview || lo + k < month ? "var(--accent)" : "var(--faint)"} opacity={overview || lo + k <= month ? 0.95 : 0.4} />)}
                  </svg>
                  <input type="range" min={lo} max={hi + 1} step={1} value={overview ? hi + 1 : month} onChange={(e) => { const v = +e.target.value; toMonth(v > hi ? null : v); }}
                    aria-label={`Month; the last stop is ${wholeName.toLowerCase()}`} aria-valuetext={nowLabel} className="absolute inset-x-0 top-2 h-10 w-full cursor-pointer accent-[var(--accent)] max-sm:top-1 max-sm:h-11" />
                  <div className="absolute inset-x-0 bottom-0 h-3.5 text-[11px] tabular-nums text-faint" aria-hidden>
                    {ticks.map((t) => <button key={t.i} type="button" tabIndex={-1} onClick={() => toMonth(t.i)} className="absolute top-0 -translate-x-1/2 whitespace-nowrap hover:text-accent" style={{ left: at(t.i) }}>{t.label}</button>)}
                    <button type="button" tabIndex={-1} onClick={() => toMonth(null)} className={cn("absolute right-0 top-0 whitespace-nowrap hover:text-accent", overview && "font-semibold text-accent")}>{wholeName}</button>
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
                <div role="group" aria-label="Step of the journey" className="flex items-center gap-0.5">
                  <span aria-hidden className="mr-1.5">Step</span>
                  {(["month", "stay"] as const).map((k) => <button key={k} type="button" aria-pressed={byStay === (k === "stay")} onClick={() => stepBy(k)} className={cn("tab justify-center px-2.5 py-1 text-xs max-sm:min-h-11", byStay === (k === "stay") && "is-active")}>{k === "month" ? "Month" : "Stay"}</button>)}
                </div>
                <div role="group" aria-label="Speed of the journey" className="flex items-center gap-0.5">
                  <span aria-hidden className="mr-1.5">Speed</span>
                  {SPEEDS.map((v) => <button key={v} type="button" aria-pressed={speed === v} aria-label={`${v}× speed`} onClick={() => setSpeed(v)} className={cn("tab justify-center px-2.5 py-1 text-xs tabular-nums max-sm:min-h-11 max-sm:min-w-11", speed === v && "is-active")}>{v}×</button>)}
                </div>
                {use3d && <label className="inline-flex cursor-pointer items-center gap-2 max-sm:min-h-11"><input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} className="size-4 accent-[var(--accent)]" />The globe turns with the journey while it plays</label>}
                {/* the address holds the month, the place and the stay shown */}
                <CopyViewLink className="max-sm:h-11 sm:ml-auto" />
              </div>
              <p className="mt-2 text-xs leading-snug text-faint">
                Bars: talks and letters per month (tallest {nf(activity.max)}). Journeys are read from where consecutive dated records were made; distances are great-circle lines between those places.
                {" "}Step “Stay” moves from stay to stay in the order of the record: the marker goes to each place in turn, and only the journey into the stay shown moves along its line, from where it came.
                {overview && offJourney > 0 && <> {nf(offJourney)} of the {nf(points.length)} places shown {offJourney === 1 ? "is" : "are"} faint: something was recorded there, but the journey has no stay there{lens.active ? " in this period" : ""}. A stay is made of days, a day belongs to the place where the most was recorded on it, and a record without a full date belongs to no day.</>}
                {failed === "webgl" && <> This device cannot draw the 3D globe, so the flat map is shown; everything else on the page works the same.</>}
                {failed === "load" && <> The 3D globe could not be loaded, so the flat map is shown; reload the page to try again.</>}
              </p>
              {/* the places of the map as a list: its circles are small targets on a phone (A9b-29) */}
              <MapPlaceList places={mapPlaces} unit={unit} activeSlug={selected} onSelect={(p) => p.slug && pick(p.slug)} className="mt-3" />
            </div>
          </div>

          {/* side panel */}
          <aside className="flex min-h-0 flex-col gap-4" aria-live={playing ? "off" : "polite"}>
            {sel && (
              <div className="card relative p-4">
                <button type="button" aria-label="Close place" onClick={() => setSelected(null)} className="absolute right-2 top-2 grid size-9 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-accent max-sm:size-11"><X className="size-4" /></button>
                <div className="label">{sel.country || "Place"}</div>
                <h2 className="h-card mt-1 pr-10 text-2xl">{sel.name}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><dt className="label">Talks</dt><dd className="font-display text-xl tabular-nums text-ink">{selTally ? nf(selTally.talks) : "…"}</dd></div>
                  <div><dt className="label">Letters</dt><dd className="font-display text-xl tabular-nums text-ink">{selTally ? nf(selTally.letters) : "…"}</dd></div>
                  <div><dt className="label">First record</dt><dd className="text-ink">{selTally ? (selTally.first ? fmtDate(selTally.first, { day: "numeric", month: "short", year: "numeric" }) : "—") : "…"}</dd></div>
                  <div><dt className="label">Last record</dt><dd className="text-ink">{selTally ? (selTally.last ? fmtDate(selTally.last, { day: "numeric", month: "short", year: "numeric" }) : "—") : "…"}</dd></div>
                </dl>
                {lens.active && <p className="mt-2 text-xs text-faint">Within {lens.label}.</p>}
                <Link to={to.place(sel.slug)} className="btn btn-sm mt-4 max-sm:h-11">Open {sel.name} <ArrowRight className="size-4" aria-hidden /></Link>
              </div>
            )}
            {overview ? (
              <div className="card flex min-h-0 flex-1 flex-col p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="h-card">{lens.active ? `All of ${lens.label}` : "The whole record"}</h2>
                  <Link to={to.timeline()} className="inline-flex min-h-8 shrink-0 items-center text-xs text-accent hover:underline max-sm:min-h-11">On the timeline</Link>
                </div>
                <div className="mt-1 text-xs tabular-nums text-muted">{recordsLoading ? "Counting…" : `${nf(whole.nT)} ${whole.nT === 1 ? "talk" : "talks"} · ${nf(whole.nL)} ${whole.nL === 1 ? "letter" : "letters"} with a known place`}</div>
                <p className="mt-3 text-sm text-muted">Press play to follow the journey month by month, or select a place. These are the places where the most was spoken and written:</p>
                {recordsLoading ? <Loading /> : whole.rows.length === 0 ? <p className="py-8 text-center text-sm text-muted">Nothing with a known place falls inside the time lens.</p> : (
                  <ol className="scrollbar-thin mt-2 max-h-[min(52vh,520px)] min-h-0 flex-1 overflow-auto">
                    {whole.rows.slice(0, 20).map(({ p, talks: nt, letters: nl }, i) => (
                      <li key={p.slug}>
                        <button type="button" onClick={() => pick(p.slug)} aria-pressed={selected === p.slug} className={cn("flex w-full items-baseline gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent", selected === p.slug && "bg-accent-soft")}>
                          <span className="w-5 shrink-0 text-right text-xs tabular-nums text-faint">{i + 1}</span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-ink">{p.name}</span><span className="block truncate text-xs text-muted">{p.country}</span></span>
                          <span className="shrink-0 text-right text-xs tabular-nums text-muted">{nf(nt)} {nt === 1 ? "talk" : "talks"}<br />{nf(nl)} {nl === 1 ? "letter" : "letters"}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                )}
                <Link to={to.places()} className="mt-2 border-t border-line pt-2 text-sm font-medium text-accent hover:underline max-sm:min-h-11">All {nf(whole.rows.length)} places <ArrowRight className="inline size-3.5" aria-hidden /></Link>
              </div>
            ) : (
            <div className="card flex min-h-0 flex-1 flex-col p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="h-card">{monthName} {year}</h2>
                <Link to={`${to.timeline()}?from=${monthStart}&to=${monthEnd}`} className="inline-flex min-h-8 shrink-0 items-center text-xs text-accent hover:underline max-sm:min-h-11">On the timeline</Link>
              </div>
              <div className="mt-1 text-xs tabular-nums text-muted">{recordsLoading ? "Counting…" : [nTalks ? `${nf(nTalks)} ${nTalks === 1 ? "talk" : "talks"}` : "", nLetters ? `${nf(nLetters)} ${nLetters === 1 ? "letter" : "letters"}` : ""].filter(Boolean).join(" · ") || "no talks or letters"}</div>
              {whereabouts.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {whereabouts.map(([slug, n]) => { const p = bySlug.get(slug); return (
                    <button key={slug} type="button" onClick={() => pick(slug)} aria-pressed={selected === slug} title={`${p?.name ?? slug}: records on a stay covering ${n} ${n === 1 ? "day" : "days"} of this month`} className={cn("chip transition-colors hover:border-accent hover:text-ink max-sm:min-h-11 max-sm:px-3", selected === slug && "border-accent/40 bg-accent-soft text-accent")}>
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
                          ? <Link to={to.day(r.d)} className="label mt-1 flex items-center px-3 py-1.5 hover:text-accent max-sm:min-h-11">{fmtDate(r.d, { weekday: "short", day: "numeric", month: "short" })}</Link>
                          : <div className="label mt-1 px-3 py-1.5">Day not recorded</div>)}
                        {r.L ? <TalkRow l={r.L} showDate={false} /> : <LetterRow l={r.T!} showDate={false} />}
                      </div>
                    )} />
                )}
              </div>
              {byStay && monthRoute.length > 0 ? (
                <div className="mt-2 border-t border-line pt-2">
                  <div className="text-xs text-faint">The stays of this month, in the order of the record:</div>
                  {/* a list of its own height, so that the page does not jump while the journey plays; the stay shown is kept in view */}
                  <ol ref={stayList} className="scrollbar-thin relative mt-1 max-h-36 space-y-px overflow-y-auto">
                    {monthRoute.map(({ s, i }, k) => (
                      <li key={s.from}>
                        <button type="button" onClick={() => { setPlaying(false); goStay(i); }} aria-current={cur === s ? "step" : undefined}
                          className={cn("flex w-full items-baseline gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 max-sm:items-center", cur === s && "bg-accent-soft")}>
                          <span className="w-4 shrink-0 text-right tabular-nums text-faint">{nf(k + 1)}</span>
                          <span className={cn("min-w-0 flex-1 truncate font-medium", cur === s ? "text-accent" : "text-ink")}>{bySlug.get(s.place)?.name ?? s.place}</span>
                          <span className="shrink-0 tabular-nums text-muted">{fmtRange(s.from, s.to)}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : monthStays.length > 0 && <p className="mt-2 border-t border-line pt-2 text-xs text-faint">Stays this month: {monthStays.slice(0, 4).map((s) => `${bySlug.get(s.place)?.name ?? s.place} (${fmtRange(s.from, s.to)})`).join(" · ")}{monthStays.length > 4 ? ` · and ${nf(monthStays.length - 4)} more` : ""}</p>}
            </div>
            )}
          </aside>
        </div>
      )}
    </Page>
  );
}
