/**
 * Runtime loader for the static Pagefind bundle (built by scripts/build_search.mjs into public/pagefind).
 * The bundle is NOT part of the app bundle: it is fetched on first use from PAGEFIND_BASE — "/pagefind/" unless
 * VITE_PAGEFIND_BASE points somewhere else (a proxied path or a CDN). Nothing else in the search code knows the location.
 *
 * Pagefind finds the records that hold the words; everything else — what kind of text a record is, counting,
 * filtering, sorting by date, the time lens, one result per talk — is done with the record table (table.ts).
 */
import { BOOK_TITLES, catLabel } from "@/lib/refs";
import { passNeedsHeader } from "@/features/me/pass";
import { withMark } from "@/features/sem/arrive";
import { KINDS, PAGEFIND_BASE, type Kind } from "./base";
import { FACETS, SearchTable, loadTable, tableInMemory, type Facet } from "./table";
import { everydayOf, spellingsOf } from "./deva";
import { stemEnglish } from "./stem";

export { KINDS, PAGEFIND_BASE, FACETS, type Kind, type Facet };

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

/** Thrown when pagefind.js cannot be loaded: not built (development), or not reachable (network, an expired pass). */
export class SearchIndexMissing extends Error {
  constructor(cause?: unknown) {
    super("The full-text search index is not available here.");
    this.name = "SearchIndexMissing";
    this.cause = cause;
  }
}

/**
 * Two independent Pagefind instances (each with its own worker):
 *  - "fast"   every word search. It never loads a filter: once an instance has a filter loaded, Pagefind counts it for
 *             every search, and a search for a common word then takes ten times as long (measured 6 Dec 2026:
 *             "krsna" 1.1 s against 10.1 s, "love" 0.11 s against 1.6 s on a busy machine).
 *  - "browse" lists the records of a kind when nothing is typed (a filter-only search on the "kind" filter). Only a
 *             visit that browses without words starts it.
 * The kinds, counts and filters of a result list come from the record table, never from Pagefind.
 */
export type Instance = "fast" | "browse";
const instances: Partial<Record<Instance, Promise<PagefindApi>>> = {};
/** Failed loads per instance: a browser keeps a failed dynamic import() of a URL failed for the life of the page, so
 *  "Try again" imports under a new query (…?retry=1), or it could never succeed without a reload (A11-07, seen on GitHub). */
const failures: Partial<Record<Instance, number>> = {};

/** Load (once) and initialise Pagefind. Rejects with SearchIndexMissing when the bundle cannot be loaded. */
export function loadPagefind(which: Instance = "fast"): Promise<PagefindApi> {
  if (!instances[which]) {
    const p = (async () => {
      // A variable specifier + @vite-ignore keeps the bundler from resolving or bundling the file.
      // The query string gives the browse instance its own module scope, hence its own worker.
      const query = [which === "fast" ? "" : which, failures[which] ? `retry=${failures[which]}` : ""].filter(Boolean).join("&");
      const url = `${PAGEFIND_BASE}pagefind.js${query ? `?${query}` : ""}`;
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
      return mod;
    })();
    instances[which] = p;
    // allow a retry after a failure (a dropped connection, the index built while the dev server is running)
    p.catch(() => { delete instances[which]; failures[which] = (failures[which] ?? 0) + 1; });
  }
  return instances[which]!;
}

/* ------------------------------------------------------------------ the same words, the same results */
/** A search text as Pagefind reads it: lower case, punctuation out, diacritics off, split into words. */
function pagefindWords(text: string): string[] {
  return text.toLocaleLowerCase().replace(/[\p{Pd}\p{Pe}\p{Pf}\p{Pi}\p{Po}\p{Ps}]/gu, "").split(/\s+/)
    .map((w) => w.normalize("NFD").replace(/(?![゙゚])\p{M}/gu, "")).filter(Boolean);
}
/**
 * A stem whose words fill more index chunks than this is too short to be extended in full: "the", "be" of "being",
 * "go", "in", "an", "a", "i" (10–73 chunks; about 0.3–1.1 MB more each). Pagefind extends a stem of any length,
 * two letters too ("us" → use, usual: 9,907 results fresh, 16,083 with its 3 chunks), so the span alone decides.
 */
const MAX_SPAN = 8;
/**
 * Pagefind searches a word by its stem ("devotional" → "devot", ./stem.ts) and finds every word of the index that
 * begins with the stem (devoted, devotee, devotion…), but only in the index chunks it has loaded, and for a word it
 * loads only the chunk of the word and the chunk of the stem. So the count hung on what had been searched before:
 * "Krishna" counted 3,711 on a fresh page and 3,759 once "krsna" had loaded the next chunk (review finding A4a-37);
 * "devotional service" counted 492 letters after a reload and 871 when the shorter words typed on the way had
 * loaded the chunk of "devoted" (A11-10). So before a search every chunk that holds words beginning with a typed word
 * or its stem is loaded too — the first word of each such chunk, preloaded, loads it.
 */
function extensionProbes(text: string, starts: string[]): string[] {
  if (!starts.length || /^\s*".+"\s*$/.test(text)) return [];
  const chunkOf = (w: string) => {
    let lo = 0, hi = starts.length - 1, at = 0;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (starts[mid] <= w) { at = mid; lo = mid + 1; } else hi = mid - 1; }
    return at;
  };
  const out = new Set<string>();
  for (const w of pagefindWords(text)) {
    for (const p of new Set([w, stemEnglish(w)])) {
      if (!p) continue;
      const first = chunkOf(p), last = chunkOf(`${p}\uffff`);
      if (last - first + 1 > MAX_SPAN) continue;
      for (let j = first + 1; j <= last; j++) out.add(starts[j]);     // Pagefind loads chunk `first` itself
    }
  }
  return [...out];
}

/* ------------------------------------------------------------------ searches, kept for a moment */
const SEARCHES_KEPT = 12;
const searches = new Map<string, Promise<PagefindResponse>>();
/**
 * `search` on one instance, the last few kept: the search page gets at once what the palette has just searched (its
 * "all results" row opens the page on the same words), or what its own route started while the page's code was loading
 * (features/search/routes.tsx). Pagefind would search again for every call. A word search first loads every index
 * chunk the words' longer forms lie in, so the same words give the same results whatever was searched before.
 */
export function pagefindSearch(which: Instance, text: string | null, opts?: PagefindSearchOptions): Promise<PagefindResponse> {
  const o = opts && Object.keys(opts).length ? opts : undefined;
  const key = JSON.stringify([which, text, o ?? null]);
  const had = searches.get(key);
  if (had) { searches.delete(key); searches.set(key, had); return had; }      // most recently used last
  const p = (async () => {
    const pf = await loadPagefind(which);
    if (text) {
      const t = await loadTable().catch(() => null);
      const probes = extensionProbes(text, t?.chunkStarts ?? []);
      if (probes.length) await pf.preload(probes.join(" ")).catch(() => {});
    }
    return pf.search(text, o);
  })();
  searches.set(key, p);
  p.catch(() => { if (searches.get(key) === p) searches.delete(key); });
  while (searches.size > SEARCHES_KEPT) searches.delete(searches.keys().next().value as string);
  return p;
}

const kindLists = new Map<Kind, Promise<Map<string, PagefindHit>>>();
/**
 * Every record of one kind, by id: a filter-only search in the "browse" instance, once per visit. Used to draw a list
 * that is browsed without words (the record table says which records it holds; Pagefind has their text).
 */
export function recordsOfKind(kind: Kind): Promise<Map<string, PagefindHit>> {
  let p = kindLists.get(kind);
  if (!p) {
    const q = loadPagefind("browse").then((pf) => pf.search(null, { filters: { kind } })).then((res) => new Map(res.results.map((h) => [h.id, h])));
    kindLists.set(kind, q);
    q.catch(() => { if (kindLists.get(kind) === q) kindLists.delete(kind); });
    p = q;
  }
  return p;
}

/** A word search together with the texts' own spelling of everyday names ("Krishna" → krsna): what was found. */
export interface WordSearch {
  /** the hits of every spelling searched, best first, each record once */
  results: PagefindHit[];
  /** the other spelling searched, when it found something the words as typed did not; else null */
  also: string | null;
  /** which way: the texts' spelling of an everyday name ("Krishna" → krsna), or the everyday spelling of the texts' one */
  alsoWay: "texts" | "everyday" | null;
}
/**
 * The words as typed and, where the texts spell a name otherwise ("Krishna", "Chaitanya", "Vrindavan" — the texts
 * write Kṛṣṇa, Caitanya, Vṛndāvana), the texts' spelling as well; the two lists merged by score (review finding A4a-07:
 * "Krishna" alone found about 3,700 passages, "krsna" 29,330). The other way too: "krsna" is also searched as
 * "krishna", the spelling of some letters, so that every spelling of a name finds the same texts.
 */
export async function searchWords(text: string): Promise<WordSearch> {
  const toTexts = spellingsOf(text);
  const other = toTexts ?? everydayOf(text);
  const way = toTexts ? "texts" : "everyday";
  const [typed, alt] = await Promise.all([pagefindSearch("fast", text), other ? pagefindSearch("fast", other) : Promise.resolve(null)]);
  if (!alt || !alt.results.length) return { results: typed.results, also: null, alsoWay: null };
  const seen = new Set(typed.results.map((h) => h.id));
  const added = alt.results.filter((h) => !seen.has(h.id));
  if (!added.length) return { results: typed.results, also: null, alsoWay: null };
  // best first across both lists; within one list Pagefind's order stands
  const merged = [...typed.results, ...added].sort((a, b) => b.score - a.score);
  return { results: merged, also: other, alsoWay: way };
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

/** An excerpt as plain text (Pagefind escapes < and > of the text and wraps the matches in <mark>). */
export const excerptText = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** The source's spellings of Śrīla Prabhupāda's name as a song's author ("A.C. Bhaktivedanta Swami Prabhupada"). */
const PRABHUPADA_AS_AUTHOR = /Bhaktivedanta\s+Swami\s+Prabhup[aā]da/i;
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * A hit's excerpt as the site shows it. A song's record carries its author line as the source spells it, and Pagefind
 * takes it into excerpts ("Haiya Ekatra. A.C. Bhaktivedanta Swami Prabhupada. Gitar Gan. ei sthāne…"); where the site
 * speaks of the author it says Śrīla Prabhupāda (songs' authorName, the hit's own author line), so the excerpt does
 * too — marked when a word of the name was what was searched. Everything else is shown as indexed.
 */
export function siteExcerpt(d: PagefindDoc): string {
  const html = d.excerpt ?? "";
  const a = d.meta.author?.trim();
  if (!a || !PRABHUPADA_AS_AUTHOR.test(a) || kindOf(d) !== "Song") return html;
  const words = a.split(/\s+/).map((w) => `(?:<mark>)?${reEsc(w)}(?:</mark>)?`);
  const gap = "(?:\\s|</?mark>)+";
  // the whole name, or (where the excerpt ends inside it) its first two words or more up to the end
  const alts = words.map((_, i) => words.slice(0, words.length - i).join(gap) + (i ? "(?=\\s*$)" : "")).slice(0, Math.max(1, words.length - 1));
  return html.replace(new RegExp(alts.join("|"), "i"), (m) => (m.includes("<mark>") ? "<mark>Śrīla Prabhupāda</mark>" : "Śrīla Prabhupāda"));
}

/**
 * The words a link carries so that the reading page opens at the passage and marks it (src/features/sem/arrive.ts):
 * from a few words before the first match on. An excerpt without a match (a list browsed without words) carries none.
 */
function arrivalWords(d: PagefindDoc): string {
  const html = d.excerpt ?? "";
  const at = html.indexOf("<mark>");
  if (at < 0) return "";
  const before = excerptText(html.slice(0, at)).split(/\s+/).filter(Boolean).slice(-5).join(" ");
  return `${before} ${excerptText(html.slice(at))}`.replace(/\s+/g, " ").trim();
}
/**
 * The route for a hit: the address written by the index build (never rewritten by Pagefind) — a talk at its passage,
 * a song at the stanza that holds the words — with the words found, so that the page opens where they stand and marks
 * them (review finding A4a-10).
 */
export const hitHref = (d: PagefindDoc) => {
  let u = (d.raw_url || d.url).replace(/^https?:\/\/[^/]+/, "");
  if (u.startsWith("/songs/") && !u.includes("#")) { const st = bestStanza(d); if (st) u = `${u}#${st}`; }
  return withMark(u, arrivalWords(d));
};

/** letters and digits only, diacritics folded: "Jaya Rādhā-Mādhava" → "jaya radha madhava" */
const titleKey = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/**
 * Pagefind's best-match order, except that records titled exactly what was typed lead the page: "Jaya Radha Madhava"
 * opens with that song, not with the longer title that merely repeats the words more often.
 */
export function exactTitleFirst(docs: PagefindDoc[], typed: string): PagefindDoc[] {
  const k = titleKey(typed);
  const exact = k ? docs.filter((d) => titleKey(d.meta.title ?? "") === k) : [];
  return exact.length && exact.length < docs.length ? [...exact, ...docs.filter((d) => !exact.includes(d))] : docs;
}

/* ------------------------------------------------------------------ results by kind */
/** Which kind every record is. The record table answers it (older code used a Map: only `get` is called). */
export interface KindIndex { get(id: string): Kind | undefined }
/** The kind index if it is at hand: the record table, loaded (one request) if need be; null when it cannot be had. */
export const keptKindIndex = (): Promise<KindIndex | null> => (tableInMemory() ? Promise.resolve(tableInMemory()) : loadTable());
/** The kind index, or a rejection when the record table cannot be had. */
export const loadKindIndex = (): Promise<KindIndex> => keptKindIndex().then((t) => { if (!t) throw new Error("the search index has no record table"); return t; });
/** `p`, or null when it has not answered within `ms`. */
export const within = <T,>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
/** How long a list that is ready waits for the kind index that is on its way. */
export const KIND_GRACE_MS = 300;
/** The kind index for a list that is ready to be shown: at hand, or null — never a wait of more than the grace. */
export const kindIndexSoon = (): Promise<KindIndex | null> => within(keptKindIndex().catch(() => null), KIND_GRACE_MS);
/** The kind index if it is in memory now. */
export const kindIndexInMemory = (): KindIndex | null => tableInMemory();

/** Talk passages of one talk collapsed to the first (best) of them, when the index knows which talk a passage is of. */
export function onePerTalk(hits: PagefindHit[], index: KindIndex): PagefindHit[] {
  if (!(index instanceof SearchTable)) return hits;
  const seen = new Set<number>();
  return hits.filter((h) => { const u = index.unitOf(h.id); if (u < 0) return true; if (seen.has(u)) return false; seen.add(u); return true; });
}
/** How many results a hit list is: one per verse, letter, book chapter and song, one per talk however many of its passages. */
export const resultCount = (hits: PagefindHit[], index: KindIndex | null): number => (index ? onePerTalk(hits, index).length : hits.length);
/** Split a result list by kind, keeping Pagefind's order inside each kind. */
export function splitByKind(hits: PagefindHit[], index: KindIndex): Record<Kind, PagefindHit[]> {
  const out: Record<Kind, PagefindHit[]> = { Verse: [], Talk: [], Letter: [], Book: [], Song: [] };
  for (const h of hits) out[index.get(h.id) ?? "Talk"].push(h);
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
/**
 * Best match within each kind, the kinds taking turns in reading order: verse, talk, letter, book chapter, song,
 * verse, … — one row per talk (its best passage), as on the search page.
 */
export const bestOfEachKind = (hits: PagefindHit[], index: KindIndex, kinds: Kind[] = KINDS): PagefindHit[] => {
  const by = splitByKind(onePerTalk(hits, index), index);
  return inTurn(KINDS.filter((k) => kinds.includes(k)).map((k) => by[k]));
};

/* ------------------------------------------------------------------ kinds & labels */
/** One colour per collection (verses, talks, letters, books, songs): the badge and the dot carry it, nothing else on a card. */
export const KIND_META: Record<Kind, { label: string; plural: string; text: string; badge: string; dot: string }> = {
  Verse: { label: "Verse", plural: "Verses", text: "text-verses", badge: "bg-verses/10 text-verses border-verses/30", dot: "bg-verses" },
  Talk: { label: "Talk", plural: "Talks", text: "text-lectures", badge: "bg-lectures/10 text-lectures border-lectures/30", dot: "bg-lectures" },
  Letter: { label: "Letter", plural: "Letters", text: "text-letters", badge: "bg-letters/10 text-letters border-letters/30", dot: "bg-letters" },
  Book: { label: "Book", plural: "Books", text: "text-books", badge: "bg-books/10 text-books border-books/30", dot: "bg-books" },
  Song: { label: "Song", plural: "Songs", text: "text-songs", badge: "bg-songs/10 text-songs border-songs/30", dot: "bg-songs" },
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

export const FACET_TITLE: Record<Facet, string> = { kind: "Type", book: "Book or songbook", author: "Song author", collection: "Talk collection", category: "Occasion", year: "Year", place: "Place", to: "Recipient" };

/** `books` maps prose-book codes and songbook ids to their titles (both come from vani-refs.json); places come from the
 *  table; `people` maps a person's slug to the name of their page (the filter "to"). */
export function facetLabel(facet: Facet, value: string, books?: Record<string, string>, people?: Record<string, string>): string {
  switch (facet) {
    case "kind": return KIND_META[value as Kind]?.plural ?? value;
    case "book": return BOOK_TITLES[value] ?? books?.[value] ?? value.replace(/^SONGBK_/, "").replace(/_/g, " ");
    case "collection": return COLLECTION_LABEL[value] ?? value;
    case "category": return catLabel(value);
    case "place": return tableInMemory()?.placeNames[value] ?? value;
    case "to": return `Letters to ${people?.[value] ?? value}`;
    default: return value;
  }
}
