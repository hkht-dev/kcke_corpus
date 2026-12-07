/* Shared helpers for the time-and-place feature (dates, records, lanes, chart series, theme colours, world geometry, list rows). */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery, type QueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import type { FeatureCollection, Geometry } from "geojson";
import { CalendarDays, Mail, MessageCircle, Footprints, BookOpen, Sparkles, AudioLines } from "lucide-react";
import type { LectureStub, LetterStub, RawLecture, Stay } from "@/lib/types";
import { corpusUrl, getJSON, useJourney, useLectures, useLetters } from "@/lib/data";
import { catLabel, fmtDate, rawPath, to } from "@/lib/refs";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ dates */
export const DAY = 86_400_000;
/** A real calendar day written YYYY-MM-DD. The pattern alone is not enough: the browser's date arithmetic rolls 30 February
    over into 2 March and month 13 into the next year, so the date is turned into a day and back and must come out unchanged. */
export const isIso = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && msToIso(isoToMs(d)) === d;
export function isoToMs(d: string) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) || 1); }
export const msToIso = (t: number) => { const d = new Date(t); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10); };
export const addDays = (d: string, n: number) => msToIso(isoToMs(d) + n * DAY);
export const dayNum = (d: string) => Math.round(isoToMs(d) / DAY);
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const pad2 = (n: number) => String(n).padStart(2, "0");
/** Does a place belong inside the site-wide time lens? Its first-to-last record must overlap the period and, where the index
    has per-year counts, at least one of those years must fall inside it (Bombay 1957–1977 has nothing between 1959 and 1964). */
export function placeInLens(p: { first: string | null; last: string | null; byYear?: Record<string, unknown> }, lens: { active: boolean; from: string | null; to: string | null }) {
  if (!lens.active) return true;
  if (!p.first || !p.last || (!!lens.to && p.first > lens.to) || (!!lens.from && p.last < lens.from)) return false;
  const y0 = lens.from?.slice(0, 4), y1 = lens.to?.slice(0, 4), years = Object.keys(p.byYear ?? {});
  return !years.length || years.some((y) => (!y0 || y >= y0) && (!y1 || y <= y1));
}
/** What the maps count at a place, as [one, many]: "1 talk or letter", "214 talks & letters". */
export const TALKS_LETTERS = ["talk or letter", "talks & letters"] as const;
/** "12–18 March 1972", "28 Feb – 3 Mar 1972", "30 Dec 1971 – 4 Jan 1972" */
export function fmtRange(a: string, b: string) {
  if (a === b) return fmtDate(a);
  const [ya, ma] = a.split("-"); const [yb, mb] = b.split("-");
  if (ya === yb && ma === mb) return `${+a.slice(8)}–${fmtDate(b)}`;
  if (ya === yb) return `${fmtDate(a, { day: "numeric", month: "short" })} – ${fmtDate(b, { day: "numeric", month: "short", year: "numeric" })}`;
  return `${fmtDate(a, { day: "numeric", month: "short", year: "numeric" })} – ${fmtDate(b, { day: "numeric", month: "short", year: "numeric" })}`;
}

/* ------------------------------------------------------------------ records: partial dates, recordings */
export interface Dated { d: string | null; dp?: string }
/** The part of a date that is known when the full date is not: "1972-02" (the month) or "1966" (the year). */
export const partialDate = (l: Dated): string | null => (!l.d && l.dp && /^\d{4}(-\d{2})?$/.test(l.dp) ? l.dp : null);
/** The year a record belongs to, from its date or from a partial date; null when nothing is known. */
export const yearOfRecord = (l: Dated): number | null => { const s = l.d ?? partialDate(l); return s ? +s.slice(0, 4) : null; };
/** "14 Mar 1973" · "February 1972" · "1966" · "Undated" — never a day or a month that the source does not give. */
export function recordDate(l: Dated, month: "long" | "short" = "short"): string {
  if (l.d) return fmtDate(l.d, { day: "numeric", month, year: "numeric" });
  const p = partialDate(l);
  return !p ? "Undated" : p.length > 4 ? fmtDate(p, { month: "long", year: "numeric" }) : p;
}
/** What a partial date lacks, for a quiet note beside it. */
export const partialNote = (l: Dated): string | null => { const p = partialDate(l); return p ? (p.length > 4 ? "day not recorded" : "year only") : null; };
/** First and last day (ISO) of the period a partial date names. */
export function partialSpan(p: string): [string, string] {
  if (p.length === 4) return [`${p}-01-01`, `${p}-12-31`];
  const y = +p.slice(0, 4), m = +p.slice(5, 7);
  return [`${p}-01`, `${p}-${pad2(new Date(Date.UTC(y, m, 0)).getUTCDate())}`];
}

/** One recording is one talk. The source holds some recordings in two files; the second file (`dupOf`) is listed under the
    first and is never counted or drawn twice — the same rule as the talks explorer. */
export function splitRecordings(all: LectureStub[]) {
  const talks: LectureStub[] = []; const second = new Map<string, LectureStub[]>();
  for (const l of all) {
    if (!l.dupOf) { talks.push(l); continue; }
    const a = second.get(l.dupOf); if (a) a.push(l); else second.set(l.dupOf, [l]);
  }
  return { talks, second };
}
const splitCache = new WeakMap<LectureStub[], ReturnType<typeof splitRecordings>>();
/** The talks index as recordings (`talks`) plus the second files keyed by the recording they repeat (`second`). */
export function useRecordings() {
  const q = useLectures();
  const split = useMemo(() => {
    if (!q.data) return null;
    let s = splitCache.get(q.data); if (!s) splitCache.set(q.data, (s = splitRecordings(q.data)));
    return s;
  }, [q.data]);
  return { talks: split?.talks, second: split?.second, isLoading: q.isLoading, error: q.error };
}

/** Is a record inside the time lens? A full date must fall inside the period; a record dated to a month or a year only
    counts when that month or year overlaps it; a record with no date at all belongs to no period. */
export function recordInLens(l: Dated, lens: { active: boolean; from: string | null; to: string | null }): boolean {
  if (!lens.active) return true;
  if (l.d) return (!lens.from || l.d >= lens.from) && (!lens.to || l.d <= lens.to);
  const p = partialDate(l); if (!p) return false;
  const [a, b] = partialSpan(p); return (!lens.to || a <= lens.to) && (!lens.from || b >= lens.from);
}

/* ------------------------------------------------------------------ places, counted from the records */
/** What the records say about one place: talks are recordings (a second file of the same recording is not counted again).
    `first` / `last` come from full dates only; `byYear` also holds the records dated to a month or a year. */
export interface PlaceTally { talks: number; letters: number; first: string | null; last: string | null; byYear: Map<number, [talks: number, letters: number]> }
export function tallyPlaces(talks: LectureStub[], letters: LetterStub[], keep?: (l: Dated) => boolean): Map<string, PlaceTally> {
  const m = new Map<string, PlaceTally>();
  const add = (slug: string | null, l: Dated, k: 0 | 1) => {
    if (!slug || (keep && !keep(l))) return;
    let t = m.get(slug); if (!t) m.set(slug, (t = { talks: 0, letters: 0, first: null, last: null, byYear: new Map() }));
    if (k === 0) t.talks++; else t.letters++;
    if (l.d) { if (!t.first || l.d < t.first) t.first = l.d; if (!t.last || l.d > t.last) t.last = l.d; }
    const y = yearOfRecord(l);
    if (y != null) { let a = t.byYear.get(y); if (!a) t.byYear.set(y, (a = [0, 0])); a[k]++; }
  };
  for (const l of talks) add(l.place, l, 0);
  for (const l of letters) add(l.place, l, 1);
  return m;
}
/** Per-place counts inside the given lens (pass the result of `useLensFilter()`), read from the talks and letters indexes. */
export function usePlaceTallies(lens: { active: boolean; from: string | null; to: string | null }) {
  const rec = useRecordings(); const letters = useLetters();
  const tallies = useMemo(() => (rec.talks && letters.data ? tallyPlaces(rec.talks, letters.data, lens.active ? (l) => recordInLens(l, lens) : undefined) : null), [rec.talks, letters.data, lens]);
  return { tallies, talks: rec.talks, second: rec.second, letters: letters.data, isLoading: rec.isLoading || letters.isLoading, error: rec.error ?? letters.error };
}
export const NO_TALLY: PlaceTally = { talks: 0, letters: 0, first: null, last: null, byYear: new Map() };

/* ------------------------------------------------------------------ key dates */
/** The day of Śrīla Prabhupāda's disappearance, from the standard biography. It bounds every sentence these pages write
    themselves: of a later day no page says that he was somewhere, spoke or wrote, and no stay runs past it — a record
    the source dates later is listed as a record dated that day, and nothing more is said of it. */
export const LAST_DAY = "1977-11-14";
/** Five dates from the standard biography. They are not records of this collection, and the pages that show them say so. */
export interface KeyDate { date: string; label: string; short: string; from: "biography" | "records" }
export const KEY_DATES: KeyDate[] = [
  { date: "1959-09-17", label: "Accepts sannyāsa in Mathurā", short: "Sannyāsa", from: "biography" },
  { date: "1965-08-13", label: "Sails from Calcutta aboard the Jaladuta", short: "Jaladuta sails", from: "biography" },
  { date: "1965-09-17", label: "Lands at Commonwealth Pier, Boston", short: "Lands in Boston", from: "biography" },
  { date: "1966-07-13", label: "ISKCON is incorporated in New York", short: "ISKCON incorporated", from: "biography" },
  { date: LAST_DAY, label: "Disappearance in Vṛndāvana", short: "Disappearance", from: "biography" },
];
/** The key dates of one day ("1977-11-14"), or of one month-day in any year ("11-14"). */
export const keyDatesOn = (date: string) => KEY_DATES.filter((k) => (date.length === 5 ? k.date.slice(5) === date : k.date === date));
/** A key date in one line, on the page of its day or of its month-day. Always says where the date comes from. */
export function KeyDateNote({ k, year, link, className }: { k: KeyDate; year?: boolean; link?: boolean; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm text-muted", className)}>
      <span className="label inline-flex items-center gap-1.5"><svg aria-hidden width="9" height="9" viewBox="0 0 10 10" className="shrink-0 self-center"><path d="M5 .5 9.5 5 5 9.5.5 5z" fill="var(--ink)" /></svg>Key date</span>
      {year && <span className="tabular-nums">{k.date.slice(0, 4)}</span>}
      {link ? <Link to={to.day(k.date)} className="font-medium text-ink underline decoration-accent/50 underline-offset-4 hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{k.label}</Link> : <span className="font-medium text-ink">{k.label}</span>}
      <span className="text-faint">from the standard biography, not a record of this collection</span>
    </p>
  );
}

/* ------------------------------------------------------------------ stays */
/** The stays of the journey index as "where he was": none runs past the day of disappearance. (The index builds a stay
    from the dates of the records alone, and one recording — a procession — is dated the day after. `n` and `days` of a
    shortened stay still count that record.) */
export function lifeStays(stays: Stay[]): Stay[] {
  const out: Stay[] = [];
  for (const s of stays) { if (s.from > LAST_DAY) continue; out.push(s.to > LAST_DAY ? { ...s, to: LAST_DAY } : s); }
  return out;
}
export function useStays() {
  const q = useJourney();
  const data = useMemo(() => (q.data ? lifeStays(q.data) : undefined), [q.data]);
  return { data, isLoading: q.isLoading, error: q.error };
}
/** The stay that holds a day, if any. */
export const stayOn = (stays: Stay[] | undefined, date: string): Stay | null => (stays ?? []).find((s) => s.from <= date && s.to >= date) ?? null;

/* ------------------------------------------------------------------ recordings without a transcript */
/* Sixteen talk files hold no transcript: their whole text is a note of the source in brackets — "[Audio only. This
   recording is in Hindi and has no written transcript.]", "[Transcript pending.]", "[Audio recording — kīrtana /
   procession. No spoken transcript.]" — or a speaker's name with nothing after it. The index lists them as talks of
   their kind ("Class", 9 words). These pages do not say of such a file that something was spoken: it is a recording
   without a transcript, and the note is shown as the source gives it. Counted over all 3,854 talk files (6 Dec 2026):
   none of the sixteen has more than 14 words, so only the files of up to NOTE_MAX_WORDS words (27 files) are opened to see. */
export const NOTE_MAX_WORDS = 40;
const BRACKETED = /\[[^[\]]*\]|\([^()]*\)/g;
/** The source's note when a talk file holds no transcript ("" when it holds a speaker's name and nothing else);
    null when the file holds words outside brackets, that is, a transcript. */
export function transcriptNote(raw: { segments?: { text?: string | null }[] | null } | null | undefined): string | null {
  const text = (raw?.segments ?? []).map((s) => s.text ?? "").join("\n\n").replace(/\*/g, "");
  const body = text.replace(/^[ \t]*[^\n:[\]()]{1,40}:[ \t]*/gm, "");      // a speaker's name at the start of a line
  if (/\p{L}/u.test(body.replace(BRACKETED, ""))) return null;
  return (body.match(BRACKETED) ?? []).map((n) => n.trim()).join(" ");
}
/** Which of these talks are recordings without a transcript: id → the source's note. Read from the files themselves —
    only the few that are short enough to be such a file are opened. `pending` while one of them is still on its way. */
export function useTranscriptNotes(talks: LectureStub[]): { notes: Map<string, string>; pending: boolean } {
  const maybe = useMemo(() => talks.filter((l) => l.wc <= NOTE_MAX_WORDS), [talks]);
  // the same cache entries as useLecture() in lib/data: a file a card has already fetched is not fetched again
  const queries = useMemo(() => maybe.map((l) => { const p = rawPath.lecture(l.id, l.col); return { queryKey: ["raw", p], queryFn: () => getJSON<RawLecture>(corpusUrl(p)), staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 }; }), [maybe]);
  const combine = useCallback((rs: UseQueryResult<RawLecture>[]) => {
    const notes = new Map<string, string>();
    rs.forEach((r, i) => { const n = r.data ? transcriptNote(r.data) : null; if (n != null && maybe[i]) notes.set(maybe[i].id, n); });
    return { notes, pending: rs.some((r) => r.isPending) };
  }, [maybe]);
  return useQueries({ queries, combine });
}
/** What a talk is called in a list: its kind as the source classes it — or "Recording" when the file holds no transcript. */
export const talkKind = (l: LectureStub, notes?: Map<string, string>) => (notes?.has(l.id) ? "Recording" : catLabel(l.cat || "talk"));
/** The same look-up for one talk where no list is drawn (a tooltip on a chart, a file to download): the source's note,
    null when the file holds a transcript (a longer file is not opened), undefined when the file could not be read. */
export async function readTranscriptNote(qc: QueryClient, l: LectureStub): Promise<string | null | undefined> {
  if (l.wc > NOTE_MAX_WORDS) return null;
  const p = rawPath.lecture(l.id, l.col);
  try { return transcriptNote(await qc.fetchQuery({ queryKey: ["raw", p], queryFn: () => getJSON<RawLecture>(corpusUrl(p)), staleTime: Infinity, gcTime: 30 * 60_000 })); }
  catch { return undefined; }
}

/** What a day holds, in words, for a tooltip or an accessible name: "2 talks, 3 letters", "1 recording without a
    transcript", "nothing dated". Kinds with a count of zero are left out; after the day of disappearance a talk is a "talk file". */
export function dayTally(talks: number, recordings: number, letters: number, after = false): string {
  const part = (n: number, one: string, many = `${one}s`) => (n > 0 ? `${nf(n)} ${n === 1 ? one : many}` : "");
  return [part(talks, after ? "talk file" : "talk"), part(recordings, "recording without a transcript", "recordings without a transcript"), part(letters, "letter")].filter(Boolean).join(", ") || "nothing dated";
}

/** The talks of one day as recordings: a second file of a recording is folded into the first when both are listed. */
export function foldRecordings(all: LectureStub[]) {
  const ids = new Set(all.map((l) => l.id)); const second = new Map<string, LectureStub[]>(); const talks: LectureStub[] = [];
  for (const l of all) { if (l.dupOf && ids.has(l.dupOf)) { const a = second.get(l.dupOf); if (a) a.push(l); else second.set(l.dupOf, [l]); } else talks.push(l); }
  return { talks: sortTalksForDay(talks), second };
}

/* ------------------------------------------------------------------ talks and letters as chart series */
/* Colour follows the collection: talks in the talks colour, letters in the letters colour, both as plain fills. On their
   own those two tokens are hard to tell apart with red–green colour blindness (OKLab ΔE 4.3 under simulated deuteranopia
   in the dark theme), so no chart here leaves the reading to colour: in a stack talks always sit below and letters above
   with a gap between them, every legend names the two in that order, and every mark carries its numbers as text. */
export const seriesFill = (kind: "talks" | "letters"): CSSProperties => ({ backgroundColor: kind === "letters" ? "var(--c-letters)" : "var(--c-lectures)" });
/** Legend entry: the swatch as drawn in the chart, then the name (text stays in a text colour). */
export function SeriesKey({ kind, children, className }: { kind: "talks" | "letters"; children?: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={seriesFill(kind)} />
      {children ?? (kind === "talks" ? "Talks" : "Letters")}
    </span>
  );
}

/* ------------------------------------------------------------------ regions (the stay strip of the timeline) */
/** Three regions, in the order the life reached them, drawn in three tints of the ink colour — dark, middle, light —
    and not in hues. Every hue of the chart palette lies close to one of the collection colours in the light and sepia
    themes (OKLab distance × 100 between 5 and 11; talks against letters is 24–27), and the teal that means "talk" in the
    lanes of the timeline must not mean "outside India and North America" in the strip above them. A tint also survives
    every kind of colour blindness. Every stay is named in text as well; a block wide enough carries an outline, so the
    light tint keeps its edge. `tint` is the share of ink in the surface colour; `css` the same as a colour for DOM and
    SVG (`regionFill` gives it for a canvas). `cssVar` and `color` are the former hues, kept for callers not yet moved. */
const tintCss = (t: number) => `color-mix(in srgb, var(--ink) ${Math.round(t * 100)}%, var(--surface))`;
export const REGION_EDGE = tintCss(0.85);
export const REGIONS = [
  { key: "india", label: "India", tint: 0.85, css: tintCss(0.85), cssVar: "--chart-1", color: "chart1" },
  { key: "north-america", label: "North America", tint: 0.49, css: tintCss(0.49), cssVar: "--chart-2", color: "chart2" },
  { key: "elsewhere", label: "Rest of the world", tint: 0.2, css: tintCss(0.2), cssVar: "--chart-3", color: "chart3" },
] as const;
const NORTH_AMERICA = new Set(["USA", "Canada", "Mexico"]);
export const regionOf = (country: string | null | undefined): 0 | 1 | 2 => (country === "India" ? 0 : country && NORTH_AMERICA.has(country) ? 1 : 2);
/** Great-circle distance in km between two points (haversine, mean Earth radius). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* ------------------------------------------------------------------ lanes */
export type LaneKey = "letters" | "classes" | "walks" | "convo" | "other";
/* One colour per collection: letters wear the letters colour and every kind of talk the talks colour. The kinds are told
   apart by their own row, name and icon, never by a second colour. */
export const LANES: { key: LaneKey; label: string; one: string; cssVar: string; color: keyof ThemeColors }[] = [
  { key: "letters", label: "Letters", one: "Letter", cssVar: "--c-letters", color: "letters" },
  { key: "classes", label: "Classes", one: "Class", cssVar: "--c-lectures", color: "lectures" },
  { key: "walks", label: "Morning walks", one: "Morning walk", cssVar: "--c-lectures", color: "lectures" },
  { key: "convo", label: "Conversations", one: "Conversation", cssVar: "--c-lectures", color: "lectures" },
  { key: "other", label: "Other talks", one: "Talk", cssVar: "--c-lectures", color: "lectures" },
];
export const LANE_INDEX: Record<LaneKey, number> = { letters: 0, classes: 1, walks: 2, convo: 3, other: 4 };
/** The six kinds of talk of the shared map (`CAT_GROUPS` in features/lectures/lib), named in the plural for lists and legends. */
export const TALK_KIND_PLURAL: Record<string, string> = {
  regular_class: "Classes", room_conversation: "Room conversations", morning_walk: "Morning walks", initiation: "Initiations", interview: "Interviews", other: "Other talks",
};
const CONVO = new Set(["room_conversation", "interview", "general_conversation", "discussion", "press_conference"]);
export function laneOfCat(cat: string | null | undefined): number {
  if (cat === "regular_class") return 1;
  if (cat === "morning_walk") return 2;
  if (cat && CONVO.has(cat)) return 3;
  return 4;
}
/** Sensible order of a day's talks: morning walk, class, conversations, the rest. */
export const DAY_ORDER = [2, 1, 3, 4];
export function sortTalksForDay(ls: LectureStub[]) {
  return [...ls].sort((a, b) => DAY_ORDER.indexOf(laneOfCat(a.cat)) - DAY_ORDER.indexOf(laneOfCat(b.cat)) || a.id.localeCompare(b.id));
}
/** The icon of a lane (0 letters … 4 other talks); 5 is a recording without a transcript, which belongs to no lane of its own. */
export function LaneIcon({ lane, className }: { lane: number; className?: string }) {
  const I = [Mail, BookOpen, Footprints, MessageCircle, Sparkles, AudioLines][lane] ?? Sparkles;
  return <I className={className} aria-hidden />;
}

/* ------------------------------------------------------------------ theme colours for canvas / WebGL */
export interface ThemeColors { bg: string; surface: string; raised: string; ink: string; muted: string; faint: string; line: string; accent: string; accentSoft: string; accentInk: string; verses: string; lectures: string; letters: string; books: string; convo: string; chart1: string; chart2: string; chart3: string; dark: boolean }
const VARS: [keyof ThemeColors, string][] = [["bg", "--bg"], ["surface", "--surface"], ["raised", "--raised"], ["ink", "--ink"], ["muted", "--muted"], ["faint", "--faint"], ["line", "--line"], ["accent", "--accent"], ["accentSoft", "--accent-soft"], ["accentInk", "--accent-ink"], ["verses", "--c-verses"], ["lectures", "--c-lectures"], ["letters", "--c-letters"], ["books", "--c-books"], ["convo", "--c-convo"], ["chart1", "--chart-1"], ["chart2", "--chart-2"], ["chart3", "--chart-3"]];
const FORCED = "(forced-colors: active)";
const isForced = () => typeof matchMedia === "function" && matchMedia(FORCED).matches;
/** A CSS system colour (Canvas, CanvasText, GrayText, Highlight …) as "#rrggbb": under forced colours (a Windows contrast
 *  theme) it resolves to the reader's palette. A canvas is never adjusted by the browser, so the timeline paints with these. */
function systemHex(name: string) {
  const e = document.createElement("i"); e.style.color = name; e.style.display = "none";
  document.body.append(e); const c = getComputedStyle(e).color; e.remove();
  const m = c.match(/\d+(\.\d+)?/g);
  return m && m.length >= 3 ? `#${m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("")}` : "#888888";
}
function readColors(): ThemeColors {
  const cs = getComputedStyle(document.documentElement);
  const o = { dark: document.documentElement.classList.contains("dark") } as ThemeColors;
  for (const [k, v] of VARS) (o as unknown as Record<string, string>)[k] = cs.getPropertyValue(v).trim() || "#888888";
  if (isForced() && document.body) {
    // the contrast theme's colours for ground, ink, lines and the selection; the collection colours keep their hue (A9b-18)
    const canvas = systemHex("Canvas"), text = systemHex("CanvasText"), gray = systemHex("GrayText");
    Object.assign(o, { bg: canvas, surface: canvas, raised: canvas, ink: text, muted: text, faint: gray, line: gray,
      accent: systemHex("Highlight"), accentSoft: canvas, accentInk: systemHex("HighlightText") });
    const rgb = rgbOf(canvas); o.dark = rgb ? (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000 < 128 : o.dark;
  }
  return o;
}
/** Live theme tokens as concrete colour strings (re-read whenever the theme class on <html> changes, or a contrast
 *  theme of the system is switched on or off). */
export function useThemeColors(): ThemeColors {
  const [c, setC] = useState(readColors);
  useEffect(() => {
    const update = () => setC((prev) => { const n = readColors(); return JSON.stringify(n) === JSON.stringify(prev) ? prev : n; });
    update();
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    const mq = typeof matchMedia === "function" ? matchMedia(FORCED) : null;
    mq?.addEventListener("change", update);
    return () => { mo.disconnect(); mq?.removeEventListener("change", update); };
  }, []);
  return c;
}
/** "#rrggbb" + alpha -> rgba() */
export function alpha(hex: string, a: number) {
  const h = hex.replace("#", "");
  if (h.length !== 6 && h.length !== 3) return hex;
  const f = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  return `rgba(${parseInt(f.slice(0, 2), 16)},${parseInt(f.slice(2, 4), 16)},${parseInt(f.slice(4, 6), 16)},${a})`;
}
const rgbOf = (hex: string): [number, number, number] | null => {
  const h = hex.replace("#", ""); const f = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  return /^[0-9a-f]{6}$/i.test(f) ? [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)] : null;
};
/** `share` of colour a mixed into colour b, as "#rrggbb" — what `color-mix(in srgb, a share, b)` gives in a style sheet. */
export function mixHex(a: string, b: string, share: number) {
  const A = rgbOf(a), B = rgbOf(b); if (!A || !B) return a;
  return `#${A.map((v, i) => Math.round(v * share + B[i] * (1 - share)).toString(16).padStart(2, "0")).join("")}`;
}
/** Contrast ratio of two colours (WCAG relative luminance), 1 to 21. */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => { const c = rgbOf(hex); if (!c) return 0.5; const [r, g, bl] = c.map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** The three region tints for a canvas: the fill of each region, the colour a label on it must have (whichever of ink
    and surface stands out more), and the outline shared by all three. */
export function regionPaint(c: ThemeColors) {
  const fill = REGIONS.map((r) => mixHex(c.ink, c.surface, r.tint));
  return { fill, text: fill.map((f) => (contrast(f, c.ink) >= contrast(f, c.surface) ? c.ink : c.surface)), edge: mixHex(c.ink, c.surface, 0.85) };
}

/* ------------------------------------------------------------------ the screen */
/** A phone: below the `sm` breakpoint of the style sheet. */
export const PHONE = "(max-width: 639.98px)";
/** A screen that is touched, not pointed at with a mouse. */
export const TOUCH = "(pointer: coarse)";
/** Does a media query hold — now, and after every change of the screen? */
export function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const m = window.matchMedia?.(query); if (!m) return;
    const f = () => setOn(m.matches); f();
    m.addEventListener("change", f); return () => m.removeEventListener("change", f);
  }, [query]);
  return on;
}

/* ------------------------------------------------------------------ element size */
export function useSize<T extends HTMLElement = HTMLDivElement>() {
  const [el, setEl] = useState<T | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!el) return;
    const apply = (w: number, h: number) => setSize((s) => (Math.abs(s.w - w) < 0.5 && Math.abs(s.h - h) < 0.5 ? s : { w, h }));
    const r = el.getBoundingClientRect(); apply(r.width, r.height);
    const ro = new ResizeObserver((es) => { const b = es[0].contentRect; apply(b.width, b.height); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size, el] as const;
}

/* ------------------------------------------------------------------ WebGL */
/** Can this device give the 3D globe the drawing context its renderer asks for (WebGL 2, antialiased, transparent)?
    Asked before the heavy chunk is used, so that a "no" leads quietly to the flat map instead of an error thrown by the renderer. */
export function canRender3D(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" });
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();      // hand the probe's context back at once
    return true;
  } catch { return false; }
}

/* ------------------------------------------------------------------ world geometry (bundled, no CDN) */
export type World = FeatureCollection<Geometry, { name: string }>;
export function useWorld() {
  return useQuery({
    queryKey: ["world-atlas-110m"], staleTime: Infinity, gcTime: Infinity, retry: 1,
    queryFn: async (): Promise<World> => {
      const topo = (await import("world-atlas/countries-110m.json")).default as unknown as Topology;
      return feature(topo, topo.objects.countries) as unknown as World;
    },
  });
}

/* ------------------------------------------------------------------ virtualised list */
export function VirtualList<T>({ items, render, getKey, estimate = 72, height = 560, className, resetKey }: {
  items: T[]; render: (item: T, index: number) => ReactNode; getKey: (item: T, index: number) => string | number;
  estimate?: number; height?: number | string; className?: string; resetKey?: unknown;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: items.length, getScrollElement: () => parentRef.current, estimateSize: () => estimate, overscan: 8, getItemKey: (i) => getKey(items[i], i) });
  useEffect(() => { if (parentRef.current) parentRef.current.scrollTop = 0; }, [resetKey]);
  return (
    <div ref={parentRef} className={cn("scrollbar-thin overflow-auto overscroll-contain", className)} style={{ maxHeight: height }} tabIndex={0}>
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map((vi) => (
          <div key={vi.key} data-index={vi.index} ref={v.measureElement} style={{ position: "absolute", top: 0, left: 0, right: 0, transform: `translateY(${vi.start}px)` }}>
            {render(items[vi.index], vi.index)}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ list rows */
const rowCls = "group flex gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-colors hover:border-line hover:bg-raised/60 focus-visible:border-accent focus-visible:outline-none";
const DateBit = ({ l }: { l: Dated }) => { const note = partialNote(l); return <span className="tabular-nums">{recordDate(l)}{note && <span className="text-faint"> ({note})</span>}</span>; };
interface TalkRowProps { l: LectureStub; showDate?: boolean; showPlace?: boolean; also?: number }
/** `quiet`: the file holds no transcript; `unsure`: it is short enough to be such a file and has not been read yet — its kind is left out until then, never guessed. */
function TalkRowView({ l, showDate = true, showPlace = true, also, quiet, unsure }: TalkRowProps & { quiet?: boolean; unsure?: boolean }) {
  const lane = laneOfCat(l.cat);
  /* One row, two links (finding A3b-18): the title is the row's link, stretched over the whole row (as before, a click
     anywhere opens the talk); a talk whose questions are indexed (`qa`) adds "Questions", its own tab stop above the
     stretched link, opening /qa?talk=<id> — the exchanges of that talk. Every list of talks gets it at once (timeline,
     globe month panel, place pages, period and day lists). */
  return (
    <div className={cn(rowCls, "relative has-[a:focus-visible]:border-accent")}>
      {quiet
        ? <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-raised text-muted"><LaneIcon lane={5} className="size-3.5" /></span>
        : <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, var(${LANES[lane].cssVar}) 16%, transparent)`, color: `var(${LANES[lane].cssVar})` }}><LaneIcon lane={lane} className="size-3.5" /></span>}
      <span className="min-w-0 flex-1">
        <Link to={to.lecture(l.id)} className="block truncate font-medium text-ink outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] group-hover:text-accent">{l.t || l.id}</Link>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {quiet ? <span>Recording</span> : !unsure && <span style={{ color: `var(${LANES[lane].cssVar})` }}>{catLabel(l.cat || "talk")}</span>}
          {showDate && <DateBit l={l} />}
          {showPlace && l.loc && <span>{l.loc}</span>}
          {quiet ? <span className="text-faint">no transcript</span> : !unsure && l.wc > 0 && <span className="tabular-nums text-faint">{nf(l.wc)} words</span>}
          {l.qa && <Link to={`${to.qa()}?talk=${encodeURIComponent(l.id)}`} className="relative z-10 inline-flex items-center rounded text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 [@media(pointer:coarse)]:min-h-11">Questions<span className="sr-only"> asked in this talk</span></Link>}
          {!!also && <span className="text-faint">filed in {also + 1} files</span>}
        </span>
      </span>
    </div>
  );
}
/** A talk file short enough to hold only a note of the source is opened to see (see "recordings without a transcript"
    above): such a file is listed as a recording without a transcript, not as a class of nine words. */
function ShortTalkRow(p: TalkRowProps) {
  const { notes, pending } = useTranscriptNotes(useMemo(() => [p.l], [p.l]));
  return <TalkRowView {...p} quiet={notes.has(p.l.id)} unsure={pending} />;
}
export const TalkRow = memo(function TalkRow(p: TalkRowProps) {
  return p.l.wc <= NOTE_MAX_WORDS ? <ShortTalkRow {...p} /> : <TalkRowView {...p} />;
});
export const LetterRow = memo(function LetterRow({ l, showDate = true, showPlace = true }: { l: LetterStub; showDate?: boolean; showPlace?: boolean }) {
  return (
    <Link to={to.letter(l.id)} className={rowCls}>
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-letters/15 text-letters"><Mail className="size-3.5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink group-hover:text-accent">Letter to {l.to || "unknown recipient"}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          <span className="text-letters">Letter</span>
          {showDate && <DateBit l={l} />}
          {showPlace && l.loc && <span>{l.loc}</span>}
          {l.wc > 0 && <span className="tabular-nums text-faint">{nf(l.wc)} words</span>}
        </span>
        {l.sn && <span className="mt-1 line-clamp-1 block font-serif text-sm text-muted">{l.sn}</span>}
      </span>
    </Link>
  );
});

/** A calendar button that opens the browser's own date picker. There is no visible date field, so a date is never shown
    a second time in the browser's format ("03/12/1968") beside the page's own ("12 March 1968"). */
export function DateJump({ value, onPick, label = "Go to a date", min = "1947-01-01", max = "1977-12-31", className }: { value?: string | null; onPick: (iso: string) => void; label?: string; min?: string; max?: string; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const open = () => {
    const el = ref.current; if (!el) return;
    try { el.showPicker(); } catch { el.focus(); el.click(); }      // older browsers: fall back to the field itself
  };
  return (
    <span className={cn("relative inline-grid", className)}>
      <button type="button" className={iconBtn} aria-label={label} title={label} onClick={open}><CalendarDays className="size-4" aria-hidden /></button>
      <input ref={ref} type="date" tabIndex={-1} aria-hidden="true" value={value ?? ""} min={min} max={max}
        onChange={(e) => { if (isIso(e.target.value) && e.target.value >= min && e.target.value <= max) onPick(e.target.value); }}
        className="pointer-events-none absolute bottom-0 left-0 size-px opacity-0 [color-scheme:light] dark:[color-scheme:dark]" />
    </span>
  );
}

/* (The pill that showed or hid a kind of record is gone: the timeline uses the shared <LegendToggle>, A9d-18.) */
export const btn = "inline-flex items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted max-sm:min-h-11 max-sm:px-4 [@media(pointer:coarse)]:min-h-11 transition-colors hover:text-ink hover:border-accent/50 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-accent";
/** 36 px with a mouse; a full 44 px target on a phone and on every other touch screen (design rule R12) */
export const iconBtn = "grid size-9 max-sm:size-11 [@media(pointer:coarse)]:size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-ink hover:border-accent/50 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-accent";
