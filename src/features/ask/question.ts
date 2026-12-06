/**
 * The reader's question, made ready for matching — the same folding as the search pages (roadmap U4): Devanagari is
 * read as IAST, the everyday spelling of a name as the texts' own ("Krishna" → kṛṣṇa), diacritics and case do not
 * count (src/features/sem/tokenize.ts). Nothing is rewritten beyond that: no word is added.
 *
 * Words that only name Śrīla Prabhupāda or frame the question ("What does Śrīla Prabhupāda say about …") are set aside
 * and the page says which: every passage here is his already, and his name is written in the talks above every turn
 * he speaks, so it would only pull up the talks in which many people speak.
 */
import { planQuery, spellingsOf } from "@/features/search/deva";
import { words, wordsAsTyped } from "@/features/sem/tokenize";

/** Folded forms (tokenize.ts: diacritics off, lower case, letters only). A reviewed list: his names and "say". */
export const FRAME_WORDS = new Set([
  "srila", "prabhupada", "prabhupadas", "prabhupad", "bhaktivedanta", "swami", "svami", "swamiji", "svamiji", "acbsp",
  "say", "says", "said", "saying", "according",
]);

/** At most this many characters of a question are read (a question, not a document). */
export const MAX_QUESTION = 400;

export interface Prepared {
  /** what is matched: the words of the question, folded, without the words set aside, joined by spaces */
  text: string;
  /** the words set aside, as typed (each once) */
  setAside: string[];
  /** the question was typed in Devanagari and is read as IAST */
  transliterated: boolean;
}

export function prepare(question: string): Prepared {
  const typed = question.trim().slice(0, MAX_QUESTION);
  const plan = planQuery(typed);
  const texts = spellingsOf(plan.primary) ?? plan.primary;
  const kept = words(texts).filter((w) => !FRAME_WORDS.has(w));
  const setAside: string[] = [];
  for (const { word, typed: as } of wordsAsTyped(plan.primary)) {
    if (FRAME_WORDS.has(word) && !setAside.some((s) => s.toLowerCase() === as.toLowerCase())) setAside.push(as);
  }
  return { text: kept.join(" "), setAside, transliterated: plan.transliterated };
}
