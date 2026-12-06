import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useWindowVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import { ChevronRight, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { authorName, songTo, type SongStub } from "./lib";

/* The colour of this collection is --c-songs (violet): the lotus, the ornaments, the line above a title, list headings
   and counts carry it (docs/DESIGN_RULES.md, R2). The accent stays what it is everywhere: links, focus, the selected
   option, the primary button. */

/** A small lotus, drawn in the current text colour. */
export function Lotus({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 28" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M24 3c4 5 6 9 6 13s-2.500 7-6 9c-3.500-2-6-5-6-9s2-8 6-13z" fill="currentColor" fillOpacity=".16" />
      <path d="M17.500 10.500c-4.500 1-8 3.500-10 7 3 3.500 7.500 6 14 7.300M30.500 10.500c4.500 1 8 3.500 10 7-3 3.500-7.500 6-14 7.300" />
      <path d="M8.500 19C5.500 19.300 3.200 20.300 1.500 22c3.500 2.500 9 3.600 16.500 3M39.500 19c3 .3 5.300 1.300 7 3-3.500 2.500-9 3.600-16.500 3" />
    </svg>
  );
}

/** Ornament divider: hairline · lotus (or a label) · hairline. */
export function Ornament({ className, label }: { className?: string; label?: ReactNode }) {
  return (
    <div className={cn("flex items-center gap-4 text-songs", className)} role="separator">
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-line" />
      {label ? <span className="label text-center">{label}</span> : <Lotus className="h-5 w-9 opacity-80" />}
      <span className="h-px flex-1 bg-linear-to-l from-transparent to-line" />
    </div>
  );
}

/** Breadcrumb of the first songs pages; the pages themselves now use the trail of the shared PageHeader. */
export function Crumbs({ items, className }: { items: { label: string; to?: string }[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex flex-wrap items-center gap-1 text-sm text-muted", className)}>
      {items.map((c, i) => (
        <span key={i} className="flex min-w-0 items-center gap-1">
          {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-faint" />}
          {c.to ? <Link to={c.to} className="min-w-0 hover:text-accent"><span className="block truncate">{c.label}</span></Link> : <span className="truncate text-ink">{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/** Radio-style segmented control of the first songs pages; the pages now use the shared one (src/components/ui.tsx). */
export function Segmented<V extends string>({ value, onChange, options, label, className }: { value: V; onChange: (v: V) => void; options: { value: V; label: ReactNode; title?: string }[]; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-full border border-line bg-surface p-0.5 text-sm", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} title={o.title} onClick={() => onChange(o.value)}
          className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent",
            value === o.value ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** True on a phone-width window (below 640 px, the site's `sm` step). */
const PHONE = "(max-width: 639.98px)";
export function usePhone() {
  return useSyncExternalStore(
    (changed) => { const m = window.matchMedia(PHONE); m.addEventListener("change", changed); return () => m.removeEventListener("change", changed); },
    () => window.matchMedia(PHONE).matches, () => false);
}

/** A filter field for one list; the cross empties it. */
export function FilterBox({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) {
  return (
    <label className={cn("relative block w-full sm:w-72", className)}>
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} autoComplete="off" className="input pl-10 pr-11 [&::-webkit-search-cancel-button]:hidden" />
      {value && <button type="button" onClick={() => onChange("")} aria-label="Clear the filter" className="absolute right-0.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink max-sm:right-0 max-sm:size-11"><X aria-hidden className="size-4" /></button>}
    </label>
  );
}

/** The author of a song as the lists name him: the site's name where it has one, else the name as the source has it. */
export const authorLabel = (s: SongStub) => (s.aid ? `${authorName(s.aid, s.a)}${s.att ? " (attributed)" : ""}` : "Author not named");

/** One song in a list. Titles, first lines and names wrap: nothing is cut off with "…". `lead="first"`: the list is in
 *  the order of the first lines, so the first line leads and the title stands under it. */
export function SongRow({ song, num, book, showAuthor = true, lead = "title" }: { song: SongStub; num?: number | null; book?: string | null; showAuthor?: boolean; lead?: "title" | "first" }) {
  const byFirst = lead === "first" && !!song.first;
  return (
    <Link to={songTo.song(song.id, book)}
      className="group flex items-baseline gap-3 rounded-lg border-b border-line/60 px-2 py-3 outline-none transition-colors hover:bg-raised/60 focus-visible:bg-raised">
      {num !== undefined && <span className="w-8 shrink-0 text-right text-sm tabular-nums text-faint">{num ?? "·"}</span>}
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        {byFirst ? (<>
          <span className="block text-pretty font-serif text-lg italic leading-snug text-ink group-hover:text-accent">{song.first}</span>
          <span className="block text-sm text-muted">{song.t}</span>
        </>) : (<>
          <span className="block text-pretty font-sans text-base font-semibold leading-snug text-ink group-hover:text-accent">{song.t}</span>
          {song.first && <span className="block text-pretty font-serif italic text-muted">{song.first}</span>}
        </>)}
        {showAuthor && <span className="block text-xs text-faint sm:hidden">{authorLabel(song)}</span>}
      </span>
      {showAuthor && <span className="hidden max-w-[15rem] shrink-0 text-right text-sm text-muted sm:block">{authorLabel(song)}</span>}
      <span className="w-12 shrink-0 text-right text-xs tabular-nums text-faint"><span aria-hidden="true">{song.n} st.</span><span className="sr-only">{song.n} {song.n === 1 ? "stanza" : "stanzas"}</span></span>
    </Link>
  );
}

export type ListRow =
  | { kind: "head"; key: string; label: string; count?: number }
  | { kind: "song"; key: string; song: SongStub; num?: number | null; book?: string | null; lead?: "title" | "first" };

/* ---------- the place in a long list, kept ---------- */
/* A long list is drawn row by row as it is scrolled, and a row's height is known only once it has been drawn. Coming
   back to the list (Back, Forward, a reload), rows that were never drawn again would be laid out at an estimated
   height: the page is then shorter or longer than it was, and other songs stand where the reader had been. So the
   measured heights and the scroll offset are kept per history entry — in memory, and the last one in the tab's
   session storage for a reload — and the list is laid out with them from its first frame. */
interface Kept { sig: string; width: number; offset: number; margin: number; sizes: [string, number][] }
const KEPT = new Map<string, Kept>();
const KEPT_MAX = 12;
const STORE = "vani-songs-list";
function keep(key: string, k: Kept) {
  KEPT.delete(key); KEPT.set(key, k);
  while (KEPT.size > KEPT_MAX) KEPT.delete(KEPT.keys().next().value as string);
}
function keptFor(key: string, sig: string): Kept | null {
  let k = KEPT.get(key) ?? null;
  if (!k) {
    try { const s = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as (Kept & { key: string }) | null; if (s && s.key === key && Array.isArray(s.sizes)) k = s; } catch { k = null; }
  }
  return k && k.sig === sig && Math.abs(k.width - window.innerWidth) < 2 ? k : null;
}

/** Window-virtualised list of section headings and songs (rows are measured, so titles and headings may wrap). */
export function VirtualRows({ rows, showAuthor = true }: { rows: ListRow[]; showAuthor?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  const entry = loc.key === "default" ? loc.pathname + loc.search : loc.key;     // the key the site's scroll memory uses (Layout.tsx)
  const sig = `${rows.length}|${rows[0]?.key ?? ""}|${rows[rows.length - 1]?.key ?? ""}`;
  const [kept] = useState(() => keptFor(entry, sig));
  const [margin, setMargin] = useState(kept?.margin ?? 0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const upd = () => setMargin((m) => { const top = Math.round(el.getBoundingClientRect().top + window.scrollY); return Math.abs(top - m) > 1 ? top : m; });
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);
  const [initial] = useState<VirtualItem[]>(() => (kept?.sizes ?? []).map(([key, size], index) => ({ key, size, index, start: 0, end: size, lane: 0 })));
  const virt = useWindowVirtualizer({
    count: rows.length, overscan: 12, scrollMargin: margin, initialMeasurementsCache: initial,
    estimateSize: (i) => (rows[i].kind === "head" ? 60 : 76), getItemKey: (i) => rows[i].key,
  });

  // keep: the offset as the list last knew it (not the window's at unmount — by then the next page is already laid out)
  const state = useRef({ entry, sig, margin });
  state.current = { entry, sig, margin };
  const virtRef = useRef(virt);
  virtRef.current = virt;
  useEffect(() => {
    const record = (): Kept & { key: string } => {
      const v = virtRef.current, s = state.current;
      return { key: s.entry, sig: s.sig, width: window.innerWidth, offset: Math.round(v.scrollOffset ?? window.scrollY), margin: s.margin, sizes: Array.from(v.itemSizeCache, ([k, size]) => [String(k), size] as [string, number]) };
    };
    const toSession = () => { try { sessionStorage.setItem(STORE, JSON.stringify(record())); } catch { /* no storage: the place is kept in memory only */ } };
    window.addEventListener("pagehide", toSession);
    return () => { window.removeEventListener("pagehide", toSession); const r = record(); keep(r.key, r); };
  }, []);

  // back at a kept place: stand there again once the list is as tall as it was (the reader's own scrolling ends this at once)
  useLayoutEffect(() => {
    if (!kept || kept.offset < 1) return;
    let frames = 0, raf = 0;
    const input = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    const stop = () => { cancelAnimationFrame(raf); for (const e of input) window.removeEventListener(e, stop); };
    const tick = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      if (room >= kept.offset - 1 && Math.abs(window.scrollY - kept.offset) > 1) window.scrollTo(0, kept.offset);
      if (++frames < 20) raf = requestAnimationFrame(tick); else stop();
    };
    for (const e of input) window.addEventListener(e, stop, { passive: true });
    tick();
    return stop;
  }, [kept]);

  return (
    <div ref={ref} role="list" className="relative" style={{ height: virt.getTotalSize() }}>
      {virt.getVirtualItems().map((v) => {
        const r = rows[v.index];
        return (
          <div key={v.key} data-index={v.index} ref={virt.measureElement} role="listitem" className="absolute left-0 top-0 w-full"
            style={{ transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
            {r.kind === "head"
              ? <div className="flex items-baseline gap-3 px-2 pb-2 pt-7"><h2 className="h-section text-songs">{r.label}</h2>{r.count !== undefined && <span className="text-xs tabular-nums text-faint">{r.count}</span>}<span className="h-px flex-1 self-center bg-line/70" /></div>
              : <SongRow song={r.song} num={r.num} book={r.book} showAuthor={showAuthor} lead={r.lead} />}
          </div>
        );
      })}
    </div>
  );
}
