import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarDays, CornerDownLeft, Loader2, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { catLabel, fmtDate } from "@/lib/refs";
import { useVerse } from "@/lib/data";
import {
  COLLECTION_LABEL, FACETS, FACET_TITLE, KINDS, KIND_META, PAGEFIND_BASE, SearchIndexMissing, asKind, exactTitleFirst, facetLabel, firstOfKind, hitHref, inTurn, keptKindIndex, kindIndexInMemory, kindIndexSoon, kindOf, loadKindIndex, loadPagefind, pagefindSearch, splitByKind,
  type Facet, type FilterCounts, type Kind, type KindIndex, type PagefindDoc, type PagefindHit, type PagefindResponse, type PagefindSearchOptions,
} from "./pagefind";
import { parseRef, resolveRef, useRefsFile, type RefTarget } from "./refparse";
import { planQuery } from "./deva";
import { usePageTitle } from "@/features/shell/title";

const PAGE_SIZE = 12;
const SORTS = { relevance: "Best match", oldest: "Oldest first", newest: "Newest first" } as const;
type Sort = keyof typeof SORTS;
type Selected = Record<Facet, string[]>;

const readSelected = (sp: URLSearchParams): Selected =>
  Object.fromEntries(FACETS.map((f) => {
    const values = (sp.get(f) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    // ?kind=song and ?kind=Songs both mean the Song kind
    return [f, f === "kind" ? [...new Set(values.map(asKind).filter((k): k is Kind => !!k))] : values];
  })) as Selected;
const plainText = (html: string) => html.replace(/<[^>]+>/g, "");

/** Search state for one (query, filters, sort) combination, with incremental loading of result fragments. */
function usePagefindSearch(q: string, selected: Selected, sort: Sort) {
  const [state, setState] = useState<{
    status: "idle" | "loading" | "ready" | "missing" | "error";
    hits: PagefindHit[]; docs: PagefindDoc[]; filters: FilterCounts; total: number; unfiltered: number; ms: number; error?: unknown; loadingMore: boolean;
    /** facet counts for the current query are still being computed */
    counting: boolean;
    /** counts for the query with no filter applied (kind tabs) */
    totals: FilterCounts;
    /** the text that was actually searched (a Devanagari query is searched as IAST first) */
    searched: string;
    /** exact number of matches of each kind, before the kind tabs narrow the list; null when not known that way */
    kindCounts: Record<Kind, number> | null;
    /** the list deals the best of each kind in turn (several kinds matched, ordered by best match) */
    dealt: boolean;
    /** only the first hits of the chosen kind are known yet (a first visit on a link with ?kind=): the whole list follows */
    partial: boolean;
    /** the search (its key) that `filters` and `totals` were counted for: until it is the one on screen, they are another
     *  search's numbers, and the page shows a neutral place for them instead */
    countsFor: string;
  }>({ status: "idle", hits: [], docs: [], filters: {}, totals: {}, searched: "", kindCounts: null, dealt: false, partial: false, total: 0, unfiltered: 0, ms: 0, loadingMore: false, counting: false, countsFor: "" });
  const run = useRef(0);
  const key = JSON.stringify([q, selected, sort]);
  const active = !!q || FACETS.some((f) => selected[f].length);

  useEffect(() => {
    const id = ++run.current;
    let cancelled = false;
    (async () => {
      try {
        // the previous search's kind counts go at once (its facet counts are marked by countsFor)
        setState((s) => ({ ...s, status: s.status === "ready" ? "ready" : "loading", loadingMore: false, kindCounts: null }));
        const stale = () => cancelled || id !== run.current;
        const filters: PagefindSearchOptions["filters"] = {};
        for (const f of FACETS) if (selected[f].length) filters[f] = { any: selected[f] };
        /** a facet other than the kind narrows the list: such a search needs Pagefind's filter index */
        const narrowed = FACETS.some((f) => f !== "kind" && selected[f].length > 0);
        const byMatch = sort === "relevance";
        const sortOpt: PagefindSearchOptions = byMatch ? {} : { sort: { date: sort === "oldest" ? "asc" : "desc" } };
        const order = (docs: PagefindDoc[], typed: string) => (byMatch ? exactTitleFirst(docs, typed) : docs);
        if (!active) {
          // nothing typed yet: what the first search needs comes first; then the global facet counts, so the page can
          // show what is searchable, and the kind index, so the first list can already be dealt by kind
          await loadPagefind("fast");
          if (stale()) return;
          loadKindIndex().catch(() => {});
          const all = await (await loadPagefind("facets")).filters();
          if (!stale()) setState({ status: "ready", hits: [], docs: [], filters: all, totals: all, searched: "", kindCounts: null, dealt: false, partial: false, total: 0, unfiltered: 0, ms: 0, loadingMore: false, counting: false, countsFor: key });
          return;
        }
        setState((s) => ({ ...s, status: "loading" }));
        const t = performance.now();
        // Devanagari is searched as IAST first; the text as typed is the second attempt
        const plan = planQuery(q);
        const attempts = plan.fallback ? [plan.primary, plan.fallback] : [plan.primary];
        const firstWithHits = async (search: (text: string) => Promise<PagefindResponse>) => {
          let res = await search(attempts[0]), used = attempts[0];
          for (let i = 1; i < attempts.length && !res.results.length; i++) { res = await search(attempts[i]); used = attempts[i]; }
          return { res, used };
        };
        // Which kind each record is. At hand at once when it was kept from an earlier visit; on a first visit it is
        // worked out only after the first list is on screen (that takes a third Pagefind instance, about a second).
        keptKindIndex().catch(() => {});
        const countKinds = (hits: PagefindHit[], index: KindIndex) => {
          const n = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>;
          for (const h of hits) n[index.get(h.id) ?? "Talk"]++;
          return n;
        };
        /** ordered by best match, several kinds: the best of each kind in turn; otherwise Pagefind's order */
        const deal = (hits: PagefindHit[], index: KindIndex | null, kinds: Kind[]) => {
          if (!index) return { hits, dealt: false };
          const by = splitByKind(hits, index);
          const lists = KINDS.filter((k) => kinds.includes(k)).map((k) => by[k]).filter((l) => l.length > 0);
          if (lists.length < 2) return { hits: lists[0] ?? [], dealt: false };
          if (byMatch) return { hits: inTurn(lists), dealt: true };
          return { hits: kinds.length < KINDS.length ? hits.filter((h) => kinds.includes(index.get(h.id) ?? "Talk")) : hits, dealt: false };
        };
        const filteredSearch = async (index: KindIndex | null) => {
          // results and counts come back together from the instance that holds the filter index
          const pf = await loadPagefind("facets");
          const { res, used } = await firstWithHits((text) => pf.search(text || null, { filters, ...sortOpt }));
          const { hits, dealt } = deal(res.results, index, KINDS);
          const first = order(await Promise.all(hits.slice(0, PAGE_SIZE).map((h) => h.data())), used);
          if (stale()) return;
          setState({ status: "ready", hits, docs: first, filters: res.filters ?? {}, totals: res.totalFilters ?? {}, searched: used, kindCounts: null, dealt, partial: false, total: hits.length, unfiltered: res.unfilteredResultCount, ms: Math.round(performance.now() - t), loadingMore: false, counting: false, countsFor: key });
          if (!index) loadKindIndex().catch(() => {});      // for the next search; this list is on screen
        };
        if (narrowed || !plan.primary.trim()) { await filteredSearch(await kindIndexSoon()); return; }
        // 1) the result list, from the instance that never counts facets (fast even for "krsna"); the kind tabs are
        //    served from the same list, split by kind on the page. The search may already be on its way: the palette or
        //    this page's route started it (pagefindSearch keeps the last few).
        // The list never waits for the kind index beyond a short grace: without it, it is shown in Pagefind's order.
        // A kind tab cannot be drawn up without the kind of each record. On a first visit that opens on a link with
        // ?kind=, the index is worked out beside the search, and a single kind's first hits are shown as soon as they
        // are known (firstOfKind); its whole list, its number and the other tabs' counts follow with the index.
        const needed = selected.kind.length ? loadKindIndex().catch(() => null) : null;
        const { res, used } = await firstWithHits((text) => pagefindSearch("fast", text, sortOpt));
        if (stale()) return;
        const none = res.unfilteredResultCount === 0;
        const one = needed && selected.kind.length === 1 && !kindIndexInMemory() ? (selected.kind[0] as Kind) : null;
        const early = one && needed ? await Promise.race([needed.then(() => null), firstOfKind(res.results, one, PAGE_SIZE)]) : null;
        if (stale()) return;
        if (early) {
          const shown = early.docs?.slice(0, PAGE_SIZE) ?? await Promise.all(early.hits.slice(0, PAGE_SIZE).map((h) => h.data()));
          if (stale()) return;
          setState((s) => ({ ...s, status: "ready", hits: early.hits, docs: order(shown, used), searched: used, kindCounts: null, dealt: false, partial: !early.complete, total: early.hits.length, unfiltered: res.unfilteredResultCount, ms: Math.round(performance.now() - t), loadingMore: false, counting: !none, ...(none ? { filters: {}, totals: {}, countsFor: key } : {}) }));
        }
        const index = await (needed ?? kindIndexSoon());
        if (stale()) return;
        if (!index && selected.kind.length) { await filteredSearch(null); return; }     // no kind index to be had: let Pagefind filter
        const kindCounts = index ? countKinds(res.results, index) : null;
        const { hits, dealt } = deal(res.results, index, selected.kind.length ? (selected.kind as Kind[]) : KINDS);
        if (stale()) return;
        const firstIds = (l: PagefindHit[]) => l.slice(0, PAGE_SIZE).map((h) => h.id).join();
        if (early && firstIds(early.hits) === firstIds(hits)) {
          // the list on screen starts as the whole list does: it keeps its records, and gets its number and the counts
          setState((s) => ({ ...s, hits, kindCounts, dealt, partial: false, total: hits.length }));
        } else {
          const first = order(await Promise.all(hits.slice(0, PAGE_SIZE).map((h) => h.data())), used);
          if (stale()) return;
          setState((s) => ({ ...s, status: "ready", hits, docs: first, searched: used, kindCounts, dealt, partial: false, total: hits.length, unfiltered: res.unfilteredResultCount, ms: early ? s.ms : Math.round(performance.now() - t), loadingMore: false, counting: !none, ...(none ? { filters: {}, totals: {}, countsFor: key } : {}) }));
        }
        if (!index) {
          // First visit: the index is worked out now that the list is on screen. The kind tabs get their counts when it
          // arrives; the list the reader is looking at keeps its order — the next search is dealt by kind.
          await new Promise((r) => setTimeout(r, 60));
          loadKindIndex().then((ix) => { if (!stale()) setState((s) => ({ ...s, kindCounts: countKinds(res.results, ix) })); }).catch(() => {});
        }
        if (none) return;
        // 2) facet counts, once typing has paused — in the second instance's worker, never blocking the list
        await new Promise((r) => setTimeout(r, 350));
        if (stale()) return;
        const counted = await (await loadPagefind("facets")).search(used, selected.kind.length ? { filters } : undefined);
        if (stale()) return;
        setState((s) => ({ ...s, filters: counted.filters ?? {}, totals: (selected.kind.length ? counted.totalFilters : counted.filters) ?? {}, counting: false, countsFor: key }));
      } catch (e) {
        if (cancelled || id !== run.current) return;
        setState((s) => ({ ...s, status: e instanceof SearchIndexMissing ? "missing" : "error", error: e, loadingMore: false, counting: false }));
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const stateRef = useRef(state);
  stateRef.current = state;
  /** the search run for which a further page of results is being fetched (0 = none) */
  const pageRun = useRef(0);
  const loadMore = useCallback(async () => {
    const id = run.current;
    const { hits, docs, partial } = stateRef.current;
    if (pageRun.current === id || partial || docs.length >= hits.length) return;
    const from = docs.length;
    pageRun.current = id;
    setState((s) => ({ ...s, loadingMore: true }));
    try {
      const more = await Promise.all(hits.slice(from, from + PAGE_SIZE).map((h) => h.data()));
      // append only if this is still the same result list and nothing else has extended it meanwhile
      if (id === run.current) setState((s) => ({ ...s, docs: s.hits === hits && s.docs.length === from ? [...s.docs, ...more] : s.docs, loadingMore: false }));
    } catch {
      if (id === run.current) setState((s) => ({ ...s, loadingMore: false }));
    } finally {
      if (pageRun.current === id) pageRun.current = 0;
    }
  }, []);
  return { ...state, active, loadMore, countsFresh: state.countsFor === key };
}

export default function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const urlQ = sp.get("q") ?? "";
  const [text, setText] = useState(urlQ);
  const selected = useMemo(() => readSelected(sp), [sp]);
  const sort = (sp.get("sort") && sp.get("sort")! in SORTS ? sp.get("sort") : "relevance") as Sort;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const [showFilters, setShowFilters] = useState(false);
  const refs = useRefsFile();

  // URL → box (back/forward, palette "see all results")
  const lastPushed = useRef(urlQ);
  useEffect(() => { if (urlQ !== lastPushed.current) { lastPushed.current = urlQ; setText(urlQ); } }, [urlQ]);
  // box → URL, debounced
  useEffect(() => {
    const next = text.trim();
    if (next === (sp.get("q") ?? "")) return;
    const t = setTimeout(() => {
      lastPushed.current = next;
      setSp((prev) => { const n = new URLSearchParams(prev); if (next) n.set("q", next); else n.delete("q"); return n; }, { replace: true });
    }, 220);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const setParam = useCallback((k: string, v: string | null) => {
    setSp((prev) => { const n = new URLSearchParams(prev); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true });
  }, [setSp]);
  const toggle = useCallback((facet: Facet, value: string) => {
    const cur = selected[facet];
    const next = cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value];
    setParam(facet, next.join(",") || null);
  }, [selected, setParam]);
  const clearFilters = () => setSp((prev) => { const n = new URLSearchParams(prev); FACETS.forEach((f) => n.delete(f)); return n; }, { replace: true });

  const s = usePagefindSearch(urlQ, selected, sort);
  const target = useMemo(() => resolveRef(parseRef(planQuery(text).primary), refs.data), [text, refs.data]);
  const nSelected = FACETS.reduce((n, f) => n + selected[f].length, 0);
  /** prose-book codes and songbook ids → titles, for facet labels */
  const bookTitles = useMemo(() => ({ ...refs.data?.proseBooks, ...refs.data?.songBooks }), [refs.data]);
  const plan = useMemo(() => planQuery(urlQ), [urlQ]);
  // kind tabs: counts for the query as if no kind were chosen (known unless another facet narrows the list) — only ever
  // this search's: never the previous search's, nor the whole archive's while this one's are being worked out
  const onlyKindSelected = nSelected === selected.kind.length;
  const tabCounts: Record<string, number> | undefined = s.kindCounts ?? (!s.countsFresh ? undefined : !selected.kind.length ? s.filters.kind : onlyKindSelected ? s.totals.kind : undefined);
  // the tabs keep a neutral place for their counts while these are worked out, so nothing moves when they arrive
  const countsComing = (onlyKindSelected || !selected.kind.length) && !s.kindCounts && !s.countsFresh && s.status !== "missing" && s.status !== "error";
  /** the facet counts in the filters are not yet this search's */
  const countsPending = !s.countsFresh && s.status !== "missing" && s.status !== "error";
  const pickKind = (k: Kind | null) => setParam("kind", k);

  // the tab says what was searched for (several searches side by side, and the history list)
  usePageTitle(urlQ && `“${urlQ}”`, "Search");
  // preload the index as soon as the page opens; focus the box
  useEffect(() => { loadPagefind().catch(() => {}); inputRef.current?.focus({ preventScroll: true }); }, []);
  // "/" focuses the box from anywhere on the page
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable))) { e.preventDefault(); inputRef.current?.focus(); inputRef.current?.select(); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, []);
  // infinite scroll
  const { loadMore } = s;
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) void loadMore(); }, { rootMargin: "600px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [loadMore, s.docs.length, s.total]);

  // keyboard: ↓/↑ (or j/k) walk the results, Enter in the box opens the top hit
  const focusItem = (i: number) => {
    const items = listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-hit]");
    if (!items?.length) return;
    if (i < 0) { inputRef.current?.focus(); return; }
    items[Math.min(i, items.length - 1)].focus();
  };
  const onBoxKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); focusItem(0); }
    else if (e.key === "Enter") {
      e.preventDefault();
      if (target) navigate(target.href);
      else { lastPushed.current = text.trim(); setParam("q", text.trim() || null); }
    } else if (e.key === "Escape" && text) { e.preventDefault(); setText(""); }
  };
  const onListKey = (e: ReactKeyboardEvent<HTMLOListElement>) => {
    const items = Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-hit]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); if (i === items.length - 1) void loadMore(); focusItem(i + 1); }
    else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); focusItem(i - 1); }
    else if (e.key === "Home") { e.preventDefault(); focusItem(0); }
    else if (e.key === "Escape") { e.preventDefault(); inputRef.current?.focus(); }
  };

  const facetsPanel = (
    <Facets counts={s.filters} selected={selected} toggle={toggle} proseBooks={bookTitles} browsing={!s.active} counting={s.counting} pending={countsPending} />
  );

  return (
    <Page wide>
      <PageHeader eyebrow="Full-text search" title="Search the teachings"
        lede="Every verse and purport, every talk, letter, book chapter and song — searched in your browser. Diacritics are optional: krsna finds Kṛṣṇa, and देवनागरी is read as well." />

      <div className="sticky top-14 z-30 -mx-4 bg-bg/90 px-4 pb-3 pt-1 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div role="search" className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 shadow-e1 transition-colors focus-within:border-accent">
          {s.status === "loading" ? <Loader2 className="size-5 shrink-0 animate-spin text-accent" /> : <Search className="size-5 shrink-0 text-faint" />}
          <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onBoxKey}
            type="search" inputMode="search" enterKeyHint="search" autoComplete="off" spellCheck={false}
            aria-label="Search the corpus" placeholder="Search words, a phrase in “quotes”, a song line, or a reference like bg 2.13"
            className="h-14 w-full min-w-0 bg-transparent text-lg text-ink outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden" />
          {text && <button aria-label="Clear search" onClick={() => { setText(""); inputRef.current?.focus(); }} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><X className="size-4" /></button>}
          <kbd className="kbd hidden shrink-0 sm:inline-flex">/</kbd>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="tabular-nums" aria-live="polite">
            {s.status === "ready" && s.active && s.partial && <>Counting results… <span className="text-faint">· {s.ms} ms</span></>}
            {s.status === "ready" && s.active && !s.partial && <><b className="font-semibold text-ink">{nf(s.total)}</b> {s.total === 1 ? "result" : "results"}{nSelected > 0 && s.unfiltered > s.total && <> of {nf(s.unfiltered)}</>}{s.dealt && <span data-dealt> · the best of each type in turn</span>} <span className="text-faint">· {s.ms} ms</span></>}
            {s.status === "loading" && s.active && "Searching…"}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-faint">
              <span className="hidden sm:inline">Sort</span>
              <select value={sort} onChange={(e) => setParam("sort", e.target.value === "relevance" ? null : e.target.value)} aria-label="Sort results"
                className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink outline-none focus:border-accent">
                {(Object.keys(SORTS) as Sort[]).map((k) => <option key={k} value={k}>{SORTS[k]}</option>)}
              </select>
            </label>
            <button onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs lg:hidden", nSelected ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted")}>
              <SlidersHorizontal className="size-3.5" />Filters{nSelected > 0 && <span className="tabular-nums">· {nSelected}</span>}
            </button>
          </div>
        </div>
        {plan.transliterated && s.active && s.status === "ready" && (
          <p className="mt-1 text-xs text-muted" data-translit>
            {s.searched === plan.primary
              ? <>Searched as <b className="font-semibold text-ink">{plan.primary}</b> <span className="text-faint">— transliterated from Devanagari</span></>
              : <>Nothing for the transliteration <span className="text-ink">{plan.primary}</span>; showing matches for the Devanagari text itself.</>}
          </p>
        )}
        <div role="tablist" aria-label="Type of text" className="scrollbar-thin -mx-1 mt-2 flex gap-1 overflow-x-auto px-1 pb-0.5">
          {[null, ...KINDS].map((k) => {
            const on = k ? selected.kind.length === 1 && selected.kind[0] === k : selected.kind.length === 0;
            const n = k ? tabCounts?.[k] : undefined;
            return (
              <button key={k ?? "all"} role="tab" aria-selected={on} onClick={() => pickKind(k)} data-kind-tab={k ?? "all"}
                className={cn("flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent",
                  on ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface text-muted hover:text-ink")}>
                {k && <span aria-hidden className={cn("size-2 rounded-full", KIND_META[k].dot)} />}
                {k ? KIND_META[k].plural : "All"}
                {n !== undefined ? <span className="text-xs tabular-nums text-faint">{nf(n)}</span> : k && countsComing && <span aria-hidden data-count-pending className="skeleton h-2 w-6 rounded-full" />}
              </button>
            );
          })}
        </div>
        {sort !== "relevance" && <p className="mt-1 text-xs text-faint">Sorted by date — only dated talks and letters are listed.</p>}
        {nSelected > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {FACETS.flatMap((f) => selected[f].map((v) => (
              <button key={f + v} onClick={() => toggle(f, v)} className="flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 text-xs text-accent hover:border-accent">
                {facetLabel(f, v, bookTitles)}<X className="size-3" aria-hidden /><span className="sr-only">remove filter</span>
              </button>
            )))}
            <button onClick={clearFilters} className="px-1 text-xs text-muted underline-offset-2 hover:text-ink hover:underline">Clear all</button>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className={cn("lg:block", showFilters ? "block" : "hidden")} aria-label="Filters">
          <div className="scrollbar-thin lg:sticky lg:top-56 lg:max-h-[calc(100dvh-15rem)] lg:overflow-y-auto lg:pr-2">{facetsPanel}</div>
        </aside>

        <section aria-label="Results" className="min-w-0">
          {target && <GoTo target={target} />}

          {s.status === "missing" && <MissingIndex />}
          {s.status === "error" && <div className="card p-6 text-sm text-muted">The search could not run. <span className="text-faint">{String((s.error as Error)?.message ?? s.error)}</span></div>}

          {s.status !== "missing" && !s.active && <Welcome onPick={(q) => setText(q)} counts={s.filters} />}

          {s.active && s.status === "ready" && s.total === 0 && (
            <div className="card p-8 text-center">
              <p className="font-display text-xl text-ink">Nothing found for “{urlQ}”</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">Try fewer words, another spelling (diacritics are optional), or {nSelected ? <button className="text-accent underline" onClick={clearFilters}>remove the filters</button> : "a single distinctive word"}.</p>
            </div>
          )}

          {/* also before the first search has started (idle), so the page has its height from the first frame */}
          {s.active && (s.status === "loading" || s.status === "idle") && s.docs.length === 0 && <SkeletonList />}

          {s.docs.length > 0 && s.active && (
            <ol ref={listRef} onKeyDown={onListKey} className={cn("space-y-3 transition-opacity", s.status === "loading" && "opacity-60")}>
              {s.docs.map((d, i) => (
                <motion.li key={d.url + i} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: Math.min(i % PAGE_SIZE, 8) * 0.025 }}>
                  <ResultCard doc={d} />
                </motion.li>
              ))}
            </ol>
          )}

          {s.active && !s.partial && s.docs.length < s.total && s.docs.length > 0 && (
            <div ref={sentinel} className="flex justify-center py-8">
              <button onClick={() => void s.loadMore()} disabled={s.loadingMore} className="flex items-center gap-2 rounded-full border border-line bg-surface px-5 py-2 text-sm text-muted hover:border-accent hover:text-ink disabled:opacity-60">
                {s.loadingMore && <Loader2 className="size-4 animate-spin" />}
                {s.loadingMore ? "Loading…" : `Load more · ${nf(s.total - s.docs.length)} left`}
              </button>
            </div>
          )}
          {s.active && !s.partial && s.total > 0 && s.docs.length >= s.total && <p className="py-8 text-center text-xs text-faint">End of results</p>}
        </section>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ pieces */

function KindBadge({ kind, className }: { kind: Kind; className?: string }) {
  return <span className={cn("inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider", KIND_META[kind].badge, className)}>{KIND_META[kind].label}</span>;
}

function ResultCard({ doc }: { doc: PagefindDoc }) {
  const kind = kindOf(doc);
  const m = doc.meta;
  const bits: React.ReactNode[] = [];
  if (kind === "Verse" && m.sub) bits.push(m.sub);
  if (kind === "Book" && m.sub) bits.push(m.sub);
  if (kind === "Song") { if (m.author) bits.push(m.author); if (m.sub) bits.push(m.sub); }
  if (kind === "Talk") {
    if (m.category) bits.push(catLabel(m.category));
    if (m.seg && m.segs && m.segs !== "1") bits.push(`Part ${m.seg} of ${m.segs}`);
  }
  return (
    <Link to={hitHref(doc)} data-hit className="card group block p-4 outline-none transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-e2 focus-visible:ring-2 focus-visible:ring-accent sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <KindBadge kind={kind} />
        <h2 className="min-w-0 flex-1 basis-40 font-display text-lg font-semibold leading-snug text-ink group-hover:text-accent">{m.title || hitHref(doc)}</h2>
        <ArrowRight className="size-4 shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
      </div>
      {(m.date || m.place || bits.length > 0) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
          {m.date && <span className="flex items-center gap-1 tabular-nums"><CalendarDays className="size-3 text-faint" aria-hidden />{fmtDate(m.date, { year: "numeric", month: "short", day: "numeric" })}</span>}
          {m.place && <span className="flex items-center gap-1"><MapPin className="size-3 text-faint" aria-hidden />{m.place}</span>}
          {bits.map((b, i) => <span key={i} className="text-faint">{b}</span>)}
          {kind === "Talk" && m.collection && <span className="text-faint">{COLLECTION_LABEL[m.collection] ?? m.collection}</span>}
        </div>
      )}
      <p className="measure mt-2.5 font-serif text-[1.02rem] leading-relaxed text-muted [&_mark]:rounded [&_mark]:bg-accent-soft [&_mark]:px-0.5 [&_mark]:font-medium [&_mark]:text-ink"
        dangerouslySetInnerHTML={{ __html: `…${doc.excerpt}…` }} />
    </Link>
  );
}

/** "Go to Bg. 2.13" — shown when the box holds a direct reference or a date. */
export function GoTo({ target }: { target: RefTarget }) {
  const verse = useVerse(target.type === "verse" ? target.verseId : undefined);
  return (
    <Link to={target.href} data-hit className="card group mb-4 block border-accent/50 bg-accent-soft/40 p-4 outline-none transition-shadow hover:shadow-e2 focus-visible:ring-2 focus-visible:ring-accent sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink"><CornerDownLeft className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <div className="eyebrow">Go to</div>
          <div className="font-display text-xl font-semibold text-ink">{target.label}</div>
          <div className="truncate text-sm text-muted">{target.sub}</div>
        </div>
        <kbd className="kbd hidden sm:inline-flex">Enter ↵</kbd>
      </div>
      {verse.data?.translation && <p className="measure mt-3 line-clamp-3 font-serif text-[1.02rem] leading-relaxed text-ink/90">{plainText(verse.data.translation).replace(/\*+/g, "")}</p>}
    </Link>
  );
}

function MissingIndex() {
  return (
    <div className="card p-6 sm:p-8">
      <p className="font-display text-xl text-ink">The search index is not built here</p>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Full-text search reads a static index from <code className="rounded bg-raised px-1">{PAGEFIND_BASE}</code>, which was not found in this environment.
        Generate it with <code className="rounded bg-raised px-1">npm run search-index</code> (about two minutes) and reload. Direct references such as <em>bg 2.13</em> and the ⌘K palette keep working without it.
      </p>
    </div>
  );
}

const EXAMPLES = ["bg 2.13", "sb 1.2.6", "cc madhya 20.108", "chant Hare Kṛṣṇa and be happy", "“back to Godhead”", "dehino 'smin yatha dehe", "jaya radha madhava", "धर्मक्षेत्रे कुरुक्षेत्रे", "varnasrama", "spiritual master"];
function Welcome({ onPick, counts }: { onPick: (q: string) => void; counts: FilterCounts }) {
  const kinds = counts.kind ?? {};
  return (
    <div className="card p-6 sm:p-8">
      <p className="font-display text-2xl text-ink">What are you looking for?</p>
      <p className="mt-2 max-w-2xl text-muted">Type a few words, a Sanskrit line (Roman or Devanagari), a line of a song, an exact phrase in quotes, or a reference. Results update as you type; use ↓ ↑ to walk through them and Enter to open.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {EXAMPLES.map((e) => <button key={e} onClick={() => onPick(e.replace(/[“”]/g, '"'))} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent hover:text-accent">{e}</button>)}
      </div>
      {Object.keys(kinds).length > 0 && (
        <dl className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {KINDS.filter((k) => kinds[k]).map((k) => (
            <div key={k} className="rounded-xl border border-line bg-bg/50 p-3">
              <dt className="label flex items-center gap-1.5"><span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", KIND_META[k].dot)} />{k === "Talk" ? "Talk segments" : k === "Book" ? "Book chapters" : KIND_META[k].plural}</dt>
              <dd className="mt-1 font-display text-2xl font-semibold tabular-nums text-ink">{nf(kinds[k])}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** As tall as the window: the footer stays out of sight until the results are in, instead of jumping down. */
function SkeletonList() {
  return (
    <div className="min-h-dvh space-y-3" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="card animate-pulse p-5">
          <div className="h-4 w-1/3 rounded bg-raised" /><div className="mt-3 h-3 w-full rounded bg-raised" /><div className="mt-2 h-3 w-4/5 rounded bg-raised" />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ facets */

/** `pending`: the counts are another search's (the one before), kept only so the filters stay in place: no number of
 *  theirs is shown until this search's arrive. */
function Facets({ counts, selected, toggle, proseBooks, browsing, counting, pending }: { counts: FilterCounts; selected: Selected; toggle: (f: Facet, v: string) => void; proseBooks?: Record<string, string>; browsing: boolean; counting: boolean; pending: boolean }) {
  const busy = counting || pending;
  const groups = FACETS.map((f) => {
    const c = counts[f] ?? {};
    const values = new Set([...Object.keys(c).filter((v) => c[v] > 0), ...selected[f]]);
    return { facet: f, counts: c, values: [...values] };
  }).filter((g) => g.values.length > 0);
  if (!groups.length) return busy ? <p className="flex items-center gap-2 text-xs text-faint"><Loader2 className="size-3.5 animate-spin" />Counting matches per type, book and year…</p> : null;
  return (
    <div className={cn("space-y-6 transition-opacity", busy && "opacity-60")} aria-busy={busy}>
      {/* one line, always there: the groups below do not move when the counts are being updated */}
      {browsing
        ? <p className="text-xs text-faint">Pick a filter to browse, or type to search.</p>
        : <p className="flex h-4 items-center gap-2 text-xs text-faint">{busy && <><Loader2 className="size-3.5 animate-spin" />Updating counts…</>}</p>}
      {groups.map(({ facet, counts: c, values }) => facet === "year"
        ? <YearFacet key={facet} counts={c} selected={selected.year} toggle={(v) => toggle("year", v)} pending={pending} />
        : <FacetList key={facet} facet={facet} counts={c} values={values} selected={selected[facet]} toggle={(v) => toggle(facet, v)} proseBooks={proseBooks} pending={pending} />)}
    </div>
  );
}

function FacetList({ facet, counts, values, selected, toggle, proseBooks, pending }: { facet: Facet; counts: Record<string, number>; values: string[]; selected: string[]; toggle: (v: string) => void; proseBooks?: Record<string, string>; pending: boolean }) {
  const [all, setAll] = useState(false);
  const sorted = useMemo(() => {
    const order = facet === "kind" ? (v: string) => KINDS.indexOf(v as Kind) : null;
    return [...values].sort((a, b) => (order ? order(a) - order(b) : (counts[b] ?? 0) - (counts[a] ?? 0) || a.localeCompare(b)));
  }, [values, counts, facet]);
  const max = Math.max(1, ...sorted.map((v) => counts[v] ?? 0));
  const shown = all ? sorted : sorted.slice(0, 8);
  return (
    <fieldset className="min-w-0">
      <legend className="label mb-2">{FACET_TITLE[facet]}</legend>
      <ul className="space-y-0.5">
        {shown.map((v) => {
          const on = selected.includes(v); const n = counts[v] ?? 0;
          const kind = facet === "kind" ? KIND_META[v as Kind] : undefined;
          return (
            <li key={v}>
              <button role="checkbox" aria-checked={on} onClick={() => toggle(v)}
                className={cn("relative flex w-full items-center gap-2 overflow-hidden rounded-lg px-2 py-1.5 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent", on ? "bg-accent-soft text-ink" : "text-muted hover:bg-raised hover:text-ink")}>
                <span aria-hidden className="absolute inset-y-0 left-0 bg-ink/[0.04]" style={{ width: pending ? 0 : `${(n / max) * 100}%` }} />
                <span aria-hidden className={cn("relative grid size-4 shrink-0 place-items-center rounded border text-[10px]", on ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface")}>{on ? "✓" : ""}</span>
                {kind && <span aria-hidden className={cn("relative size-2 shrink-0 rounded-full", kind.dot)} />}
                <span className="relative min-w-0 flex-1 truncate">{facetLabel(facet, v, proseBooks)}</span>
                {pending ? <span aria-hidden data-count-pending className="skeleton relative h-2 w-6 shrink-0 rounded-full" /> : <span className="relative shrink-0 text-xs tabular-nums text-faint">{nf(n)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {sorted.length > 8 && <button onClick={() => setAll(!all)} className="mt-1 px-2 text-xs text-accent hover:underline">{all ? "Show fewer" : `Show all ${sorted.length}`}</button>}
    </fieldset>
  );
}

/** Year facet as a small clickable histogram (1947–1977). */
function YearFacet({ counts, selected, toggle, pending }: { counts: Record<string, number>; selected: string[]; toggle: (v: string) => void; pending: boolean }) {
  const years = useMemo(() => {
    const ys = [...new Set([...Object.keys(counts), ...selected])].filter((y) => /^\d{4}$/.test(y)).map(Number);
    if (!ys.length) return [] as number[];
    const lo = Math.min(...ys), hi = Math.max(...ys);
    return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  }, [counts, selected]);
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...years.map((y) => counts[String(y)] ?? 0));
  const undated = counts.Undated ?? 0;
  const shown = hover ?? (selected.length === 1 ? selected[0] : null);
  if (!years.length && !undated) return null;
  return (
    <fieldset className="min-w-0">
      <legend className="label mb-2 flex w-full items-baseline justify-between">
        <span>{FACET_TITLE.year}</span>
        <span className="font-normal normal-case tracking-normal tabular-nums text-muted">{shown && !pending ? `${shown} · ${nf(counts[shown] ?? 0)}` : "talks & letters per year"}</span>
      </legend>
      {years.length > 0 && (
        <>
          <div className="flex h-20 items-end gap-px" onMouseLeave={() => setHover(null)}>
            {years.map((y) => {
              const k = String(y); const n = counts[k] ?? 0; const on = selected.includes(k);
              return (
                <button key={y} role="checkbox" aria-checked={on} aria-label={pending ? k : `${y}: ${nf(n)} results`} title={pending ? k : `${y} · ${nf(n)}`} disabled={!pending && !n && !on}
                  onClick={() => toggle(k)} onMouseEnter={() => setHover(k)} onFocus={() => setHover(k)} onBlur={() => setHover(null)}
                  className="group flex h-full min-w-0 flex-1 items-end outline-none">
                  <span className={cn("block w-full rounded-t-sm transition-colors group-focus-visible:ring-2 group-focus-visible:ring-accent", on ? "bg-accent" : n && !pending ? "bg-muted/40 group-hover:bg-accent/70" : "bg-line")}
                    style={{ height: n && !pending ? `${Math.max(6, (n / max) * 100)}%` : "2px" }} />
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[10px] tabular-nums text-faint"><span>{years[0]}</span>{years.length > 12 && <span>{years[Math.floor(years.length / 2)]}</span>}<span>{years[years.length - 1]}</span></div>
        </>
      )}
      {(undated > 0 || selected.includes("Undated")) && (
        <button role="checkbox" aria-checked={selected.includes("Undated")} onClick={() => toggle("Undated")} className={cn("mt-2 rounded-full border px-2.5 py-0.5 text-xs", selected.includes("Undated") ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink")}>
          Undated · {pending ? <span aria-hidden data-count-pending className="skeleton inline-block h-2 w-5 rounded-full align-middle" /> : <span className="tabular-nums">{nf(undated)}</span>}
        </button>
      )}
    </fieldset>
  );
}
