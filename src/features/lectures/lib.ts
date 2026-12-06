import { divisionLabel, fmtDate, fold, verseLabel, BOOK_SHORT } from "@/lib/refs";
import { inLens } from "@/lib/store";
import type { LectureCol, LectureStub, RawSegment } from "@/lib/types";

/* ---------- small formatters ---------- */
const WPM = 200;
export const readMins = (wc: number) => Math.max(1, Math.round((wc || 0) / WPM));
export function readTime(wc: number): string {
  const m = readMins(wc);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}
export const pad2 = (n: number) => String(n).padStart(2, "0");
export const segAnchor = (n: number) => `S${pad2(n)}`;
export const yearOf = (d: string | null | undefined) => (d ? d.slice(0, 4) : "undated");

/* ---------- dates ----------
   `d` is the full ISO date of a talk. Where the source knows only the year, or the year and month, `d` is null and
   `dp` carries what is known ("1966", "1972-02"). Such a talk is shown with exactly that much of a date, sorts at the
   start of its period and counts in its year — it is never called undated and never given a day it does not have. */
interface Dated { d: string | null; dp?: string | null }
export const talkDate = (l: Dated): string | null => l.d ?? l.dp ?? null;
export const talkYear = (l: Dated): string => yearOf(talkDate(l));
/** "14 March 1973" · "February 1972" · "1966" · "Undated" */
export function talkDateLabel(l: Dated, month: "long" | "short" = "long"): string {
  if (l.d) return fmtDate(l.d, { day: "numeric", month, year: "numeric" });
  if (!l.dp) return "Undated";
  return l.dp.length > 4 ? fmtDate(l.dp, { month, year: "numeric" }) : l.dp;
}
/** What is missing from a partial date, for a tooltip: "the day is not recorded". */
export const partialNote = (l: Dated): string | null =>
  l.d || !l.dp ? null : l.dp.length > 4 ? "Only the month and year of this talk are recorded" : "Only the year of this talk is recorded";
/** The time lens for talks: a talk known only to its month or year is inside when that period touches the lens. */
export function talkInLens(l: Dated, lens: { from: string | null; to: string | null }): boolean {
  if (!lens.from && !lens.to) return true;
  if (l.d) return inLens(l.d, lens);
  if (!l.dp) return false;
  const month = l.dp.length > 4;
  const start = month ? `${l.dp}-01` : `${l.dp}-01-01`, end = month ? `${l.dp}-31` : `${l.dp}-12-31`;
  return (!lens.to || start <= lens.to) && (!lens.from || end >= lens.from);
}

/** A raw `date_iso` ("1973-03-14", "1972-02-00", "1966-00-00") as the index's pair of full and partial date. */
export function splitDate(iso: string | null | undefined): { d: string | null; dp: string | null } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!m) return { d: null, dp: null };
  if (m[2] === "00") return { d: null, dp: m[1] };
  if (m[3] === "00") return { d: null, dp: `${m[1]}-${m[2]}` };
  return { d: m[0], dp: null };
}

/* ---------- duplicate recordings ----------
   149 recordings are kept in the archive under two file names (the same tape filed twice, e.g. under two places).
   The second file carries `dupOf`, the id of the first. Lists, totals and charts count a recording once: they leave
   out the files that have `dupOf` unless the reader asks to see them. */
export const isDup = (l: Pick<LectureStub, "dupOf">) => !!l.dupOf;
export const uniqueTalks = <T extends Pick<LectureStub, "dupOf">>(ls: T[]): T[] => ls.filter((l) => !l.dupOf);
/** Recordings each person is heard in, by person slug. The two transcript files of one recording count once, also when
 *  only one of the two names the speaker. */
export function recordingsBySpeaker(lectures: Pick<LectureStub, "id" | "dupOf" | "sp">[]): Map<string, number> {
  const heard = new Map<string, Set<string>>();
  for (const l of lectures) {
    const rec = l.dupOf ?? l.id;
    for (const s of l.sp ?? []) { let set = heard.get(s); if (!set) heard.set(s, (set = new Set())); set.add(rec); }
  }
  return new Map([...heard].map(([s, set]) => [s, set.size]));
}

/* ---------- topic verses (`tv`: the verse or verses a class is about) ---------- */
/** Does a topic-verse list match a `?tv=` filter? The filter is a verse id (BG_2_13) or the start of one at a "_"
 *  boundary — a book (SB), a canto (SB_1) or a chapter (BG_2, SB_1_2, CC_ADI_7). Zero-padding is ignored. */
export function matchesTopic(tv: string[] | undefined, wanted: string): boolean {
  if (!tv?.length) return false;
  const w = refKey(wanted);
  return tv.some((v) => { const k = refKey(v); return k === w || k.startsWith(`${w}_`); });
}
/** Normalise what a reader may type in the address bar: "bg 2.13", "BG_02_13", "sb-1-2" → "BG_2_13" style keys. */
export const topicKey = (raw: string) => refKey(fold(raw).toUpperCase().replace(/[\s.\-:]+/g, "_").replace(/^_+|_+$/g, ""));
/** How deep a topic key reaches: "book" (SB), "part" (SB_1, CC_ADI), "chapter" (BG_2, SB_1_2, CC_ADI_7) or "verse". */
export function topicDepth(key: string): "book" | "part" | "chapter" | "verse" {
  const p = key.split("_");
  const full = p[0] === "BG" ? 3 : p[0] === "SB" || p[0] === "CC" ? 4 : 2;
  if (p.length >= full) return "verse";
  if (p.length === 1) return "book";
  return p.length === full - 1 ? "chapter" : "part";
}
const LILA_NAME: Record<string, string> = { ADI: "Ādi-līlā", MADHYA: "Madhya-līlā", ANTYA: "Antya-līlā" };
/** "Bg. 2.13" · "Bg. chapter 2" · "SB canto 1, chapter 2" · "SB canto 1" · "Cc. Ādi-līlā" · "SB" */
export function topicLabel(key: string): string {
  const p = key.split("_");
  const depth = topicDepth(key);
  const short = BOOK_SHORT[p[0]] ?? p[0];
  if (depth === "verse") return verseLabel(stemRef(key));
  if (depth === "book") return short;
  if (depth === "part") return p[0] === "SB" ? `SB canto ${p[1]}` : `${short} ${LILA_NAME[p[1]] ?? p[1]}`;
  if (p[0] === "BG") return `Bg. chapter ${p[1]}`;
  if (p[0] === "SB") return `SB canto ${p[1]}, chapter ${p[2]}`;
  if (p[0] === "CC") return `${short} ${LILA_NAME[p[1]] ?? p[1]}, chapter ${p[2]}`;
  return divisionLabel(key);
}
/** The enclosing level of a topic key (verse → chapter → part → book → null). */
export const topicParent = (key: string): string | null => { const p = key.split("_"); return p.length > 1 ? p.slice(0, -1).join("_") : null; };
/** Short label of a key as a child of its parent level: "Bg." · "Canto 1" · "Ādi-līlā" · "Ch. 2" · "Bg. 2.13". */
export function topicStep(key: string): string {
  const p = key.split("_");
  const depth = topicDepth(key);
  if (depth === "verse") return verseLabel(stemRef(key));
  if (depth === "book") return BOOK_SHORT[p[0]] ?? p[0];
  if (depth === "part") return p[0] === "SB" ? `Canto ${p[1]}` : LILA_NAME[p[1]] ?? p[1];
  return `Ch. ${p[p.length - 1]}`;
}
const BOOK_ORDER = ["BG", "SB", "CC", "ISO", "NOI"], LILA_ORDER = ["ADI", "MADHYA", "ANTYA"];
/** A string that sorts topic keys in reading order (book, canto or līlā, chapter, verse). */
export const topicSortKey = (key: string): string =>
  key.split("_").map((part, i) => {
    if (i === 0) return String(Math.max(0, BOOK_ORDER.indexOf(part)) + (BOOK_ORDER.includes(part) ? 0 : 9));
    const lila = LILA_ORDER.indexOf(part);
    return lila >= 0 ? String(lila) : /^\d+$/.test(part) ? part.padStart(4, "0") : part;
  }).join("_");

/** Class of a verse reference rendered as a chip (talk rows, talk header, segment headings). */
export const VERSE_CHIP = "chip inline-flex rounded-full px-2.5 py-0.5 text-accent no-underline hover:border-accent";

/* ---------- collections & categories (colour follows the entity, never its rank) ---------- */
export const COLS: LectureCol[] = ["BG", "SB", "CC", "CONV"];
export const COL_LABEL: Record<LectureCol, string> = {
  BG: "Bhagavad-gītā classes", SB: "Śrīmad-Bhāgavatam classes", CC: "Caitanya-caritāmṛta classes", CONV: "Conversations & other talks",
};
export const COL_SHORT: Record<LectureCol, string> = { BG: "Bg. classes", SB: "SB classes", CC: "Cc. classes", CONV: "Conversations" };
/** @deprecated every collection of talks is a talk: one colour. Kept so that older imports still compile. */
export const colColor = (_c: LectureCol) => "var(--c-lectures)";

/** Five named kinds of talk keep a fixed colour; every other occasion folds into "other". */
export const CAT_GROUPS = ["regular_class", "room_conversation", "morning_walk", "initiation", "interview", "other"] as const;
export type CatGroup = (typeof CAT_GROUPS)[number];
/** THE colour of each kind of talk, site-wide (charts, list marks, legends). A class is the talks colour itself; the
    other kinds take chart hues, never the colour of another collection (verses, letters, books, songs).
    Values are CSS variables, so they follow the theme: usable in `style`, SVG `fill` and canvas (after resolving). */
export const TALK_KIND_COLOR: Record<CatGroup, string> = {
  regular_class: "var(--c-lectures)",
  room_conversation: "var(--chart-1)",
  morning_walk: "var(--chart-6)",
  initiation: "var(--chart-2)",
  interview: "var(--chart-8)",
  other: "var(--faint)",
};
export const catGroup = (c: string): CatGroup => (c !== "other" && Object.hasOwn(TALK_KIND_COLOR, c) ? (c as CatGroup) : "other");
/** Colour of any `cat` value of lectures.json (the many small occasions share the colour of "other"). */
export const talkKindColor = (cat: string): string => TALK_KIND_COLOR[catGroup(cat)];
/** @deprecated the old names of TALK_KIND_COLOR and talkKindColor; kept until every import has switched. */
export const CAT_COLOR: Record<string, string> = TALK_KIND_COLOR;
/** @deprecated use talkKindColor */
export const catColor = talkKindColor;
export const matchesCat = (stubCat: string, wanted: string) => (wanted === "other" ? catGroup(stubCat) === "other" : stubCat === wanted);

/* ---------- people ---------- */
/** separator-agnostic key used to match a transcript speaker name against a person slug (letters of scripts without
 *  case — the Devanagari labels of the Hindi transcripts — are kept) */
export const nameKey = (s: string) => fold(s).replace(/[^a-z0-9\p{Lo}\p{M}]/gu, "");
/** A label without the note the transcript adds after it: "Devotee [translating]" → "Devotee", "Guest (2)" → "Guest". */
const stripQualifier = (name: string) => name.replace(/(\s*(\[[^\]]*\]|\([^)]*\)))+\s*$/, "").trim();
/* Every spelling the transcripts use for Śrīla Prabhupāda's own speaker mark — a reviewed list, counted over all
   talks. Any other label, also a joint one ("Prabhupāda and Devotee"), is shown as the transcript writes it. */
const HIS_MARKS = new Set(["prabhupada", "srilaprabhupada", "prabhupad", "prabhuapda", "pprabhupada", "prahupada", "srilaprabhuapada", "srilaprabhuapda",
  nameKey("प्रभुपाद"), nameKey("श्रील प्रभुपाद")]);
/** Is this label Śrīla Prabhupāda's speaker mark ("Prabhupāda", "Śrīla Prabhupāda [aside]", "प्रभुपाद")? */
export const isHisMark = (name: string) => HIS_MARKS.has(nameKey(stripQualifier(name)));
/** @deprecated use isHisMark. (A label that merely contains his name is not his mark.) */
export const isPrabhupada = isHisMark;
const HONORIFIC = /^(?:(?:mr|mrs|ms|dr|prof|sri|srimati|shri|smt|rev|fr|sir|lord|lady|justice|swami)\.?\s+)+/i;
/** Candidate keys for a speaker name: as written, without honorific, without "(2)" suffix. */
export function speakerKeys(name: string): string[] {
  const base = name.replace(/\s*\(\d+\)\s*$/, "");
  const folded = fold(base);
  return [...new Set([nameKey(base), nameKey(folded.replace(HONORIFIC, ""))])].filter(Boolean);
}
/* People who speak or ask are not collections, so they never wear a collection colour: Śrīla Prabhupāda is the accent,
   everyone else a grey (three greys in turn, so that neighbours in the "voices" bar can be told apart). */
const VOICE_GREYS = ["var(--muted)", "var(--line-strong)", "var(--faint)"];
export const speakerHue = (i: number) => VOICE_GREYS[i % VOICE_GREYS.length];
/** @deprecated names carry no colour any more; kept so that older imports still compile. */
export const hueFor = (_name: string): string => "var(--faint)";
/** The transcript numbers unnamed speakers within one talk ("Guest (2)", "Devotee (1)"). Across talks those numbers mean
    nothing, so questions are grouped under the label without its number. */
export const askerBase = (who: string) => who.replace(/\s*\(\d+\)\s*$/, "");

/* ---------- verse ids ----------
   Canonical ids are the verse file stems: BG_4_01, SB_7_05_030, CC_ADI_01_001, ISO_01 (chapter/canto of BG and SB are
   NOT zero-padded on disk). Raw transcripts write them unpadded ("SB_11_2_42") and the generic citation matcher pads
   everything, so every id is compared through `refKey` and resolved against the talk's own ref list when possible. */
export const isVerseId = (id: string) => /^(BG|SB|CC|ISO|NOI)_/.test(id) && /\d/.test(id);
/** Padding-agnostic comparison key: BG_04_01, BG_4_1 and BG_4_01 all give "BG_4_1". */
export const refKey = (id: string) => id.split("_").map((p) => (/^\d+$/.test(p) ? String(parseInt(p, 10)) : p)).join("_");
/** Best guess at the file stem for any spelling of a verse id. */
export function stemRef(ref: string): string {
  const p = ref.split("_");
  const i = (s: string) => (/^\d+$/.test(s) ? String(parseInt(s, 10)) : s);
  const n = (s: string, w: number) => (/^\d+$/.test(s) ? i(s).padStart(w, "0") : s);
  if (p[0] === "BG" && p.length === 3) return `BG_${i(p[1])}_${n(p[2], 2)}`;
  if (p[0] === "SB" && p.length === 4) return `SB_${i(p[1])}_${n(p[2], 2)}_${n(p[3], 3)}`;
  if (p[0] === "CC" && p.length === 4) return `CC_${p[1]}_${n(p[2], 2)}_${n(p[3], 3)}`;
  if ((p[0] === "ISO" || p[0] === "NOI") && p.length === 2) return `${p[0]}_${n(p[1], 2)}`;
  return ref;
}
export type RefResolver = (id: string) => string;
/** Resolve any spelling of a verse id to the index's canonical id for this talk, else to the file-stem guess. */
export function makeResolver(canonical: string[]): RefResolver {
  const byKey = new Map(canonical.map((c) => [refKey(c), c]));
  return (id) => byKey.get(refKey(id)) ?? stemRef(id);
}
export function resolveRefs(raw: string[] | undefined, resolve: RefResolver): string[] {
  return [...new Set((raw ?? []).filter(isVerseId).map(resolve))];
}

/* ---------- transcript parsing ----------
   The page is built from `segments[].text` — the whole transcript as the source has it — and from the speaker marks
   the transcript itself carries ("**Devotee:** …", "Prabhupāda: …"). The file's `speaker_turns` are not used: they
   leave out 8.8 % of the words and name speakers that a program only guessed (review findings A12-01 and A12-05).

   What a reader may rely on — proved over every talk by scripts/qa/fidelity/talks.mjs at each release:
   · every word of the transcript is on the page, once and in its place;
   · a name stands over words only where the transcript marks that speaker, and it holds until the next mark;
   · where the transcript gives no mark — before the first one, after the answer of a crowd, at a few reviewed
     places — the words stand without a name. The page never guesses who speaks. */
export type Block =
  | { t: "p"; text: string }
  | { t: "verse"; lines: string[]; cite?: string }
  | { t: "tr"; text: string }
  | { t: "note"; text: string }
  /** the transcript's own heading over the Hindi rendering ("=== HINDI TRANSCRIPTION ==="), without its "=" signs */
  | { t: "head"; text: string };
export interface Turn {
  key: string;
  /** The speaker's label as the transcript writes it ("Devotee (2)"); "Prabhupāda" for every spelling of his mark;
   *  "" where the transcript marks no speaker. */
  speaker: string;
  isP: boolean;
  blocks: Block[];
  words: number;
  /** These words open a part of the talk without a mark of their own: what was last marked (or left unmarked) in the
   *  part before goes on. */
  cont?: boolean;
}

/* A sentence that merely ends with a colon ("The same example: …", "Kṛṣṇa says: …") is not a speaker. Real labels are
   names or short role descriptions; anything else stays in the running text. */
const ROLE_WORDS = new Set(("man men woman women lady ladies devotee devotees guest guests boy boys girl girls student students reporter reporters interviewer " +
  "professor priest father mother child children gentleman visitor visitors audience press member members dasa dasi devi de von van da of and or the swami " +
  "maharaja prabhu assistant follower disciple disciples doctor passerby manager in distance scholar nun monk policeman secretary driver lawyer wife son " +
  "daughter friend brother sister speaker host announcer translator interpreter officer minister mayor judge couple people public crowd caller callers " +
  "from banker translating foreman coordinator event vendor many others on a boat cameraman resident responds recites sauri").split(" "));
const STOP_FIRST = new Set(("the just that so now it there this these those he she they you we i and but therefore another exactly because if when what here again " +
  "otherwise then similarly or in as for not no yes one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen " +
  "eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred verse text test chapter page note translation purport synonyms question " +
  "answer anyone mostly why how who where").split(" "));
const SINGLE_FALSE = new Set("god knowledge renunciation nonviolence negation eating sleeping mating defending yogarddhim".split(" "));
export function plausibleSpeaker(name: string): boolean {
  const base = name.replace(/(\s*[[(][^\])]*[\])]?)+\s*$/, "").trim();
  const words = base.split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 6 || base.length > 44) return false;
  const first = fold(words[0]).replace(/[^a-z-]/g, "");
  if (STOP_FIRST.has(first) || STOP_FIRST.has(first.split("-")[0])) return false;
  if (words.length === 1 && SINGLE_FALSE.has(first)) return false;
  if (words.length === 1 && /[ḥṁ]$/.test(base)) return false; // a quoted Sanskrit word ("Kīrtanaṁ: …"), not a name
  return words.every((w) => !/^\p{Ll}/u.test(w) || ROLE_WORDS.has(fold(w).replace(/[^a-z]/g, "")));
}
/* The Q&A index names the asker of each question. A handful of rows carry a label instead of a name — "Question",
   "Question [translated]", or a number ("Two") where the questions were counted off. Those are still questions from
   the floor; anything else that is not a plausible speaker is a sentence that merely ended in a colon. */
const NUMBER_WORDS = new Set("one two three four five six seven eight nine ten eleven twelve".split(" "));
export function askerLabel(who: string): { label: boolean; name: string; note?: string } {
  const base = fold(who).replace(/\s*[[(].*$/, "").trim();
  if (/^questions?\b/.test(base)) return { label: true, name: /translat/i.test(who) ? "Question from the audience (translated)" : "Question from the audience" };
  if (NUMBER_WORDS.has(base)) return { label: true, name: "Question from the audience", note: `Marked “${who}” in the transcript` };
  return { label: false, name: who || "Someone" };
}
/** Is this Q&A index row a question (and not a line of the talk that the transcript split off as a "speaker")? */
export function isQuestionRow(it: { who: string; q: string }): boolean {
  if (plausibleSpeaker(it.who)) return true;
  const a = askerLabel(it.who);
  return a.label && (!a.note || it.q.includes("?"));
}
// upper-case initial, or a script without case (the Hindi talks label speakers in Devanagari)
const looksLikeName = (s: string) => /^[\p{Lu}\p{Lo}]/u.test(s.trim()) && plausibleSpeaker(s);
/* "Question:", "Question [translated]:" — a question from the floor that the transcript does not name */
const isQuestionLabel = (s: string) => /^questions?(\s*[[(][^\])]*[\])])*$/.test(fold(s).trim());
/* A crowd answers in one breath ("Devotees: Jaya!"). Its mark holds for its own paragraph only: what follows without
   a mark is left without a name, because the transcripts do not mark the lecturer again after such an answer. */
const CROWD = /(^|\s)(devotees|audience|all|everyone|everybody|guests|children|students|reporters|indians|boys|girls|men|women|ladies|crowd|people|others|congregation|golfers|pastors|professors|interviewers|members|passers-by|several|various|भक्तगण|डेवोटीस)(\s|$)/u;
const isCrowd = (name: string) => CROWD.test(fold(name).replace(/\s*[[(].*$/, ""));
/* Hindi transcripts label speakers in Devanagari without bold. A Sanskrit visarga is often typed as a colon there
   ("ईश्वर: परम: कृष्ण:"), so only the labels of this reviewed list count. */
const DEVANAGARI = /[ऀ-ॿ]/;
const HINDI_LABELS = new Set(["प्रभुपाद", "श्रील प्रभुपाद", "अतिथि", "महिला अतिथि", "श्रोता", "भक्त", "भक्तगण", "प्रश्न", "ऑर्गनाइज़र", "डेवोटीस", "डिवोटी", "प्रद्युम्न", "आयोजक", "संयोजक",
  "गेस्ट", "भक्त कहता है", "श्रोतागण उत्तर देते हैं"]);
const isHindiLabel = (name: string) => HINDI_LABELS.has(name.replace(/\s*\(\d+\)\s*$/, "").trim());
/* names the source writes with " = " for the colon in a talk that never marks them with a colon (reviewed) */
const EQ_NAMES = new Set(["harisauri", "sastriji"]);

/* The shapes of a speaker mark */
// **Name:** · **Name: ** · **Name**: — also with stray bold marks inside the name ("**Indian** d**evotee: **")
const BOLD_MARK = /^\*\*\s*['"“‘]?((?:[^*\n:]|\*\*(?!\s*:)){1,60}?)\s*(?::\s*\*\*|\*\*\s*:)\s*/;
// "**Pradyumna: Translation: …**" · "**Pradyumna = Translation = …**" — the reader named at the head of a bold paragraph
const BOLD_OPEN = /^\*\*\s*([^*\n:=]{1,60}?)(?::|\s=)\s+(?=\S)/;
// "**Tamāla Kṛṣṇa**. …" — counts only for a name the same talk marks with a colon
const BOLD_DOT = /^\*\*([^*\n:]{1,40})\*\*\.\s+(?=\S)/;
// "Name: …" · "Name:" alone · "Name:... (indistinct)"
const PLAIN_MARK = /^([\p{Lu}\p{Lo}][^:\n*"“”=]{0,58}?):(?:\s+(?=\S)|\s*$|(?=\.{3}))/u;
// the source sometimes has " = " where the transcript had a colon ("Tamāla Kṛṣṇa = Really?")
const EQ_MARK = /^([\p{Lu}\p{Lo}][^:\n*"“”=]{0,58}?)\s=\s+(?=\S)/u;
// marks inside a paragraph: a bold one after a space, his Hindi mark after a space
const INLINE_BOLD = /(\s)\*\*\s*([^*\n:]{1,60}?)\s*(?::\s*\*\*|\*\*\s*:)/g;
const INLINE_HIS_HINDI = /(\s)((?:श्रील )?प्रभुपाद)\s?:(?=\s|$)/gu;
// a transcript without any line break: "… Yes? Devotee (2): Prabhupāda, …"
const INLINE_FLAT = /(^|[.?!…\])"”’'—-]\s+|\s)['‘’]?((?:[\p{Lu}][^:\n*"“.?!]{0,40}?|[ऀ-ॿ][ऀ-ॿ ]{0,20}?))\s?:['’]?\s+(?=\S)/gu;

const countBold = (s: string) => s.split("**").length - 1;
const wordCount = (s: string) => (s.match(/\S+/g) ?? []).length;

const TR_END = /\]\s*\*\*\s*[.,;:]?$/;
/** Is this paragraph a bracketed translation `**[ … ]**`? "open" = it starts one that closes in a later paragraph;
 *  "no" covers look-alikes such as `**[aside:] Where is that boy…` (an orphaned bold marker before a stage direction). */
function trState(p: string): "no" | "open" | "complete" {
  const m = p.match(/^\*\*\s*\[/);
  if (!m) return "no";
  let depth = 0;
  for (let i = m[0].length - 1; i < p.length; i++) {
    const ch = p[i];
    if (ch === "[") depth++;
    else if (ch === "]" && --depth === 0) return /^\s*\*\*\s*[.,;:]?$/.test(p.slice(i + 1)) ? "complete" : "no";
  }
  return "open";
}

/** Merge `**[ … ]**` translations that span several paragraphs back into one paragraph. */
function mergeTranslations(paras: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < paras.length; i++) {
    let p = paras[i];
    if (trState(p) === "open") {
      let j = i + 1;
      while (j < paras.length && j < i + 6 && !TR_END.test(paras[j]) && !paras[j].startsWith("**")) j++;
      if (j < paras.length && j < i + 6 && TR_END.test(paras[j]) && !paras[j].startsWith("**")) { p = paras.slice(i, j + 1).join("\n\n"); i = j; }
      else p = p.slice(2).trimStart(); // no closing paragraph: the "**" was an orphan
    }
    out.push(p);
  }
  return out;
}

/* Square brackets are the transcriber's own signs ("[break]", "[Bg. 18.44]", "**[ … ]**"): every block keeps them. */
function toBlocks(paras: string[]): Block[] {
  const blocks: Block[] = [];
  for (const p of paras) {
    if (RESTART.test(p)) { blocks.push({ t: "head", text: p.replace(/^[*=\s]+|[*=\s]+$/g, "") }); continue; }
    if (trState(p) === "complete") {
      const text = p.replace(/^\*\*\s*/, "").replace(/\s*\*\*\s*([.,;:]?)$/, "$1").trim();
      const inner = text.replace(/^\[/, "").replace(/\][.,;:]?$/, "").trim();
      // `**[break]**` is a stage direction in bold, not a bracketed passage
      blocks.push(inner.length < 40 && !/[.!?"”]$/.test(inner) ? { t: "note", text } : { t: "tr", text });
      continue;
    }
    const lone = p.match(/^\[([^\]\n]{1,90})\]\.?$/);
    if (lone) {
      const prev = blocks[blocks.length - 1];
      const inner = lone[1].trim();
      if (prev?.t === "verse" && !prev.cite && /\d/.test(inner) && !/^\d{1,2}:\d{2}(:\d{2})?$/.test(inner)) prev.cite = p;
      else blocks.push({ t: "note", text: p });
      continue;
    }
    const lines = p.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 2 && lines.length <= 10 && lines.every((l) => l.length < 90 && !BOLD_MARK.test(l))) blocks.push({ t: "verse", lines });
    else blocks.push({ t: "p", text: lines.join(" ") });
  }
  return blocks;
}

/** How many words the end of one part and the start of the next have in common (five files of the source were cut
 *  into overlapping windows of about fifty words; such words are printed once). */
function overlapWords(a: string, b: string, min = 20, max = 120): number {
  const x = a.trim().split(/\s+/), y = b.trim().split(/\s+/);
  for (let k = Math.min(max, x.length, y.length); k >= min; k--) {
    let same = true;
    for (let i = 0; i < k; i++) if (x[x.length - k + i] !== y[i]) { same = false; break; }
    if (same) return k;
  }
  return 0;
}
const dropWords = (s: string, k: number) => { const m = s.match(new RegExp(`^\\s*(?:\\S+\\s+){${k - 1}}\\S+\\s*`)); return m ? s.slice(m[0].length) : s; };
/* Markup of the source that carries no word: line-break tags (a line break); the colour tags of a web page
   (`<span style="color:…">…</span>`: their words stay); the wiki's switches ("__NOTOC__"); four damaged bold marks
   ("**Prabhupāda*****: ***", "***Prabhupāda:****", "De**votees: **"); "****", an empty bold run ("**Mr. ****Green:**").
   The heading over a Hindi rendering is set apart when the text runs on after it on the same line
   ("==== Hindi Transcription ==== (Indistinct 00:09) समझने …"). */
const clean = (s: string | null | undefined) => (s ?? "").replace(/\r/g, "").replace(/<br\s*\/?>[ \t]*\n?/gi, "\n")
  .replace(/<\/?(?:span|font|p|div|i|b|u|em|strong|sup|sub|small)\b[^<>\n]{0,200}>/gi, "").replace(/__[A-Z]{3,}__/g, "")
  .replace(/(\*\*[^*\n:]{1,60})\*{5}:\s?\*{3}/g, "$1:** ").replace(/(^|\n)\*{3}([^*\n:]{1,60}:)\*{4}\s?/g, "$1**$2** *")
  .replace(/(^|\n)(\p{Lu}\p{Ll}{0,3})\*\*(\p{Ll}+:)\s*\*\*/gu, "$1**$2$3** ").replace(/\*{4}/g, "")
  .replace(/(^|\n)([ \t]*[*=]{2,}[ \t]*hindi\s+trans(?:a?lation|cript(?:ion)?)[ \t]*[*=]{2,})[ \t]+(?=\S)/gi, "$1$2\n\n");
const paragraphs = (s: string) => s.split(/\n[ \t ]*(?:\n[ \t ]*)+/).map((p) => p.trim()).filter(Boolean);
/* the heading that opens the Hindi rendering of a talk: what follows begins the talk anew, with no speaker marked yet */
const RESTART = /^[*=\s]*hindi\s+trans(?:a?lation|cript(?:ion)?)[*=\s]*$/i;

/* Places where the transcript lacks the mark that would show who speaks. They cannot be found by any rule; these were
   found by reading and are reported to the source (docs/UPSTREAM_REPORT.md). Key: the segment id; then the opening
   words of the paragraph and what the page does there —
   "his":  the paragraph opens with his name without the colon (a damaged mark): it is read as his mark;
   "none": another speaker was marked last, but he is plainly speaking again: from here on the words stand without a
           name until the next mark (the page does not put a name where the transcript has none). */
const REVIEWED_MARKS: Record<string, [opening: string, as: "his" | "none"][]> = {
  "710807_RC1_LONDON_S06": [["No. They were *brāhmaṇas*, but because", "none"]],
  "760904_RC1_VṚNDĀVANA_S05": [["Because the animal cannot derive spiritual happiness.", "none"]],
  "710322_CC_MADHYA_20_124_BOMBAY_S01": [["abhidheya-nāma 'bhakti', 'prema'", "none"]],
  "710222_SB_6_3_30_GORAKHPUR_S13": [["Prabhupāda Kṛṣṇa says,", "his"]],
  "720511_SB_2_7_2_HONOLULU_S09": [["Prabhupāda *parama karuṇa,", "his"]],
};

type MarkKind = "bold" | "dot" | "plain" | "eq";
interface Label { kind: MarkKind; name: string; rest: string }
/** The label at the head of a paragraph, if it has the shape of a speaker mark (whether it counts is decided per talk). */
function labelAt(p: string): Label | null {
  let m = p.match(BOLD_MARK);
  if (m) return { kind: "bold", name: m[1].replace(/\*\*/g, "").trim(), rest: p.slice(m[0].length) };
  m = p.match(BOLD_OPEN);
  if (m) return { kind: "bold", name: m[1].trim(), rest: `**${p.slice(m[0].length)}` };
  m = p.match(BOLD_DOT);
  if (m) return { kind: "dot", name: m[1].trim(), rest: p.slice(m[0].length) };
  m = p.match(PLAIN_MARK);
  if (m) return { kind: "plain", name: m[1].trim(), rest: p.slice(m[0].length) };
  m = p.match(EQ_MARK);
  if (m) return { kind: "eq", name: m[1].trim(), rest: p.slice(m[0].length) };
  return null;
}

/** Parse every segment of a talk into display turns (index-aligned with `segments`). */
export function parseTalk(segments: RawSegment[]): Turn[][] {
  // 1. the text of every part; words that a part repeats from the end of the part before are printed once
  const texts = segments.map((s) => clean(s.text));
  for (let i = texts.length - 1; i > 0; i--) { const k = overlapWords(texts[i - 1], texts[i]); if (k) texts[i] = dropWords(texts[i], k); }
  const paras = texts.map(paragraphs);
  const flat = texts.length > 0 && texts.every((t) => !t.includes("\n")) && texts.reduce((a, t) => a + wordCount(t), 0) > 200;

  // 2. how this transcript marks its speakers: in bold ("**Name:**") or plainly ("Name:")
  const boldNames = new Set<string>(), colonNames = new Set<string>();
  let nBold = 0, nPlain = 0;
  const known = (name: string) => { const k = nameKey(stripQualifier(name)); colonNames.add(k); colonNames.add(nameKey(name.split(/\s+/)[0])); return k; };
  for (const seg of paras) for (const p of seg) {
    const l = labelAt(p);
    if (l && l.kind === "bold" && looksLikeName(l.name)) { if (BOLD_MARK.test(p)) nBold++; boldNames.add(known(l.name)); }
    else if (l && l.kind === "plain" && !DEVANAGARI.test(l.name) && looksLikeName(l.name)) { nPlain++; known(l.name); }
    for (const m of p.matchAll(INLINE_BOLD)) if (looksLikeName(m[2])) { nBold++; boldNames.add(known(m[2].trim())); }
  }
  const boldStyle = nBold > 0 && nBold >= nPlain;
  /* Does a label of mark shape count as a speaker mark in this talk? His own mark counts in every shape. In a talk
     that marks its speakers in bold, a plain "Name:" counts only for a name the talk also marks in bold — there a
     plain colon usually opens a quotation ("Kṛṣṇa: …"). */
  const accept = (l: Label): boolean => {
    if (isHisMark(l.name)) return l.kind !== "dot";
    if (DEVANAGARI.test(l.name)) return l.kind === "bold" ? looksLikeName(l.name) || isHindiLabel(l.name) : l.kind === "plain" && isHindiLabel(l.name);
    if (isQuestionLabel(l.name)) return l.kind === "bold" || (l.kind === "plain" && !boldStyle);
    if (!looksLikeName(l.name)) return false;
    const k = nameKey(stripQualifier(l.name));
    if (l.kind === "bold") return true;
    if (l.kind === "dot") return colonNames.has(k);
    if (l.kind === "eq") return colonNames.has(k) || (colonNames.has(nameKey(l.name.split(/\s+/)[0])) && l.name.split(/\s+/).length > 1) || EQ_NAMES.has(k);
    return boldStyle ? boldNames.has(k) || boldNames.has(nameKey(stripQualifier(l.name).replace(/\s*\d+$/, ""))) : true;
  };

  // 3. turns
  let cur = "";        // the speaker the transcript last marked; "" while none is marked
  let fresh = true;    // `cur` was just set and none of its words has been placed yet (they may open the next part)
  let scoped = false;  // the last mark was a crowd's: it holds for its own paragraph only
  return paras.map((seg, si) => {
    const turns: Turn[] = [];
    let n = 0, buf: string[] = [], bufSpeaker = cur, bufFresh = fresh, first = true;
    const flush = () => {
      if (!buf.length) return;
      const blocks = toBlocks(mergeTranslations(buf));
      const words = wordCount(buf.join(" "));
      buf = [];
      if (!blocks.length) return;
      const prev = turns[turns.length - 1];
      if (prev && prev.speaker === bufSpeaker) { prev.blocks.push(...blocks); prev.words += words; return; }
      turns.push({ key: `${segments[si].segment_index}-${n++}`, speaker: bufSpeaker, isP: bufSpeaker === "Prabhupāda", blocks, words, cont: !bufFresh });
    };
    const mark = (name: string) => { flush(); cur = isHisMark(name) ? "Prabhupāda" : name.trim(); fresh = true; scoped = isCrowd(name); };
    const unmark = () => { flush(); cur = ""; fresh = true; scoped = false; };
    const add = (text: string) => {
      const p = text.trim();
      if (!p || p === "**") return;
      if (!buf.length) { bufSpeaker = cur; bufFresh = fresh; }
      fresh = false;
      buf.push(p);
    };
    const reviewed = REVIEWED_MARKS[segments[si].segment_id] ?? [];
    for (const raw of seg) {
      let p = raw;
      if (p === "**") continue;
      if (RESTART.test(p)) { unmark(); add(p); flush(); continue; }
      const rule = reviewed.find(([opening]) => p.startsWith(opening))?.[1];
      if (rule === "none") unmark();
      const l = rule === "his" ? { kind: "plain" as const, name: "Prabhupāda", rest: p.slice("Prabhupāda".length) } : labelAt(p);
      if (l && accept(l)) {
        mark(l.name);
        p = l.rest.trim();
        // a note after his name belongs to the text ("Prabhupāda [aside]: …"); a number after it ("Prabhupāda (4):") does not
        if (isHisMark(l.name) && nameKey(l.name) !== nameKey(stripQualifier(l.name)) && !/\(\d+\)\s*$/.test(l.name)) p = `${l.name.slice(stripQualifier(l.name).length).trim()} ${p}`;
        if (p.startsWith("**") && countBold(p) % 2 === 1 && trState(p) === "no") p = p.slice(2).trimStart();
      } else {
        if (scoped && !fresh) unmark(); // the crowd's paragraph is over and no new mark stands here
        if (countBold(p) % 2 === 1 && !BOLD_MARK.test(p)) { // an orphaned "**" left over from a bold mark
          if (p.startsWith("**") && first && trState(p) === "no") p = p.slice(2).trimStart();
          else if (p.endsWith("**") && !TR_END.test(p) && !p.startsWith("**")) p = p.slice(0, -2).trimEnd();
        }
      }
      first = false;
      // marks inside the paragraph: bold ones and his Hindi mark anywhere; plain ones only in a transcript without line breaks
      const cuts: { at: number; end: number; name: string }[] = [];
      for (const m of p.matchAll(INLINE_BOLD)) if (looksLikeName(m[2]) || isHisMark(m[2]) || isQuestionLabel(m[2])) cuts.push({ at: m.index + 1, end: m.index + m[0].length, name: m[2].trim() });
      for (const m of p.matchAll(INLINE_HIS_HINDI)) cuts.push({ at: m.index + 1, end: m.index + m[0].length, name: m[2] });
      if (flat) for (const m of p.matchAll(INLINE_FLAT)) {
        const name = m[2].trim(), sentence = m[1] !== " " && !/^\s$/.test(m[1]);
        const ok = DEVANAGARI.test(name) ? isHindiLabel(name) : isHisMark(name) || (looksLikeName(name) && (sentence || /\(\d+\)$/.test(name)));
        if (ok) cuts.push({ at: m.index + m[1].length, end: m.index + m[0].length, name });
      }
      if (!cuts.length) { add(p); continue; }
      cuts.sort((a, b) => a.at - b.at);
      let pos = 0;
      for (const c of cuts) {
        if (c.at < pos) continue;
        add(p.slice(pos, c.at));
        mark(c.name);
        pos = c.end;
      }
      add(p.slice(pos));
    }
    flush();
    return turns;
  });
}

export interface Voice { name: string; key: string; isP: boolean; hue: string; turns: number; words: number }
/** The speakers the transcript marks, Śrīla Prabhupāda first, then by words. Words without a mark belong to no voice. */
export function voicesOf(parsed: Turn[][]): Voice[] {
  const map = new Map<string, Voice>();
  let i = 0;
  for (const seg of parsed) for (const t of seg) {
    if (!t.speaker) continue;
    const key = nameKey(t.speaker);
    let v = map.get(key);
    if (!v) { v = { name: t.speaker, key, isP: t.isP, hue: t.isP ? "var(--accent)" : speakerHue(i++), turns: 0, words: 0 }; map.set(key, v); }
    v.turns++; v.words += t.words;
  }
  return [...map.values()].sort((a, b) => Number(b.isP) - Number(a.isP) || b.words - a.words);
}
/** The voice of words that stand without a speaker's mark (for pages that look a turn's voice up by its key). */
export const UNMARKED_VOICE: Voice = { name: "", key: "", isP: false, hue: "var(--faint)", turns: 0, words: 0 };
/** The voice a turn is shown with: its speaker's, or UNMARKED_VOICE for words without a mark. Never undefined, so a
 *  page that renders turns through it never leaves a turn out. */
export function voiceOfTurn(voices: Map<string, Voice>, t: Turn): Voice {
  if (!t.speaker) return UNMARKED_VOICE;
  const key = nameKey(t.speaker);
  return voices.get(key) ?? { ...UNMARKED_VOICE, name: t.speaker, key, isP: t.isP };
}
/** Does a turn open with a name? Another speaker's name stands wherever the speaker changes; Śrīla Prabhupāda's heading
 *  and the note on words without a mark only in a talk with more than one voice. `prev`: the key of the turn before. */
export const showsName = (t: Turn, prev: string | null, dialogue: boolean) =>
  t.isP || !t.speaker ? dialogue && prev !== nameKey(t.speaker) : prev !== nameKey(t.speaker);
/** How the words of a talk divide by the transcript's own marks. */
export function wordShares(parsed: Turn[][]): { total: number; his: number; others: number; unmarked: number } {
  const s = { total: 0, his: 0, others: 0, unmarked: 0 };
  for (const seg of parsed) for (const t of seg) { s.total += t.words; if (t.isP) s.his += t.words; else if (t.speaker) s.others += t.words; else s.unmarked += t.words; }
  return s;
}

/* ---------- list helpers ---------- */
/** Oldest first by `d ?? dp` (a talk known only to its month or year opens that period); undated last. */
export const byDate = (a: LectureStub, b: LectureStub) => (talkDate(a) ?? "9999").localeCompare(talkDate(b) ?? "9999") || a.id.localeCompare(b.id);
