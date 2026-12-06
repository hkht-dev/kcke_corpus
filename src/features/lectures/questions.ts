import type { QaItem } from "@/lib/types";
import { isQuestionRow } from "./lib";

/* =====================================================================================
   The rows of the Q&A index, made ready for a page. Used by the Q&A page and by the talk page ("Questions in this
   talk"), so that both show the same questions in the same words and count them the same way.
   ===================================================================================== */

/* In a few early transcripts the index's "question" still contains the following turns ("… Prabhupāda: Yes. Reporter: …").
   Cut the question at Prabhupāda's first reply and show that reply as the answer. */
const EMBEDDED = /\s(?:Śrīla\s)?Prabhupāda:\s/;
const repaired = new WeakMap<QaItem, QaItem>();
export function repair(it: QaItem): QaItem {
  const hit = repaired.get(it);
  if (hit) return hit;
  let out = it;
  const m = it.q.match(EMBEDDED);
  if (m?.index != null) {
    const q = it.q.slice(0, m.index).trim();
    const rest = it.q.slice(m.index + m[0].length);
    const next = rest.search(/\s\p{Lu}[\p{L}.()\d -]{1,28}:\s/u);
    const a = (next > 0 ? rest.slice(0, next) : rest).trim();
    if (q.length >= 8 && a) out = { ...it, q, a };
  }
  repaired.set(it, out);
  return out;
}

/** The year file a talk's questions are in: every talk id begins with its date (YYMMDD_…), and the index files a talk's
 *  questions under the year of the talk. `null` when the id does not say. */
export function yearOfTalkId(id: string): string | null {
  const m = /^(\d{2})\d{4}/.exec(id);
  return m ? `19${m[1]}` : null;
}

/** The questions asked in one talk, in the order they were asked: the rows of its year file that belong to the talk —
 *  or to the other file the archive keeps of the same recording, since the index files the questions under one of the
 *  two. Every row once; the few index entries that are not questions are left out, as on the Q&A page. */
export function questionsOfTalk(rows: QaItem[] | undefined, ids: readonly (string | null | undefined)[]): QaItem[] {
  if (!rows) return [];
  const want = new Set(ids.filter((x): x is string => !!x));
  const seen = new Set<string>();
  const out: QaItem[] = [];
  for (const row of rows) {
    if (!want.has(row.lec) || seen.has(row.id)) continue;
    seen.add(row.id);
    const it = repair(row);
    if (isQuestionRow(it)) out.push(it);
  }
  return out.sort((a, b) => a.lec.localeCompare(b.lec) || a.seg - b.seg || a.id.localeCompare(b.id));
}
