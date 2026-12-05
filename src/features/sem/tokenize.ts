/**
 * The tokenizer of search by meaning — the exact twin of `words()` in scripts/sem/build_sem.py.
 * Change both or neither; scripts/sem/twin_test.mjs checks them against each other on random passages.
 *
 *   T1 fold   Unicode NFD, then delete the combining marks U+0300–U+036F  ("Kṛṣṇa" → "Krsna", "ātmā" → "atma")
 *   T2 words  maximal runs of the ASCII letters A–Z a–z in the folded text, lower-cased; every other character separates
 *             (digits, hyphens, apostrophes, punctuation, Devanagari …)
 *   T3 drop   words of one letter
 *
 * Stemming is not done here: the word table (words.txt) maps every word of the corpus to its stem, so a word the
 * corpus never uses is simply unknown, and the page says so.
 */
const MARKS = /[\u0300-\u036f]/g;
const WORD = /[A-Za-z]+/g;

export function fold(s: string): string {
  return s.normalize("NFD").replace(MARKS, "");
}

/** T1–T3: the words of a text, in order. */
export function words(s: string): string[] {
  const out: string[] = [];
  for (const m of fold(s).matchAll(WORD)) if (m[0].length > 1) out.push(m[0].toLowerCase());
  return out;
}

/** The query as typed, split the same way but keeping each word's own spelling (for "not in the vocabulary: …"). */
export function wordsAsTyped(s: string): { word: string; typed: string }[] {
  const out: { word: string; typed: string }[] = [];
  // fold character by character so that each folded run can be mapped back to the typed characters
  const parts = s.split(/(\s+)/);
  for (const part of parts) {
    if (!part.trim()) continue;
    const f = fold(part);
    for (const m of f.matchAll(WORD)) if (m[0].length > 1) out.push({ word: m[0].toLowerCase(), typed: part.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") || part });
  }
  return out;
}
