/**
 * Which words of a letter or a prose chapter are Śrīla Prabhupāda's own (used by answer.ts). The source files carry his
 * authority code on every letter and on whole books, also where the text itself shows another writer:
 *
 *   · letters his secretaries wrote and he approved ("Your servant, Brahmānanda Swami, Personal Secretary · Approved:
 *     ACBS"), and the one letter written TO him, are left out whole; a paragraph or postscript that reports him in the
 *     third person ("Srila Prabhupada has requested me …", "assisting His Divine Grace personally") and a paragraph that
 *     is only a transcriber's note ("[PAGE MISSING]") are left out;
 *   · of the books that are conversations (The Science of Self-Realization, Perfect Questions, Perfect Answers, Life
 *     Comes From Life), only what stands under his name; in every prose book, a paragraph that speaks of him in the
 *     third person (the editors' introductions: "Śrīla Prabhupāda is accompanied by …") is left out.
 *
 * Where he speaks of his own spiritual master as "Srila Prabhupada" or "His Divine Grace", the rules may leave out a
 * paragraph of his too: they err on the safe side. Checked over every letter and every prose chapter (hand-back
 * docs/audit/fix/handback/ask.md).
 */
import { unwiki } from "@/lib/refs";
import type { RawLetter, RawProse } from "@/lib/types";

/** diacritics off (the letters write "Srila Prabhupada", the books "Śrīla Prabhupāda") */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}+/gu, "");
/** "His Divine Grace" naming his own spiritual master, as he often does: not a sign of another writer */
const GURU_NEXT = String.raw`(?!\s*,?\s*(?:om\s+vi|sri\s+srimad|bhaktisiddh|sarasvat))`;
/** a letter that opens by addressing him ("Dearest Srila Prabhupada", not "My dear Prabhupada dasa") */
const TO_HIM = /^[^\n]{0,120}?\b(?:dear(?:est)?|respected|beloved|pujyapada)\s+(?:srila\s+)?prabhupad(?:a|ji)?\b(?!\s*das)/i;
/** the closing of a letter a secretary wrote: "Your servant, … Personal Secretary", "Secretary to Srila Prabhupada",
 *  "Approved: ACBS", "Seen: ACBS", "Your lowly servant at Prabhupada's lotus feet" */
const SECRETARY = /servant[\s\S]{0,80}?secretary|secretary\s*(?:for|to)\s*(?:his divine grace|srila\s*prabhup)|approved:?\s*(?:signed\s*)?(?:your servant,?\s*)?(?:\(signature\)\s*)?a\.?\s*c\.?\s*b|seen:\s*acbs|servant at (?:srila )?prabhupada'?s lotus feet/i;
/** a paragraph that reports what he asked or said */
const REPORTS_HIM = /\b(?:srila\s+prabhupad|his divine grace)a?\s+(?:has|had|have)?\s*(?:requested|asked|instructed|become|told|wants|said|says|desires|would like)\b/i;
const OTHER_GRACE = new RegExp(`his divine grace${GURU_NEXT}`, "i");
/** a paragraph that is only a transcriber's note ("[PAGE MISSING]", "[It is an extract from …]") */
const NOTE_ONLY = /^\s*\[[^\]]*\]\s*$/;
const paragraphs = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

/** The words of a letter that are his: "" when the letter is not his at all. */
export function hisLetter(raw: RawLetter): string {
  const body = (raw.body_text || "").trim(), ps = (raw.postscript || "").trim();
  const all = plain(`${body}\n\n${ps}`);
  if (TO_HIM.test(plain(body).slice(0, 200)) || SECRETARY.test(all.slice(-400))) return "";
  const keep = paragraphs(body).filter((p) => !REPORTS_HIM.test(plain(p)) && !NOTE_ONLY.test(p));
  if (ps && !REPORTS_HIM.test(plain(ps)) && !OTHER_GRACE.test(plain(ps)) && !NOTE_ONLY.test(ps)) keep.push(ps);
  return keep.join("\n\n");
}

/** a speaker mark at the head of a paragraph of a book (the talk page's rules, src/features/lectures/lib.ts) */
const BOOK_BOLD = /^\*\*\s*['"“‘]?((?:[^*\n:]|\*\*(?!\s*:)){1,60}?)\s*(?::\s*\*\*|\*\*\s*:)\s*/;
const BOOK_PLAIN = /^([\p{Lu}][^:\n*"“”=[\]]{0,40}?):\s+(?=\S)/u;
const isHisName = (name: string) => /^(?:srila\s+)?prabhupada$/.test(plain(name).replace(/\*+/g, "").replace(/\[[^\]]*\]|\([^)]*\)/g, "").trim().toLowerCase());
/** a paragraph of a book that speaks of him: an editor's, not his */
const ABOUT_HIM = new RegExp(String.raw`(?:srila|swami|svami)\s+prabhupada(?!\s+(?:bhaktisiddh|sarasvat))|his divine grace${GURU_NEXT}`, "i");

interface ProsePara { start: number; end: number; his: boolean }
interface ProseRead { full: string; paras: ProsePara[]; dialogue: boolean }
const proseRead = new WeakMap<object, ProseRead>();
/** A prose chapter read paragraph by paragraph: which paragraphs are his (offsets in the file's own text, which the
 *  meaning index's spans count in). */
function readProse(raw: RawProse): ProseRead {
  let r = proseRead.get(raw);
  if (r) return r;
  const c = raw as RawProse & { full_text?: string | null };
  const full = c.full_chapter_text ?? c.full_text ?? (c.chunks ?? []).map((k) => k.text || "").join("\n\n");
  const found: { start: number; end: number; body: number; mark: string | null }[] = [];
  const re = /\S[\s\S]*?(?=\n\s*\n|\s*$)/g;
  for (let m = re.exec(full); m; m = re.exec(full)) {
    const p = m[0];
    const mk = BOOK_BOLD.exec(p) ?? BOOK_PLAIN.exec(p);
    found.push({ start: m.index, end: m.index + p.length, body: m.index + (mk ? mk[0].length : 0), mark: mk ? mk[1] : null });
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  const dialogue = found.filter((p) => p.mark && isHisName(p.mark)).length >= 2;
  let speaker: string | null = null;
  const paras = found.map((p) => {
    if (dialogue && p.mark) speaker = p.mark;
    const body = full.slice(p.body, p.end);
    // a heading of the book (a short line without a sentence's end) is the editors', not his
    const heading = !/[.?!;:"”’)…\]]\s*$/.test(body) && body.split(/\s+/).length <= 10;
    const his = (!dialogue || (speaker !== null && isHisName(speaker))) && !heading && !ABOUT_HIM.test(plain(body)) && !NOTE_ONLY.test(body);
    return { start: dialogue ? p.body : p.start, end: p.end, his };
  });
  r = { full, paras, dialogue };
  proseRead.set(raw, r);
  return r;
}

/** The words of a prose chapter (or of the part `span` of it) that are his, as the reading page shows them. */
export function hisProse(raw: RawProse, span?: [number, number]): { text: string; dialogue: boolean } {
  const { full, paras, dialogue } = readProse(raw);
  const [s, e] = span ?? [0, full.length];
  const out: string[] = [];
  for (const p of paras) {
    if (!p.his || p.end <= s || p.start >= e) continue;
    const piece = full.slice(Math.max(p.start, s), Math.min(p.end, e)).trim();
    if (piece) out.push(piece);
  }
  return { text: unwiki(out.join("\n\n")), dialogue };
}
