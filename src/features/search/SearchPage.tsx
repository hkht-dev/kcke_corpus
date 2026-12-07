/**
 * The search page (/search): one box for the words of the texts, and a switch that adds — or shows instead — the
 * passages close in meaning (roadmap U4; the meaning index is src/features/sem, used as it is).
 *
 * Pagefind finds the records that hold the words (pagefind.ts). The record table (table.ts) says what every record is,
 * so the page itself counts, filters, sorts by date, applies the time lens and shows one row per talk: exactly, at
 * once, and the same whatever was searched before. With nothing typed, a tab or a filter lists the texts it holds.
 *
 * The address holds the whole state: q, kind, book, author, collection, category, year, place, to (a person: the letters
 * addressed to them; several values: a,b),
 * sort (oldest | newest), mode (both | meaning). Each deliberate step — a tab, a filter, the sort, the switch, Enter, a
 * pause in typing — is an entry of the history, so Back returns to it; Back to the page also brings back as many results
 * as were loaded, and the talks that were opened (the shell then puts the reader at the place they left).
 */
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, BookMarked, CalendarDays, CalendarRange, CornerDownLeft, History, Languages, Lightbulb, Loader2, MapPin, Music, RotateCcw, Route, Search, SlidersHorizontal, Sparkles, User, X,
} from "lucide-react";
import { useJourneys } from "@/features/journeys/useJourneys";
import { Page, PageHeader, Segmented, Sheet, Skeleton, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { catLabel, to, unwiki } from "@/lib/refs";
import { dictLetter, useDictShard, usePerson, useVerse } from "@/lib/data";
import { useTimeLens } from "@/lib/store";
import { useNamedMatches, type NameGroup } from "@/components/CommandPalette";
import { KgNotice } from "@/features/kg/KgNotice";
import { lensLabel } from "@/features/shell/TimeLens";
import { usePageTitle } from "@/features/shell/title";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
import { withMark } from "@/features/sem/arrive";
import type { Excerpt, SemKind } from "@/features/sem/core";
import type { UnitInfo } from "@/features/sem/engine";
import {
  COLLECTION_LABEL, FACET_TITLE, KINDS, KIND_META, SearchIndexMissing, asKind, exactTitleFirst, facetLabel, hitHref, inTurn, kindOf, loadPagefind, recordsOfKind, searchWords, siteExcerpt,
  type Kind, type PagefindDoc, type PagefindHit,
} from "./pagefind";
import { FACETS, UNDATED, datedIn, emptySelection, loadRecipients, loadTable, tableInMemory, type Facet, type FacetCounts, type Period, type SearchTable, type Selection } from "./table";
import { parseRef, resolveRef, useRefsFile, type RefTarget } from "./refparse";
import { devanagariToIast, hasDevanagari, looseKey, planQuery, spellingsOf } from "./deva";

const PAGE_SIZE = 12;
const SORTS = { relevance: "Best match", oldest: "Oldest first", newest: "Newest first" } as const;
type Sort = keyof typeof SORTS;
type Mode = "words" | "both" | "meaning";
const MODE_OPTIONS: { value: Mode; label: string; title: string }[] = [
  { value: "words", label: "Exact words", title: "Every text that holds the words" },
  { value: "both", label: "Both", title: "The words and the passages close in meaning, in one list" },
  { value: "meaning", label: "Close in meaning", title: "Passages close in meaning, whatever their words" },
];
/** The filters of the panel (the type of text is chosen with the tabs). */
const PANEL: Exclude<Facet, "kind">[] = ["book", "author", "collection", "category", "year", "place"];
/** The address follows the box after this pause … */
const TYPE_MS = 220;
/** … and after this one the words are an entry of the history of their own (Back returns to them). */
const SETTLE_MS = 1500;
/** "Both": how many of each list are merged (reciprocal rank, k = 60); the rest of the word list follows. */
const FUSE_DEPTH = 30;
const RRF_K = 60;
const PHONE = "(max-width: 639.98px)";

/** The keys this page handles itself, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [
  { keys: ["/"], label: "Go to the search box" },
  { keys: ["↓"], also: [["j"]], label: "Next result" }, { keys: ["↑"], also: [["k"]], label: "Previous result" },
  { keys: ["Home"], label: "First result" }, { keys: ["Esc"], label: "Back to the search box" },
];

/* ------------------------------------------------------------------ the address */
function readSelection(sp: URLSearchParams): Selection {
  const sel = emptySelection();
  for (const f of FACETS) {
    const values = (sp.get(f) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    // ?kind=song and ?kind=Songs both mean the Song kind
    sel[f] = f === "kind" ? [...new Set(values.map(asKind).filter((k): k is Kind => !!k))] : [...new Set(values)];
  }
  return sel;
}
const plainText = (html: string) => html.replace(/<[^>]+>/g, "");
/** A date as the sources give it: "15 Mar 1972", "Mar 1972" (day unknown), "1972" (month unknown). */
function when(d: string | null | undefined): string {
  if (!d || !/^\d{4}/.test(d)) return "";
  const [y, m, day] = d.split("-").map(Number);
  if (!m) return String(y);
  const at = new Date(Date.UTC(y, m - 1, day || 1));
  return at.toLocaleDateString("en-GB", day ? { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" } : { year: "numeric", month: "short", timeZone: "UTC" });
}
const pathOf = (url: string) => url.replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "");

/* ------------------------------------------------------------------ recent searches (this browser only) */
const RECENT_KEY = "vani-search-recent";
const RECENT_MAX = 10;
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, RECENT_MAX) : [];
  } catch { return []; }
}
function keepRecent(q: string) {
  const t = q.trim();
  if (t.length < 2) return;
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...readRecent().filter((x) => x !== t)].slice(0, RECENT_MAX))); } catch { /* private mode */ }
}
function forgetRecent() { try { localStorage.removeItem(RECENT_KEY); } catch { /* private mode */ } }

/* ------------------------------------------------------------------ what one entry of the history showed */
interface SavedView { list: string; shown: number; open: number[] }
const viewKey = (k: string) => `vani-search-view:${k}`;
function readView(k: string): SavedView | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(viewKey(k)) ?? "null");
    return v && typeof v.list === "string" && typeof v.shown === "number" && Array.isArray(v.open) ? (v as SavedView) : null;
  } catch { return null; }
}
function saveView(k: string, v: SavedView) { try { sessionStorage.setItem(viewKey(k), JSON.stringify(v)); } catch { /* private mode */ } }

/* ------------------------------------------------------------------ records, fetched once */
const DOCS_KEPT = 800;
const docCache = new Map<string, Promise<PagefindDoc>>();
/** A record's text and excerpt; `scope` is the search it was found by (the excerpt marks that search's words). */
function docOf(scope: string, hit: PagefindHit): Promise<PagefindDoc> {
  const k = `${scope}\u0000${hit.id}`;
  let p = docCache.get(k);
  if (!p) {
    const q = hit.data();
    docCache.set(k, q);
    q.catch(() => { if (docCache.get(k) === q) docCache.delete(k); });
    while (docCache.size > DOCS_KEPT) docCache.delete(docCache.keys().next().value as string);
    p = q;
  }
  return p;
}

/* ------------------------------------------------------------------ data */
function useTable(attempt: number) {
  const [state, setState] = useState<{ table: SearchTable | null; failed: boolean }>(() => ({ table: tableInMemory(), failed: false }));
  useEffect(() => {
    if (state.table) return;
    let live = true;
    setState((s) => (s.failed ? { ...s, failed: false } : s));
    loadTable().then((t) => { if (live) setState({ table: t, failed: !t }); }, () => { if (live) setState({ table: null, failed: true }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  return state;
}

/** What a word search found: the results (a talk once, whatever number of its passages hold the words), best first. */
interface Found {
  q: string;
  /** the text searched (a Devanagari query is searched as IAST first) */
  searched: string;
  /** the other spelling, searched as well ("Krishna" → krsna, "krsna" → krishna); null when there is none */
  also: string | null;
  alsoWay: "texts" | "everyday" | null;
  units: number[];
  /** the records of each result that hold the words, best first (the passages of a talk) */
  hits: Map<number, PagefindHit[]>;
  ms: number;
}
function useWords(q: string, table: SearchTable | null, attempt: number) {
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  useEffect(() => {
    if (!q || !table) return;
    let live = true;
    setFailed(null);
    const t0 = performance.now();
    (async () => {
      const plan = planQuery(q);
      let searched = plan.primary;
      let ws = await searchWords(plan.primary);
      if (!ws.results.length && plan.fallback) { searched = plan.fallback; ws = await searchWords(plan.fallback); }
      const units: number[] = [];
      const hits = new Map<number, PagefindHit[]>();
      for (const h of ws.results) {
        const u = table.unitOf(h.id);
        if (u < 0) continue;
        const l = hits.get(u);
        if (l) l.push(h); else { hits.set(u, [h]); units.push(u); }
      }
      if (live) setFound({ q, searched, also: ws.also, alsoWay: ws.alsoWay, units, hits, ms: Math.round(performance.now() - t0) });
    })().catch((e) => { if (live) setFailed(e); });
    return () => { live = false; };
  }, [q, table, attempt]);
  return { found: found && found.q === q ? found : null, failed };
}

/** The list on screen: which results, in which order, and the counts beside the tabs and the filters. */
interface Listing {
  key: string;
  units: number[];
  counts: FacetCounts;
  /** results of every kind (the "All" tab) */
  all: number;
  /** talks and letters left out by the time lens */
  outside: number;
  /** results left out by a date sort: verses, book chapters, songs and undated talks and letters */
  undated: number;
  /** the best of each kind in turn */
  dealt: boolean;
}
function makeListing(table: SearchTable, units: number[] | null, sel: Selection, sort: Sort, period: Period, byMatch: boolean, tag: string): Listing {
  const key = JSON.stringify([tag, sel, sort, period]);
  let t = table.tally(units, sel, period);
  let undated = 0;
  if (sort !== "relevance") {
    // a date sort lists the dated texts only: its counts are theirs, so that no tab or filter promises what it does not list
    const dated = table.tally(table.byDate(units ?? table.everyUnit(), sort === "newest"), sel, period);
    undated = t.pass.length - dated.pass.length;
    t = dated;
  }
  const all = KINDS.reduce((n, k) => n + (t.counts.kind[k] ?? 0), 0);
  let list = t.pass, dealt = false;
  if (byMatch && sort === "relevance" && sel.kind.length !== 1) {
    const lists = KINDS.map((k) => list.filter((u) => table.kindOf(u) === k));
    if (lists.filter((l) => l.length).length > 1) { list = inTurn(lists); dealt = true; }
  }
  return { key, units: list, counts: t.counts, all, outside: t.outside, undated, dealt };
}

/** The records of the list that have been fetched, in the order shown. */
interface Items {
  key: string;
  order: number[];
  /** how many units of the list have been fetched (a unit whose record cannot be had is left out of `order`) */
  done: number;
  docs: Map<number, PagefindDoc>;
  scope: string;
  hits: Map<number, PagefindHit[]> | null;
  loading: boolean;
  failed: unknown;
}
const NO_ITEMS: Items = { key: "", order: [], done: 0, docs: new Map(), scope: "", hits: null, loading: false, failed: null };
function useItems(listing: Listing | null, want: number, found: Found | null, table: SearchTable | null, typed: string): Items {
  const [state, setState] = useState<Items>(NO_ITEMS);
  const now = useRef(state);
  now.current = state;
  useEffect(() => {
    if (!listing || !table) return;
    const cur = now.current;
    const fresh = cur.key !== listing.key;
    const from = fresh ? 0 : cur.done;
    const upto = Math.min(want, listing.units.length);
    const scope = found?.searched ?? "";
    if (from >= upto) {
      if (fresh) setState({ ...NO_ITEMS, key: listing.key, scope, hits: found?.hits ?? null });
      return;
    }
    let live = true;
    setState((s) => ({ ...s, loading: true, failed: null }));
    const units = listing.units.slice(from, upto);
    const docFor = (u: number): Promise<PagefindDoc | null> => {
      if (found) { const h = found.hits.get(u)?.[0]; return h ? docOf(scope, h) : Promise.resolve(null); }
      // browsing without words: the record of the unit (a talk's first passage) from the list of its kind
      return recordsOfKind(table.kindOf(u)).then((m) => { const h = m.get(table.idsOfUnit(u)[0]); return h ? docOf("", h) : null; });
    };
    Promise.all(units.map(docFor)).then((got) => {
      if (!live) return;
      setState((s) => {
        const keep = s.key === listing.key && s.done === from;
        const docs = new Map(keep ? s.docs : []);
        let page = units.filter((u, k) => { const d = got[k]; if (d) docs.set(u, d); return !!d; });
        if (!keep && typed) {
          // records titled exactly what was typed lead the first page ("Jaya Radha Madhava" opens with that song)
          const lead = exactTitleFirst(page.map((u) => docs.get(u)!), typed);
          page = lead.map((d) => page.find((u) => docs.get(u) === d)!);
        }
        return { key: listing.key, order: keep ? [...s.order, ...page] : page, done: upto, docs, scope, hits: found?.hits ?? null, loading: false, failed: null };
      });
    }, (e) => { if (live) setState((s) => ({ ...s, loading: false, failed: e })); });
    return () => { live = false; };
  }, [listing, want, found, table, typed]);
  return state;
}

/* ------------------------------------------------------------------ close in meaning (src/features/sem, as it is) */
const SEM_KIND: Record<SemKind, Kind> = { verse: "Verse", talk: "Talk", letter: "Letter", book: "Book" };
interface MeaningCard { i: number; info: UnitInfo; kind: Kind; path: string; more: number }
interface MeaningData {
  q: string;
  cards: MeaningCard[];
  /** false when no passage holds even half of the thought (the meaning index's own test) */
  close: boolean;
  excerptOf: (info: UnitInfo, raw: unknown) => Excerpt;
}
/**
 * What the meaning index is asked: its words are the texts' own, so Devanagari goes in as IAST and an everyday name in
 * the texts' spelling ("Krishna consciousness" → "krsna consciousness"; roadmap U4: the input folded before matching).
 */
function meaningText(q: string): string {
  const p = planQuery(q).primary;
  return spellingsOf(p) ?? p;
}
function useMeaning(q: string, enabled: boolean) {
  return useQuery({
    queryKey: ["search-page", "meaning", q],
    enabled: enabled && !!q,
    staleTime: Infinity, gcTime: 10 * 60_000, retry: 0,
    queryFn: async (): Promise<MeaningData> => {
      // loaded only when the switch asks for it: a word search never fetches the meaning index
      const [E, C] = await Promise.all([import("@/features/sem/engine"), import("@/features/sem/core")]);
      const [core, res] = await Promise.all([E.loadSearch(), E.search(meaningText(q), { k: 60 })]);
      const cards = C.arrange(res.hits, (i) => C.cardKey(core.table, i), (i) => core.table.kind[i]).map((c) => {
        const info = E.describe(core.table, c.head.i);
        return { i: c.head.i, info, kind: SEM_KIND[info.kind], path: pathOf(info.href), more: c.more.length };
      });
      const excerptOf = (info: UnitInfo, raw: unknown) =>
        C.closestSentences(E.textOf(info, raw), res.parsed, core.words, core.wv, res.qv, res.weight, core.man.model.fusion.lexical, 5, 360, 520, info.kind === "talk");
      return { q, cards, close: res.close, excerptOf };
    },
  });
}
/** A row of the list: a result found by its words, or a passage found by meaning. */
type Row = { type: "word"; unit: number; why: "words" | "both" | null } | { type: "meaning"; card: MeaningCard };

/* ================================================================== the page */
export default function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const location = useLocation();
  const navType = useNavigationType();
  const navigate = useNavigate();
  const urlQ = (sp.get("q") ?? "").trim();
  const sel = useMemo(() => readSelection(sp), [sp]);
  const sortParam = sp.get("sort");
  const sort: Sort = sortParam === "oldest" || sortParam === "newest" ? sortParam : "relevance";
  const modeParam = sp.get("mode");
  const mode: Mode = modeParam === "both" || modeParam === "meaning" ? modeParam : "words";
  const lensFrom = useTimeLens((s) => s.from), lensTo = useTimeLens((s) => s.to), clearLens = useTimeLens((s) => s.clearLens);
  const period = useMemo<Period>(() => ({ from: lensFrom, to: lensTo }), [lensFrom, lensTo]);
  const lensOn = !!(lensFrom || lensTo);
  const refs = useRefsFile();
  /** prose-book codes and songbook ids → titles, for the filter labels */
  const bookTitles = useMemo(() => ({ ...refs.data?.proseBooks, ...refs.data?.songBooks }), [refs.data]);
  /** "letters to this person" (?to=<slug>, review finding A4a-36): the name of the person's page, for the chip */
  const toPerson = usePerson(sel.to[0]);
  const toNames = useMemo<Record<string, string>>(() => (toPerson.data ? { [toPerson.data.slug]: toPerson.data.name } : {}), [toPerson.data]);

  /* ---------------- the box and the address */
  const [text, setText] = useState(urlQ);
  const inputRef = useRef<HTMLInputElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  /** the count, the tabs and the chips: under the box (they stick with it from sm up) */
  const statusRef = useRef<HTMLDivElement>(null);
  const here = useRef(location.pathname);
  /** the values of q this page wrote into the address (a slow device may still be catching up with them) */
  const written = useRef<string[]>([urlQ]);
  const typing = useRef<number | undefined>(undefined);
  const settling = useRef<number | undefined>(undefined);
  /** the words in the address are an entry of their own: the next change of words is a new entry */
  const settled = useRef(true);
  /** the height of the box's block, which sticks under the header; the counts and tabs stick under it (from sm up) */
  const [boxH, setBoxH] = useState(62);
  useLayoutEffect(() => {
    const el = stickyRef.current; if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setBoxH(el.offsetHeight)); ro.observe(el); return () => ro.disconnect();
  }, []);
  /** a phone: a shorter hint in the box */
  const [phone] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(PHONE).matches);

  /**
   * A new list: when the reader is down in the old one, the top of the list comes back to just under the box (the
   * router does not move the page — it would put it back at the very top on every change of words, A13-13).
   */
  const toListTop = useCallback(() => {
    const sec = document.getElementById("search-results");
    if (!sec) return;
    const under = Math.max(stickyRef.current?.getBoundingClientRect().bottom ?? 0, statusRef.current?.getBoundingClientRect().bottom ?? 0);
    const top = sec.getBoundingClientRect().top;
    if (top < under - 1) window.scrollTo({ top: Math.max(0, window.scrollY + top - under - 8), behavior: "auto" });
  }, []);
  const update = useCallback((change: (n: URLSearchParams) => void, push: boolean) => {
    toListTop();
    setSp((prev) => { const n = new URLSearchParams(prev); change(n); return n; }, { replace: !push, preventScrollReset: true });
  }, [setSp, toListTop]);
  const writeQ = useCallback((next: string, push: boolean) => {
    written.current = [...written.current.slice(-29), next];
    update((n) => { if (next) n.set("q", next); else n.delete("q"); }, push);
  }, [update]);
  /** a deliberate step: a new entry of the history; the words in the box go with it */
  const step = useCallback((change: (n: URLSearchParams) => void) => {
    window.clearTimeout(typing.current);
    const typed = inputRef.current?.value.trim() ?? "";
    written.current = [...written.current.slice(-29), typed];
    update((n) => { if (typed) n.set("q", typed); else n.delete("q"); change(n); }, true);
    settled.current = true;
  }, [update]);

  // the address → the box: Back and Forward, or another part of the site that opens the page on words (the palette).
  // The page's own writes never come back into the box (review finding A11-02: characters lost on a slow device).
  useEffect(() => {
    if (navType === "POP" || !written.current.includes(urlQ)) {
      window.clearTimeout(typing.current);
      setText(urlQ);
      written.current = [urlQ];
      settled.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);
  useEffect(() => () => { window.clearTimeout(typing.current); window.clearTimeout(settling.current); }, []);

  const onType = (v: string) => {
    setText(v);
    window.clearTimeout(typing.current);
    typing.current = window.setTimeout(() => {
      // the reader has left the page meanwhile (a reference opened with Enter: review finding A4a-23)
      if (window.location.pathname !== here.current) return;
      const next = v.trim();
      if (next === (new URLSearchParams(window.location.search).get("q") ?? "").trim()) return;
      writeQ(next, settled.current);
      settled.current = false;
      window.clearTimeout(settling.current);
      settling.current = window.setTimeout(() => { settled.current = true; keepRecent(next); }, SETTLE_MS);
    }, TYPE_MS);
  };
  const target = useMemo(() => resolveRef(parseRef(planQuery(text).primary), refs.data), [text, refs.data]);
  const commit = () => {
    window.clearTimeout(typing.current);
    window.clearTimeout(settling.current);
    if (target) { navigate(target.href); return; }
    const next = text.trim();
    if (next !== urlQ) writeQ(next, settled.current);
    settled.current = true;
    keepRecent(next);
  };
  const pick = (q: string) => {
    window.clearTimeout(typing.current);
    setText(q);
    writeQ(q, true);
    settled.current = true;
    keepRecent(q);
  };

  /* ---------------- the data */
  const [attempt, setAttempt] = useState(0);
  const { table, failed: tableFailed } = useTable(attempt);
  const words = useWords(urlQ, table, attempt);
  const anyFilter = FACETS.some((f) => sel[f].length > 0);
  const narrowed = PANEL.some((f) => sel[f].length > 0) || sel.to.length > 0;
  // "letters to" a person (?to=): the recipients of the letters are fetched only then (vani-to.json, A4a-36 / A9c-05);
  // the list waits for them, so that it never shows the counts of a filter that is not yet known
  const wantTo = sel.to.length > 0;
  const recipients = useQuery({ queryKey: ["search-recipients", table?.stamp], queryFn: () => loadRecipients(table!), enabled: !!table && wantTo, staleTime: Infinity, gcTime: Infinity });
  const toReady = !wantTo || recipients.data !== undefined || recipients.isError;
  const listing = useMemo(() => {
    if (!table || !toReady) return null;
    if (urlQ) return words.found ? makeListing(table, words.found.units, sel, sort, period, true, `${words.found.q}\u0000${words.found.searched}`) : null;
    return makeListing(table, null, sel, sort, period, false, "");
  }, [table, urlQ, words.found, sel, sort, period, toReady, recipients.data]);      // eslint-disable-line react-hooks/exhaustive-deps
  const meaning = useMeaning(urlQ, mode !== "words");

  /* ---------------- what this entry of the history shows (review finding A13-05) */
  const viewId = JSON.stringify([urlQ, sel, sort, mode, period]);
  const [view, setView] = useState<SavedView>(() => {
    const saved = navType === "POP" ? readView(location.key) : null;
    return saved && saved.list === viewId ? saved : { list: viewId, shown: PAGE_SIZE, open: [] };
  });
  useEffect(() => {
    if (view.list === viewId) return;
    const saved = navType === "POP" ? readView(location.key) : null;
    setView(saved && saved.list === viewId ? saved : { list: viewId, shown: PAGE_SIZE, open: [] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewId]);
  useEffect(() => { if (view.list === viewId) saveView(location.key, view); }, [view, viewId, location.key]);
  const shown = view.list === viewId ? view.shown : PAGE_SIZE;
  const opened = useMemo(() => new Set(view.list === viewId ? view.open : []), [view, viewId]);
  const more = useCallback(() => setView((v) => ({ ...v, shown: v.shown + PAGE_SIZE })), []);
  const toggleOpen = useCallback((u: number) => setView((v) => ({ ...v, open: v.open.includes(u) ? v.open.filter((x) => x !== u) : [...v.open, u] })), []);

  const listed = !!urlQ || anyFilter;
  const wordWant = !listed || mode === "meaning" ? 0 : shown + (mode === "both" && urlQ ? FUSE_DEPTH : 0);
  const items = useItems(listed ? listing : null, wordWant, urlQ ? words.found : null, table, urlQ);
  const itemsFresh = !!listing && items.key === listing.key;

  /* ---------------- passages close in meaning: narrowed by the tabs, the years and the time lens */
  const meaningView = useMemo(() => {
    if (!meaning.data) return null;
    const blocked = PANEL.some((f) => f !== "year" && sel[f].length > 0) || sel.to.length > 0;
    const yearOf = (c: MeaningCard) => (c.info.date && /^\d{4}/.test(c.info.date) ? c.info.date.slice(0, 4) : c.kind === "Talk" || c.kind === "Letter" ? UNDATED : null);
    const pass = blocked ? [] : meaning.data.cards.filter((c) => {
      if (sel.year.length) { const y = yearOf(c); if (!y || !sel.year.includes(y)) return false; }
      return !(c.kind === "Talk" || c.kind === "Letter") || datedIn(c.info.date, period);
    });
    const counts: Partial<Record<Kind, number>> = {};
    for (const c of pass) counts[c.kind] = (counts[c.kind] ?? 0) + 1;
    return { blocked, counts, all: pass.length, cards: sel.kind.length ? pass.filter((c) => sel.kind.includes(c.kind)) : pass };
  }, [meaning.data, sel, period]);

  /* ---------------- "both": the two lists merged by reciprocal rank; each row says why it is there */
  const fused = useMemo((): { rows: Row[]; head: number } | null => {
    if (mode !== "both" || !urlQ || !listing || !itemsFresh || meaning.isPending) return null;
    const head = items.order.slice(0, FUSE_DEPTH);
    if (head.length < Math.min(FUSE_DEPTH, listing.units.length) && items.done < listing.units.length) return null;
    const cards = meaningView?.cards ?? [];
    const score = new Map<string, { s: number; at: number; unit?: number; card?: MeaningCard }>();
    head.forEach((u, r) => {
      const d = items.docs.get(u)!;
      const p = pathOf(d.raw_url || d.url);
      const e = score.get(p) ?? { s: 0, at: r };
      e.s += 1 / (RRF_K + r + 1); e.unit = u; score.set(p, e);
    });
    cards.slice(0, FUSE_DEPTH).forEach((c, r) => {
      const e = score.get(c.path) ?? { s: 0, at: r + 0.5 };
      e.s += 1 / (RRF_K + r + 1); e.card = c; score.set(c.path, e);
    });
    const rows: Row[] = [...score.values()].sort((a, b) => b.s - a.s || a.at - b.at)
      .map((e): Row => (e.unit !== undefined ? { type: "word", unit: e.unit, why: e.card ? "both" : "words" } : { type: "meaning", card: e.card! }));
    const headRows = rows.length;
    for (const u of items.order.slice(FUSE_DEPTH)) {
      const d = items.docs.get(u)!;
      if (!score.has(pathOf(d.raw_url || d.url))) rows.push({ type: "word", unit: u, why: "words" });
    }
    return { rows, head: headRows };
  }, [mode, urlQ, listing, itemsFresh, items, meaningView, meaning.isPending]);

  let rows: Row[] = [];
  let total = 0;
  if (mode === "meaning" && urlQ) {
    total = meaningView?.cards.length ?? 0;
    rows = (meaningView?.cards ?? []).slice(0, shown).map((card): Row => ({ type: "meaning", card }));
  } else if (mode === "both" && urlQ) {
    total = fused && listing ? fused.head + Math.max(0, listing.units.length - FUSE_DEPTH) : 0;
    rows = (fused?.rows ?? []).slice(0, shown);
  } else if (listing && itemsFresh) {
    total = listing.units.length;
    rows = items.order.slice(0, shown).map((unit): Row => ({ type: "word", unit, why: null }));
  } else if (listing) total = listing.units.length;

  /* ---------------- states */
  const failure: unknown = tableFailed ? new SearchIndexMissing() : words.failed ?? (items.failed && !items.order.length ? items.failed : null);
  const unavailable = !!failure && (mode !== "meaning" || !urlQ);
  const retry = () => setAttempt((a) => a + 1);
  const searching = !!urlQ && !unavailable && (mode === "meaning" ? meaning.isPending : !listing || (mode === "both" && !fused));
  /** the list of the search before, kept in sight (dimmed) until this one's first page is there */
  const stale = mode === "words" && listed && !unavailable && items.order.length > 0 && (!listing || !itemsFresh);
  const pendingRows = mode !== "meaning" && listed && !unavailable && !stale && !searching ? Math.min(PAGE_SIZE, Math.max(0, Math.min(shown, total) - rows.length)) : 0;
  const nothing = listed && !searching && !unavailable && (mode === "meaning" && urlQ ? !!meaningView && total === 0 : !!listing && total === 0);
  const firstLoad = listed && !unavailable && !stale && rows.length === 0 && !nothing;

  /* ---------------- counts beside the tabs */
  const kindTab: Kind | "all" | null = sel.kind.length === 1 ? (sel.kind[0] as Kind) : sel.kind.length === 0 ? "all" : null;
  const tabCounts: Partial<Record<Kind, number>> | null = mode === "meaning" && urlQ ? meaningView?.counts ?? null : listing ? (listing.counts.kind as Partial<Record<Kind, number>>) : null;
  const tabAll: number | null = mode === "meaning" && urlQ ? meaningView?.all ?? null : listing?.all ?? null;

  /* ---------------- pages that match a name (review findings A10b-26, A10b-39) */
  const namesWanted = !!urlQ && mode !== "meaning" && kindTab === "all" && !narrowed && !searching && !unavailable;
  const names = useNamedMatches(urlQ, namesWanted);

  /* ---------------- the title, focus, keys */
  usePageTitle(urlQ && `“${urlQ}”`, "Search");
  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    // the instance for typing; a list without words has its own and starts this one once its first rows are drawn
    // (below), so that a slow line does not fetch the index twice before them (review finding A9c-05)
    if (urlQ || !anyFilter) loadPagefind().catch(() => {});
    // Back to the page puts the reader where they were: the box does not take focus then (it would move the page)
    if (navType !== "POP" || !readView(location.key)) inputRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const drawn = rows.length > 0;
  useEffect(() => { if (drawn) loadPagefind().catch(() => {}); }, [drawn]);
  // "/" focuses the box from anywhere on the page
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable))) { e.preventDefault(); inputRef.current?.focus(); inputRef.current?.select(); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, []);
  // a phone, a tap in the box (the keyboard comes up): the box goes up to the header, so that the count and the first
  // results stay in sight above the keyboard (A13-13). On every tap: the box may have taken focus before, without one.
  const lift = () => {
    if (!window.matchMedia(PHONE).matches) return;
    window.setTimeout(() => {
      const el = stickyRef.current;
      if (!el) return;
      const head = document.querySelector('[data-shell="header"]')?.getBoundingClientRect().bottom ?? 56;
      const top = el.getBoundingClientRect().top + window.scrollY - Math.max(0, head);
      if (top > window.scrollY + 4) window.scrollTo({ top, behavior: "auto" });
    }, 250);
  };

  // infinite scroll
  const sentinel = useRef<HTMLDivElement>(null);
  const canMore = !searching && !unavailable && !stale && rows.length >= shown && shown < total;
  useEffect(() => {
    const el = sentinel.current; if (!el || !canMore) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) more(); }, { rootMargin: "600px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [canMore, more, shown]);

  // ↓ ↑ (j k) walk the results; Escape goes back to the box
  const listRef = useRef<HTMLOListElement>(null);
  const focusItem = (i: number) => {
    const els = listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-hit]");
    if (!els?.length) return;
    if (i < 0) { inputRef.current?.focus(); return; }
    els[Math.min(i, els.length - 1)].focus();
  };
  const onBoxKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); focusItem(0); }
    else if (e.key === "Enter") { e.preventDefault(); commit(); }
    else if (e.key === "Escape" && text) { e.preventDefault(); onType(""); }
  };
  const onListKey = (e: ReactKeyboardEvent<HTMLOListElement>) => {
    const els = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-hit]") ?? []);
    const i = els.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); if (i === els.length - 1 && canMore) more(); focusItem(i + 1); }
    else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); focusItem(i - 1); }
    else if (e.key === "Home") { e.preventDefault(); focusItem(0); }
    else if (e.key === "Escape") { e.preventDefault(); inputRef.current?.focus(); }
  };

  /* ---------------- steps */
  const toggle = useCallback((facet: Facet, value: string) => {
    const cur = sel[facet];
    const next = cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value];
    step((n) => { if (next.length) n.set(facet, next.join(",")); else n.delete(facet); });
  }, [sel, step]);
  const pickKind = (k: Kind | null) => step((n) => { if (k) n.set("kind", k); else n.delete("kind"); });
  const pickSort = (s: Sort) => step((n) => { if (s === "relevance") n.delete("sort"); else n.set("sort", s); });
  const pickMode = (m: Mode) => step((n) => { if (m === "words") n.delete("mode"); else n.set("mode", m); });
  const clearFilters = () => step((n) => FACETS.forEach((f) => n.delete(f)));
  const [sheet, setSheet] = useState(false);
  const nSelected = FACETS.reduce((n, f) => n + sel[f].length, 0);
  const onOpenResult = () => { if (urlQ) keepRecent(urlQ); };

  const plan = useMemo(() => planQuery(urlQ), [urlQ]);
  const meaningLink = to.meaning(urlQ);
  const countLine = (() => {
    if (!listed || unavailable) return null;
    if (searching) return <span data-searching>Searching…</span>;
    if (mode === "meaning" && urlQ) {
      if (!meaningView) return meaning.isError ? <span>Passages close in meaning could not be loaded.</span> : null;
      return <><b className="font-semibold text-ink" data-count={total}>{nf(total)}</b> {total === 1 ? "passage" : "passages"} close in meaning{meaning.data?.close ? ", closest first" : " — none holds even half of your words"}</>;
    }
    if (!listing) return null;
    const n = listing.units.length;
    return (
      <>
        <b className="font-semibold text-ink" data-count={n}>{nf(n)}</b> {urlQ ? (n === 1 ? "result" : "results") : n === 1 ? "text" : "texts"}
        {mode === "both" && urlQ && meaningView && <> with the words, and <b className="font-semibold text-ink">{nf(meaningView.cards.length)}</b> close in meaning</>}
        {mode === "words" && listing.dealt && <span className="max-sm:hidden" data-dealt> · the best of each type in turn</span>}
        {urlQ && words.found && <span className="text-faint max-sm:hidden"> · {nf(words.found.ms)} ms</span>}
      </>
    );
  })();

  const facetsFor = (phone: boolean) => (
    <FilterPanel counts={listing?.counts ?? null} sel={sel} toggle={toggle} books={bookTitles} phone={phone} browsing={!urlQ} meaningOnly={mode === "meaning" && !!urlQ} />
  );
  const listRows: Row[] = stale ? items.order.slice(0, shown).map((unit): Row => ({ type: "word", unit, why: null })) : rows;

  return (
    <Page wide>
      <PageHeader eyebrow="Full-text search" title="Search the teachings" className="mb-4 sm:mb-8 max-sm:[&>p]:hidden"
        lede={<>Every verse and purport, every talk, letter, book chapter and song — searched in your browser. Diacritics are optional: krsna finds Kṛṣṇa, Krishna finds it too, and <span lang="hi">देवनागरी</span> is read as well.</>} />

      {/* the box sticks under the header; on a phone it alone does (the counts and tabs scroll with the list) */}
      <div ref={stickyRef} className="sticky top-[var(--header-h,3.5rem)] z-30 -mx-4 bg-bg/90 px-4 pt-1 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div role="search" className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 shadow-e1 transition-colors focus-within:border-accent">
          {searching ? <Loader2 aria-hidden className="size-5 shrink-0 animate-spin text-accent" /> : <Search aria-hidden className="size-5 shrink-0 text-faint" />}
          <input ref={inputRef} value={text} onChange={(e) => onType(e.target.value)} onKeyDown={onBoxKey} onClick={lift}
            type="search" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false}
            aria-label="Search the corpus" placeholder={phone ? "Words, a “phrase”, or bg 2.13" : "Search words, a phrase in “quotes”, a song line, or a reference like bg 2.13"}
            className="h-14 w-full min-w-0 bg-transparent text-lg text-ink outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden" />
          {text && <button type="button" aria-label="Clear search" onClick={() => { onType(""); inputRef.current?.focus(); }} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink sm:size-8"><X aria-hidden className="size-4" /></button>}
          <kbd className="kbd hidden shrink-0 sm:inline-flex">/</kbd>
        </div>
        {/* skip links: the results come straight after the box; the filters follow them */}
        <div className="flex gap-2">
          {listed && <a href="#search-results" onClick={(e) => { e.preventDefault(); focusItem(0); }} className="sr-only focus:not-sr-only focus:mt-2 focus:rounded-full focus:bg-surface focus:px-3 focus:py-1.5 focus:text-sm focus:text-accent focus:ring-2 focus:ring-accent" data-skip="results">Skip to the results</a>}
          <a href="#search-filters" onClick={(e) => { e.preventDefault(); if (window.matchMedia("(min-width: 1024px)").matches) document.getElementById("search-filters")?.focus(); else setSheet(true); }}
            className="sr-only focus:not-sr-only focus:mt-2 focus:rounded-full focus:bg-surface focus:px-3 focus:py-1.5 focus:text-sm focus:text-accent focus:ring-2 focus:ring-accent" data-skip="filters">Skip to the filters</a>
        </div>
      </div>
      <div ref={statusRef} className="z-20 -mx-4 bg-bg/90 px-4 pb-2 backdrop-blur-md sm:sticky sm:-mx-6 sm:px-6" style={{ top: `calc(var(--header-h, 3.5rem) + ${boxH}px)` }} data-status-block>
        <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 text-sm text-muted">
          <span className="tabular-nums" aria-live="polite" data-count-line>{countLine}</span>
          {urlQ && mode === "words" && !unavailable && <Link to={meaningLink} className="inline-flex min-h-11 items-center gap-1 text-accent underline-offset-4 hover:underline sm:min-h-0" data-meaning-link><Sparkles aria-hidden className="size-3.5" />Search by meaning</Link>}
          <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" className={cn("btn btn-sm ml-auto lg:hidden", nSelected > 0 && "border-accent/60 text-accent")} data-filters-button>
            <SlidersHorizontal aria-hidden className="size-3.5" />Filters{nSelected > 0 && <span className="tabular-nums">· {nSelected}</span>}
          </button>
        </div>
        <KindTabs value={kindTab} counts={tabCounts} all={tabAll} onPick={pickKind} dateSorted={sort !== "relevance" && !(mode === "meaning" && urlQ)} meaning={mode === "meaning" && !!urlQ} pending={listed && searching} />
        {nSelected > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5" data-chips>
            {FACETS.flatMap((f) => sel[f].map((v) => (
              <button key={f + v} type="button" onClick={() => toggle(f, v)} className="flex min-h-8 items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 text-xs text-accent hover:border-accent max-sm:min-h-11">
                <span className="sr-only">{FACET_TITLE[f]}: </span>{facetLabel(f, v, bookTitles, toNames)}<X aria-hidden className="size-3" /><span className="sr-only">(remove)</span>
              </button>
            )))}
            <button type="button" onClick={clearFilters} className="inline-flex min-h-8 items-center px-1 text-xs text-muted underline-offset-2 hover:text-ink hover:underline max-sm:min-h-11">Clear all</button>
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        {/* first in the order of the page, so that the results come straight after the box (Tab, a screen reader) */}
        <section id="search-results" role="tabpanel" aria-labelledby={kindTab ? `search-tab-${kindTab}` : undefined} aria-label={kindTab ? undefined : "Results"} className="min-w-0 lg:col-start-2 lg:row-start-1">
          {listed && !unavailable && (
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {urlQ && <Segmented aria-label="Find" options={MODE_OPTIONS} value={mode} onChange={pickMode} size="sm" className="max-sm:w-full max-sm:[&>button]:h-11 max-sm:[&>button]:flex-1" />}
              {!(mode === "meaning" && urlQ) && (
                <label className="ml-auto flex items-center gap-1.5 text-xs text-faint max-sm:hidden">
                  <span>Sort</span>
                  <select value={sort} onChange={(e) => pickSort(e.target.value as Sort)} className="input h-8 w-auto py-0 pl-2.5 pr-7 text-xs" data-sort>
                    {(Object.keys(SORTS) as Sort[]).map((k) => <option key={k} value={k}>{k === "relevance" && !urlQ ? "In order" : SORTS[k]}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}

          {lensOn && listed && !unavailable && <LensNote period={period} outside={mode === "meaning" && urlQ ? null : listing?.outside ?? null} onClear={clearLens} />}
          {sort !== "relevance" && !(mode === "meaning" && urlQ) && listing && listed && !unavailable && !nothing && (
            <p className="mb-3 text-sm text-muted" data-date-note>
              Sorted by date: only talks and letters carry a date, so only they are listed.
              {listing.undated > 0 && <> {nf(listing.undated)} {listing.undated === 1 ? "result" : "results"} without a date {listing.undated === 1 ? "is" : "are"} left out — <button type="button" className="text-accent underline-offset-4 hover:underline" onClick={() => pickSort("relevance")}>{urlQ ? "sort by best match" : "list in order"}</button> to see {listing.undated === 1 ? "it" : "them"}.</>}
            </p>
          )}
          {urlQ && !searching && !unavailable && mode !== "meaning" && <SearchedAs plan={plan} found={words.found} />}
          {mode !== "words" && urlQ && meaningView?.blocked && <p className="mb-3 text-sm text-muted" data-meaning-blocked>Passages close in meaning are not narrowed by book, collection, occasion, author, place or recipient: they are left out while one of these filters is set.</p>}
          {wantTo && table && toReady && !table.hasRecipients && <p className="mb-3 text-sm text-muted" role="status" data-to-unavailable>This copy of the search index does not yet name the recipients of the letters, so it cannot be narrowed to the letters to one person.{toPerson.data && <> Their letters are listed on <Link to={to.person(toPerson.data.slug)} className="text-accent underline-offset-4 hover:underline">{toPerson.data.name}’s page</Link>.</>}</p>}
          {mode !== "words" && urlQ && meaning.isError && !unavailable && <p className="mb-3 text-sm text-muted" role="status">Passages close in meaning could not be loaded{mode === "both" ? "; the list has the results with the words only" : ""}. <button type="button" className="text-accent underline-offset-4 hover:underline" onClick={() => void meaning.refetch()}>Try again</button></p>}

          {target && <GoTo target={target} />}
          {namesWanted && names.length > 0 && <Names groups={names} q={urlQ} />}
          {namesWanted && typedAsSanskrit(urlQ) && <DictWord q={urlQ} />}
          {namesWanted && asksJourneys(urlQ) && <JourneyMatches q={urlQ} />}

          {unavailable && <Unavailable onRetry={retry} />}
          {!listed && !unavailable && <Welcome onPick={pick} table={table} />}

          {nothing && <NothingFound q={urlQ} mode={mode} narrowed={anyFilter} lens={lensOn} meaningLink={meaningLink} onClearFilters={clearFilters} onClearLens={clearLens} onMode={pickMode}
            undated={sort !== "relevance" && !(mode === "meaning" && urlQ) ? listing?.undated ?? 0 : 0} onBestMatch={() => pickSort("relevance")} />}

          {firstLoad && <SkeletonList />}

          {listRows.length > 0 && !unavailable && (
            <ol ref={listRef} onKeyDown={onListKey} className={cn("space-y-3 transition-opacity", stale && "opacity-60")} aria-busy={stale}>
              {listRows.map((r) => {
                if (r.type === "meaning") return <li key={`m${r.card.i}`}><MeaningCardView card={r.card} data={meaning.data!} why={mode === "both"} onOpen={onOpenResult} /></li>;
                const doc = items.docs.get(r.unit);
                if (!doc) return <li key={`u${r.unit}`}><SkeletonCard /></li>;
                return (
                  <li key={`u${r.unit}`}>
                    <ResultCard doc={doc} why={mode === "both" ? r.why : null} passages={items.hits?.get(r.unit) ?? []} scope={items.scope}
                      open={opened.has(r.unit)} onToggle={() => toggleOpen(r.unit)} onOpen={onOpenResult} />
                  </li>
                );
              })}
              {Array.from({ length: pendingRows }, (_, i) => <li key={`p${i}`} aria-hidden><SkeletonCard /></li>)}
            </ol>
          )}

          {canMore && (
            <div ref={sentinel} className="flex justify-center py-8">
              <button type="button" onClick={more} className="btn">
                {items.loading && <Loader2 aria-hidden className="size-4 animate-spin" />}
                Show more · {nf(total - Math.min(shown, total))} left
              </button>
            </div>
          )}
          {listed && !searching && !unavailable && !stale && total > 0 && shown >= total && !items.loading && (
            <p className="py-8 text-center text-sm text-faint" data-end>
              End of the results.
              {urlQ && mode === "words" && (total < 10 && !anyFilter
                ? <> Few texts hold these words — <button type="button" onClick={() => pickMode("both")} className="text-accent underline-offset-4 hover:underline" data-add-meaning>add the passages close in meaning</button>, or <Link to={meaningLink} className="text-accent underline-offset-4 hover:underline">search by meaning</Link>.</>
                : <> Passages that say it in other words: <Link to={meaningLink} className="text-accent underline-offset-4 hover:underline">search by meaning</Link>.</>)}
            </p>
          )}
        </section>

        <aside id="search-filters" tabIndex={-1} aria-label="Filters" className="hidden outline-none lg:col-start-1 lg:row-start-1 lg:block">
          <div className="scrollbar-thin lg:sticky lg:top-60 lg:max-h-[calc(100dvh-16rem)] lg:overflow-y-auto lg:pr-2">{facetsFor(false)}</div>
        </aside>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} side="bottom" title="Filters"
        footer={<>
          {nSelected > 0 && <button type="button" className="btn btn-ghost" onClick={clearFilters}>Clear all</button>}
          <button type="button" className="btn btn-primary" data-autofocus onClick={() => setSheet(false)} data-sheet-done>
            {listed && !searching ? `Show ${nf(total)} ${total === 1 ? "result" : "results"}` : "Done"}
          </button>
        </>}>
        {listed && !(mode === "meaning" && urlQ) && (
          <fieldset className="mb-6 sm:hidden" data-sheet-sort>
            <legend className="label mb-2">Sort</legend>
            <Segmented aria-label="Sort" value={sort} onChange={pickSort} size="sm" full className="[&>button]:h-11 [&>button]:flex-1"
              options={(Object.keys(SORTS) as Sort[]).map((k) => ({ value: k, label: k === "relevance" && !urlQ ? "In order" : SORTS[k] }))} />
          </fieldset>
        )}
        {facetsFor(true)}
      </Sheet>
    </Page>
  );
}

/* ================================================================== pieces */

function KindBadge({ kind, className }: { kind: Kind; className?: string }) {
  return <span className={cn("inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider max-sm:text-xs", KIND_META[kind].badge, className)}>{KIND_META[kind].label}</span>;
}

/** The type of text: a tab list (the arrow keys move, Enter or Space chooses) over the results, which are its panel. */
function KindTabs({ value, counts, all, onPick, dateSorted, meaning, pending }: {
  value: Kind | "all" | null; counts: Partial<Record<Kind, number>> | null; all: number | null; onPick: (k: Kind | null) => void;
  dateSorted: boolean; meaning: boolean; pending: boolean;
}) {
  const ids: (Kind | "all")[] = ["all", ...KINDS];
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const els = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=tab]:not([disabled])"));
    const i = els.indexOf(document.activeElement as HTMLButtonElement);
    if (!els.length) return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? els.length - 1 : (i + (e.key === "ArrowLeft" ? -1 : 1) + els.length) % els.length;
    els[next].focus();
  };
  return (
    <div role="tablist" aria-label="Type of text" onKeyDown={onKey}
      className="scrollbar-thin -mx-1 mt-1.5 flex gap-1 overflow-x-auto px-1 pb-0.5 max-sm:pr-8 max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]">
      {ids.map((id) => {
        const k = id === "all" ? null : id;
        const on = value === id;
        const n = k ? counts?.[k] ?? (counts ? 0 : undefined) : all ?? undefined;
        // a date sort lists talks and letters only; the meaning index holds no songs
        const off = !!k && !on && ((dateSorted && k !== "Talk" && k !== "Letter") || (meaning && k === "Song") || (counts !== null && n === 0 && !pending));
        return (
          <button key={id} type="button" role="tab" id={`search-tab-${id}`} aria-selected={on} aria-controls="search-results" tabIndex={on || (value === null && id === "all") ? 0 : -1}
            disabled={off} onClick={() => onPick(k)} data-kind-tab={id}
            className={cn("tab shrink-0 border max-sm:min-h-11 disabled:cursor-default disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent", on ? "border-accent/50" : "border-line bg-surface")}>
            {k && <span aria-hidden className={cn("size-2 rounded-full", KIND_META[k].dot)} />}
            {k ? KIND_META[k].plural : "All"}
            {pending
              ? <span aria-hidden data-count-pending className="skeleton h-2 w-6 rounded-full" />
              : n !== undefined && <span className={cn("text-xs tabular-nums", on ? "text-muted" : "text-faint")} data-tab-count={n}>{nf(n)}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** What was searched, when it is not simply what was typed: a transliteration, or the texts' spelling of a name. */
function SearchedAs({ plan, found }: { plan: ReturnType<typeof planQuery>; found: { searched: string; also: string | null; alsoWay: "texts" | "everyday" | null } | null }) {
  if (!found) return null;
  if (plan.transliterated) {
    return (
      <p className="mb-3 text-sm text-muted" data-translit>
        {found.searched === plan.primary
          ? <>Searched as <b className="font-semibold text-ink">{plan.primary}</b> <span className="text-faint">— transliterated from Devanagari</span></>
          : <>Nothing for the transliteration <span className="text-ink">{plan.primary}</span>; showing matches for the Devanagari text itself.</>}
      </p>
    );
  }
  if (found.also) {
    return (
      <p className="mb-3 text-sm text-muted" data-also={found.alsoWay ?? ""}>
        Also searched as <b className="font-semibold text-ink">{found.also}</b>{" "}
        <span className="text-faint">{found.alsoWay === "everyday" ? "— the everyday spelling, which some letters use" : "— the spelling of the texts"}</span>
      </p>
    );
  }
  return null;
}

/** The time lens limits the dated texts — talks and letters — and says so (review finding A3a-05). */
function LensNote({ period, outside, onClear }: { period: Period; outside: number | null; onClear: () => void }) {
  return (
    <div role="status" className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-2 text-sm text-muted" data-lens-note>
      <CalendarRange aria-hidden className="size-4 shrink-0 text-accent" />
      <span>
        Time lens <b className="font-semibold text-ink">{lensLabel(period.from, period.to, true)}</b>: talks and letters from outside it are left out
        {outside ? <> ({nf(outside)})</> : null}; verses, book chapters and songs carry no date and are all listed.
      </span>
      <button type="button" onClick={onClear} className="inline-flex min-h-8 items-center px-1 font-medium text-accent underline-offset-4 hover:underline max-sm:min-h-11">Show all years</button>
    </div>
  );
}

/** "Why it is there", in the merged list. */
function Why({ why }: { why: "words" | "both" | "meaning" }) {
  return (
    <p className="mt-2 flex items-center gap-1.5 text-xs text-faint" data-why={why}>
      {why !== "words" && <Sparkles aria-hidden className="size-3 text-accent" />}
      {why === "words" ? "Has your words" : why === "both" ? "Has your words, and is among the passages closest in meaning" : "Close in meaning — found by the sense of your words, not by all of them"}
    </p>
  );
}

/** A run of Devanagari or Bengali words, with the spaces and signs between them. */
const SCRIPT_RUN = /[\u0900-\u09FF](?:[\u0900-\u09FF\s.,;:!?'"‘’“”()|\-–—]*[\u0900-\u09FF])?/g;
/** The language of such a run, for a screen reader (WCAG 3.1.2, review finding A9b-19): Bengali → bn; Devanagari → sa
 *  in a verse, hi in a talk or letter (the Hindi talks). */
const runLang = (run: string, kind?: string) => (/[\u0980-\u09FF]/.test(run) ? "bn" : kind === "Verse" ? "sa" : "hi");
/** An excerpt's HTML with every run of Devanagari or Bengali in a <span lang>, so that the English around it stays
 *  English (an excerpt often holds both); tags are left as they are. */
function withLang(html: string | undefined, kind?: string): string {
  const h = html ?? "";
  if (!/[\u0900-\u09FF]/.test(h)) return h;
  return h.replace(/(<[^>]*>)|([^<]+)/g, (_m, tag: string | undefined, text: string | undefined) =>
    tag ?? (text ?? "").replace(SCRIPT_RUN, (run) => `<span lang="${runLang(run, kind)}">${run}</span>`));
}
/** "sa-Latn" for an excerpt in transliteration — the rule of `passageLang` in lectures/Transcript.tsx (talks-text): four
 *  words or more, a letter only the transliteration has, and hardly an English word ("na ca tasmān manuṣyeṣu kaścin me
 *  priya-kṛttamaḥ…"). An English excerpt with a few Sanskrit names stays English. */
const IAST_LETTER = /[āīūṛṝḷṅñṭḍṇśṣḥṁ]/i;
const ENGLISH_WORD = /\b(?:the|and|of|is|are|in|that|this|you|it|we|for|not|with|was|have|there|by|on|they|his|be|as|at|or|from|what|all|will|my|your|means?|because|but|if|so)\b/gi;
function translitLang(html: string | undefined): "sa-Latn" | undefined {
  const plain = (html ?? "").replace(/<[^>]*>/g, "").replace(/[\u0900-\u09FF]+/g, " ").replace(/\[[^\]]*\]/g, " ").replace(/[*_"“”]/g, "");
  const words = plain.match(/[\p{L}\p{M}'’-]+/gu) ?? [];
  if (words.length < 4 || !IAST_LETTER.test(plain)) return undefined;
  const english = plain.match(ENGLISH_WORD)?.length ?? 0;
  return english >= 2 && english * 7 > words.length ? undefined : "sa-Latn";
}
/** The same for plain text drawn by React. */
function LangRuns({ text, kind }: { text: string; kind?: string }) {
  if (!/[\u0900-\u09FF]/.test(text)) return <>{text}</>;
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(SCRIPT_RUN)) {
    const i = m.index ?? 0;
    if (i > at) out.push(text.slice(at, i));
    out.push(<span key={i} lang={runLang(m[0], kind)}>{m[0]}</span>);
    at = i + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

function ResultCard({ doc, why, passages, scope, open, onToggle, onOpen }: {
  doc: PagefindDoc; why: "words" | "both" | null; passages: PagefindHit[]; scope: string; open: boolean; onToggle: () => void; onOpen: () => void;
}) {
  const kind = kindOf(doc);
  const m = doc.meta;
  const bits: ReactNode[] = [];
  if ((kind === "Verse" || kind === "Book") && m.sub) bits.push(m.sub);
  if (kind === "Song") { if (m.author) bits.push(m.author); if (m.sub) bits.push(m.sub); }
  if (kind === "Talk") {
    if (m.category) bits.push(catLabel(m.category));
    if (m.seg && m.segs && m.segs !== "1") bits.push(`Part ${m.seg} of ${m.segs}`);
  }
  const date = when(m.date);
  return (
    <article className="card p-4 sm:p-5" data-kind={kind}>
      <Link to={hitHref(doc)} data-hit onClick={onOpen} className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-surface">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <KindBadge kind={kind} />
          <h2 className="h-card min-w-0 flex-1 basis-40 leading-snug group-hover:text-accent">{m.title || hitHref(doc)}</h2>
          <ArrowRight aria-hidden className="size-4 shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
        </div>
        {(date || m.place || bits.length > 0) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
            {date && <span className="flex items-center gap-1 tabular-nums"><CalendarDays aria-hidden className="size-3 text-faint" />{date}</span>}
            {m.place && <span className="flex items-center gap-1"><MapPin aria-hidden className="size-3 text-faint" />{m.place}</span>}
            {bits.map((b, i) => <span key={i} className="text-faint">{b}</span>)}
            {kind === "Talk" && m.collection && <span className="text-faint">{COLLECTION_LABEL[m.collection] ?? m.collection}</span>}
          </div>
        )}
        {doc.excerpt && (
          <p lang={translitLang(siteExcerpt(doc))} className="measure mt-2.5 font-serif text-[calc(1.02rem*var(--reading-scale,1))] leading-relaxed text-muted [&_mark]:rounded [&_mark]:bg-accent-soft [&_mark]:px-0.5 [&_mark]:font-medium [&_mark]:text-ink"
            dangerouslySetInnerHTML={{ __html: `…${withLang(siteExcerpt(doc), kind)}…` }} />
        )}
      </Link>
      {why && <Why why={why} />}
      {kind === "Talk" && passages.length > 1 && <TalkPassages passages={passages.slice(1)} scope={scope} open={open} onToggle={onToggle} onOpen={onOpen} />}
    </article>
  );
}

/** The other passages of one talk that hold the words: one row per talk, its passages unfolded on request (A4a-34). */
function TalkPassages({ passages, scope, open, onToggle, onOpen }: { passages: PagefindHit[]; scope: string; open: boolean; onToggle: () => void; onOpen: () => void }) {
  const [docs, setDocs] = useState<PagefindDoc[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open || docs) return;
    let live = true;
    Promise.all(passages.map((h) => docOf(scope, h)))
      .then((ds) => { if (live) setDocs([...ds].sort((a, b) => Number(a.meta.seg ?? 0) - Number(b.meta.seg ?? 0))); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [open, docs, passages, scope]);
  const n = passages.length;
  return (
    <div className="mt-2" data-passages={n + 1}>
      {/* the label is long: it wraps on a phone instead of reaching past the card (A11-15) */}
      <button type="button" onClick={onToggle} aria-expanded={open} className="btn btn-ghost btn-sm -ml-2.5 h-auto min-h-8 max-w-full justify-start whitespace-normal py-1.5 text-left leading-snug text-accent max-sm:min-h-11" data-passages-toggle>
        {open ? "Hide" : "Show"} {n === 1 ? "the other passage" : `the other ${nf(n)} passages`} of this talk with your words
      </button>
      {open && (
        <ol className="mt-1 space-y-2 border-l-2 border-line pl-3" data-passage-list>
          {failed && <li className="text-sm text-faint">These passages could not be loaded.</li>}
          {!docs && !failed && <li><Skeleton lines={2} /></li>}
          {docs?.map((d) => (
            <li key={d.url}>
              <Link to={hitHref(d)} data-hit onClick={onOpen} className="group block rounded-lg py-1 outline-none focus-visible:ring-2 focus-visible:ring-accent">
                <span className="label group-hover:text-accent">Part {d.meta.seg ?? "?"}{d.meta.segs ? ` of ${d.meta.segs}` : ""}</span>
                <span lang={translitLang(d.excerpt)} className="measure mt-0.5 block font-serif text-[calc(0.98rem*var(--reading-scale,1))] leading-relaxed text-muted [&_mark]:rounded [&_mark]:bg-accent-soft [&_mark]:px-0.5 [&_mark]:text-ink"
                  dangerouslySetInnerHTML={{ __html: `…${withLang(d.excerpt, "Talk")}…` }} />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** A passage found by meaning: its closest sentence with the sentences around it, as the meaning page shows it. */
function MeaningCardView({ card, data, why, onOpen }: { card: MeaningCard; data: MeaningData; why: boolean; onOpen: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setSeen(true); }, { rootMargin: "300px" });
    io.observe(el); return () => io.disconnect();
  }, [seen]);
  // the same request and cache as the meaning page (src/features/sem/SemPage.tsx)
  const raw = useQuery({ queryKey: ["raw", card.info.file], queryFn: () => import("@/features/sem/engine").then((E) => E.fetchRaw(card.info)), enabled: seen, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  const ex = useMemo(() => (raw.data ? data.excerptOf(card.info, raw.data) : null), [raw.data, card, data]);
  const sub = [when(card.info.date), card.info.place, card.info.sub].filter(Boolean).join(" · ");
  return (
    <article ref={ref} className="card p-4 sm:p-5" data-meaning-card data-kind={card.kind}>
      {/* the link carries the closest sentence: the text opens at it, marked (src/features/sem/arrive.ts) */}
      <Link to={withMark(card.info.href, ex?.best)} data-hit onClick={onOpen} className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-surface">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <KindBadge kind={card.kind} />
          <h2 className="h-card min-w-0 flex-1 basis-40 leading-snug group-hover:text-accent">{card.info.title}</h2>
        </div>
        {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
        {raw.isError ? <p className="mt-3 text-sm text-faint">This passage could not be loaded.</p>
          : !ex ? <Skeleton lines={3} className="mt-3.5" />
            : ex.parts.length > 0 && (
              <blockquote lang={translitLang(ex.parts.map((p) => p.text).join(" "))} className="measure mt-2.5 font-serif text-[calc(1.02rem*var(--reading-scale,1))] leading-relaxed text-muted" data-excerpt>
                {ex.speaker && <span lang="en" className="label mr-1.5 font-sans">{ex.speaker}</span>}
                {ex.gapBefore[0] && <span aria-hidden className="text-faint">… </span>}
                {ex.parts.map((p, k) => (
                  <Fragment key={k}>
                    {p.br && <br />}
                    {p.best ? <mark className="rounded bg-accent-soft px-0.5 text-ink"><LangRuns text={p.text.replace(/\*+/g, "")} kind={card.kind} /></mark> : <LangRuns text={p.text.replace(/\*+/g, "")} kind={card.kind} />}
                    {" "}
                  </Fragment>
                ))}
                {ex.gapAfter && <span aria-hidden className="text-faint">…</span>}
              </blockquote>
            )}
      </Link>
      {why ? <Why why="meaning" /> : card.more > 0 && <p className="mt-2 text-xs text-faint">{nf(card.more)} more {card.kind === "Book" ? (card.more === 1 ? "passage of this chapter is" : "passages of this chapter are") : card.more === 1 ? "part of this talk is" : "parts of this talk are"} close as well.</p>}
    </article>
  );
}

const NAME_ICON: Record<NameGroup["kind"], typeof User> = { book: BookMarked, place: MapPin, person: User, song: Music, concept: Lightbulb };
const NAME_LABEL: Record<NameGroup["kind"], string> = { book: "Book", place: "Place", person: "Person", song: "Song", concept: "Concept" };
/** The pages a name in the query leads to — a person, a place, a book, a song, a concept — above the text hits. */
function Names({ groups, q }: { groups: NameGroup[]; q: string }) {
  const strong = groups.filter((g) => g.best >= 50);
  if (!strong.length) return null;
  const rows = strong.flatMap((g) => g.entries.slice(0, g.kind === "concept" ? 2 : 3).map((e) => ({ g, e }))).slice(0, 8);
  const concepts = rows.some((r) => r.g.kind === "concept");
  const word = q.split(/\s+/).length === 1 && q.length >= 3 && !typedAsSanskrit(q) ? q : null;
  return (
    <section aria-label="Pages that match" className="mb-4 rounded-2xl border border-line bg-surface/60 p-3 sm:p-4" data-names>
      <h2 className="label mb-2">Pages that match</h2>
      <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
        {rows.map(({ g, e }) => {
          const Icon = NAME_ICON[g.kind];
          return (
            <li key={e.id}>
              <Link to={e.href} className="group flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent" data-name-kind={g.kind}>
                <Icon aria-hidden className="size-4 shrink-0 text-faint group-hover:text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{e.label}</span>
                  <span className="block truncate text-xs text-faint">{NAME_LABEL[g.kind]}{e.sub ? ` · ${e.sub}` : ""}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {concepts && <KgNotice compact className="mt-2" />}
      {word && (
        <p className="mt-2 px-2 text-xs text-muted">
          <Link to={`/dictionary?q=${encodeURIComponent(word)}`} className="inline-flex min-h-11 items-center text-accent underline-offset-4 hover:underline sm:min-h-0" data-dictionary-link>Look up “{word}” in the dictionary</Link>
        </p>
      )}
    </section>
  );
}

/** The words ask for the guided journeys ("journey london", "journeys 1976"), as in the ⌘K palette. */
const asksJourneys = (q: string) => /(^|\s)journ/i.test(q);
/**
 * The guided journeys whose title or family holds the other words, above the text hits (review idea A10b-39). The
 * journeys are worked out from twelve indexes (about 590 kB compressed), so — as in the ⌘K palette — they are loaded
 * only when the words ask for them, never for an ordinary search.
 */
function JourneyMatches({ q }: { q: string }) {
  const { list, pending } = useJourneys();
  // a year ("1976") is matched as typed; a word in its loose form (diacritics and everyday spellings forgiven)
  const words = q.split(/\s+/).filter((w) => w && !/^journ/i.test(w)).map((w) => (/\d/.test(w) ? w : looseKey(w))).filter(Boolean);
  const found = useMemo(() => {
    if (pending) return [];
    return list.filter((j) => { const hay = `${looseKey(`${j.title} ${j.family}`)} ${j.title}`; return words.every((w) => hay.includes(w)); }).slice(0, 6);
  }, [list, pending, words.join(" ")]);      // eslint-disable-line react-hooks/exhaustive-deps
  if (pending) return <p className="mb-4 text-sm text-muted" role="status" data-journeys-pending>Looking for guided journeys…</p>;
  return (
    <section aria-label="Guided journeys" className="mb-4 rounded-2xl border border-line bg-surface/60 p-3 sm:p-4" data-journeys>
      <h2 className="label mb-2">Guided journeys</h2>
      {found.length > 0 ? (
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {found.map((j) => (
            <li key={j.slug}>
              <Link to={to.journey(j.slug)} className="group flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent" data-journey={j.slug}>
                <Route aria-hidden className="size-4 shrink-0 text-faint group-hover:text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{j.title}</span>
                  <span className="block truncate text-xs text-faint">Journey · {j.family}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="px-2 text-sm text-muted">No journey has these words in its name.</p>}
      <p className="mt-2 px-2 text-xs text-muted"><Link to={to.journeys()} className="inline-flex min-h-11 items-center text-accent underline-offset-4 hover:underline sm:min-h-0">All guided journeys</Link></p>
    </section>
  );
}

/** One word typed with the diacritics of transliteration, or in Devanagari: a word the reader means as Sanskrit or Bengali. */
const typedAsSanskrit = (q: string) => /^\S{2,40}$/.test(q.trim()) && (hasDevanagari(q) || /[āīūṛṝḷḹṅñṭḍṇśṣṁṃḥ]/i.test(q));
/**
 * The dictionary entry of a word typed as Sanskrit or Bengali, above the text hits (review idea A10b-39: "show the thing
 * itself first"): the word, the verses it is given in, its commonest renderings in the word-for-word translations, and a
 * link to its page. Only for such a word: the dictionary's letter file (100–330 kB) is not fetched for an English word.
 */
function DictWord({ q }: { q: string }) {
  const typed = q.trim().normalize("NFC");
  const iast = hasDevanagari(typed) ? devanagariToIast(typed) : typed;
  const shard = useDictShard(dictLetter(iast));
  const entry = useMemo(() => {
    const d = shard.data;
    if (!d) return null;
    const exact = iast.toLowerCase();
    if (d[exact]) return { w: exact, e: d[exact] };
    const k = looseKey(iast);
    let best: { w: string; e: (typeof d)[string] } | null = null;
    for (const [w, e] of Object.entries(d)) if (looseKey(w) === k && (!best || e.n > best.e.n)) best = { w, e };
    return best;
  }, [shard.data, iast]);
  if (!entry) return null;      // still loading, or not a head-word ("Śrīmad-Bhāgavatam"): the text hits say enough
  return (
    <section aria-label="In the dictionary" className="mb-4 rounded-2xl border border-line bg-surface/60 p-3 sm:p-4" data-dict-word>
      <h2 className="label mb-2">In the dictionary</h2>
      <Link to={to.word(entry.w)} className="group flex min-h-11 items-start gap-2.5 rounded-xl px-2 py-1.5 outline-none hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent" data-dict-entry>
        <Languages aria-hidden className="mt-1 size-4 shrink-0 text-faint group-hover:text-accent" />
        <span className="min-w-0 flex-1">
          <span lang="sa-Latn" className="block font-serif text-base font-medium italic text-ink group-hover:text-accent">{entry.w}</span>
          <span className="block text-xs text-muted">
            Given in {nf(entry.e.n)} {entry.e.n === 1 ? "verse" : "verses"}
            {entry.e.m.length > 0 && <> · rendered {entry.e.m.slice(0, 3).map(([r], i) => <Fragment key={r}>{i ? ", " : ""}“{r}”</Fragment>)}{(entry.e.mn ?? entry.e.m.length) > 3 ? " …" : ""}</>}
          </span>
        </span>
      </Link>
    </section>
  );
}

/** "Go to Bg. 2.13" — shown when the box holds a direct reference or a date. */
export function GoTo({ target }: { target: RefTarget }) {
  const verse = useVerse(target.type === "verse" ? target.verseId : undefined);
  return (
    <Link to={target.href} data-hit className="card group mb-4 block border-accent/50 bg-accent-soft/40 p-4 outline-none transition-shadow hover:shadow-e2 focus-visible:ring-2 focus-visible:ring-accent sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink"><CornerDownLeft aria-hidden className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="eyebrow">Go to</div>
          <div className="font-display text-xl font-semibold text-ink">{target.label}</div>
          <div className="truncate text-sm text-muted">{target.sub}</div>
        </div>
        <kbd className="kbd hidden sm:inline-flex">Enter ↵</kbd>
      </div>
      {verse.data?.translation && <p className="measure mt-3 line-clamp-3 font-serif text-[calc(1.02rem*var(--reading-scale,1))] leading-relaxed text-ink/90">{plainText(unwiki(verse.data.translation)).replace(/\*+/g, "")}</p>}
    </Link>
  );
}

/** The index could not be loaded: said plainly, with a way to try again (review finding A4a-09). */
function Unavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="card p-6" role="alert" data-search-unavailable>
      <p className="font-display text-xl text-ink">Search is not available at the moment</p>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        The search index could not be loaded — the connection may have dropped. Try again in a moment; if it keeps failing, reload the page.
        References such as <em>bg 2.13</em> still open from the box, and the ⌘K palette finds people, places, books and songs.
      </p>
      <button type="button" className="btn mt-4" onClick={onRetry} data-retry><RotateCcw aria-hidden className="size-4" />Try again</button>
      {import.meta.env.DEV && <p className="mt-3 text-xs text-faint">Development: the index is built with <code className="rounded bg-raised px-1">npm run search-index</code>.</p>}
    </div>
  );
}

function NothingFound({ q, mode, narrowed, lens, meaningLink, onClearFilters, onClearLens, onMode, undated, onBestMatch }: {
  q: string; mode: Mode; narrowed: boolean; lens: boolean; meaningLink: string; onClearFilters: () => void; onClearLens: () => void; onMode: (m: Mode) => void;
  /** sorted by date: how many were found that carry no date (they are the reason the list is empty) */
  undated: number; onBestMatch: () => void;
}) {
  const long = q.split(/\s+/).length >= 4;
  if (undated > 0) {
    // the real reason, not "try other words" (review finding A4a-02)
    return (
      <div className="card p-6 text-center" data-nothing="undated">
        <p className="font-display text-xl text-ink">None of the {nf(undated)} {q ? (undated === 1 ? "result" : "results") : undated === 1 ? "text" : "texts"} carries a date</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Sorted by date, only talks and letters are listed: verses, book chapters and songs carry no date.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn btn-primary" onClick={onBestMatch}>{q ? "Sort by best match" : "List in order"}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="card p-6 text-center" data-nothing>
      <p className="font-display text-xl text-ink">{q ? <>Nothing found for “{q}”</> : "Nothing to list with these filters"}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        {narrowed ? "The filters leave out everything that was found. " : ""}
        {lens ? "The time lens leaves out talks and letters from other years. " : ""}
        {q && mode === "words" && (long ? "A whole sentence is seldom in the texts word for word: search by meaning finds the passages that say it." : "Try fewer words, or another spelling (diacritics are optional).")}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {q && mode === "words" && <button type="button" className={cn("btn", long && "btn-primary")} onClick={() => onMode("both")} data-add-meaning><Sparkles aria-hidden className="size-4" />Add passages close in meaning</button>}
        {q && mode === "words" && <Link to={meaningLink} className="btn" data-meaning-link>Search by meaning</Link>}
        {narrowed && <button type="button" className="btn" onClick={onClearFilters}>Remove the filters</button>}
        {lens && <button type="button" className="btn" onClick={onClearLens}>Show all years</button>}
      </div>
    </div>
  );
}

const EXAMPLES = ["bg 2.13", "sb 1.2.6", "cc madhya 20.108", "chant Hare Kṛṣṇa and be happy", "“back to Godhead”", "dehino 'smin yatha dehe", "jaya radha madhava", "धर्मक्षेत्रे कुरुक्षेत्रे", "varnasrama", "spiritual master"];
function Welcome({ onPick, table }: { onPick: (q: string) => void; table: SearchTable | null }) {
  const [recent, setRecent] = useState(readRecent);
  return (
    <div className="card p-6" data-welcome>
      <p className="font-display text-2xl text-ink">What are you looking for?</p>
      <p className="mt-2 max-w-2xl text-muted">Type a few words, a Sanskrit line (Roman or Devanagari), a line of a song, an exact phrase in quotes, or a reference. Results update as you type; use ↓ ↑ to walk through them and Enter to open. A tab or a filter, with nothing typed, lists what it holds.</p>
      {recent.length > 0 && (
        <div className="mt-5" data-recent>
          <div className="flex items-center gap-2">
            <h2 className="label flex items-center gap-1.5"><History aria-hidden className="size-3.5" />Your recent searches</h2>
            <button type="button" onClick={() => { forgetRecent(); setRecent([]); }} className="inline-flex min-h-8 items-center px-1 text-xs text-muted underline-offset-2 hover:text-ink hover:underline max-sm:min-h-11">Clear</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {recent.map((r) => <button key={r} type="button" onClick={() => onPick(r)} className="chip min-h-8 px-3 text-sm hover:border-accent hover:text-accent max-sm:min-h-11">{r}</button>)}
          </div>
          <p className="mt-1.5 text-xs text-faint">Kept in this browser only.</p>
        </div>
      )}
      <h2 className="label mt-5">Try</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => onPick(e.replace(/[“”]/g, '"'))} className="chip min-h-8 px-3 text-sm hover:border-accent hover:text-accent max-sm:min-h-11">{e}</button>)}
      </div>
      {table && (
        <dl className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" data-totals>
          {KINDS.map((k) => (
            <div key={k} className="rounded-xl border border-line bg-bg/50 p-3">
              <dt className="label flex items-center gap-1.5"><span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", KIND_META[k].dot)} />{k === "Book" ? "Book chapters" : KIND_META[k].plural}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">{nf(table.unitsOf[k])}</dd>
              {k === "Talk" && <dd className="text-xs text-faint">{nf(table.passages)} passages</dd>}
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="card p-5" aria-hidden>
      <div className="skeleton h-4 w-1/3" /><div className="skeleton mt-3 h-3 w-full" /><div className="skeleton mt-2 h-3 w-4/5" />
    </div>
  );
}
/** As tall as the window: the footer stays out of sight until the results are in, instead of jumping down. */
function SkeletonList() {
  return <div className="min-h-dvh space-y-3" aria-hidden data-skeleton>{Array.from({ length: 5 }, (_, i) => <SkeletonCard key={i} />)}</div>;
}

/* ------------------------------------------------------------------ filters */
function FilterPanel({ counts, sel, toggle, books, phone, browsing, meaningOnly }: {
  counts: FacetCounts | null; sel: Selection; toggle: (f: Facet, v: string) => void; books: Record<string, string>; phone: boolean; browsing: boolean; meaningOnly: boolean;
}) {
  if (!counts) return <div className="space-y-3" aria-hidden><Skeleton lines={6} /></div>;
  const groups = PANEL.map((f) => {
    const c = counts[f];
    return { facet: f, counts: c, values: [...new Set([...Object.keys(c).filter((v) => c[v] > 0), ...sel[f]])] };
  }).filter((g) => g.values.length > 0);
  return (
    <div className="space-y-6" data-filter-panel>
      <p className="text-xs text-faint">
        {meaningOnly ? "The filters narrow the results with the words; passages close in meaning follow the tabs, the years and the time lens only."
          : browsing ? "Pick a filter to list what it holds, or type to search." : "Each number says how many results that choice gives."}
      </p>
      {groups.length === 0 && <p className="text-sm text-muted">No filter applies to these results.</p>}
      {groups.map(({ facet, counts: c, values }) => facet === "year"
        ? <YearFacet key={facet} counts={c} selected={sel.year} toggle={(v) => toggle("year", v)} phone={phone} />
        : <FacetList key={facet} facet={facet} counts={c} values={values} selected={sel[facet]} toggle={(v) => toggle(facet, v)} books={books} phone={phone} />)}
    </div>
  );
}

function FacetList({ facet, counts, values, selected, toggle, books, phone }: {
  facet: Exclude<Facet, "kind">; counts: Record<string, number>; values: string[]; selected: string[]; toggle: (v: string) => void; books: Record<string, string>; phone: boolean;
}) {
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => [...values].sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0) || a.localeCompare(b)), [values, counts]);
  const max = Math.max(1, ...sorted.map((v) => counts[v] ?? 0));
  const shown = all ? sorted : sorted.slice(0, 8);
  return (
    <fieldset className="min-w-0" data-facet={facet}>
      <legend className="label mb-2">{FACET_TITLE[facet]}</legend>
      <ul className="space-y-0.5">
        {shown.map((v) => {
          const on = selected.includes(v); const n = counts[v] ?? 0;
          return (
            <li key={v}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(v)}
                className={cn("relative flex w-full items-center gap-2 overflow-hidden rounded-lg px-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent",
                  phone ? "min-h-11" : "min-h-8 pointer-coarse:min-h-11", on ? "bg-accent-soft text-ink" : "text-muted hover:bg-raised hover:text-ink")}>
                <span aria-hidden className="absolute inset-y-0 left-0 bg-ink/[0.04]" style={{ width: `${(n / max) * 100}%` }} />
                <span aria-hidden className={cn("relative grid size-4 shrink-0 place-items-center rounded border text-[10px]", on ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface")}>{on ? "✓" : ""}</span>
                <span className="relative min-w-0 flex-1 truncate">{facetLabel(facet, v, books)}</span>
                <span className="relative shrink-0 text-xs tabular-nums text-faint">{nf(n)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {sorted.length > 8 && <button type="button" onClick={() => setAll(!all)} className={cn("mt-1 px-2 text-xs text-accent hover:underline", phone ? "min-h-11" : "min-h-8")}>{all ? "Show fewer" : `Show all ${sorted.length}`}</button>}
    </fieldset>
  );
}

/**
 * Years: a small histogram (one stop for the Tab key; the arrow keys move along it, Space or Enter chooses), or on a
 * phone a grid of year buttons. Several years can be chosen; each says what it would give with the other filters.
 */
function YearFacet({ counts, selected, toggle, phone }: { counts: Record<string, number>; selected: string[]; toggle: (v: string) => void; phone: boolean }) {
  const years = useMemo(() => {
    const ys = [...new Set([...Object.keys(counts), ...selected])].filter((y) => /^\d{4}$/.test(y)).map(Number);
    if (!ys.length) return [] as string[];
    const lo = Math.min(...ys), hi = Math.max(...ys);
    return Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
  }, [counts, selected]);
  const [hover, setHover] = useState<string | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const barRefs = useRef(new Map<string, HTMLButtonElement>());
  const usable = years.filter((y) => (counts[y] ?? 0) > 0 || selected.includes(y));
  const focusYear = at && usable.includes(at) ? at : selected.find((y) => usable.includes(y)) ?? usable[0] ?? null;
  const max = Math.max(1, ...years.map((y) => counts[y] ?? 0));
  const undated = counts[UNDATED] ?? 0;
  const shown = hover ?? (selected.length === 1 ? selected[0] : null);
  if (!years.length && !undated && !selected.includes(UNDATED)) return null;
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key) || !usable.length) return;
    e.preventDefault();
    const i = focusYear ? usable.indexOf(focusYear) : 0;
    const next = usable[e.key === "Home" ? 0 : e.key === "End" ? usable.length - 1 : Math.min(usable.length - 1, Math.max(0, i + (e.key === "ArrowLeft" ? -1 : 1)))];
    setAt(next);
    barRefs.current.get(next)?.focus();
  };
  return (
    <fieldset className="min-w-0" data-facet="year">
      <legend className="label mb-2 flex w-full items-baseline justify-between">
        <span>{FACET_TITLE.year}</span>
        {!phone && <span className="font-normal normal-case tracking-normal tabular-nums text-muted">{shown ? `${shown} · ${nf(counts[shown] ?? 0)}` : "talks & letters per year"}</span>}
      </legend>
      {years.length > 0 && (phone ? (
        <div className="grid grid-cols-4 gap-1.5" data-year-grid>
          {years.map((y) => {
            const n = counts[y] ?? 0; const on = selected.includes(y);
            return (
              <button key={y} type="button" role="checkbox" aria-checked={on} disabled={!n && !on} onClick={() => toggle(y)}
                className={cn("flex min-h-11 flex-col items-center justify-center rounded-lg border text-sm tabular-nums disabled:opacity-40", on ? "border-accent bg-accent-soft text-ink" : "border-line text-muted")}>
                {y}<span className="text-xs text-faint">{nf(n)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div role="group" aria-label="Years" onKeyDown={onKey} className="flex h-20 items-end gap-px" onMouseLeave={() => setHover(null)} data-year-bars>
            {years.map((y) => {
              const n = counts[y] ?? 0; const on = selected.includes(y);
              return (
                <button key={y} ref={(el) => { if (el) barRefs.current.set(y, el); else barRefs.current.delete(y); }} type="button" role="checkbox" aria-checked={on}
                  aria-label={`${y}: ${nf(n)} ${n === 1 ? "result" : "results"}`} title={`${y} · ${nf(n)}`} disabled={!n && !on} tabIndex={y === focusYear ? 0 : -1}
                  onClick={() => { setAt(y); toggle(y); }} onMouseEnter={() => setHover(y)} onFocus={() => { setHover(y); setAt(y); }} onBlur={() => setHover(null)}
                  className="group flex h-full min-w-0 flex-1 items-end outline-none">
                  <span className={cn("block w-full rounded-t-sm transition-colors group-focus-visible:ring-2 group-focus-visible:ring-accent", on ? "bg-accent" : n ? "bg-muted/40 group-hover:bg-accent/70" : "bg-line")}
                    style={{ height: n ? `${Math.max(6, (n / max) * 100)}%` : "2px" }} />
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[11px] tabular-nums text-faint"><span>{years[0]}</span>{years.length > 12 && <span>{years[Math.floor(years.length / 2)]}</span>}<span>{years[years.length - 1]}</span></div>
        </>
      ))}
      {(undated > 0 || selected.includes(UNDATED)) && (
        <button type="button" role="checkbox" aria-checked={selected.includes(UNDATED)} onClick={() => toggle(UNDATED)}
          className={cn("mt-2 inline-flex items-center rounded-full border px-2.5 text-xs", phone ? "min-h-11" : "min-h-7", selected.includes(UNDATED) ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink")}>
          Undated · <span className="ml-1 tabular-nums">{nf(undated)}</span>
        </button>
      )}
    </fieldset>
  );
}
