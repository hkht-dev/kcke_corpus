#!/usr/bin/env node
/**
 * Static full-text search index for Vāṇī Atlas (Pagefind, Node API).
 *
 *   node scripts/build_search.mjs            # full build → public/pagefind
 *   LIMIT=200 node scripts/build_search.mjs  # quick sample build (first N files of each collection)
 *   LECTURES=lecture node scripts/…          # one record per lecture instead of per segment
 *   OUT=/tmp/pf node scripts/…               # write somewhere else
 *   TABLE_ONLY=1 node scripts/…              # no indexing: write vani-table.json again for the bundle that is in OUT
 *
 * MEMORY: the Pagefind program keeps the whole index in memory until the bundle is written. For the full corpus
 * (52,624 records, 118 M characters) that is several gigabytes — the figure of the last run stands in
 * vani-refs.json ("memory") and in docs/SEARCH_NOTES.md. On a machine with less, the system stops the program; this
 * script then says so and leaves the old bundle in place.
 *
 * Reads ONLY the untouched mirror in public/corpus/stage3 and writes:
 *   public/pagefind/**            the Pagefind bundle (pagefind.js, wasm, index/, fragment/, filter/ …)
 *   public/pagefind/vani-refs.json  tiny companion file used by the UI: every verse file that exists
 *                                   (so "bg 1.17" resolves to the BG_1_16 range file), prose-book titles, build stats.
 *   public/pagefind/vani-table.json the record table of the search page: the id Pagefind gave every record, in the
 *                                   order of the list below, with what the page filters, counts and sorts by (kind,
 *                                   book, songbook, author, collection, category, date, place, the passages of each
 *                                   talk), and the first word of every index chunk. With it the page counts and
 *                                   filters by itself, at once and exactly.
 *
 * Records
 *   verse    /verse/{id}                 IAST + translation + purport     filters kind=Verse,  book
 *   letter   /letters/{id}               body (+ postscript)              filters kind=Letter, year
 *   chapter  /books/{code}/{stem}        full chapter text                filters kind=Book,   book
 *   talk     /lectures/{id}#S{NN}        one record per segment           filters kind=Talk,   collection, category, year
 *   song     /songs/{id}                 title, also-known-as, author, songbook, lyrics (IAST) + translation, weighted;
 *                                        stanzas carry ids st1… so a hit can open at the stanza   filters kind=Song, book, author
 *
 *   public/pagefind/vani-songs.json      [id, title, first line, author, also-known-as…] for the ⌘K palette
 *   public/pagefind/vani-to.json         every recipient of each letter (slugs of the people pages, from
 *                                        public/index/letters.json), in the table's letter order — for ?to=<slug>
 *
 * WORKERS=3 (default) caps the threads of the Pagefind binary; IN_FLIGHT=48 is the request queue depth.
 */
import { createIndex, close } from "pagefind";
import childProcess from "node:child_process";
import fs from "node:fs/promises";
import { existsSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "public/corpus/stage3");
const OUT = path.resolve(ROOT, process.env.OUT ?? "public/pagefind");
const LIMIT = process.env.LIMIT ? parseInt(process.env.LIMIT, 10) : Infinity;
const PER_LECTURE = process.env.LECTURES === "lecture";
/** TABLE_ONLY=1: index nothing; read the bundle that is in OUT and write its record table again. */
const TABLE_ONLY = process.env.TABLE_ONLY === "1";
/** FOLD=1 appends a diacritic-folded copy of every word that carries diacritics (only needed if Pagefind does not fold). */
const APPEND_FOLDED = process.env.FOLD === "1";
/** Thread budget handed to the Pagefind binary (it inherits this environment). */
const WORKERS = Math.max(1, parseInt(process.env.WORKERS ?? "3", 10) || 3);
/**
 * Records in flight between this process and the binary. This is queue depth, not CPU: the binary works them off on
 * its WORKERS threads. A deep queue matters on a busy machine, where every round trip waits for the scheduler
 * (3 in flight indexed 66 records/s under load 60; 48 in flight is limited by CPU instead).
 */
const CONCURRENCY = Math.max(1, parseInt(process.env.IN_FLIGHT ?? "48", 10) || 48);
process.env.RAYON_NUM_THREADS ??= String(WORKERS);
process.env.TOKIO_WORKER_THREADS ??= String(WORKERS);

const t0 = Date.now();
const secs = () => ((Date.now() - t0) / 1000).toFixed(1) + "s";
const log = (...a) => console.log(`[search ${secs()}]`, ...a);

/* ---------- the Pagefind program: watched, and its memory measured ---------- */
/**
 * The pagefind package starts its program as a child process and waits for answers. When the system stops that
 * program (out of memory while the bundle is written — review finding A10c-07) no answer ever comes and Node used to
 * end with "unsettled top-level await", exit code 13, and no word of explanation. So the start is watched here:
 * when the program ends before this script is done, the script says what happened and stops with exit code 1.
 */
const GB = 1024 ** 3;
const gb = (bytes) => (bytes / GB).toFixed(1) + " GB";
const watch = { stage: "starting", done: false, pid: 0, peak: 0, timer: null };
/** "11.2 GB free" — and the limit, where the system allows this group of processes less than the machine has. */
function memoryNow() {
  const limit = typeof process.constrainedMemory === "function" ? process.constrainedMemory() : 0;
  return `${gb(os.freemem())} free` + (limit > 0 && limit < os.totalmem() ? ` (this group of processes may use ${gb(limit)} in all)` : "");
}
function readPeak() {
  // Linux: the high-water mark of the program's memory; elsewhere the figure is simply not there
  try { const m = /^VmHWM:\s+(\d+) kB/m.exec(readFileSync(`/proc/${watch.pid}/status`, "utf8")); if (m) watch.peak = Math.max(watch.peak, Number(m[1]) * 1024); } catch { /* not Linux, or already gone */ }
}
const spawnReal = childProcess.spawn;
childProcess.spawn = function (command, args, ...rest) {
  const child = spawnReal.call(this, command, args, ...rest);
  if (Array.isArray(args) && args.includes("--service")) {
    watch.pid = child.pid ?? 0;
    watch.timer = setInterval(readPeak, 1000);
    watch.timer.unref();
    child.on("exit", (code, signal) => {
      clearInterval(watch.timer);
      if (watch.done) return;
      console.error([
        "",
        `[search] STOPPED: the Pagefind program ended while ${watch.stage} (${signal ? `signal ${signal}` : `exit code ${code}`}).`,
        signal === "SIGKILL" || code === 137
          ? "[search] It was stopped from outside — almost always because the machine ran out of memory."
          : "[search] It did not finish its work; the lines above (if any) are its own message.",
        `[search] Memory: the program had reached ${watch.peak ? gb(watch.peak) : "an unknown amount"}; this machine now: ${memoryNow()}; a full build needs about ${NEED_TEXT}.`,
        `[search] Nothing was changed: the bundle in ${path.relative(ROOT, OUT) || OUT} is the old one. Run again on a machine with more memory.`,
      ].join("\n"));
      try { rmSync(`${OUT}.tmp`, { recursive: true, force: true }); } catch { /* nothing half-written is left behind */ }
      process.exit(1);
    });
  }
  return child;
};
/** What the last full build needed, read from the bundle it wrote (the figure for the present corpus: docs/SEARCH_NOTES.md). */
let lastPeak = 0;
try { lastPeak = JSON.parse(readFileSync(path.join(OUT, "vani-refs.json"), "utf8")).memory?.pagefindPeakBytes ?? 0; } catch { /* no bundle yet */ }
const NEED_TEXT = lastPeak ? `${gb(lastPeak)} (measured at the last build)` : "7 GB (see docs/SEARCH_NOTES.md)";

/* ---------- text helpers ---------- */
const chr = String.fromCodePoint;
/** Characters without width that only cut a word in two for the index: zero-width space, word joiner, byte order mark, soft hyphen. */
const INVISIBLE = new RegExp(`[${chr(0x200b)}${chr(0x2060)}${chr(0xfeff)}${chr(0xad)}]`, "g");
const NBSP = new RegExp(chr(0xa0), "g");
/**
 * The link markup the source's conversion left in the text: "[[bg/11/39|(Bg. 11.39)]]" (1,697 times) and
 * "[[sb/2/3/19|[SB 2.3.19] ]]" (1,524 times), in 1,550 verse files and 88 book chapters. Only the label is text.
 * A path has no space in it ("bg/11/39", twice "Bhāg./2/3/10"), so the "[[Someone may say …" of 18 talk passages —
 * words of the transcript — is not touched.
 */
const WIKI = /\[\[[^\s\][|]+\|\s*((?:[^\][]|\[[^\][]*\])*?)\]*\s*\]\]/g;
/** What is left of a link whose other end the source lost: the opening (one case, a link inside a link) and the
 *  closing "]]" right after a label — "(Bg. 15.15)]]", "[SB 4.30.20] ]]" (three cases). */
const WIKI_OPEN = /\[\[[^\s\][|]+\|/g;
const WIKI_CLOSE = /(\([^()\n]{2,40}\)|\[[^\][\n]{2,40}\])\s?\]\](?!\])/g;
/** "[Kṛṣṇa Book](https://…)" → its label. */
const MD_LINK = /\[([^\][]+)\]\(https?:\/\/[^)\s]+\)/g;
/**
 * The text that goes into the index: the words of the source, without its markup, so that an excerpt reads as the
 * page does (review finding A4a-31; counted over the whole stage 3 mirror, see docs/SEARCH_NOTES.md):
 *   *italic* and **bold** stars · [[path|label]] links · "> " before a quoted line (2,214 lines in 96 book chapters) ·
 *   "## " before a heading · lines that are only a rule (---, ___) · the "|" of a table · "\\" used as a line break ·
 *   <br> and <span …> of 21 Hindi talk passages · the "===" around "HINDI TRANSCRIPTION" · __NOTOC__ · characters
 *   without width · no-break spaces.
 * No word is dropped, added or moved.
 */
function plain(s) {
  let t = String(s ?? "");
  if (!t) return "";
  if (t.includes("[[")) t = t.replace(WIKI, "$1").replace(WIKI, "$1").replace(WIKI_OPEN, "");
  if (t.includes("]]")) t = t.replace(WIKI_CLOSE, "$1");
  if (t.includes("](")) t = t.replace(MD_LINK, "$1");
  if (t.includes("<")) t = t.replace(/<br\s*\/?>\n?/gi, "\n").replace(/<\/?(?:span|p|div|i|b|u|em|strong|sup|sub|font)(?:\s[^<>\n]*)?>/gi, "");
  if (t.includes("\\")) t = t.replace(/[ \t]*\\{2,}[ \t]*/g, "\n").replace(/\\(?![A-Za-z0-9])/g, "");
  if (t.includes("===")) t = t.replace(/[ \t]*={3,}[ \t]*/g, "\n");
  if (t.includes("__")) t = t.replace(/__[A-Z]{3,}__/g, "");
  t = t
    .replace(INVISIBLE, "").replace(NBSP, " ")
    .replace(/\*+/g, "")
    .replace(/^[ \t]*>+[ \t]?/gm, "")
    .replace(/^#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]*\|?(?:[ \t]*:?-{3,}:?[ \t]*\|)+[ \t]*$/gm, "")
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => row.split("|").map((c) => c.trim()).filter(Boolean).join(" · "))
    .replace(/^[ \t]*(?:-{3,}|_{3,})[ \t]*$/gm, "");
  return t.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
const foldStr = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Unique diacritic-bearing words of a text, folded ("kṛṣṇa" → "krsna"). */
function foldedWords(text) {
  const seen = new Set();
  for (const w of text.match(/[\p{L}\p{M}'’-]*[^\u0000-\u007f][\p{L}\p{M}'’-]*/gu) ?? []) {
    const f = foldStr(w).toLowerCase();
    if (f !== w.toLowerCase() && /^[a-z'’-]+$/.test(f)) seen.add(f);
  }
  return [...seen];
}
const withFold = (content) => {
  if (!APPEND_FOLDED) return content;
  const extra = foldedWords(content);
  return extra.length ? `${content}\n\n${extra.join(" ")}` : content;
};
const num = (s) => String(parseInt(s, 10));
const LILA = { ADI: "Ādi", MADHYA: "Madhya", ANTYA: "Antya" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const niceDate = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!m) return String(y);
  return `${d ? d + " " : ""}${MONTHS[m - 1]} ${y}`;
};
/** "Bg. 2.13", "SB 1.2.6", "Cc. Madhya 20.108", "Īśo 2", with an en-dash range when the file covers several verses. */
function verseTitle(id, end) {
  const p = id.split("_");
  const tail = end ? `–${end}` : "";
  switch (p[0]) {
    case "BG": return `Bg. ${num(p[1])}.${num(p[2])}${tail}`;
    case "SB": return `SB ${num(p[1])}.${num(p[2])}.${num(p[3])}${tail}`;
    case "CC": return `Cc. ${LILA[p[1]] ?? p[1]} ${num(p[2])}.${num(p[3])}${tail}`;
    case "ISO": return num(p[1]) === "0" ? "Īśo Invocation" : `Īśo ${num(p[1])}${tail}`;
    case "NOI": return `NoI ${num(p[1])}${tail}`;
    default: return id;
  }
}

/* ---------- file walking ---------- */
async function listJson(dir) {
  if (!existsSync(dir)) return [];
  return (await fs.readdir(dir)).filter((f) => f.endsWith(".json")).sort().slice(0, LIMIT).map((f) => path.join(dir, f));
}
async function subdirs(dir) {
  if (!existsSync(dir)) return [];
  return (await fs.readdir(dir, { withFileTypes: true })).filter((e) => e.isDirectory() && !e.name.startsWith("_")).map((e) => e.name).sort();
}
async function pool(items, worker) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (i < items.length) { const at = i++; await worker(items[at], at); }
  }));
}
const readJson = async (file) => JSON.parse(await fs.readFile(file, "utf8"));

/* ---------- build ---------- */
/** MAX_FRAGMENTS caps the number of fragment files: above it Pagefind packs several records into one shared file. */
const MAX_FRAGMENTS = process.env.MAX_FRAGMENTS === "0" ? undefined : parseInt(process.env.MAX_FRAGMENTS ?? "12000", 10);
let index = null;
if (TABLE_ONLY) {
  if (!existsSync(path.join(OUT, "pagefind-entry.json"))) { console.error(`[search] TABLE_ONLY: there is no bundle in ${OUT}`); process.exit(1); }
  log(`TABLE_ONLY: reading the sources and the bundle in ${path.relative(ROOT, OUT) || OUT}; nothing is indexed`);
} else {
  if (LIMIT === Infinity) log(`memory: a full build needs about ${NEED_TEXT}; this machine: ${memoryNow()}`);
  const made = await createIndex({ forceLanguage: "en", ...(MAX_FRAGMENTS ? { maxFragments: MAX_FRAGMENTS } : {}) });
  if (!made.index) { console.error("Could not start Pagefind:", made.errors); process.exit(1); }
  index = made.index;
  watch.stage = "indexing the records";
}

const counts = { verses: 0, letters: 0, chapters: 0, lectures: 0, segments: 0, songs: 0, records: 0, chars: 0 };
const failures = [];
async function add(rec) {
  const content = withFold(rec.content);
  counts.records++; counts.chars += content.length;
  if (!index) return;
  const r = await index.addCustomRecord({ language: "en", ...rec, content });
  if (r.errors?.length) failures.push([rec.url, r.errors.join("; ")]);
}

/* the record table ----------------------------------------------------------- */
/**
 * What the search page needs to know of every record without asking Pagefind for it (vani-table.json). Rows are
 * collected per source file and kept in the order of the sorted file lists, whatever order the records were sent in:
 * verses (book after book), letters, book chapters (book after book), talks (collection after collection, each talk
 * with its passages in order), songs.
 */
const table = { verses: [], letters: [], chapters: [], talks: [], songs: [] };
/** A list of values, each stored once: { list, at(value) → its number }. */
function column() {
  const list = []; const seen = new Map();
  return { list, at(v) { if (v == null || v === "") return -1; let i = seen.get(v); if (i === undefined) { i = list.length; list.push(v); seen.set(v, i); } return i; } };
}

/* verses ------------------------------------------------------------------ */
/** division lookup key ("BG:2", "SB:1:2", "CC:MADHYA:20", "ISO", "NOI") → { p: file-stem prefix, w: zero-pad width, v: [[from, to, grouped?]] } */
const divisions = {};
function noteVerse(id, endNum) {
  const p = id.split("_");
  const last = p[p.length - 1];
  const start = parseInt(last, 10);
  const prefix = p.slice(0, -1).join("_");
  const key = p[0] === "ISO" || p[0] === "NOI" ? p[0] : [p[0], ...p.slice(1, -1).map((x) => (/^\d+$/.test(x) ? num(x) : x))].join(":");
  const d = (divisions[key] ??= { p: prefix, w: last.length, list: [] });
  d.list.push([start, endNum && endNum > start ? endNum : start]);
}
log("verses…");
for (const book of await subdirs(path.join(SRC, "verses"))) {
  const files = await listJson(path.join(SRC, "verses", book));
  const rows = new Array(files.length);
  await pool(files, async (file, at) => {
    const v = await readJson(file);
    const id = path.basename(file, ".json");
    // a file may cover a verse group: verse_num_end 29 for SB_1_02_028 (SB, CC), source_unit_id BG_1_16_18 for BG_1_16 (BG)
    let end = null;
    const startNum = parseInt(id.slice(id.lastIndexOf("_") + 1), 10);
    if (Number.isInteger(v.verse_num_end) && v.verse_num_end > startNum) end = v.verse_num_end;
    else if (typeof v.source_unit_id === "string" && v.source_unit_id !== id && v.source_unit_id.startsWith(id + "_")) {
      const e = parseInt(v.source_unit_id.slice(id.length + 1), 10);
      if (Number.isFinite(e) && e > startNum) end = e;
    }
    noteVerse(id, end);
    const purport = v.purport_full || (v.purport_paragraphs ?? []).map((p) => p.text).join("\n\n");
    const content = [v.verse_text_iast || v.verse_text, v.translation, purport].map(plain).filter(Boolean).join("\n\n");
    const meta = { title: verseTitle(id, end), kind: "Verse", book };
    if (v.chapter_title) meta.sub = plain(v.chapter_title);
    rows[at] = { url: `/verse/${id}`, book };
    await add({ url: `/verse/${id}`, content, meta, filters: { kind: ["Verse"], book: [book] } });
    counts.verses++;
  });
  table.verses.push(...rows);
  log(`  ${book}: ${files.length}`);
}

/* letters ----------------------------------------------------------------- */
log("letters…");
{
  const files = await listJson(path.join(SRC, "letters"));
  const rows = new Array(files.length);
  await pool(files, async (file, at) => {
    const l = await readJson(file);
    const id = path.basename(file, ".json");
    const m = l.metadata ?? {};
    const to = (m.recipient_name ?? "").trim() || "Unknown recipient";
    const date = m.date_written || "";
    const year = /^\d{4}/.test(date) ? date.slice(0, 4) : "Undated";
    const head = `To ${to}${m.place_written ? `, from ${m.place_written}` : ""}${date ? `, ${niceDate(date)}` : ""}.`;
    const content = [head, plain(l.body_text), l.postscript ? plain(l.postscript) : ""].filter(Boolean).join("\n\n");
    const meta = { title: `Letter to ${to}`, kind: "Letter" };
    if (date) meta.date = date;
    if (m.place_written) meta.place = m.place_written;
    const rec = { url: `/letters/${id}`, content, meta, filters: { kind: ["Letter"], year: [year] } };
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) rec.sort = { date };
    // the place exactly as the file writes it: the page finds the place it belongs to in the places index
    rows[at] = { url: rec.url, date, place: typeof m.place_written === "string" ? m.place_written : "" };
    await add(rec);
    counts.letters++;
  });
  table.letters.push(...rows);
  log(`  letters: ${files.length}`);
}

/* prose book chapters ------------------------------------------------------ */
log("prose chapters…");
const proseBooks = {};
for (const code of await subdirs(path.join(SRC, "other_texts"))) {
  const files = await listJson(path.join(SRC, "other_texts", code));
  const rows = new Array(files.length);
  await pool(files, async (file, at) => {
    const c = await readJson(file);
    const stem = path.basename(file, ".json");
    proseBooks[code] ??= c.book_title || code;
    const text = plain(c.full_chapter_text || (c.chunks ?? []).map((k) => k.text).join("\n\n"));
    const title = plain(c.chapter_title) || stem;
    const meta = { title, kind: "Book", book: code, sub: c.book_title || code };
    rows[at] = { url: `/books/${code}/${stem}`, book: code };
    await add({ url: `/books/${code}/${stem}`, content: text, meta, filters: { kind: ["Book"], book: [code] } });
    counts.chapters++;
  });
  table.chapters.push(...rows);
}
log(`  chapters: ${counts.chapters} in ${Object.keys(proseBooks).length} books`);

/* lectures & conversations --------------------------------------------------- */
log(`talks (${PER_LECTURE ? "one record per lecture" : "one record per segment"})…`);
for (const folder of await subdirs(path.join(SRC, "lectures"))) {
  const collection = folder.replace(/_v\d+$/, "");
  const files = await listJson(path.join(SRC, "lectures", folder));
  const rows = new Array(files.length);
  await pool(files, async (file, at) => {
    const l = await readJson(file);
    const id = path.basename(file, ".json");
    const date = l.date_iso || "";
    const meta = { title: plain(l.lecture_title) || id, kind: "Talk", collection };
    if (date) meta.date = date;
    if (l.location) meta.place = l.location;
    if (l.lecture_category_type) meta.category = l.lecture_category_type;
    const filters = { kind: ["Talk"], collection: [collection], year: [/^\d{4}/.test(date) ? date.slice(0, 4) : "Undated"] };
    if (l.lecture_category_type) filters.category = [l.lecture_category_type];
    const sort = /^\d{4}-\d{2}-\d{2}$/.test(date) ? { date } : undefined;
    const segs = (l.segments ?? []).filter((s) => (s.normalized_text ?? s.text ?? "").trim());
    const segText = (s) => plain(s.normalized_text ?? s.text);
    const segUrl = (s) => `/lectures/${id}#S${String(s.segment_index).padStart(2, "0")}`;
    rows[at] = {
      urls: PER_LECTURE ? [`/lectures/${id}`] : segs.map(segUrl), date, coll: collection,
      cat: l.lecture_category_type || "", place: typeof l.location === "string" ? l.location : "",
    };
    if (PER_LECTURE) {
      await add({ url: `/lectures/${id}`, content: segs.map(segText).join("\n\n"), meta, filters, ...(sort ? { sort } : {}) });
    } else {
      for (const s of segs) {
        await add({
          url: segUrl(s), content: segText(s),
          meta: { ...meta, seg: String(s.segment_index), segs: String(s.total_segments ?? segs.length) },
          filters, ...(sort ? { sort } : {}),
        });
        counts.segments++;
      }
    }
    counts.lectures++;
  });
  table.talks.push(...rows);
  log(`  ${folder}: ${files.length}`);
}

/* songs ---------------------------------------------------------------------- */
/**
 * One record per song, added as a small HTML document so that fields can be weighted:
 * title 5 · also-known-as / subtitle / Devanagari title 3 · author 2 · lyrics 2 · songbook 1.5 · translation 1.
 * Word-for-word glosses and editorial notes are left out. Every stanza's lyric is <p id="stN">, the anchor the song page uses.
 */
const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const oneLine = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
const SONG_HDR = /^Stanza (\d+)(?:\s+—\s+\[(.*)\])?\s*$/;
const SONG_LABEL = /^(Lyric|Word for word|Translation|Extended translation|Note)(?:\s*\(([^)\n]*)\))?:[ \t]*(.*)$/;
function parseSongText(text) {
  const stanzas = []; let cur = null, sec = null;
  // "\|", "\-", "\." are the source's way of writing these signs; one lyric has a doubled one before a letter ("a\\ṅga")
  for (const line of String(text ?? "").replace(/\r/g, "").replace(/\\+(.)/g, "$1").split("\n")) {
    const h = line.match(SONG_HDR);
    if (h) { cur = { n: Number(h[1]), lyric: [], tr: [], ext: [] }; stanzas.push(cur); sec = null; continue; }
    if (!cur) continue;
    const m = line.match(SONG_LABEL);
    if (m) { sec = m[1] === "Lyric" ? "lyric" : m[1] === "Translation" ? "tr" : m[1] === "Extended translation" ? "ext" : null; if (sec && m[3]) cur[sec].push(m[3]); continue; }
    if (sec) cur[sec].push(line);
  }
  return stanzas;
}
/** Latin part of "Name · देवनागरी (attributed)". */
const latinName = (a) => oneLine(String(a ?? "").replace(/\s*\(attributed\)\s*$/i, "").split(" · ").filter((p) => !/[\u0900-\u097f]/.test(p)).join(" · "));
/** The subtitle without the file-name prefix "Song_" (123 songs), and nothing when only the title is left: the rule of
 *  clean_subtitle in scripts/build_songs.py, so that a hit reads as the song page does (finding A1b-28). */
const songSubtitle = (sub, title) => {
  const s = oneLine(sub).replace(/^Song_\s*/, "");
  return s.length > 1 && foldStr(s).toLowerCase() !== foldStr(title).toLowerCase() ? s : "";
};
/** The first line of each song as the songs pages show it: `first` in public/index/songs/index.json, made by
 *  first_lyric_line in scripts/build_songs.py (a short opening call — "hari he" — or a speaker's line is joined to the
 *  next with " / "). build_all.py runs the songs step before this one. Without that file, or for a song it has no line
 *  for, the first lyric line that is not in parentheses (finding A1b-28). */
const songFirst = new Map();
try {
  for (const s of JSON.parse(readFileSync(path.join(ROOT, "public/index/songs/index.json"), "utf8")).songs ?? []) if (s?.id && s.first) songFirst.set(s.id, oneLine(s.first));
} catch { log("  (no public/index/songs/index.json: the first line of a song is its first lyric line)"); }
log("songs…");
const songBooks = {};
const songList = [];
{
  const files = await listJson(path.join(SRC, "songs"));
  const rows = new Array(files.length);
  await pool(files, async (file, at) => {
    const sng = await readJson(file);
    const id = path.basename(file, ".json");
    const pr = sng.song_profile ?? {};
    const title = oneLine(pr.title || sng.chapter_title || id);
    const authorRaw = latinName(pr.author_as_found);
    const author = /^unknown$/i.test(authorRaw) ? "" : authorRaw;
    const memberships = pr.book_memberships?.length ? pr.book_memberships : [{ work_id: sng.book_code, book_title: sng.book_title }];
    const books = [...new Map(memberships.filter((b) => b.work_id).map((b) => [b.work_id, oneLine(b.book_title || b.work_id)])).entries()];
    for (const [bid, btitle] of books) songBooks[bid] ??= btitle;
    const aka = [...new Set((pr.also_known_as ?? []).map(oneLine).filter((a) => a && a.toLowerCase() !== title.toLowerCase()))];
    const stanzas = parseSongText(sng.full_chapter_text);
    const lyricLines = (st) => st.lyric.map((l) => l.replace(/\s{2,}|\t+/g, " ").trim()).filter(Boolean);
    const first = songFirst.get(id) || (stanzas.flatMap(lyricLines).find((l) => !/^\(.*\)$/.test(l)) ?? "");
    const sub = songSubtitle(pr.subtitle, title);
    const html = [
      `<html lang="en"><head><title>${esc(title)}</title></head><body>`,
      `<span data-pagefind-meta="kind:Song" data-pagefind-filter="kind:Song"></span>`,
      ...books.map(([bid]) => `<span data-pagefind-filter="book:${esc(bid)}"></span>`),
      `<h1 data-pagefind-weight="5">${esc(title)}</h1>`,
      [...aka, sub, pr.title_hi].some(Boolean) ? `<p data-pagefind-weight="3">${esc([...aka, sub, oneLine(pr.title_hi)].filter(Boolean).join(" · "))}</p>` : "",
      author ? `<p data-pagefind-weight="2" data-pagefind-meta="author" data-pagefind-filter="author">${esc(author)}</p>` : "",
      books.length ? `<p data-pagefind-weight="1.5" data-pagefind-meta="sub">${esc(books.map(([, t]) => t).join(" · "))}</p>` : "",
      first ? `<span data-pagefind-ignore data-pagefind-meta="first">${esc(first)}</span>` : "",
      ...stanzas.flatMap((st) => {
        const lyric = lyricLines(st).join("\n");
        const tr = plain([...st.tr, ...st.ext].join("\n"));
        return [lyric ? `<p id="st${st.n}" data-pagefind-weight="2">${esc(lyric)}</p>` : "", tr ? `<p>${esc(tr)}</p>` : ""];
      }),
      `</body></html>`,
    ].filter(Boolean).join("\n");
    rows[at] = { url: `/songs/${id}`, books: books.map(([bid]) => bid), author };
    counts.records++; counts.songs++; counts.chars += html.length;
    songList.push([id, title, first, author, ...aka]);
    if (!index) return;
    const r = await index.addHTMLFile({ url: `/songs/${id}`, content: html });
    if (r.errors?.length) failures.push([`/songs/${id}`, r.errors.join("; ")]);
  });
  table.songs.push(...rows);
  songList.sort((a, b) => a[0].localeCompare(b[0]));
  log(`  songs: ${files.length} in ${Object.keys(songBooks).length} songbooks`);
}

if (failures.length) { console.error(`${failures.length} records failed, e.g.`, failures.slice(0, 5)); process.exit(1); }

/* the record table: the ids Pagefind gave, read back from the bundle ---------- */
const SIGNATURE = "pagefind_dcd";
function decoded(buf) {
  let b = buf;
  if (b.subarray(0, SIGNATURE.length).toString() !== SIGNATURE) b = zlib.gunzipSync(b);
  if (b.subarray(0, SIGNATURE.length).toString() !== SIGNATURE) throw new Error("not a Pagefind file");
  return b.subarray(SIGNATURE.length);
}
/** The smallest CBOR reader that reads Pagefind's meta file (maps, arrays, strings, numbers). */
function cbor(b) {
  let i = 0;
  const len = (ai) => {
    if (ai < 24) return ai;
    const n = ai === 24 ? 1 : ai === 25 ? 2 : ai === 26 ? 4 : ai === 27 ? 8 : 0;
    if (!n) throw new Error(`CBOR: length form ${ai}`);
    let v = 0; for (let k = 0; k < n; k++) v = v * 256 + b[i++];
    return v;
  };
  const item = () => {
    const ib = b[i++], mt = ib >> 5, ai = ib & 31;
    if (mt === 7) return ai === 20 ? false : ai === 21 ? true : null;
    if (mt === 6) { len(ai); return item(); }
    if ((mt === 4 || mt === 5) && ai === 31) {
      const out = mt === 4 ? [] : {};
      while (b[i] !== 0xff) { if (mt === 4) out.push(item()); else { const k = item(); out[k] = item(); } }
      i++; return out;
    }
    const v = len(ai);
    switch (mt) {
      case 0: return v;
      case 1: return -1 - v;
      case 2: { const s = b.subarray(i, i + v); i += v; return s; }
      case 3: { const s = b.subarray(i, i + v).toString("utf8"); i += v; return s; }
      case 4: return Array.from({ length: v }, item);
      default: { const o = {}; for (let k = 0; k < v; k++) { const key = item(); o[key] = item(); } return o; }
    }
  };
  return item();
}
/**
 * The first word of every index chunk of the bundle, in order (from Pagefind's meta file: [version, pages, chunks
 * [from, to, file], …]). Pagefind loads for a word only the chunk the word itself falls in, and extends the word to
 * longer ones that begin with it only within the chunks it has loaded — so "Krishna" counted 3,711 on a fresh page
 * and 3,759 once a search for "krsna" had loaded the next chunk (review finding A4a-37). The page loads every chunk a
 * word's extensions lie in before it searches (src/features/search/pagefind.ts). Empty when the file cannot be read.
 */
async function chunkStarts(bundle, stamp) {
  try {
    const meta = cbor(decoded(await fs.readFile(path.join(bundle, `pagefind.${stamp}.pf_meta`))));
    const chunks = Array.isArray(meta) ? meta.find((x, k) => k > 0 && Array.isArray(x) && Array.isArray(x[0]) && x[0].length === 3 && x[0].every((v) => typeof v === "string")) : null;
    if (!chunks?.length) throw new Error("no chunk list");
    const froms = chunks.map((c) => String(c[0]));
    for (let k = 1; k < froms.length; k++) if (!(froms[k - 1] < froms[k])) throw new Error(`chunk ${k} out of order`);
    return froms;
  } catch (e) {
    console.error(`[search] note: the index chunks could not be read from the meta file (${e.message}); the page will not even out word extensions`);
    return [];
  }
}
/** address → id, for every record of a written bundle (a fragment file holds one record, or several under their ids). */
async function readIds(bundle) {
  const dir = path.join(bundle, "fragment");
  const ids = new Map();
  let seen = 0;
  for (const name of await fs.readdir(dir)) {
    if (!name.endsWith(".pf_fragment")) continue;
    const o = JSON.parse(decoded(await fs.readFile(path.join(dir, name))).toString("utf8"));
    if (typeof o.url === "string") { ids.set(o.url, name.slice(0, -".pf_fragment".length)); seen++; }
    else for (const [id, fr] of Object.entries(o)) { ids.set(fr.url, id); seen++; }
  }
  return { ids, seen };
}
/**
 * Writes a JSON file of the bundle — or, when the file already published holds the same data (the fields that only
 * describe the run set aside: its time, and for vani-refs.json the memory and seconds it took), the published file
 * unchanged, so that a rebuild from the same sources changes no byte of it (review findings A10c-04, A10c-23).
 * Returns true when the published file was kept.
 */
async function writeKept(dir, name, doc, runFields = ["generatedAt"]) {
  const file = path.join(dir, name);
  const blank = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, runFields.includes(k) ? null : v])));
  let text = JSON.stringify(doc), kept = false;
  try {
    const was = await fs.readFile(path.join(OUT, name), "utf8");
    if (blank(JSON.parse(was)) === blank(doc)) { text = was; kept = true; }
  } catch { /* nothing published yet, or a file that cannot be read: this run's file */ }
  await fs.writeFile(`${file}.tmp`, text);
  await fs.rename(`${file}.tmp`, file);
  return kept;
}
/**
 * Writes <bundle>/vani-table.json. The table must name every record of the bundle exactly once — the page counts with
 * it — so the script stops (and changes nothing) when the bundle and the sources do not agree.
 */
async function writeTable(bundle, generatedAt) {
  const stamp = JSON.parse(await fs.readFile(path.join(bundle, "pagefind-entry.json"), "utf8")).languages?.en?.hash ?? "";
  const { ids, seen } = await readIds(bundle);
  const urls = [
    ...table.verses.map((r) => r.url), ...table.letters.map((r) => r.url), ...table.chapters.map((r) => r.url),
    ...table.talks.flatMap((r) => r.urls), ...table.songs.map((r) => r.url),
  ];
  const missing = urls.filter((u) => !ids.has(u));
  const wanted = new Set(urls);
  const extra = [...ids.keys()].filter((u) => !wanted.has(u));
  if (missing.length || extra.length || wanted.size !== urls.length || seen !== ids.size || !stamp) {
    console.error([
      "[search] STOPPED: the bundle and the sources do not agree, so no record table can be written.",
      `[search]   records of the sources: ${urls.length.toLocaleString()} (${(urls.length - wanted.size).toLocaleString()} addresses twice); records in the bundle: ${seen.toLocaleString()} (${(seen - ids.size).toLocaleString()} addresses twice)`,
      `[search]   in the sources but not in the bundle: ${missing.length.toLocaleString()}${missing.length ? `, for example ${missing.slice(0, 3).join(", ")}` : ""}`,
      `[search]   in the bundle but not in the sources: ${extra.length.toLocaleString()}${extra.length ? `, for example ${extra.slice(0, 3).join(", ")}` : ""}`,
      TABLE_ONLY ? "[search] The bundle was built from other source files: build it again (without TABLE_ONLY)." : "[search] Nothing was changed.",
    ].join("\n"));
    return null;
  }
  const all = urls.map((u) => ids.get(u));
  const prefix = all.every((id) => id.startsWith("en_")) ? "en_" : "";
  const places = column(), colls = column(), cats = column(), verseBooks = column(), proseCodes = column(), songBookIds = column(), authors = column();
  /** [number of the value, how many rows in a row] — the files of a book stand together */
  const runs = (rows, col) => {
    const out = [];
    for (const r of rows) { const i = col.at(r.book); const last = out[out.length - 1]; if (last && last[0] === i) last[1]++; else out.push([i, 1]); }
    return out;
  };
  // Every recipient of each letter (finding A4a-36, "search the letters to this person"): the people slugs of the
  // letters index (public/index/letters.json → toSlugs, or toSlug alone; build_all.py runs the index first), in a file
  // of its own beside the table, vani-to.json { v, stamp, to, people } — fetched by the page only for ?to=, so that the
  // first search does not carry it (finding A9c-05). to[i] = numbers into people for the i-th letter of the table (the
  // first is the first-named recipient). Written only when that index names exactly the letters of this table;
  // otherwise there is no file and the page says that the filter cannot be used.
  let letterTo = null;
  try {
    const stubs = JSON.parse(readFileSync(path.join(process.env.INDEX_DIR ?? path.join(ROOT, "public/index"), "letters.json"), "utf8"));
    const slugsOf = new Map(stubs.map((l) => [l.id, (l.toSlugs?.length ? l.toSlugs : [l.toSlug]).filter(Boolean)]));
    const ids = table.letters.map((r) => r.url.slice("/letters/".length));
    if (slugsOf.size === ids.length && ids.every((id) => slugsOf.has(id))) {
      const people = column();
      letterTo = { to: ids.map((id) => slugsOf.get(id).map((s) => people.at(s))), people: people.list };
    } else log("  (public/index/letters.json does not name the letters of this table: no recipients in the table)");
  } catch { log("  (no public/index/letters.json: no recipients in the table)"); }
  const doc = {
    v: 1, stamp, generatedAt, prefix,
    ids: all.map((id) => id.slice(prefix.length)).join(" "),
    n: { verse: table.verses.length, letter: table.letters.length, book: table.chapters.length, talk: table.talks.reduce((s, r) => s + r.urls.length, 0), song: table.songs.length },
    verse: { runs: runs(table.verses, verseBooks), books: verseBooks.list },
    letter: { date: table.letters.map((r) => r.date), place: table.letters.map((r) => places.at(r.place)) },
    book: { runs: runs(table.chapters, proseCodes), books: proseCodes.list },
    talk: {
      segs: table.talks.map((r) => r.urls.length), date: table.talks.map((r) => r.date), place: table.talks.map((r) => places.at(r.place)),
      coll: table.talks.map((r) => colls.at(r.coll)), cat: table.talks.map((r) => cats.at(r.cat)), colls: colls.list, cats: cats.list,
    },
    song: { book: table.songs.map((r) => r.books.map((b) => songBookIds.at(b))), author: table.songs.map((r) => authors.at(r.author)), books: songBookIds.list, authors: authors.list },
    places: places.list,
    chunks: await chunkStarts(bundle, stamp),
  };
  const file = path.join(bundle, "vani-table.json");
  const kept = await writeKept(bundle, "vani-table.json", doc);
  if (letterTo) await writeKept(bundle, "vani-to.json", { v: 1, stamp, generatedAt, ...letterTo });
  else await fs.rm(path.join(bundle, "vani-to.json"), { force: true });
  const { size } = await fs.stat(file);
  return { records: all.length, bytes: size, gzipBytes: zlib.gzipSync(await fs.readFile(file)).length, stamp, kept };
}

if (TABLE_ONLY) {
  const t = await writeTable(OUT, new Date().toISOString());
  if (!t) process.exit(1);
  log(`done → ${path.join(path.relative(ROOT, OUT) || OUT, "vani-table.json")}: ${t.records.toLocaleString()} records, ${(t.bytes / 1024).toFixed(0)} KB (${(t.gzipBytes / 1024).toFixed(0)} KB compressed), bundle ${t.stamp}${t.kept ? " — the same data as the file already there, which was kept byte for byte" : ""}`);
  process.exit(0);
}

/* write -------------------------------------------------------------------- */
const tIndexed = Date.now();
log(`indexed ${counts.records.toLocaleString()} records (${(counts.chars / 1e6).toFixed(1)} M chars); writing bundle…`);
// write next to the target and swap, so a running site never sees a half-written bundle
const TMP = `${OUT}.tmp`;
await fs.rm(TMP, { recursive: true, force: true });
watch.stage = "writing the bundle (the step that needs the most memory)";
const w = await index.writeFiles({ outputPath: TMP });
if (w.errors?.length) { console.error("write errors:", w.errors); process.exit(1); }
readPeak();
watch.done = true;
await close();

/* companion file: verse-file map + prose book titles ------------------------ */
for (const d of Object.values(divisions)) {
  d.list.sort((a, b) => a[0] - b[0]);
  // run-length: consecutive single-verse files collapse to [from, to]; a grouped file is [from, to, 1]
  const v = [];
  for (const [s, e] of d.list) {
    const lastRun = v[v.length - 1];
    if (e > s) v.push([s, e, 1]);
    else if (lastRun && lastRun.length === 2 && lastRun[1] === s - 1) lastRun[1] = s;
    else v.push([s, s]);
  }
  d.v = v; delete d.list;
}

/* measure -------------------------------------------------------------------- */
async function walk(dir) {
  let files = 0, bytes = 0, biggest = ["", 0];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const s = await walk(p); files += s.files; bytes += s.bytes; if (s.biggest[1] > biggest[1]) biggest = s.biggest; }
    else { const { size } = await fs.stat(p); files++; bytes += size; if (size > biggest[1]) biggest = [path.relative(TMP, p), size]; }
  }
  return { files, bytes, biggest };
}
const generatedAt = new Date().toISOString();
const tableStats = await writeTable(TMP, generatedAt);
if (!tableStats) { await fs.rm(TMP, { recursive: true, force: true }); process.exit(1); }
const size = await walk(TMP);
const stats = {
  generatedAt,
  mode: PER_LECTURE ? "per-lecture" : "per-segment",
  counts,
  bundle: { files: size.files, bytes: size.bytes, largestFile: size.biggest[0], largestBytes: size.biggest[1] },
  table: { records: tableStats.records, bytes: tableStats.bytes, gzipBytes: tableStats.gzipBytes, stamp: tableStats.stamp },
  // what this build needed: the Pagefind program at its highest, and this script (Linux; 0 where it cannot be read)
  memory: { pagefindPeakBytes: watch.peak, scriptPeakBytes: process.resourceUsage().maxRSS * 1024 },
  seconds: { index: +((tIndexed - t0) / 1000).toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) },
};
await writeKept(TMP, "vani-refs.json", { ...stats, proseBooks, songBooks, divisions }, ["generatedAt", "memory", "seconds"]);
await writeKept(TMP, "vani-songs.json", { generatedAt: stats.generatedAt, songs: songList });
await fs.rm(OUT, { recursive: true, force: true });
await fs.rename(TMP, OUT);
log(`done → ${path.relative(ROOT, OUT)}: ${size.files.toLocaleString()} files, ${(size.bytes / 1048576).toFixed(1)} MiB, largest ${size.biggest[0]} (${(size.biggest[1] / 1048576).toFixed(2)} MiB)`);
log(`memory: the Pagefind program needed ${watch.peak ? gb(watch.peak) : "an amount this system does not report"} at its highest`);
console.log(JSON.stringify(stats, null, 1));
