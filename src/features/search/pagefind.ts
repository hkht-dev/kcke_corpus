/**
 * Runtime loader for the static Pagefind bundle in /pagefind (built by scripts/build_search.mjs).
 * The bundle is NOT part of the app bundle: it is fetched on first use, straight from /public.
 */
import { BOOK_TITLES, catLabel } from "@/lib/refs";

export type FilterCounts = Record<string, Record<string, number>>;
export interface PagefindDoc {
  url: string;
  raw_url?: string;
  excerpt: string;            // HTML, matches wrapped in <mark>
  content?: string;
  word_count: number;
  meta: Record<string, string>;
  filters: Record<string, string[]>;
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

/** Thrown when /pagefind/pagefind.js is not there (e.g. dev server before `npm run search-index`). */
export class SearchIndexMissing extends Error {
  constructor(cause?: unknown) {
    super("The full-text search index is not available here.");
    this.name = "SearchIndexMissing";
    this.cause = cause;
  }
}

export const PAGEFIND_BASE = "/pagefind/";
/**
 * Two independent Pagefind instances (each with its own worker):
 *  - "fast"   never loads the filter index → a search for a very common word still answers in well under a second;
 *  - "facets" has every filter loaded → it returns per-facet counts and runs filtered searches, but Pagefind's counting
 *             is slow for words with tens of thousands of hits, so it must never hold up the result list.
 */
export type Instance = "fast" | "facets";
const instances: Partial<Record<Instance, Promise<PagefindApi>>> = {};

/** Load (once) and initialise Pagefind. Rejects with SearchIndexMissing when the bundle is absent. */
export function loadPagefind(which: Instance = "fast"): Promise<PagefindApi> {
  if (!instances[which]) {
    const p = (async () => {
      // A variable specifier + @vite-ignore keeps the bundler from resolving or bundling the file.
      // The query string gives the facets instance its own module scope, hence its own worker.
      const url = `${PAGEFIND_BASE}pagefind.js${which === "facets" ? "?facets" : ""}`;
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
      await mod.options({ excerptLength: 34, basePath: PAGEFIND_BASE, baseUrl: "/" });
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

/** The route for a hit — the URL exactly as written by the index build (never rewritten by Pagefind). */
export const hitHref = (d: PagefindDoc) => {
  const u = d.raw_url || d.url;
  return u.replace(/^https?:\/\/[^/]+/, "");
};

/* ------------------------------------------------------------------ kinds & labels */
export type Kind = "Verse" | "Talk" | "Letter" | "Book";
export const KINDS: Kind[] = ["Verse", "Talk", "Letter", "Book"];
export const KIND_META: Record<Kind, { label: string; plural: string; text: string; badge: string; dot: string; ring: string }> = {
  Verse: { label: "Verse", plural: "Verses", text: "text-verses", badge: "bg-verses/15 text-verses border-verses/30", dot: "bg-verses", ring: "border-verses/50" },
  Talk: { label: "Talk", plural: "Talks", text: "text-lectures", badge: "bg-lectures/15 text-lectures border-lectures/30", dot: "bg-lectures", ring: "border-lectures/50" },
  Letter: { label: "Letter", plural: "Letters", text: "text-letters", badge: "bg-letters/15 text-letters border-letters/30", dot: "bg-letters", ring: "border-letters/50" },
  Book: { label: "Book", plural: "Books", text: "text-books", badge: "bg-books/15 text-books border-books/30", dot: "bg-books", ring: "border-books/50" },
};
export const kindOf = (d: PagefindDoc): Kind => {
  const k = d.meta.kind ?? d.filters?.kind?.[0];
  return (KINDS as string[]).includes(k) ? (k as Kind) : "Book";
};

export const COLLECTION_LABEL: Record<string, string> = {
  BG: "Bhagavad-gītā classes", SB: "Śrīmad-Bhāgavatam classes", CC: "Caitanya-caritāmṛta classes", CONV: "Conversations & other talks",
};

/** Facets shown on the search page, in order. */
export const FACETS = ["kind", "book", "collection", "category", "year"] as const;
export type Facet = (typeof FACETS)[number];
export const FACET_TITLE: Record<Facet, string> = { kind: "Type", book: "Book", collection: "Talk collection", category: "Occasion", year: "Year" };

export function facetLabel(facet: Facet, value: string, proseBooks?: Record<string, string>): string {
  switch (facet) {
    case "kind": return KIND_META[value as Kind]?.plural ?? value;
    case "book": return BOOK_TITLES[value] ?? proseBooks?.[value] ?? value.replace(/_/g, " ");
    case "collection": return COLLECTION_LABEL[value] ?? value;
    case "category": return catLabel(value);
    default: return value;
  }
}
