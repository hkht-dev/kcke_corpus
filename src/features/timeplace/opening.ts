/* The opening a day page quotes from a talk: Śrīla Prabhupāda's own words, by the transcript's own speaker marks.

   Who speaks is read as on the talk page — `parseTalk` (features/lectures/lib), from the transcript's marks — and never
   from the file's `speaker_turns` / `is_authoritative_teaching`, whose speakers a program of the source only guessed
   (review finding A12-05: a devotee's account stood there under his name, his own class under "Tapasya").
   · A talk whose transcript marks its speakers: only the words under his mark are quoted. Words under another mark, and
     words under no mark at all, are not his by the transcript and are never quoted as his.
   · A talk whose transcript marks no speaker at all: its text as it stands.
   · Prose paragraphs only: verses, bracketed translations, the transcribers' notes and headings are passed over, and a
     paragraph of English is preferred to an opening recitation in Sanskrit. */
import { parseTalk } from "@/features/lectures/lib";
import type { RawSegment } from "@/lib/types";

/** The first `n` characters of a text, cut at a word and marked "…" where it is cut. */
export function excerpt(s: string, n: number) {
  const t = s.replace(/\s+/g, " ").trim(); if (t.length <= n) return t;
  const cut = t.slice(0, n); return cut.slice(0, Math.max(cut.lastIndexOf(" "), n - 40)) + "…";
}
/** Share of letters with IAST diacritics: a paragraph mostly in Sanskrit has many. */
const iast = (t: string) => (t.match(/[āīūṛṝḷṅñṭḍṇśṣḥṁṃ]/gi)?.length ?? 0) / Math.max(1, t.length);

/** A paragraph wholly inside one pair of square brackets is the transcriber's, not spoken words: the translation of a
    prayer he recited (["I offer my respectful obeisances unto my spiritual master …"]), a note. */
function bracketed(p: string): boolean {
  if (!p.startsWith("[")) return false;
  let depth = 0;
  for (let i = 0; i < p.length; i++) {
    if (p[i] === "[") depth++;
    else if (p[i] === "]" && --depth === 0) return !/[\p{L}\p{N}]/u.test(p.slice(i + 1));
  }
  return false;
}
/** The paragraphs a card may quote (see above), in order, each part of the talk as one list. */
export function hisParagraphs(segments: RawSegment[]): string[][] {
  const parsed = parseTalk(segments);                                   // index-aligned with the segments
  const marked = parsed.some((turns) => turns.some((t) => t.speaker));
  return parsed.map((turns) => turns.flatMap((t) => (marked && !t.isP ? [] : t.blocks.flatMap((b) => {
    const p = b.t === "p" ? b.text.trim() : "";
    return p && !bracketed(p) ? [p] : [];
  }))));
}

/** The first paragraph of English prose (over 140 characters), else the first of at least 60 characters. */
function pick(paras: string[]): string | null {
  let fallback: string | null = null;
  for (const txt of paras) {
    if (txt.length < 60) continue;
    fallback ??= txt;
    if (txt.length > 140 && iast(txt) < 0.025) return txt;
  }
  return fallback;
}
/** The opening a card quotes, cut to `max` characters: chosen from his words in the first four parts of the talk — and,
    where others speak there (a reading, an introduction, a guest), from his first words after them; null when the
    transcript gives him none — nothing is put in its place. */
export function talkOpening(segments: RawSegment[], max = 360): string | null {
  const parts = hisParagraphs(segments);
  const txt = pick(parts.slice(0, 4).flat()) ?? pick(parts.slice(4).flat());
  return txt ? excerpt(txt, max) : null;
}
