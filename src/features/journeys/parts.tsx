/* Small visual pieces shared by the gallery, the journey page and the journey bar. Colours are theme tokens only:
   a stop's kind always wears its collection colour (talks teal, letters rose, verses saffron, books indigo) and is
   always named in text beside it; progress wears the accent. */
import { useState, type CSSProperties, type ReactNode } from "react";
import { BookOpen, BookText, Check, Hourglass, ListChecks, Mail, MapPin, Mic, ScrollText, Sparkles, type LucideIcon } from "lucide-react";
import { catLabel } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { bucketValue, nf, type Bucket, type GroupKey, type Journey, type SparkData, type Stop, type StopKind } from "./definitions";

export const KIND: Record<StopKind, { label: string; one: string; many: string; color: string; Icon: LucideIcon }> = {
  talk: { label: "Talk", one: "talk", many: "talks", color: "var(--c-lectures)", Icon: Mic },
  letter: { label: "Letter", one: "letter", many: "letters", color: "var(--c-letters)", Icon: Mail },
  verse: { label: "Verse", one: "verse", many: "verses", color: "var(--c-verses)", Icon: ScrollText },
  chapter: { label: "Chapter", one: "chapter", many: "chapters", color: "var(--c-verses)", Icon: BookOpen },
  prose: { label: "Book chapter", one: "book chapter", many: "book chapters", color: "var(--c-books)", Icon: BookText },
};
const KIND_ORDER: StopKind[] = ["talk", "letter", "verse", "chapter", "prose"];
export const tint = (color: string, pct = 16) => `color-mix(in oklab, ${color} ${pct}%, transparent)`;
/** Fill of a chart mark or legend swatch: the plain collection colour. Talks and letters share most charts, and the
    site's teal and rose are hard to tell apart with red-green colour blindness (worst in the dark theme), so the two
    never differ by hue alone: in a bar talks are always at the base and letters above them with a gap between, the
    legend lists the kinds in that order with their icons and counts, and every bar reads out its numbers. */
export const fillOf = (kind: StopKind): CSSProperties => ({ backgroundColor: KIND[kind].color });

export const GROUPS: { key: GroupKey; label: string; hint: string; Icon: LucideIcon }[] = [
  { key: "time", label: "Through time", hint: "Periods and single years, in date order.", Icon: Hourglass },
  { key: "places", label: "Through places", hint: "The places with the most talks and letters, visit by visit.", Icon: MapPin },
  { key: "books", label: "Through the books", hint: "Classes in the order of the verses, and single verses followed across the years.", Icon: BookOpen },
  { key: "plans", label: "Reading plans", hint: "The books themselves, divided into days and sittings.", Icon: ListChecks },
  { key: "occasion", label: "By occasion", hint: "Talks grouped by the kind of occasion recorded for them.", Icon: Sparkles },
];

const countCache = new WeakMap<Journey, [StopKind, number][]>();
/** Stops of a journey per kind, in a fixed kind order. */
export function kindCounts(j: Journey): [StopKind, number][] {
  let c = countCache.get(j);
  if (!c) {
    const m = new Map<StopKind, number>(); for (const s of j.stops) m.set(s.kind, (m.get(s.kind) ?? 0) + 1);
    c = KIND_ORDER.flatMap((k) => (m.has(k) ? [[k, m.get(k)!] as [StopKind, number]] : []));
    countCache.set(j, c);
  }
  return c;
}
/** The legend of every sparkline: which colour is which kind, with its count. */
export function KindLegend({ j, className }: { j: Journey; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted tabular-nums", className)}>
      {kindCounts(j).map(([k, n]) => (
        <li key={k} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-[3px]" style={fillOf(k)} />
          <KindIcon kind={k} />
          {nf(n)} {n === 1 ? KIND[k].one : KIND[k].many}
        </li>
      ))}
    </ul>
  );
}

/** The kind's own icon, in a text colour: the shape that goes with the colour of the swatch beside it. */
function KindIcon({ kind }: { kind: StopKind }) { const I = KIND[kind].Icon; return <I aria-hidden className="size-3 text-faint" />; }

export function KindBadge({ stop, className }: { stop: Stop; className?: string }) {
  const k = KIND[stop.kind];
  const label = stop.kind === "talk" && stop.cat && stop.cat !== "unknown" ? catLabel(stop.cat) : k.label;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-ink max-sm:text-xs", className)} style={{ background: tint(k.color) }}>
      <k.Icon aria-hidden className="size-3" style={{ color: k.color }} />{label}
    </span>
  );
}

/** Circular progress: a percentage while under way, a quiet filled seal with a check once complete. */
export function ProgressRing({ value, size = 44, stroke = 4, label, children }: { value: number; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const v = Math.min(1, Math.max(0, value)); const done = v >= 1;
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  return (
    <span role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}
      className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill={done ? "var(--accent-soft)" : "none"} stroke="var(--line)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: "stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-semibold tabular-nums text-ink" style={{ fontSize: Math.max(10, Math.round(size * 0.24)) }}>
        {children ?? (done ? <Check className="text-accent" style={{ width: size * 0.42, height: size * 0.42 }} strokeWidth={2.6} /> : `${v > 0 ? Math.max(1, Math.round(v * 100)) : 0}%`)}
      </span>
    </span>
  );
}

/** Sparkline of thin stacked bars (one colour per kind), anchored to a baseline; hovering or focusing a bar reads out
    its period and value in the caption. With onPick the bars are buttons that jump into the itinerary. Under the bars
    the scale is written out (R11): what a bar counts and the highest value, and a key to the colours when the strip
    mixes kinds — `legend={false}` where the page already names the unit and the kinds above the strip. */
export function Spark({ data, height = 36, onPick, className, legend = true }: { data: SparkData; height?: number; onPick?: (b: Bucket) => void; className?: string; legend?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const b = hover != null ? data.buckets[hover] : null;
  const first = data.buckets[0], last = data.buckets[data.buckets.length - 1];
  const what = `${data.mode === "words" ? "Words" : "Stops"} per ${data.unit}`;
  const kinds = KIND_ORDER.filter((k) => data.buckets.some((bk) => bk.parts.some(([kind]) => kind === k)));
  // the ends of the axis: a bar per stop of a reading plan is named by its place ("Day 1 … Day 18"), not by the stop's
  // title, which would be cut (WCAG 1.4.12); the title shows when the bar is pointed at
  const byStop = data.mode === "words" && !/^\d/.test(data.unit);
  const end = (i: number) => (byStop ? `${data.unit[0].toUpperCase()}${data.unit.slice(1)} ${nf(i + 1)}` : data.buckets[i].label);
  return (
    <figure className={cn("m-0 min-w-0", className)}>
      <div role={onPick ? "group" : "img"} aria-label={`${what}, from ${first.label} to ${last.label}. Highest: ${nf(data.max)}.`}
        className="flex items-end gap-0.5 border-b border-line" style={{ height }} onMouseLeave={() => setHover(null)}>
        {data.buckets.map((bk, i) => {
          const title = `${bk.label} · ${bucketValue(bk, data.mode)}`;
          const cls = cn("flex h-full min-w-0 flex-1 flex-col-reverse gap-0.5 transition-opacity", hover != null && hover !== i && "opacity-40");
          const bars = bk.parts.map(([kind, v]) => (
            <span key={kind} className="block w-full last:rounded-t-[3px]" style={{ height: `${(v / data.max) * 100}%`, minHeight: 2, ...fillOf(kind) }} />
          ));
          return onPick && bk.total > 0
            ? <button key={i} type="button" title={title} aria-label={title} onClick={() => onPick(bk)} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                className={cn(cls, "relative cursor-pointer rounded-t-[3px] focus-visible:z-10 focus-visible:bg-accent-soft")}>{bars}</button>
            : <div key={i} title={title} onMouseEnter={() => setHover(i)} className={cls}>{bars}</div>;
        })}
      </div>
      <figcaption className="mt-1 text-xs tabular-nums text-faint">
        <span className="flex justify-between gap-2">
          <span className={cn("min-w-0", b ? "truncate" : "[overflow-wrap:anywhere]")}>{b ? b.label : end(0)}</span>
          <span className={cn("min-w-0 text-right", b ? "shrink-0 text-muted" : "max-w-[48%] [overflow-wrap:anywhere]")}>{b ? bucketValue(b, data.mode) : end(data.buckets.length - 1)}</span>
        </span>
        <span className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3">
          <span>{legend ? `${what.toLowerCase()} · ` : ""}highest {data.mode === "words" ? `${nf(data.max)} words` : nf(data.max)}</span>
          {legend && kinds.length > 1 && (
            <span className="inline-flex items-center gap-2">
              {kinds.map((k) => <span key={k} className="inline-flex items-center gap-1"><span aria-hidden className="size-2 rounded-[2px]" style={fillOf(k)} />{KIND[k].many}</span>)}
            </span>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
