import { fold } from "@/lib/refs";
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

/* ---------- collections & categories (colour follows the entity, never its rank) ---------- */
export const COLS: LectureCol[] = ["BG", "SB", "CC", "CONV"];
export const COL_LABEL: Record<LectureCol, string> = {
  BG: "Bhagavad-gītā classes", SB: "Śrīmad-Bhāgavatam classes", CC: "Caitanya-caritāmṛta classes", CONV: "Conversations & other talks",
};
export const COL_SHORT: Record<LectureCol, string> = { BG: "Bg. classes", SB: "SB classes", CC: "Cc. classes", CONV: "Conversations" };
export const colColor = (c: LectureCol) => (c === "CONV" ? "var(--c-convo)" : "var(--c-lectures)");

/** Five named categories keep a fixed colour; everything else folds into "other". */
export const CAT_GROUPS = ["regular_class", "room_conversation", "morning_walk", "initiation", "interview", "other"] as const;
export type CatGroup = (typeof CAT_GROUPS)[number];
const CAT_COLOR: Record<string, string> = {
  regular_class: "var(--c-lectures)", room_conversation: "var(--c-convo)", morning_walk: "var(--c-verses)",
  initiation: "var(--c-letters)", interview: "var(--c-books)", other: "var(--faint)",
};
export const catGroup = (c: string): CatGroup => (c in CAT_COLOR && c !== "other" ? (c as CatGroup) : "other");
export const catColor = (c: string) => CAT_COLOR[catGroup(c)];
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
// --c-verses is left out: in the dark theme it is the accent colour, which marks Prabhupāda himself.
const SPEAKER_HUES = ["var(--c-convo)", "var(--c-lectures)", "var(--c-letters)", "var(--c-books)"];
export const speakerHue = (i: number) => SPEAKER_HUES[i % SPEAKER_HUES.length];
/** Stable hue for a name when there is no per-talk ordering (Q&A wall). */
export function hueFor(name: string): string {
  let h = 0;
  for (const ch of fold(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SPEAKER_HUES[h % SPEAKER_HUES.length];
}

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
export const byDate = (a: LectureStub, b: LectureStub) => (a.d ?? "9999").localeCompare(b.d ?? "9999") || a.id.localeCompare(b.id);
