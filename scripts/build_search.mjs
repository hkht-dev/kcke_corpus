#!/usr/bin/env node
/**
 * Static full-text search index for Vāṇī Atlas (Pagefind, Node API).
 *
 *   node scripts/build_search.mjs            # full build → public/pagefind
 *   LIMIT=200 node scripts/build_search.mjs  # quick sample build (first N files of each collection)
 *   LECTURES=lecture node scripts/…          # one record per lecture instead of per segment
 *   OUT=/tmp/pf node scripts/…               # write somewhere else
 *
 * Reads ONLY the untouched mirror in public/corpus/stage3 and writes:
 *   public/pagefind/**            the Pagefind bundle (pagefind.js, wasm, index/, fragment/, filter/ …)
 *   public/pagefind/vani-refs.json  tiny companion file used by the UI: every verse file that exists
 *                                   (so "bg 1.17" resolves to the BG_1_16 range file), prose-book titles, build stats.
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
 *
 * WORKERS=3 (default) caps the threads of the Pagefind binary; IN_FLIGHT=48 is the request queue depth.
 */
import { createIndex, close } from "pagefind";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "public/corpus/stage3");
const OUT = path.resolve(ROOT, process.env.OUT ?? "public/pagefind");
const LIMIT = process.env.LIMIT ? parseInt(process.env.LIMIT, 10) : Infinity;
const PER_LECTURE = process.env.LECTURES === "lecture";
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

/* ---------- text helpers ---------- */
/** Corpus text uses light markdown (*italic*, **bold**); the index stores plain text so excerpts read cleanly. */
const plain = (s) => (s ?? "").replace(/\*+/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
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
    while (i < items.length) { const it = items[i++]; await worker(it); }
  }));
}
const readJson = async (file) => JSON.parse(await fs.readFile(file, "utf8"));

/* ---------- build ---------- */
/** MAX_FRAGMENTS caps the number of fragment files: above it Pagefind packs several records into one shared file. */
const MAX_FRAGMENTS = process.env.MAX_FRAGMENTS === "0" ? undefined : parseInt(process.env.MAX_FRAGMENTS ?? "12000", 10);
const { index, errors: createErrors } = await createIndex({ forceLanguage: "en", ...(MAX_FRAGMENTS ? { maxFragments: MAX_FRAGMENTS } : {}) });
if (!index) { console.error("Could not start Pagefind:", createErrors); process.exit(1); }

const counts = { verses: 0, letters: 0, chapters: 0, lectures: 0, segments: 0, songs: 0, records: 0, chars: 0 };
const failures = [];
async function add(rec) {
  const content = withFold(rec.content);
  const r = await index.addCustomRecord({ language: "en", ...rec, content });
  if (r.errors?.length) failures.push([rec.url, r.errors.join("; ")]);
  counts.records++; counts.chars += content.length;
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
  await pool(files, async (file) => {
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
    await add({ url: `/verse/${id}`, content, meta, filters: { kind: ["Verse"], book: [book] } });
    counts.verses++;
  });
  log(`  ${book}: ${files.length}`);
}

/* letters ----------------------------------------------------------------- */
log("letters…");
{
  const files = await listJson(path.join(SRC, "letters"));
  await pool(files, async (file) => {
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
    await add(rec);
    counts.letters++;
  });
  log(`  letters: ${files.length}`);
}

/* prose book chapters ------------------------------------------------------ */
log("prose chapters…");
const proseBooks = {};
for (const code of await subdirs(path.join(SRC, "other_texts"))) {
  const files = await listJson(path.join(SRC, "other_texts", code));
  await pool(files, async (file) => {
    const c = await readJson(file);
    const stem = path.basename(file, ".json");
    proseBooks[code] ??= c.book_title || code;
    const text = plain(c.full_chapter_text || (c.chunks ?? []).map((k) => k.text).join("\n\n"));
    const title = plain(c.chapter_title) || stem;
    const meta = { title, kind: "Book", book: code, sub: c.book_title || code };
    await add({ url: `/books/${code}/${stem}`, content: text, meta, filters: { kind: ["Book"], book: [code] } });
    counts.chapters++;
  });
}
log(`  chapters: ${counts.chapters} in ${Object.keys(proseBooks).length} books`);

/* lectures & conversations --------------------------------------------------- */
log(`talks (${PER_LECTURE ? "one record per lecture" : "one record per segment"})…`);
for (const folder of await subdirs(path.join(SRC, "lectures"))) {
  const collection = folder.replace(/_v\d+$/, "");
  const files = await listJson(path.join(SRC, "lectures", folder));
  await pool(files, async (file) => {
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
    if (PER_LECTURE) {
      await add({ url: `/lectures/${id}`, content: segs.map(segText).join("\n\n"), meta, filters, ...(sort ? { sort } : {}) });
    } else {
      for (const s of segs) {
        const n = String(s.segment_index).padStart(2, "0");
        await add({
          url: `/lectures/${id}#S${n}`, content: segText(s),
          meta: { ...meta, seg: String(s.segment_index), segs: String(s.total_segments ?? segs.length) },
          filters, ...(sort ? { sort } : {}),
        });
        counts.segments++;
      }
    }
    counts.lectures++;
  });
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
  for (const line of String(text ?? "").replace(/\r/g, "").replace(/\\(.)/g, "$1").split("\n")) {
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
log("songs…");
const songBooks = {};
const songList = [];
{
  const files = await listJson(path.join(SRC, "songs"));
  await pool(files, async (file) => {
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
    const first = stanzas.flatMap(lyricLines).find((l) => !/^\(.*\)$/.test(l)) ?? "";
    const html = [
      `<html lang="en"><head><title>${esc(title)}</title></head><body>`,
      `<span data-pagefind-meta="kind:Song" data-pagefind-filter="kind:Song"></span>`,
      ...books.map(([bid]) => `<span data-pagefind-filter="book:${esc(bid)}"></span>`),
      `<h1 data-pagefind-weight="5">${esc(title)}</h1>`,
      [...aka, pr.subtitle, pr.title_hi].some(Boolean) ? `<p data-pagefind-weight="3">${esc([...aka, oneLine(pr.subtitle), oneLine(pr.title_hi)].filter(Boolean).join(" · "))}</p>` : "",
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
    const r = await index.addHTMLFile({ url: `/songs/${id}`, content: html });
    if (r.errors?.length) failures.push([`/songs/${id}`, r.errors.join("; ")]);
    counts.records++; counts.songs++; counts.chars += html.length;
    songList.push([id, title, first, author, ...aka]);
  });
  songList.sort((a, b) => a[0].localeCompare(b[0]));
  log(`  songs: ${files.length} in ${Object.keys(songBooks).length} songbooks`);
}

if (failures.length) { console.error(`${failures.length} records failed, e.g.`, failures.slice(0, 5)); process.exit(1); }

/* write -------------------------------------------------------------------- */
const tIndexed = Date.now();
log(`indexed ${counts.records.toLocaleString()} records (${(counts.chars / 1e6).toFixed(1)} M chars); writing bundle…`);
// write next to the target and swap, so a running site never sees a half-written bundle
const TMP = `${OUT}.tmp`;
await fs.rm(TMP, { recursive: true, force: true });
const w = await index.writeFiles({ outputPath: TMP });
if (w.errors?.length) { console.error("write errors:", w.errors); process.exit(1); }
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
const size = await walk(TMP);
const stats = {
  generatedAt: new Date().toISOString(),
  mode: PER_LECTURE ? "per-lecture" : "per-segment",
  counts,
  bundle: { files: size.files, bytes: size.bytes, largestFile: size.biggest[0], largestBytes: size.biggest[1] },
  seconds: { index: +((tIndexed - t0) / 1000).toFixed(1), total: +((Date.now() - t0) / 1000).toFixed(1) },
};
await fs.writeFile(path.join(TMP, "vani-refs.json"), JSON.stringify({ ...stats, proseBooks, songBooks, divisions }));
await fs.writeFile(path.join(TMP, "vani-songs.json"), JSON.stringify({ generatedAt: stats.generatedAt, songs: songList }));
await fs.rm(OUT, { recursive: true, force: true });
await fs.rename(TMP, OUT);
log(`done → ${path.relative(ROOT, OUT)}: ${size.files.toLocaleString()} files, ${(size.bytes / 1048576).toFixed(1)} MiB, largest ${size.biggest[0]} (${(size.biggest[1] / 1048576).toFixed(2)} MiB)`);
console.log(JSON.stringify(stats, null, 1));
