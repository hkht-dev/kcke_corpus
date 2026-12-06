/**
 * "A similar question was asked …" — the questions people put to Śrīla Prabhupāda in his talks (the Q&A index,
 * public/index/qa/<year>.json: 15,661 rows from 1,937 talks, the same files and cache entries as the Q&A page), compared
 * with the reader's question word by word. How:
 *
 *   · each question of the index is read as its words' roots (the meaning index's own word table, so "suffering" meets
 *     "suffer"; both spellings of a name count as one word, as in the answer);
 *   · a word counts as much as it is rare among those questions (BM25 weights over the 15,661 questions), so "what" or
 *     "how" count for almost nothing and "sannyāsī" for much;
 *   · a question is offered only when it shares at least half of the reader's question by that weight (the floor of the
 *     passages, COVER_FLOOR) and, when the reader's question has two words or more that count, at least two of them;
 *     and only when it has five words or more (MIN_WORDS);
 *   · among those, the ranking is four fifths the shared words and one fifth related words (the meaning vectors of the
 *     two questions), the rule of the meaning search; one question per talk.
 *
 * Only rows that are questions are used (as on the Q&A page: isQuestionRow, repair), and only those that ask one ("?").
 */
import { isQuestionRow } from "@/features/lectures/lib";
import { repair } from "@/features/lectures/questions";
import { withMark } from "@/features/sem/arrive";
import { embedRows } from "@/features/sem/core";
import { COVER_FLOOR, type SearchCore } from "@/features/sem/engine";
import { words } from "@/features/sem/tokenize";
import { to } from "@/lib/refs";
import type { QaIndex, QaItem } from "@/lib/types";
import type { Term } from "./answer";

export interface QaDeps {
  index: () => Promise<QaIndex>;
  /** one year file of the Q&A index ("1973") */
  year: (y: string) => Promise<QaItem[]>;
}

interface Bank {
  rows: QaItem[];
  /** per row: its distinct stems */
  stems: Int32Array[];
  /** per row: its number of words */
  len: Int32Array;
  avg: number;
  /** stem → the rows that have it */
  post: Map<number, number[]>;
}

const banks = new WeakMap<SearchCore, Promise<Bank>>();

/** The Q&A index read as roots, once per visit (all year files: about 1.8 MB compressed, read in parallel). */
export function loadBank(core: SearchCore, deps: QaDeps): Promise<Bank> {
  let b = banks.get(core);
  if (!b) {
    b = (async () => {
      const idx = await deps.index();
      const files = await Promise.all(Object.keys(idx.years).sort().map((y) => deps.year(y)));
      const rows: QaItem[] = [];
      const seen = new Set<string>();
      for (const f of files) for (const row of f) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        const it = repair(row);
        if (isQuestionRow(it) && it.q.includes("?")) rows.push(it);
      }
      const stems: Int32Array[] = [], len = new Int32Array(rows.length);
      const post = new Map<number, number[]>();
      let total = 0;
      rows.forEach((it, r) => {
        const ws = words(it.q);
        len[r] = ws.length;
        total += ws.length;
        const st = new Set<number>();
        for (const w of ws) { const k = core.words.index.get(w); if (k !== undefined) st.add(core.words.stem[k]); }
        stems.push(Int32Array.from(st));
        for (const s of st) { let l = post.get(s); if (!l) post.set(s, (l = [])); l.push(r); }
      });
      return { rows, stems, len, avg: rows.length ? total / rows.length : 1, post };
    })();
    b.catch(() => banks.delete(core));
    banks.set(core, b);
  }
  return b;
}

export interface Similar {
  it: QaItem;
  /** the share of the reader's question it holds (by rarity among the questions) */
  cover: number;
  /** which of the terms (by position) it shares */
  has: number[];
  /** the talk, opened at his answer (or at the question, when his answer opens with a word or two) */
  href: string;
}

const K1 = 1.2, B = 0.75;
/** A question of fewer words is mostly an echo in the conversation ("They don't eat meat?", "Jumping on the moon?"):
 *  it repeats the reader's words without asking what the reader asks, and his reply to it is a word or two. */
const MIN_WORDS = 5;
/** a question folded to its letters and digits: the same question recorded twice is offered once */
const reduce = (s: string) => s.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** The questions of the index most like the reader's: at most `limit`, closest first; none when none is close. */
export async function similarQuestions(terms: Term[], unknown: number, rows: number[], core: SearchCore, deps: QaDeps, limit = 3): Promise<Similar[]> {
  if (!terms.length) return [];
  const bank = await loadBank(core, deps);
  const N = bank.rows.length;
  // per term: the rows that have it (either spelling) and its weight among the questions
  const tRows = terms.map((t) => { const set = new Set<number>(); for (const s of t.stems) for (const r of bank.post.get(s) ?? []) set.add(r); return set; });
  const idf = tRows.map((set) => Math.log(1 + (N - set.size + 0.5) / (set.size + 0.5)));
  const all = idf.reduce((s, x) => s + x, 0);
  const whole = all + (terms.length ? all / terms.length : 1) * unknown;
  if (whole <= 0) return [];
  const need = Math.min(2, terms.length);
  const got = new Map<number, { w: number; lex: number; has: number[] }>();
  tRows.forEach((set, k) => {
    for (const r of set) {
      let g = got.get(r);
      if (!g) got.set(r, (g = { w: 0, lex: 0, has: [] }));
      g.w += idf[k];
      g.lex += idf[k] * (K1 + 1) / (1 + K1 * (1 - B + B * bank.len[r] / bank.avg));
      g.has.push(k);
    }
  });
  const cands = [...got.entries()].filter(([r, g]) => g.w / whole >= COVER_FLOOR && g.has.length >= need && bank.len[r] >= MIN_WORDS);
  if (!cands.length) return [];
  const maxLex = Math.max(...cands.map(([, g]) => g.lex)) || 1;
  const qv = embedRows(core.wv, rows);
  const scored = cands.map(([r, g]) => {
    let cos = 0;
    if (qv) {
      const vr: number[] = [];
      for (const w of words(bank.rows[r].q)) { const k = core.words.index.get(w); if (k !== undefined && core.words.row[k] >= 0) vr.push(core.words.row[k]); }
      const v = embedRows(core.wv, vr);
      if (v) for (let d = 0; d < v.length; d++) cos += v[d] * qv[d];
    }
    return { r, g, score: 0.8 * (g.lex / maxLex) + 0.2 * cos };
  }).sort((x, y) => y.score - x.score || x.r - y.r);
  const out: Similar[] = [];
  const talks = new Set<string>(), asked = new Set<string>();
  for (const { r, g } of scored) {
    const it = bank.rows[r];
    const same = reduce(it.q);
    if (talks.has(it.lec) || asked.has(same)) continue;
    talks.add(it.lec); asked.add(same);
    // his answer, when it opens with enough words to be found on the page; otherwise the question it answers
    const at = reduce(it.a).length >= 40 ? it.a : it.q;
    out.push({ it, cover: g.w / whole, has: g.has, href: withMark(to.lecture(it.lec, it.seg), at) });
    if (out.length >= limit) break;
  }
  return out;
}
