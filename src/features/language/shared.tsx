import { useEffect, useRef, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Search, X } from "lucide-react";
import { fold } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { compact } from "@/components/ui";

export const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
/** Shard key for a word / first line: a–z of the diacritic-folded text, "_" otherwise (same rule as the index builder). */
export const shardOf = (s: string): string => { const c = fold(s.trim())[0]; return c && c >= "a" && c <= "z" ? c : "_"; };
/** Search key: diacritics folded, punctuation and spaces removed — so "dharmaksetre" finds "dharma-kṣetre". */
export const squash = (s: string) => fold(s).replace(/[^a-z0-9]+/g, "");
/* Every book of scripture is of the one collection "verses" and takes its colour. (The other collection colours mean
   talks, letters, prose books and songs — and nothing else — so the books are told apart by their names, not by hue.) */
export const BOOK_TEXT: Record<string, string> = { BG: "text-verses", SB: "text-verses", CC: "text-verses", ISO: "text-verses", NOI: "text-verses" };
export const BOOK_BG: Record<string, string> = { BG: "bg-verses", SB: "bg-verses", CC: "bg-verses", ISO: "bg-verses", NOI: "bg-verses" };

/** A–Z tab strip (plus "#" for everything that does not start with a Latin letter). Scrolls sideways on phones. */
export function LetterTabs({ value, onChange, counts, label }: { value: string; onChange: (l: string) => void; counts?: Record<string, number>; label: string }) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => { active.current?.scrollIntoView({ block: "nearest", inline: "center" }); }, [value]);
  const letters = [...LETTERS, ...(!counts || counts["_"] ? ["_"] : [])];
  return (
    <div role="tablist" aria-label={label} className="scrollbar-thin -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
      {letters.map((l) => {
        const n = counts?.[l];
        const on = l === value;
        const none = counts != null && !n;
        return (
          <button key={l} ref={on ? active : undefined} role="tab" type="button" aria-selected={on} disabled={none} onClick={() => onChange(l)}
            aria-label={`${l === "_" ? "Other" : l.toUpperCase()}${n != null ? `, ${n} entries` : ""}`}
            className={cn("flex min-w-11 shrink-0 flex-col items-center justify-center rounded-xl border px-2 py-1.5 transition-colors max-sm:min-h-11",
              on ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-accent/50 hover:text-ink",
              none && "cursor-not-allowed opacity-40 hover:border-line hover:text-muted")}>
            <span className="font-display text-lg font-semibold leading-none">{l === "_" ? "#" : l.toUpperCase()}</span>
            {counts && <span className="mt-1 text-xs tabular-nums leading-none text-faint">{compact(n ?? 0)}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; autoFocus?: boolean }) {
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-accent" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus}
        autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
        className="w-full rounded-2xl border border-line bg-surface py-3.5 pl-12 pr-11 font-serif text-lg text-ink outline-none transition placeholder:font-sans placeholder:text-base placeholder:text-faint focus:border-accent [&::-webkit-search-cancel-button]:hidden" />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange("")} className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink max-sm:right-0.5 max-sm:size-11">
          <X className="size-4" />
        </button>
      )}
    </label>
  );
}

/** Fixed-row-height virtual list inside its own scroll box (no taller than its rows); jumps back to the top whenever the item set changes. */
export function VirtualList<X>({ items, row, rowHeight = 60, className, label }: { items: X[]; row: (x: X, i: number) => ReactNode; rowHeight?: number; className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: items.length, getScrollElement: () => ref.current, estimateSize: () => rowHeight, overscan: 12 });
  useEffect(() => { ref.current?.scrollTo({ top: 0 }); }, [items]);
  return (
    <div ref={ref} role="list" aria-label={label} tabIndex={0} style={{ height: items.length * rowHeight + 2 }}
      className={cn("card scrollbar-thin max-h-[min(70vh,44rem)] overflow-y-auto overscroll-contain", className)}>
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map((it) => (
          <div key={it.key} role="listitem" style={{ position: "absolute", top: 0, left: 0, right: 0, height: rowHeight, transform: `translateY(${it.start}px)` }}>
            {row(items[it.index], it.index)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Highlight the part of an IAST string that matches a squashed (folded, punctuation-free) query. */
export function Hit({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  // map squashed positions back to original string indices
  const map: number[] = []; let sq = "";
  for (let i = 0; i < text.length; i++) {
    const f = squash(text[i]);
    for (let k = 0; k < f.length; k++) { map.push(i); sq += f[k]; }
  }
  const at = sq.indexOf(q);
  if (at < 0) return <>{text}</>;
  const start = map[at]; let end = map[at + q.length - 1] + 1;
  while (end < text.length && squash(text[end]) === "" && /\p{M}/u.test(text[end])) end++; // keep combining marks with their base letter
  return <>{text.slice(0, start)}<mark className="rounded bg-accent-soft px-0.5 text-accent">{text.slice(start, end)}</mark>{text.slice(end)}</>;
}
