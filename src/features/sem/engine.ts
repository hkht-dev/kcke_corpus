/**
 * Search by meaning — loading and querying, in the reader's browser. Everything comes from /index/sem/ (fetched through
 * the app's fetch, which carries the access pass); nothing is sent anywhere. Files are fetched once per visit and only
 * when needed: the manifest first (always revalidated), then each file with its checksum in the address, so a browser
 * cache never mixes two builds.
 *
 *   loadSearch()          the files the first query needs (≈ 5 MB raw, ≈ 3 MB compressed; see manifest.first_query)
 *   search(q, options)    the best units for a thought: { hits, parsed (known / unknown words), ms }
 *   embed(text)           the meaning vector of a text (null when none of its words has one)
 *   neighbours(kind, id)  passages close in meaning to a work, from one neighbour file (+ the unit table)
 *   loadUnits / loadMap / loadClusters    the unit table, the 2-D map and its labelled regions
 */
import { corpusUrl, getJSON, indexUrl } from "@/lib/data";
import { BOOK_TITLES, catLabel, rawPath, to, verseBook, verseLabel } from "@/lib/refs";
import type { RawLecture, RawLetter, RawProse, RawVerse } from "@/lib/types";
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

let manifest: Promise<C.Manifest> | null = null;
/** The manifest, revalidated once per visit. A missing index is remembered for the visit (one request, never repeated);
 *  any other failure is retried on the next call. */
export function loadManifest(): Promise<C.Manifest> {
  return (manifest ??= (async () => {
    const r = await fetch(url("manifest.json"), { cache: "no-cache" });
    if (r.status === 404 || r.status === 410) throw new SemMissing();
    if (!r.ok) throw new Error(`The meaning index could not be loaded (${r.status}).`);
    // a host that answers an unknown path with the app's own page has no index either
    if (/html/i.test(r.headers.get("content-type") ?? "")) throw new SemMissing();
    let m: C.Manifest;
    try { m = (await r.json()) as C.Manifest; } catch { throw new SemMissing(); }
    if (m.format !== 1) throw new Error(`The meaning index is in an unknown format (${m.format}).`);
    return m;
  })().catch((e: unknown) => { if (!isMissing(e)) manifest = null; throw e; }));
}

async function fetchFile(m: C.Manifest, f: string): Promise<ArrayBuffer> {
  const meta = m.files[f];
  const r = await fetch(`${url(f)}?v=${meta ? meta.sha256.slice(0, 12) : encodeURIComponent(m.built)}`);
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  const b = await r.arrayBuffer();
  if (meta && b.byteLength !== meta.bytes) throw new Error(`${f} is ${b.byteLength} bytes, the manifest says ${meta.bytes}: the meaning index on the server is incomplete.`);
  return b;
}
const text = (b: ArrayBuffer) => new TextDecoder().decode(b);

export interface Units { man: C.Manifest; table: C.UnitTable }

export const loadUnits = once(async (): Promise<Units> => {
  const man = await loadManifest();
  const table = C.buildUnits(JSON.parse(text(await fetchFile(man, "labels.json"))) as C.Labels);
  if (table.n !== man.counts.units) throw new Error("labels.json does not match the manifest.");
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
  if (words.nDense !== man.counts.dense_words || words.index.size !== man.counts.words) throw new Error("words.txt does not match the manifest.");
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
}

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
  return { query, kinds: kindKey, parsed, hits, ms: performance.now() - t0, qv, weight: (s) => weights.get(s) ?? 0 };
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

export function describe(t: C.UnitTable, i: number): UnitInfo {
  const L = t.labels, r = t.row[i], work = C.workKey(t, i);
  switch (t.kind[i]) {
    case 0: {
      const id = L.verse.ids[r], end = L.verse.end[String(r)];
      return { i, kind: "verse", id, work, title: verseLabel(id) + (end ? `–${end}` : ""), sub: BOOK_TITLES[verseBook(id)], href: to.verse(id), file: rawPath.verse(id) };
    }
    case 1: {
      const [id, col, title, date, place, cat, segs] = L.talk[r];
      const seg = t.part[i], total = Array.isArray(segs) ? segs.length : segs;
      return {
        i, kind: "talk", id, work, title, date, place, seg, file: rawPath.lecture(id, col as never),
        sub: [cat ? catLabel(cat) : "", total > 1 ? `part ${seg} of ${total}` : ""].filter(Boolean).join(" · "),
        href: to.lecture(id, seg),
      };
    }
    case 2: {
      const [id, toWhom, date, place] = L.letter[r];
      return { i, kind: "letter", id, work, title: toWhom ? `Letter to ${toWhom}` : "Letter", date, place, href: to.letter(id), file: rawPath.letter(id) };
    }
    default: {
      const [stem, code, ctitle, , offs] = L.book.rows[r];
      const j = t.part[i], total = offs.length / 2;
      return {
        i, kind: "book", id: stem, work, title: ctitle || stem, href: to.proseChapter(code, stem), file: rawPath.prose(code, stem),
        sub: [L.book.titles[code], total > 1 ? `passage ${j + 1} of ${total}` : ""].filter(Boolean).join(" · "),
        span: [offs[2 * j], offs[2 * j + 1]],
      };
    }
  }
}

/** The unit's own words, cut from its stage 3 file exactly as scripts/sem/build_sem.py cut them. */
export function textOf(u: UnitInfo, raw: unknown): string {
  if (u.kind === "verse") {
    const v = raw as RawVerse;
    const pur = v.purport_full || (v.purport_paragraphs ?? []).map((p) => p.text || "").join("\n\n");
    return [(v.translation || "").trim(), pur.trim()].filter(Boolean).join("\n\n");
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
  return u.span ? full.slice(u.span[0], u.span[1]) : full;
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
  return pick.sort((a, b) => b.score - a.score || a.i - b.i).map((x) => ({ ...describe(table, x.i), score: x.score }));
}

/** Passages close in meaning to a work: a verse (id = file stem), a talk (optionally one segment), a letter, a prose chapter. */
export async function neighbours(kind: C.SemKind, id: string, opts: { seg?: number | null; limit?: number } = {}): Promise<Neighbour[]> {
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
