/* Data of the Question atlas: the URL state, the compact table used for instant filtering (asked/all.json), the two
   facets "kind of question" and "who asked" (two columns of that table when the generator has written them, otherwise
   read from the year files) and the counting behind the charts.
   Nothing here is hard-coded: every total comes from asked/index.json or is counted from the rows. */
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getJSON } from "@/lib/data";
import { kgUrl, type KgAskedAll, type KgAskedIndex, type KgAskedItem, type KgAskedRow } from "@/lib/kg";
import { catLabel, fold } from "@/lib/refs";
import { CAT_GROUPS, catGroup, talkInLens, type CatGroup } from "@/features/lectures/lib";
import { human } from "../atlas/shared";

/* ------------------------------------------------------------------ URL state */
/** `who` values that are not a person: an asker the transcript labels but does not name, no asker recorded at all, and
    the questions Śrīla Prabhupāda himself put to those present (marked by a reviewed list: KgAskedItem.own, whoIx -3). */
export const UNNAMED = "_unnamed";
export const UNRECORDED = "_none";
export const OWN = "_own";
export type Sort = "date" | "-date";
export interface Filters {
  y: number | null; type: string | null; cat: CatGroup | null; tag: string | null; who: string | null; ans: 0 | 1 | null;
  q: string; sort: Sort;
  /** the questions of one talk (its id; a talk page links here: talks-ui's request A10b-08) */ talk: string | null;
}
export type FilterKey = "y" | "type" | "cat" | "tag" | "who" | "ans" | "q" | "talk";
export const FILTER_KEYS: FilterKey[] = ["y", "type", "cat", "tag", "who", "ans", "q", "talk"];

export function readFilters(sp: URLSearchParams): Filters {
  const y = Number(sp.get("y")), cat = sp.get("cat"), ans = sp.get("ans");
  return {
    y: sp.get("y") && Number.isInteger(y) ? y : null,
    type: sp.get("type") || null,
    cat: cat && (CAT_GROUPS as readonly string[]).includes(cat) ? (cat as CatGroup) : null,
    tag: sp.get("tag") || null,
    who: sp.get("who") || null,
    ans: ans === "1" ? 1 : ans === "0" ? 0 : null,
    q: sp.get("q") ?? "",
    sort: sp.get("sort") === "-date" ? "-date" : "date",
    talk: sp.get("talk") || null,
  };
}
export const anyFilter = (f: Filters) => f.y != null || !!f.type || !!f.cat || !!f.tag || !!f.who || f.ans != null || !!f.q.trim() || !!f.talk;

/* ------------------------------------------------------------------ labels */
export const kindOfTalkLabel = (g: CatGroup) => (g === "other" ? "Other occasions" : catLabel(g));
/** The kinds of question as the charts group them: every kind that holds at least 1 % of the questions keeps its own bar,
    the small ones (and any kind the index does not know) are counted together as "other". */
export interface TypeGroups { keys: string[]; index: Map<string, number>; of: (raw: string) => number }
const groupCache = new WeakMap<KgAskedIndex, TypeGroups>();
export function typeGroupsOf(index: KgAskedIndex): TypeGroups {
  let g = groupCache.get(index);
  if (g) return g;
  const main = Object.entries(index.byType).filter(([k, n]) => k !== "other" && n >= index.total * 0.01).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const keys = [...main, "other"];
  const idx = new Map(keys.map((k, i) => [k, i] as const));
  const other = keys.length - 1;
  g = { keys, index: idx, of: (raw) => idx.get(raw) ?? other };
  groupCache.set(index, g);
  return g;
}
/** "practical_question" -> "Practical question"; the folded group is "Other". */
export const typeLabel = (k: string) => (k === "other" ? "Other" : human(k));

/* ------------------------------------------------------------------ the compact table */
export interface Dated { d: string | null; dp: string | null }
export interface Table {
  n: number; rows: KgAskedRow[]; tags: string[]; tagIndex: Map<string, number>;
  year: Int16Array; ans: Uint8Array; /** index into CAT_GROUPS */ cat: Uint8Array;
  /** index into shardIds, and the row's position inside that year file */ shard: Uint8Array; pos: Int32Array; shardIds: string[];
  /** date of the talk, read from the talk id (YYMMDD_…); the year alone when the id says nothing else */ dates: Dated[];
  hay: string[] | null;
}
const TALK_DATE = /^(\d\d)(\d\d)(\d\d)_/;
function datedOf(talk: string, y: number | null): Dated {
  const m = TALK_DATE.exec(talk);
  if (m && y != null && 1900 + Number(m[1]) === y) {
    const mm = Number(m[2]), dd = Number(m[3]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) return { d: `${y}-${m[2]}-${m[3]}`, dp: null };
    if (mm >= 1 && mm <= 12) return { d: null, dp: `${y}-${m[2]}` };
  }
  return { d: null, dp: y != null ? String(y) : null };
}
const tables = new WeakMap<KgAskedAll, Table>();
export function tableOf(all: KgAskedAll): Table {
  let t = tables.get(all);
  if (t) return t;
  const rows = all.rows, n = rows.length;
  const catOf = all.cats.map((c) => CAT_GROUPS.indexOf(catGroup(c)));
  const year = new Int16Array(n), ans = new Uint8Array(n), cat = new Uint8Array(n), shard = new Uint8Array(n), pos = new Int32Array(n);
  const shardIds: string[] = []; const shardIx = new Map<string, number>(); const seen: number[] = [];
  const dates: Dated[] = new Array(n);
  let lastTalk = "", lastDated: Dated = { d: null, dp: null };
  for (let i = 0; i < n; i++) {
    const r = rows[i];
    year[i] = r[2] ?? 0; ans[i] = r[5]; cat[i] = catOf[r[6]] ?? CAT_GROUPS.length - 1;
    let s = shardIx.get(r[4]);
    if (s === undefined) { s = shardIds.length; shardIx.set(r[4], s); shardIds.push(r[4]); seen.push(0); }
    shard[i] = s; pos[i] = seen[s]++;
    if (r[3] !== lastTalk) { lastTalk = r[3]; lastDated = datedOf(r[3], r[2]); }
    dates[i] = lastDated;
  }
  t = { n, rows, tags: all.tags, tagIndex: new Map(all.tags.map((x, i) => [x, i] as const)), year, ans, cat, shard, pos, shardIds, dates, hay: null };
  tables.set(all, t);
  return t;
}
const NON_ASCII = /[^\x00-\x7f]/;
/** The wording of every question, folded for a search that ignores case and diacritics ("krsna" finds "Kṛṣṇa"). */
function hayOf(t: Table): string[] {
  if (!t.hay) t.hay = t.rows.map((r) => (NON_ASCII.test(r[1]) ? fold(r[1]) : r[1].toLowerCase()));
  return t.hay;
}

/* ------------------------------------------------------------------ the two facets: kind of question, who asked */
export interface Person { slug: string; name: string; n: number }
export interface Facets {
  /** index into TypeGroups.keys */ type: Uint8Array;
  /** ≥ 0: index into people · -1: labelled but not named · -2: no asker recorded · -3: Śrīla Prabhupāda's own question */ who: Int32Array;
  people: Person[]; slugIndex: Map<string, number>;
}
export interface FacetState { facets: Facets | null; done: number; total: number; error: unknown; retry: () => void }
const facetCache = new WeakMap<KgAskedAll, Facets>();
export const shardPath = (id: string) => `asked/${id}.json`;

/** The two facets as columns of asked/all.json — `types` (the kinds), `people` ([slug, name] of every asker with a
    person page) and two more elements in every row: the index of its kind, and of its asker (-1: labelled but not
    named, -2: none recorded, -3: Śrīla Prabhupāda's own question; anything else below 0 is read as "none recorded").
    The generator writes them from its next run
    (request A9c-04); a table without them, or with one index out of range, gives null and the year files are read
    instead — the page never shows a figure from a column it cannot trust. */
export function facetsFromColumns(all: KgAskedAll, index: KgAskedIndex): Facets | null {
  const types = (all as { types?: unknown }).types, ppl = (all as { people?: unknown }).people;
  const rows = all.rows as unknown as unknown[][];
  if (!Array.isArray(types) || !Array.isArray(ppl) || !rows.length || rows[0].length < 10) return null;
  const groups = typeGroupsOf(index);
  const typeOf = types.map((t) => groups.of(String(t)));
  const people: Person[] = []; const slugIndex = new Map<string, number>();
  for (const p of ppl as unknown[]) {
    if (!Array.isArray(p) || typeof p[0] !== "string" || !p[0] || slugIndex.has(p[0])) return null;
    slugIndex.set(p[0], people.length);
    people.push({ slug: p[0], name: typeof p[1] === "string" && p[1] ? p[1] : p[0], n: 0 });
  }
  const n = rows.length;
  const type = new Uint8Array(n), who = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const ti = rows[i][8], wi = rows[i][9];
    if (typeof ti !== "number" || !Number.isInteger(ti) || ti < 0 || ti >= typeOf.length) return null;
    if (typeof wi !== "number" || !Number.isInteger(wi) || wi >= people.length) return null;
    type[i] = typeOf[ti];
    who[i] = wi >= -1 || wi === -3 ? wi : -2;
    if (wi >= 0) people[wi].n++;
  }
  return { type, who, people, slugIndex };
}
/** The facets that need no reading: those counted before (kept per table), or the columns of the table. */
function facetsAtHand(all: KgAskedAll, index: KgAskedIndex): Facets | null {
  let f = facetCache.get(all) ?? null;
  if (!f) { f = facetsFromColumns(all, index); if (f) facetCache.set(all, f); }
  return f;
}

/** The two facets of every question. From the columns of asked/all.json when it has them: nothing more is read.
    Otherwise every year file is read once, in the background (two at a time), starting when `want`; the files stay in
    the query cache, so the cards of the list find them there. */
export function useFacets(all: KgAskedAll | undefined, index: KgAskedIndex | undefined, want: boolean): FacetState {
  const qc = useQueryClient();
  const atHand = useMemo(() => (all && index ? facetsAtHand(all, index) : null), [all, index]);
  const [state, setState] = useState<{ facets: Facets | null; done: number; error: unknown }>({ facets: null, done: 0, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!all || !index || atHand) return;
    const cached = facetCache.get(all);
    if (cached) { setState({ facets: cached, done: index.shards.length, error: null }); return; }
    if (!want) return;
    let dead = false;
    const table = tableOf(all), groups = typeGroupsOf(index);
    const byId = new Map<string, number>();
    table.rows.forEach((r, i) => byId.set(r[0], i));
    const type = new Uint8Array(table.n).fill(groups.keys.length - 1);
    const who = new Int32Array(table.n).fill(-2);
    const people: Person[] = []; const slugIndex = new Map<string, number>(); const names: Map<string, number>[] = [];
    const ids = index.shards.map((s) => s.id);
    let next = 0, done = 0;
    setState({ facets: null, done: 0, error: null });
    const worker = async () => {
      while (!dead && next < ids.length) {
        const p = shardPath(ids[next++]);
        const items = await qc.fetchQuery({ queryKey: ["kg", p], queryFn: () => getJSON<KgAskedItem[]>(kgUrl(p)), staleTime: Infinity });
        if (dead) return;
        for (const it of items) {
          const i = byId.get(it.id);
          if (i === undefined) continue;
          type[i] = groups.of(it.type);
          if (it.whoSlug) {
            let w = slugIndex.get(it.whoSlug);
            if (w === undefined) { w = people.length; slugIndex.set(it.whoSlug, w); people.push({ slug: it.whoSlug, name: it.who, n: 0 }); names.push(new Map()); }
            who[i] = w; people[w].n++;
            names[w].set(it.who, (names[w].get(it.who) ?? 0) + 1);
          } else who[i] = it.own ? -3 : it.who ? -1 : -2;
        }
        done++;
        setState((s) => ({ ...s, done }));
      }
    };
    Promise.all([worker(), worker()]).then(() => {
      if (dead) return;
      // a name is written in more than one way now and then ("Puṣṭa Kṛṣṇa", "Pusta Kṛṣṇa"): the commonest spelling stands for the person
      people.forEach((p, w) => { let best = p.name, top = 0; for (const [name, k] of names[w]) if (k > top) { top = k; best = name; } p.name = best; });
      const f: Facets = { type, who, people, slugIndex };
      facetCache.set(all, f);
      setState({ facets: f, done: ids.length, error: null });
    }).catch((error: unknown) => { if (!dead) setState((s) => ({ ...s, error })); });
    return () => { dead = true; };
  }, [all, index, atHand, want, qc, attempt]);
  const total = index?.shards.length ?? 0;
  const retry = () => setAttempt((a) => a + 1);
  return atHand ? { facets: atHand, done: total, total, error: null, retry } : { ...state, total, retry };
}

/* ------------------------------------------------------------------ counting */
export interface Lens { active: boolean; from: string | null; to: string | null }
const lensCache = new WeakMap<Table, { key: string; mask: Uint8Array }>();
function lensMask(t: Table, lens: Lens): Uint8Array | null {
  if (!lens.active) return null;
  const key = `${lens.from}|${lens.to}`;
  const hit = lensCache.get(t);
  if (hit && hit.key === key) return hit.mask;
  const mask = new Uint8Array(t.n);
  let last: Dated | null = null, ok = false;
  for (let i = 0; i < t.n; i++) { const d = t.dates[i]; if (d !== last) { last = d; ok = talkInLens(d, lens); } mask[i] = ok ? 1 : 0; }
  lensCache.set(t, { key, mask });
  return mask;
}

export interface Counts {
  /** rows that pass every filter, in the order of the list */ matches: Int32Array;
  /** a filter on the kind of question or on the asker is set and the year files are still being read */ pending: boolean;
  years: number[]; yearYes: number[]; yearNo: number[];
  /** totals of the two answer states with every filter but the answer filter itself */ yes: number; no: number;
  cat: number[]; tag: number[];
  /** null while it cannot be counted yet */ type: number[] | null;
  people: Int32Array | null; unnamed: number; unrecorded: number; /** his own questions */ own: number;
  /** questions inside the time lens (all of them when no lens is set) */ inLens: number;
}
const Y = 1, T = 2, C = 4, G = 8, W = 16, A = 32;

/** One pass over the table. Each chart counts the rows that pass every filter except its own, so a chart always shows
    what choosing another of its marks would give. */
export function countAtlas(t: Table, index: KgAskedIndex, facets: Facets | null, f: Filters, lens: Lens): Counts {
  const groups = typeGroupsOf(index);
  const years = Object.keys(index.byYear).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  const yearIx = new Map(years.map((y, i) => [y, i] as const));
  const yearYes = years.map(() => 0), yearNo = years.map(() => 0);
  const cat = CAT_GROUPS.map(() => 0), tag = t.tags.map(() => 0);
  const type = facets ? groups.keys.map(() => 0) : null;
  const people = facets ? new Int32Array(facets.people.length) : null;
  let unnamed = 0, unrecorded = 0, own = 0, yes = 0, no = 0, inLens = 0;

  const tokens = fold(f.q).split(/\s+/).filter(Boolean);
  const hay = tokens.length ? hayOf(t) : null;
  const mask = lensMask(t, lens);
  const fy = f.y, fa = f.ans;
  const fc = f.cat ? CAT_GROUPS.indexOf(f.cat) : -1;
  const ft = f.tag ? t.tagIndex.get(f.tag) ?? -2 : -1;                       // -2: a theme the data does not know: nothing matches
  const fty = f.type ? groups.index.get(f.type) ?? -2 : -1;
  const NONE = -9;
  // a person the data does not know matches nothing (-4)
  const fw = !f.who ? NONE : f.who === UNNAMED ? -1 : f.who === UNRECORDED ? -2 : f.who === OWN ? -3 : facets ? facets.slugIndex.get(f.who) ?? -4 : NONE;
  const pending = !facets && !!(f.type || f.who);
  const ftalk = f.talk;

  const { year, ans, rows } = t, catOf = t.cat;
  const out = new Int32Array(t.n);
  let k = 0;
  for (let i = 0; i < t.n; i++) {
    if (mask && !mask[i]) continue;
    inLens++;
    if (hay) { const h = hay[i]; let ok = true; for (const tok of tokens) if (!h.includes(tok)) { ok = false; break; } if (!ok) continue; }
    if (ftalk && rows[i][3] !== ftalk) continue;   // one talk: every figure is of its questions
    let m = 0;
    if (fy != null && year[i] !== fy) m |= Y;
    if (fa != null && ans[i] !== fa) m |= A;
    if (fc >= 0 && catOf[i] !== fc) m |= C;
    const tg = rows[i][7];
    if (ft !== -1 && !(ft >= 0 && tg.includes(ft))) m |= G;
    if (facets) {
      if (fty !== -1 && facets.type[i] !== fty) m |= T;
      if (fw !== NONE && facets.who[i] !== fw) m |= W;
    }
    if (m === 0) out[k++] = i;
    if ((m & ~(Y | A)) === 0) { const yi = yearIx.get(year[i]); if (yi !== undefined) { if (ans[i]) yearYes[yi]++; else yearNo[yi]++; } }
    if ((m & ~A) === 0) { if (ans[i]) yes++; else no++; }
    if ((m & ~C) === 0) cat[catOf[i]]++;
    if ((m & ~G) === 0) for (const x of tg) tag[x]++;
    if (facets) {
      if ((m & ~T) === 0) type![facets.type[i]]++;
      if ((m & ~W) === 0) { const w = facets.who[i]; if (w >= 0) people![w]++; else if (w === -1) unnamed++; else if (w === -3) own++; else unrecorded++; }
    }
  }
  let matches = out.subarray(0, k);
  if (f.sort === "-date") {
    // newest talk first; the questions of one talk keep their own order
    const rev = new Int32Array(k);
    let w = 0, end = k;
    while (end > 0) {
      let start = end - 1;
      const talk = rows[matches[start]][3];
      while (start > 0 && rows[matches[start - 1]][3] === talk) start--;
      for (let j = start; j < end; j++) rev[w++] = matches[j];
      end = start;
    }
    matches = rev;
  }
  return { matches, pending, years, yearYes, yearNo, yes, no, cat, tag, type, people, unnamed, unrecorded, own, inLens };
}

/** The kinds of question straight from the index, grouped as the chart groups them (used until the year files are read). */
export function typeTotals(index: KgAskedIndex): number[] {
  const g = typeGroupsOf(index);
  const out = g.keys.map(() => 0);
  for (const [k, n] of Object.entries(index.byType)) out[g.of(k)] += n;
  return out;
}

export function useCounts(all: KgAskedAll | undefined, index: KgAskedIndex | undefined, facets: Facets | null, f: Filters, lens: Lens): { table: Table; counts: Counts } | null {
  const { from, to, active } = lens;
  return useMemo(() => {
    if (!all || !index) return null;
    const table = tableOf(all);
    return { table, counts: countAtlas(table, index, facets, f, { active, from, to }) };
  }, [all, index, facets, f, active, from, to]);
}

/* ------------------------------------------------------------------ items */
const itemMaps = new WeakMap<KgAskedItem[], Map<string, KgAskedItem>>();
/** The full item of a row inside its year file: by position (the rows are in file order), by id if the order ever differs. */
export function itemOf(data: KgAskedItem[] | undefined, id: string, pos: number): KgAskedItem | undefined {
  if (!data) return undefined;
  if (data[pos]?.id === id) return data[pos];
  let m = itemMaps.get(data);
  if (!m) { m = new Map(data.map((it) => [it.id, it] as const)); itemMaps.set(data, m); }
  return m.get(id);
}

/** The wording as it is shown: an editorial note in round brackets at the very end is set apart (in quieter type), and a pair
    of quotation marks that wraps the whole wording is not shown — the wording is the extraction's, not a quotation. */
export function splitWording(q: string): { body: string; note: string | null } {
  let body = q.trim(), note: string | null = null;
  const m = /^(.*\S)\s*(\([^()]{3,}\))$/s.exec(body);
  if (m) { body = m[1]; note = m[2]; }
  const first = body[0], last = body[body.length - 1];
  if (body.length > 2 && ((first === "\"" && last === "\"") || (first === "“" && last === "”")) && !/["“”]/.test(body.slice(1, -1))) body = body.slice(1, -1).trim();
  return { body, note };
}
