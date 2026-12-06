#!/usr/bin/env node
/* Fidelity check — verses (roadmap U16). Every verse file of the mirror (20,301: Bhagavad-gītā, Śrīmad-Bhāgavatam,
   Caitanya-caritāmṛta, Īśopaniṣad, Nectar of Instruction), its five texts word for word against what the verse page
   prints: the original script, the transliteration, the word-for-word, the translation and the purport.

   What the page prints is what the app's own <VerseLayers> (src/features/reader/VerseLayers.tsx — the component the
   verse page /verse/:id draws its text with, in "study" mode with every layer on) renders for the file: no parser
   or renderer of the check's own. Its parts are found by the page's own landmarks (the script block marked lang="sa" or
   "bn", the transliteration marked lang="sa-Latn", the sections "Word-for-word", "Translation", "Purport"); the
   interface inside them — a section's label (class "label"), the copy-link buttons of a paragraph ("no-print") —
   is not text.

   The file's side is read as scripts/qa/fidelity/_lib.mjs states (link code → its label, emphasis marks are not words,
   white space is layout). In the word-for-word and the translation every asterisk is a mark of emphasis (that is the
   convention of these fields; a mark whose partner is missing in the file emphasises nothing and is not printed); in a
   purport an asterisk without a partner in its line is a character — the footnote marks of the Śrīmad-Bhāgavatam
   ("…before the material creation.*" and the note "* Śrīpāda Śaṅkarācārya …"). A purport is compared paragraph by
   paragraph.

     node scripts/qa/fidelity/verses.mjs [--only=BG_2_13,SB_1_01_001] [--limit=N] [--out=report.json] [--show=N]

   One summary line, printed last; exit code 1 on any difference that is not a known fault of the source
   (scripts/qa/fidelity/known.json), 2 when the check could not run. The release runs it (stage "fidelity"). */
import path from "node:path";
import { REACT_EXPORTS, Report, STAGE3, appModule, cli, find, findAll, hasClass, invisible, jsonFiles, parseHtml, readJSON, readPage, readSource, stemOf, textOf } from "./_lib.mjs";

const opts = cli("verses");
const report = new Report("verses", opts);
const app = await appModule("verses", `${REACT_EXPORTS}
export { VerseLayers } from "@/features/reader/VerseLayers";
`);
const { VerseLayers, createElement: h, renderToStaticMarkup, QueryClient, QueryClientProvider, MemoryRouter } = app;
const qc = new QueryClient();

/** interface inside a text block: labels, controls marked "not for print", anything hidden */
const chrome = (n) => invisible(n) || hasClass(n, "label") || hasClass(n, "no-print");
const section = (root, name) => find(root, (n) => n.tag === "section" && n.attrs["aria-label"] === name);

let files = jsonFiles(path.join(STAGE3, "verses"));
if (opts.only) files = files.filter((f) => opts.only.has(stemOf(f)));
if (opts.limit) files = files.slice(0, opts.limit);

for (const file of files) {
  const id = stemOf(file);
  let v, tree;
  try {
    v = readJSON(file);
    tree = parseHtml(renderToStaticMarkup(h(QueryClientProvider, { client: qc }, h(MemoryRouter, null, h(VerseLayers, { verse: v, id, mode: "study", anchors: true })))));
  } catch (e) { report.error(id, `could not be drawn: ${e.message}`); continue; }
  report.items++;
  const top = tree.children.find((c) => typeof c === "object");
  const kids = (top?.children ?? []).filter((c) => typeof c === "object");

  // 1. the original script (Devanāgarī; Bengali in the Caitanya-caritāmṛta)
  const script = (v.verse_text_devanagari ?? "").trim();
  if (script) report.compare(id, "script", readSource(script), readPage(textOf(kids.find((c) => c.attrs.lang === "sa" || c.attrs.lang === "bn") ?? { children: [] }, chrome)));

  // 2. the transliteration
  const iast = (v.verse_text_iast || v.verse_text || "").trim();
  if (iast) report.compare(id, "transliteration", readSource(iast), readPage(textOf(kids.find((c) => c.attrs.lang === "sa-Latn") ?? { children: [] }, chrome)));

  // 3. word for word
  const syn = (v.synonyms_text ?? "").trim();
  if (syn) report.compare(id, "word-for-word", readSource(syn, { stars: "all" }), readPage(textOf(section(tree, "Word-for-word") ?? { children: [] }, chrome)));
  else if (v.synonyms && Object.keys(v.synonyms).length) report.note(`${id}: no synonyms_text — the page draws the file's list of pairs (not compared)`);

  // 4. the translation
  const tr = (v.translation ?? "").trim();
  if (tr) report.compare(id, "translation", readSource(tr, { stars: "all" }), readPage(textOf(section(tree, "Translation") ?? { children: [] }, chrome)));

  // 5. the purport, paragraph by paragraph (the page gives each paragraph its address #pN)
  const paras = v.purport_paragraphs?.length ? v.purport_paragraphs.map((p) => p.text ?? "")
    : (v.purport_full ?? "").trim() ? v.purport_full.split(/\n{2,}/) : [];
  const shown = paras.filter((t) => t.trim());
  if (shown.length) {
    const sec = section(tree, "Purport");
    const blocks = sec ? findAll(sec, (n) => /^p\d+$/.test(n.attrs.id ?? "")) : [];
    if (blocks.length === paras.length) paras.forEach((t, i) => report.compare(id, `purport ¶${i + 1}`, readSource(t), readPage(textOf(blocks[i], chrome))));
    else report.compare(id, "purport", readSource(paras.join("\n\n")), readPage(sec ? textOf(sec, chrome) : ""));
  }
}
report.finish("verse files");
process.exit(process.exitCode ?? 0);
