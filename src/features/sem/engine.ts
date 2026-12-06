/**
 * Search by meaning — loading and querying, in the reader's browser. Everything comes from /index/sem/ (fetched through
 * the app's fetch, which carries the access pass); nothing is sent anywhere. Files are fetched once per visit and only
 * when needed: the manifest first (always revalidated), then each file with its checksum in the address, so a browser
 * cache never mixes two builds.
 *
 *   loadSearch()          the files the first query needs (≈ 5 MB raw, ≈ 3 MB compressed; see manifest.first_query)
 *   search(q, options)    the best units for a thought: { hits, parsed (known / unknown words), ms }
 *   embed(text)           the meaning vector of a text (null when none of its words has one)
 *   neighbours(kind, id)  passages close in meaning to a work: from its rail file (one small request; rail/**), or —
 *                         for one segment, another number of passages, or an index built before the rail files
 *                         existed — from one neighbour file and the unit table
 *   loadUnits / loadMap / loadClusters    the unit table, the 2-D map and its labelled regions
 *
 * A file that cannot be fetched is reported to the reader in plain words (SemLoadError); which file and which answer
 * of the server goes to the console.
 */
import { corpusUrl, getJSON, indexUrl } from "@/lib/data";
import { BOOK_TITLES, catLabel, rawPath, to, unwiki, verseBook, verseLabel } from "@/lib/refs";
import type { RawLecture, RawLetter, RawProse, RawVerse } from "@/lib/types";
import { withMark } from "./arrive";
import * as C from "./core";

export type { SemKind, Hit, ParsedQuery, Manifest, Excerpt } from "./core";
export { KINDS } from "./core";

const url = (p: string) => indexUrl(`sem/${p}`);

function once<T>(make: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => (p ??= make().catch((e) => { p = null; throw e; }));
}

/** The meaning index is not on the server yet (not generated): the page says so, and nothing more is requested. */
export class SemMissing extends Error {
  constructor() { super("Search by meaning is being prepared."); this.name = "SemMissing"; }
}
export const isMissing = (e: unknown): e is SemMissing => e instanceof SemMissing;

/** A file of the index could not be fetched or is not the one the manifest names. The message is for the reader; the
 *  particulars (file, answer of the server) are in `detail` and in the console. */
export class SemLoadError extends Error {
  detail: string;
  constructor(detail: string, message = "A file of the meaning index could not be loaded. Check the connection and try again.") {
    super(message);
    this.name = "SemLoadError";
    this.detail = detail;
    console.warn(`[search by meaning] ${detail}`);
  }
}

let manifest: Promise<C.Manifest> | null = null;
/** The manifest, revalidated once per visit. A missing index is remembered for the visit (one request, never repeated);
 *  any other failure is retried on the next call. */
export function loadManifest(): Promise<C.Manifest> {
  return (manifest ??= (async () => {
    const r = await fetch(url("manifest.json"), { cache: "no-cache" });
    if (r.status === 404 || r.status === 410) throw new SemMissing();
    if (!r.ok) throw new SemLoadError(`manifest.json: ${r.status}`, "The meaning index could not be loaded. Check the connection and try again.");
    // a host that answers an unknown path with the app's own page has no index either
    if (/html/i.test(r.headers.get("content-type") ?? "")) throw new SemMissing();
    let m: C.Manifest;
    try { m = (await r.json()) as C.Manifest; } catch { throw new SemMissing(); }
    if (m.format !== 1) throw new SemLoadError(`manifest.json: format ${m.format}`, "The meaning index on the server is newer than this page. Reload the page and try again.");
    return m;
  })().catch((e: unknown) => { if (!isMissing(e)) manifest = null; throw e; }));
}

async function fetchFile(m: C.Manifest, f: string): Promise<ArrayBuffer> {
  const meta = m.files[f];
  let r: Response;
  try { r = await fetch(`${url(f)}?v=${meta ? meta.sha256.slice(0, 12) : encodeURIComponent(m.built)}`); }
  catch (e) { throw new SemLoadError(`${f}: ${String((e as Error)?.message ?? e)}`); }
  if (!r.ok) throw new SemLoadError(`${f}: ${r.status}`);
  const b = await r.arrayBuffer();
  if (meta && b.byteLength !== meta.bytes) {
    throw new SemLoadError(`${f} is ${b.byteLength} bytes, the manifest says ${meta.bytes}`, "The meaning index on the server is incomplete at the moment. Try again in a minute.");
  }
  return b;
}
const text = (b: ArrayBuffer) => new TextDecoder().decode(b);

export interface Units { man: C.Manifest; table: C.UnitTable }

export const loadUnits = once(async (): Promise<Units> => {
  const man = await loadManifest();
  const table = C.buildUnits(JSON.parse(text(await fetchFile(man, "labels.json"))) as C.Labels);
  if (table.n !== man.counts.units) throw new SemLoadError("labels.json does not match the manifest", "The meaning index on the server is incomplete at the moment. Try again in a minute.");
  return { man, table };
});

export interface SearchCore extends Units {
  words: C.WordTable;
  wv: C.WordVectors;
  uv: C.UnitVectors;
  year: Uint8Array;
  flags: Uint8Array;
}

export const loadSearch = once(async (): Promise<SearchCore> => {
  const man = await loadManifest();
  const [units, w, wv, uv, meta] = await Promise.all([
    loadUnits(), fetchFile(man, "words.txt"), fetchFile(man, "wvec.bin"), fetchFile(man, "uvec.bin"), fetchFile(man, "umeta.bin"),
  ]);
  const n = man.counts.units, D = man.dims;
  const words = C.parseWords(text(w));
  if (words.nDense !== man.counts.dense_words || words.index.size !== man.counts.words) throw new SemLoadError("words.txt does not match the manifest", "The meaning index on the server is incomplete at the moment. Try again in a minute.");
  return {
    ...units, words, wv: C.parseWordVectors(wv, words.nDense, D), uv: C.parseUnitVectors(uv, n, D, man.model.dense.unit_bits),
    year: new Uint8Array(meta, 0, n), flags: new Uint8Array(meta, n, n),
  };
});

const postShards = new Map<number, Promise<C.PostShard>>();
function postShard(m: C.Manifest, k: number): Promise<C.PostShard> {
  let p = postShards.get(k);
  if (!p) {
    p = fetchFile(m, `post/${String(k).padStart(3, "0")}.bin`).then(C.parsePostShard);
    p.catch(() => postShards.delete(k));
    postShards.set(k, p);
  }
  return p;
}

export interface SearchOptions {
  /** only these collections (default: all) */
  kinds?: C.SemKind[];
  /** only talks and letters dated within these years (inclusive); undated units and verses/books are left out */
  years?: [number, number] | null;
  /** how many (default 50) */
  k?: number;
}

export interface SearchResult {
  query: string;
  /** the collections searched, comma-separated in the KINDS order ("" = all) */
  kinds: string;
  parsed: C.ParsedQuery;
  hits: C.Hit[];
  /** milliseconds of scoring (after the files are there) */
  ms: number;
  qv: Float64Array | null;
  /** largest word score per stem of the query: weighs the query's words inside a passage */
  weight: (stem: number) => number;
  /** the words of the thought that count in the ranking (their stem has a word score), in the order typed: one per stem */
  terms: { word: string; stem: number; weight: number }[];
  /** per unit among the hits: which of `terms` (by position) the passage contains */
  found: Map<number, number[]>;
  /** how much of the thought a hit's words cover, 0–1: the weight of the terms it contains over the weight of all
   *  terms, the words that occur nowhere in the texts counted as terms it lacks (0 for a unit that is not a hit) */
  cover: (i: number) => number;
  /** false when none of the first three passages covers COVER_FLOOR of the thought: the passages then share single
   *  words with it and the page says so instead of calling them close */
  close: boolean;
}

/** A passage is called close to a thought when its words cover at least this share of the thought's weight. Chosen
 *  on the paraphrase test (60 thoughts): below it the first ten were on the thought in 10 % of the places, above it in
 *  23 %; 8 of the 60 thoughts fall below (scripts/sem/eval_sem.py, docs/SEM_NOTES.md). */
export const COVER_FLOOR = 0.5;

export async function search(query: string, opts: SearchOptions = {}): Promise<SearchResult> {
  const core = await loadSearch();
  const parsed = C.parseQuery(core.words, query);
  const S = core.man.model.lexical.shards;
  const shards = await Promise.all(parsed.stems.map((s) => postShard(core.man, s % S)));
  const t0 = performance.now();
  const n = core.table.n;
  const lex = new Float32Array(n);
  const weights = new Map<number, number>();
  parsed.stems.forEach((s, j) => { C.addPostings(shards[j], s, lex); weights.set(s, C.stemWeight(shards[j], s)); });
  const qv = C.embedRows(core.wv, parsed.rows);
  const kinds = opts.kinds?.length && opts.kinds.length < C.KINDS.length ? new Set(opts.kinds.map((k) => C.KINDS.indexOf(k))) : null;
  const years = opts.years;
  const keep = kinds || years
    ? (i: number) => (!kinds || kinds.has(core.table.kind[i])) && (!years || (core.year[i] > 0 && core.year[i] + 1900 >= years[0] && core.year[i] + 1900 <= years[1]))
    : undefined;
  const hits = parsed.stems.length || qv
    ? C.rank({ n, lex, qv, uv: core.uv, flags: core.flags, fuseLex: core.man.model.fusion.lexical, keep, k: opts.k ?? 50 })
    : [];
  const kindKey = kinds ? C.KINDS.filter((_, k) => kinds.has(k)).join(",") : "";
  // which of the thought's words each hit contains (one pass per stem over its postings; 50 hits)
  const terms: SearchResult["terms"] = [];
  for (const w of parsed.known) {
    const stem = core.words.stem[core.words.index.get(w)!];
    const weight = weights.get(stem) ?? 0;
    if (weight > 0 && !terms.some((t) => t.stem === stem)) terms.push({ word: w, stem, weight });
  }
  const found = new Map<number, number[]>(hits.map((h) => [h.i, []]));
  const one = new Float32Array(n);
  terms.forEach((t, k) => {
    one.fill(0);
    C.addPostings(shards[parsed.stems.indexOf(t.stem)], t.stem, one);
    for (const h of hits) if (one[h.i] > 0) found.get(h.i)!.push(k);
  });
  const all = terms.reduce((s, t) => s + t.weight, 0);
  const whole = all + (terms.length ? all / terms.length : 1) * parsed.unknown.length;
  const cover = (i: number) => (whole > 0 ? (found.get(i) ?? []).reduce((s, k) => s + terms[k].weight, 0) / whole : 0);
  const close = hits.slice(0, 3).some((h) => cover(h.i) >= COVER_FLOOR);
  return { query, kinds: kindKey, parsed, hits, ms: performance.now() - t0, qv, weight: (s) => weights.get(s) ?? 0, terms, found, cover, close };
}

/** The meaning vector of any text, as the search computes it for a query (null when no word of it has a vector). */
export async function embed(t: string): Promise<Float64Array | null> {
  const core = await loadSearch();
  return C.embedRows(core.wv, C.parseQuery(core.words, t).rows);
}

/* ------------------------------------------------------------------------------------------------ units */
export interface UnitInfo {
  i: number;
  kind: C.SemKind;
  /** the work's id: verse file stem, talk id, letter id, prose chapter stem */
  id: string;
  title: string;
  sub?: string;
  date?: string | null;
  place?: string | null;
  href: string;
  /** the stage 3 file, relative to the corpus base */
  file: string;
  /** talk: segment number; book: [start, end) of the chunk in the chapter text (UTF-16) */
  seg?: number;
  span?: [number, number];
  work: string;
}

const verseInfo = (i: number, id: string, end: number | undefined, work: string): UnitInfo => (
  { i, kind: "verse", id, work, title: verseLabel(id) + (end ? `–${end}` : ""), sub: BOOK_TITLES[verseBook(id)], href: to.verse(id), file: rawPath.verse(id) });
const talkInfo = (i: number, id: string, col: string, seg: number, total: number, title: string, date: string | null, place: string | null, cat: string, work: string): UnitInfo => ({
  i, kind: "talk", id, work, title, date, place, seg, file: rawPath.lecture(id, col as never),
  sub: [cat ? catLabel(cat) : "", total > 1 ? `part ${seg} of ${total}` : ""].filter(Boolean).join(" · "),
  href: to.lecture(id, seg),
});
const letterInfo = (i: number, id: string, toWhom: string, date: string | null, place: string | null, work: string): UnitInfo => (
  { i, kind: "letter", id, work, title: toWhom ? `Letter to ${toWhom}` : "Letter", date, place, href: to.letter(id), file: rawPath.letter(id) });
/** `lead`: the passage's first words — the link then lands on the passage, not on the top of the chapter (arrive.ts) */
const bookInfo = (i: number, stem: string, code: string, ctitle: string, j: number, total: number, btitle: string | undefined, work: string, lead?: string): UnitInfo => ({
  i, kind: "book", id: stem, work, title: ctitle || stem, href: withMark(to.proseChapter(code, stem), lead), file: rawPath.prose(code, stem),
  sub: [btitle, total > 1 ? `passage ${j + 1} of ${total}` : ""].filter(Boolean).join(" · "),
});

export function describe(t: C.UnitTable, i: number): UnitInfo {
  const L = t.labels, r = t.row[i], work = C.workKey(t, i);
  switch (t.kind[i]) {
    case 0: return verseInfo(i, L.verse.ids[r], L.verse.end[String(r)], work);
    case 1: {
      const [id, col, title, date, place, cat, segs] = L.talk[r];
      return talkInfo(i, id, col, t.part[i], Array.isArray(segs) ? segs.length : segs, title, date, place, cat, work);
    }
    case 2: {
      const [id, toWhom, date, place] = L.letter[r];
      return letterInfo(i, id, toWhom, date, place, work);
    }
    default: {
      const [stem, code, ctitle, , offs] = L.book.rows[r];
      const j = t.part[i];
      return { ...bookInfo(i, stem, code, ctitle, j, offs.length / 2, L.book.titles[code], work), span: [offs[2 * j], offs[2 * j + 1]] };
    }
  }
}

/** The unit's own words, cut from its stage 3 file exactly as scripts/sem/build_sem.py cut them — the link code of
 *  verse purports and book chapters ("[[bg/4/9|[Bg. 4.9] ]]") read as its label, as the reading pages show it (unwiki,
 *  @/lib/refs; finding A4b-36). */
export function textOf(u: UnitInfo, raw: unknown): string {
  if (u.kind === "verse") {
    const v = raw as RawVerse;
    const pur = v.purport_full || (v.purport_paragraphs ?? []).map((p) => p.text || "").join("\n\n");
    return unwiki([(v.translation || "").trim(), pur.trim()].filter(Boolean).join("\n\n"));
  }
  if (u.kind === "talk") {
    const s = ((raw as RawLecture).segments ?? []).find((x) => x.segment_index === u.seg);
    return s ? String((s.normalized_text as string | null | undefined) ?? s.text ?? "") : "";
  }
  if (u.kind === "letter") {
    const l = raw as RawLetter;
    return [(l.body_text || "").trim(), (l.postscript || "").trim()].filter(Boolean).join("\n\n");
  }
  const c = raw as RawProse & { full_text?: string | null };
  const full = c.full_chapter_text ?? c.full_text ?? (c.chunks ?? []).map((k) => k.text || "").join("\n\n");
  return unwiki(u.span ? full.slice(u.span[0], u.span[1]) : full);
}

/** The stage 3 file of a unit (the same request the reading pages make). */
export const fetchRaw = (u: UnitInfo) => getJSON<unknown>(corpusUrl(u.file));

/* ------------------------------------------------------------------------------------------------ neighbours */
const nbShards = new Map<number, Promise<C.NbShard>>();
function nbShard(m: C.Manifest, s: number): Promise<C.NbShard> {
  let p = nbShards.get(s);
  if (!p) {
    const [lo, hi] = m.model.neighbours.shards[s];
    const w = (m.model.neighbours as unknown as { width: number }).width;
    p = fetchFile(m, `nb/${String(s).padStart(2, "0")}.bin`).then((b) => C.parseNbShard(b, lo, hi, m.model.neighbours.k, w));
    p.catch(() => nbShards.delete(s));
    nbShards.set(s, p);
  }
  return p;
}
const shardOf = (m: C.Manifest, i: number) => m.model.neighbours.shards.findIndex(([lo, hi]) => lo <= i && i < hi);

export interface Neighbour extends UnitInfo { score: number }

/**
 * Passages close in meaning to some units (one work, or one passage), from other works: the best passage per work,
 * nearest first; at least one from each other collection when it is reasonably close (≥ 60 % of the best score).
 */
export async function neighboursOfUnits(units: number[], limit = 8): Promise<Neighbour[]> {
  if (!units.length) return [];
  const { man, table } = await loadUnits();
  const shards = await Promise.all([...new Set(units.map((i) => shardOf(man, i)))].filter((s) => s >= 0).map((s) => nbShard(man, s)));
  const own = new Set(units.map((i) => C.workKey(table, i)));
  const best = new Map<string, { i: number; score: number }>();
  for (const u of units) {
    const sh = shards.find((s) => s.lo <= u && u < s.hi);
    if (!sh) continue;
    for (const nb of C.nbOf(sh, u)) {
      const w = C.workKey(table, nb.i);
      if (own.has(w)) continue;
      const b = best.get(w);
      if (!b || nb.score > b.score) best.set(w, nb);
    }
  }
  const all = [...best.values()].sort((a, b) => b.score - a.score || a.i - b.i);
  if (!all.length) return [];
  const top = all[0].score;
  const pick = all.slice(0, Math.max(1, limit - 3));
  for (const k of [0, 1, 2, 3]) {
    if (pick.length >= limit || pick.some((x) => table.kind[x.i] === k)) continue;
    const c = all.find((x) => table.kind[x.i] === k && x.score >= 0.6 * top);
    if (c) pick.push(c);
  }
  for (const x of all) { if (pick.length >= limit) break; if (!pick.includes(x)) pick.push(x); }
  const out = pick.sort((a, b) => b.score - a.score || a.i - b.i).map((x) => ({ ...describe(table, x.i), score: x.score }));
  // a passage of a book is linked by its first words, so that the chapter opens at the passage
  if (out.some((x) => x.kind === "book")) {
    const ld = await loadLeads().catch(() => null);
    if (ld) for (const x of out) if (x.kind === "book") x.href = withMark(x.href, ld.lead[x.i - ld.first]);
  }
  return out;
}

/** The first words of every book passage (leads.json): what a link to the passage carries. null in an index without them. */
export const loadLeads = once(async (): Promise<{ first: number; lead: string[] } | null> => {
  const man = await loadManifest();
  if (!man.files["leads.json"]) return null;                 // an index built before the leads existed
  return JSON.parse(text(await fetchFile(man, "leads.json"))) as { first: number; lead: string[] };
});

/* ------------------------------------------------------------------------------------------------ rail files */
/** rail/**: per group of works one small file with what "Close in meaning" shows for each of them (the format is
 *  described at rails() in scripts/sem/build_sem.py). */
interface RailFile {
  format: number;
  u: [number, number, ...(string | number | null)[]][];
  bt?: Record<string, string>;
  r: Record<string, number[]>;
}
/** how many passages a rail file holds per work (manifest.rail.limit; the files are read without the manifest) */
export const RAIL_LIMIT = 8;
const RAIL_VERSE_BLOCK = 50, RAIL_BOOK_SHARDS = 8;

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h;
}

/** The rail file of a work, from its kind and id alone (twin: rail_file in scripts/sem/build_sem.py). */
export function railFile(kind: C.SemKind, id: string): string {
  const safe = (x: string) => x.replace(/[^A-Za-z0-9_]/g, "_");
  if (kind === "verse") {
    const last = id.split("_").pop() ?? "";
    const n = /^[0-9]+$/.test(last) ? Number(last) : 0;
    return `v/${safe(C.verseChapter(id))}-${Math.floor(Math.max(n - 1, 0) / RAIL_VERSE_BLOCK)}`;
  }
  if (kind === "talk") return `t/${safe(id.slice(0, 4))}`;
  if (kind === "letter") { const p = id.split("_"); return `l/${safe((p.length > 1 ? p[1] : id).slice(0, 6))}`; }
  return `b/${fnv1a(id) % RAIL_BOOK_SHARDS}`;
}

const railFiles = new Map<string, Promise<RailFile | null>>();
/** The rail file, or null when the server has none of that name. Revalidated once per visit (a 304 when unchanged). */
function loadRail(name: string): Promise<RailFile | null> {
  let p = railFiles.get(name);
  if (!p) {
    p = (async () => {
      const r = await fetch(url(`rail/${name}.json`), { cache: "no-cache" });
      if (r.status === 404 || r.status === 410) return null;
      if (!r.ok) throw new SemLoadError(`rail/${name}.json: ${r.status}`);
      if (/html/i.test(r.headers.get("content-type") ?? "")) return null;   // a host that answers unknown paths with the app's page
      let f: RailFile;
      try { f = (await r.json()) as RailFile; } catch { return null; }
      return f.format === 1 && Array.isArray(f.u) && f.r ? f : null;
    })();
    p.catch(() => railFiles.delete(name));
    railFiles.set(name, p);
  }
  return p;
}

function railItems(f: RailFile, id: string): Neighbour[] {
  const r = f.r[id];
  if (!r) return [];
  const out: Neighbour[] = [];
  for (let k = 0; k + 1 < r.length; k += 2) {
    const u = f.u[r[k]], score = r[k + 1] / 255;
    if (!u) continue;
    const i = u[1];
    if (u[0] === 0) out.push({ ...verseInfo(i, u[2] as string, u[3] as number | undefined, C.workOf("verse", u[2] as string)), score });
    else if (u[0] === 1) out.push({ ...talkInfo(i, u[2] as string, u[3] as string, u[4] as number, u[5] as number, u[6] as string, u[7] as string | null, u[8] as string | null, u[9] as string, C.workOf("talk", u[2] as string)), score });
    else if (u[0] === 2) out.push({ ...letterInfo(i, u[2] as string, u[3] as string, u[4] as string | null, u[5] as string | null, C.workOf("letter", u[2] as string)), score });
    else out.push({ ...bookInfo(i, u[2] as string, u[3] as string, u[4] as string, u[5] as number, u[6] as number, f.bt?.[u[3] as string], C.workOf("book", u[2] as string), u[7] as string), score });
  }
  return out;
}

/** What "Close in meaning" shows for a whole work, from its rail file: one small request. undefined when it has to be
 *  worked out from the neighbour files instead (an index without rail files, or the file could not be read). */
async function rail(kind: C.SemKind, id: string): Promise<Neighbour[] | undefined> {
  let f: RailFile | null;
  try { f = await loadRail(railFile(kind, id)); } catch { return undefined; }
  if (f) return railItems(f, id);
  // no such file: an index built before the rail files existed — or no text of that group has anything close
  const man = await loadManifest();
  return man.rail ? [] : undefined;
}

/**
 * Passages close in meaning to a work: a verse (id = file stem), a talk (optionally one segment), a letter, a prose
 * chapter. A text that holds nothing to compare (a talk without a transcript) has none; the second transcript file of
 * a recording never lists the first.
 */
export async function neighbours(kind: C.SemKind, id: string, opts: { seg?: number | null; limit?: number } = {}): Promise<Neighbour[]> {
  if (opts.seg == null && (opts.limit ?? RAIL_LIMIT) === RAIL_LIMIT) {
    const ready = await rail(kind, id);
    if (ready) return ready;
  }
  const { table } = await loadUnits();
  return neighboursOfUnits(C.unitsOf(table, kind, id, opts.seg), opts.limit);
}

/* ------------------------------------------------------------------------------------------------ map */
export interface MapData { xy: Uint16Array; cluster: Uint8Array }

export const loadMap = once(async (): Promise<MapData> => {
  const man = await loadManifest();
  const [xy, cl] = await Promise.all([fetchFile(man, "map.bin"), fetchFile(man, "cluster.bin")]);
  return { xy: new Uint16Array(xy), cluster: new Uint8Array(cl) };
});

export interface Region { id: number; label: string; terms: string[]; size: number; x: number; y: number; kinds: Partial<Record<C.SemKind, number>>; dominant: C.SemKind; share: number }
export interface Regions { format: number; k: number; width: number; height: number; clusters: Region[] }

export const loadClusters = once(async (): Promise<Regions> => {
  const man = await loadManifest();
  return JSON.parse(text(await fetchFile(man, "clusters.json"))) as Regions;
});

/** Bytes the first query downloads (from the manifest): raw and as compressed by the server (gzip level 6). */
export const firstQueryBytes = (m: C.Manifest) => ({ raw: m.first_query.raw, gzip: m.first_query.gzip });
