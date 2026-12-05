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
  kind: "talk", id: l.id, title: l.t || "Untitled talk", date: l.d ?? undefined, place: l.loc ?? undefined, words: l.wc,
  href: to.lecture(l.id), placeSlug: l.place ?? undefined, cat: l.cat,
});
const letterStop = (l: LetterStub): Stop => ({
  kind: "letter", id: l.id, title: l.to ? `Letter to ${l.to}` : "Letter", date: l.d ?? undefined, place: l.loc ?? undefined, words: l.wc,
  href: to.letter(l.id), placeSlug: l.place ?? undefined, snippet: l.sn || undefined,
});
const KIND_ORDER: Record<StopKind, number> = { verse: 0, chapter: 1, prose: 2, talk: 3, letter: 4 };
const LATE = "9999";
/** Date order; undated last; on the same day talks come before letters. */
const chrono = (a: Stop, b: Stop) => {
  const da = a.date ?? LATE, db = b.date ?? LATE;
  return da < db ? -1 : da > db ? 1 : KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
};

/* ------------------------------------------------------------------ sections */
const UNDATED = "undated";
/** Headings that are not a unit of the journey: undated stops, classes naming no verse, the verse opening its own journey. */
const ASIDE = new Set([UNDATED, "none", "verse"]);
export const isUnitSection = (s: Section) => !ASIDE.has(s.key);
function sectionsBy(stops: Stop[], keyOf: (s: Stop, i: number) => string, labelOf: (key: string) => { label: string; sub?: string }): Section[] {
  const out: Section[] = [];
  stops.forEach((s, i) => {
    const k = keyOf(s, i); const last = out[out.length - 1];
    if (last && last.key === k) last.count++; else out.push({ key: k, ...labelOf(k), start: i, count: 1 });
  });
  return out;
}
const byMonth = (stops: Stop[]) => sectionsBy(stops, (s) => (s.date ? s.date.slice(0, 7) : UNDATED), (k) => ({ label: k === UNDATED ? "Undated" : fmtMonth(k) }));
const byYear = (stops: Stop[]) => sectionsBy(stops, (s) => (s.date ? s.date.slice(0, 4) : UNDATED), (k) => ({ label: k === UNDATED ? "Undated" : k }));
/** Months when the path covers up to two years of months, otherwise years. Sections are built on first use. */
function byTime(stops: Stop[]): { sections: () => Section[]; unit: string } {
  const months = new Set<string>(); for (const s of stops) if (s.date) months.add(s.date.slice(0, 7));
  return months.size > 24 ? { sections: () => byYear(stops), unit: "year" } : { sections: () => byMonth(stops), unit: "month" };
}

type Base = Pick<Journey, "slug" | "group" | "family" | "title" | "blurb" | "unit" | "chrono"> & { note?: string };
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
const OCCASIONS: { slug: string; title: string; cats: string[]; one: string; many: string }[] = [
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

/* ================================================================== all journeys */
export function buildJourneys(c: Corpus): Journey[] {
  const out: Journey[] = [];
  const lectures = c.lectures ?? [];
  const talks = lectures.map(talkStop);                         // talks[i] ↔ lectures[i]
  const letters = (c.letters ?? []).map(letterStop);
  const all = [...talks, ...letters].sort(chrono);              // one chronological spine shared by the time and place journeys
  const dated = all.filter((s) => s.date);

  /* ---------- 1–3. Through time: periods ---------- */
  const ny = c.places?.find((p) => fold(p.name) === "new york")?.slug ?? "new-york";
  const firstYear = dated.filter((s) => s.placeSlug === ny && s.date! >= "1965-09-01" && s.date! <= "1967-01-31");
  if (firstYear.length) out.push(journey({
    slug: "first-year-in-new-york", group: "time", family: "Periods", title: "The first year in New York", unit: "month", chrono: true,
    blurb: `${talksAndLetters(firstYear)} from New York, ${fmtRange(firstYear[0].date, firstYear[firstYear.length - 1].date)}, in date order.`,
    note: "Every talk and letter whose place is New York and whose date falls between 1 September 1965 and 31 January 1967.",
  }, firstYear, () => byMonth(firstYear)));

  const early = letters.filter((s) => s.date && s.date < "1965-09-01").sort(chrono);
  if (early.length) {
    const t = byTime(early);
    out.push(journey({
      slug: "before-america", group: "time", family: "Periods", title: "Before America: the early letters", unit: t.unit, chrono: true,
      blurb: `${pl(early.length, "letter")} dated before September 1965 (${early[0].date!.slice(0, 4)}–${early[early.length - 1].date!.slice(0, 4)}), in date order.`,
      note: "Every letter dated earlier than 1 September 1965.",
    }, early, t.sections));
  }

  const byYearMap = new Map<string, Stop[]>();
  for (const s of dated) { const y = s.date!.slice(0, 4); const a = byYearMap.get(y); if (a) a.push(s); else byYearMap.set(y, [s]); }
  const y77 = byYearMap.get("1977");
  if (y77?.length) out.push(journey({
    slug: "final-year", group: "time", family: "Periods", title: "The final year", unit: "month", chrono: true,
    blurb: `${talksAndLetters(y77)} dated 1977, in date order.`,
    note: "Every dated talk and letter of 1977.",
  }, y77, () => byMonth(y77)));

  /* ---------- 5. Through time: year by year (from the first year with a recorded talk) ---------- */
  const firstTalkYear = talks.reduce<string>((m, s) => (s.date && s.date.slice(0, 4) < m ? s.date.slice(0, 4) : m), LATE);
  for (const [y, stops] of [...byYearMap].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    if (y < (firstTalkYear === LATE ? "1966" : firstTalkYear)) continue;
    out.push(journey({
      slug: `year-${y}`, group: "time", family: "Year by year", title: `The year ${y}`, unit: "month", chrono: true,
      blurb: `${talksAndLetters(stops)} dated ${y}, month by month.`,
    }, stops, () => byMonth(stops)));
  }

  /* ---------- 4. Through places: the most active places, visit by visit ---------- */
  const top = [...(c.places ?? [])].sort((a, b) => b.lectures + b.letters - (a.lectures + a.letters)).slice(0, TOP_PLACES);
  for (const p of top) {
    const here = all.filter((s) => s.placeSlug === p.slug);
    if (!here.length) continue;
    let visit = 0; let prev: number | null = null; const keys: string[] = [];
    for (const s of here) {
      if (!s.date) { keys.push(UNDATED); continue; }
      const d = dayNum(s.date);
      if (prev === null || d - prev > VISIT_GAP_DAYS) visit++;
      prev = d; keys.push(`v${visit}`);
    }
    const sections = () => {
      const secs = sectionsBy(here, (_, i) => keys[i], (k) => ({ label: k === UNDATED ? "Undated" : `Visit ${k.slice(1)}` }));
      for (const sec of secs) if (sec.key !== UNDATED) sec.sub = fmtRange(here[sec.start].date, here[sec.start + sec.count - 1].date);
      return secs;
    };
    out.push(journey({
      slug: `in-${p.slug}`, group: "places", family: "Place by place", title: `Prabhupāda in ${p.name}`, unit: "visit", chrono: true,
      blurb: `${talksAndLetters(here)} from ${p.name}${p.country ? `, ${p.country}` : ""}, in date order across ${pl(visit, "visit")}.`,
      note: `Every talk and letter whose place is ${p.name}. A gap of more than ${VISIT_GAP_DAYS} days without one starts a new visit.`,
    }, here, sections));
  }

  /* ---------- 6. Through the books: classes in verse order ---------- */
  const divisions = (book: "BG" | "SB" | "CC") => c.toc[book]?.groups.flatMap((g) => g.divisions) ?? [];
  const classJourney = (col: ClassCol, slug: string, title: string, series: string, unit: string, labelOf: (group: string) => { label: string; sub?: string }) => {
    const rows = lectures.map((l, i) => ({ l, stop: talks[i], v: l.col === col ? classVerse(l) : null })).filter((r) => r.l.col === col);
    if (!rows.length) return;
    rows.sort((a, b) => (a.v && b.v ? cmpOrder(a.v.order, b.v.order) : a.v ? -1 : b.v ? 1 : 0) || chrono(a.stop, b.stop));
    const stops = rows.map((r) => r.stop);
    const sections = sectionsBy(stops, (_, i) => rows[i].v?.group ?? "none", (k) => (k === "none" ? { label: "No verse named", sub: "The recording does not name a single verse" } : labelOf(k)));
    out.push(journey({
      slug, group: "books", family: "In class", title, unit, chrono: false,
      blurb: `${pl(stops.length, "class", "classes")} from the ${series} series, in the order of the verses discussed, ${unit} by ${unit}.`,
      note: "Order follows the verse named in each recording; several classes on one verse follow in date order. Classes that name no verse come last.",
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
  for (const [vid, cites] of (c.stats?.topCited ?? []).slice(0, TOP_VERSES)) {
    const its = lectures.flatMap((l, i) => (l.refs.includes(vid) ? [talks[i]] : [])).sort(chrono);
    if (!its.length) continue;
    const label = verseLabel(vid);
    const verse: Stop = { kind: "verse", id: vid, title: `${label}: the verse and its purport`, href: to.verse(vid) };
    const stops = [verse, ...its];
    const sections = sectionsBy(stops, (s) => (s.kind === "verse" ? "verse" : s.date ? s.date.slice(0, 4) : UNDATED), (k) => ({ label: k === "verse" ? "The verse" : k === UNDATED ? "Undated" : k }));
    out.push(journey({
      slug: `verse-${vid}`, group: "books", family: "A verse through the years", title: `${label} through the years`, unit: "year", chrono: true,
      blurb: `The verse itself, then the ${pl(its.length, "talk")} that refer to it, in date order.`,
      note: `${label} is cited ${nf(cites)} times across the corpus, which places it among the ${TOP_VERSES} most-cited verses.`,
    }, stops, sections));
  }

  /* ---------- 9. Reading plans ---------- */
  const bg = divisions("BG");
  if (bg.length) {
    const stops: Stop[] = bg.map((d) => ({ kind: "chapter", id: d.key, title: d.title ? `Chapter ${d.chapter}: ${d.title}` : `Chapter ${d.chapter}`, words: d.words, href: to.chapter(d.key) }));
    out.push(journey({
      slug: `bhagavad-gita-in-${bg.length}-days`, group: "plans", family: "Scripture", title: `Bhagavad-gītā in ${bg.length} days`, unit: "day", chrono: false,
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
      slug: slugOf(n), group: "plans", family: "Scripture", title: titleOf(n), unit, chrono: false,
      blurb: n === verses.length
        ? `${pl(verses.length, "text")} of ${bookTitle} with their purports, one per ${unit}.`
        : `${pl(verses.length, "text")} of ${bookTitle} with their purports, spread evenly over ${pl(n, unit)}.`,
    }, stops, sections, div.reduce((w, d) => w + d.words, 0) || undefined));
  };
  versePlan("ISO", 7, "day", (n) => (n === 7 ? "isopanisad-in-a-week" : `isopanisad-in-${n}-days`), (n) => (n === 7 ? "Śrī Īśopaniṣad in a week" : `Śrī Īśopaniṣad in ${n} days`),
    (label) => (/^\d/.test(label) ? `Mantra ${label}` : label));
  versePlan("NOI", Number.MAX_SAFE_INTEGER, "sitting", (n) => `nectar-of-instruction-in-${n}-sittings`, (n) => `Nectar of Instruction in ${n} sittings`, (label) => (/^\d/.test(label) ? `Text ${label}` : label));

  for (const b of c.books ?? []) {
    const chapters = b.chapters.filter((ch) => ch.wc >= MIN_CHAPTER_WORDS);
    if (!chapters.length) continue;
    const stops: Stop[] = chapters.map((ch) => ({ kind: "prose", id: ch.id, title: ch.title || ch.id, words: ch.wc, href: to.proseChapter(b.code, ch.id) }));
    out.push(journey({
      slug: `book-${b.code}`, group: "plans", family: "Books, chapter by chapter", title: b.title, unit: "sitting", chrono: false,
      blurb: `${pl(stops.length, "chapter")} in the order of the book, one per sitting.`,
      note: chapters.length < b.chapters.length ? `Title pages and entries under ${MIN_CHAPTER_WORDS} words are left out (${b.chapters.length - chapters.length} here).` : undefined,
    }, stops, []));
  }

  /* ---------- 8. By occasion ---------- */
  for (const o of OCCASIONS) {
    const stops = lectures.flatMap((l, i) => (o.cats.includes(l.cat) ? [talks[i]] : [])).sort(chrono);
    if (!stops.length) continue;
    if (stops.length <= PART_CAP) {
      const t = byTime(stops);
      out.push(journey({ slug: o.slug, group: "occasion", family: "Occasions", title: o.title, unit: t.unit, chrono: true, blurb: `${pl(stops.length, o.one, o.many)} in date order.` }, stops, t.sections));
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
    parts.forEach((part, i) => {
      const y1 = part.years[0], y2 = part.years[part.years.length - 1];
      const span = !y1 ? "undated" : y1 === y2 ? y1 : `${y1}–${y2}`;
      const t = byTime(part.stops);
      out.push(journey({
        slug: `${o.slug}-${!y1 ? "undated" : y1 === y2 ? y1 : `${y1}-${y2}`}`, group: "occasion", family: "Occasions", title: `${o.title}, ${span}`, unit: t.unit, chrono: true,
        blurb: `Part ${i + 1} of ${parts.length}: ${pl(part.stops.length, o.one, o.many)} dated ${span}, in date order.`,
        note: `The ${nf(stops.length)} ${o.many} are divided into parts of whole years with at most ${PART_CAP} stops each.`,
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
    j.stops.forEach((s, i) => { if (s.date) t.add(idxOf(s.date), s.kind, 1, i); });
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
  if (data) { data.max = data.buckets.reduce((m, b) => Math.max(m, b.total), 0); if (data.buckets.length < 2 || !data.max) data = null; }
  sparkCache.set(j, data);
  return data;
}
export const bucketValue = (b: Bucket, mode: SparkData["mode"]) => (mode === "words" ? `${nf(b.total)} words` : pl(b.total, "stop"));
