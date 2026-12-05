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
export const isPrabhupada = (name: string) => fold(name).includes("prabhupada") || name.includes("प्रभुपाद");
/** separator-agnostic key used to match a transcript speaker name against a person slug */
export const nameKey = (s: string) => fold(s).replace(/[^a-z0-9]/g, "");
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
   The raw files keep the transcript as `segments[].speaker_turns[]`. Three quirks of the source are repaired here,
   purely for display (the files themselves are never touched):
   1. bold speaker markers (`**Reporter:** …`) that were left inside a turn are split into their own turns;
   2. an honorific that was cut off the next speaker's name ("…\n\nDr." + "Patel") is put back ("Dr. Patel");
   3. orphaned `**` left over from a bold marker are dropped. */
export type Block =
  | { t: "p"; text: string }
  | { t: "verse"; lines: string[]; cite?: string }
  | { t: "tr"; text: string }
  | { t: "note"; text: string };
export interface Turn { key: string; speaker: string; isP: boolean; blocks: Block[]; words: number }

const BOLD_MARK = /^\*\*\s*['"“‘]?([^*\n:]{1,60}?)\s*(?::\s*\*\*|\*\*\s*:)\s*/;
const PLAIN_MARK = /^([A-ZÀ-ſḀ-ỿ][^:\n*[\]"“]{0,40}?):\s+(?=\S)/;
const HONORIFIC_TAIL = /\n\n((?:[A-ZŚ]\p{L}{0,5}\.\s?){1,2})$/u;
const countBold = (s: string) => s.split("**").length - 1;
const wordCount = (s: string) => (s.match(/\S+/g) ?? []).length;

/* A sentence that merely ends with a colon ("The same example: …", "Kṛṣṇa says: …") was sometimes recorded as a
   speaker. Real labels are names or short role descriptions; anything else is folded back into the running text. */
const ROLE_WORDS = new Set(("man men woman women lady ladies devotee devotees guest guests boy boys girl girls student students reporter reporters interviewer " +
  "professor priest father mother child children gentleman visitor visitors audience press member members dasa dasi devi de von van da of and or the swami " +
  "maharaja prabhu assistant follower disciple disciples doctor passerby manager in distance scholar nun monk policeman secretary driver lawyer wife son " +
  "daughter friend brother sister speaker host announcer translator interpreter officer minister mayor judge couple people public crowd caller callers").split(" "));
const STOP_FIRST = new Set(("the just that so now it there this these those he she they you we i and but therefore another exactly because if when what here again " +
  "otherwise then similarly or in as for not no yes one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen " +
  "eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred verse text test chapter page note translation purport synonyms question " +
  "answer anyone everyone mostly why how who where").split(" "));
const SINGLE_FALSE = new Set("god knowledge renunciation nonviolence negation eating sleeping mating defending".split(" "));
export function plausibleSpeaker(name: string): boolean {
  const base = name.replace(/(\s*[[(][^\])]*[\])]?)+\s*$/, "").trim();
  const words = base.split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 4 || base.length > 40) return false;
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

function toBlocks(paras: string[]): Block[] {
  const blocks: Block[] = [];
  for (const p of paras) {
    if (trState(p) === "complete") {
      const text = p.replace(/^\*\*\s*\[/, "").replace(TR_END, "").trim();
      // `**[break]**` is a stage direction in bold, not a translation
      blocks.push(text.length < 40 && !/[.!?"”]$/.test(text) ? { t: "note", text } : { t: "tr", text });
      continue;
    }
    const lone = p.match(/^\[([^\]\n]{1,90})\]\.?$/);
    if (lone) {
      const prev = blocks[blocks.length - 1];
      const inner = lone[1].trim();
      if (prev?.t === "verse" && !prev.cite && /\d/.test(inner) && !/^\d{1,2}:\d{2}(:\d{2})?$/.test(inner)) prev.cite = inner;
      else blocks.push({ t: "note", text: inner });
      continue;
    }
    const lines = p.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 2 && lines.length <= 10 && lines.every((l) => l.length < 90 && !BOLD_MARK.test(l))) blocks.push({ t: "verse", lines });
    else blocks.push({ t: "p", text: lines.join(" ") });
  }
  return blocks;
}

/** Parse every segment of a talk into display turns (index-aligned with `segments`). */
export function parseTalk(segments: RawSegment[]): Turn[][] {
  let carry = ""; // honorific cut off the next speaker's name
  let lastSpeaker = "Prabhupāda";
  return segments.map((seg) => {
    const turns: Turn[] = [];
    let n = 0;
    const flush = (speaker: string, paras: string[]) => {
      if (!paras.length) return;
      const name = isPrabhupada(speaker) ? "Prabhupāda" : speaker.trim() || lastSpeaker;
      lastSpeaker = name;
      const blocks = toBlocks(mergeTranslations(paras));
      if (!blocks.length) return;
      const words = wordCount(paras.join(" "));
      const prev = turns[turns.length - 1];
      if (prev && prev.speaker === name) { prev.blocks.push(...blocks); prev.words += words; return; }
      turns.push({ key: `${seg.segment_index}-${n++}`, speaker: name, isP: name === "Prabhupāda", blocks, words });
    };
    const split = (text: string, speaker: string, plain: boolean) => {
      // "****" is an empty bold run left by the source markup ("**Mr. ****Green:**")
      const paras = text.replace(/\r/g, "").replace(/\*{4}/g, "").split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
      let cur = speaker, buf: string[] = [];
      paras.forEach((raw, j) => {
        let p = raw;
        if (p === "**") return;
        if (countBold(p) % 2 === 1 && !BOLD_MARK.test(p)) {
          if (p.startsWith("**") && j === 0 && trState(p) === "no") p = p.slice(2).trimStart();
          else if (p.endsWith("**") && !TR_END.test(p) && !p.startsWith("**")) p = p.slice(0, -2).trimEnd();
        }
        const m = p.match(BOLD_MARK) ?? (plain ? p.match(PLAIN_MARK) : null);
        if (m && looksLikeName(m[1])) {
          flush(cur, buf); buf = [];
          cur = (carry ? `${carry} ` : "") + m[1].trim(); carry = "";
          p = p.slice(m[0].length).trim();
          if (p.startsWith("**") && countBold(p) % 2 === 1 && trState(p) === "no") p = p.slice(2).trimStart();
        }
        if (p) buf.push(p);
      });
      flush(cur, buf);
    };
    const raw = seg.speaker_turns?.length ? seg.speaker_turns : null;
    if (raw) {
      // "Mr. Iyengar: …" opening a segment is recorded as speaker "Iyengar"; recover the title from the segment text.
      const first = (raw[0].speaker ?? "").trim();
      if (first && !carry) {
        const m = (seg.text ?? "").match(/^[\s*]*((?:[A-ZŚ]\p{L}{0,5}\.\s?){1,2})/u);
        if (m && (seg.text ?? "").slice(m[0].length).trimStart().startsWith(first)) carry = m[1].trim();
      }
      for (const t of raw) {
        let text = t.text ?? "";
        let speaker = (carry ? `${carry} ` : "") + (t.speaker ?? "").trim();
        carry = "";
        if (t.speaker_role === "primary_lecturer" || isPrabhupada(speaker)) speaker = "Prabhupāda";
        else if (!plausibleSpeaker(speaker)) { text = `${speaker}: ${text}`; speaker = lastSpeaker; } // not a speaker: a sentence ending in a colon
        const tail = text.match(HONORIFIC_TAIL);
        let next = "";
        if (tail) { next = tail[1].trim(); text = text.slice(0, tail.index); }
        split(text, speaker, false);
        carry = next;
      }
    } else {
      split(seg.text ?? "", "", true);
    }
    return turns;
  });
}

export interface Voice { name: string; key: string; isP: boolean; hue: string; turns: number; words: number }
/** Speakers in order of first appearance, each with a stable colour for this talk. */
export function voicesOf(parsed: Turn[][]): Voice[] {
  const map = new Map<string, Voice>();
  let i = 0;
  for (const seg of parsed) for (const t of seg) {
    const key = nameKey(t.speaker);
    let v = map.get(key);
    if (!v) { v = { name: t.speaker, key, isP: t.isP, hue: t.isP ? "var(--accent)" : speakerHue(i++), turns: 0, words: 0 }; map.set(key, v); }
    v.turns++; v.words += t.words;
  }
  return [...map.values()].sort((a, b) => Number(b.isP) - Number(a.isP) || b.words - a.words);
}

/* ---------- list helpers ---------- */
/** Oldest first by `d ?? dp` (a talk known only to its month or year opens that period); undated last. */
export const byDate = (a: LectureStub, b: LectureStub) => (talkDate(a) ?? "9999").localeCompare(talkDate(b) ?? "9999") || a.id.localeCompare(b.id);
