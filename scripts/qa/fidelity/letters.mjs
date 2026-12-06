#!/usr/bin/env node
/* Fidelity check — letters (roadmap U16). Every letter file of the mirror (6,582) against what the letter page
   /letters/:id prints, word for word.

   What the page prints is the app's own letter page (src/features/letters/LetterPage.tsx, with its parser
   letterText.ts), drawn whole by react-dom/server with the letter in the data cache — no parser of the check's own.
   The letter's text is the page's block marked `data-letter-text`; what the page adds inside it (the addressee line
   and the postal address taken from the file's fields, the word "Postscript") is marked `data-added` by the page and is
   not the letter's text. (The letter list is given empty: the heading, the rail and the neighbours are not text of
   the letter, and the text block does not depend on them.)

   The file's side: `body_text`, then `postscript`, read as scripts/qa/fidelity/_lib.mjs states (white space is layout,
   link code → label; a letter's asterisks are signs of its notes and stay characters, only "**…**" within a line is
   a mark — `stars: "notes"`, finding A12-10).
   The page sets the parts of a letter apart (body, closing, signature, typist's reference, postscript); where the file
   runs two of them together without a space ("Hope you are wellYours affectionately,"), the page's own block boundary
   between them is layout, not a change of the text (_lib.mjs, layoutOnly). The page never joins what the file separates.

     node scripts/qa/fidelity/letters.mjs [--only=LTR_19700610_ISHAN_001] [--limit=N] [--out=report.json] [--show=N]

   One summary line, printed last; exit code 1 on any difference that is not a known fault of the source
   (scripts/qa/fidelity/known.json), 2 when the check could not run. The release runs it (stage "fidelity"). */
import path from "node:path";
import { REACT_EXPORTS, Report, STAGE3, appModule, cli, find, invisible, jsonFiles, pageWords, parseHtml, readJSON, readSource, stemOf, textOf } from "./_lib.mjs";

const opts = cli("letters");
const report = new Report("letters", opts);
const app = await appModule("letters", `${REACT_EXPORTS}
export { default as LetterPage } from "@/features/letters/LetterPage";
`);
const { LetterPage, createElement: h, renderToStaticMarkup, QueryClient, QueryClientProvider, MemoryRouter, Routes, Route } = app;

const added = (n) => invisible(n) || "data-added" in n.attrs;

let files = jsonFiles(path.join(STAGE3, "letters"));
if (opts.only) files = files.filter((f) => opts.only.has(stemOf(f)));
if (opts.limit) files = files.slice(0, opts.limit);

const qc = new QueryClient();
for (const file of files) {
  const id = stemOf(file);
  let raw, tree;
  try {
    raw = readJSON(file);
    qc.clear();
    qc.setQueryData(["raw", `letters/${id}.json`], raw);
    qc.setQueryData(["index", "letters.json"], []);
    tree = parseHtml(renderToStaticMarkup(h(QueryClientProvider, { client: qc },
      h(MemoryRouter, { initialEntries: [`/letters/${encodeURIComponent(id)}`] }, h(Routes, null, h(Route, { path: "/letters/:id", element: h(LetterPage) }))))));
  } catch (e) { report.error(id, `could not be drawn: ${e.message}`); continue; }
  report.items++;
  const box = find(tree, (n) => "data-letter-text" in n.attrs);
  if (!box) { report.error(id, "the page drew no letter text (no [data-letter-text] block)"); continue; }
  const src = [raw.body_text ?? "", raw.postscript ?? ""].filter((t) => t.trim()).join("\n\n");
  const page = pageWords(textOf(box, added));
  report.compare(id, "text", readSource(src, { stars: "notes" }), page.words, { breaks: page.breaks });
}
qc.clear();
report.finish("letter files");
process.exit(process.exitCode ?? 0);
