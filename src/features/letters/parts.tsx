import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { Check, ChevronDown, Orbit, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { fold, to } from "@/lib/refs";
import { Loading, Page, nf } from "@/components/ui";
import { AZ, useWidth } from "./lib";

/* ---------- virtualised responsive grid (window scroll; fixed row height; N columns from the width) ---------- */
export function VirtualGrid<T>({ items, rowHeight, gap = 12, minCol = 320, maxCols = 3, render, label }: {
  items: T[]; rowHeight: number; gap?: number; minCol?: number; maxCols?: number; label: string;
  render: (item: T, index: number) => ReactNode;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const cols = width ? Math.max(1, Math.min(maxCols, Math.floor((width + gap) / (minCol + gap)))) : 1;
  const rows = Math.ceil(items.length / cols);
  const [margin, setMargin] = useState(0);
  // Keep the virtualiser aligned with wherever the list currently starts on the page. The place is read when the page
  // that holds the list draws again (new items, a filter, a new width) and when the page changes height for any other
  // reason (the chart above arrives, a banner opens) — not on every drawing of the grid itself: scrolling re-draws it
  // many times a second, and each reading made the browser lay the page out on the spot (finding A9c-06).
  const measure = useCallback(() => {
    const el = ref.current; if (!el) return;
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
    setMargin((m) => (Math.abs(m - top) > 1 ? top : m));
  }, [ref]);
  useLayoutEffect(measure, [measure, items, render, width, cols, rowHeight, gap]);
  useEffect(() => {
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, [measure]);
  const v = useWindowVirtualizer({ count: rows, estimateSize: () => rowHeight + gap, overscan: 6, scrollMargin: margin });
  return (
    <div ref={ref} role="list" aria-label={label} style={{ height: Math.max(0, v.getTotalSize() - gap), position: "relative" }}>
      {v.getVirtualItems().map((vr) => (
        <div key={vr.key} style={{ position: "absolute", insetInline: 0, top: 0, height: rowHeight, transform: `translateY(${vr.start - margin}px)`, display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap }}>
          {items.slice(vr.index * cols, vr.index * cols + cols).map((it, j) => render(it, vr.index * cols + j))}
        </div>
      ))}
    </div>
  );
}

/* ---------- search box ---------- */
export function SearchBox({ value, onChange, placeholder, label, className }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; className?: string }) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" spellCheck={false}
        className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-10 text-[15px] text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink">
          <X className="size-4" />
        </button>
      )}
    </label>
  );
}

/* ---------- segmented control ---------- */
export function Segmented<V extends string>({ value, options, onChange, label, className }: { value: V; options: { value: V; label: ReactNode; title?: string }[]; onChange: (v: V) => void; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex rounded-full border border-line bg-surface p-0.5", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" title={o.title} aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cn("rounded-full px-3 py-1.5 text-sm transition-colors max-sm:min-h-11", o.value === value ? "bg-accent-soft text-accent [&_.text-faint]:text-current" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- facet picker: a small searchable popover list with counts ---------- */
export interface FacetOption { value: string; label: string; count: number }
export function FacetPicker({ label, icon, value, options, onChange, align = "left", note }: {
  label: string; icon?: ReactNode; value: string | null; options: FacetOption[]; onChange: (v: string | null) => void; align?: "left" | "right";
  /** a line under the list: what the numbers count, when that needs saying */
  note?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const f = fold(q.trim());
    return (f ? options.filter((o) => fold(o.label).includes(f)) : options).slice(0, 200);
  }, [options, q]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  useEffect(() => { setActive(0); }, [q, open]);
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);
  const pick = (v: string | null) => { onChange(v); setOpen(false); setQ(""); };
  return (
    <div ref={root} className="relative">
      <div className={cn("flex h-10 items-center rounded-full border bg-surface text-sm transition-colors max-sm:h-11", value ? "border-accent/60 text-ink" : "border-line text-muted hover:text-ink")}>
        <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-full min-w-0 items-center gap-2 rounded-full pl-3.5 pr-2.5 max-sm:h-11">
          {icon}
          <span className="text-faint">{label}</span>
          {selected ? <span className="max-w-[11rem] truncate font-medium text-ink">{selected.label}</span> : value ? <span className="max-w-[11rem] truncate font-medium text-ink">{value}</span> : <span>All</span>}
          <ChevronDown className={cn("size-4 shrink-0 text-faint transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        {value && (
          <button type="button" aria-label={`Clear ${label.toLowerCase()} filter`} onClick={() => pick(null)} className="mr-1 grid size-7 place-items-center rounded-full text-muted max-sm:mr-0 max-sm:size-11 hover:bg-raised hover:text-ink">
            <X className="size-3.5" />
          </button>
        )}
      </div>
      {open && (
        <div className={cn("absolute top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-surface shadow-e3", align === "right" ? "right-0" : "left-0")}>
          {options.length > 8 && (
            <div className="border-b border-line p-2">
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find a ${label.toLowerCase()}…`} aria-label={`Find a ${label.toLowerCase()}`}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(shown.length - 1, a + 1)); }
                  else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                  else if (e.key === "Enter" && shown[active]) { e.preventDefault(); pick(shown[active].value); }
                }}
                className="h-9 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none" />
            </div>
          )}
          <div ref={listRef} role="listbox" aria-label={label} className="scrollbar-thin max-h-72 overflow-y-auto p-1">
            {shown.length === 0 && <div className="px-3 py-6 text-center text-sm text-faint">No match</div>}
            {shown.map((o, i) => (
              <button key={o.value} type="button" role="option" aria-selected={o.value === value} data-i={i} onClick={() => pick(o.value === value ? null : o.value)} onMouseEnter={() => setActive(i)}
                className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm", i === active ? "bg-raised text-ink" : "text-muted", o.count === 0 && "opacity-50")}>
                <Check className={cn("size-3.5 shrink-0 text-accent", o.value === value ? "opacity-100" : "opacity-0")} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                <span className="tabular-nums text-xs text-faint">{nf(o.count)}</span>
              </button>
            ))}
            {options.length > shown.length && !q && <div className="px-3 py-2 text-xs text-faint">Type to search all {nf(options.length)}…</div>}
          </div>
          {note && <div className="border-t border-line px-3 py-2 text-xs leading-relaxed text-faint">{note}</div>}
        </div>
      )}
    </div>
  );
}

/* ---------- A–Z strip ---------- */
export function AzStrip({ value, counts, onChange, label }: { value: string | null; counts: Map<string, number>; onChange: (l: string | null) => void; label: string }) {
  return (
    <nav aria-label={label} className="scrollbar-thin -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex min-w-max items-center gap-0.5 sm:min-w-0 sm:flex-wrap">
        <button type="button" aria-pressed={!value} onClick={() => onChange(null)} className={cn("h-8 rounded-full px-3 text-xs font-semibold uppercase tracking-wider transition-colors max-sm:h-11", !value ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}>All</button>
        {AZ.map((l) => {
          const n = counts.get(l) ?? 0; const on = value === l;
          return (
            <button key={l} type="button" disabled={!n && !on} aria-pressed={on} aria-label={l === "#" ? `Other characters, ${n}` : `${l}, ${n}`} title={`${nf(n)}`} onClick={() => onChange(on ? null : l)}
              className={cn("grid size-8 place-items-center rounded-full font-sans text-sm font-medium transition-colors max-sm:size-11", on ? "bg-accent-soft font-semibold text-accent" : n ? "text-ink hover:bg-raised" : "cursor-default text-faint/50")}>
              {l}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/* ---------- chart tooltip (positioned inside a relative container, clamped to its width) ---------- */
export function ChartTip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const W = 232;
  const left = Math.max(4, Math.min(width - W - 4, x - W / 2));
  return (
    <div role="status" className="pointer-events-none absolute z-20 rounded-xl border border-line bg-raised px-3 py-2 text-xs text-muted shadow-e3"
      style={{ left, top: y, width: W, transform: "translateY(calc(-100% - 10px))" }}>
      {children}
    </div>
  );
}

export const SectionTitle = ({ children, aside, className }: { children: ReactNode; aside?: ReactNode; className?: string }) => (
  <div className={cn("mb-3 flex items-baseline justify-between gap-3", className)}>
    <h2 className="label min-w-0">{children}</h2>
    {aside && <div className="shrink-0 text-xs text-muted">{aside}</div>}
  </div>
);

/* ---------- side rail card: the one box of the rail beside a talk or a letter ---------- */
export function RailCard({ title, aside, children, className }: { title: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card p-4", className)}>
      <SectionTitle aside={aside}>{title}</SectionTitle>
      {children}
    </section>
  );
}
/** A rail that scrolls inside the window fades out at its lower edge instead of being cut off. */
/** Whether a page whose first screen needs two files (the talk or letter itself, and the index that names, dates and
 *  places it) can be drawn: once both are in, or `grace` ms after the item when the index is slow. Drawing the final
 *  layout at once keeps the heading, the chips and the text where they are when the second file arrives (a layout
 *  shift of 0.7 on a phone before: the chips grew to three rows and pushed the letter down 144 px). */
export function useBothIn(key: string, item: boolean, index: boolean, grace = 1500): boolean {
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    if (!item || index) return;
    const t = window.setTimeout(() => setLate(key), grace);
    return () => window.clearTimeout(t);
  }, [key, item, index, grace]);
  return item && (index || late === key);
}

/** A page's loading state, as wide as the page and as tall as the screen: the footer stays below it until the page is
 *  drawn, instead of showing and then being pushed away (a layout shift). `preload`: lazily loaded parts of the page's
 *  heading (the Embed button), rendered out of sight meanwhile so that the heading is drawn complete. */
export function Holding({ label, preload }: { label?: string; preload?: ReactNode }) {
  return <Page wide><div className="min-h-dvh"><Loading label={label} />{preload && <div hidden>{preload}</div>}</div></Page>;
}
/** An in-page loading state that keeps the footer out of view in the same way. */
export const TallLoading = ({ label }: { label?: string }) => <div className="min-h-dvh"><Loading label={label} /></div>;

export const RAIL = "scrollbar-thin space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:pb-8 lg:pr-1 lg:[mask-image:linear-gradient(to_bottom,#000_calc(100%-2.5rem),transparent)]";

/** A verse cited by a talk or a letter, as a chip in the verses colour (pass as className of <VerseRef>). */
export const CITED_VERSE = "inline-flex items-center gap-1.5 rounded-full border border-verses/40 bg-verses/10 px-2.5 py-1 font-sans text-xs font-medium text-ink no-underline transition-colors hover:border-verses max-sm:min-h-11 max-sm:px-3";

/* ---------- the count line of a list: sans, the number in ink, exact (never "3.2M") ---------- */
export function Tally({ n, noun, plural, of, children, className }: { n: number; noun: string; plural?: string; of?: number | null; children?: ReactNode; className?: string }) {
  return (
    <p className={cn("min-w-0 text-sm text-muted", className)} aria-live="polite">
      <span className="font-semibold tabular-nums text-ink">{nf(n)}</span> {n === 1 ? noun : plural ?? `${noun}s`}{of != null && <> of <span className="tabular-nums">{nf(of)}</span></>}{children}
    </p>
  );
}

/** "Explore its constellation": from a talk, a letter, a person or a place to the map of everything tied to it — the
 *  same link, in the same words, as beside "Often quoted together" on a verse page. `children` replaces the words;
 *  `button`: drawn as a small button, for a row of buttons in a page's heading. */
export function ConstellationLink({ kind, id, className, children, button }: { kind: "verse" | "person" | "place" | "talk" | "letter"; id: string; className?: string; children?: ReactNode; button?: boolean }) {
  return (
    <Link to={to.constellation(kind, id)} className={cn(button ? "btn btn-sm" : "inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent max-sm:min-h-11", className)}>
      <Orbit className="size-4 shrink-0" aria-hidden />{children ?? "Explore its constellation"}
    </Link>
  );
}

/** Selected look of a filter chip: the `.tab` look (accent on accent-soft), never a solid fill. */
export const CHIP_ON = "!border-accent/50 !bg-accent-soft !text-accent";

/** One row of filter chips with its name in front. On a phone the chips scroll sideways and the name stays put. */
export function FacetRow({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 sm:items-start", className)} role="group" aria-label={label}>
      <span aria-hidden className="label w-[6.25rem] shrink-0 sm:pt-[0.4rem]">{label}</span>
      <div className="scrollbar-thin -mr-4 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-1 pr-4 sm:mr-0 sm:flex-wrap sm:pr-0">{children}</div>
    </div>
  );
}
