/**
 * The record table of the search index — public/pagefind/vani-table.json, written by scripts/build_search.mjs together
 * with the bundle it belongs to (one request, about 250 kB compressed).
 *
 * Pagefind answers a search with the ids of the records that hold the words, best match first, and nothing else; to
 * learn what a record is it has to be fetched. The table says of every id what kind of text it is, which book,
 * songbook or author, which collection and occasion, its date and place, and which talk a passage belongs to. With it
 * the page counts, filters, sorts and groups any result list by itself: at once, exactly, and the same way whatever
 * was searched before.
 *
 *  - A talk is ONE result however many of its passages hold the words ("unit"): verse, letter, book chapter, talk, song.
 *  - Counts beside a filter say what choosing that value would give, the other filters staying as they are — so a
 *    second year can be added to a first.
 *  - The place of a talk or letter is stored as the source file writes it; the place it belongs to comes from the
 *    places index (public/index/places.json: `as`, every spelling as found — else the name must match).
 *  - The time lens limits the texts that carry a date (talks and letters); verses, book chapters and songs carry none
 *    and are not limited by it.
 */
import { indexUrl } from "@/lib/data";
import { fold } from "@/lib/refs";
import type { Place } from "@/lib/types";
import { KINDS, PAGEFIND_BASE, type Kind } from "./base";

/** Filters of the search page, in the order they are shown. */
export const FACETS = ["kind", "book", "author", "collection", "category", "year", "place", "to"] as const;
export type Facet = (typeof FACETS)[number];
export type Selection = Record<Facet, string[]>;
export type FacetCounts = Record<Facet, Record<string, number>>;
/** A period (the time lens): ISO dates, either end open. */
export interface Period { from: string | null; to: string | null }
export const UNDATED = "Undated";
/** The kinds that carry a date: only these are listed under a date sort, and only these does the time lens limit. */
export const DATED_KINDS: Kind[] = ["Talk", "Letter"];

interface TableFile {
  v: number; stamp: string; prefix: string;
  /** every record id without the prefix, separated by spaces, in table order: verses, letters, book chapters, talk passages, songs */
  ids: string;
  n: { verse: number; letter: number; book: number; talk: number; song: number };
  verse: { runs: [number, number][]; books: string[] };
  letter: { date: string[]; place: number[] };
  book: { runs: [number, number][]; books: string[] };
  talk: { segs: number[]; date: string[]; place: number[]; coll: number[]; cat: number[]; colls: string[]; cats: string[] };
  song: { book: number[][]; author: number[]; books: string[]; authors: string[] };
  places: string[];
  /** the first word of every index chunk of the bundle, in order (tables written before 6 Dec 2026 have none) */
  chunks?: string[];
}

const KIND_NO: Record<Kind, number> = { Verse: 0, Talk: 1, Letter: 2, Book: 3, Song: 4 };
export const emptyCounts = (): FacetCounts => ({ kind: {}, book: {}, author: {}, collection: {}, category: {}, year: {}, place: {}, to: {} });
export const emptySelection = (): Selection => ({ kind: [], book: [], author: [], collection: [], category: [], year: [], place: [], to: [] });

/** The days a date covers: a whole year for "1966-00-00", a month for "1974-07-00"; null without a year. */
function span(date: string): [string, string] | null {
  if (!/^\d{4}/.test(date)) return null;
  const y = date.slice(0, 4), m = date.slice(5, 7), d = date.slice(8, 10);
  if (!m || m === "00") return [`${y}-01-01`, `${y}-12-31`];
  if (!d || d === "00") return [`${y}-${m}-01`, `${y}-${m}-31`];
  return [date.slice(0, 10), date.slice(0, 10)];
}
/** A date ("1972-03-15", "1972-03-00", "1972-00-00"; null or "" for none) touches the period; no date touches none — unless no period is set. */
export function datedIn(date: string | null | undefined, p: Period): boolean {
  if (!p.from && !p.to) return true;
  const s = date ? span(date) : null;
  return !!s && (!p.to || s[0] <= p.to) && (!p.from || s[1] >= p.from);
}
const placeKey = (s: string) => fold(s).replace(/[^a-z0-9]+/g, "");

/** What a tally gives: which of the units pass, and the counts beside every filter. */
export interface Tally {
  /** the units that pass the selection and the period, in the order given */
  pass: number[];
  counts: FacetCounts;
  /** talks and letters that pass the selection but lie outside the period, or carry no date while a period is set */
  outside: number;
}

export class SearchTable {
  readonly stamp: string;
  /** records of the index (talk passages counted one by one) */
  readonly records: number;
  /** results there can be: verses + letters + book chapters + talks + songs */
  readonly units: number;
  readonly unitsOf: Record<Kind, number>;
  /** talk passages in the index */
  readonly passages: number;
  /** every value of a filter that occurs, as it stands in the address */
  readonly values: Record<Facet, string[]>;
  /** place value (the slug of the places index, or the name as found) → what to call it */
  readonly placeNames: Record<string, string> = {};
  /** place values that are places of the places index (they have a page: /places/<slug>) */
  readonly placeSlugs = new Set<string>();
  /** the first word of every index chunk, in order ([] when the table does not say) */
  readonly chunkStarts: string[];
  /** the recipients of the letters are loaded (vani-to.json, for the filter "to": a person's slug, "letters to this person") */
  hasRecipients = false;
  private readonly letterUnits: [number, number];

  private readonly ids: string[];
  private readonly rows = new Map<string, number>();
  private readonly unitOfRow: Int32Array;
  /** unit → its first record (a talk's passages follow it) */
  private readonly firstRow: Int32Array;
  private readonly kinds: Uint8Array;
  private readonly dates: string[];
  private readonly cols: Record<Exclude<Facet, "kind">, Int32Array>;
  /** a song in several songbooks: the numbers of the further ones */
  private readonly moreBooks = new Map<number, number[]>();
  /** a letter addressed to several people: the numbers of the further recipients */
  private readonly moreTo = new Map<number, number[]>();
  private readonly numberOf: Record<Facet, Map<string, number>>;

  constructor(f: TableFile, places: Place[] | null) {
    this.stamp = f.stamp;
    const ids = f.ids.split(" ").map((x) => f.prefix + x);
    this.ids = ids;
    this.records = ids.length;
    this.chunkStarts = Array.isArray(f.chunks) ? f.chunks : [];
    const nV = f.n.verse, nL = f.n.letter, nB = f.n.book, nT = f.talk.segs.length, nS = f.n.song;
    this.units = nV + nL + nB + nT + nS;
    this.unitsOf = { Verse: nV, Letter: nL, Book: nB, Talk: nT, Song: nS };
    this.passages = f.n.talk;
    const uL = nV, uB = uL + nL, uT = uB + nB, uS = uT + nT;

    // record → unit, unit → first record
    const unitOfRow = new Int32Array(ids.length);
    const firstRow = new Int32Array(this.units);
    let row = 0;
    for (let u = 0; u < uT; u++) { firstRow[u] = row; unitOfRow[row++] = u; }
    for (let t = 0; t < nT; t++) { firstRow[uT + t] = row; for (let k = f.talk.segs[t]; k > 0; k--) unitOfRow[row++] = uT + t; }
    for (let s = 0; s < nS; s++) { firstRow[uS + s] = row; unitOfRow[row++] = uS + s; }
    if (row !== ids.length) throw new Error("the search table does not add up");
    this.unitOfRow = unitOfRow;
    this.firstRow = firstRow;
    for (let i = 0; i < ids.length; i++) this.rows.set(ids[i], i);

    // unit → kind, date
    const kinds = new Uint8Array(this.units);
    kinds.fill(KIND_NO.Verse, 0, uL); kinds.fill(KIND_NO.Letter, uL, uB); kinds.fill(KIND_NO.Book, uB, uT); kinds.fill(KIND_NO.Talk, uT, uS); kinds.fill(KIND_NO.Song, uS);
    this.kinds = kinds;
    const dates = new Array<string>(this.units).fill("");
    for (let i = 0; i < nL; i++) dates[uL + i] = f.letter.date[i] ?? "";
    for (let i = 0; i < nT; i++) dates[uT + i] = f.talk.date[i] ?? "";
    this.dates = dates;

    // the values of each filter, and for every unit the number of its value (-1: it has none)
    const list = (): { values: string[]; no: Map<string, number>; at: (v: string) => number } => {
      const values: string[] = []; const no = new Map<string, number>();
      return { values, no, at: (v) => { let i = no.get(v); if (i === undefined) { i = values.length; values.push(v); no.set(v, i); } return i; } };
    };
    const col = () => new Int32Array(this.units).fill(-1);
    const book = list(), author = list(), collection = list(), category = list(), year = list(), place = list(), to = list();
    const cBook = col(), cAuthor = col(), cColl = col(), cCat = col(), cYear = col(), cPlace = col(), cTo = col();
    this.letterUnits = [uL, nL];
    this.addTo = to.at;

    let u = 0;
    for (const [b, n] of f.verse.runs) { const v = book.at(f.verse.books[b]); for (let k = 0; k < n; k++) cBook[u++] = v; }
    u = uB;
    for (const [b, n] of f.book.runs) { const v = book.at(f.book.books[b]); for (let k = 0; k < n; k++) cBook[u++] = v; }
    for (let s = 0; s < nS; s++) {
      const bs = f.song.book[s] ?? [];
      if (bs.length) cBook[uS + s] = book.at(f.song.books[bs[0]]);
      if (bs.length > 1) this.moreBooks.set(uS + s, bs.slice(1).map((b) => book.at(f.song.books[b])));
      const a = f.song.author[s];
      if (a >= 0) cAuthor[uS + s] = author.at(f.song.authors[a]);
    }
    for (let t = 0; t < nT; t++) {
      cColl[uT + t] = collection.at(f.talk.colls[f.talk.coll[t]] ?? "");
      const c = f.talk.cat[t];
      if (c >= 0) cCat[uT + t] = category.at(f.talk.cats[c]);
    }
    // years in order, "Undated" last
    const years = new Set<string>();
    for (let i = uL; i < uB; i++) if (/^\d{4}/.test(dates[i])) years.add(dates[i].slice(0, 4));
    for (let i = uT; i < uS; i++) if (/^\d{4}/.test(dates[i])) years.add(dates[i].slice(0, 4));
    for (const y of [...years].sort()) year.at(y);
    const dated = (i: number) => { cYear[i] = year.at(/^\d{4}/.test(dates[i]) ? dates[i].slice(0, 4) : UNDATED); };
    for (let i = uL; i < uB; i++) dated(i);
    for (let i = uT; i < uS; i++) dated(i);

    // places: the place of the places index a name as found belongs to; a name it does not know stands for itself
    const byAsFound = new Map<string, Place>(), byName = new Map<string, Place>();
    for (const p of places ?? []) { byName.set(placeKey(p.name), p); byName.set(placeKey(p.slug), p); for (const a of (p as Place & { as?: string[] }).as ?? []) byAsFound.set(a, p); }
    const placeOf = f.places.map((raw) => {
      const p = byAsFound.get(raw) ?? byName.get(placeKey(raw));
      if (p) { this.placeNames[p.slug] = p.name; this.placeSlugs.add(p.slug); return place.at(p.slug); }
      const name = raw.trim();
      if (!name || /^unknown/i.test(name)) return -1;
      this.placeNames[name] = name;
      return place.at(name);
    });
    for (let i = 0; i < nL; i++) { const p = f.letter.place[i]; if (p >= 0) cPlace[uL + i] = placeOf[p]; }
    for (let t = 0; t < nT; t++) { const p = f.talk.place[t]; if (p >= 0) cPlace[uT + t] = placeOf[p]; }

    this.cols = { book: cBook, author: cAuthor, collection: cColl, category: cCat, year: cYear, place: cPlace, to: cTo };
    this.values = { kind: [...KINDS], book: book.values, author: author.values, collection: collection.values, category: category.values, year: year.values, place: place.values, to: to.values };
    this.numberOf = { kind: new Map(KINDS.map((k) => [k as string, KIND_NO[k]])), book: book.no, author: author.no, collection: collection.no, category: category.no, year: year.no, place: place.no, to: to.no };
  }

  private readonly addTo: (v: string) => number;
  /** The recipients of every letter (vani-to.json, written with this table): the first-named in the column, the others
   *  beside it, like a song's further songbooks. False when the file does not fit this table. */
  setRecipients(f: RecipientsFile): boolean {
    const [uL, nL] = this.letterUnits;
    if (this.hasRecipients) return true;
    if (f.stamp !== this.stamp || !Array.isArray(f.to) || !Array.isArray(f.people) || f.to.length !== nL) return false;
    const col = this.cols.to;
    for (let i = 0; i < nL; i++) {
      const rs = (f.to[i] ?? []).map((k) => this.addTo(f.people[k]));
      if (rs.length) col[uL + i] = rs[0];
      if (rs.length > 1) this.moreTo.set(uL + i, rs.slice(1));
    }
    this.hasRecipients = true;
    return true;
  }

  /** The result a record belongs to (a talk for each of its passages); -1 for an id the table does not know. */
  unitOf(id: string): number {
    const r = this.rows.get(id);
    return r === undefined ? -1 : this.unitOfRow[r];
  }
  /** Where a record stands in the index (verses in the order of the books, letters and talks by date within their collection). */
  rowOf(id: string): number { return this.rows.get(id) ?? -1; }
  /** The records of a result: one, or every passage of a talk in order. */
  idsOfUnit(unit: number): string[] {
    const from = this.firstRow[unit], to = unit + 1 < this.units ? this.firstRow[unit + 1] : this.ids.length;
    return this.ids.slice(from, to);
  }
  /** The kind of a record — the same call as on a Map, which this table replaces in older code. */
  get(id: string): Kind | undefined {
    const u = this.unitOf(id);
    return u < 0 ? undefined : this.kindOf(u);
  }
  kindOf(unit: number): Kind { return KINDS.find((k) => KIND_NO[k] === this.kinds[unit])!; }
  /** "" when the text carries no date (verses, books, songs, undated letters). */
  dateOf(unit: number): string { return this.dates[unit]; }
  hasYear(unit: number): boolean { return /^\d{4}/.test(this.dates[unit]); }
  /** Talks and letters are dated texts; verses, book chapters and songs are not. */
  isDatedKind(unit: number): boolean { const k = this.kinds[unit]; return k === KIND_NO.Talk || k === KIND_NO.Letter; }
  /** Inside the period: a talk or letter whose date touches it; any verse, book chapter or song (they carry no date). */
  inPeriod(unit: number, p: Period): boolean {
    if (!p.from && !p.to) return true;
    return !this.isDatedKind(unit) || datedIn(this.dates[unit], p);
  }
  /** 0, 1, … every unit of the index, in table order (made once). */
  everyUnit(): number[] {
    if (!this.every) this.every = Array.from({ length: this.units }, (_, i) => i);
    return this.every;
  }
  private every: number[] | null = null;
  /** The units with a year, oldest or newest first (a whole-year or whole-month date stands at its first day); ties keep their order. */
  byDate(units: number[], newestFirst: boolean): number[] {
    const dated = units.filter((u) => this.hasYear(u));
    const at = new Map(dated.map((u, i) => [u, i]));
    const key = (u: number) => this.dates[u].slice(0, 10).replace(/-00/g, "-01");
    return dated.sort((a, b) => { const c = key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0; return (newestFirst ? -c : c) || at.get(a)! - at.get(b)!; });
  }
  /** The value a unit has for a filter, as it stands in the address (the first songbook of a song); null when it has none. */
  valueOf(f: Exclude<Facet, "kind">, unit: number): string | null {
    const v = this.cols[f][unit];
    return v >= 0 ? this.values[f][v] : null;
  }

  /** The selection as sets of value numbers, one per filter (null: the filter is open). A value the table does not know selects nothing. */
  private compile(sel: Selection): (Set<number> | null)[] {
    return FACETS.map((f) => (sel[f].length ? new Set(sel[f].map((v) => this.numberOf[f].get(v) ?? -2)) : null));
  }
  private has(fi: number, unit: number, set: Set<number>): boolean {
    const f = FACETS[fi];
    if (f === "kind") return set.has(this.kinds[unit]);
    const v = this.cols[f][unit];
    if (v >= 0 && set.has(v)) return true;
    const more = f === "book" ? this.moreBooks.get(unit) : f === "to" ? this.moreTo.get(unit) : undefined;
    if (more) for (const b of more) if (set.has(b)) return true;
    return false;
  }
  private add(counts: FacetCounts, f: Facet, unit: number) {
    const c = counts[f];
    if (f === "kind") { const k = this.kindOf(unit); c[k] = (c[k] ?? 0) + 1; return; }
    const v = this.cols[f][unit];
    if (v >= 0) { const name = this.values[f][v]; c[name] = (c[name] ?? 0) + 1; }
    const more = f === "book" ? this.moreBooks.get(unit) : f === "to" ? this.moreTo.get(unit) : undefined;
    if (more) for (const b of more) { const name = this.values[f][b]; c[name] = (c[name] ?? 0) + 1; }
  }

  /**
   * `units` (each once; null = every unit of the index) against the selection and the period: the ones that pass, in
   * the order given, and for every filter how many units each of its values gives while the other filters stay as
   * they are.
   */
  tally(units: ArrayLike<number> | null, sel: Selection, period: Period): Tally {
    const sets = this.compile(sel);
    const counts = emptyCounts();
    const pass: number[] = [];
    const lens = !!(period.from || period.to);
    let outside = 0;
    const n = units ? units.length : this.units;
    for (let i = 0; i < n; i++) {
      const u = units ? units[i] : i;
      let failed = -1, fails = 0;
      for (let fi = 0; fi < FACETS.length && fails < 2; fi++) { const set = sets[fi]; if (set && !this.has(fi, u, set)) { fails++; failed = fi; } }
      if (fails > 1) continue;
      if (lens && !this.inPeriod(u, period)) { if (!fails) outside++; continue; }
      if (fails === 1) { this.add(counts, FACETS[failed], u); continue; }
      pass.push(u);
      for (const f of FACETS) this.add(counts, f, u);
    }
    return { pass, counts, outside };
  }
}

/* ------------------------------------------------------------------ loading */
let table: Promise<SearchTable | null> | null = null;
let now: SearchTable | null = null;

async function json<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const r = await fetch(url, init);
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return null;
    return (await r.json()) as T;
  } catch { return null; }
}
/** The stamp of the search bundle on the server (the hash in pagefind-entry.json), or null when it cannot be read. */
async function bundleStamp(): Promise<string | null> {
  const entry = await json<{ languages?: Record<string, { hash?: string }> }>(`${PAGEFIND_BASE}pagefind-entry.json`, { cache: "no-cache" });
  return entry?.languages?.en?.hash ?? null;
}
/**
 * The record table, loaded once per visit — or null when it cannot be had (an older bundle without one, a failed
 * request). A table that belongs to another bundle than the one on the server (the two were fetched across a release)
 * is fetched afresh once, then given up: counts from the wrong table would be wrong. A later call tries again.
 */
export function loadTable(): Promise<SearchTable | null> {
  if (!table) {
    const p = (async () => {
      const url = `${PAGEFIND_BASE}vani-table.json`;
      const [stamp, first, places] = await Promise.all([bundleStamp(), json<TableFile>(url), json<Place[]>(indexUrl("places.json"))]);
      let file = first;
      if (file && stamp && file.stamp !== stamp) file = await json<TableFile>(url, { cache: "reload" });
      if (!file || file.v !== 1 || (stamp && file.stamp !== stamp)) return null;
      try { now = new SearchTable(file, places); } catch { now = null; }
      return now;
    })();
    table = p;
    void p.then((t) => { if (!t && table === p) table = null; });      // a later call tries again
  }
  return table;
}
/** vani-to.json: every recipient of each letter, in the order of the table's letters (scripts/build_search.mjs). */
export interface RecipientsFile { v: number; stamp: string; to: number[][]; people: string[] }
/**
 * The recipients of the letters, added to the table — fetched only when the address asks for "letters to" a person
 * (?to=), not with the first search (finding A9c-05). Resolves true when the table knows them, false when the file is
 * missing or belongs to another bundle.
 */
export async function loadRecipients(t: SearchTable): Promise<boolean> {
  if (t.hasRecipients) return true;
  const f = await json<RecipientsFile>(`${PAGEFIND_BASE}vani-to.json`);
  return !!f && f.v === 1 && t.setRecipients(f);
}
/** The table if it is in memory now. */
export const tableInMemory = (): SearchTable | null => now;
