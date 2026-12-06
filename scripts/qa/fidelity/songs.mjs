#!/usr/bin/env node
/* Fidelity check — songs (roadmap U16). Every song file of the mirror (1,566, songs/SONG_*.json) against what the song
   page /songs/:id prints, word for word, stanza by stanza.

   What the page prints is the app's own song page (SongPage in src/features/songs/SongPage.tsx, with its stanza parser
   parse.ts and its stanza drawing stanza.tsx), drawn whole by react-dom/server with the song file and the songbook's
   lists (public/index/songs/*.json) in the data cache — no parser of the check's own. The reader's settings are those
   of a reader who has everything on: "With the English" and "Word for word". Each stanza is the page's
   <section id="stN">; in it
     · the lyric is the block of lyric lines (the file's own "(Refrain)" and "(ŚB 12.3.51)" lines included);
     · the word for word, the reference translation (without its "Extended translation") and the extended translation,
       and the note are the blocks the page marks `data-cite-label` "stanza N, word for word" / "…, reference
       translation" / "…, note";
     · the page's labels (class "label": "Reference translation · translator unnamed", "Note"), pictures and text for
       screen readers only are not text of the song.
   Not compared, because they are not text of the song file: a lyric or a translation the page shows from a linked verse
   file (the verse check compares those files), the page's messages ("Loading the verse…", "The lyric of this stanza is
   not in the song file…"), and a duplicate entry's stanzas, which the page borrows from the primary version (that file
   is compared on its own page). Title, author and the other fields of the song's profile are not compared.

   The file's side: `full_chapter_text`, with the markdown escapes of the source undone ("\*" is "*": the file means the
   character), read as scripts/qa/fidelity/_lib.mjs states, except that an asterisk is always a character of a song
   text (the page writes every asterisk out). Where the parts of a stanza begin, the format of the file says:
     · a line "Stanza N" begins stanza N (a remark after it, "— [identical text to SONG_…]", is the conversion's);
     · in a stanza, a line that begins "Lyric:" (or "Lyric (remark):"), "Word for word:", "Translation:", "Extended
       translation:" or "Note:" begins that part; the label and its remark are not words of the song;
     · text in a stanza before its first label belongs to no part: the page has nowhere to show it, so it is reported.
   Half-lines of a lyric (the file separates them with wide gaps) are blocks of their own on the page (a flex row:
   _lib.mjs, textOf), so they stay words of their own.

     node scripts/qa/fidelity/songs.mjs [--only=SONG_ABHINNA_MADANA] [--limit=N] [--out=report.json] [--show=N]

   One summary line, printed last; exit code 1 on any difference that is not a known fault of the source
   (scripts/qa/fidelity/known.json), 2 when the check could not run. The release runs it (stage "fidelity"). */
import path from "node:path";
import { INDEX, REACT_EXPORTS, Report, STAGE3, appModule, cli, find, findAll, hasClass, invisible, jsonFiles, pageWords, parseHtml, readJSON, readSource, stemOf, textOf } from "./_lib.mjs";

const opts = cli("songs");
const report = new Report("songs", opts);
const app = await appModule("songs", `${REACT_EXPORTS}
export { default as SongPage } from "@/features/songs/SongPage";
export { useSongPrefs } from "@/features/songs/lib";
`);
const { SongPage, useSongPrefs, createElement: h, renderToStaticMarkup, QueryClient, QueryClientProvider, MemoryRouter, Routes, Route } = app;

/* The reader's settings: the page reads them through zustand, whose snapshot on the server is the store's initial
   state; that state is set to "everything on" before any page is drawn. */
Object.assign(useSongPrefs.getInitialState(), { view: "both", wfw: true });

const lists = Object.fromEntries([["index", "index.json"], ["books", "books.json"], ["moods", "moods.json"], ["ragas", "ragas.json"], ["canon", "canon.json"], ["verse-authority", "verse_authority.json"]]
  .map(([key, file]) => [key, readJSON(path.join(INDEX, "songs", file))]));

const PARTS = ["lyric", "word for word", "translation", "extended translation", "note"];
const LABEL = /^(Lyric|Word for word|Translation|Extended translation|Note)(?:\s*\([^)\n]*\))?:[ \t]*(.*)$/;
/** The parts of each stanza of a song file, where the file's format says they begin (see the head of this file). */
function stanzasOf(text, id) {
  const out = new Map();
  let cur = null, part = null;
  for (const line of String(text ?? "").replace(/\\(.)/g, "$1").split(/\r?\n/)) {
    const head = /^Stanza (\d+)\b/.exec(line);
    if (head) {
      const n = Number(head[1]);
      if (out.has(n)) report.error(id, `the file has stanza ${n} twice`);
      cur = { before: [], ...Object.fromEntries(PARTS.map((p) => [p, []])) };
      out.set(n, cur); part = "before";
      continue;
    }
    if (!cur) { if (line.trim()) report.error(id, "the file has text before its first stanza"); continue; }
    const m = LABEL.exec(line);
    if (m) { part = m[1].toLowerCase(); cur[part].push(m[2]); continue; }
    cur[part].push(line);
  }
  return out;
}

const chrome = (x) => invisible(x) || hasClass(x, "label");
const cited = (sec, label) => find(sec, (x) => x.attrs["data-cite-label"] === label);
const none = { words: [], breaks: new Set() };
const pageOf = (node, skip = chrome) => (node ? pageWords(textOf(node, skip)) : none);

let files = jsonFiles(path.join(STAGE3, "songs"));
if (opts.only) files = files.filter((f) => opts.only.has(stemOf(f)));
if (opts.limit) files = files.slice(0, opts.limit);

const qc = new QueryClient();
for (const file of files) {
  const id = stemOf(file);
  let raw, tree;
  try {
    raw = readJSON(file);
    qc.clear();
    qc.setQueryData(["songs", `raw:${id}`], raw);
    for (const [key, data] of Object.entries(lists)) qc.setQueryData(["songs", key], data);
    tree = parseHtml(renderToStaticMarkup(h(QueryClientProvider, { client: qc },
      h(MemoryRouter, { initialEntries: [`/songs/${encodeURIComponent(id)}`] }, h(Routes, null, h(Route, { path: "/songs/:id", element: h(SongPage) }))))));
  } catch (e) { report.error(id, `could not be drawn: ${e.message}`); continue; }
  report.items++;
  const stanzas = stanzasOf(raw.full_chapter_text, id);
  const sections = new Map(findAll(tree, (x) => x.tag === "section" && /^st\d+$/.test(x.attrs.id ?? "")).map((x) => [Number(x.attrs.id.slice(2)), x]));
  for (const n of sections.keys()) if (!stanzas.has(n)) report.error(id, `the page draws stanza ${n}, which the file does not have`);
  for (const [n, st] of stanzas) {
    const src = Object.fromEntries(Object.entries(st).map(([p, lines]) => [p, readSource(lines.join("\n"), { stars: false })]));
    const has = (p) => src[p].length > 0;
    const sec = sections.get(n);
    if (src.before.length) report.compare(id, `st${n} text before its first label`, src.before, []);
    if (!sec) {
      for (const p of PARTS) if (has(p)) report.compare(id, `st${n} ${p}`, src[p], []);
      continue;
    }
    const page = {};
    // the lyric block — only where the stanza has a lyric of its own (else the page shows the linked verse's)
    if (has("lyric")) page.lyric = pageOf(find(sec, (x) => x.tag === "div" && hasClass(x, "font-serif") && hasClass(x, "italic")));
    page["word for word"] = pageOf(cited(sec, `stanza ${n}, word for word`));
    const own = cited(sec, `stanza ${n}, reference translation`);
    const prose = own && find(own, (x) => hasClass(x, "prose-reading"));
    const ext = prose && find(prose, (x) => hasClass(x, "border-l-2"));
    page.translation = pageOf(prose, (x) => chrome(x) || x === ext);
    page["extended translation"] = pageOf(ext);
    page.note = pageOf(cited(sec, `stanza ${n}, note`));
    for (const p of PARTS) {
      if (!page[p] || (!has(p) && !page[p].words.length)) continue;
      report.compare(id, `st${n} ${p}`, src[p], page[p].words, { breaks: page[p].breaks });
    }
  }
}
qc.clear();
report.finish("song files");
process.exit(process.exitCode ?? 0);
