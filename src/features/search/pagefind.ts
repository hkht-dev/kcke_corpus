/**
 * Runtime loader for the static Pagefind bundle (built by scripts/build_search.mjs into public/pagefind).
 * The bundle is NOT part of the app bundle: it is fetched on first use from PAGEFIND_BASE — "/pagefind/" unless
 * VITE_PAGEFIND_BASE points somewhere else (a proxied path or a CDN). Nothing else in the search code knows the location.
 */
import { BOOK_TITLES, catLabel } from "@/lib/refs";
import { passNeedsHeader } from "@/features/me/pass";

export type FilterCounts = Record<string, Record<string, number>>;
export interface PagefindDoc {
  url: string;
  raw_url?: string;
  excerpt: string;            // HTML, matches wrapped in <mark>
  content?: string;
  word_count: number;
  meta: Record<string, string>;
  filters: Record<string, string[]>;
  /** elements with an id (songs: one per stanza, "st3"), with the word offset where each starts */
  anchors?: { element: string; id: string; text?: string; location: number }[];
  /** word offsets of the matches */
  locations?: number[];
}
export interface PagefindHit { id: string; score: number; words: number[]; data: () => Promise<PagefindDoc> }
export interface PagefindResponse {
  results: PagefindHit[];
  unfilteredResultCount: number;
  filters: FilterCounts;
  totalFilters: FilterCounts;
}
export interface PagefindSearchOptions {
  filters?: Record<string, string | string[] | { any?: string[]; all?: string[]; none?: string[]; not?: string[] }>;
  sort?: Record<string, "asc" | "desc">;
}
export interface PagefindApi {
  init: () => Promise<void>;
  options: (o: Record<string, unknown>) => Promise<void>;
  search: (q: string | null, o?: PagefindSearchOptions) => Promise<PagefindResponse>;
  filters: () => Promise<FilterCounts>;
  preload: (q: string, o?: PagefindSearchOptions) => Promise<void>;
}

/** Thrown when pagefind.js is not there (e.g. dev server before `npm run search-index`). */
export class SearchIndexMissing extends Error {
  constructor(cause?: unknown) {
    super("The full-text search index is not available here.");
    this.name = "SearchIndexMissing";
    this.cause = cause;
  }
}

/** Where the bundle is served from, always with a trailing slash. Override with VITE_PAGEFIND_BASE. */
export const PAGEFIND_BASE = ((import.meta.env.VITE_PAGEFIND_BASE as string | undefined)?.trim() || "/pagefind/").replace(/\/*$/, "/");
/**
 * Three independent Pagefind instances (each with its own worker):
 *  - "fast"   never loads the filter index → a search for a very common word still answers in well under a second;
 *  - "facets" has every filter loaded → it returns per-facet counts and runs filtered searches, but Pagefind's counting
 *             is slow for words with tens of thousands of hits, so it must never hold up the result list;
 *  - "kinds"  only ever loads the "kind" filter and never a word index: it lists the records of each kind once per visit
 *             (see loadKindIndex), after which any result list can be split by kind without a filtered search.
 */
export type Instance = "fast" | "facets" | "kinds";
const instances: Partial<Record<Instance, Promise<PagefindApi>>> = {};

/** Load (once) and initialise Pagefind. Rejects with SearchIndexMissing when the bundle is absent. */
export function loadPagefind(which: Instance = "fast"): Promise<PagefindApi> {
  if (!instances[which]) {
    const p = (async () => {
      // A variable specifier + @vite-ignore keeps the bundler from resolving or bundling the file.
      // The query string gives the facets and kinds instances their own module scope, hence their own workers.
      const url = `${PAGEFIND_BASE}pagefind.js${which === "fast" ? "" : `?${which}`}`;
      let mod: PagefindApi;
      try {
        if (import.meta.env.DEV) {
          // Vite's dev server rewrites every dynamic import to "…?import" and then refuses files that live in /public,
          // so in development the import is made natively, out of the transformer's sight.
          const head = await fetch(url, { method: "HEAD" });
          if (!head.ok || !/javascript/.test(head.headers.get("content-type") ?? "")) throw new Error("pagefind.js not found");
          mod = await (new Function("u", "return import(u)") as (u: string) => Promise<PagefindApi>)(url);
        } else {
          mod = (await import(/* @vite-ignore */ url)) as PagefindApi;
        }
        if (typeof mod?.search !== "function") throw new Error("not a pagefind module");
      } catch (e) {
        throw new SearchIndexMissing(e);
      }
      // On the locked site the index files need the reader's pass. Pagefind normally fetches them from a web worker,
      // where only the pass cookie can travel; where that cookie is dropped (an embedded preview in a browser without
      // third-party cookies) Pagefind runs on the page instead, so its requests get the pass header like all others.
      const noWorker = await passNeedsHeader().catch(() => false);
      await mod.options({ excerptLength: 34, basePath: PAGEFIND_BASE, baseUrl: "/", ...(noWorker ? { noWorker: true } : {}) });
      await mod.init();
      if (which === "facets") await mod.filters();
      return mod;
    })();
    instances[which] = p;
    // allow a retry after a failure (e.g. the index is built while the dev server is running)
    p.catch(() => { delete instances[which]; });
  }
  return instances[which]!;
}

/* ------------------------------------------------------------------ searches, kept for a moment */
const SEARCHES_KEPT = 12;
const searches = new Map<string, Promise<PagefindResponse>>();
/**
 * `search` on one instance, the last few kept: the search page gets at once what the palette has just searched (its
 * "all results" row opens the page on the same words), or what its own route started while the page's code was loading
 * (features/search/routes.tsx). Pagefind would search again for every call.
 */
export function pagefindSearch(which: Instance, text: string | null, opts?: PagefindSearchOptions): Promise<PagefindResponse> {
  const o = opts && Object.keys(opts).length ? opts : undefined;
  const key = JSON.stringify([which, text, o ?? null]);
  const had = searches.get(key);
  if (had) { searches.delete(key); searches.set(key, had); return had; }      // most recently used last
  const p = loadPagefind(which).then((pf) => pf.search(text, o));
  searches.set(key, p);
  p.catch(() => { if (searches.get(key) === p) searches.delete(key); });
  while (searches.size > SEARCHES_KEPT) searches.delete(searches.keys().next().value as string);
  return p;
}

/** The stanza a song hit should open at: the stanza anchor whose text holds the most matches. */
function bestStanza(d: PagefindDoc): string | null {
  const anchors = (d.anchors ?? []).filter((a) => /^st\d+$/.test(a.id)).sort((a, b) => a.location - b.location);
  const locs = d.locations ?? [];
  if (!anchors.length || !locs.length) return null;
  let best = -1, bestN = 0;
  anchors.forEach((a, i) => {
    const end = anchors[i + 1]?.location ?? Infinity;
    const n = locs.filter((l) => l >= a.location && l < end).length;
    if (n > bestN) { bestN = n; best = i; }
  });
  // a search for the song itself (most matches in the title block: title, other names, author, songbook) or a match
  // in the first stanza opens the song at the top; only a later stanza that out-matches the title block is a deep link
  const head = locs.filter((l) => l < anchors[0].location).length;
  return best > 0 && bestN > head ? anchors[best].id : null;
}

/** The route for a hit — the URL exactly as written by the index build (never rewritten by Pagefind). */
export const hitHref = (d: PagefindDoc) => {
  const u = (d.raw_url || d.url).replace(/^https?:\/\/[^/]+/, "");
  if (u.startsWith("/songs/") && !u.includes("#")) { const st = bestStanza(d); if (st) return `${u}#${st}`; }
  return u;
};

/** letters and digits only, diacritics folded: "Jaya Rādhā-Mādhava" → "jaya radha madhava" */
const titleKey = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/**
 * Pagefind's best-match order, except that records titled exactly what was typed lead the page: "Jaya Radha Madhava"
 * opens with that song, not with the longer title that merely repeats the words more often.
 */
export function exactTitleFirst(docs: PagefindDoc[], typed: string): PagefindDoc[] {
  const k = titleKey(typed);
  const exact = k ? docs.filter((d) => titleKey(d.meta.title ?? "") === k) : [];
  return exact.length && exact.length < docs.length ? [...exact, ...docs.filter((d) => !exact.includes(d))] : docs;
}

/* ------------------------------------------------------------------ kinds & labels */
export type Kind = "Verse" | "Talk" | "Letter" | "Book" | "Song";
/** Reading order: scripture first, then what was spoken, written, published and sung. The "All" tab deals results in this order. */
export const KINDS: Kind[] = ["Verse", "Talk", "Letter", "Book", "Song"];

/* ------------------------------------------------------------------ results by kind */
/** Pagefind result id → kind, for every record that is not a talk passage (the largest kind is "whatever is left"). */
export type KindIndex = Map<string, Kind>;
const LISTED: Kind[] = ["Book", "Song", "Letter", "Verse"];      // smallest first
const UNLISTED: Kind = "Talk";
let kindIndex: Promise<KindIndex> | null = null;
/** the index once it is in memory */
let kindIndexNow: KindIndex | null = null;

/* The index is kept between visits (localStorage, ids only — no text), under the stamp of the search bundle it was made
   from: a rebuilt bundle has another stamp and the index is worked out afresh. */
const KIND_CACHE = "vani-search-kinds";
let stamp: Promise<string | null> | null = null;
/** The stamp of the search bundle on the server (the hash in pagefind-entry.json), or null when it cannot be read. */
function bundleStamp(): Promise<string | null> {
  stamp ??= (async () => {
    try {
      const res = await fetch(`${PAGEFIND_BASE}pagefind-entry.json`, { cache: "no-cache" });
      if (!res.ok) return null;
      const entry = (await res.json()) as { version?: string; languages?: Record<string, { hash?: string }> };
      const hashes = Object.values(entry.languages ?? {}).map((l) => l.hash).filter(Boolean);
      return hashes.length ? `${entry.version ?? ""}:${hashes.join("+")}` : null;
    } catch { return null; }
  })();
  return stamp;
}
function readKindCache(stamp: string): KindIndex | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KIND_CACHE) ?? "null") as ({ stamp?: string } & Partial<Record<Kind, string>>) | null;
    if (!saved || saved.stamp !== stamp) return null;
    const index: KindIndex = new Map();
    for (const kind of LISTED) for (const id of (saved[kind] ?? "").split(",")) if (id) index.set(id, kind);
    return index.size ? index : null;
  } catch { return null; }
}
function writeKindCache(stamp: string, index: KindIndex) {
  try {
    const ids: Record<string, string[]> = {};
    for (const [id, kind] of index) (ids[kind] ??= []).push(id);
    localStorage.setItem(KIND_CACHE, JSON.stringify({ stamp, ...Object.fromEntries(Object.entries(ids).map(([k, v]) => [k, v.join(",")])) }));
  } catch { /* private mode, or no room: the index is simply worked out again next time */ }
}
let kept: Promise<KindIndex | null> | null = null;
/**
 * The kind index if it can be had without work: in memory already, or kept from an earlier visit (one small request,
 * for the stamp of the bundle). Never starts a Pagefind instance, so it may run beside the very first search.
 */
export function keptKindIndex(): Promise<KindIndex | null> {
  if (kindIndexNow) return Promise.resolve(kindIndexNow);
  kept ??= bundleStamp().then((st) => (st ? readKindCache(st) : null)).then((index) => { if (index) kindIndexNow ??= index; return kindIndexNow; });
  return kept;
}
const kindLists = new Map<Kind, Promise<string[]>>();
/** Every record of one listed kind (a filter-only search in the "kinds" instance), once per visit. */
function listKind(kind: Kind): Promise<string[]> {
  let p = kindLists.get(kind);
  if (!p) {
    const q = loadPagefind("kinds").then((pf) => pf.search(null, { filters: { kind } })).then((res) => res.results.map((h) => h.id));
    kindLists.set(kind, q);
    q.catch(() => { if (kindLists.get(kind) === q) kindLists.delete(kind); });
    p = q;
  }
  return p;
}
/**
 * Which kind every record is, worked out once from four filter-only searches (about a second, in a worker of its own)
 * and then kept between visits. Pagefind ranks a short song far above a verse or a talk that says the same word, and
 * its own per-kind counting takes seconds for a common word; with this index a result list is split by kind at once,
 * so the kind tabs get exact counts immediately and the "All" tab can take the best of each kind in turn.
 * On a first visit this starts a third Pagefind instance: call it only once the first result list is on screen
 * (a list that is waiting uses keptKindIndex).
 */
export function loadKindIndex(): Promise<KindIndex> {
  if (!kindIndex) {
    const p = (async () => {
      const had = await keptKindIndex();
      if (had) return had;
      const index: KindIndex = new Map();
      for (const kind of LISTED) for (const id of await listKind(kind)) index.set(id, kind);
      if (!index.size) throw new Error("the search index has no kind filter");
      kindIndexNow = index;
      const st = await bundleStamp();
      if (st) writeKindCache(st, index);
      return index;
    })();
    kindIndex = p;
    p.catch(() => { kindIndex = null; });
  }
  return kindIndex;
}
/** `p`, or null when it has not answered within `ms`. */
export const within = <T,>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
/** How long a list that is ready waits for a kind index that is on its way. */
export const KIND_GRACE_MS = 300;
/** The kind index for a list that is ready to be shown: the kept or finished one, or null — never a wait of more than the grace. */
export const kindIndexSoon = (): Promise<KindIndex | null> =>
  within((kindIndex ?? keptKindIndex()).catch(() => null), KIND_GRACE_MS);
/** The kind index if it is in memory now (kept from an earlier visit and read, or worked out on this one). */
export const kindIndexInMemory = (): KindIndex | null => kindIndexNow;

/** The kind a record is filed under in the kind index: its "kind" filter when that is a listed kind, else a talk. */
const filedKind = (d: PagefindDoc): Kind => {
  const k = (d.filters?.kind?.[0] ?? d.meta.kind) as Kind;
  return LISTED.includes(k) ? k : UNLISTED;
};
/** The hits of one kind found so far: every one of them (`complete`) or only the first; `docs`: the records of those read. */
export interface KindList { hits: PagefindHit[]; docs?: PagefindDoc[]; complete: boolean }
const SCAN = [24, 48, 72];                  // records read per round, at most 144 in all
/** Kinds that fill most result lists (talks, then verses): their first hits are found quickest by reading the top records. */
const SCANNED: Kind[] = ["Talk", "Verse"];
/** The first `n` hits of `kind` by reading the hits' own records in turn (each names its kind); null when they are rare. */
async function scanForKind(hits: PagefindHit[], kind: Kind, n: number, stop: () => boolean): Promise<KindList | null> {
  const found: { hit: PagefindHit; doc: PagefindDoc }[] = [];
  let at = 0;
  for (const size of SCAN) {
    if (at >= hits.length || found.length >= n || stop()) break;
    const batch = hits.slice(at, at + size);
    const docs = await Promise.all(batch.map((h) => h.data()));
    docs.forEach((d, i) => { if (filedKind(d) === kind) found.push({ hit: batch[i], doc: d }); });
    at += batch.length;
  }
  const complete = at >= hits.length;
  return !stop() && (found.length >= n || complete) ? { hits: found.map((f) => f.hit), docs: found.map((f) => f.doc), complete } : null;
}
/** The first of the promises to give a value (not null); null when none does. */
function firstValue<T>(ps: Promise<T | null>[]): Promise<T | null> {
  return new Promise((resolve) => {
    let left = ps.length;
    if (!left) resolve(null);
    const none = () => { if (--left === 0) resolve(null); };
    for (const p of ps) p.then((v) => (v ? resolve(v) : none()), none);
  });
}
/**
 * The hits of one kind for a list that should not wait for the whole kind index (a first visit that opens on a link
 * with ?kind=): that kind's own list (books, songs and letters are small and known within a few hundred milliseconds;
 * verses take longer), or — for talks and verses, which fill most result lists — the first `n` of the hits whose
 * records say they are of that kind. Whichever comes first (the other way then stops); null when neither does.
 */
export function firstOfKind(hits: PagefindHit[], kind: Kind, n: number): Promise<KindList | null> {
  if (kindIndexNow) { const index = kindIndexNow; return Promise.resolve({ hits: hits.filter((h) => (index.get(h.id) ?? UNLISTED) === kind), complete: true }); }
  let done = false;
  const ways: Promise<KindList | null>[] = [];
  if (SCANNED.includes(kind)) ways.push(scanForKind(hits, kind, n, () => done).catch(() => null));
  if (kind !== UNLISTED) ways.push(listKind(kind).then((ids) => { const set = new Set(ids); return { hits: hits.filter((h) => set.has(h.id)), complete: true }; }).catch(() => null));
  return firstValue(ways).finally(() => { done = true; });
}
/** Split a result list by kind, keeping Pagefind's order inside each kind. */
export function splitByKind(hits: PagefindHit[], index: KindIndex): Record<Kind, PagefindHit[]> {
  const out: Record<Kind, PagefindHit[]> = { Verse: [], Talk: [], Letter: [], Book: [], Song: [] };
  for (const h of hits) out[index.get(h.id) ?? UNLISTED].push(h);
  return out;
}
/** The first of each list, then the second of each, … — lists that run out drop out. */
export function inTurn<T>(lists: T[][]): T[] {
  const live = lists.filter((l) => l.length);
  if (live.length < 2) return live[0] ?? [];
  const out: T[] = [];
  const longest = Math.max(...live.map((l) => l.length));
  for (let i = 0; i < longest; i++) for (const l of live) if (i < l.length) out.push(l[i]);
  return out;
}
/** Best match within each kind, the kinds taking turns in reading order: verse, talk, letter, book chapter, song, verse, … */
export const bestOfEachKind = (hits: PagefindHit[], index: KindIndex, kinds: Kind[] = KINDS): PagefindHit[] => {
  const by = splitByKind(hits, index);
  return inTurn(KINDS.filter((k) => kinds.includes(k)).map((k) => by[k]));
};
/** One colour per collection (verses, talks, letters, books, songs): the badge and the dot carry it, nothing else on a card. */
export const KIND_META: Record<Kind, { label: string; plural: string; text: string; badge: string; dot: string }> = {
  Verse: { label: "Verse", plural: "Verses", text: "text-verses", badge: "bg-verses/15 text-verses border-verses/30", dot: "bg-verses" },
  Talk: { label: "Talk", plural: "Talks", text: "text-lectures", badge: "bg-lectures/15 text-lectures border-lectures/30", dot: "bg-lectures" },
  Letter: { label: "Letter", plural: "Letters", text: "text-letters", badge: "bg-letters/15 text-letters border-letters/30", dot: "bg-letters" },
  Book: { label: "Book", plural: "Books", text: "text-books", badge: "bg-books/15 text-books border-books/30", dot: "bg-books" },
  Song: { label: "Song", plural: "Songs", text: "text-songs", badge: "bg-songs/15 text-songs border-songs/30", dot: "bg-songs" },
};
/** "song", "SONG", "Songs" → "Song" (URL parameters are forgiving); null for anything that is not a kind. */
export const asKind = (v: string): Kind | null => KINDS.find((k) => k.toLowerCase() === v.trim().toLowerCase().replace(/s$/, "")) ?? null;
export const kindOf = (d: PagefindDoc): Kind => {
  const k = d.meta.kind ?? d.filters?.kind?.[0];
  return (KINDS as string[]).includes(k) ? (k as Kind) : "Book";
};

export const COLLECTION_LABEL: Record<string, string> = {
  BG: "Bhagavad-gītā classes", SB: "Śrīmad-Bhāgavatam classes", CC: "Caitanya-caritāmṛta classes", CONV: "Conversations & other talks",
};

/** Facets shown on the search page, in order. */
export const FACETS = ["kind", "book", "author", "collection", "category", "year"] as const;
export type Facet = (typeof FACETS)[number];
export const FACET_TITLE: Record<Facet, string> = { kind: "Type", book: "Book or songbook", author: "Song author", collection: "Talk collection", category: "Occasion", year: "Year" };

/** `books` maps prose-book codes and songbook ids to their titles (both come from vani-refs.json). */
export function facetLabel(facet: Facet, value: string, books?: Record<string, string>): string {
  switch (facet) {
    case "kind": return KIND_META[value as Kind]?.plural ?? value;
    case "book": return BOOK_TITLES[value] ?? books?.[value] ?? value.replace(/^SONGBK_/, "").replace(/_/g, " ");
    case "collection": return COLLECTION_LABEL[value] ?? value;
    case "category": return catLabel(value);
    default: return value;
  }
}
