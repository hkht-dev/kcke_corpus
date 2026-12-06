/* Guided journeys — reading paths through the corpus.
   Every journey is a PURE FUNCTION of the loaded indexes (lectures, letters, places, stats, books, verse tocs),
   so the paths stay correct whenever the corpus is re-synced. Nothing here is written content: titles and
   blurbs are plain factual framings assembled from counts, names and dates found in the data. */
import type { LectureStub, LetterStub, Place, ProseBook, Stats, VerseChapter, VerseToc } from "@/lib/types";
import { fmtDate, fold, to, verseLabel } from "@/lib/refs";

export type StopKind = "talk" | "letter" | "verse" | "chapter" | "prose";
export interface Stop {
  kind: StopKind; id: string; title: string; date?: string; place?: string; words?: number; href: string;
  /** extras for the itinerary and the map */
  placeSlug?: string; snippet?: string; cat?: string;
  /** a talk or letter whose day is not recorded: the part of the date that is known, "1972-02" or "1966" (`date` is then unset) */
  datePart?: string;
  /** a talk that is the second file the archive keeps of one recording: the id of the first file */
  twinOf?: string;
}
/** A run of consecutive stops shown under one heading (a month, a visit, a chapter, a day…). */
export interface Section { key: string; label: string; sub?: string; start: number; count: number }
export type GroupKey = "time" | "places" | "books" | "plans" | "occasion";
export interface Journey {
  slug: string; group: GroupKey; family: string; title: string; blurb: string;
  /** how the path was assembled (shown on the journey page) */
  note?: string;
  /** what one section is: "month", "year", "visit", "chapter", "canto", "day", "sitting" */
  unit: string;
  /** stops are in date order */
  chrono: boolean;
  stops: Stop[]; sections: Section[];
  words: number; first?: string; last?: string;
  /** what the path is about, on the page of the site that shows it (the journey page links back to it) */
  subject?: { label: string; href: string };
}
export interface Corpus {
  lectures?: LectureStub[]; letters?: LetterStub[]; places?: Place[]; stats?: Stats; books?: ProseBook[];
  toc: Partial<Record<"BG" | "SB" | "CC" | "ISO" | "NOI", VerseToc>>;
  chapters: Partial<Record<"ISO" | "NOI", VerseChapter>>;
}

/* ------------------------------------------------------------------ small pure helpers */
export const WPM = 200;
export const nf = (n: number) => n.toLocaleString("en-US");
export const pl = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;
export const readMinutes = (words: number) => Math.max(1, Math.round(words / WPM));
/** Reading time at 200 words a minute: "12 min", "3 h 20 min", "1,240 h". */
export function fmtDuration(words: number): string {
  if (!words) return "—";
  const m = readMinutes(words);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  if (h >= 100) return `${nf(Math.round(m / 60))} h`;
  return r ? `${h} h ${r} min` : `${h} h`;
}
const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
const DAY_MONTH: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
const MON: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };
const MONTH: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" };
// fmtDate builds a formatter on every call; the same few hundred dates are labelled again and again, so keep the results.
const fmtMemo = new Map<string, string>();
function fmt(d: string, opts: Intl.DateTimeFormatOptions, tag: string): string {
  const k = tag + d; let v = fmtMemo.get(k);
  if (v === undefined) { v = fmtDate(d, opts); fmtMemo.set(k, v); }
  return v;
}
/** "8 Jan 1968" */
export const fmtDay = (d: string) => fmt(d, DAY, "d");
/** "Jan 1968" */
const fmtMon = (d: string) => fmt(`${d.slice(0, 7)}-01`, MON, "m");
/** "January 1968" */
const fmtMonth = (d: string) => fmt(`${d.slice(0, 7)}-01`, MONTH, "M");
export const dayNum = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return Math.round(Date.UTC(y, (m || 1) - 1, dd || 1) / 864e5); };
const isoOfDay = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
/** The known part of a date whose day is not recorded: "1972-02" (the month) or "1966" (the year). */
const partOf = (l: { d: string | null; dp?: string }) => (!l.d && l.dp && /^\d{4}(-\d{2})?$/.test(l.dp) ? l.dp : undefined);
/** First and last day of the month or year a partial date names. */
const partSpan = (p: string): [string, string] => (p.length === 4 ? [`${p}-01-01`, `${p}-12-31`]
  : [`${p}-01`, `${p}-${String(new Date(Date.UTC(+p.slice(0, 4), +p.slice(5, 7), 0)).getUTCDate()).padStart(2, "0")}`]);
/** "February 1972 (day not recorded)" · "1966 (year only)" — never a day or a month that the source does not give. */
export const fmtPart = (p: string) => (p.length > 4 ? `${fmtMonth(p)} (day not recorded)` : `${p} (year only)`);
/** "8 Jan – 12 Mar 1968", "28 Dec 1967 – 3 Jan 1968", "8 Jan 1968" */
export function fmtRange(a?: string, b?: string): string {
  if (!a || !b) return a ? fmtDay(a) : b ? fmtDay(b) : "";
  if (a === b) return fmtDay(a);
  return a.slice(0, 4) === b.slice(0, 4) ? `${fmt(a, DAY_MONTH, "x")} – ${fmtDay(b)}` : `${fmtDay(a)} – ${fmtDay(b)}`;
}
/** Month-precision span for cards: "Sep 1965 – Jan 1967", "1947 – 1965", "Mar 1966" */
export function fmtSpan(a?: string, b?: string): string {
  if (!a || !b) return "";
  if (a.slice(0, 7) === b.slice(0, 7)) return fmtMon(a);
  if (+b.slice(0, 4) - +a.slice(0, 4) >= 4) return `${a.slice(0, 4)} – ${b.slice(0, 4)}`;
  return `${fmtMon(a)} – ${fmtMon(b)}`;
}
/** Append the journey position to a stop link, keeping any existing query or hash. */
export function withJourney(href: string, slug: string, n: number): string {
  const at = href.indexOf("#"); const hash = at >= 0 ? href.slice(at) : ""; const base = at >= 0 ? href.slice(0, at) : href;
  return `${base}${base.includes("?") ? "&" : "?"}journey=${encodeURIComponent(slug)}&stop=${n}${hash}`;
}
export const pathOf = (href: string) => href.split(/[?#]/)[0];
const decoded = (p: string) => { try { return decodeURI(p); } catch { return p; } };
/** Is the browser on this stop? The router reports the pathname percent-encoded (ids such as …_MĀYĀPUR), hrefs are not. */
export const samePath = (href: string, pathname: string) => decoded(pathOf(href)).replace(/\/+$/, "") === decoded(pathname).replace(/\/+$/, "");

/* ------------------------------------------------------------------ stops */
const talkStop = (l: LectureStub): Stop => ({
  kind: "talk", id: l.id, title: l.t || "Untitled talk", date: l.d ?? undefined, datePart: partOf(l), place: l.loc ?? undefined, words: l.wc,
  href: to.lecture(l.id), placeSlug: l.place ?? undefined, cat: l.cat, twinOf: l.dupOf || undefined,
});
const letterStop = (l: LetterStub): Stop => ({
  kind: "letter", id: l.id, title: l.to ? `Letter to ${l.to}` : "Letter", date: l.d ?? undefined, datePart: partOf(l), place: l.loc ?? undefined, words: l.wc,
  href: to.letter(l.id), placeSlug: l.place ?? undefined, snippet: l.sn || undefined,
});
const KIND_ORDER: Record<StopKind, number> = { verse: 0, chapter: 1, prose: 2, talk: 3, letter: 4 };
const LATE = "9999";
/** Where a stop stands in time: its date. A stop known to its month or year only stands after the last day of that
    month or year ("1972-02-29~" sorts after 29 February and before 1 March); one with no date at all stands last. */
const when = (s: Stop) => s.date ?? (s.datePart ? `${partSpan(s.datePart)[1]}~` : LATE);
/** Date order; undated last; on the same day talks come before letters. */
const chrono = (a: Stop, b: Stop) => {
  const da = when(a), db = when(b);
  return da < db ? -1 : da > db ? 1 : KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
};
/** Does the stop lie inside the period a…b (ISO days)? A stop known to its month or year counts when that whole month or year does. */
const inside = (s: Stop, a: string, b: string) => {
  if (s.date) return s.date >= a && s.date <= b;
  if (!s.datePart) return false;
  const [p0, p1] = partSpan(s.datePart); return p0 >= a && p1 <= b;
};

/* ------------------------------------------------------------------ one recording, one stop
   The archive keeps 149 recordings in two transcript files (the same tape filed twice: LectureStub.dupOf, here
   Stop.twinOf, names the first file). On a path the second file is left out wherever the first file of the same
   recording is there too — the rule of the day page and the person page — so no recording is met twice and every count
   (stops, talks, words, reading time) counts recordings, as the place, year and talks pages do. A second file stays
   only where the first is not on the path: the two files are then filed under different kinds or series (an
   initiation also filed as a class, a Bhāgavatam class also filed under another series), and leaving it out would
   take the recording off the path altogether. */
export function oncePerRecording(stops: Stop[]): Stop[] {
  let ids: Set<string> | undefined; const kept = new Set<string>();
  const out = stops.filter((s) => {
    if (!s.twinOf) return true;
    ids ??= new Set(stops.map((x) => x.id));
    if (ids.has(s.twinOf) || kept.has(s.twinOf)) return false;
    kept.add(s.twinOf); return true;
  });
  return out.length === stops.length ? stops : out;
}
/** The sentence a path's note carries when second files were left out of it. */
const onceNote = (left: number) => (left > 0 ? `A recording that the archive keeps in two transcript files is one stop (${nf(left)} on this path).` : "");
const notes = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(" ") || undefined;
/** The last full date among stops that are in date order. */
const lastDated = (stops: Stop[]) => { for (let i = stops.length - 1; i >= 0; i--) if (stops[i].date) return stops[i].date; return undefined; };

/* ------------------------------------------------------------------ sections */
const UNDATED = "undated";
/** End of the month key of a stop whose year alone is known ("1966-??"). */
const NO_MONTH = "-??";
/** Headings that are not a unit of the journey: stops without a (full) date, classes naming no verse, the verse opening its own journey. */
const ASIDE = new Set([UNDATED, "none", "verse"]);
export const isUnitSection = (s: Section) => !ASIDE.has(s.key) && !s.key.endsWith(NO_MONTH);
function sectionsBy(stops: Stop[], keyOf: (s: Stop, i: number) => string, labelOf: (key: string) => { label: string; sub?: string }): Section[] {
  const out: Section[] = [];
  stops.forEach((s, i) => {
    const k = keyOf(s, i); const last = out[out.length - 1];
    if (last && last.key === k) last.count++; else out.push({ key: k, ...labelOf(k), start: i, count: 1 });
  });
  return out;
}
/** A stop known to its month joins that month (at its end, see `when`); one known to its year only gets a heading of its own. */
const monthKey = (s: Stop) => (s.date ? s.date.slice(0, 7) : s.datePart ? (s.datePart.length > 4 ? s.datePart : `${s.datePart}${NO_MONTH}`) : UNDATED);
const yearKey = (s: Stop) => (s.date ?? s.datePart)?.slice(0, 4) ?? UNDATED;
const byMonth = (stops: Stop[]) => sectionsBy(stops, monthKey, (k) => ({ label: k === UNDATED ? "Undated" : k.endsWith(NO_MONTH) ? `${k.slice(0, 4)}, month not recorded` : fmtMonth(k) }));
const byYear = (stops: Stop[]) => sectionsBy(stops, yearKey, (k) => ({ label: k === UNDATED ? "Undated" : k }));
/** Months when the path covers up to two years of months, otherwise years. Sections are built on first use. */
function byTime(stops: Stop[]): { sections: () => Section[]; unit: string } {
  const months = new Set<string>(); for (const s of stops) if (s.date) months.add(s.date.slice(0, 7));
  return months.size > 24 ? { sections: () => byYear(stops), unit: "year" } : { sections: () => byMonth(stops), unit: "month" };
}

type Base = Pick<Journey, "slug" | "group" | "family" | "title" | "blurb" | "unit" | "chrono" | "subject"> & { note?: string };
/** `sections` may be a function: headings (and their date labels) are then built only when a page first reads them,
    which keeps building all the journeys for the gallery and the bar cheap. */
function journey(base: Base, stops: Stop[], sections: Section[] | (() => Section[]), wordsOverride?: number): Journey {
  let words = 0; let first: string | undefined; let last: string | undefined;
  for (const s of stops) {
    words += s.words ?? 0;
    if (s.date) { if (!first || s.date < first) first = s.date; if (!last || s.date > last) last = s.date; }
  }
  const j: Journey = { ...base, stops, sections: [], words: wordsOverride ?? words, first, last };
  if (typeof sections === "function") {
    let memo: Section[] | undefined;
    Object.defineProperty(j, "sections", { enumerable: true, configurable: true, get: () => (memo ??= sections()) });
  } else j.sections = sections;
  return j;
}
const countKind = (stops: Stop[], kind: StopKind) => stops.reduce((n, s) => n + (s.kind === kind ? 1 : 0), 0);
function talksAndLetters(stops: Stop[]): string {
  const t = countKind(stops, "talk"), l = countKind(stops, "letter");
  return [t ? pl(t, "talk") : "", l ? pl(l, "letter") : ""].filter(Boolean).join(" and ");
}

/* ------------------------------------------------------------------ the verse a class discusses
   LectureStub.refs is sorted in canonical order and mixes the verse under discussion with verses cited in
   passing, so refs[0] alone is not the class's verse (it is for only about a third of the SB classes).
   The recording id names it (660311_BG_2_13_NEW_YORK → Bg. 2.13), so that is used first; refs[0] of the
   lecture's own book is the fallback when an id carries no verse and is not marked UNKNOWN. */
const LILA_N: Record<string, number> = { ADI: 1, MADHYA: 2, ANTYA: 3 };
const LILA_LABEL: Record<string, string> = { ADI: "Ādi-līlā", MADHYA: "Madhya-līlā", ANTYA: "Antya-līlā" };
type ClassCol = "BG" | "SB" | "CC";
interface ClassVerse { order: number[]; group: string }
const fromRef = (ref: string): ClassVerse | null => {
  const p = ref.split("_");
  if (p[0] === "CC") return p.length >= 4 ? { order: [LILA_N[p[1]] ?? 9, +p[2], +p[3]], group: `CC_${p[1]}` } : null;
  if (p[0] === "SB") return p.length >= 4 ? { order: [+p[1], +p[2], +p[3]], group: `SB_${+p[1]}` } : null;
  if (p[0] === "BG") return p.length >= 3 ? { order: [+p[1], +p[2]], group: `BG_${+p[1]}` } : null;
  return null;
};
const NAMED: Record<ClassCol, RegExp> = {
  BG: /^\d{6}_BG_(\d+)_(\d+)(?:_|$)/, SB: /^\d{6}_SB_(\d+)_(\d+)_(\d+)(?:_|$)/, CC: /^\d{6}_CC_(ADI|MADHYA|ANTYA)_(\d+)_(\d+)(?:_|$)/,
};
export function classVerse(l: LectureStub): ClassVerse | null {
  const col = l.col as ClassCol; const m = NAMED[col]?.exec(l.id);
  if (m) return fromRef(`${col}_${m.slice(1).join("_")}`);
  if (/_UNKNOWN(_|$)/.test(l.id)) return null;
  const own = l.refs.find((r) => r.startsWith(`${col}_`));
  return own ? fromRef(own) : null;
}
const cmpOrder = (a: number[], b: number[]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); if (d) return d; } return 0; };

/* ------------------------------------------------------------------ occasions (LectureStub.cat) */
export const OCCASIONS: { slug: string; title: string; cats: string[]; one: string; many: string }[] = [
  { slug: "morning-walks", title: "Morning walks", cats: ["morning_walk"], one: "morning walk", many: "morning walks" },
  { slug: "room-conversations", title: "Room conversations", cats: ["room_conversation"], one: "room conversation", many: "room conversations" },
  { slug: "initiations", title: "Initiations", cats: ["initiation"], one: "initiation talk", many: "initiation talks" },
  { slug: "press-interviews", title: "Interviews with the press", cats: ["interview", "press_conference"], one: "interview or press conference", many: "interviews and press conferences" },
  { slug: "arrival-addresses", title: "Arrival addresses", cats: ["arrival_address"], one: "arrival address", many: "arrival addresses" },
  { slug: "university-talks", title: "University talks", cats: ["university_talk"], one: "university talk", many: "university talks" },
  { slug: "festival-lectures", title: "Festival lectures", cats: ["festival"], one: "festival lecture", many: "festival lectures" },
];
/** An occasion with more stops than this is split into parts made of whole years. */
export const PART_CAP = 250;
/** Days without a talk or letter from a place after which the next one starts a new visit. */
export const VISIT_GAP_DAYS = 30;
export const TOP_PLACES = 12;
export const TOP_VERSES = 8;
/** Prose "chapters" shorter than this are title pages or empty stubs and are left off reading plans. */
const MIN_CHAPTER_WORDS = 20;
/** A book becomes a reading plan from this many chapters on. */
export const MIN_PLAN_STOPS = 3;

/* ------------------------------------------------------------------ which places have a path
   One rule for the "Place by place" paths below and for the pages outside the journeys that offer them (the place
   page): the TOP_PLACES places with the most talks and letters, each recording counted once. */
const placeJourneySlug = (placeSlug: string) => `in-${placeSlug}`;
function topPlaces(places: Place[], stops: Stop[]) {
  const byPlace = new Map<string, Stop[]>();
  for (const s of stops) if (s.placeSlug) { const a = byPlace.get(s.placeSlug); if (a) a.push(s); else byPlace.set(s.placeSlug, [s]); }
  return places.flatMap((p) => { const sel = byPlace.get(p.slug); if (!sel) return []; const kept = oncePerRecording(sel); return [{ p, stops: kept, left: sel.length - kept.length }]; })
    .sort((a, b) => b.stops.length - a.stops.length || (a.p.name < b.p.name ? -1 : a.p.name > b.p.name ? 1 : 0)).slice(0, TOP_PLACES);
}
/** Place slug → slug of its path, for every place that has one. Needs the talks, letters and places indexes only. */
export function placeJourneys(c: Pick<Corpus, "lectures" | "letters" | "places">): Map<string, string> {
  return new Map(topPlaces(c.places ?? [], [...(c.lectures ?? []).map(talkStop), ...(c.letters ?? []).map(letterStop)]).map(({ p }) => [p.slug, placeJourneySlug(p.slug)]));
}

/* ------------------------------------------------------------------ which books have a reading plan
   The same rule for the plans built below and for the pages that offer them (a book's contents): no index to load. */
/** A prose book is read chapter by chapter when it has MIN_PLAN_STOPS chapters of MIN_CHAPTER_WORDS words or more. */
export function bookJourneySlug(book: Pick<ProseBook, "code" | "chapters">): string | null {
  return book.chapters.filter((ch) => ch.wc >= MIN_CHAPTER_WORDS).length >= MIN_PLAN_STOPS ? `book-${book.code}` : null;
}
/** The reading plans of the scriptures: Bhagavad-gītā a chapter a day (`count`: the chapters of its contents), Śrī
 *  Īśopaniṣad in at most seven days and Nectar of Instruction a text a sitting (`count`: their texts). */
export function scripturePlanSlug(book: "BG" | "ISO" | "NOI", count: number): string | null {
  if (count <= 0) return null;
  if (book === "BG") return `bhagavad-gita-in-${count}-days`;
  if (book === "ISO") { const n = Math.min(7, count); return n === 7 ? "isopanisad-in-a-week" : `isopanisad-in-${n}-days`; }
  return `nectar-of-instruction-in-${count}-sittings`;
}
/** The year paths start with the first year that has a dated talk (1966 when none is dated). */
const firstTalkYearOf = (lectures: Pick<LectureStub, "d">[]) => {
  const y = lectures.reduce<string>((m, l) => (l.d && l.d.slice(0, 4) < m ? l.d.slice(0, 4) : m), LATE);
  return y === LATE ? "1966" : y;
};
/** "The year <y>": a path for each year from the first year with a dated talk on that holds a dated talk or letter (as
 *  every year the timeline shows does). Needs the talks index only. */
export function yearJourneySlug(year: number, lectures: Pick<LectureStub, "d">[] | undefined): string | null {
  return lectures?.length && String(year) >= firstTalkYearOf(lectures) ? `year-${year}` : null;
}
/** "<verse> through the years": a path for each of the TOP_VERSES most-cited verses (stats.json → topCited). */
const topVerses = (stats: Pick<Stats, "topCited"> | undefined) => (stats?.topCited ?? []).slice(0, TOP_VERSES);
export function verseJourneySlug(verseId: string, stats: Pick<Stats, "topCited"> | undefined): string | null {
  return topVerses(stats).some(([vid]) => vid === verseId) ? `verse-${verseId}` : null;
}

/* ================================================================== all journeys */
export function buildJourneys(c: Corpus): Journey[] {
  const out: Journey[] = [];
  const lectures = c.lectures ?? [];
  const talks = lectures.map(talkStop);                         // talks[i] ↔ lectures[i]
  const letters = (c.letters ?? []).map(letterStop);
  const all = [...talks, ...letters].sort(chrono);              // one chronological spine shared by the time and place journeys
  const timed = all.filter((s) => s.date || s.datePart);        // the stops that stand somewhere in time (a day, a month or a year)
  /** A selection as a path: each recording once. `left` = how many second files were left out. */
  const path = (sel: Stop[]) => { const stops = oncePerRecording(sel); return { stops, left: sel.length - stops.length }; };

  /* ---------- 1–3. Through time: periods ---------- */
  const ny = c.places?.find((p) => fold(p.name) === "new york")?.slug ?? "new-york";
  const { stops: firstNy, left: firstNyLeft } = path(timed.filter((s) => s.placeSlug === ny && inside(s, "1965-09-01", "1967-01-31")));
  if (firstNy.length) {
    const a = firstNy.find((s) => s.date)?.date, b = lastDated(firstNy);
    out.push(journey({
      // the slug keeps its first name ("first year"): the path runs over fifteen months, and addresses and progress hold on to the slug
      slug: "first-year-in-new-york", group: "time", family: "Periods", unit: "month", chrono: true,
      title: a && b && a.slice(0, 4) !== b.slice(0, 4) ? `The first New York period, ${a.slice(0, 4)}–${b.slice(0, 4)}` : "The first New York period",
      blurb: `${talksAndLetters(firstNy)} from New York, ${fmtRange(a, b)}, in date order.`, subject: { label: "New York, the place", href: to.place(ny) },
      note: notes("Every talk and letter whose place is New York and whose date falls between 1 September 1965 and 31 January 1967.", onceNote(firstNyLeft)),
    }, firstNy, () => byMonth(firstNy)));
  }

  const early = letters.filter((s) => (s.date || s.datePart) && when(s) < "1965-09-01").sort(chrono);
  if (early.length) {
    const t = byTime(early);
    out.push(journey({
      slug: "before-america", group: "time", family: "Periods", title: "Before America: the early letters", unit: t.unit, chrono: true,
      blurb: `${pl(early.length, "letter")} dated before September 1965 (${when(early[0]).slice(0, 4)}–${when(early[early.length - 1]).slice(0, 4)}), in date order.`,
      note: "Every letter dated earlier than 1 September 1965.",
    }, early, t.sections));
  }

  // The last twelve months of the record — not the calendar year 1977, which is its own path below.
  const lastDay = lastDated(timed);
  if (lastDay) {
    const from = isoOfDay(dayNum(`${+lastDay.slice(0, 4) - 1}${lastDay.slice(4)}`) + 1);
    const { stops: last12, left } = path(timed.filter((s) => inside(s, from, lastDay)));
    const headings = new Set(last12.map(monthKey)).size;
    if (last12.length) out.push(journey({
      slug: "final-year", group: "time", family: "Periods", title: "The final year", unit: "month", chrono: true,
      subject: { label: "These months on the timeline", href: `${to.timeline()}?from=${from}&to=${lastDay}` },
      blurb: `${talksAndLetters(last12)} from the last twelve months of the record, ${fmtRange(from, lastDay)}, in date order.`,
      note: notes(`Every talk and letter dated within the twelve months that end with the last dated record (${fmtDay(lastDay)}).`,
        headings > 12 && `The twelve months begin and end inside a calendar month, so they stand under ${nf(headings)} month headings.`, onceNote(left)),
    }, last12, () => byMonth(last12)));
  }

  /* ---------- 5. Through time: year by year (from the first year with a recorded talk) ----------
     A talk or letter dated to a month or a year only belongs to its year, as in the lists and the time lens. */
  const byYearMap = new Map<string, Stop[]>();
  for (const s of timed) { const y = yearKey(s); const a = byYearMap.get(y); if (a) a.push(s); else byYearMap.set(y, [s]); }
  const firstTalkYear = firstTalkYearOf(lectures);
  for (const [y, sel] of [...byYearMap].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (y < firstTalkYear) continue;
    const { stops, left } = path(sel);
    out.push(journey({
      slug: `year-${y}`, group: "time", family: "Year by year", title: `The year ${y}`, unit: "month", chrono: true,
      subject: { label: `${y} on the timeline`, href: `${to.timeline()}?year=${y}` },
      blurb: `${talksAndLetters(stops)} dated ${y}, month by month.`,
      note: notes(stops.some((s) => !s.date) && "A talk or letter whose day is not recorded stands at the end of its month, or of the year when the month is not known either.", onceNote(left)),
    }, stops, () => byMonth(stops)));
  }

  /* ---------- 4. Through places: the most active places, visit by visit ----------
     The twelve places are chosen by what the paths themselves hold (recordings and letters), so the choice and the
     counts agree with the place pages. */
  for (const { p, stops, left } of topPlaces(c.places ?? [], all)) {
    // visits are told apart by full dates; whatever has none (a month, a year, nothing) follows under one last heading
    const loose = stops.filter((s) => !s.date);
    const here = loose.length ? [...stops.filter((s) => s.date), ...loose] : stops;
    let visit = 0; let prev: number | null = null; const keys: string[] = [];
    for (const s of here) {
      if (!s.date) { keys.push(UNDATED); continue; }
      const d = dayNum(s.date);
      if (prev === null || d - prev > VISIT_GAP_DAYS) visit++;
      prev = d; keys.push(`v${visit}`);
    }
    const looseLabel = loose.some((s) => s.datePart) ? "Without a full date" : "Undated";
    const sections = () => {
      const secs = sectionsBy(here, (_, i) => keys[i], (k) => ({ label: k === UNDATED ? looseLabel : `Visit ${k.slice(1)}` }));
      for (const sec of secs) if (sec.key !== UNDATED) sec.sub = fmtRange(here[sec.start].date, here[sec.start + sec.count - 1].date);
      return secs;
    };
    out.push(journey({
      slug: placeJourneySlug(p.slug), group: "places", family: "Place by place", title: `Śrīla Prabhupāda in ${p.name}`, unit: "visit", chrono: true,
      subject: { label: `${p.name}, the place`, href: to.place(p.slug) },
      blurb: `${talksAndLetters(here)} from ${p.name}${p.country ? `, ${p.country}` : ""}, in date order across ${pl(visit, "visit")}.`,
      note: notes(`Every talk and letter whose place is ${p.name}. A gap of more than ${VISIT_GAP_DAYS} days without one starts a new visit — the place page counts stays instead, and a stay ends as soon as the records move to another place.`, onceNote(left)),
    }, here, sections));
  }

  /* ---------- 6. Through the books: classes in verse order ----------
     A recording that the archive files under two series belongs to the series whose file names its verse: six
     Śrīmad-Bhāgavatam classes (Glasgow 1972, Geneva 1974) also stand in the Bhagavad-gītā series, with no verse
     named there, and would otherwise close the Bhagavad-gītā path under "No verse named". */
  const divisions = (book: "BG" | "SB" | "CC") => c.toc[book]?.groups.flatMap((g) => g.divisions) ?? [];
  const fileOf = new Map(lectures.map((l) => [l.id, l]));
  const otherFile = new Map<string, LectureStub>();                  // the two files of one recording, each way
  for (const l of lectures) { const first = l.dupOf ? fileOf.get(l.dupOf) : undefined; if (first) { otherFile.set(l.id, first); otherFile.set(first.id, l); } }
  const classJourney = (col: ClassCol, slug: string, title: string, series: string, unit: string, labelOf: (group: string) => { label: string; sub?: string }) => {
    const inSeries = lectures.flatMap((l, i) => (l.col === col ? [{ l, stop: talks[i], v: classVerse(l) }] : []));
    const filed = inSeries.filter((r) => { if (r.v) return true; const o = otherFile.get(r.l.id); return !(o && o.col !== col && classVerse(o)); });
    const elsewhere = inSeries.length - filed.length;
    const once = new Set(oncePerRecording(filed.map((r) => r.stop)));
    const rows = filed.filter((r) => once.has(r.stop));
    if (!rows.length) return;
    rows.sort((a, b) => (a.v && b.v ? cmpOrder(a.v.order, b.v.order) : a.v ? -1 : b.v ? 1 : 0) || chrono(a.stop, b.stop));
    const stops = rows.map((r) => r.stop);
    const sections = sectionsBy(stops, (_, i) => rows[i].v?.group ?? "none", (k) => (k === "none" ? { label: "No verse named", sub: "The recording does not name a single verse" } : labelOf(k)));
    out.push(journey({
      slug, group: "books", family: "In class", title, unit, chrono: false, subject: { label: "These classes in the talks list", href: `${to.lectures()}?col=${col}` },
      blurb: `${pl(stops.length, "class", "classes")} from the ${series} series, in the order of the verses discussed, ${unit} by ${unit}.`,
      note: notes("Order follows the verse named in each recording; several classes on one verse follow in date order. Classes that name no verse come last.",
        elsewhere > 0 && `${pl(elsewhere, "recording")} that the archive also files under another series, with the verse named there, ${elsewhere === 1 ? "is" : "are"} left to that series.`,
        onceNote(filed.length - rows.length)),
    }, stops, sections));
  };
  const bgDiv = new Map(divisions("BG").map((d) => [`BG_${d.chapter}`, d]));
  classJourney("BG", "bhagavad-gita-in-class", "Bhagavad-gītā in class", "Bhagavad-gītā", "chapter",
    (k) => ({ label: `Chapter ${k.split("_")[1]}`, sub: bgDiv.get(k)?.title || undefined }));
  const sbGroup = new Map((c.toc.SB?.groups ?? []).map((g) => [g.key.replace(/^SB_0*/, "SB_"), g.label]));
  classJourney("SB", "srimad-bhagavatam-in-class", "Śrīmad-Bhāgavatam in class", "Śrīmad-Bhāgavatam", "canto",
    (k) => ({ label: sbGroup.get(k) ?? `Canto ${k.split("_")[1]}` }));
  const ccGroup = new Map((c.toc.CC?.groups ?? []).map((g) => [g.key, g.label]));
  classJourney("CC", "caitanya-caritamrta-in-class", "Śrī Caitanya-caritāmṛta in class", "Caitanya-caritāmṛta", "līlā",
    (k) => ({ label: ccGroup.get(k) ?? LILA_LABEL[k.split("_")[1]] ?? k }));

  /* ---------- 7. Through the books: the most-cited verses, talk by talk ---------- */
  for (const [vid, cites] of topVerses(c.stats)) {
    const { stops: cited, left } = path(lectures.flatMap((l, i) => (l.refs.includes(vid) ? [talks[i]] : [])));
    const its = [...cited].sort(chrono);
    if (!its.length) continue;
    const label = verseLabel(vid);
    const verse: Stop = { kind: "verse", id: vid, title: `${label}: the verse and its purport`, href: to.verse(vid) };
    const stops = [verse, ...its];
    const sections = sectionsBy(stops, (s) => (s.kind === "verse" ? "verse" : yearKey(s)), (k) => ({ label: k === "verse" ? "The verse" : k === UNDATED ? "Undated" : k }));
    out.push(journey({
      slug: `verse-${vid}`, group: "books", family: "A verse through the years", title: `${label} through the years`, unit: "year", chrono: true,
      subject: { label: `${label}, the verse`, href: to.verse(vid) },
      blurb: `The verse itself, then the ${pl(its.length, "talk")} that refer to it, in date order.`,
      note: notes(`${label} is cited ${nf(cites)} times across the corpus, which places it among the ${TOP_VERSES} most-cited verses.`, onceNote(left)),
    }, stops, sections));
  }

  /* ---------- 9. Reading plans ---------- */
  const bg = divisions("BG");
  if (bg.length) {
    const stops: Stop[] = bg.map((d) => ({ kind: "chapter", id: d.key, title: d.title ? `Chapter ${d.chapter}: ${d.title}` : `Chapter ${d.chapter}`, words: d.words, href: to.chapter(d.key) }));
    out.push(journey({
      slug: scripturePlanSlug("BG", bg.length)!, group: "plans", family: "Scripture", title: `Bhagavad-gītā in ${bg.length} days`, unit: "day", chrono: false,
      subject: { label: "The book’s contents", href: to.book("BG") },
      blurb: `One chapter of ${c.toc.BG?.title ?? "Bhagavad-gītā As It Is"} a day: ${pl(bg.length, "chapter")}, verses and purports, in order.`,
    }, stops, stops.map((s, i) => ({ key: `d${i + 1}`, label: `Day ${i + 1}`, start: i, count: 1 }))));
  }
  const versePlan = (book: "ISO" | "NOI", parts: number, unit: "day" | "sitting", slugOf: (n: number) => string, titleOf: (n: number) => string, stopTitle: (label: string) => string) => {
    const verses = c.chapters[book]?.verses ?? [];
    if (!verses.length) return;
    const n = Math.min(parts, verses.length); const size = Math.floor(verses.length / n); const extra = verses.length % n;
    const stops: Stop[] = verses.map((v) => ({ kind: "verse", id: v.id, title: stopTitle(v.label), snippet: v.tr || undefined, href: to.verse(v.id) }));
    const sections: Section[] = []; let start = 0;
    for (let i = 0; i < n; i++) { const count = size + (i < extra ? 1 : 0); sections.push({ key: `${unit}${i + 1}`, label: `${unit === "day" ? "Day" : "Sitting"} ${i + 1}`, start, count }); start += count; }
    const div = c.toc[book]?.groups.flatMap((g) => g.divisions) ?? [];
    const bookTitle = c.toc[book]?.title ?? c.chapters[book]?.title ?? book;
    out.push(journey({
      slug: slugOf(n), group: "plans", family: "Scripture", title: titleOf(n), unit, chrono: false, subject: { label: "The book’s contents", href: to.book(book) },
      blurb: n === verses.length
        ? `${pl(verses.length, "text")} of ${bookTitle} with their purports, one per ${unit}.`
        : `${pl(verses.length, "text")} of ${bookTitle} with their purports, spread evenly over ${pl(n, unit)}.`,
    }, stops, sections, div.reduce((w, d) => w + d.words, 0) || undefined));
  };
  versePlan("ISO", 7, "day", (n) => scripturePlanSlug("ISO", n)!, (n) => (n === 7 ? "Śrī Īśopaniṣad in a week" : `Śrī Īśopaniṣad in ${n} days`),
    (label) => (/^\d/.test(label) ? `Mantra ${label}` : label));
  versePlan("NOI", Number.MAX_SAFE_INTEGER, "sitting", (n) => scripturePlanSlug("NOI", n)!, (n) => `Nectar of Instruction in ${n} sittings`, (label) => (/^\d/.test(label) ? `Text ${label}` : label));

  for (const b of c.books ?? []) {
    const chapters = b.chapters.filter((ch) => ch.wc >= MIN_CHAPTER_WORDS);
    const slug = bookJourneySlug(b);
    if (!slug) continue;                                          // a book of one or two chapters is a link, not a path
    const stops: Stop[] = chapters.map((ch) => ({ kind: "prose", id: ch.id, title: ch.title || ch.id, words: ch.wc, href: to.proseChapter(b.code, ch.id) }));
    out.push(journey({
      slug, group: "plans", family: "Books, chapter by chapter", title: b.title, unit: "sitting", chrono: false, subject: { label: "The book’s contents", href: to.proseBook(b.code) },
      blurb: `${pl(stops.length, "chapter")} in the order of the book, one per sitting.`,
      note: chapters.length < b.chapters.length ? `Title pages and entries under ${MIN_CHAPTER_WORDS} words are left out (${b.chapters.length - chapters.length} here).` : undefined,
    }, stops, []));
  }

  /* ---------- 8. By occasion ---------- */
  // the talks list filters by one kind: an occasion made of two kinds (interviews and press conferences) has no such list
  const kindIn = (o: (typeof OCCASIONS)[number]) => (o.cats.length === 1 ? { label: `${o.title} in the talks list`, href: `${to.lectures()}?cat=${o.cats[0]}` } : undefined);
  for (const o of OCCASIONS) {
    const sel = lectures.flatMap((l, i) => (o.cats.includes(l.cat) ? [talks[i]] : []));
    const { stops: filed, left } = path(sel);
    const stops = [...filed].sort(chrono);
    if (!stops.length) continue;
    if (stops.length <= PART_CAP) {
      const t = byTime(stops);
      out.push(journey({ slug: o.slug, group: "occasion", family: "Occasions", title: o.title, unit: t.unit, chrono: true, blurb: `${pl(stops.length, o.one, o.many)} in date order.`, note: notes(onceNote(left)), subject: kindIn(o) }, stops, t.sections));
      continue;
    }
    // Pack whole years, in order, into parts of at most PART_CAP stops (a single larger year stays whole).
    const parts: { years: string[]; stops: Stop[] }[] = [];
    for (const sec of byYear(stops)) {
      const chunk = stops.slice(sec.start, sec.start + sec.count); const lastPart = parts[parts.length - 1];
      if (sec.key === UNDATED) { if (lastPart) lastPart.stops.push(...chunk); else parts.push({ years: [], stops: chunk }); continue; }
      if (lastPart && lastPart.stops.length + chunk.length <= PART_CAP) { lastPart.years.push(sec.key); lastPart.stops.push(...chunk); }
      else parts.push({ years: [sec.key], stops: chunk });
    }
    const keptHere = new Set(filed); const leftOut = left ? sel.filter((s) => !keptHere.has(s)) : [];
    parts.forEach((part, i) => {
      const y1 = part.years[0], y2 = part.years[part.years.length - 1];
      const span = !y1 ? "undated" : y1 === y2 ? y1 : `${y1}–${y2}`;
      const t = byTime(part.stops);
      out.push(journey({
        slug: `${o.slug}-${!y1 ? "undated" : y1 === y2 ? y1 : `${y1}-${y2}`}`, group: "occasion", family: "Occasions", title: `${o.title}, ${span}`, unit: t.unit, chrono: true, subject: kindIn(o),
        blurb: `Part ${i + 1} of ${parts.length}: ${pl(part.stops.length, o.one, o.many)} dated ${span}, in date order.`,
        note: notes(`The ${nf(stops.length)} ${o.many} are divided into parts of whole years with at most ${PART_CAP} stops each.`, onceNote(leftOut.filter((s) => part.years.includes(yearKey(s))).length)),
      }, part.stops, t.sections));
    });
  }
  return out;
}

/* ------------------------------------------------------------------ "stops over time" buckets for the sparklines */
export interface Bucket { label: string; total: number; parts: [StopKind, number][]; first: number }
export interface SparkData {
  /** time: stops per day/month/quarter/year · words: words per sitting · count: stops per section */
  mode: "time" | "words" | "count";
  unit: string; buckets: Bucket[]; max: number;
}
const sparkCache = new WeakMap<Journey, SparkData | null>();
const KINDS: StopKind[] = ["talk", "letter", "verse", "chapter", "prose"];
function tally(n: number): { add: (i: number, kind: StopKind, v: number, stop: number) => void; done: (labelOf: (i: number) => string) => Bucket[] } {
  const totals = new Array<number>(n).fill(0); const first = new Array<number>(n).fill(-1);
  const per = new Map<StopKind, number[]>();
  return {
    add(i, kind, v, stop) {
      if (i < 0 || i >= n) return;
      totals[i] += v; if (first[i] < 0) first[i] = stop;
      let a = per.get(kind); if (!a) { a = new Array<number>(n).fill(0); per.set(kind, a); }
      a[i] += v;
    },
    done: (labelOf) => totals.map((total, i) => ({ label: labelOf(i), total, first: first[i], parts: KINDS.flatMap((k) => { const v = per.get(k)?.[i] ?? 0; return v ? [[k, v] as [StopKind, number]] : []; }) })),
  };
}
export function sparkOf(j: Journey): SparkData | null {
  if (sparkCache.has(j)) return sparkCache.get(j)!;
  let data: SparkData | null = null;
  if (j.first && j.last) {
    const a = j.first, b = j.last; const d0 = dayNum(a); const days = dayNum(b) - d0 + 1;
    const mi = (d: string) => +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1);
    let n: number; let unit: string; let idxOf: (d: string) => number; let labelOf: (i: number) => string;
    if (days <= 45) { n = days; unit = "day"; idxOf = (d) => dayNum(d) - d0; labelOf = (i) => fmtDay(isoOfDay(d0 + i)); }
    else {
      const months = mi(b) - mi(a) + 1; const size = months <= 40 ? 1 : months <= 120 ? 3 : 12;
      const start = Math.floor(mi(a) / size) * size;
      n = Math.floor((mi(b) - start) / size) + 1; unit = size === 1 ? "month" : size === 3 ? "quarter" : "year";
      idxOf = (d) => Math.floor((mi(d) - start) / size);
      labelOf = (i) => {
        const m0 = start + i * size; const y = Math.floor(m0 / 12), m = m0 % 12;
        return size === 12 ? String(y) : size === 3 ? `Q${m / 3 + 1} ${y}` : fmtMon(`${y}-${String(m + 1).padStart(2, "0")}`);
      };
    }
    const t = tally(n);
    // a stop known to its month only stands in the bar of that month (or of its quarter or year); one known to its year only, in a bar of years
    const barDate = (s: Stop) => s.date ?? (s.datePart && unit !== "day" && (s.datePart.length > 4 || unit === "year") ? partSpan(s.datePart)[0] : undefined);
    j.stops.forEach((s, i) => { const d = barDate(s); if (d) t.add(idxOf(d), s.kind, 1, i); });
    data = { mode: "time", unit, buckets: t.done(labelOf), max: 0 };
  } else if (j.stops.some((s) => s.words)) {
    const size = Math.ceil(j.stops.length / 48); const n = Math.ceil(j.stops.length / size);
    const t = tally(n);
    j.stops.forEach((s, i) => t.add(Math.floor(i / size), s.kind, s.words ?? 0, i));
    data = { mode: "words", unit: size === 1 ? j.unit : `${size} ${j.unit}s`, max: 0,
      buckets: t.done((i) => (size === 1 ? j.stops[i].title : `Stops ${i * size + 1}–${Math.min(j.stops.length, (i + 1) * size)}`)) };
  } else if (j.sections.length > 1) {
    const t = tally(j.sections.length);
    j.sections.forEach((sec, si) => { for (let i = sec.start; i < sec.start + sec.count; i++) t.add(si, j.stops[i].kind, 1, i); });
    data = { mode: "count", unit: j.unit, buckets: t.done((i) => j.sections[i].label), max: 0 };
  }
  // R11: at least five buckets with a value, and bars that differ (eleven equal bars say nothing): otherwise no strip
  if (data) {
    data.max = data.buckets.reduce((m, b) => Math.max(m, b.total), 0);
    const filled = data.buckets.filter((b) => b.total > 0);
    if (filled.length < 5 || new Set(filled.map((b) => b.total)).size < 2) data = null;
  }
  sparkCache.set(j, data);
  return data;
}
export const bucketValue = (b: Bucket, mode: SparkData["mode"]) => (mode === "words" ? `${nf(b.total)} words` : pl(b.total, "stop"));
