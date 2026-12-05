/* /read/:book/:divKey — a whole chapter as one scroll, with a scroll-tracking minimap. */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ChevronDown, ChevronsDownUp, ChevronsUpDown, Loader2, RotateCcw } from "lucide-react";
import { useVerse, useVerseChapter } from "@/lib/data";
import type { VerseStub } from "@/lib/types";
import { BOOK_TITLES, divisionLabel, to, verseBook } from "@/lib/refs";
import { usePrefs } from "@/lib/store";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { btn, NavArrow, PrevNext, SizeControl } from "./bits";
import { continuesChord } from "@/features/shell/dom";
import { clearPosition, heat, heatBg, isTyping, loadPositions, savePosition, useDocTitle, verseQuery } from "./lib";
import { VerseLayers, type Layers } from "./VerseLayers";

const short = (label: string) => label.slice(label.lastIndexOf(".") + 1);
const scaled = (rem: number) => `calc(${rem}rem * var(--reading-scale, 1))`;

export default function Chapter() {
  const { divKey = "", book: bookParam } = useParams();
  const loc = useLocation();
  const q = useVerseChapter(divKey);
  const qc = useQueryClient();
  const layers = usePrefs((s) => s.layers);
  const ch = q.data;
  const book = bookParam || verseBook(divKey);
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [allOpen, setAllOpen] = useState(false);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const [active, setActive] = useState<string | null>(null);
  const [resumed, setResumed] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const restored = useRef<string | null>(null);
  const ready = useRef(false);
  const title = ch?.title || divisionLabel(divKey);
  useDocTitle(ch ? `${title} · ${ch.label}` : null);

  const verses = useMemo(() => ch?.verses ?? [], [ch]);
  const max = useMemo(() => Math.max(0, ...verses.map((v) => v.cites)), [verses]);
  const totalCites = useMemo(() => verses.reduce((s, v) => s + v.cites, 0), [verses]);
  const byId = useMemo(() => new Map(verses.map((v) => [v.id, v])), [verses]);

  useEffect(() => { setOpen(new Set()); setAllOpen(false); setSeen(new Set()); setActive(null); setResumed(null); ready.current = false; }, [divKey]);

  const jump = useCallback((id: string, behavior: ScrollBehavior = "smooth") => {
    const el = document.getElementById(`v-${id}`);
    if (!el) return;
    // glide to nearby verses, but cut straight to far ones — animating across a whole chapter is slow and disorienting
    const far = Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 3;
    el.scrollIntoView({ behavior: far ? "instant" : behavior, block: "start" });
  }, []);

  /* ---- restore: #v-<id> in the URL wins, otherwise the last position saved for this chapter ---- */
  useEffect(() => {
    if (!ch || restored.current === ch.key) return;
    restored.current = ch.key;
    const fromHash = loc.hash.startsWith("#v-") ? decodeURIComponent(loc.hash.slice(3)) : null;
    const saved = loadPositions()[ch.key]?.id ?? null;
    const target = fromHash && byId.has(fromHash) ? fromHash : saved && byId.has(saved) ? saved : null;
    const t = window.setTimeout(() => {
      if (target && target !== ch.verses[0]?.id) {
        jump(target, "instant");
        if (!fromHash) setResumed(target);
      }
      ready.current = true;
    }, 80);
    return () => window.clearTimeout(t);
  }, [ch, byId, loc.hash, jump]);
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

  /* ---- remember the position, and warm the cache for the verse being read ---- */
  useEffect(() => {
    if (!ch || !active) return;
    const s = byId.get(active);
    const t = window.setTimeout(() => {
      if (ready.current && s) savePosition(ch.key, { id: active, label: s.label, title: ch.title || ch.label, t: Date.now() });
      void qc.prefetchQuery(verseQuery(active));
    }, 450);
    return () => window.clearTimeout(t);
  }, [active, ch, byId, qc]);

  const toggle = useCallback((id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }), []);

  /* ---- keyboard: j / k step through verses, e expands the current one ---- */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e) || !verses.length) return;
      if (continuesChord(e)) return;      // "g j" / "g e" are the global "go to" shortcuts, not this page's keys
      const i = active ? verses.findIndex((v) => v.id === active) : -1;
      if (e.key === "j" && i < verses.length - 1) jump(verses[i + 1].id);
      else if (e.key === "k" && i > 0) jump(verses[i - 1].id);
      else if (e.key === "e" && active) toggle(active);
      else return;
      e.preventDefault();      // handled here: tells the global j / k shortcut (features/shell/Shortcuts.tsx) to stand down
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [verses, active, jump, toggle]);

  if (q.isLoading) return <Page><Loading label="Opening the chapter…" /></Page>;
  if (q.error || !ch) {
    return <Page><PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: BOOK_TITLES[book] ?? book, to: to.book(book) }, { label: divisionLabel(divKey) }]} title={divisionLabel(divKey)} /><ErrorState error={q.error ?? "Chapter not found"} /></Page>;
  }

  const single = divKey === book;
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
        lede={<><span className="tabular-nums">{nf(verses.length)}</span> {verses.length === 1 ? "text" : "texts"}{totalCites > 0 && <> · cited <span className="tabular-nums">{nf(totalCites)}</span> times elsewhere in the corpus</>}</>}
        actions={<>
          <NavArrow dir="prev" href={ch.prev ? to.chapter(ch.prev) : null} label={ch.prev ? `Previous: ${divisionLabel(ch.prev)}` : "Previous chapter"} />
          <NavArrow dir="next" href={ch.next ? to.chapter(ch.next) : null} label={ch.next ? `Next: ${divisionLabel(ch.next)}` : "Next chapter"} />
          <BookmarkButton kind="chapter" id={ch.key} title={`${title} — ${ch.label}`} href={to.chapter(ch.key)} />
        </>}
      />

      {/* sticky strip: mobile minimap + chapter tools */}
      <div className="sticky top-14 z-20 -mx-4 mb-2 border-b border-line bg-bg/90 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-2">
          <Minimap verses={verses} active={active} max={max} onJump={jump} horizontal className="min-w-0 flex-1 lg:hidden" />
          <div className="hidden min-w-0 flex-1 items-baseline gap-2 lg:flex">
            <span className="truncate font-display text-sm font-medium text-ink">{title}</span>
            {active && byId.get(active) && <span className="shrink-0 text-xs tabular-nums text-accent">Text {byId.get(active)!.label}</span>}
          </div>
          <SizeControl className="hidden sm:inline-flex" />
          <button type="button" onClick={() => { if (anyOpen) { setAllOpen(false); setOpen(new Set()); } else setAllOpen(true); }} className={cn(btn, "shrink-0")} title={anyOpen ? "Collapse every verse" : "Show every layer of every verse (loads as you scroll)"}>
            {anyOpen ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />}<span className="hidden sm:inline">{anyOpen ? "Collapse all" : "Expand all"}</span>
          </button>
        </div>
      </div>

      {resumed && byId.get(resumed) && (
        <div role="status" className={cn("fixed inset-x-0 z-30 mx-auto flex w-fit max-w-[92vw] items-center gap-3 rounded-full border border-accent/40 bg-raised px-4 py-2 text-sm shadow-xl", onJourney ? "bottom-20" : "bottom-5")}>
          <span className="text-muted">Resumed at <span className="font-medium tabular-nums text-ink">text {byId.get(resumed)!.label}</span></span>
          <button type="button" onClick={() => { clearPosition(ch.key); setResumed(null); window.scrollTo({ top: 0 }); }} className="inline-flex items-center gap-1 text-accent hover:underline"><RotateCcw className="size-3.5" />Start over</button>
        </div>
      )}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_8.5rem] lg:gap-10">
        <div ref={list} className="mx-auto w-full max-w-3xl">
          {verses.map((s) => (
            <VerseRow key={s.id} stub={s} open={allOpen || open.has(s.id)} near={seen.has(s.id)} active={active === s.id} onToggle={toggle} layers={layers} />
          ))}
          <PrevNext
            prev={ch.prev ? { href: to.chapter(ch.prev), label: divisionLabel(ch.prev), sub: "Previous chapter" } : null}
            next={ch.next ? { href: to.chapter(ch.next), label: divisionLabel(ch.next), sub: "Next chapter" } : null}
          />
        </div>
        <aside aria-label="Verse minimap" className="hidden lg:block">
          <div className="sticky top-32">
            <div className="mb-2 flex items-center justify-between text-[10px] uppercase tracking-wider text-faint"><span>Texts</span><span title="Darker cells are cited more often">by citations</span></div>
            <Minimap verses={verses} active={active} max={max} onJump={jump} />
          </div>
        </aside>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ minimap */
function Minimap({ verses, active, max, onJump, horizontal, className }: { verses: VerseStub[]; active: string | null; max: number; onJump: (id: string) => void; horizontal?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    const cell = active ? el?.querySelector<HTMLElement>(`[data-cell="${CSS.escape(active)}"]`) : null;
    if (!el || !cell) return;
    if (horizontal) el.scrollLeft = cell.offsetLeft - el.clientWidth / 2 + cell.offsetWidth / 2;
    else el.scrollTop = cell.offsetTop - el.clientHeight / 2 + cell.offsetHeight / 2;
  }, [active, horizontal]);
  return (
    <div ref={box} className={cn("relative scrollbar-thin", horizontal ? "flex gap-1 overflow-x-auto py-0.5" : "grid max-h-[calc(100dvh-11rem)] grid-cols-3 gap-1 overflow-y-auto p-0.5", className)}>
      {verses.map((v) => {
        const on = active === v.id;
        const h = heat(v.cites, max);
        return (
          <button key={v.id} type="button" data-cell={v.id} onClick={() => onJump(v.id)} aria-current={on ? "location" : undefined}
            title={`Text ${v.label}${v.cites ? ` · cited ${v.cites}×` : ""}`} aria-label={`Go to text ${v.label}`}
            className={cn("relative h-7 shrink-0 rounded-md border text-[11px] tabular-nums transition-all focus-visible:outline-2 focus-visible:outline-accent",
              horizontal ? "min-w-8 px-1.5" : "min-w-0 px-0.5",
              on ? "z-10 scale-110 border-accent font-semibold text-ink shadow-md ring-2 ring-accent/40" : "border-line/70 text-muted hover:border-accent/60 hover:text-ink")}
            style={{ background: h > 0 ? heatBg(h * 0.7) : "var(--surface)" }}>
            {short(v.label)}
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
  return (
    <article id={`v-${stub.id}`} data-vid={stub.id} aria-label={`Text ${stub.label}`} className="group/verse relative scroll-mt-32 border-b border-line/60 py-9 last:border-b-0">
      <span aria-hidden className={cn("absolute -left-4 top-9 hidden h-6 w-0.5 rounded-full bg-accent transition-opacity sm:block", active ? "opacity-100" : "opacity-0")} />
      <header className="mb-5 flex items-center gap-2">
        <Link to={to.verse(stub.id)} className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-accent hover:underline">Text {stub.label}</Link>
        {stub.cites > 0 && <span className="chip tabular-nums" title={`Cited ${stub.cites} times elsewhere in the corpus`}>{nf(stub.cites)} cited</span>}
        <span className="ml-auto flex items-center gap-1 opacity-70 transition-opacity focus-within:opacity-100 group-hover/verse:opacity-100">
          <button type="button" onClick={() => onToggle(stub.id)} aria-expanded={open} aria-label={open ? `Collapse text ${stub.label}` : `Expand text ${stub.label}: script, word-for-word and purport`}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-muted hover:border-accent/50 hover:text-ink">
            {open && q.isLoading ? <Loader2 className="size-3.5 animate-spin" /> : <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />}{open ? "Less" : "Full text"}
          </button>
          <Link to={to.verse(stub.id)} aria-label={`Open text ${stub.label} on its own page`} title="Open verse page" className="grid size-7 place-items-center rounded-full border border-line bg-surface text-muted hover:border-accent/50 hover:text-ink"><ArrowUpRight className="size-3.5" /></Link>
        </span>
      </header>
      {full ? <VerseLayers verse={q.data!} id={stub.id} layers={layers} compact /> : (
        <>
          {stub.iast && <div lang="sa-Latn" className="whitespace-pre-line text-center font-serif italic leading-[1.75] text-ink/90" style={{ fontSize: scaled(1.15) }}>{stub.iast}</div>}
          {stub.tr && <p className="mt-6 text-pretty font-serif font-semibold leading-[1.6] text-ink" style={{ fontSize: scaled(1.2) }}>{stub.tr.replace(/\*+/g, "")}</p>}
          {open && q.isError && <p className="mt-3 text-sm text-faint">The full text of this verse could not be loaded.</p>}
        </>
      )}
    </article>
  );
});
