/**
 * Search by meaning — small pieces shared by the page and the rail: the collection colours, dates, emphasis, the
 * "in view" trigger and the list of passages close in meaning.
 */
import { Fragment, useEffect, useState, type ReactNode, type RefObject } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/cn";
import { fmtDate } from "@/lib/refs";
import type { SemKind } from "./core";
import { isMissing, neighbours, neighboursOfUnits, type Neighbour } from "./engine";

/** One colour per collection (docs/DESIGN_RULES.md R2): every kind of talk is the lectures colour. */
export const KIND_META: Record<SemKind, { label: string; plural: string; badge: string; dot: string }> = {
  // badge text: the collection colour with a fifth of ink, 4.5:1 on its own tint in every theme (A9b-11; as ui.tsx Badge)
  verse: { label: "Verse", plural: "Verses", badge: "bg-verses/15 text-[color-mix(in_srgb,var(--c-verses)_80%,var(--ink))] border-verses/30", dot: "bg-verses" },
  talk: { label: "Talk", plural: "Talks", badge: "bg-lectures/15 text-[color-mix(in_srgb,var(--c-lectures)_80%,var(--ink))] border-lectures/30", dot: "bg-lectures" },
  letter: { label: "Letter", plural: "Letters", badge: "bg-letters/15 text-[color-mix(in_srgb,var(--c-letters)_80%,var(--ink))] border-letters/30", dot: "bg-letters" },
  book: { label: "Book", plural: "Books", badge: "bg-books/15 text-[color-mix(in_srgb,var(--c-books)_80%,var(--ink))] border-books/30", dot: "bg-books" },
};

export function KindBadge({ kind, className }: { kind: SemKind; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-semibold uppercase tracking-wider", KIND_META[kind].badge, className)}>
      {KIND_META[kind].label}
    </span>
  );
}

/** "1966" stays "1966", "1972-05" is "May 1972", a full date is "2 May 1972". */
export function when(d: string | null | undefined): string {
  if (!d) return "";
  const parts = d.split("-");
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return fmtDate(d, { year: "numeric", month: "short" });
  return fmtDate(d, { year: "numeric", month: "short", day: "numeric" });
}

/** The text with its **bold** and *italic* runs, as the reading pages show them; nothing else is changed. */
export function Emph({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/\*\*([^*]+)\*\*|\*([^*\n]+)\*/g)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? <strong key={m.index} className="font-semibold">{m[1]}</strong> : <em key={m.index}>{m[2]}</em>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  // an emphasis that opened before the excerpt or closes after it leaves a lone marker: not shown
  return <>{out.map((p, i) => <Fragment key={i}>{typeof p === "string" ? p.replace(/\*+/g, "") : p}</Fragment>)}</>;
}

/** True once the element has come within `margin` of the window (and stays true). */
export function useInView(ref: RefObject<Element | null>, margin = "400px"): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); } }, { rootMargin: `${margin} 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, seen]);
  return seen;
}

/** Second line of a passage: its book or category, its part, its date and place. A talk or a letter that carries no
 *  date says "Undated" (an empty line would read as a fault); verses and books have no date. */
export function subLine(n: { kind: SemKind; sub?: string; date?: string | null; place?: string | null }): string {
  const date = when(n.date) || (n.kind === "talk" || n.kind === "letter" ? "Undated" : "");
  return [n.sub, date, n.place].filter(Boolean).join(" · ");
}

export type NeighbourSource = { units: number[] } | { kind: SemKind; id: string; seg?: number | null };

/** Passages close in meaning (the neighbour files), as a quiet list of links. Loads when `enabled`. */
export function useNeighbours(src: NeighbourSource, limit: number, enabled: boolean) {
  const key = "units" in src ? ["sem-nb", "units", src.units.join(","), limit] : ["sem-nb", src.kind, src.id, src.seg ?? null, limit];
  return useQuery({
    queryKey: key,
    queryFn: () => ("units" in src ? neighboursOfUnits(src.units, limit) : neighbours(src.kind, src.id, { seg: src.seg, limit })),
    enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: (n, e) => !isMissing(e) && n < 1,
  });
}

export function NeighbourList({ items, className }: { items: Neighbour[]; className?: string }) {
  return (
    <ul className={cn("divide-y divide-line", className)}>
      {items.map((n) => (
        <li key={n.i}>
          <Link to={n.href} data-nb={n.kind} className="group flex min-h-11 items-start gap-2.5 rounded-md py-2 outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <span aria-hidden className={cn("mt-[0.45rem] size-2 shrink-0 rounded-full", KIND_META[n.kind].dot)} />
            <span className="min-w-0">
              <span className="block text-sm font-medium leading-snug text-ink group-hover:text-accent">{n.title}</span>
              <span className="block text-xs text-muted"><span className="sr-only">{KIND_META[n.kind].label}: </span>{subLine(n)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NeighbourSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-hidden className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-start gap-2.5 py-2.5">
          <span className="skeleton mt-1 size-2 shrink-0 rounded-full" />
          <span className="min-w-0 flex-1 space-y-1.5"><span className="skeleton block h-3.5" style={{ width: `${[62, 48, 70, 55, 66, 44, 58, 51][i % 8]}%` }} /><span className="skeleton block h-3 w-1/3" /></span>
        </div>
      ))}
    </div>
  );
}
