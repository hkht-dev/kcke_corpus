import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { songTo, type SongStub } from "./lib";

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
    <div className={cn("flex items-center gap-4 text-accent", className)} role="separator">
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-line" />
      {label ? <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-faint">{label}</span> : <Lotus className="h-5 w-9 opacity-80" />}
      <span className="h-px flex-1 bg-linear-to-l from-transparent to-line" />
    </div>
  );
}

export function Crumbs({ items, className }: { items: { label: string; to?: string }[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex flex-wrap items-center gap-1 text-sm text-muted", className)}>
      {items.map((c, i) => (
        <span key={i} className="flex min-w-0 items-center gap-1">
          {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-faint" />}
          {/* the label truncates inside the link, not the link itself: its 44 px touch area on phones (index.css, R12) lies
              outside its box, which a clipping link would cut off */}
          {c.to ? <Link to={c.to} className="min-w-0 hover:text-accent"><span className="block truncate">{c.label}</span></Link> : <span className="truncate text-ink">{c.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/** Radio-style segmented control. */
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

export const authorLabel = (s: SongStub) => (s.aid ? `${s.a}${s.att ? " (attr.)" : ""}` : "Author not named");

export function SongRow({ song, num, book, showAuthor = true }: { song: SongStub; num?: number | null; book?: string | null; showAuthor?: boolean }) {
  return (
    <Link to={songTo.song(song.id, book)}
      className="group flex items-baseline gap-3 rounded-lg border-b border-line/60 px-2 py-3 outline-none transition-colors hover:bg-raised/60 focus-visible:bg-raised">
      {num !== undefined && <span className="w-8 shrink-0 text-right font-display text-sm tabular-nums text-faint">{num ?? "·"}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-lg leading-snug text-ink group-hover:text-accent">{song.t}</span>
        {song.first && <span className="block truncate font-serif italic text-muted">{song.first}</span>}
        {showAuthor && <span className="block truncate text-xs text-faint sm:hidden">{authorLabel(song)}</span>}
      </span>
      {showAuthor && <span className="hidden max-w-[15rem] shrink-0 truncate text-sm text-muted sm:block">{authorLabel(song)}</span>}
      <span className="w-12 shrink-0 text-right text-xs tabular-nums text-faint" title={`${song.n} stanzas`}>{song.n} st.</span>
    </Link>
  );
}

export type ListRow =
  | { kind: "head"; key: string; label: string; count?: number }
  | { kind: "song"; key: string; song: SongStub; num?: number | null; book?: string | null };

/** Window-virtualised list of section headings and songs (rows are measured, so headings may wrap). */
export function VirtualRows({ rows, showAuthor = true }: { rows: ListRow[]; showAuthor?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const upd = () => setMargin((m) => { const top = Math.round(el.getBoundingClientRect().top + window.scrollY); return Math.abs(top - m) > 1 ? top : m; });
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);
  const virt = useWindowVirtualizer({
    count: rows.length, overscan: 12, scrollMargin: margin,
    estimateSize: (i) => (rows[i].kind === "head" ? 60 : 74), getItemKey: (i) => rows[i].key,
  });
  return (
    <div ref={ref} role="list" className="relative" style={{ height: virt.getTotalSize() }}>
      {virt.getVirtualItems().map((v) => {
        const r = rows[v.index];
        return (
          <div key={v.key} data-index={v.index} ref={virt.measureElement} role="listitem" className="absolute left-0 top-0 w-full"
            style={{ transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
            {r.kind === "head"
              ? <div className="flex items-baseline gap-3 px-2 pb-2 pt-7"><h2 className="font-display text-xl font-semibold text-accent">{r.label}</h2>{r.count !== undefined && <span className="text-xs tabular-nums text-faint">{r.count}</span>}<span className="h-px flex-1 self-center bg-line/70" /></div>
              : <SongRow song={r.song} num={r.num} book={r.book} showAuthor={showAuthor} />}
          </div>
        );
      })}
    </div>
  );
}
