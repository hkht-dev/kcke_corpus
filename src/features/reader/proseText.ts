/* The text of a prose chapter, prepared for the page (/books/:code/:stem).

   Pure functions, no React: the code that draws a chapter can be run by a program over every file of the collection
   and compared with what the file holds (how: docs/audit/fix/handback/reader-books.md). The rules it keeps:

   · Nothing of the file's text is changed, added or dropped. Taken out of the text column are only
       – the lines at the top that repeat the chapter's number and title — the page prints them as its heading — and
         only where such a line is a paragraph of its own. A first line that reads like the title but runs on into the
         next line is the text itself: nine short verses of The Science of Self-Realization begin with the very words
         they are named after ("O Bhagavad-gītā, / Through Thy eighteen chapters …");
       – the mark-up of the file's conversion: ">" before quoted lines, a rule ("---"), the pipes of a table, and the
         backslash that marks a line break at the end of a line;
       – a last paragraph that is nothing but the heading of another chapter ("Chapter Five"): the conversion of the
         source carried the next chapter's heading over to the end of nine files (BBD_CH01–04, EKC_CH01–05; review
         finding A12-06, reported upstream). The page says so under the text.
     `lead`, `cut` and `tail` say exactly what was taken out as heading.
   · Link code ("[[cc/madhya/20/117|(Madhya 20.117)]]") is handed on untouched: Inline (@/components/RichText) shows the
     label as the file writes it and links the reference. It is looked through here only to decide what kind of line a
     line is.
   · Every block knows its place in the file: `p`, the number of its paragraph (paragraphs are what blank lines
     separate, counted from 1 over the whole file — the same count as the #pN of a purport), and `at`…`end`, its span in
     the file's text as a JavaScript string. The page's addresses #p12 and #c3456 are built on these. */
import { fold } from "@/lib/refs";

export const cleanTitle = (t: string) => t.replace(/[\u0000-\u001f]/g, "").trim();
/** the title without the chapter number some files carry in front of it: "2. Choosing a Spiritual Master", "V. Practicing Yoga…" */
export const bareTitle = (t: string) => cleanTitle(t).replace(/^(?:\d+|[IVXL]+)\s*[.:)]\s*/, "");
export const norm = (s: string) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
export const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;

/* ---------- how the files of the prose books count: one rule for /books, /books/:code and the card on /read ---------- */
/** A file that holds nothing but its own heading — the title page of a book (BBD_TITLE: four words, the title) or a bare
 *  "Introduction" whose text is in the next file. There is nothing to read in it: it is not listed, counted or stepped
 *  through as a chapter, and its own address shows it for what it is. */
export const headingOnly = (title: string, wc: number) => wc <= Math.max(1, wordCount(bareTitle(title)));
/** One row of index/books.json, as far as counting needs it. */
export interface Counted { n: number | null; title: string; wc: number }
/** The files of a prose book (or of all of them), counted: `files` = `chapterFiles` + `sections` + `headings`.
 *    chapters      the numbered chapters; a chapter stored in parts (Kṛṣṇa book 86: five files) counts once
 *    chapterFiles  the files those chapters are stored in
 *    sections      texts without a chapter number: foreword, preface, introduction, dedication, appendix pieces
 *    headings      files that hold only a heading (the title pages)
 *  "Chapters" on a page always means `chapters`; the number of files is called files. */
export interface Census { files: number; chapters: number; chapterFiles: number; sections: number; headings: number }
export function census(rows: readonly Counted[]): Census {
  const read = rows.filter((c) => !headingOnly(c.title, c.wc));
  const numbered = read.filter((c) => c.n != null);
  return { files: rows.length, chapters: new Set(numbered.map((c) => c.n)).size, chapterFiles: numbered.length, sections: read.length - numbered.length, headings: rows.length - read.length };
}
/** The same count over several books (a chapter number belongs to its book: 334 chapters in the 18 books). */
export function censusOf(books: readonly { chapters: readonly Counted[] }[]): Census {
  const sum: Census = { files: 0, chapters: 0, chapterFiles: 0, sections: 0, headings: 0 };
  for (const b of books) { const c = census(b.chapters); for (const k of Object.keys(sum) as (keyof Census)[]) sum[k] += c[k]; }
  return sum;
}

/** One paragraph of a file: what blank lines separate. */
export interface Para { p: number; at: number; end: number; text: string }
export function paragraphs(raw: string): Para[] {
  const out: Para[] = [];
  let pos = 0;
  const take = (a: number, b: number) => { const text = raw.slice(a, b); if (/[^ \t\r\n]/.test(text)) out.push({ p: out.length + 1, at: a, end: b, text }); };
  for (const m of raw.matchAll(/(?:\r?\n){2,}/g)) { take(pos, m.index); pos = m.index + m[0].length; }
  take(pos, raw.length);
  return out;
}

/** Where a block stands in the file: paragraphs `p`…`pEnd`, characters `at`…`end`. */
export interface Place { p: number; pEnd: number; at: number; end: number }
export type Block = Place & (
  /** a paragraph of running text; `breaks`: its lines are separate lines in the file (an address, a signature, a list) */
  | { kind: "para"; lines: string[]; breaks: boolean }
  /** lines the file marks as quoted (">") */
  | { kind: "quote"; lines: string[] }
  /** a quoted verse whose lines are each a paragraph of their own in the file */
  | { kind: "verse"; lines: string[] }
  | { kind: "rule" }
  | { kind: "head"; text: string }
  | { kind: "table"; rows: string[][] });
export interface Prepared {
  blocks: Block[];
  /** the lines at the top of the file that the page prints as its heading instead (number, title, a rule under them) */
  lead: string[];
  /** the words taken off the front of the first paragraph where the heading runs into it ("Chapter 1 The Perfection of Yoga ") */
  cut: string;
  /** the heading of another chapter that the file ends with, left out ("Chapter Five"); "" when there is none */
  tail: string;
}
/** A chapter heading standing alone as a paragraph: "Chapter Five", "Chapter 12" (also with the "#" of a heading). */
const CHAPTER_HEADING = /^\s*(?:#{1,6}\s*)?Chapter\s+(One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|\d+)\s*$/;
const NUMBER_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** The number such a heading names. */
const headingNumber = (w: string) => (/^\d+$/.test(w) ? parseInt(w, 10) : NUMBER_WORDS.indexOf(w.toLowerCase()) + 1);

/** A line as it reads without link code — only for deciding what kind of line it is; nothing shown comes from here. */
const reads = (l: string) => l.replace(/\[\[[^\]|\n]*\|/g, "").replace(/\]\]/g, "");
const RULE = /^[-*_]{3,}$/;
/** The file's mark for "the line ends here": one or more backslashes at the end of a line. */
const BREAK = /[ \t]*\\+[ \t]*$/;
const linesOf = (text: string) => text.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
/** One line of a quoted verse as the prose files carry it: a short line of transliteration, a paragraph of its own
 *  ("dehī nityam avadhyo 'yaṁ"). It begins with a lowercase letter and does not end like a sentence. */
const isVerseLine = (l: string) => l.length > 0 && l.length <= 64 && /^\p{Ll}/u.test(l) && !/[.?!"”)]$/.test(l);
/** A sub-heading inside a chapter: a short line of its own in title case, without closing punctuation. */
function isHead(one: string): boolean {
  const w = one.split(/\s+/);
  return one.length <= 70 && w.length >= 2 && w.length <= 10 && !/[.,;:"”’)]$/.test(one) && !/^[*>[(“"]/.test(one) && /^[A-ZĀĪŪŚṚ]/.test(one)
    && w.filter((x) => x.length > 3).every((x) => /^[A-ZĀĪŪŚṚ0-9]/.test(x));
}
const isTableRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

/** The blocks of a chapter, in the order of the file. `title` and `n`: the chapter's title and number as the page
 *  prints them in its heading (n: null for a preface, an introduction …). */
export function prepareProse(raw: string, title: string, n: number | null): Prepared {
  const paras = paragraphs(raw);
  const t = norm(bareTitle(title)), tFull = norm(cleanTitle(title));
  const lead: string[] = [];
  let i = 0, cut = "";

  /* the heading lines at the top: each a paragraph of its own */
  while (i < paras.length && lead.length < 6) {
    const ls = linesOf(paras[i].text);
    if (ls.length !== 1) break;                 // it runs on: the text has begun
    const l = ls[0].trim(), ln = norm(reads(l));
    const number = n != null && (l === String(n) || (/^\d+\s*[.:)]$/.test(l) && parseInt(l, 10) === n) || ln === `chapter ${n}`);
    const heading = !!t && (ln === t || ln === tFull || (n != null && (ln === `${n} ${t}` || ln === `chapter ${n} ${t}`)));
    if (!number && !heading && !RULE.test(l)) break;
    lead.push(l); i++;
  }
  /* "Chapter 1 <Title> <first sentence …>" run together in one paragraph: the heading's words come off its front */
  if (i < paras.length && t && n != null) {
    const first = paras[i];
    const m = /^\s*Chapter\s+\d+\s+/i.exec(first.text);
    if (m) {
      const step = /\S+\s*/y;
      let k = m[0].length;
      step.lastIndex = k;
      for (let w = bareTitle(title).split(/\s+/).length; w > 0 && step.exec(first.text); w--) k = step.lastIndex;
      if (norm(first.text.slice(0, k)) === `chapter ${n} ${t}` && k < first.text.length) {
        cut = first.text.slice(0, k);
        paras[i] = { ...first, at: first.at + k, text: first.text.slice(k) };
      }
    }
  }

  /* the heading of another chapter at the very end, after the text (never the chapter's own number) */
  let tail = "";
  const end = paras[paras.length - 1];
  const named = end && paras.length - i >= 2 ? CHAPTER_HEADING.exec(end.text) : null;
  if (named && headingNumber(named[1]) !== n) { tail = end.text.trim(); paras.pop(); }

  const blocks: Block[] = [];
  let run: Para[] = [];      // verse lines in a row, each a paragraph of its own
  const place = (a: Para, b: Para = a): Place => ({ p: a.p, pEnd: b.p, at: a.at, end: b.end });
  const text = (para: Para, ls: string[]) => {
    const breaks = ls.some((l) => BREAK.test(l));
    blocks.push({ kind: "para", lines: breaks ? ls.map((l) => l.replace(BREAK, "")) : ls, breaks, ...place(para) });
  };
  const flush = () => {
    if (run.length >= 2) blocks.push({ kind: "verse", lines: run.map((x) => x.text.trim()), ...place(run[0], run[run.length - 1]) });
    else for (const x of run) text(x, [x.text.trim()]);      // a single such line is ordinary text
    run = [];
  };
  for (; i < paras.length; i++) {
    const para = paras[i], ls = linesOf(para.text);
    if (!ls.length) continue;
    const one = ls.length === 1 ? ls[0].trim() : "";
    if (one && isVerseLine(reads(one))) { run.push(para); continue; }
    flush();
    if (ls.every((l) => /^\s*>/.test(l))) blocks.push({ kind: "quote", lines: ls.map((l) => l.replace(/^\s*>\s?/, "").replace(BREAK, "").trim()).filter(Boolean), ...place(para) });
    else if (one && RULE.test(one)) blocks.push({ kind: "rule", ...place(para) });
    else if (ls.length >= 2 && ls.every(isTableRow)) {
      const rows = ls.map(cells).filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)) && r.some((c) => c !== ""));
      if (rows.length) blocks.push({ kind: "table", rows, ...place(para) });
    } else if (one && isHead(reads(one))) blocks.push({ kind: "head", text: one, ...place(para) });
    else text(para, ls);
  }
  flush();
  return { blocks, lead, cut, tail };
}

/** The heading of a chapter as its file spells it best. A few files carry their title twice at the top of the text,
 *  once with and once without diacritics ("Associating with Krsna" / "Associating with Kṛṣṇa"), and the title field
 *  holds the plain one. `lead`: the heading lines prepareProse took off the text; of them and `title`, the spelling
 *  with the most diacritics is the heading — every candidate is the file's own wording of the same title. */
export function bestHeading(title: string, lead: readonly string[]): string {
  const marks = (s: string) => (s.match(/[^\u0000-\u007f]/g) ?? []).length;
  const t = norm(title);
  let best = title;
  for (const l of lead) {
    if (/[*_[\]|\\]/.test(l)) continue;      // a line with mark-up is not taken for a heading
    const c = bareTitle(l.replace(/^\s*chapter\s+\d+\s*/i, ""));
    if (c && norm(c) === t && marks(c) > marks(best)) best = c;
  }
  return best;
}

/** The block a place of the file belongs to: paragraph number `p`, or character `at` — the block that holds it, else
 *  the last block before it (a heading line at the top has no block: the first block answers for it). */
export function blockAt(blocks: Block[], where: { p: number } | { at: number }): Block | null {
  if (!blocks.length) return null;
  let hit = blocks[0];
  for (const b of blocks) {
    if ("p" in where ? b.p > where.p : b.at > where.at) break;
    hit = b;
  }
  return hit;
}

/* ---------- places and links the reader's pages share (kept here: a module without React, used by several route chunks) ---------- */
/** The reader's position store (./lib: loadPositions, savePosition) keeps the verse reached in a chapter of the verse
 *  books under the chapter's key ("BG_2") and the paragraph reached in a prose chapter under "b:<code>/<stem>"; the
 *  place itself is the paragraph's address ("p12"). */
export const prosePosKey = (code: string, stem: string) => `b:${code}/${stem}`;
export function parseProsePosKey(key: string): { code: string; stem: string } | null {
  const m = /^b:([A-Z0-9_]+)\/([A-Z0-9_]+)$/.exec(key);
  return m ? { code: m[1], stem: m[2] } : null;
}
/** "#S03": passage 3 of the source file — the knowledge layer's address of the place a statement was drawn from (it
 *  keeps chunk_index + 1 of the file's `chunks`, as a talk's "#S03" is its third segment). Answers the character of
 *  the file's text where that passage begins: the passage's first 60 characters, looked up in the text. */
export function passageStart(raw: string, chunks: readonly { chunk_index: number; text: string }[] | undefined, n: number): number | null {
  const c = chunks?.find((x) => x.chunk_index + 1 === n);
  if (!c || typeof c.text !== "string") return null;
  const at = raw.indexOf(c.text.trim().slice(0, 60));
  return at < 0 ? null : at;
}
/** The block an address names: "#p12" → paragraph 12 of the file; "#c3456" → the paragraph that holds character 3456
 *  of the file's text (the count of a JavaScript string, as the passages of the search by meaning are located);
 *  "#S03" → the paragraph where passage 3 of the file begins (`passage`: its character place, see passageStart).
 *  Anything else, a paragraph or a character beyond the end of the file, a passage the file does not have: null —
 *  the page then opens as it would without the address. */
export function placeOf(hash: string, blocks: Block[], passage?: (n: number) => number | null): Block | null {
  const m = /^#([pcSs])0*(\d{1,9})$/.exec(hash);
  if (!m || !blocks.length) return null;
  const k = Number(m[2]), last = blocks[blocks.length - 1];
  if (m[1] === "p") return k >= 1 && k <= last.pEnd ? blockAt(blocks, { p: k }) : null;
  const at = m[1] === "c" ? k : passage ? passage(k) : null;
  return at == null || at >= last.end ? null : blockAt(blocks, { at });
}

/** The texts that stand before the chapters of a verse book are kept in the source as a prose "book" of their own
 *  (BG_FRONT_MATTER: the Foreword, Preface and Introduction of Bhagavad-gītā As It Is). Verse book → that prose book
 *  (`code`) and the key of the chapter that follows its last text (`first`). */
export const FRONT_MATTER: Record<string, { code: string; first: string }> = { BG: { code: "BG_FRONT_MATTER", first: "BG_1" } };
/** … and back: the verse book whose chapters follow the texts of this prose book, if it is such front matter. */
export function followedBy(proseCode: string): { book: string; first: string } | undefined {
  const book = Object.keys(FRONT_MATTER).find((b) => FRONT_MATTER[b].code === proseCode);
  return book ? { book, first: FRONT_MATTER[book].first } : undefined;
}
