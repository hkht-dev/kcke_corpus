/**
 * The reader's question, made ready for matching — the same folding as the search pages (roadmap U4): Devanagari is
 * read as IAST, diacritics and case do not count (src/features/sem/tokenize.ts), and a name is looked for in both of
 * its spellings, the texts' own and the everyday one ("Krishna" and kṛṣṇa: the books and talks write kṛṣṇa, most of the
 * letters Krishna — src/features/search/deva.ts). Nothing else is added and nothing is rewritten.
 *
 * Words that only name Śrīla Prabhupāda or frame the question ("What does Śrīla Prabhupāda say about …") are set aside
 * and the page says which: every passage here is his already, and his name stands in the talks above every turn he
 * speaks, so matching it would only pull up the talks in which many people speak.
 */
import { everydayOf, planQuery, spellingsOf } from "@/features/search/deva";
import { words, wordsAsTyped } from "@/features/sem/tokenize";

/** Folded forms (tokenize.ts: diacritics off, lower case, letters only). A reviewed list: his names and "say". */
export const FRAME_WORDS = new Set([
  "srila", "prabhupada", "prabhupadas", "prabhupad", "prabhupadji", "bhaktivedanta", "swami", "svami", "swamiji", "svamiji",
  "acbsp", "say", "says", "said", "saying", "according",
]);

/** Words that only make a sentence a question ("what does … say", "how is it"): a question of these words alone (and
 *  of his names) asks about nothing yet. Folded forms. They are still matched in a question that has a subject. */
export const ASKING_WORDS = new Set([
  "what", "which", "who", "whom", "whose", "why", "how", "when", "where", "does", "do", "did", "done", "is", "are", "was",
  "were", "be", "been", "can", "could", "should", "would", "will", "shall", "may", "might", "must", "the", "an", "of",
  "to", "in", "on", "about", "it", "this", "that", "there", "me", "my", "we", "us", "our", "you", "your", "he", "his",
  "him", "tell", "teach", "teaches", "taught", "think", "thinks", "explain", "explains", "mean", "means", "meaning",
  "speak", "speaks", "spoke", "write", "writes", "wrote", "view", "opinion", "please",
]);

/** At most this many characters of a question are read (a question, not a document). */
export const MAX_QUESTION = 400;

export interface Prepared {
  /** the words that are matched: folded, in the texts' spelling, each once, in the order typed */
  words: string[];
  /** a word's everyday spelling, where the letters often write it so (kṛṣṇa → krishna) */
  alt: Record<string, string>;
  /** what the searches are given: the words and their everyday spellings */
  query: string;
  /** each matched word as the reader typed it (for saying which words count, in the reader's own spelling) */
  typed: Record<string, string>;
  /** the words set aside, as typed (each once) */
  setAside: string[];
  /** every word left only makes a sentence a question (ASKING_WORDS): there is no subject to match */
  onlyAsking: boolean;
  /** the question was typed in Devanagari and is read as IAST */
  transliterated: boolean;
}

/** One folded word in the texts' own spelling ("krishna" → "krsna"); the word itself when it has no other. */
const textsForm = (w: string) => { const r = spellingsOf(w); return (r && words(r)[0]) || w; };

export function prepare(question: string): Prepared {
  const typed = question.trim().slice(0, MAX_QUESTION);
  const plan = planQuery(typed);
  const out: string[] = [];
  const alt: Record<string, string> = {};
  const typedAs: Record<string, string> = {};
  const setAside: string[] = [];
  for (const { word, typed: as } of wordsAsTyped(plan.primary)) {
    const t = textsForm(word);
    if (FRAME_WORDS.has(word) || FRAME_WORDS.has(t)) {
      if (!setAside.some((s) => s.toLowerCase() === as.toLowerCase())) setAside.push(as);
      continue;
    }
    if (out.includes(t)) continue;
    out.push(t);
    typedAs[t] = as;
    const e = everydayOf(t);
    const ew = e ? words(e)[0] : undefined;
    if (ew && ew !== t) alt[t] = ew;
  }
  return { words: out, alt, query: [...out, ...Object.values(alt)].join(" "), typed: typedAs, setAside, onlyAsking: out.length > 0 && out.every((w) => ASKING_WORDS.has(w)), transliterated: plan.transliterated };
}
