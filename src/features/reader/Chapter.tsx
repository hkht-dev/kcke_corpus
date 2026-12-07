/* /read/:book/:divKey — a whole chapter as one scroll, with a scroll-tracking minimap.
   The reader's place is kept as on a prose chapter (./Prose): the address follows the reading (#v-<id> of the text
   being read replaces itself as the texts pass, so the place can be copied, shared, reloaded and returned to with
   Back); an address followed or typed while the chapter is open is gone to; ← → turn to the previous and the next
   chapter. */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useNavigationType, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, ChevronDown, ChevronsDownUp, ChevronsUpDown, Footprints, GalleryVerticalEnd, List, Loader2, RotateCcw, Search } from "lucide-react";
import { useBooks, useVerse, useVerseChapter } from "@/lib/data";
import type { VerseStub } from "@/lib/types";
import { BOOK_TITLES, divisionKey, divisionLabel, fold, to, unwiki, verseBook } from "@/lib/refs";
import { usePrefs, useUi } from "@/lib/store";
import { ErrorState, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { isWidgetTarget } from "@/features/shell/dom";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
import { arrival, markShown } from "@/features/lectures/position";
import { scripturePlanSlug } from "@/features/journeys/definitions";
import { btn, iconBtn, NavArrow, PrevNext } from "./bits";
import { PAGE_FILL, PageSkeleton, scriptOfBook, useReadingFonts, warmReadingFonts } from "./skeleton";
import { canonicalId, clearPosition, heatBg, heatScale, isInvocation, isTyping, lastNum, loadPositions, savePosition, stubEnd, textLabel, useDocTitle, verseQuery, type HeatScale } from "./lib";
import { VerseLayers, type Layers } from "./VerseLayers";
import { bareTitle, FRONT_MATTER, headingOnly } from "./proseText";

const short = (label: string) => label.slice(label.lastIndexOf(".") + 1);
/** The keys the handler in ChapterView adds, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [
  { keys: ["j"], label: "Next verse" }, { keys: ["k"], label: "Previous verse" }, { keys: ["e"], label: "Open or close the current verse" },
  { keys: ["←"], label: "Previous chapter" }, { keys: ["→"], label: "Next chapter" },
];
const scaled =(rem: number) => `calc(${rem}rem * var(--reading-scale, 1))`;

/** A chapter key written in the form of the chapter files: capitals, the chapter of a canto or līlā in two digits
 *  ("sb_1_2" → SB_1_02, "cc_ādi_7" → CC_ADI_07, "bg_02" → BG_2). Anything else is only put in capitals. */
function chapterKey(k: string): string {
  const p = fold(k).toUpperCase().split("_");
  const n = (s: string | undefined) => (s && /^\d{1,3}$/.test(s) ? String(parseInt(s, 10)) : null);
  if (p[0] === "BG" && p.length === 2 && n(p[1])) return `BG_${n(p[1])}`;
  if (p[0] === "SB" && p.length === 3 && n(p[1]) && n(p[2])) return `SB_${n(p[1])}_${n(p[2])!.padStart(2, "0")}`;
  if (p[0] === "CC" && p.length === 3 && /^(ADI|MADHYA|ANTYA)$/.test(p[1]) && n(p[2])) return `CC_${p[1]}_${n(p[2])!.padStart(2, "0")}`;
  return k.toUpperCase();
}

/** The address of a chapter is /read/<its own book>/<its key>, in the form of its file — as a verse's address is put
 *  right (/verse/bg_2_13 → /verse/BG_2_13). Another book's code, another letter case or "SB_1_2" is sent on to it. */
export default function Chapter() {
  const { divKey = "", book: bookParam = "" } = useParams();
  const loc = useLocation();
  const key = chapterKey(divKey);
  const own = verseBook(key);
  if (BOOK_TITLES[own] && (key !== divKey || bookParam !== own)) return <Navigate replace to={to.chapter(key) + loc.search + loc.hash} />;
  return <ChapterView key={divKey} divKey={divKey} book={BOOK_TITLES[own] ? own : bookParam} />;
}

/** The last text that stands before a verse book's first chapter (the Gītā's Introduction), for that chapter's
 *  "Previous". The list of the prose books is asked for on that one chapter only. */
function useTextBefore(chKey: string, book: string): { href: string; label: string; sub: string } | null {
  const fm = FRONT_MATTER[book];
  const on = !!fm && fm.first === chKey;
  const q = useBooks(on);
  if (!on || !q.data) return null;
  const b = q.data.find((x) => x.code === fm.code);
  const last = b ? [...b.chapters].reverse().find((c) => !headingOnly(c.title, c.wc)) : undefined;
  return b && last ? { href: to.proseChapter(b.code, last.id), label: bareTitle(last.title) || "Introduction", sub: "Before the chapters" } : null;
}

function ChapterView({ divKey, book }: { divKey: string; book: string }) {
  const loc = useLocation();
  const navType = useNavigationType();
  const navigate = useNavigate();
  const q = useVerseChapter(divKey);
  const qc = useQueryClient();
  const layers = usePrefs((s) => s.layers);
  const ch = q.data;
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [allOpen, setAllOpen] = useState(false);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState<string | null>(null);
  const [resumed, setResumed] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  /** the reader's place is not followed (address, memory) until the arrival has been handled */
  const ready = useRef(false);
  const title = ch?.title || divisionLabel(divKey);
  useDocTitle(ch ? `${title} · ${ch.label}` : null);

  const verses = useMemo(() => ch?.verses ?? [], [ch]);
  const scale = useMemo(() => heatScale(Math.max(0, ...verses.map((v) => v.cites))), [verses]);
  /* a file ("text") can hold several verses translated together — "Texts 16–18" — so the two counts differ */
  const verseCount = useMemo(() => verses.reduce((n, s) => n + Math.max(1, stubEnd(s) - lastNum(s.id) + 1), 0), [verses]);
  useEffect(() => { void warmReadingFonts(scriptOfBook(book)); }, [book]);   // for the verses opened in full
  const fontsReady = useReadingFonts();      // the rows (transliteration, translation) are drawn once, in their own faces
  const totalCites = useMemo(() => verses.reduce((s, v) => s + v.cites, 0), [verses]);
  const byId = useMemo(() => new Map(verses.map((v) => [v.id, v])), [verses]);
  const before = useTextBefore(ch?.key ?? "", book);
  const prev = ch?.prev ? { href: to.chapter(ch.prev), label: divisionLabel(ch.prev), sub: "Previous chapter" } : before;
  const next = ch?.next ? { href: to.chapter(ch.next), label: divisionLabel(ch.next), sub: "Next chapter" } : null;

  const jump = useCallback((id: string, behavior: ScrollBehavior = "smooth") => {
    const el = document.getElementById(`v-${id}`);
    if (!el) return;
    // glide to nearby verses, but cut straight to far ones — animating across a whole chapter is slow and disorienting
    const far = Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 3;
    el.scrollIntoView({ behavior: far || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : behavior, block: "start" });
  }, []);
  /* The reader's own moves (the verse grid, j / k) and the time the address last changed. A change of address is
     answered a moment later (the router first puts back the place it kept for this page); a move the reader made in
     between is where the page goes, not the place in the address. */
  const moved = useRef<{ id: string; at: number } | null>(null);
  const changedAt = useRef(0);
  useEffect(() => {
    const h = () => { changedAt.current = performance.now(); };
    window.addEventListener("popstate", h);
    return () => window.removeEventListener("popstate", h);
  }, []);
  const go = useCallback((id: string) => { moved.current = { id, at: performance.now() }; jump(id); }, [jump]);
  /** the address as the page last left it (an arrival handled, or its own change): if the window's differs, someone
   *  else changed it — an address typed by hand, Back, a link — and the arrival answers it; the reading must not
   *  write over it */
  const known = useRef<string | null>(null);

  /** The text an address names: "#v-BG_2_20"; in any letter case or padding ("#v-bg_2_5"); a verse inside a text that
   *  holds several ("#v-BG_1_17" → the text 1.16–18). Anything else: null. */
  const resolve = useCallback((hash: string): string | null => {
    if (!ch || !hash.startsWith("#v-")) return null;
    let id: string;
    try { id = canonicalId(decodeURIComponent(hash.slice(3))); } catch { return null; }
    if (byId.has(id)) return id;
    const k = lastNum(id);
    if (divisionKey(id) !== ch.key || !Number.isFinite(k)) return null;
    return verses.find((s) => lastNum(s.id) <= k && k <= stubEnd(s))?.id ?? null;
  }, [ch, byId, verses]);

  /* ---- arriving, and every later change of the address while the chapter stays open ----
       by a link, or an address typed by hand → the text in its #v-<id> is gone to; without one, on the first arrival,
                                               the place remembered for this chapter ("Resumed at … · Start over")
       by reload, Back or Forward             → the router puts the page back itself where the chapter was still in
                                                memory; otherwise the text in the address, else the remembered one */
  const shown = !!ch && fontsReady;
  const arrived = useRef<{ loc: unknown; mode: "fresh" | "return"; hadText: boolean } | null>(null);
  if (arrived.current?.loc !== loc) {
    // a history entry the router did not make (it carries no state) is an address typed by hand
    const typed = navType === "POP" && typeof window !== "undefined" && window.history.state === null;
    arrived.current = { loc, mode: typed ? "fresh" : arrival(navType, loc.key), hadText: shown };
    if (navType !== "POP" && typeof performance !== "undefined") changedAt.current = performance.now();   // a POP is timed by its event
  }
  useEffect(() => { markShown(loc.key); }, [loc.key]);
  const handled = useRef<unknown>(null);
  const firstArrival = useRef(true);
  useEffect(() => {
    if (!shown || !ch || handled.current === loc || !arrived.current) return;
    const { mode, hadText } = arrived.current;
    const fromHash = resolve(window.location.hash);      // the address as it stands (the router's copy may be older)
    const saved = loadPositions()[ch.key]?.id;
    const kept = firstArrival.current && saved && byId.has(saved) ? saved : null;
    const target = mode === "fresh" ? fromHash ?? kept : hadText ? null : fromHash ?? kept;
    ready.current = false;
    const t = window.setTimeout(() => {
      const own = moved.current && moved.current.at > changedAt.current ? moved.current.id : null;
      if (own) jump(own, "instant");
      else if (target === ch.verses[0]?.id) { if (!firstArrival.current) window.scrollTo({ top: 0, behavior: "instant" }); }
      else if (target) { jump(target, "instant"); if (!fromHash) setResumed(target); }
      handled.current = loc; firstArrival.current = false; ready.current = true; known.current = window.location.hash;
    }, 80);
    return () => window.clearTimeout(t);
  }, [shown, ch, loc, resolve, byId, jump]);
  useEffect(() => { if (!resumed) return; const t = window.setTimeout(() => setResumed(null), 9000); return () => window.clearTimeout(t); }, [resumed]);

  /* ---- scroll tracking: the first verse crossing a band below the header is "active"; a wider band marks verses as seen ---- */
  useEffect(() => {
    const root = list.current;
    if (!root || !verses.length) return;
    const order = verses.map((v) => v.id);
    const inBand = new Set<string>();
    const band = new IntersectionObserver((entries) => {
      for (const e of entries) { const id = (e.target as HTMLElement).dataset.vid!; if (e.isIntersecting) inBand.add(id); else inBand.delete(id); }
      const first = order.find((id) => inBand.has(id));
      if (first) setActive(first);
    }, { rootMargin: "-140px 0px -55% 0px" });
    const wide = new IntersectionObserver((entries) => {
      const add = entries.filter((e) => e.isIntersecting).map((e) => (e.target as HTMLElement).dataset.vid!);
      if (add.length) setSeen((s) => (add.every((id) => s.has(id)) ? s : new Set([...s, ...add])));
    }, { rootMargin: "300px 0px 600px 0px" });
    root.querySelectorAll<HTMLElement>("[data-vid]").forEach((el) => { band.observe(el); wide.observe(el); });
    return () => { band.disconnect(); wide.disconnect(); };
  }, [verses]);

  /* ---- the address and the memory follow the reading; the cache is warmed for the verse being read ----
       The router is not told of the new address (it would scroll the page to the text's top at every change): the
       history entry is replaced in place, with the router's own state, so Back and Forward still work as before. */
  const restarted = useRef(0);      // when "Start over" was pressed: a place read before it is not written after it
  useEffect(() => {
    if (!ch || !active) return;
    const s = byId.get(active);
    const path = window.location.pathname;
    const since = performance.now();
    const t = window.setTimeout(() => {
      if (ready.current && s && restarted.current < since && window.location.pathname === path && window.location.hash === known.current) {
        const top = active === ch.verses[0]?.id;      // back at the start: there is no place to remember
        if (top) clearPosition(ch.key);
        else savePosition(ch.key, { id: active, label: s.label, title: ch.title || ch.label, t: Date.now() });
        const hash = top ? "" : `#v-${active}`;
        if (window.location.hash !== hash) {
          try { window.history.replaceState(window.history.state, "", path + window.location.search + hash); } catch { /* too many changes in a short time (Safari): the next one will do */ }
        }
        known.current = window.location.hash;
      }
      void qc.prefetchQuery(verseQuery(active));
    }, 450);
    return () => window.clearTimeout(t);
  }, [active, ch, byId, qc]);

  const toggle = useCallback((id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }), []);

  /* ---- keyboard: j / k step through verses, e expands the current one; ← → turn to the previous and the next chapter,
     as on a verse page and a prose chapter (the neighbours are read from a ref brought up to date before paint) ---- */
  const turn = useRef({ prev: prev?.href, next: next?.href });
  useLayoutEffect(() => { turn.current = { prev: prev?.href, next: next?.href }; });
  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e) || !verses.length) return;
      if (e.defaultPrevented) return;      // already taken (the global dispatcher takes the second key of a "g …" chord before this runs)
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        // with Shift the arrows mark text; tabs, a menu or an open dialog own them; so do the verse drawer and the palette
        if (e.shiftKey || isWidgetTarget(e.target) || useUi.getState().drawerVerse || useUi.getState().paletteOpen) return;
        const href = e.key === "ArrowLeft" ? turn.current.prev : turn.current.next;
        if (!href) return;
        e.preventDefault();
        navigate(href);
        return;
      }
      const i = active ? verses.findIndex((v) => v.id === active) : -1;
      if (e.key === "j" && i < verses.length - 1) go(verses[i + 1].id);
      else if (e.key === "k" && i > 0) go(verses[i - 1].id);
      else if (e.key === "e" && active) toggle(active);
      else return;
      e.preventDefault();      // handled here: tells the global j / k shortcut (features/shell/Shortcuts.tsx) to stand down
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [verses, active, go, toggle, navigate]);

  if (q.isLoading || !fontsReady) return <PageSkeleton label="Opening the chapter…" reading />;
  if (q.error || !ch) {
    /* a key the index has no chapter for is said plainly, with the ways on; any other failure is shown as one */
    const missing = !ch && (!q.error || /^404\b/.test(q.error instanceof Error ? q.error.message : String(q.error)));
    return missing ? <ChapterNotFound divKey={divKey} book={book} /> : <Page className={PAGE_FILL}><PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: BOOK_TITLES[book] ?? book, to: to.book(book) }, { label: divisionLabel(divKey) }]} title={divisionLabel(divKey)} /><ErrorState error={q.error} /></Page>;
  }

  const single = divKey === book;
  const plan = single && (book === "ISO" || book === "NOI") ? scripturePlanSlug(book, verses.length) : null;
  const anyOpen = allOpen || open.size > 0;
  // A guided journey (?journey=…&stop=n, the same test as JourneyBar) pins its bar to the bottom edge: the toast below sits above it.
  const journey = new URLSearchParams(loc.search);
  const onJourney = !!journey.get("journey") && Number.isFinite(Number.parseInt(journey.get("stop") ?? "", 10));
  return (
    <Page>
      <PageHeader
        crumbs={[{ label: "Scriptures", to: to.library() }, { label: BOOK_TITLES[book] ?? book, to: single ? undefined : to.book(book) }, ...(single ? [] : [{ label: divisionLabel(divKey) }])]}
        eyebrow={ch.label}
        title={title}
        lede={<>
          <span className="tabular-nums">{nf(verseCount)}</span> {verseCount === 1 ? "verse" : "verses"}
          {verseCount !== verses.length && <>, some translated together</>}
          {totalCites > 0 && <> · cited <span className="tabular-nums">{nf(totalCites)}</span> times elsewhere in the corpus</>}
          {/* no title in the source but another chapter's (scripts/overrides/chapter_titles.json): what its closing line says */}
          {ch.describes && <span className="mt-1 block max-w-2xl">The source gives this chapter no title of its own. Its closing line says that it describes {ch.describes}.</span>}
          {/* a book of one chapter (Īśopaniṣad, Nectar of Instruction): its reading plan, by the rule of the journeys themselves */}
          {plan && <span className="mt-2 block"><Link to={to.journey(plan)} className="touch-target inline-flex items-center gap-1.5 text-accent underline-offset-4 hover:underline"><Footprints aria-hidden className="size-4 shrink-0" />Read it text by text, with your place kept: a guided journey</Link></span>}
        </>}
        actions={<span className="no-print contents">
          <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous chapter"} />
          <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next chapter"} />
          {/* the search page narrowed to this book, the box empty (A4a-36) */}
          <Link to={`/search?book=${encodeURIComponent(book)}`} aria-label={`Search in ${BOOK_TITLES[book] ?? book}`} title="Search in this book" className={cn(iconBtn, "max-sm:size-11")}><Search className="size-4" /></Link>
          <BookmarkButton kind="chapter" id={ch.key} title={`${title} — ${ch.label}`} href={to.chapter(ch.key)} />
          {/* recitation through the chapter, verse after verse (A1a-25, reader-verse: the verse page takes ?mode=recite) */}
          {ch.verses[0] && <Link to={`${to.verse(ch.verses[0].id)}?mode=recite`} aria-label="Recite this chapter, verse after verse" title="Recite this chapter" className={cn(iconBtn, "max-sm:size-11")}><GalleryVerticalEnd className="size-4" /></Link>}
        </span>}
      />

      {/* sticky strip: mobile minimap + chapter tools */}
      <div className="no-print sticky top-[var(--header-h,3.5rem)] z-20 -mx-4 mb-2 border-b border-line bg-bg/90 px-4 py-1 backdrop-blur sm:-mx-6 sm:px-6 sm:py-2">
        <div className="flex items-center gap-2">
          <Minimap verses={verses} active={active} scale={scale} onJump={go} horizontal className="min-w-0 flex-1 lg:hidden" />
          <div className="hidden min-w-0 flex-1 items-baseline gap-2 lg:flex">
            <span className="truncate font-display text-sm font-medium text-ink">{title}</span>
            {active && byId.get(active) && <span className="shrink-0 text-xs tabular-nums text-accent">{textLabel(byId.get(active)!)}</span>}
          </div>
          <button type="button" onClick={() => { if (anyOpen) { setAllOpen(false); setOpen(new Set()); } else setAllOpen(true); }} className={cn(btn, "shrink-0 justify-center max-sm:min-h-11 max-sm:min-w-11")} title={anyOpen ? "Collapse every verse" : "Show every layer of every verse (loads as you scroll)"}>
            {anyOpen ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />}<span className="hidden sm:inline">{anyOpen ? "Collapse all" : "Expand all"}</span>
          </button>
        </div>
      </div>

      {resumed && byId.get(resumed) && (
        <div role="status" className={cn("fixed inset-x-0 z-30 mx-auto flex w-fit max-w-[92vw] items-center gap-3 rounded-full border border-accent/40 bg-raised px-4 py-2 text-sm shadow-xl", onJourney ? "bottom-20" : "bottom-5")}>
          <span className="text-muted">Resumed at <span className="font-medium tabular-nums text-ink">text {byId.get(resumed)!.label}</span></span>
          <button type="button" onClick={() => { restarted.current = performance.now(); clearPosition(ch.key); setResumed(null); window.scrollTo({ top: 0 }); }} className="inline-flex items-center gap-1 text-accent hover:underline"><RotateCcw className="size-3.5" />Start over</button>
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_8.5rem] lg:gap-10">
        <div ref={list} className="mx-auto w-full max-w-3xl">
          {verses.map((s) => (
            <VerseRow key={s.id} stub={s} open={allOpen || open.has(s.id)} near={seen.has(s.id)} active={active === s.id} onToggle={toggle} layers={layers} />
          ))}
          <PrevNext className="no-print" prev={prev} next={next} />
        </div>
        <aside aria-label="Verse minimap" className="no-print hidden lg:block">
          <div className="sticky top-32">
            <div className="label mb-2">Verses of this chapter</div>
            <Minimap verses={verses} active={active} scale={scale} onJump={go} />
            {scale.legend.length > 0 && (
              <div className="mt-3 border-t border-line pt-2 text-[11px] leading-4 text-faint">
                <div className="mb-1">Colour: times cited elsewhere in the corpus</div>
                <ul className="flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums">
                  {scale.legend.map((l) => (
                    <li key={l.to} className="flex items-center gap-1"><i className="size-2.5 rounded-[3px] border border-line/70" style={{ background: heatBg(l.level * CELL) }} />{l.from === l.to ? nf(l.to) : `${nf(l.from)}–${nf(l.to)}`}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>
    </Page>
  );
}

/** A chapter key the index has no chapter for: said plainly, with the ways on (no file path, no status code). */
function ChapterNotFound({ divKey, book }: { divKey: string; book: string }) {
  const known = !!BOOK_TITLES[book];
  useDocTitle("Chapter not found");
  return (
    <Page className={PAGE_FILL}>
      <PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, ...(known ? [{ label: BOOK_TITLES[book], to: to.book(book) }] : []), { label: divKey }]}
        eyebrow="Not in the corpus" title="Chapter not found"
        lede={<>No chapter of {known ? BOOK_TITLES[book] : "the scriptures"} has the address “{divKey}”.</>} />
      <div className="flex flex-wrap gap-2">
        {known && <Link to={to.book(book)} className={cn(btn, "max-sm:min-h-11")}><List className="size-4" />Contents of {BOOK_TITLES[book]}</Link>}
        <Link to={to.library()} className={cn(btn, "max-sm:min-h-11")}><BookOpen className="size-4" />All scriptures</Link>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ minimap */
/** How strongly a cell is tinted at the top of the citation scale. At half strength the number in --ink keeps at least
 *  4.9:1 on the strongest fill in every theme (dark 4.92, sepia 5.79, light 8.20 over --bg; review finding A9b-09);
 *  at the former 0.7 it fell to 2.9:1 (dark) and 4.1:1 (sepia), and --muted to 1.7:1. The legend uses the same. */
const CELL = 0.5;
function Minimap({ verses, active, scale, onJump, horizontal, className }: { verses: VerseStub[]; active: string | null; scale: HeatScale; onJump: (id: string) => void; horizontal?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  /* a rail longer than its box fades out at the bottom edge instead of being cut through a row */
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el || horizontal) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 4);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [horizontal, verses.length]);
  useEffect(() => {
    const el = box.current;
    const cell = active ? el?.querySelector<HTMLElement>(`[data-cell="${CSS.escape(active)}"]`) : null;
    if (!el || !cell) return;
    if (horizontal) el.scrollLeft = cell.offsetLeft - el.clientWidth / 2 + cell.offsetWidth / 2;
    else el.scrollTop = cell.offsetTop - el.clientHeight / 2 + cell.offsetHeight / 2;
  }, [active, horizontal]);
  return (
    <div ref={box} className={cn("relative scrollbar-thin", horizontal ? "flex gap-1 overflow-x-auto py-0.5" : "grid max-h-[calc(100dvh-17rem)] grid-cols-3 gap-1 overflow-y-auto p-0.5",
      long && "pb-7 [mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]", className)}>
      {verses.map((v) => {
        const on = active === v.id;
        const h = scale.level(v.cites);
        return (
          <button key={v.id} type="button" data-cell={v.id} onClick={() => onJump(v.id)} aria-current={on ? "location" : undefined}
            title={`${textLabel(v)}${v.cites ? ` · cited ${v.cites}×` : ""}`} aria-label={isInvocation(v.id) ? "Go to the invocation" : `Go to text ${v.label}`}
            className={cn("relative h-7 shrink-0 rounded-md border text-[11px] tabular-nums transition-all focus-visible:outline-2 focus-visible:outline-accent",
              horizontal ? "min-w-8 px-1.5 max-sm:h-11 max-sm:min-w-11 max-sm:text-xs" : "min-w-0 px-0.5",
              on ? "z-10 scale-110 border-accent font-semibold text-ink shadow-md ring-2 ring-accent/40" : "border-line/70 text-ink hover:border-accent/60")}
            style={{ background: h > 0 ? heatBg(h * CELL) : "var(--surface)" }}>
            {isInvocation(v.id) ? "Inv." : short(v.label)}{/* the invocation is no verse 0 (A1a-05) */}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ one verse */
const VerseRow = memo(function VerseRow({ stub, open, near, active, onToggle, layers }: { stub: VerseStub; open: boolean; near: boolean; active: boolean; onToggle: (id: string) => void; layers: Layers }) {
  const q = useVerse(open && near ? stub.id : undefined);
  const full = open && q.data;
  /* "Text 2.13"; the invocation by its name ("SB 2.1 Invocation"), never "Text 2.1.0" (A1a-05) */
  const name = textLabel(stub), named = isInvocation(stub.id) ? "the invocation" : `text ${stub.label}`;
  return (
    <article id={`v-${stub.id}`} data-vid={stub.id} aria-label={name} className="group/verse relative scroll-mt-32 border-b border-line/60 py-9 last:border-b-0">
      <span aria-hidden className={cn("absolute -left-4 top-9 hidden h-6 w-0.5 rounded-full bg-accent transition-opacity sm:block", active ? "opacity-100" : "opacity-0")} />
      <header className="measure mx-auto mb-5 flex items-center gap-2">
        {/* on a phone the label is a 44 px target, as the two controls beside it (R12) */}
        <Link to={to.verse(stub.id)} className="label underline-offset-4 hover:text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{name}</Link>
        {stub.cites > 0 && <span className="chip tabular-nums" title={`Cited ${stub.cites} times elsewhere in the corpus`}>{nf(stub.cites)} cited</span>}
        {/* never dimmed with opacity: at 70 % the label "Full text" stood at 3.75:1 (review finding A9b-10) */}
        <span className="no-print ml-auto flex items-center gap-1">
          <button type="button" onClick={() => onToggle(stub.id)} aria-expanded={open} aria-label={open ? `Less: close ${named}` : `Full text: ${named} with script, word-for-word and purport`}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-muted hover:border-accent/50 hover:text-ink max-sm:min-h-11 max-sm:px-3.5 max-sm:text-sm">
            {open && q.isLoading ? <Loader2 className="size-3.5 animate-spin" /> : <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />}{open ? "Less" : "Full text"}
          </button>
          <Link to={to.verse(stub.id)} aria-label={`Open ${named} on its own page`} title="Open verse page" className="grid size-7 place-items-center rounded-full border border-line bg-surface text-muted hover:border-accent/50 hover:text-ink max-sm:size-11"><ArrowUpRight className="size-3.5" /></Link>
        </span>
      </header>
      {full ? <VerseLayers verse={q.data!} id={stub.id} layers={layers} compact /> : (
        <>
          {stub.iast && <div lang="sa-Latn" className="whitespace-pre-line text-center font-serif italic leading-[1.75] text-ink/90" style={{ fontSize: scaled(1.15) }}>{stub.iast}</div>}
          {stub.tr && <p className="measure mx-auto mt-6 text-pretty font-serif font-semibold leading-[1.6] text-ink" style={{ fontSize: scaled(1.2) }}>{unwiki(stub.tr).replace(/\*+/g, "")}</p>}
          {open && q.isError && <p className="measure mx-auto mt-3 text-sm text-faint">The full text of this verse could not be loaded.</p>}
        </>
      )}
    </article>
  );
});
