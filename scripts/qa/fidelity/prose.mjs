#!/usr/bin/env node
/* Fidelity check — prose chapters (roadmap U16). Every file of the prose books in the mirror (402, other_texts/<book>/)
   against what the chapter page /books/:code/:stem prints, word for word.

   What the page prints is the app's own chapter page (ProseChapter in src/features/reader/Prose.tsx, with its parser
   proseText.ts), drawn whole by react-dom/server with the book list (public/index/books.json) and the file in the data
   cache — no parser of the check's own. The text is every block the page marks with `data-p` (the number of the file's
   paragraph the block stands for: the page's own addresses #pN); the page's heading is its <header>.

   The file's side: `full_chapter_text` (the front matter of the Gītā: `full_text`), read as scripts/qa/fidelity/_lib.mjs
   states, and with the mark-up of the source's conversion read as mark-up, not words:
     · ">" at the start of a line (a quoted passage), a line of three or more "-", "*" or "_" (a rule),
     · the pipes of a table row and a row of dashes under its head ("| a | b |", "|---|---|"),
     · backslashes at the end of a line (the mark of a line break).
   The paragraphs (what blank lines separate, counted from 1 — the numbers of the page's addresses) before the first
   block the page prints are the chapter's heading lines: the page prints them as its heading, so each of their words
   must be in the page's <header> (a roman numeral, "V. Practicing Yoga…", counts when the heading prints its value,
   "Chapter 5"). The same for words the page takes off the front of the first paragraph ("Chapter 1 The Perfection of
   Yoga" run into the text). A file that holds only its heading must have every word in the header. Where the page sets
   a speaker's name apart in a block of its own ("Bob:" / "... may find God unattractive") and the reading runs the two
   together, the difference is layout (_lib.mjs, layoutOnly), not a difference of words.

     node scripts/qa/fidelity/prose.mjs [--only=BBD_CH04,POP_CH03] [--limit=N] [--out=report.json] [--show=N]

   One summary line, printed last; exit code 1 on any difference that is not a known fault of the source
   (scripts/qa/fidelity/known.json), 2 when the check could not run. The release runs it (stage "fidelity"). */
import path from "node:path";
import { INDEX, REACT_EXPORTS, Report, STAGE3, appModule, cli, diffWords, find, findAll, invisible, jsonFiles, pageWords, parseHtml, readJSON, readSource, stemOf, textOf, SEP } from "./_lib.mjs";

const opts = cli("prose");
const report = new Report("prose", opts);
const app = await appModule("prose", `${REACT_EXPORTS}
export { ProseChapter } from "@/features/reader/Prose";
`);
const { ProseChapter, createElement: h, renderToStaticMarkup, QueryClient, QueryClientProvider, MemoryRouter, Routes, Route } = app;
const books = readJSON(path.join(INDEX, "books.json"));

/** The mark-up of the source's conversion, read as mark-up (see the head of this file). */
function unmark(text) {
  return text.split(/\r?\n/).map((l) => {
    if (/^\s*[-*_]{3,}\s*$/.test(l)) return "";
    if (/^\s*\|.*\|\s*$/.test(l)) {
      const cells = l.trim().slice(1, -1).split("|");
      return cells.every((c) => /^\s*:?-{2,}:?\s*$/.test(c)) ? "" : cells.join(" ");
    }
    return l.replace(/^\s*>\s?/, "").replace(/[ \t]*\\+[ \t]*$/, "");
  }).join("\n");
}
/** The paragraphs of a file: what blank lines separate, counted from 1 (the page's #pN). */
function paragraphs(raw) {
  return raw.split(/(?:\r?\n){2,}/).filter((t) => /[^ \t\r\n]/.test(t));
}
/** Letters and figures of a text, for "is this word in the heading": case, diacritics and punctuation set aside. */
const folded = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/** A roman numeral of a heading line ("V. Practicing Yoga in the Modern Age") is the chapter's number, which the
 *  page's heading prints in figures ("Chapter 5"): it counts as in the heading when its value is. */
const ROMAN = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
const roman = (w) => (/^[ivxlcdm]+$/.test(w) ? [...w].reduce((s, c, i, a) => s + (ROMAN[c] < (ROMAN[a[i + 1]] ?? 0) ? -ROMAN[c] : ROMAN[c]), 0) : 0);
const missingFrom = (header, s) => folded(s).filter((w) => !header.has(w) && !(roman(w) && header.has(String(roman(w)))));

let files = jsonFiles(path.join(STAGE3, "other_texts"));
if (opts.only) files = files.filter((f) => opts.only.has(stemOf(f)));
if (opts.limit) files = files.slice(0, opts.limit);

const qc = new QueryClient();
for (const file of files) {
  const code = path.basename(path.dirname(file)), stem = stemOf(file);
  let raw, tree;
  try {
    raw = readJSON(file);
    qc.clear();
    qc.setQueryData(["index", "books.json"], books);
    qc.setQueryData(["raw", `other_texts/${code}/${stem}.json`], raw);
    tree = parseHtml(renderToStaticMarkup(h(QueryClientProvider, { client: qc },
      h(MemoryRouter, { initialEntries: [`/books/${code}/${stem}`] }, h(Routes, null, h(Route, { path: "/books/:code/:stem", element: h(ProseChapter) }))))));
  } catch (e) { report.error(stem, `could not be drawn: ${e.message}`); continue; }
  report.items++;
  const text = String(raw.full_chapter_text ?? raw.full_text ?? (Array.isArray(raw.chunks) ? raw.chunks.map((c) => c.text).join("\n\n") : ""));
  const header = find(tree, (n) => n.tag === "header");
  if (!header) { report.error(stem, "the page drew no heading (<header>) — it did not draw the chapter"); continue; }
  const head = new Set(folded(textOf(header)));
  const paras = paragraphs(text);
  const blocks = findAll(tree, (n) => "data-p" in n.attrs);
  if (!blocks.length) {
    // a file that holds only its heading: the page says so, and every word of the file is in its heading
    report.compare(stem, "heading", missingFrom(head, readSource(unmark(text)).join(" ")), []);
    continue;
  }
  const first = parseInt(blocks[0].attrs["data-p"], 10);
  // 1. the heading lines: the paragraphs before the first block, every word of them in the page's heading
  const lead = paras.slice(0, first - 1).join("\n\n");
  const lost = missingFrom(head, readSource(unmark(lead)).join(" "));
  report.compare(stem, "heading", lost, []);
  // 2. the text, word for word; words the page takes off the front of the first paragraph must be in its heading
  let src = readSource(unmark(paras.slice(first - 1).join("\n\n")));
  const page = pageWords(blocks.map((b) => textOf(b, invisible)).join(SEP));
  const front = diffWords(src, page.words)?.[0];
  if (front && front.at === 0 && !front.ins.length && !missingFrom(head, front.del.join(" ")).length) src = src.slice(front.del.length);
  report.compare(stem, "text", src, page.words, { breaks: page.breaks });
}
qc.clear();
report.finish("prose chapter files");
process.exit(process.exitCode ?? 0);
