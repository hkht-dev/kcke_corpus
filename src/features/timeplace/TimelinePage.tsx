/* Master timeline 1947–1977: one life on one axis.
   Rows, top to bottom: the time axis · key dates · where he was (stays coloured by region, with the journeys between
   them) · five lanes of letters and talks. Zooming runs from all thirty-one years (bars: items per period) through
   single items (dots) down to one day (titled labels). The canvas is drawn outside React; the list under the chart holds
   the same items as links, and records without a full date are listed beside it instead of being left out. */
import { startTransition, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { brushX, easeCubicInOut, easeCubicOut, scaleUtc, select, zoom as d3zoom, zoomIdentity, type BrushBehavior, type ZoomBehavior, type ZoomTransform } from "d3";
import { ArrowRight, ChevronLeft, ChevronRight, Download, Focus, Maximize2, Minus, Plus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub, Stay } from "@/lib/types";
import { catLabel, fmtDate, to } from "@/lib/refs";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Empty, ErrorState, LegendToggle, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useTimeLens } from "@/lib/store";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import {
  DAY, DateJump, KEY_DATES, LANES, LaneIcon, LetterRow, NOTE_MAX_WORDS, REGIONS, REGION_EDGE, TOUCH, TalkRow, VirtualList, alpha, distanceKm, fmtRange, iconBtn, isIso, isoToMs, msToIso,
  partialDate, partialNote, partialSpan, readTranscriptNote, recordDate, regionOf, regionPaint, useMedia, useSize, useStays, useThemeColors, type KeyDate as KeyDateBase,
} from "./shared";
import { periodPath } from "./period";
import { laneOfRecord, loadFullRecords, thinCat, thinOf, useFullRecord, useTimelineRecords, type FullRecord } from "./dayData";

const FULL: [number, number] = [Date.UTC(1947, 0, 1), Date.UTC(1978, 0, 1)];
const MIN_SPAN = DAY;                                  // one day can fill the chart
const AXIS_H = 26, EV_H = 20, STRIP_H = 24, GAP = 6, OV_H = 46;
const STRIP_TOP = AXIS_H + EV_H + 2, LANES_TOP = STRIP_TOP + STRIP_H + GAP + 2;
const DOT_PX = 7, PILL_PX = 84;                        // pixels per day at which bars become dots, and dots become titled labels
const PILL_H = 16, PILL_STEP = 18;
const YEARS = Array.from({ length: 31 }, (_, i) => 1947 + i);
const FONT = "'Vani Diacritics Sans', 'Inter Variable', ui-sans-serif, system-ui, sans-serif"; // --font-sans: the IAST letters from the small cut (A9c-03)
/** Bar widths in days: the narrowest of these that is at least three pixels wide. */
const BIN_LADDER = [1, 2, 3, 7, 14, 28, 56, 84, 112, 168, 224, 336];
const binDaysFor = (pxDay: number) => BIN_LADDER.find((b) => b * pxDay >= 3) ?? BIN_LADDER[BIN_LADDER.length - 1];
const binLabel = (b: number) => (b === 1 ? "one day" : b === 7 ? "one week" : b % 7 === 0 ? `${b / 7} weeks` : `${b} days`);
const modeOf = (pxDay: number): "bars" | "dots" | "pills" => (pxDay >= PILL_PX ? "pills" : pxDay >= DOT_PX ? "dots" : "bars");

const F_DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const F_WDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const F_MON = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const F_FULL = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const F_MY = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const shortDate = (iso: string) => fmtDate(iso, { day: "numeric", month: "short", year: "numeric" });
/** 44 px for a finger on any touch screen — a tablet held upright is wider than the phone breakpoint, and touched all the same */
const COARSE = "[@media(pointer:coarse)]:min-h-11";
const COARSE_PAD = "[@media(pointer:coarse)]:py-3.5";

interface Item { ms: number; day: number; lane: number; stack: number; lec?: LectureStub; let?: LetterStub }
interface StayX { a: number; b: number; s: Stay; name: string; region: 0 | 1 | 2; geo: { lat: number; lng: number } | null }
/** What lies between two consecutive stays: a journey when the place changes, otherwise a stretch without dated records. */
interface Leg { a: number; b: number; from: StayX; to: StayX; move: boolean; km: number | null }
interface KeyDate extends KeyDateBase { ms: number }
interface Loose { key: string; from: string; to: string; lec?: LectureStub; let?: LetterStub }
type Hit =
  | { kind: "item"; it: Item } | { kind: "bin"; lane: number; a: number; b: number; n: number } | { kind: "day"; day: number; lane: number; n: number }
  | { kind: "stay"; st: StayX } | { kind: "leg"; leg: Leg } | { kind: "event"; ev: KeyDate } | null;


function buildItems(talks: LectureStub[], letters: LetterStub[]): Item[] {
  const out: Item[] = [];
  for (const l of letters) if (isIso(l.d)) { const ms = isoToMs(l.d); if (ms >= FULL[0] && ms < FULL[1]) out.push({ ms, day: Math.round(ms / DAY), lane: 0, stack: 0, let: l }); }
  for (const l of talks) if (isIso(l.d)) { const ms = isoToMs(l.d); if (ms >= FULL[0] && ms < FULL[1]) out.push({ ms, day: Math.round(ms / DAY), lane: laneOfRecord(l), stack: 0, lec: l }); }
  out.sort((a, b) => a.ms - b.ms || a.lane - b.lane);
  let prev = -1; const cnt = [0, 0, 0, 0, 0];
  for (const it of out) { if (it.day !== prev) { cnt.fill(0); prev = it.day; } it.stack = cnt[it.lane]++; }
  return out;
}
function lowerBound(items: Item[], ms: number) { let lo = 0, hi = items.length; while (lo < hi) { const m = (lo + hi) >> 1; if (items[m].ms < ms) lo = m + 1; else hi = m; } return lo; }
const clampDomain = (d0: number, d1: number): [number, number] => {
  const span = Math.min(FULL[1] - FULL[0], Math.max(MIN_SPAN, d1 - d0));
  let a = (d0 + d1) / 2 - span / 2;
  if (span <= MIN_SPAN) a = Math.floor((d0 + d1) / 2 / DAY) * DAY;      // at the closest zoom the view is exactly one calendar day
  if (a < FULL[0]) a = FULL[0];
  if (a + span > FULL[1]) a = FULL[1] - span;
  return [a, a + span];
};
/** The calendar days at least partly in view, as day numbers (a sliver under five minutes at either edge does not count). */
const EDGE = 5 * 60_000;
const viewDays = (r: [number, number]): [number, number] => { const a = Math.floor((r[0] + EDGE) / DAY); return [a, Math.max(a, Math.floor((r[1] - EDGE) / DAY))]; };
const itemTitle = (it: Item) => (it.lec ? it.lec.t || it.lec.id : `Letter to ${it.let!.to || "unknown recipient"}`);
const itemHref = (it: Item) => (it.lec ? to.lecture(it.lec.id) : to.letter(it.let!.id));
/** Talk files read to see whether they hold a transcript: id → the source's note, null when the file holds a transcript,
    undefined while it is being read (or could not be). Only files short enough to be a note are ever opened. */
type Notes = Map<string, string | null | undefined>;
/** Full rows of records read from timeline.json (dayData.ts): id → the row, undefined while its year file is on its way. */
type Fulls = Map<string, FullRecord | undefined>;
/** What one item is: "Class", "Letter" — "Recording, no transcript" for a talk file that holds only a note of the source
    (see shared.tsx). "" while such a short file has not been read yet: its kind is left out then, never guessed. */
const itemKind = (it: Item, notes: Notes, fulls?: Fulls) => {
  const l = it.lec; if (!l) return "Letter";
  const t = thinOf(l);
  if (t) {      // from timeline.json: its row carries the note of a file without a transcript; lanes 1 and 2 name their category
    if (t.note != null) return "Recording, no transcript";
    const cat = thinCat(t) || (fulls?.get(l.id)?.l as LectureStub | undefined)?.cat;
    return cat == null ? "" : catLabel(cat || "talk");
  }
  if (l.wc > NOTE_MAX_WORDS) return catLabel(l.cat || "talk");
  const n = notes.get(l.id); return n === undefined ? "" : n === null ? catLabel(l.cat || "talk") : "Recording, no transcript";
};
/** "Class · 14 March 1973 · Calcutta" */
const itemLine = (it: Item, notes: Notes, fulls?: Fulls) => [itemKind(it, notes, fulls), fmtDate(msToIso(it.ms)), it.lec?.loc ?? it.let?.loc].filter(Boolean).join(" · ");
const laneWord = (lane: number, n: number) => (n === 1 ? LANES[lane].one : LANES[lane].label).toLowerCase();
/** A sum over every kind is a number of records: a talk file can hold a recording without a transcript, so "talks" would say too much. */
const records = (n: number) => `${nf(n)} ${n === 1 ? "record" : "records"}`;

/** Axis ticks that never go below a day: the records carry dates, not hours. */
function axisTicks(t0: number, t1: number, pxDay: number): { t: number; label: string; strong: boolean }[] {
  const out: { t: number; label: string; strong: boolean }[] = [];
  if (pxDay >= 12) {
    const step = pxDay >= 64 ? 1 : pxDay >= 32 ? 2 : 7;
    for (let d = Math.ceil(t0 / DAY); d * DAY <= t1; d++) {
      if (step > 1 && (((d - 4) % step) + step) % step !== 0) continue;       // day 4 of the epoch was a Monday: weekly ticks fall on Mondays
      const t = d * DAY;
      out.push({ t, label: (pxDay >= 110 ? F_WDAY : F_DAY).format(t), strong: new Date(t).getUTCDate() === 1 });
    }
    return out;
  }
  const pxMonth = pxDay * 30.44;
  const step = pxMonth >= 46 ? 1 : pxMonth >= 16 ? 3 : pxMonth >= 3.7 ? 12 : pxMonth >= 1.85 ? 24 : 60;
  const d0 = new Date(t0);
  let k = Math.ceil((d0.getUTCFullYear() * 12 + d0.getUTCMonth()) / step) * step;
  for (; ; k += step) {
    const y = Math.floor(k / 12), m = k % 12, t = Date.UTC(y, m, 1);
    if (t > t1) break;
    if (t >= t0) out.push({ t, label: m === 0 ? String(y) : F_MON.format(t), strong: m === 0 });
  }
  return out;
}

export default function TimelinePage() {
  const rec = useTimelineRecords(); const journey = useStays(); const places = usePlaces();      // stays: none runs past the day of disappearance
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const colors = useThemeColors();
  const [setWrap, { w: W }] = useSize<HTMLDivElement>();
  const laneH = W < 640 ? 46 : 60;
  const H = LANES_TOP + LANES.length * (laneH + GAP);

  // the site-wide time lens narrows everything on this page (chart, overview, year counts, the feed and the tray) to its period
  const lensFilter = useLensFilter();
  const items = useMemo(() => (rec.talks && rec.letters ? buildItems(rec.talks.filter((l) => lensFilter.test(l.d)), rec.letters.filter((l) => lensFilter.test(l.d))) : []), [rec.talks, rec.letters, lensFilter]);
  const byDay = useMemo(() => { const m = new Map<number, Item[]>(); for (const it of items) { const a = m.get(it.day); if (a) a.push(it); else m.set(it.day, [it]); } return m; }, [items]);
  const placeBy = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p])), [places.data]);
  const stays = useMemo<StayX[]>(() => (journey.data ?? []).filter((s) => isIso(s.from) && isIso(s.to)).map((s) => {
    const p = placeBy.get(s.place);
    return { a: isoToMs(s.from), b: isoToMs(s.to) + DAY, s, name: p?.name ?? s.place.replace(/-/g, " "), region: regionOf(p?.country), geo: p && p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null };
  }), [journey.data, placeBy]);
  const legs = useMemo<Leg[]>(() => {
    const out: Leg[] = [];
    for (let i = 1; i < stays.length; i++) {
      const from = stays[i - 1], cur = stays[i], move = from.s.place !== cur.s.place;
      if (!move && cur.a <= from.b) continue;
      out.push({ a: from.b, b: Math.max(from.b, cur.a), from, to: cur, move, km: move && from.geo && cur.geo ? distanceKm(from.geo, cur.geo) : null });
    }
    return out;
  }, [stays]);
  const journeyCount = useMemo(() => legs.filter((l) => l.move).length, [legs]);
  /** Key dates: the five anchors, plus the first letter and the first talk this collection holds (read from the indexes, whatever the lens). */
  const events = useMemo<KeyDate[]>(() => {
    const out: KeyDate[] = KEY_DATES.map((e) => ({ ...e, ms: isoToMs(e.date) }));      // from the biography; the two "first" dates below are read from the indexes
    let firstLetter: LetterStub | null = null, firstTalk: LectureStub | null = null;
    for (const l of rec.letters ?? []) if (isIso(l.d) && (!firstLetter || l.d < firstLetter.d!)) firstLetter = l;
    for (const l of rec.talks ?? []) if (isIso(l.d) && (!firstTalk || l.d < firstTalk.d!)) firstTalk = l;
    if (firstLetter) out.push({ date: firstLetter.d!, ms: isoToMs(firstLetter.d!), label: `Earliest dated letter in this collection${firstLetter.loc ? ` (${firstLetter.loc})` : ""}`, short: "Earliest letter", from: "records" });
    if (firstTalk) out.push({ date: firstTalk.d!, ms: isoToMs(firstTalk.d!), label: `First recorded talk in this collection${firstTalk.loc ? ` (${firstTalk.loc})` : ""}`, short: "First recorded talk", from: "records" });
    return out.sort((a, b) => a.ms - b.ms);
  }, [rec.letters, rec.talks]);
  /** Records whose day (or month) is not known: they cannot sit on the axis, so they are listed beside it. */
  const loose = useMemo(() => {
    const dated: Loose[] = []; let undatedLetters = 0, undatedTalks = 0;
    const inLens = (a: string, b: string) => !lensFilter.active || ((!lensFilter.to || a <= lensFilter.to) && (!lensFilter.from || b >= lensFilter.from));
    for (const l of rec.talks ?? []) { const p = partialDate(l); if (p) { const [a, b] = partialSpan(p); if (inLens(a, b)) dated.push({ key: l.id, from: a, to: b, lec: l }); } else if (!l.d) undatedTalks++; }
    for (const l of rec.letters ?? []) { const p = partialDate(l); if (p) { const [a, b] = partialSpan(p); if (inLens(a, b)) dated.push({ key: l.id, from: a, to: b, let: l }); } else if (!l.d) undatedLetters++; }
    if (rec.undated) [undatedTalks, undatedLetters] = rec.undated;      // timeline.json holds no undated record: counts.json counts them
    dated.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
    return { dated, undatedLetters, undatedTalks };
  }, [rec.talks, rec.letters, rec.undated, lensFilter]);
  const yearLanes = useMemo(() => { const c: Record<number, number[]> = {}; for (const it of items) { const y = new Date(it.ms).getUTCFullYear(); (c[y] ??= [0, 0, 0, 0, 0])[it.lane]++; } return c; }, [items]);
  const yearCounts = useMemo(() => Object.fromEntries(Object.entries(yearLanes).map(([y, a]) => [y, a.reduce((p, n) => p + n, 0)])) as Record<number, number>, [yearLanes]);
  const maxYear = useMemo(() => Math.max(1, ...Object.values(yearCounts)), [yearCounts]);
  /** The years that have a guided journey of their own ("The year 1973", src/features/journeys/definitions.ts, "year by
      year"): every year from the first year with a dated talk on that holds a talk or letter dated at least to its year.
      Read from the whole collection, not from the lens: the journey is the same whatever the lens shows. */
  const journeyYears = useMemo(() => {
    const ys = new Set<string>(); let first = "9999";
    for (const l of rec.talks ?? []) { const y = (l.d ?? l.dp ?? "").slice(0, 4); if (!y) continue; ys.add(y); if (l.d && y < first) first = y; }
    for (const l of rec.letters ?? []) { const y = (l.d ?? l.dp ?? "").slice(0, 4); if (y) ys.add(y); }
    return new Set([...ys].filter((y) => y >= first));
  }, [rec.talks, rec.letters]);

  /* ---- state that lives outside React for 60fps drawing ---- */
  const lens = useTimeLens();
  const initial = useRef<[number, number]>((() => {
    const f = params.get("from"), t = params.get("to");
    if (isIso(f) && isIso(t) && isoToMs(t) >= isoToMs(f)) return clampDomain(isoToMs(f), isoToMs(t) + DAY);
    const y = Number(params.get("year"));      // ?year=YYYY (Explore charts, atlas links) is shorthand for that whole year
    if (Number.isInteger(y) && y >= YEARS[0] && y <= YEARS[YEARS.length - 1]) return clampDomain(Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1));
    if (isIso(lens.from) && isIso(lens.to) && isoToMs(lens.to) >= isoToMs(lens.from)) return clampDomain(isoToMs(lens.from), isoToMs(lens.to) + DAY);
    return FULL;
  })());
  const yearsRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState<boolean[]>(() => {
    const t = params.get("types"); if (!t) return LANES.map(() => true);
    if (t === "none") return LANES.map(() => false);                          // every kind switched off: a state the page shows, so the address keeps it
    const on = new Set(t.split(",")); const got = LANES.map((l) => on.has(l.key));
    return got.some(Boolean) ? got : LANES.map(() => true);                   // a value that names no kind is ignored
  });
  const [range, setRange] = useState<[number, number]>(initial.current);
  const [armed, setArmed] = useState(false);       // the chart has focus: the wheel zooms it instead of scrolling the page
  const [wheelHint, setWheelHint] = useState(false);
  const domainRef = useRef<[number, number]>(initial.current);
  const tRef = useRef<ZoomTransform>(zoomIdentity);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const brushGRef = useRef<SVGGElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const brushRef = useRef<BrushBehavior<unknown> | null>(null);
  const hoverRef = useRef<{ x: number; y: number; hit: Hit } | null>(null);
  const cursorRef = useRef<Item | null>(null);                  // the item the keyboard has stepped to with [ and ]: drawn with a ring
  const ovSvgRef = useRef<SVGSVGElement>(null);
  /* a single item is named for what it is: a short talk file is read the first time it is named (tooltip, keyboard, download) */
  const qc = useQueryClient();
  const notesRef = useRef<Notes>(new Map());
  const fullsRef = useRef<Fulls>(new Map());
  const noteCame = useRef<() => void>(() => {});                // puts the tooltip and the spoken line right once a file has been read
  const lineOf = useCallback((it: Item) => {
    const l = it.lec; const seen = notesRef.current; const fulls = fullsRef.current;
    if (l && thinOf(l)) {      // read from timeline.json: the kind of a conversation or another talk comes with its year file
      if (itemKind(it, seen, fulls) === "" && !fulls.has(l.id)) { fulls.set(l.id, undefined); void loadFullRecords(qc, [l]).then((m) => { const f = m.get(l.id); if (f) { fulls.set(l.id, f); noteCame.current(); } }); }
    } else if (l && l.wc <= NOTE_MAX_WORDS && !seen.has(l.id)) { seen.set(l.id, undefined); void readTranscriptNote(qc, l).then((n) => { if (n !== undefined) { seen.set(l.id, n); noteCame.current(); } }); }
    return itemLine(it, seen, fulls);
  }, [qc]);
  const targetRef = useRef<[number, number] | null>(null);      // where a running fly-to is heading; null when the view is at rest
  const rafRef = useRef(0); const tweenRef = useRef(0); const rangeTimer = useRef(0); const hintTimer = useRef(0); const brushing = useRef(false);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  const S = useRef({ W: 0, H: 0, laneH: 60, items, byDay, stays, legs, events, colors, enabled, labelW: [0, 0, 0, 0, 0] });
  S.current = { W, H, laneH, items, byDay, stays, legs, events, colors, enabled, labelW: S.current.labelW };
  useLayoutEffect(() => { S.current.labelW = LANES.map((_, i) => labelEls.current[i]?.offsetWidth ?? 0); });
  const x0 = useMemo(() => scaleUtc().domain(FULL).range([0, Math.max(W, 1)]), [W]);

  /* ---- drawing ---- */
  const draw = useCallback(() => {
    const s = S.current; const cv = canvasRef.current; if (!cv || s.W < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (cv.width !== Math.round(s.W * dpr) || cv.height !== Math.round(s.H * dpr)) { cv.width = Math.round(s.W * dpr); cv.height = Math.round(s.H * dpr); }
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const c = s.colors;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, s.W, s.H);
    const x = tRef.current.rescaleX(x0);
    const [t0, t1] = x.domain().map(Number);
    const pxDay = x(DAY) - x(0);
    const mode = modeOf(pxDay);
    const hov = hoverRef.current;
    const cur = cursorRef.current && s.enabled[cursorRef.current.lane] ? cursorRef.current : null;

    // bands: every other year, then every other month, then every other day
    ctx.fillStyle = alpha(c.ink, c.dark ? 0.05 : 0.04);
    if (pxDay >= 60) { for (let d = Math.floor(t0 / DAY); d * DAY < t1; d++) if (d & 1) ctx.fillRect(x(d * DAY), AXIS_H, pxDay, s.H - AXIS_H); }
    else if (pxDay >= 1.5) {
      const d0 = new Date(t0);
      for (let k = d0.getUTCFullYear() * 12 + d0.getUTCMonth(); ; k++) {
        const a = Date.UTC(Math.floor(k / 12), k % 12, 1); if (a > t1) break;
        if (k & 1) { const xa = x(a); ctx.fillRect(xa, AXIS_H, x(Date.UTC(Math.floor(k / 12), (k % 12) + 1, 1)) - xa, s.H - AXIS_H); }
      }
    } else if (pxDay * 365.25 >= 12) {
      for (let y = new Date(t0).getUTCFullYear(); Date.UTC(y, 0, 1) < t1; y++) if (y & 1) { const xa = x(Date.UTC(y, 0, 1)); ctx.fillRect(xa, AXIS_H, x(Date.UTC(y + 1, 0, 1)) - xa, s.H - AXIS_H); }
    }

    // lane backgrounds
    for (let i = 0; i < LANES.length; i++) {
      const y = LANES_TOP + i * (s.laneH + GAP);
      ctx.fillStyle = alpha(c.raised, c.dark ? 0.45 : 0.55);
      ctx.beginPath(); ctx.roundRect(0, y, s.W, s.laneH, 8); ctx.fill();
    }
    // axis + gridlines
    ctx.textBaseline = "middle";
    for (const tk of axisTicks(t0, t1, pxDay)) {
      const px = Math.round(x(tk.t)) + 0.5;
      ctx.strokeStyle = alpha(c.faint, tk.strong ? 0.4 : 0.2); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, AXIS_H - 6); ctx.lineTo(px, s.H); ctx.stroke();
      ctx.font = `${tk.strong ? 600 : 500} 11px ${FONT}`;
      ctx.fillStyle = tk.strong ? c.ink : c.muted; ctx.textAlign = px < 24 ? "left" : px > s.W - 24 ? "right" : "center";
      ctx.fillText(tk.label, px, AXIS_H / 2 - 1);
    }

    // key dates: a diamond, a hairline through the lanes, and a label where there is room
    const evY = AXIS_H + EV_H / 2;
    ctx.font = `600 11px ${FONT}`; ctx.textAlign = "left";
    let labelEnd = -Infinity, prevPx = -Infinity;
    for (let i = 0; i < s.events.length; i++) {
      const e = s.events[i]; const px = x(e.ms + DAY / 2);
      if (px > s.W + 8) break;
      if (px < -8) continue;
      const hot = hov?.hit?.kind === "event" && hov.hit.ev === e;
      ctx.strokeStyle = alpha(c.ink, hot ? 0.5 : 0.16); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(Math.round(px) + 0.5, evY + 5); ctx.lineTo(Math.round(px) + 0.5, s.H); ctx.stroke();
      ctx.fillStyle = hot ? c.accent : c.ink;
      ctx.beginPath(); ctx.moveTo(px, evY - 4.5); ctx.lineTo(px + 4.5, evY); ctx.lineTo(px, evY + 4.5); ctx.lineTo(px - 4.5, evY); ctx.closePath(); ctx.fill();
      if (e.from === "records") { ctx.fillStyle = c.surface; ctx.beginPath(); ctx.moveTo(px, evY - 2); ctx.lineTo(px + 2, evY); ctx.lineTo(px, evY + 2); ctx.lineTo(px - 2, evY); ctx.closePath(); ctx.fill(); }
      const next = s.events[i + 1]; const nextX = next ? x(next.ms + DAY / 2) : Infinity;
      const lx = px + 9; const room = Math.min(nextX - 10, s.W - 4) - lx;
      const wl = ctx.measureText(e.label).width, ws = ctx.measureText(e.short).width;
      const minLeft = Math.max(labelEnd, prevPx + 8, 4); prevPx = px;
      ctx.fillStyle = hot ? c.ink : c.muted;
      if (lx >= labelEnd && ws <= room) { const label = wl <= room ? e.label : e.short; ctx.textAlign = "left"; ctx.fillText(label, lx, evY + 0.5); labelEnd = lx + (wl <= room ? wl : ws) + 8; }
      else if (px - 9 - ws >= minLeft) { ctx.textAlign = "right"; ctx.fillText(px - 9 - wl >= minLeft ? e.label : e.short, px - 9, evY + 0.5); labelEnd = px + 8; }
    }

    // where he was: one block per stay, tinted by region (dark, middle, light — see REGIONS) and named where there is room
    const sy = STRIP_TOP;
    ctx.fillStyle = alpha(c.raised, 0.5); ctx.beginPath(); ctx.roundRect(0, sy, s.W, STRIP_H, 6); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(0, sy, s.W, STRIP_H, 6); ctx.clip();
    ctx.textAlign = "left"; ctx.font = `600 11px ${FONT}`;
    const paint = regionPaint(c);
    for (const st of s.stays) {
      if (st.b < t0 || st.a > t1) continue;
      const xa = x(st.a), xb = x(st.b); const w = Math.max(1, xb - xa - (xb - xa > 5 ? 1.5 : 0));
      const hot = hov?.hit?.kind === "stay" && hov.hit.st === st;
      ctx.fillStyle = paint.fill[st.region]; ctx.fillRect(xa, sy, w, STRIP_H);
      // a block wide enough has an outline, so the light tint keeps its edge; under the pointer the outline is the accent
      if (w >= 6) { ctx.strokeStyle = hot ? c.accent : paint.edge; ctx.lineWidth = hot ? 2 : 1; const o = hot ? 1 : 0.5; ctx.strokeRect(xa + o, sy + o, w - 2 * o, STRIP_H - 2 * o); }
      else if (hot) { ctx.fillStyle = c.accent; ctx.fillRect(xa, sy, w, STRIP_H); }
      if (w > 34) {
        const vis0 = Math.max(xa, 0), vis1 = Math.min(xa + w, s.W); const room = vis1 - vis0 - 10;
        if (room > 24) {
          let label = st.name;
          if (ctx.measureText(label).width > room) { while (label.length > 3 && ctx.measureText(label + "…").width > room) label = label.slice(0, -1); label = label.length > 3 ? label + "…" : ""; }
          if (label) { ctx.fillStyle = paint.text[st.region]; ctx.fillText(label, vis0 + 5, sy + STRIP_H / 2 + 0.5); }
        }
      }
    }
    // the journeys between stays (dashed, with an arrow) and stretches without dated records in one place (dotted)
    for (const lg of s.legs) {
      if (lg.b < t0 || lg.a > t1) continue;
      const xa = x(lg.a), xb = x(lg.b); if (xb - xa < 6) continue;
      const y = Math.round(sy + STRIP_H / 2) + 0.5; const hot = hov?.hit?.kind === "leg" && hov.hit.leg === lg;
      ctx.strokeStyle = lg.move ? (hot ? c.ink : c.muted) : alpha(c.faint, hot ? 1 : 0.8); ctx.lineWidth = lg.move ? 1.25 : 1; ctx.setLineDash(lg.move ? [5, 3] : [1.5, 3.5]);
      ctx.beginPath(); ctx.moveTo(xa + 2, y); ctx.lineTo(xb - (lg.move ? 5 : 2), y); ctx.stroke(); ctx.setLineDash([]);
      if (lg.move && xb - xa >= 14) { ctx.fillStyle = hot ? c.ink : c.muted; ctx.beginPath(); ctx.moveTo(xb - 2, y); ctx.lineTo(xb - 8, y - 3.5); ctx.lineTo(xb - 8, y + 3.5); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();

    // marks
    const i0 = lowerBound(s.items, t0 - DAY), i1 = lowerBound(s.items, t1 + DAY);
    if (mode === "pills") {
      const rows = Math.max(1, Math.floor((s.laneH - 6) / PILL_STEP));
      ctx.font = `500 11px ${FONT}`; ctx.textAlign = "left";
      for (let d = Math.floor(t0 / DAY); d <= Math.floor(t1 / DAY); d++) {
        const list = s.byDay.get(d); if (!list) continue;
        const px = x(d * DAY) + 3, pw = pxDay - 6;
        for (let ln = 0; ln < LANES.length; ln++) {
          let n = 0; for (const it of list) if (it.lane === ln) n++;
          if (!n) continue;
          const col = c[LANES[ln].color] as string; const on = s.enabled[ln];
          const base = LANES_TOP + ln * (s.laneH + GAP) + s.laneH - 4;
          const shown = n > rows ? rows - 1 : n; let k = 0;
          const tx = Math.max(px + 8, 6);
          // the top row passes under the lane's name chip: start its text after the chip
          const chip = s.labelW[ln] + 12; const topY = LANES_TOP + ln * (s.laneH + GAP) + 22;
          const txAt = (y: number) => (y < topY && tx < chip ? chip : tx);
          for (const it of list) {
            if (it.lane !== ln) continue;
            if (k >= shown) break;
            const y = base - k * PILL_STEP - PILL_H; const hot = (hov?.hit?.kind === "item" && hov.hit.it === it) || cur === it;
            ctx.fillStyle = alpha(col, on ? (hot ? 0.45 : 0.24) : 0.08); ctx.beginPath(); ctx.roundRect(px, y, pw, PILL_H, 4); ctx.fill();
            if (cur === it) { ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(px + 1, y + 1, pw - 2, PILL_H - 2, 4); ctx.stroke(); }
            ctx.fillStyle = alpha(col, on ? 1 : 0.3); ctx.beginPath(); ctx.roundRect(px, y, 3, PILL_H, [4, 0, 0, 4]); ctx.fill();
            ctx.save(); ctx.beginPath(); ctx.rect(px + 4, y, pw - 8, PILL_H); ctx.clip();
            ctx.fillStyle = on ? c.ink : c.faint; ctx.fillText(itemTitle(it), txAt(y), y + PILL_H / 2 + 0.5); ctx.restore();
            k++;
          }
          if (n > shown) {
            const y = base - shown * PILL_STEP - PILL_H; const hot = hov?.hit?.kind === "day" && hov.hit.day === d && hov.hit.lane === ln;
            ctx.strokeStyle = alpha(col, on ? (hot ? 1 : 0.7) : 0.25); ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
            ctx.beginPath(); ctx.roundRect(px + 0.5, y + 0.5, pw - 1, PILL_H - 1, 4); ctx.stroke(); ctx.setLineDash([]);
            ctx.save(); ctx.beginPath(); ctx.rect(px + 4, y, pw - 8, PILL_H); ctx.clip();
            ctx.fillStyle = on ? (hot ? c.ink : c.muted) : c.faint; ctx.fillText(`+${n - shown} more — open the day`, txAt(y), y + PILL_H / 2 + 0.5); ctx.restore();
          }
        }
      }
    } else if (mode === "dots") {
      const r = Math.min(4.6, Math.max(2.3, pxDay / 2 - 1.2));
      const maxStack = [0, 0, 0, 0, 0];
      for (let i = i0; i < i1; i++) { const it = s.items[i]; if (it.stack > maxStack[it.lane]) maxStack[it.lane] = it.stack; }
      for (let ln = 0; ln < LANES.length; ln++) {
        const yb = LANES_TOP + ln * (s.laneH + GAP) + s.laneH - 5 - r;
        const step = Math.min(2 * r + 1.5, maxStack[ln] > 0 ? (s.laneH - 12 - 2 * r) / maxStack[ln] : 99);
        ctx.fillStyle = alpha(c[LANES[ln].color] as string, s.enabled[ln] ? 0.92 : 0.18);
        ctx.beginPath();
        for (let i = i0; i < i1; i++) {
          const it = s.items[i]; if (it.lane !== ln) continue;
          const cx = x(it.ms) + pxDay / 2, cy = yb - it.stack * step;
          ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      for (const it of [hov?.hit?.kind === "item" ? hov.hit.it : null, cur]) {      // a ring round the dot under the pointer, and round the one the keyboard is on
        if (!it) continue;
        const yb = LANES_TOP + it.lane * (s.laneH + GAP) + s.laneH - 5 - r;
        const step = Math.min(2 * r + 1.5, maxStack[it.lane] > 0 ? (s.laneH - 12 - 2 * r) / maxStack[it.lane] : 99);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x(it.ms) + pxDay / 2, yb - it.stack * step, r + 2.5, 0, Math.PI * 2); ctx.stroke();
      }
    } else {
      const binDays = binDaysFor(pxDay);
      const b0 = Math.floor(t0 / DAY / binDays) - 1, nb = Math.ceil((t1 - t0) / DAY / binDays) + 3;
      const counts = LANES.map(() => new Uint16Array(nb)); const mx = [0, 0, 0, 0, 0];
      for (let i = i0; i < i1; i++) { const it = s.items[i]; const b = Math.floor(it.day / binDays) - b0; if (b < 0 || b >= nb) continue; const v = ++counts[it.lane][b]; if (v > mx[it.lane]) mx[it.lane] = v; }
      const bw = binDays * pxDay;
      ctx.font = `500 11px ${FONT}`; ctx.textAlign = "right";
      for (let ln = 0; ln < LANES.length; ln++) {
        if (!mx[ln]) continue;
        const top = LANES_TOP + ln * (s.laneH + GAP); const yb = top + s.laneH - 3; const maxH = s.laneH - 19;
        ctx.fillStyle = alpha(c[LANES[ln].color] as string, s.enabled[ln] ? 0.9 : 0.16);
        const cs = counts[ln]; const full = Math.max(4, mx[ln]);      // a lane of single items is not drawn at full height
        for (let b = 0; b < nb; b++) {
          if (!cs[b]) continue;
          const h = Math.max(2, (cs[b] / full) * maxH);
          ctx.fillRect(x((b + b0) * binDays * DAY), yb - h, Math.max(1, bw - (bw > 3 ? 1 : 0)), h);
        }
        // the scale of this lane: what a bar reaching the top would count
        ctx.fillStyle = c.faint; ctx.fillText(`full height: ${nf(full)} in ${binLabel(binDays)}`, s.W - 7, top + 8.5);
      }
      if (hov?.hit?.kind === "bin") {
        const y = LANES_TOP + hov.hit.lane * (s.laneH + GAP);
        ctx.fillStyle = alpha(c.ink, 0.1); ctx.fillRect(x(hov.hit.a), y, Math.max(2, x(hov.hit.b) - x(hov.hit.a)), s.laneH);
      }
      if (cur) {      // bars count many items: the one the keyboard is on is marked by a ring on the baseline of its lane, at its day
        const top = LANES_TOP + cur.lane * (s.laneH + GAP); const cx = x(cur.ms) + pxDay / 2;
        ctx.fillStyle = alpha(c.ink, 0.35); ctx.fillRect(Math.round(cx) - 0.5, top, 1, s.laneH);
        ctx.fillStyle = c.surface; ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, top + s.laneH - 7, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    // crosshair with the date under the pointer
    if (hov) {
      const px = Math.round(hov.x) + 0.5;
      ctx.strokeStyle = alpha(c.accent, 0.7); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, AXIS_H); ctx.lineTo(px, s.H); ctx.stroke(); ctx.setLineDash([]);
      const t = x.invert(hov.x).getTime(); const label = (pxDay >= 1.5 ? F_FULL : F_MY).format(t);
      ctx.font = `600 11px ${FONT}`; ctx.textAlign = "center";
      const tw = ctx.measureText(label).width + 14; const bx = Math.min(Math.max(px - tw / 2, 0), s.W - tw);
      ctx.fillStyle = c.ink; ctx.beginPath(); ctx.roundRect(bx, 3, tw, AXIS_H - 6, 6); ctx.fill();
      ctx.fillStyle = c.bg; ctx.fillText(label, bx + tw / 2, AXIS_H / 2 + 0.5);
    }
  }, [x0]);
  const schedule = useCallback(() => { if (!rafRef.current) rafRef.current = requestAnimationFrame(() => { rafRef.current = 0; draw(); }); }, [draw]);

  const drawOverview = useCallback(() => {
    const s = S.current; const cv = ovRef.current; if (!cv || s.W < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(s.W * dpr); cv.height = Math.round(OV_H * dpr);
    const ctx = cv.getContext("2d"); if (!ctx) return; const c = s.colors;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, s.W, OV_H);
    const nb = Math.max(1, Math.floor(s.W / 3)); const span = FULL[1] - FULL[0];
    const tot = LANES.map(() => new Float32Array(nb)); let mx = 1;
    for (const it of s.items) { if (!s.enabled[it.lane]) continue; const b = Math.min(nb - 1, Math.floor(((it.ms - FULL[0]) / span) * nb)); tot[it.lane][b]++; }
    for (let b = 0; b < nb; b++) { let t = 0; for (const a of tot) t += a[b]; if (t > mx) mx = t; }
    const bw = s.W / nb;
    for (let b = 0; b < nb; b++) {
      let y = OV_H - 13;
      for (let ln = 0; ln < LANES.length; ln++) {
        const v = tot[ln][b]; if (!v) continue;
        const h = Math.max(0.6, (v / mx) * (OV_H - 16)); ctx.fillStyle = alpha(c[LANES[ln].color] as string, 0.85);
        ctx.fillRect(b * bw, y - h, Math.max(1, bw - 0.5), h); y -= h;
      }
    }
    ctx.font = `500 11px ${FONT}`; ctx.textBaseline = "alphabetic"; ctx.textAlign = "center";
    const every = s.W < 520 ? 10 : s.W < 900 ? 5 : 2;
    for (let y = 1950; y <= 1977; y++) {
      if (y % every) continue; const px = x0(Date.UTC(y, 0, 1));
      ctx.fillStyle = alpha(c.faint, 0.5); ctx.fillRect(Math.round(px), OV_H - 13, 1, 3);
      ctx.fillStyle = c.faint; ctx.fillText(String(y), px, OV_H - 1);
    }
  }, [x0]);

  /* ---- domain control ---- */
  const applyDomain = useCallback((d0: number, d1: number) => {
    const cv = canvasRef.current; const z = zoomRef.current; if (!cv || !z || S.current.W < 10) return;
    const [a, b] = clampDomain(d0, d1);
    const k = S.current.W / (x0(b) - x0(a));
    z.transform(select(cv), zoomIdentity.scale(k).translate(-x0(a), 0));
  }, [x0]);
  const flyTo = useCallback((d0: number, d1: number) => {
    const moving = targetRef.current !== null;      // a second key press while the view is still moving: carry on at once, no slow start
    cancelAnimationFrame(tweenRef.current);
    const [a0, b0] = domainRef.current; const [a1, b1] = clampDomain(d0, d1);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { targetRef.current = null; applyDomain(a1, b1); return; }
    targetRef.current = [a1, b1];
    const start = performance.now(); const dur = moving ? 300 : 520; const ease = moving ? easeCubicOut : easeCubicInOut;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur), e = ease(t);
      // interpolate the span geometrically so zooming feels even
      const span = Math.exp(Math.log(b0 - a0) + (Math.log(b1 - a1) - Math.log(b0 - a0)) * e);
      const mid = (a0 + b0) / 2 + ((a1 + b1) / 2 - (a0 + b0) / 2) * e;
      applyDomain(mid - span / 2, mid + span / 2);
      if (t < 1) tweenRef.current = requestAnimationFrame(step); else targetRef.current = null;
    };
    tweenRef.current = requestAnimationFrame(step);
  }, [applyDomain]);
  // steps add up from where the view is heading, so quick presses (or a held key) are never lost
  const zoomBy = (f: number) => { const [a, b] = targetRef.current ?? domainRef.current; const mid = (a + b) / 2, span = (b - a) / f; flyTo(mid - span / 2, mid + span / 2); };
  const panBy = (f: number) => { const [a, b] = targetRef.current ?? domainRef.current; const d = b - a <= 1.5 * DAY ? Math.sign(f) * DAY : (b - a) * f; flyTo(a + d, b + d); };   // day by day at the closest zoom

  /* ---- hit testing ---- */
  const hitTest = useCallback((mx: number, my: number): Hit => {
    const s = S.current; const x = tRef.current.rescaleX(x0); const pxDay = x(DAY) - x(0);
    const t = x.invert(mx).getTime();
    if (my >= AXIS_H && my < AXIS_H + EV_H) {
      let best: KeyDate | null = null, bd = 10;
      for (const e of s.events) { const d = Math.abs(x(e.ms + DAY / 2) - mx); if (d < bd) { bd = d; best = e; } }
      return best ? { kind: "event", ev: best } : null;
    }
    if (my >= STRIP_TOP && my <= STRIP_TOP + STRIP_H) {
      for (const st of s.stays) if (t >= st.a && t < st.b) return { kind: "stay", st };
      for (const lg of s.legs) if (t >= lg.a && t < lg.b && x(lg.b) - x(lg.a) >= 6) return { kind: "leg", leg: lg };
      return null;
    }
    const ln = Math.floor((my - LANES_TOP) / (s.laneH + GAP));
    if (ln < 0 || ln >= LANES.length || my - LANES_TOP - ln * (s.laneH + GAP) > s.laneH) return null;
    const mode = modeOf(pxDay);
    if (mode === "pills") {
      const day = Math.floor(t / DAY); const list = (s.byDay.get(day) ?? []).filter((it) => it.lane === ln);
      const px = x(day * DAY);
      if (!list.length || mx < px + 3 || mx > px + pxDay - 3) return null;
      const rows = Math.max(1, Math.floor((s.laneH - 6) / PILL_STEP)); const shown = list.length > rows ? rows - 1 : list.length;
      const base = LANES_TOP + ln * (s.laneH + GAP) + s.laneH - 4; const k = Math.floor((base - my) / PILL_STEP);
      if (k < 0) return null;
      if (k < shown) return { kind: "item", it: list[k] };
      return list.length > shown && k === shown ? { kind: "day", day, lane: ln, n: list.length } : null;
    }
    if (mode === "dots") {
      const day = Math.floor(t / DAY); const list = (s.byDay.get(day) ?? []).filter((it) => it.lane === ln);
      if (!list.length) return null;
      const r = Math.min(4.6, Math.max(2.3, pxDay / 2 - 1.2));
      const [t0, t1] = x.domain().map(Number); let maxStack = 0;
      for (let i = lowerBound(s.items, t0 - DAY), e = lowerBound(s.items, t1 + DAY); i < e; i++) if (s.items[i].lane === ln && s.items[i].stack > maxStack) maxStack = s.items[i].stack;
      const step = Math.min(2 * r + 1.5, maxStack > 0 ? (s.laneH - 12 - 2 * r) / maxStack : 99);
      const yb = LANES_TOP + ln * (s.laneH + GAP) + s.laneH - 5 - r;
      const idx = Math.max(0, Math.min(list.length - 1, Math.round((yb - my) / step)));
      return { kind: "item", it: list[idx] };
    }
    const binDays = binDaysFor(pxDay); const b = Math.floor(t / DAY / binDays);
    const a = b * binDays * DAY, e = a + binDays * DAY; let n = 0;
    for (let i = lowerBound(s.items, a), end = lowerBound(s.items, e); i < end; i++) if (s.items[i].lane === ln) n++;
    return n ? { kind: "bin", lane: ln, a, b: e, n } : null;
  }, [x0]);

  const showTip = useCallback((mx: number, my: number, hit: Hit, keys = false) => {
    const el = tipRef.current; if (!el) return;
    if (!hit) { el.style.opacity = "0"; return; }
    const [h1, h2, h3] = Array.from(el.children) as HTMLElement[];
    if (hit.kind === "item") {
      const it = hit.it; h1.textContent = itemTitle(it);
      h2.textContent = lineOf(it);
      h3.textContent = keys ? "Enter opens it · D opens its day" : "Click to open";
    } else if (hit.kind === "bin") {
      h1.textContent = `${nf(hit.n)} ${laneWord(hit.lane, hit.n)}`;
      h2.textContent = fmtRange(msToIso(hit.a), msToIso(hit.b - DAY)); h3.textContent = "Click to zoom in";
    } else if (hit.kind === "day") {
      h1.textContent = `${nf(hit.n)} ${laneWord(hit.lane, hit.n)} on this day`;
      h2.textContent = fmtDate(msToIso(hit.day * DAY), { weekday: "long", day: "numeric", month: "long", year: "numeric" }); h3.textContent = "Click to open the day";
    } else if (hit.kind === "event") {
      h1.textContent = hit.ev.label; h2.textContent = fmtDate(hit.ev.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      h3.textContent = hit.ev.from === "records" ? "From the records · click to go there" : "From the biography · click to go there";
    } else if (hit.kind === "leg") {
      const lg = hit.leg; const days = Math.round((lg.b - lg.a) / DAY);
      if (lg.move) {
        h1.textContent = `${lg.from.name} → ${lg.to.name}`;
        h2.textContent = `Last record in ${lg.from.name} ${shortDate(msToIso(lg.a - DAY))}, first in ${lg.to.name} ${shortDate(msToIso(lg.b))}`;
        h3.textContent = `${days > 0 ? `${nf(days)} day${days === 1 ? "" : "s"} without dated records` : "consecutive days"}${lg.km ? ` · about ${nf(Math.round(lg.km / 10) * 10)} km apart` : ""}`;
      } else {
        h1.textContent = "No dated records"; h2.textContent = `${fmtRange(msToIso(lg.a), msToIso(lg.b - DAY))} · ${nf(days)} day${days === 1 ? "" : "s"}`;
        h3.textContent = `Before and after: ${lg.from.name}`;
      }
    } else {
      const st = hit.st; const n = lowerBound(S.current.items, st.b) - lowerBound(S.current.items, st.a); const days = Math.round((st.b - st.a) / DAY);
      h1.textContent = st.name; h2.textContent = `${fmtRange(st.s.from, st.s.to)} · ${nf(days)} day${days === 1 ? "" : "s"}`;
      h3.textContent = `${records(n)} · click for the place`;
    }
    const W = S.current.W; const left = Math.min(Math.max(mx, 120), Math.max(120, W - 120));
    el.style.opacity = "1"; el.style.left = `${left}px`; el.style.top = `${Math.max(my - 14, 64)}px`;
  }, [lineOf]);

  /* ---- zoom + brush wiring ---- */
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || W < 10) return;
    const sel = select(cv);
    /** a drag, a wheel or a finger that ends at the closest zoom settles on one calendar day */
    const settle = () => {
      const [a, b] = domainRef.current; if (b - a > 1.5 * DAY) return;
      const d = Math.floor((a + b) / 2 / DAY) * DAY; if (Math.abs(a - d) > EDGE || Math.abs(b - d - DAY) > EDGE) flyTo(d, d + DAY);
    };
    const z = d3zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([1, (FULL[1] - FULL[0]) / MIN_SPAN]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
      .wheelDelta((e: WheelEvent) => -e.deltaY * (e.deltaMode === 1 ? 0.05 : e.deltaMode ? 1 : 0.002) * (e.ctrlKey ? 10 : 2))
      // Fingers are not d3's here. Its touch handlers cancel every move of a finger, so a reader whose thumb landed on
      // the chart could not scroll the page any more. They are followed through pointer events instead (below): there
      // the browser keeps a vertical swipe for the page (touch-action: pan-y) and hands over sideways moves and pinches.
      .touchable(false)
      .filter((e: Event) => {
        if (e.type !== "wheel") return !(e as MouseEvent).button;
        const w = e as WheelEvent;
        if (Math.abs(w.deltaY) < Math.abs(w.deltaX)) return false;                              // a sideways wheel pans (below)
        if (!(w.ctrlKey || w.metaKey || document.activeElement === cv)) return false;           // until the chart is in use, the wheel scrolls the page
        return !(w.deltaY > 0 && tRef.current.k <= 1.0001);                                     // all years already in view: scroll on
      })
      .on("zoom", (e) => {
        tRef.current = e.transform as ZoomTransform;
        const x = tRef.current.rescaleX(x0); const d = x.domain().map(Number) as [number, number];
        domainRef.current = d;
        if (e.sourceEvent) { hoverRef.current = null; if (tipRef.current) tipRef.current.style.opacity = "0"; cancelAnimationFrame(tweenRef.current); targetRef.current = null; }
        schedule();
        if (!brushing.current && brushGRef.current && brushRef.current) select(brushGRef.current).call(brushRef.current.move as never, [x0(d[0]), x0(d[1])]);
        // the React side (header, feed, URL) follows a moment later, as a transition, so it never blocks a frame
        window.clearTimeout(rangeTimer.current); rangeTimer.current = window.setTimeout(() => startTransition(() => setRange(d)), 110);
      })
      .on("end", (e) => { if (e.sourceEvent) settle(); });
    zoomRef.current = z; sel.call(z).on("dblclick.zoom", null);
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); z.translateBy(sel, -e.deltaX / tRef.current.k, 0); return; }
      if (!(e.ctrlKey || e.metaKey || document.activeElement === cv)) { setWheelHint(true); window.clearTimeout(hintTimer.current); hintTimer.current = window.setTimeout(() => setWheelHint(false), 1800); }
    };
    cv.addEventListener("wheel", onWheel, { passive: false });

    /* fingers on the chart: one moves the period sideways, two pinch it; a vertical swipe is the page's */
    const pts = new Map<number, { x: number; y: number }>();
    let pinch: { span: number; d: number; t: number } | null = null;
    const at = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const apart = () => { const [a, b] = [...pts.values()]; return { d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), mid: (a.x + b.x) / 2 }; };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      cancelAnimationFrame(tweenRef.current); targetRef.current = null;
      pts.set(e.pointerId, at(e)); pinch = null;
      if (pts.size === 2) { const { d, mid } = apart(); const [a, b] = domainRef.current; pinch = { span: b - a, d, t: a + (mid / W) * (b - a) }; }
    };
    const onPointer = (e: PointerEvent) => {
      const was = pts.get(e.pointerId); if (!was) return;
      const now = at(e); pts.set(e.pointerId, now);
      if (pts.size === 1) { if (now.x !== was.x) z.translateBy(sel, (now.x - was.x) / tRef.current.k, 0); return; }
      if (pts.size !== 2 || !pinch) return;
      const { d, mid } = apart(); const span = Math.min(FULL[1] - FULL[0], Math.max(MIN_SPAN, pinch.span * (pinch.d / d)));
      applyDomain(pinch.t - (mid / W) * span, pinch.t + (1 - mid / W) * span);      // the date between the fingers stays between them
    };
    const onUp = (e: PointerEvent) => { if (!pts.delete(e.pointerId)) return; pinch = null; if (!pts.size && e.type === "pointerup") settle(); };
    cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onPointer); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp);

    /* the overview: with a mouse, d3's brush (drag the period, its edges, or a new one). A click or a tap that selects
       nothing moves the period to that spot and keeps its length — a selection of no width is not a period to show. */
    let shown: [number, number] = domainRef.current;        // the period on screen when a gesture on the overview began
    const putBrush = () => { if (brushGRef.current) { const d = domainRef.current; select(brushGRef.current).call(brush.move as never, [x0(d[0]), x0(d[1])]); } };
    const centreOn = (px: number) => { const span = shown[1] - shown[0]; const t = x0.invert(Math.max(0, Math.min(W, px))).getTime(); const a = Math.round((t - span / 2) / DAY) * DAY; flyTo(a, a + span); };      // whole days, as before
    const brush = brushX().extent([[0, 0], [W, OV_H - 12]])
      .touchable(false)      // fingers on the overview are followed below; d3's own touch handling would hold every swipe that begins on the strip
      .on("start brush end", (e) => {
        if (!e.sourceEvent) return;
        if (e.type === "start") shown = domainRef.current;
        brushing.current = e.type !== "end";
        const selc = e.selection as [number, number] | null;
        if (!selc || selc[1] - selc[0] < 3) {
          if (e.type === "end") {
            putBrush();
            const r = ovSvgRef.current?.getBoundingClientRect(); const cx = (e.sourceEvent as MouseEvent).clientX;
            if (r && Number.isFinite(cx)) centreOn(cx - r.left);
          }
          return;
        }
        cancelAnimationFrame(tweenRef.current); targetRef.current = null;
        applyDomain(x0.invert(selc[0]).getTime(), x0.invert(selc[1]).getTime());
        if (e.type === "end") putBrush();
      });
    brushRef.current = brush;
    if (brushGRef.current) {
      const g = select(brushGRef.current); g.call(brush as never);
      g.select(".selection").attr("fill", "var(--accent)").attr("fill-opacity", 0.16).attr("stroke", "var(--accent)").attr("stroke-opacity", 0.9).attr("rx", 4);
      g.selectAll(".handle").attr("fill", "var(--accent)").attr("fill-opacity", 0.9).attr("rx", 2);
    }
    /* a finger on the overview: dragging sideways carries the period along, a tap moves it there */
    const ov = ovSvgRef.current;
    let finger: { id: number; x: number; dom: [number, number]; moved: boolean } | null = null;
    const ovX = (e: PointerEvent) => e.clientX - (ov?.getBoundingClientRect().left ?? 0);
    const ovDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || finger) return;
      cancelAnimationFrame(tweenRef.current); targetRef.current = null;
      shown = domainRef.current; finger = { id: e.pointerId, x: ovX(e), dom: shown, moved: false };
    };
    const ovMove = (e: PointerEvent) => {
      if (!finger || e.pointerId !== finger.id) return;
      const dx = ovX(e) - finger.x; if (!finger.moved && Math.abs(dx) < 6) return;
      finger.moved = true; const dt = (dx / W) * (FULL[1] - FULL[0]);
      applyDomain(finger.dom[0] + dt, finger.dom[1] + dt);
    };
    const ovUp = (e: PointerEvent) => {
      if (!finger || e.pointerId !== finger.id) return;
      const f = finger; finger = null;
      if (e.type === "pointerup" && !f.moved) centreOn(f.x);
    };
    ov?.addEventListener("pointerdown", ovDown); ov?.addEventListener("pointermove", ovMove); ov?.addEventListener("pointerup", ovUp); ov?.addEventListener("pointercancel", ovUp);

    applyDomain(domainRef.current[0], domainRef.current[1]);
    drawOverview();
    return () => {
      sel.on(".zoom", null); cv.removeEventListener("wheel", onWheel);
      cv.removeEventListener("pointerdown", onDown); cv.removeEventListener("pointermove", onPointer); cv.removeEventListener("pointerup", onUp); cv.removeEventListener("pointercancel", onUp);
      ov?.removeEventListener("pointerdown", ovDown); ov?.removeEventListener("pointermove", ovMove); ov?.removeEventListener("pointerup", ovUp); ov?.removeEventListener("pointercancel", ovUp);
      cancelAnimationFrame(tweenRef.current); targetRef.current = null; window.clearTimeout(rangeTimer.current); window.clearTimeout(hintTimer.current);
    };
  }, [W, H, x0, schedule, applyDomain, drawOverview, flyTo]);
  useEffect(() => { schedule(); drawOverview(); }, [items, stays, legs, events, colors, enabled, laneH, schedule, drawOverview]);
  useEffect(() => { let live = true; void document.fonts?.ready.then(() => { if (live) { schedule(); drawOverview(); } }); return () => { live = false; }; }, [schedule, drawOverview]);
  useEffect(() => () => { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }, []);

  /* ---- URL sync ---- */
  const lanesKey = enabled.every(Boolean) ? "" : enabled.some(Boolean) ? LANES.filter((_, i) => enabled[i]).map((l) => l.key).join(",") : "none";
  useEffect(() => {
    const isFull = range[0] <= FULL[0] + DAY / 2 && range[1] >= FULL[1] - DAY / 2;
    const next = new URLSearchParams(window.location.search);
    next.delete("year");      // the alias has been turned into the period by now; from/to carry it from here on
    if (isFull) { next.delete("from"); next.delete("to"); } else { const [d0, d1] = viewDays(range); next.set("from", msToIso(d0 * DAY)); next.set("to", msToIso(d1 * DAY)); }
    if (lanesKey) next.set("types", lanesKey); else next.delete("types");
    if (next.toString() !== new URLSearchParams(window.location.search).toString()) setParams(next, { replace: true, preventScrollReset: true });
  }, [range, lanesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- what is in view ---- */
  const [day0, day1] = viewDays(range);
  const fromIso = msToIso(day0 * DAY), toIso = msToIso(day1 * DAY);
  const feed = useMemo(() => {
    const i0 = lowerBound(items, day0 * DAY), i1 = lowerBound(items, (day1 + 1) * DAY);
    const out: Item[] = []; const counts = [0, 0, 0, 0, 0];
    for (let i = i0; i < i1; i++) { const it = items[i]; counts[it.lane]++; if (enabled[it.lane]) out.push(it); }
    return { list: out, counts };
  }, [items, day0, day1, enabled]);
  const looseHere = useMemo(() => loose.dated.filter((p) => p.from <= toIso && p.to >= fromIso && enabled[p.lec ? laneOfRecord(p.lec) : 0]), [loose, fromIso, toIso, enabled]);
  const jumpNearest = () => {
    if (!items.length) return; const mid = (range[0] + range[1]) / 2; const i = Math.min(items.length - 1, lowerBound(items, mid));
    const it = items[i]; flyTo(it.ms - 45 * DAY, it.ms + 45 * DAY);
  };

  /* ---- the keyboard's own way to the items: [ and ] move a ring from item to item in date order ---- */
  const [said, setSaid] = useState("");      // what the polite live region says while the chart has focus
  const placeCursor = useCallback(() => {
    const it = cursorRef.current; if (!it) return;
    const s = S.current; const x = tRef.current.rescaleX(x0); const px = x(it.ms) + (x(DAY) - x(0)) / 2;
    if (px < 0 || px > s.W) showTip(0, 0, null); else showTip(px, LANES_TOP + it.lane * (s.laneH + GAP) + 8, { kind: "item", it }, true);
  }, [x0, showTip]);
  const dropCursor = () => { if (!cursorRef.current) return; cursorRef.current = null; showTip(0, 0, null); schedule(); };
  const stepItem = (dir: 1 | -1) => {
    const cur = cursorRef.current; const at = cur ? items.indexOf(cur) : -1;
    let i = at >= 0 ? at + dir : dir > 0 ? lowerBound(items, day0 * DAY) : lowerBound(items, (day1 + 1) * DAY) - 1;
    while (i >= 0 && i < items.length && !enabled[items[i].lane]) i += dir;
    if (i < 0 || i >= items.length) { setSaid(dir > 0 ? "No later item." : "No earlier item."); return; }
    const it = items[i]; cursorRef.current = it; hoverRef.current = null;
    const [a, b] = targetRef.current ?? domainRef.current;
    if (it.ms < a || it.ms + DAY > b) flyTo(it.ms + DAY / 2 - (b - a) / 2, it.ms + DAY / 2 + (b - a) / 2);      // bring it into view at the same zoom
    setSaid(`${itemTitle(it)}. ${lineOf(it)}.`);
    placeCursor(); schedule();
  };
  noteCame.current = () => {      // a short talk file has been read: what is on show now names the item for what it is
    const cur = cursorRef.current, hov = hoverRef.current;
    if (cur) { placeCursor(); setSaid(`${itemTitle(cur)}. ${lineOf(cur)}.`); }
    else if (hov?.hit) showTip(hov.x, hov.y, hov.hit);
  };
  useEffect(() => { placeCursor(); }, [range, placeCursor]);      // its tooltip follows the view

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const mx = e.clientX - r.left, my = e.clientY - r.top;
    const hit = e.buttons ? null : hitTest(mx, my);
    cursorRef.current = null;
    hoverRef.current = { x: mx, y: my, hit }; e.currentTarget.style.cursor = hit ? "pointer" : "grab";
    showTip(mx, my, hit); schedule();
  };
  const onLeave = () => { hoverRef.current = null; if (!cursorRef.current) showTip(0, 0, null); schedule(); };
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const hit = hitTest(e.clientX - r.left, e.clientY - r.top);
    if (!hit) return;
    if (hit.kind === "item") nav(itemHref(hit.it));
    else if (hit.kind === "day") nav(to.day(msToIso(hit.day * DAY)));
    else if (hit.kind === "stay") nav(to.place(hit.st.s.place));
    else if (hit.kind === "event") flyTo(hit.ev.ms - 10 * DAY, hit.ev.ms + 11 * DAY);
    else if (hit.kind === "leg") { const pad = Math.max(3 * DAY, (hit.leg.b - hit.leg.a) * 0.6); flyTo(hit.leg.a - pad, hit.leg.b + pad); }
    else { const mid = (hit.a + hit.b) / 2; const span = Math.max(40 * DAY, (domainRef.current[1] - domainRef.current[0]) / 8); flyTo(mid - span / 2, mid + span / 2); }
  };
  const onKey = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    const held = e.repeat;      // a held key repeats about thirty times a second: take small steps then
    if (k === "ArrowLeft" || k === "ArrowRight") { e.preventDefault(); panBy((k === "ArrowLeft" ? -1 : 1) * (held ? 0.06 : e.shiftKey ? 1 : 0.25)); }
    else if (k === "PageUp" || k === "PageDown") { e.preventDefault(); panBy((k === "PageUp" ? -1 : 1) * (held ? 0.2 : 1)); }
    else if (k === "+" || k === "=" || k === "ArrowUp") { e.preventDefault(); zoomBy(held ? 1.12 : 2); }
    else if (k === "-" || k === "_" || k === "ArrowDown") { e.preventDefault(); zoomBy(held ? 1 / 1.12 : 0.5); }
    else if (k === "Home" || k === "0") { e.preventDefault(); flyTo(FULL[0], FULL[1]); }
    else if (k === "]" || k === "[") { e.preventDefault(); stepItem(k === "]" ? 1 : -1); }
    else if ((k === "Enter" || k === "d" || k === "D") && cursorRef.current) { e.preventDefault(); const it = cursorRef.current; nav(k === "Enter" ? itemHref(it) : to.day(msToIso(it.ms))); }
    else if (k === "Escape") { if (cursorRef.current) dropCursor(); else e.currentTarget.blur(); }
  };

  const loading = rec.isLoading; const error = rec.error;
  const spanDays = day1 - day0 + 1;
  const activeYear = new Date(day0 * DAY).getUTCFullYear() === new Date(day1 * DAY).getUTCFullYear() ? new Date(day0 * DAY).getUTCFullYear() : null;
  /** the calendar year in view when the view is exactly one whole year (1 January to 31 December); `oneYear` when that year has a journey */
  const wholeYear = activeYear != null && fromIso === `${activeYear}-01-01` && toIso === `${activeYear}-12-31` ? activeYear : null;
  const oneYear = wholeYear != null && journeyYears.has(String(wholeYear)) ? wholeYear : null;
  const pxDayNow = W > 0 ? W / ((range[1] - range[0]) / DAY) : 0; const mode = modeOf(pxDayNow);
  const isFullRange = range[0] <= FULL[0] + DAY / 2 && range[1] >= FULL[1] - DAY / 2;
  const lensOn = !!(lens.from || lens.to); const lensHere = lens.from === fromIso && lens.to === toIso;
  /* one number for what is shown: with a kind switched off, the header and the chart's name count what is left and say of how many */
  const total = feed.list.length; const everyKind = feed.counts.reduce((a, b) => a + b, 0);
  const countWords = total === everyKind ? records(total) : `${nf(total)} of ${nf(everyKind)} records shown`;
  const touch = useMedia(TOUCH);
  const keysId = useId();
  /* while the chart is in use, a change of period is said aloud (a step to an item says the item instead) */
  const saidFor = useRef("");
  useEffect(() => {
    const now = `${fmtRange(fromIso, toIso)}: ${countWords}.`;
    if (armed && now !== saidFor.current && !cursorRef.current) setSaid(now);
    saidFor.current = now;
  }, [armed, fromIso, toIso, countWords]);
  useEffect(() => { // keep the active (or, initially, the busiest late) years in view on narrow screens
    const el = yearsRef.current; if (!el) return;
    const b = el.querySelector<HTMLElement>(`[data-year="${activeYear ?? 1973}"]`);
    if (b) el.scrollLeft = b.offsetLeft - el.clientWidth / 2 + b.clientWidth / 2;
  }, [activeYear, W]);
  const goDate = (iso: string) => { if (isIso(iso)) { const ms = isoToMs(iso); if (ms >= FULL[0] && ms < FULL[1]) flyTo(ms - 3 * DAY, ms + 4 * DAY); } };
  /** The items in view as a file: a reading list in Markdown, or a table (CSV). Titles, dates, places and addresses — nothing else. */
  const saveList = async (kind: "md" | "csv") => {
    const origin = window.location.origin; const rows = feed.list; const seen = notesRef.current; const fulls = fullsRef.current;
    // the few talk files short enough to hold only a note of the source are read first: the list names each item for what it is
    await Promise.all(rows.flatMap((it) => (it.lec && !thinOf(it.lec) && it.lec.wc <= NOTE_MAX_WORDS && seen.get(it.lec.id) === undefined ? [readTranscriptNote(qc, it.lec).then((n) => { seen.set(it.lec!.id, n); })] : [])));
    // records read from timeline.json whose kind their row does not say: their year files are read first, for the same reason
    const unnamed = rows.flatMap((it) => (it.lec && itemKind(it, seen, fulls) === "" ? [it.lec] : []));
    if (unnamed.length) for (const [id, f] of await loadFullRecords(qc, unnamed)) fulls.set(id, f);
    const what = (it: Item) => itemKind(it, seen, fulls);
    const where = (it: Item) => it.lec?.loc ?? it.let?.loc ?? "";
    const cell = (s: string) => { const t = /^[=+\-@]/.test(s) ? `'${s}` : s; return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };      // a cell is never read as a formula
    const text = kind === "csv"
      ? ["date,kind,title,place,address", ...rows.map((it) => [msToIso(it.ms), what(it), itemTitle(it), where(it), origin + encodeURI(itemHref(it))].map(cell).join(","))].join("\r\n")
      : [`# Records dated ${fmtRange(fromIso, toIso)}`, "", `${nf(rows.length)} ${rows.length === 1 ? "item" : "items"} in date order. The period on the timeline: ${origin}${to.timeline()}?from=${fromIso}&to=${toIso}${lanesKey ? `&types=${lanesKey}` : ""}`, "",
        ...rows.map((it) => `- ${[fmtDate(msToIso(it.ms)), what(it), `[${itemTitle(it).replace(/[[\]\\]/g, "\\$&")}](${origin}${encodeURI(itemHref(it))})`, where(it)].filter(Boolean).join(" · ")}`), ""].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([kind === "csv" ? `﻿${text}` : text], { type: kind === "csv" ? "text/csv;charset=utf-8" : "text/markdown;charset=utf-8" }));
    a.download = `timeline-${fromIso}_${toIso}.${kind}`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  return (
    <Page wide>
      <PageHeader eyebrow="Time" title="Timeline" lede="Thirty-one years of letters, classes, morning walks and conversations on one axis — zoom from decades down to a single day, and see where Śrīla Prabhupāda was at every moment." />
      {error ? <ErrorState error={error} /> : (
        <>
          <LensBanner className="mb-4" />
          <div className="card overflow-hidden p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1 basis-full sm:basis-0">
                <h2 className="h-section tabular-nums">{fmtRange(fromIso, toIso)}</h2>
                <div className="text-xs text-muted tabular-nums">
                  {countWords} · {nf(spanDays)} {spanDays === 1 ? "day" : "days"} · {mode === "bars" ? `each bar counts ${binLabel(binDaysFor(pxDayNow || 0.1))}` : mode === "dots" ? "each dot is one record" : "each label is one record"}
                  {/* a record dated to a month or a year only has no day on the axis: the count above cannot hold it, so it is named here */}
                  {looseHere.length > 0 && <> · <a href="#not-on-the-axis" className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{nf(looseHere.length)} more dated to a month or a year only</a></>}
                  {spanDays === 1 && <> · <Link to={to.day(fromIso)} className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Open the day <ArrowRight className="inline size-3" aria-hidden /></Link></>}
                  {/* exactly one calendar year in view: its guided journey, where the year has one */}
                  {oneYear && <> · <Link to={to.journey(`year-${oneYear}`)} className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">The year {oneYear}, a guided journey <ArrowRight className="inline size-3" aria-hidden /></Link></>}
                  {/* and the search, narrowed to that year (search reads ?year= and counts talks and letters by the year of their date) */}
                  {wholeYear && <> · <Link to={`${to.search()}?year=${wholeYear}`} className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Search this year</Link></>}
                  {/* the period in view as a page of its own: figures, stays, people, verses, every record (A3a-24) */}
                  {!isFullRange && spanDays > 1 && <> · <Link to={periodPath(fromIso, toIso)} className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">About this period</Link></>}
                </div>
              </div>
              <DateJump value={fromIso} onPick={goDate} label="Go to a date: opens a week around it" />
              <button type="button" className={iconBtn} aria-label="Pan earlier" title="Earlier" onClick={() => panBy(-0.5)}><ChevronLeft className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Pan later" title="Later" onClick={() => panBy(0.5)}><ChevronRight className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(0.4)} disabled={isFullRange}><Minus className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(2.5)} disabled={spanDays <= 1}><Plus className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Show all years" title="All years" onClick={() => flyTo(FULL[0], FULL[1])} disabled={isFullRange}><Maximize2 className="size-4" /></button>
              {(lensOn || !isFullRange) && (
                /* all years in view is no period to keep: there the button clears the lens (a lens of 1947–1977 would hide every undated record) */
                <button type="button" aria-pressed={isFullRange && !lensHere ? undefined : lensHere} onClick={() => (lensHere || isFullRange ? lens.clearLens() : lens.setLens(fromIso, toIso))}
                  title={lensHere || isFullRange ? "Clear the time lens: every page shows all years again" : "Limit the whole site — talks, letters, places and people — to this period"}
                  className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent max-sm:h-11 [@media(pointer:coarse)]:h-11", lensHere ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-accent/50 hover:text-ink")}>
                  <Focus className="size-3.5" />{lensHere ? "Time lens on" : isFullRange ? "Clear time lens" : lensOn ? "Move time lens here" : "Use as time lens"}
                </button>
              )}
            </div>

            <div ref={yearsRef} className="scrollbar-thin -mx-1 mb-3 flex gap-0.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Jump to a year">
              {YEARS.map((y) => (
                <button key={y} type="button" onClick={() => flyTo(Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1))} aria-pressed={activeYear === y} title={`${records(yearCounts[y] ?? 0)} in ${y}`}
                  data-year={y}
                  className={cn("relative min-w-[36px] flex-1 rounded-lg px-0.5 pb-2 pt-1 text-[11px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 max-sm:min-w-11 max-sm:text-xs", COARSE, "[@media(pointer:coarse)]:min-w-11", activeYear === y ? "bg-accent-soft font-semibold text-accent" : "text-muted hover:bg-raised hover:text-ink")}>
                  {y}
                  {/* the bar under a year: its length is the year's share of the fullest year, on a plain linear scale (2 px at least where there is anything) */}
                  <span className="absolute inset-x-1.5 bottom-0.5 h-0.5 rounded-full bg-line"><span className={cn("block h-full rounded-full bg-accent", yearCounts[y] > 0 && "min-w-0.5")} style={{ width: `${((yearCounts[y] ?? 0) / maxYear) * 100}%` }} /></span>
                </button>
              ))}
            </div>

            <div ref={setWrap} className="relative" style={{ height: H }}>
              {/* a chart that is worked with keys is an application, not an image: a screen reader then hands the keys to it */}
              <canvas ref={canvasRef} tabIndex={0} role="application" aria-roledescription="timeline chart" aria-describedby={keysId} onKeyDown={onKey} onMouseMove={onMove} onMouseLeave={onLeave} onClick={onClick}
                onFocus={() => setArmed(true)} onBlur={() => { setArmed(false); dropCursor(); setSaid(""); }}
                aria-label={`Timeline of ${fmtRange(fromIso, toIso)}: ${countWords}.`}
                className={cn("absolute inset-0 block size-full cursor-grab rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent active:cursor-grabbing", armed && "ring-1 ring-accent/40")} style={{ touchAction: "pan-y" }} />
              <p id={keysId} className="sr-only">The arrow keys move the period, plus and minus zoom, Home shows all years. The bracket keys step through the records one by one: the right bracket goes to the next, the left bracket to the one before; Enter opens the one chosen, D opens its day, Escape lets it go. Every item is also listed under the chart.</p>
              <div className="sr-only" aria-live="polite" aria-atomic="true">{said}</div>
              {LANES.map((l, i) => (
                <div key={l.key} ref={(el) => { labelEls.current[i] = el; }} className="pointer-events-none absolute left-1.5 flex items-center gap-1.5 rounded-md bg-surface/80 px-1.5 py-0.5 text-[11px] font-medium backdrop-blur-sm max-sm:text-xs" style={{ top: LANES_TOP + i * (laneH + GAP) + 3, opacity: enabled[i] ? 1 : 0.45 }}>
                  <span className="size-1.5 rounded-full" style={{ background: `var(${l.cssVar})` }} /><span className="text-ink">{l.label}</span><span className="tabular-nums text-faint">{nf(feed.counts[i])}</span>
                </div>
              ))}
              {!stays.length && !journey.isLoading && <div className="pointer-events-none absolute left-2 text-[11px] text-faint max-sm:text-xs" style={{ top: STRIP_TOP + 4 }}>Journey data unavailable</div>}
              <div ref={tipRef} className="pointer-events-none absolute z-10 w-max max-w-[240px] -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs opacity-0 shadow-xl transition-opacity">
                <div className="line-clamp-2 font-medium text-ink" /><div className="text-muted" /><div className="label" />
              </div>
              <div aria-hidden className={cn("pointer-events-none absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-ink/90 px-3 py-1 text-xs font-medium text-bg shadow-lg transition-opacity duration-200", wheelHint && !armed ? "opacity-100" : "opacity-0")}>Click the chart, or hold Ctrl, to zoom with the wheel</div>
              {loading && <div className="absolute inset-0 grid place-items-center"><Loading label="Gathering thirty-one years…" /></div>}
            </div>

            <div className="relative mt-2" style={{ height: OV_H }}>
              <canvas ref={ovRef} className="absolute inset-0 block size-full" aria-hidden />
              <svg ref={ovSvgRef} className="absolute inset-0 size-full overflow-visible" role="img" style={{ touchAction: "pan-y" }}
                aria-label={`Overview of all years; the highlighted period is ${fmtRange(fromIso, toIso)}. Drag it, or choose a spot to move it there. With the keyboard, the chart above moves and resizes the same period, and the year buttons jump to a year.`}><g ref={brushGRef} /></svg>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted max-sm:text-xs">
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-faint">Where he was</span>
                {REGIONS.map((r) => <span key={r.key} className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-4 rounded-[3px]" style={{ background: r.css, boxShadow: `inset 0 0 0 1px ${REGION_EDGE}` }} />{r.label}</span>)}
                <span className="inline-flex items-center gap-1.5"><svg aria-hidden width="22" height="8" viewBox="0 0 22 8"><path d="M1 4h14" stroke="var(--muted)" strokeWidth="1.25" strokeDasharray="5 3" fill="none" /><path d="M21 4l-6-3.5v7z" fill="var(--muted)" /></svg>a journey</span>
                <span className="inline-flex items-center gap-1.5"><svg aria-hidden width="18" height="8" viewBox="0 0 18 8"><path d="M1 4h16" stroke="var(--faint)" strokeWidth="1" strokeDasharray="1.5 3.5" fill="none" /></svg>no dated records</span>
              </span>
              <span className="inline-flex items-center gap-1.5"><svg aria-hidden width="10" height="10" viewBox="0 0 10 10"><path d="M5 .5 9.5 5 5 9.5.5 5z" fill="var(--ink)" /></svg>key date</span>
              {touch
                ? <span className="text-faint sm:ml-auto">Drag sideways to move through time · pinch, or use + and −, to zoom · tap a bar to zoom in, a dot or a label to read</span>
                : <span className="text-faint sm:ml-auto">Drag to pan · click the chart, then scroll to zoom · <span className="max-sm:hidden">← → pan, + − zoom, [ ] step through the items, Home for all years · </span>click a bar to zoom in, a dot or label to read</span>}
            </div>

            <details className="group mt-3 border-t border-line pt-2 text-xs">
              <summary className={cn("cursor-pointer select-none text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent max-sm:py-3.5", COARSE_PAD)}>Key dates and year-by-year counts as text</summary>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {events.map((e) => (
                  <li key={e.date + e.short}><button type="button" onClick={() => flyTo(e.ms - 10 * DAY, e.ms + 11 * DAY)} className={cn("chip text-left max-sm:min-h-11 transition-colors hover:border-accent hover:text-ink", COARSE)}><span className="tabular-nums text-faint">{shortDate(e.date)}</span>{e.label}</button></li>
                ))}
              </ul>
              <p className="mt-1.5 text-faint">The dated events come from the standard biography; the two “first” dates and everything else on this page are read from the records. {nf(stays.length)} stays and {nf(journeyCount)} journeys between places are inferred from where the dated talks and letters were given and written.</p>
              <div className="scrollbar-thin mt-2 overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left tabular-nums">
                  <caption className="sr-only">Dated talks and letters per year{lensFilter.active ? " inside the time lens" : ""}</caption>
                  <thead><tr className="text-faint"><th scope="col" className="py-1 pr-3 font-medium">Year</th>{LANES.map((l) => <th key={l.key} scope="col" className="px-2 py-1 text-right font-medium">{l.label}</th>)}<th scope="col" className="py-1 pl-2 text-right font-medium">All</th></tr></thead>
                  <tbody>
                    {YEARS.filter((y) => yearCounts[y]).map((y) => (
                      <tr key={y} className="border-t border-line/60">
                        <th scope="row" className="py-1 pr-3 font-medium max-sm:py-0"><button type="button" className={cn("text-left text-accent hover:underline max-sm:min-h-11 max-sm:min-w-11", COARSE, "[@media(pointer:coarse)]:min-w-11")} onClick={() => flyTo(Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1))}>{y}</button></th>
                        {yearLanes[y].map((n, i) => <td key={i} className="px-2 py-1 text-right text-muted">{n ? nf(n) : "–"}</td>)}
                        <td className="py-1 pl-2 text-right text-ink">{nf(yearCounts[y])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>

          {(looseHere.length > 0 || (isFullRange && loose.undatedLetters + loose.undatedTalks > 0)) && (
            <section id="not-on-the-axis" className="card mt-4 scroll-mt-24 p-4" aria-label="Records without a full date">
              <h2 className="h-card">Not on the axis{looseHere.length > 0 && <span className="ml-2 text-sm font-normal tabular-nums text-muted">{nf(looseHere.length)} dated to a month or a year only</span>}</h2>
              <p className="mt-1 text-xs text-muted">The axis holds records with a full date. {looseHere.length > 0 ? `Where the source gives only a month or a year, the record is listed here whenever that period is in view.` : "No record dated to a month or a year only falls in this view."}</p>
              {looseHere.length > 0 && (
                <ul className="mt-2 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                  {looseHere.map((p) => <li key={p.key}><RecordRow l={p.lec ?? p.let!} lazy /></li>)}
                </ul>
              )}
              {loose.undatedLetters + loose.undatedTalks > 0 && (
                <p className="mt-2 border-t border-line pt-2 text-xs text-muted">
                  {loose.undatedLetters > 0 && <>{nf(loose.undatedLetters)} {loose.undatedLetters === 1 ? "letter carries" : "letters carry"} no date at all — <Link to={`${to.letters()}?year=undated`} className="font-medium text-accent hover:underline">read them in Letters</Link>. </>}
                  {loose.undatedTalks > 0 && <>{nf(loose.undatedTalks)} {loose.undatedTalks === 1 ? "talk has" : "talks have"} no date; {loose.undatedTalks === 1 ? "it is" : "they are"} listed in <Link to={to.lectures()} className="font-medium text-accent hover:underline">Talks</Link>. </>}
                  Recordings that the source holds in two files are counted once.
                </p>
              )}
            </section>
          )}

          <section className="mt-8" aria-label="Items in the selected period">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="mr-2 h-section"><span className="tabular-nums">{nf(feed.list.length)}</span> <span className="text-muted">in view</span></h2>
              {/* the kinds shown, as the legend's show/hide chips (LegendToggle, A9d-18), one group; on a phone one row that
                  scrolls sideways (design rule R12), from sm up a row that wraps */}
              <div role="group" aria-label="Kinds of record shown" className="flex items-center gap-2 max-sm:-m-1 max-sm:w-[calc(100%+0.5rem)] max-sm:overflow-x-auto max-sm:p-1 max-sm:[scrollbar-width:none] max-sm:*:shrink-0 max-sm:*:whitespace-nowrap max-sm:[&::-webkit-scrollbar]:hidden sm:flex-wrap">
              {LANES.map((l, i) => (
                <LegendToggle key={l.key} on={enabled[i]} color={`var(${l.cssVar})`} onChange={() => setEnabled((p) => p.map((v, j) => (j === i ? !v : v)))} label={l.label} count={feed.counts[i]} />
              ))}
              {!enabled.every(Boolean) && <button type="button" className={cn("text-xs text-accent hover:underline max-sm:min-h-11", COARSE)} onClick={() => setEnabled(LANES.map(() => true))}>Show all</button>}
              </div>
              {/* the period as a reading list: kept in My Atlas as one saved address, or taken away as a file of titles, dates and addresses */}
              {feed.list.length > 0 && (
                <span className="flex flex-wrap items-center gap-2 sm:ml-auto">
                  <BookmarkButton kind="period" id={`${fromIso}..${toIso}${lanesKey ? `:${lanesKey}` : ""}`} title={`${fmtRange(fromIso, toIso)} on the timeline`} href={`${to.timeline()}?from=${fromIso}&to=${toIso}${lanesKey ? `&types=${lanesKey}` : ""}`} />
                  <button type="button" className={cn("btn btn-sm max-sm:min-h-11", COARSE)} onClick={() => void saveList("md")} title="The items in view, in date order, as a text file with their titles, dates and addresses"><Download className="size-3.5" aria-hidden />Reading list</button>
                  <button type="button" className={cn("btn btn-sm max-sm:min-h-11", COARSE)} onClick={() => void saveList("csv")} title="The same list as a table for a spreadsheet"><Download className="size-3.5" aria-hidden />CSV</button>
                </span>
              )}
            </div>
            {loading ? <Loading /> : feed.list.length === 0 ? (
              <Empty>Nothing with a full date in this period{lensFilter.active ? " inside the time lens" : ""}{enabled.every(Boolean) ? "" : " for the selected types"}.{" "}
                {/* a link that names its own period (a year of a chart) can open outside the lens: the way out is offered where the reader looks */}
                {lensFilter.active && ((!!lensFilter.from && fromIso < lensFilter.from) || (!!lensFilter.to && toIso > lensFilter.to)) && (
                  <><button type="button" className="text-accent underline" onClick={() => lens.setLens(fromIso, toIso)}>Move the time lens here</button> · <button type="button" className="text-accent underline" onClick={() => lens.clearLens()}>Clear the time lens</button> · </>
                )}
                <button type="button" className="text-accent underline" onClick={jumpNearest}>Jump to the nearest items</button></Empty>
            ) : (
              <div className="card p-1.5">
                <VirtualList items={feed.list} height="70vh" estimate={66} resetKey={`${day0}-${lanesKey}`}
                  getKey={(it) => (it.lec ? it.lec.id : it.let!.id)}
                  render={(it) => <RecordRow l={it.lec ?? it.let!} also={it.lec ? rec.second?.get(it.lec.id)?.length : undefined} />} />
              </div>
            )}
          </section>
        </>
      )}
    </Page>
  );
}

/** A row of the lists under the chart. A record read from timeline.json (a stand-in, dayData.ts) is shown with its full
    row as soon as its year file has come; until then (or if that file fails) with what its row of timeline.json says —
    title, date, place —, its kind named only where the row says it exactly. */
function RecordRow({ l, also, lazy }: { l: LectureStub | LetterStub; also?: number; lazy?: boolean }) {
  // `lazy`: a row below the fold (the records "Not on the axis", of many years) asks for its year file only when it comes near the screen
  const [near, setNear] = useState(!lazy); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (near || !ref.current || typeof IntersectionObserver !== "function") { if (!near) setNear(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: "300px" });
    io.observe(ref.current); return () => io.disconnect();
  }, [near]);
  const f = useFullRecord(l, near);
  if (!f) return <div ref={ref}><ThinRow l={l} /></div>;
  return "col" in f.l ? <TalkRow l={f.l} also={also ?? (f.also || undefined)} /> : <LetterRow l={f.l} />;
}
function ThinRow({ l }: { l: LectureStub | LetterStub }) {
  const t = thinOf(l); const talk = "col" in l; const lane = t?.lane ?? 0; const quiet = talk && t?.note != null;
  const kind = !talk ? "Letter" : quiet ? "Recording" : t && thinCat(t) ? catLabel(thinCat(t)) : "";
  const note = partialNote(l);
  return (
    <Link to={talk ? to.lecture(l.id) : to.letter(l.id)} className="group flex gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-colors hover:border-line hover:bg-raised/60 focus-visible:border-accent focus-visible:outline-none">
      {quiet
        ? <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-raised text-muted"><LaneIcon lane={5} className="size-3.5" /></span>
        : <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, var(${LANES[lane].cssVar}) 16%, transparent)`, color: `var(${LANES[lane].cssVar})` }}><LaneIcon lane={lane} className="size-3.5" /></span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink group-hover:text-accent">{talk ? (l as LectureStub).t || l.id : `Letter to ${(l as LetterStub).to || "unknown recipient"}`}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {kind && <span style={quiet ? undefined : { color: `var(${LANES[lane].cssVar})` }}>{kind}</span>}
          <span className="tabular-nums">{recordDate(l)}{note && <span className="text-faint"> ({note})</span>}</span>
          {l.loc && <span>{l.loc}</span>}
          {quiet && <span className="text-faint">no transcript</span>}
        </span>
      </span>
    </Link>
  );
}
