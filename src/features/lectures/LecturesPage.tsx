import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { motion } from "framer-motion";
import { ArrowDownWideNarrow, ArrowRight, BookOpenText, ChevronRight, Clock, Copy, MapPin, MessageCircleQuestion, Search, Users, X } from "lucide-react";
import { useLectures } from "@/lib/data";
import { catLabel, fmtDate, fold, to, verseLabel } from "@/lib/refs";
import { useTimeLens } from "@/lib/store";
import { s4To, useIdle, useStage4Summary } from "@/lib/stage4";
import { LensNotice } from "@/features/explore/LensNotice";
import type { LectureStub } from "@/lib/types";
import { Empty, ErrorState, Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { CHIP_ON, FacetRow, Holding, Tally } from "@/features/letters/parts";
import { OCCASIONS, PART_CAP } from "@/features/journeys/definitions";
import { VerseRef } from "@/components/RichText";
import { cn } from "@/lib/cn";
import { YearCategoryChart } from "./YearCategoryChart";
import { PILL_FOCUS, roveKeys } from "./controls";
import {
  COLS, COL_SHORT, VERSE_CHIP, byDate, talkKindColor, matchesCat, matchesTopic, partialNote, readMins, readTime, refKey, stemRef,
  talkDate, talkDateLabel, talkInLens, talkYear, topicDepth, topicKey, topicLabel, topicParent, topicSortKey, topicStep,
} from "./lib";

const EYEBROW = "Lectures, walks and conversations · 1966–1977";
interface Prep { l: LectureStub; hay: string; y: string }
/** In verse order the list carries a heading where a new chapter begins: the chapter, and how many classes are on it. */
interface Head { head: string; label: string; n: number }
type Item = LectureStub | Head;
const isHead = (it: Item): it is Head => "head" in it;
const NO_VERSE = "none";
/** The chapter a class stands under in verse order: that of its first topic verse (BG_2, SB_1_2, CC_ADI_7; the book for the short books). */
const chapterOf = (l: LectureStub): string => { if (!l.tv?.length) return NO_VERSE; const k = refKey(l.tv[0]); return topicParent(k) ?? k; };
type Skip = "col" | "cat" | "y" | "place" | "qa" | "tv";
/* Verse order: the classes run through the books in reading order (Bg. 1.1 … SB … Cc. …), a class on several verses under
   its first one; the talks that are on no particular verse come after them all, oldest first. The keys are compared
   character by character — a locale comparison puts punctuation before digits, which once placed the 2,217 talks
   without a verse at the head of the list. */
const topicKeys = new WeakMap<LectureStub, string | null>();
const firstTopic = (l: LectureStub): string | null => {
  let k = topicKeys.get(l);
  if (k === undefined) { k = l.tv?.length ? topicSortKey(refKey(l.tv[0])) : null; topicKeys.set(l, k); }
  return k;
};
const byVerse = (a: LectureStub, b: LectureStub) => {
  const x = firstTopic(a), y = firstTopic(b);
  if (x == null || y == null) return (x == null ? 1 : 0) - (y == null ? 1 : 0) || byDate(a, b);
  return (x < y ? -1 : x > y ? 1 : 0) || byDate(a, b);
};
const SORTS: Record<string, { label: string; cmp: (a: LectureStub, b: LectureStub) => number }> = {
  date: { label: "Oldest first", cmp: byDate },
  "-date": { label: "Newest first", cmp: (a, b) => (talkDate(b) ?? "0000").localeCompare(talkDate(a) ?? "0000") || a.id.localeCompare(b.id) },
  "-len": { label: "Longest first", cmp: (a, b) => b.wc - a.wc || byDate(a, b) },
  len: { label: "Shortest first", cmp: (a, b) => a.wc - b.wc || byDate(a, b) },
  verse: { label: "In verse order", cmp: byVerse },
};

function Facet({ active, onClick, children, count, dot, disabled, title }: { active: boolean; onClick: () => void; children: ReactNode; count?: number; dot?: string; disabled?: boolean; title?: string }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} disabled={disabled && !active} title={title}
      className={cn("chip shrink-0 !py-1 transition-colors max-sm:min-h-11 max-sm:!px-3", active ? CHIP_ON : "hover:border-faint hover:text-ink", disabled && !active && "opacity-40")}>
      {dot && <span className="size-2 rounded-full" style={{ background: dot }} aria-hidden />}
      {children}
      {count != null && <span className={cn("tabular-nums", !active && "text-faint")}>{nf(count)}</span>}
    </button>
  );
}

/** One talk. The title is the link and covers the whole row; verse chips and the duplicate note sit above it. */
function Row({ l, maxWc, canon }: { l: LectureStub; maxWc: number; canon?: LectureStub }) {
  const note = partialNote(l);
  const tv = l.tv ?? [];
  return (
    <div className="group relative flex items-stretch gap-3 rounded-2xl border border-transparent px-2 py-3 transition-colors focus-within:border-accent/60 hover:border-line hover:bg-surface sm:gap-5 sm:px-4">
      <div className="w-[4.25rem] shrink-0 pt-0.5 text-right font-sans sm:w-24" title={note ?? undefined}>
        {l.d ? (
          <>
            <div className="text-sm font-semibold tabular-nums text-ink">{fmtDate(l.d, { day: "numeric", month: "short" })}</div>
            <div className="text-xs tabular-nums text-faint">{l.d.slice(0, 4)}</div>
          </>
        ) : l.dp ? (
          <>
            <div className="text-sm font-semibold tabular-nums text-ink">{talkDateLabel(l, "short")}</div>
            <div className="text-xs leading-tight text-faint sm:text-[11px]">{l.dp.length > 4 ? "day not recorded" : "year only"}</div>
          </>
        ) : <div className="text-xs text-faint">Undated</div>}
      </div>
      <span className="w-1 shrink-0 rounded-full" style={{ background: talkKindColor(l.cat) }} aria-hidden />
      <div className="min-w-0 flex-1">
        <Link to={to.lecture(l.id)} className="line-clamp-2 font-sans text-base font-semibold leading-snug text-ink outline-none after:absolute after:inset-0 after:rounded-2xl after:content-[''] group-hover:text-accent sm:line-clamp-1">{l.t}</Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {tv.length > 0 && (
            <span className="inline-flex flex-wrap items-center gap-1">
              <span className="sr-only">On </span>
              {tv.slice(0, 3).map((v) => <VerseRef key={v} id={v} className={cn(VERSE_CHIP, "relative z-10 !px-2 !py-0 !text-xs")}>{verseLabel(v)}</VerseRef>)}
              {tv.length > 3 && <span className="text-faint">+{tv.length - 3}</span>}
            </span>
          )}
          {l.loc && <span className="inline-flex items-center gap-1"><MapPin className="size-3 text-faint" aria-hidden />{l.loc}</span>}
          <span className="chip !px-2 !py-0"><span className="size-1.5 rounded-full" style={{ background: talkKindColor(l.cat) }} aria-hidden />{catLabel(l.cat)}</span>
          {l.qa && <span className="inline-flex items-center gap-1"><MessageCircleQuestion className="size-3 text-faint" aria-hidden />Q&amp;A</span>}
          {l.sp.length > 0 && <span className="inline-flex items-center gap-1"><Users className="size-3 text-faint" aria-hidden />{l.sp.length} other {l.sp.length === 1 ? "voice" : "voices"}</span>}
          <span className="inline-flex items-center gap-1 sm:hidden"><Clock className="size-3 text-faint" aria-hidden />{readTime(l.wc)}</span>
          {l.refs.length > 0 && <span className="inline-flex items-center gap-1 sm:hidden"><BookOpenText className="size-3 text-faint" aria-hidden />{l.refs.length}<span className="sr-only"> verses cited</span></span>}
          {l.dupOf && (
            <Link to={to.lecture(l.dupOf)} className="relative z-10 inline-flex min-w-0 items-center gap-1 rounded-full border border-dashed border-line px-2 text-xs text-muted hover:border-accent hover:text-accent">
              <Copy className="size-3 shrink-0" aria-hidden /><span className="truncate">Second file of the same recording{canon ? ` · first: ${canon.t}` : ""}</span>
            </Link>
          )}
        </div>
      </div>
      <div className="hidden w-40 shrink-0 flex-col items-end justify-center gap-1 font-sans text-xs sm:flex">
        <div className="tabular-nums text-ink"><span className="font-semibold">{readTime(l.wc)}</span> <span className="text-faint">· {nf(l.wc)} words</span></div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-line" aria-hidden><div className="ml-auto h-full rounded-full bg-lectures/70" style={{ width: `${Math.max(2, (l.wc / maxWc) * 100)}%` }} /></div>
        <div className="tabular-nums text-muted">{l.refs.length ? `${l.refs.length} verse${l.refs.length === 1 ? "" : "s"} cited` : <span className="text-faint">no verses cited</span>}</div>
      </div>
    </div>
  );
}

export default function LecturesPage() {
  const lectures = useLectures();
  const lens = useTimeLens();
  const idle = useIdle();
  const s4 = useStage4Summary(idle);        // one line under the filters; never delays the list
  const [sp, setSp] = useSearchParams();
  // "year" is accepted as an alias of "y": the Explore charts and the atlas link here with ?year=YYYY
  const col = sp.get("col"), cat = sp.get("cat"), year = sp.get("y") ?? sp.get("year"), place = sp.get("place"), qa = sp.get("qa") === "1";
  const tvRaw = sp.get("tv");
  const tv = tvRaw ? topicKey(tvRaw) || null : null;      // a verse (BG_2_13), a chapter (BG_2), a canto or a book
  const dups = sp.get("dups") === "1";                     // also list the second file of recordings that are filed twice
  const sort = SORTS[sp.get("sort") ?? ""] ? sp.get("sort")! : "date";
  const urlQ = sp.get("q") ?? "";
  const [text, setText] = useState(urlQ);
  useEffect(() => { setText(urlQ); }, [urlQ]);
  /** A choice (a chip, a menu, a bar of the chart) is one step of Back; typing replaces the entry it started from. */
  const set = (patch: Record<string, string | null>, replace = false) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
      if ("y" in patch) n.delete("year");      // the alias never outlives a change of year
      return n;
    }, { replace, preventScrollReset: true });
  const q = useDeferredValue(text);

  const prepared = useMemo<Prep[]>(() => (lectures.data ?? []).map((l) => ({
    l, y: talkYear(l),
    hay: fold(`${l.t} ${l.loc ?? ""} ${catLabel(l.cat)} ${l.id.replace(/_/g, " ")} ${(l.tv ?? []).map(verseLabel).join(" ")}`),
  })), [lectures.data]);
  const byId = useMemo(() => new Map((lectures.data ?? []).map((l) => [l.id, l])), [lectures.data]);
  /** The kind chosen has a guided journey "By occasion" (its talks in date order; the journeys module says which kinds).
   *  A kind of at most PART_CAP talks has one path under the occasion's own name; a larger one is split there into parts
   *  of whole years, which the gallery lists under "By occasion" (timeplace-places' request, A3b-17). */
  const occasion = useMemo(() => {
    const o = cat ? OCCASIONS.find((x) => x.cats.includes(cat)) : undefined;
    const n = o ? (lectures.data ?? []).filter((l) => o.cats.includes(l.cat)).length : 0;
    return o && n > 0 ? { title: o.title, parts: n > PART_CAP, href: n > PART_CAP ? `${to.journeys()}#occasion` : to.journey(o.slug) } : null;
  }, [cat, lectures.data]);
  const lensFrom = lens.from, lensTo = lens.to;

  const view = useMemo(() => {
    const terms = fold(q).split(/\s+/).filter(Boolean);
    const lensed = { from: lensFrom, to: lensTo };
    // every file inside the lens and the text filter; `uniq` = the same without the second file of a recording
    const base = prepared.filter((r) => talkInLens(r.l, lensed) && terms.every((t) => r.hay.includes(t)));
    const uniq = base.filter((r) => !r.l.dupOf);
    const pass = (r: Prep, skip: Skip[] = []) =>
      (skip.includes("col") || !col || r.l.col === col) &&
      (skip.includes("cat") || !cat || matchesCat(r.l.cat, cat)) &&
      (skip.includes("y") || !year || r.y === year) &&
      (skip.includes("place") || !place || r.l.place === place) &&
      (skip.includes("qa") || !qa || r.l.qa) &&
      (skip.includes("tv") || !tv || matchesTopic(r.l.tv, tv));
    const tally = (skip: Skip, key: (r: Prep) => string | null) => {
      const m = new Map<string, number>();
      for (const r of uniq) { if (!pass(r, [skip])) continue; const k = key(r); if (k != null) m.set(k, (m.get(k) ?? 0) + 1); }
      return m;
    };
    const matched = base.filter((r) => pass(r)).map((r) => r.l).sort(SORTS[sort].cmp);
    const counted = matched.filter((l) => !l.dupOf);                 // what the totals count
    // topic drill-down: the next level below the chosen topic (books when none is chosen), each with its number of talks
    const depth = tv ? tv.split("_").length : 0;
    const topics = new Map<string, number>();
    for (const r of uniq) {
      if (!r.l.tv || !pass(r, ["tv"])) continue;
      const seen = new Set<string>();
      for (const v of r.l.tv) {
        const k = refKey(v);
        if (tv && !(k === tv || k.startsWith(`${tv}_`))) continue;
        const parts = k.split("_");
        if (parts.length > depth) seen.add(parts.slice(0, depth + 1).join("_"));
      }
      for (const k of seen) topics.set(k, (topics.get(k) ?? 0) + 1);
    }
    const placeNames = new Map<string, string>();
    for (const r of prepared) if (r.l.place && r.l.loc && !placeNames.has(r.l.place)) placeNames.set(r.l.place, r.l.loc);
    return {
      rows: dups ? matched : counted,
      count: counted.length,
      dupHere: matched.length - counted.length,
      words: counted.reduce((a, l) => a + l.wc, 0),
      chartRows: uniq.filter((r) => pass(r, ["y", "cat"])).map((r) => r.l),
      cols: tally("col", (r) => r.l.col),
      cats: [...tally("cat", (r) => r.l.cat)].sort((a, b) => b[1] - a[1]),
      years: tally("y", (r) => r.y),
      places: [...tally("place", (r) => r.l.place)].sort((a, b) => b[1] - a[1]),
      qaCount: uniq.filter((r) => pass(r, ["qa"]) && r.l.qa).length,
      topics: [...topics].sort((a, b) => topicSortKey(a[0]).localeCompare(topicSortKey(b[0]))),
      placeNames,
    };
  }, [prepared, q, col, cat, year, place, qa, tv, dups, sort, lensFrom, lensTo]);
  const rows = view.rows;
  const maxWc = useMemo(() => rows.reduce((a, l) => Math.max(a, l.wc), 1), [rows]);
  const allYears = useMemo(() => [...new Set(prepared.filter((r) => !r.l.dupOf).map((r) => r.y))].sort(), [prepared]);
  const files = lectures.data?.length ?? 0;
  const dupTotal = useMemo(() => (lectures.data ?? []).filter((l) => l.dupOf).length, [lectures.data]);
  const topPlaces = view.places.slice(0, 8);
  const placeMax = topPlaces[0]?.[1] ?? 1;
  const activeCount = [col, cat, year, place, qa ? "1" : null, tv, urlQ || null].filter(Boolean).length;
  /** /search narrowed to the talks of this collection, occasion and place — the filters the search page also has. */
  const searchHref = useMemo(() => {
    const p = new URLSearchParams({ kind: "Talk" });
    if (col) p.set("collection", col);
    if (cat && cat !== "other") p.set("category", cat);
    if (place) p.set("place", place);
    return col || (cat && cat !== "other") || place ? `/search?${p.toString()}` : null;
  }, [col, cat, place]);
  const clear = () => { setText(""); set({ q: null, col: null, cat: null, y: null, place: null, qa: null, tv: null }); };
  // the chosen topic and the levels above it, outermost first: SB › Canto 1 › Ch. 2 › SB 1.2.6
  const trail = useMemo(() => { const out: string[] = []; for (let k: string | null = tv; k; k = topicParent(k)) out.unshift(k); return out; }, [tv]);

  /* ----- in verse order: a heading where each chapter begins, so that the list reads as an index of the classes ----- */
  const items = useMemo<Item[]>(() => {
    if (sort !== "verse") return rows;
    const out: Item[] = [];
    let head: Head | null = null;
    for (const l of rows) {
      const k = chapterOf(l);
      if (!head || head.head !== k) { head = { head: k, label: k === NO_VERSE ? "On no particular verse" : topicLabel(k), n: 0 }; out.push(head); }
      if (!l.dupOf) head.n++;
      out.push(l);
    }
    return out;
  }, [rows, sort]);

  /* ----- virtualised list, scrolling with the window ----- */
  const listRef = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const m = Math.round(el.getBoundingClientRect().top + window.scrollY);
    if (Math.abs(m - margin) > 1) setMargin(m);
  });
  const itemKey = useCallback((i: number) => { const it = items[i]; return !it ? i : isHead(it) ? `head:${it.head}` : it.id; }, [items]);
  const virt = useWindowVirtualizer({ count: items.length, estimateSize: (i) => (items[i] && isHead(items[i]) ? 57 : 78), getItemKey: itemKey, overscan: 10, scrollMargin: margin });
  /** "Skip to the list of talks": the list comes to the top of the screen and its first talk takes the focus. */
  const skipToList = (e: MouseEvent) => {
    e.preventDefault();
    const el = listRef.current;
    if (!el) return;
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - 150), behavior: "instant" });
    requestAnimationFrame(() => requestAnimationFrame(() => (el.querySelector<HTMLElement>('a[href^="/lectures/"]') ?? el).focus({ preventScroll: true })));
  };
  const [atPlace, setAtPlace] = useState<string | null>(null);      // the place the keyboard was on last (the list is one Tab stop)

  if (lectures.isLoading) return <Holding label="Loading the talks…" />;
  if (lectures.isError || !lectures.data) {
    return <Page wide><PageHeader eyebrow={EYEBROW} title="Talks" /><ErrorState error={lectures.error ?? "The talk index is not available yet."} /></Page>;
  }
  const s4c = s4.data?.collections.lectures;
  const inTop = (slug: string | null) => !!slug && topPlaces.some(([p]) => p === slug);
  const tabPlace = inTop(atPlace) ? atPlace : inTop(place) ? place : topPlaces[0]?.[0];

  return (
    <Page wide>
      {/* the charts and filters above the list are some forty Tab stops: this is the short way past them, the first stop of the page */}
      <a href="#talk-list" onClick={skipToList}
        className="btn no-print sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-3 focus-visible:top-[4.25rem] focus-visible:z-[45] focus-visible:inline-flex focus-visible:h-10 focus-visible:bg-surface focus-visible:px-4 focus-visible:shadow-e2">
        Skip to the list of talks
      </a>
      <PageHeader
        eyebrow={EYEBROW}
        title="Talks"
        lede={<>Every recorded class, morning walk, room conversation, interview and address: {nf(files - dupTotal)} talks you can filter by year, occasion, place and verse, then read as dialogue.</>}
        actions={<Link to={to.qa()} className="btn max-sm:h-11"><MessageCircleQuestion className="size-4" aria-hidden />Questions people asked</Link>}
      />

      {/* the site-wide time lens (already applied in `view`: charts, facets and list) is announced once, above them all;
          when the address names a year outside it, the same notice says so and offers to move or clear the lens */}
      <LensNotice className="mb-4" year={year} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="card min-w-0 p-4 sm:p-5 lg:col-span-2" aria-label="Talks per year">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="h-card">When he spoke</h2>
            <p className="text-xs text-muted">Talks per year by occasion{col || place || qa || tv || q ? " · within your other filters" : ""}</p>
          </div>
          <YearCategoryChart rows={view.chartRows} year={year} cat={cat} onPick={(y, c) => set({ y, cat: c })} />
        </motion.section>

        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.06 }} className="card flex min-w-0 flex-col p-4 sm:p-5" aria-label="Places with the most talks">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="h-card">Where he spoke</h2>
            <Link to={to.globe()} className="text-xs text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Globe →</Link>
          </div>
          {topPlaces.length === 0 && <p className="text-sm text-muted">No located talks match these filters.</p>}
          {/* one Tab stop: the arrow keys move from place to place */}
          <ol className="space-y-1" onKeyDown={(e) => roveKeys(e, "y")}>
            {topPlaces.map(([slug, n], i) => (
              <li key={slug}>
                <button type="button" data-rove tabIndex={slug === tabPlace ? 0 : -1} onFocus={() => setAtPlace(slug)} aria-pressed={place === slug} onClick={() => set({ place: place === slug ? null : slug })}
                  title={`Show talks given in ${view.placeNames.get(slug) ?? slug}`}
                  className={cn("group grid w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg px-1.5 py-1 text-left max-sm:min-h-11 transition-colors hover:bg-raised", place === slug && "bg-accent-soft")}>
                  <span className="text-xs tabular-nums text-faint">{i + 1}</span>
                  <span className="truncate text-sm text-ink group-hover:text-accent">{view.placeNames.get(slug) ?? slug}</span>
                  <span className="text-xs tabular-nums text-muted">{nf(n)}</span>
                  <span className="col-start-2 col-end-4 h-1 overflow-hidden rounded-full bg-line" aria-hidden><span className="block h-full rounded-full bg-lectures" style={{ width: `${(n / placeMax) * 100}%` }} /></span>
                </button>
              </li>
            ))}
          </ol>
          {view.places.length > 8 && <p className="mt-auto pt-3 text-xs text-faint">and {nf(view.places.length - 8)} more places — use the place filter below.</p>}
        </motion.section>
      </div>

      {/* search + sort stay within reach while scrolling */}
      <div className="sticky top-14 z-20 -mx-4 mt-6 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-44">
            <span className="sr-only">Filter talks by title, place or verse</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
            <input type="search" value={text} onChange={(e) => { setText(e.target.value); set({ q: e.target.value }, true); }} placeholder="Filter by title, place or verse: try “vrndavana” or “bg 2.13”"
              className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-9 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none max-sm:h-11 [&::-webkit-search-cancel-button]:hidden" />
            {text && <button type="button" aria-label="Clear text filter" onClick={() => { setText(""); set({ q: null }); }} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink"><X className="size-3.5" /></button>}
          </label>
          <label className={cn("flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface pl-3 pr-1 text-sm text-muted max-sm:h-11", PILL_FOCUS)}>
            <ArrowDownWideNarrow className="size-4" aria-hidden /><span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => set({ sort: e.target.value === "date" ? null : e.target.value })} className="h-full rounded-full bg-transparent pr-1 text-sm text-ink focus:outline-none">
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k} className="bg-surface text-ink">{s.label}</option>)}
            </select>
          </label>
          <Tally n={view.count} noun="talk" className="max-sm:basis-full sm:ml-auto">
            {dups && view.dupHere > 0 && <> + {nf(view.dupHere)} duplicate {view.dupHere === 1 ? "file" : "files"}</>}
            <span className="tabular-nums"> · {nf(view.words)} words</span><span className="hidden tabular-nums md:inline"> · about {nf(Math.round(readMins(view.words) / 60))} hours of reading</span>
          </Tally>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <FacetRow label="Collection">
          {COLS.map((c) => <Facet key={c} active={col === c} onClick={() => set({ col: col === c ? null : c })} count={view.cols.get(c) ?? 0} disabled={!view.cols.get(c)}>{COL_SHORT[c]}</Facet>)}
          <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden />
          <Facet active={qa} onClick={() => set({ qa: qa ? null : "1" })} count={view.qaCount} disabled={!view.qaCount} title="Talks in which questions were asked"><MessageCircleQuestion className="size-3.5" aria-hidden />With questions</Facet>
        </FacetRow>
        <FacetRow label="Year">
          {allYears.map((y) => <Facet key={y} active={year === y} onClick={() => set({ y: year === y ? null : y })} count={view.years.get(y) ?? 0} disabled={!view.years.get(y)}>{y === "undated" ? "Undated" : y}</Facet>)}
        </FacetRow>
        <FacetRow label="Occasion">
          {cat === "other" && <Facet active onClick={() => set({ cat: null })} dot={talkKindColor("other")}>Other occasions</Facet>}
          {view.cats.map(([c, n]) => <Facet key={c} active={cat === c} onClick={() => set({ cat: cat === c ? null : c })} count={n} dot={talkKindColor(c)}>{catLabel(c)}</Facet>)}
        </FacetRow>
        {occasion && (
          <p className="text-xs text-muted sm:pl-[6.75rem]">
            To read them in date order, with your place kept:{" "}
            <Link to={occasion.href} className="font-medium text-accent underline-offset-4 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">
              {occasion.title}, {occasion.parts ? "guided journeys in parts of whole years" : "a guided journey"} <ArrowRight className="inline size-3.5" aria-hidden />
            </Link>
          </p>
        )}
        <FacetRow label="Place">
          <label className={cn("chip shrink-0 !py-0 !pr-1 max-sm:min-h-11", place && CHIP_ON, PILL_FOCUS)}>
            <MapPin className="size-3.5" aria-hidden /><span className="sr-only">Place</span>
            <select value={place ?? ""} onChange={(e) => set({ place: e.target.value || null })} className={cn("max-w-56 bg-transparent py-1 text-xs focus:outline-none max-sm:h-11", place ? "text-accent" : "text-ink")}>
              <option value="" className="bg-surface text-ink">Any of {nf(view.places.length)} places</option>
              {place && !view.places.some(([slug]) => slug === place) && <option value={place} className="bg-surface text-ink">{view.placeNames.get(place) ?? place} (0)</option>}
              {view.places.map(([slug, n]) => <option key={slug} value={slug} className="bg-surface text-ink">{view.placeNames.get(slug) ?? slug} ({n})</option>)}
            </select>
          </label>
          {place && <button type="button" onClick={() => set({ place: null })} className="chip shrink-0 !py-1 hover:border-faint hover:text-ink max-sm:min-h-11"><X className="size-3" aria-hidden />Any place</button>}
        </FacetRow>
        {/* the verse a class is about: book › canto or līlā › chapter › verse */}
        {(tv || view.topics.length > 0) && (
          <FacetRow label="Class on">
            {trail.map((k, i) => (
              <span key={k} className="inline-flex shrink-0 items-center gap-1">
                {i > 0 && <ChevronRight className="size-3 text-faint" aria-hidden />}
                {i < trail.length - 1
                  ? <button type="button" onClick={() => set({ tv: k })} title={`Widen to ${topicLabel(k)}`} className="chip !py-1 hover:border-faint hover:text-ink max-sm:min-h-11 max-sm:!px-3">{topicStep(k)}</button>
                  : (
                    <button type="button" aria-pressed onClick={() => set({ tv: topicParent(k) })} title={`Remove the filter “${topicLabel(k)}”`} className={cn("chip !py-1 max-sm:min-h-11 max-sm:!px-3", CHIP_ON)}>
                      {topicStep(k)}<X className="size-3" aria-hidden /><span className="sr-only">(remove)</span>
                    </button>
                  )}
              </span>
            ))}
            {tv && view.topics.length > 0 && <ChevronRight className="size-3 shrink-0 text-faint" aria-hidden />}
            {view.topics.map(([k, n]) => <Facet key={k} active={false} onClick={() => set({ tv: k })} count={n} title={`Talks on ${topicLabel(k)}`}>{topicStep(k)}</Facet>)}
            {tv && topicDepth(tv) === "verse" && <VerseRef id={stemRef(tv)} className={cn(VERSE_CHIP, "shrink-0 !py-1")}>Read {verseLabel(stemRef(tv))}</VerseRef>}
          </FacetRow>
        )}
        {activeCount > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted">
            <button type="button" onClick={clear} className="inline-flex items-center gap-1 text-accent hover:underline max-sm:min-h-11"><X className="size-3" />Clear {activeCount} filter{activeCount === 1 ? "" : "s"}</button>
            {/* the full-text search, narrowed the same way (search's request, A4a-36): the reader types words there */}
            {searchHref && <Link to={searchHref} className="inline-flex items-center gap-1 text-accent hover:underline max-sm:min-h-11"><Search className="size-3" aria-hidden />Search the words of these talks</Link>}
          </div>
        )}
        {/* how the total is counted, and the one switch that changes it */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line/60 pt-2.5 text-xs text-muted">
          {dupTotal > 0 && (
            <>
              <p className="min-w-0">Each talk is counted once: {nf(dupTotal)} recordings are filed twice in the archive ({nf(files)} transcript files in all), and the second file is left out of the list, the totals and the chart.</p>
              <button type="button" role="switch" aria-checked={dups} onClick={() => set({ dups: dups ? null : "1" })} disabled={!dups && view.dupHere === 0}
                className={cn("inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 transition-colors disabled:opacity-50 max-sm:min-h-11 max-sm:px-3", dups ? "border-accent bg-accent-soft text-ink" : "border-line hover:border-faint hover:text-ink")}>
                <span aria-hidden className={cn("relative h-3.5 w-6 rounded-full transition-colors", dups ? "bg-accent" : "bg-line")}><span className={cn("absolute top-0.5 size-2.5 rounded-full bg-surface transition-[left]", dups ? "left-3" : "left-0.5")} /></span>
                Show duplicate recordings ({nf(view.dupHere)})
              </button>
            </>
          )}
        </div>
        {/* the knowledge layer of the whole collection in one line; its place is kept, so the list does not move when the numbers arrive */}
        <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
          {s4c && s4c.stage3Files > 0 && (
            <>
              <Link to={s4To.collection("lectures")} className="inline-flex items-center gap-1 underline-offset-4 hover:text-accent hover:underline max-sm:min-h-11">
                {s4c.complete === s4c.stage3Files
                  ? <>All {nf(s4c.stage3Files)} transcript files have a knowledge layer</>
                  : <>{nf(s4c.complete)} of {nf(s4c.stage3Files)} transcript files have a knowledge layer{s4c.partial > 0 ? `, ${nf(s4c.partial)} in part` : ""}{s4c.none > 0 ? `, ${nf(s4c.none)} not yet` : ""}</>}
                <ArrowRight className="size-3" aria-hidden />
              </Link>
              <KgNotice compact className="!px-2.5 !py-1" />
            </>
          )}
        </div>
      </div>

      <div ref={listRef} id="talk-list" tabIndex={-1} className="relative mt-4 outline-none" style={{ height: rows.length ? virt.getTotalSize() : undefined }} role="list" aria-label="Talks">
        {rows.length === 0 && <Empty>No talks match{lens.from || lens.to ? " within the time lens" : ""}. {activeCount > 0 && <button type="button" onClick={clear} className="text-accent underline">Clear filters</button>}</Empty>}
        {virt.getVirtualItems().map((v) => {
          const l = items[v.index];
          if (!l) return null;
          if (isHead(l)) {
            return (
              <div key={`head:${l.head}`} role="listitem" data-index={v.index} ref={virt.measureElement} className="absolute left-0 top-0 w-full" style={{ transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
                <div className="flex items-baseline gap-x-3 border-b border-line px-2 pb-2 pt-7 font-sans sm:px-4">
                  <h2 className="h-card min-w-0">{l.label}</h2>
                  <span className="shrink-0 text-xs tabular-nums text-muted">{nf(l.n)} {l.head === NO_VERSE ? (l.n === 1 ? "talk" : "talks") : l.n === 1 ? "class" : "classes"}</span>
                  {l.head !== NO_VERSE && tv !== l.head && (
                    <button type="button" onClick={() => set({ tv: l.head })} title={`Show only the classes on ${l.label}`} className="touch-target ml-auto shrink-0 text-xs text-accent hover:underline">Only these</button>
                  )}
                </div>
              </div>
            );
          }
          return (
            <div key={l.id} role="listitem" data-index={v.index} ref={virt.measureElement} className="absolute left-0 top-0 w-full border-b border-line/60" style={{ transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
              <Row l={l} maxWc={maxWc} canon={l.dupOf ? byId.get(l.dupOf) : undefined} />
            </div>
          );
        })}
      </div>
    </Page>
  );
}
