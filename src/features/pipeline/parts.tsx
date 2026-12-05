/** Shared pieces of the pipeline pages and embeds: status vocabulary, meters, tooltips, chart frame, URL state. */
import { useCallback, useId, useState, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { CircleCheck, CircleDashed, CircleDot, CircleSlash, CircleX } from "lucide-react";
import { Segmented, nf, type Tone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to, verseLabel } from "@/lib/refs";
import type { KgKind } from "@/lib/kg";
import { s4Pct, type S4Collection, type S4CollectionKey, type S4Kind, type S4Status } from "@/lib/stage4";

/* ───────────────────────────── vocabulary ───────────────────────────── */

export const KIND_LABEL: Record<S4Kind, string> = { v: "Verse", l: "Lecture or conversation", t: "Letter", b: "Book chapter", s: "Song" };
export const KIND_PART: Record<S4Kind, [one: string, many: string]> = { v: ["verse", "verses"], l: ["segment", "segments"], t: ["letter", "letters"], b: ["chunk", "chunks"], s: ["chunk", "chunks"] };
/** Categorical series colour of a collection (the validated chart tokens, fixed order — never reassigned by rank or filter). */
export const SERIES: Record<S4CollectionKey, string> = { verses: "var(--chart-1)", lectures: "var(--chart-2)", letters: "var(--chart-3)", prose: "var(--chart-4)", songs: "var(--chart-5)" };
export const COLL_SHORT: Record<S4CollectionKey, string> = { verses: "Verses", lectures: "Lectures", letters: "Letters", prose: "Prose", songs: "Songs" };
export const COLL_TONE: Record<S4CollectionKey, Tone> = { verses: "verses", lectures: "lectures", letters: "letters", prose: "books", songs: "convo" };

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
export const STATUS: Record<S4Status, { label: string; short: string; tone: Tone; text: string; Icon: IconType }> = {
  complete: { label: "Stage 4 exists", short: "Complete", tone: "success", text: "text-success", Icon: CircleCheck },
  partial: { label: "Stage 4 partly exists", short: "Partial", tone: "warn", text: "text-warn", Icon: CircleDot },
  missing: { label: "Stage 4 missing", short: "Missing", tone: "danger", text: "text-danger", Icon: CircleX },
  pending: { label: "Not extracted yet", short: "Not extracted yet", tone: "neutral", text: "text-faint", Icon: CircleDashed },
  excluded: { label: "Not to be extracted", short: "Excluded", tone: "neutral", text: "text-faint", Icon: CircleSlash },
};
const TONE_SOFT: Partial<Record<Tone, string>> = {
  neutral: "border-line bg-raised text-muted", success: "border-success/30 bg-success/12 text-success", warn: "border-warn/30 bg-warn/12 text-warn", danger: "border-danger/30 bg-danger/12 text-danger",
};

/** Icon + words: the state is never carried by colour alone. */
export function StatusBadge({ status, children, className }: { status: S4Status; children?: ReactNode; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold leading-5", TONE_SOFT[s.tone], className)}>
      <s.Icon aria-hidden className="size-3.5 shrink-0" />{children ?? s.label}
    </span>
  );
}
export function StatusIcon({ status, className, title }: { status: S4Status; className?: string; title?: string }) {
  const s = STATUS[status];
  return <span title={title ?? s.label} className={cn("inline-flex shrink-0", s.text, className)}><s.Icon aria-hidden className="size-4" /><span className="sr-only">{title ?? s.label}</span></span>;
}

/** "5 of 5 segments have a stage 4 file" — one honest sentence for any item. */
export function statusSentence(kind: S4Kind, status: S4Status, found: number, expected: number): string {
  const [one, many] = KIND_PART[kind];
  if (status === "excluded") return "Marked upstream as not to be extracted: no stage 4 file is expected.";
  if (status === "pending") return `Not extracted yet: there is no stage 4 folder for songs${expected ? ` (${nf(expected)} ${expected === 1 ? one : many} waiting)` : ""}.`;
  if (expected === 1) return found ? "The stage 4 file exists." : "The stage 4 file does not exist.";
  if (status === "complete") return `All ${nf(expected)} ${many} have a stage 4 file.`;
  if (status === "partial") return `${nf(found)} of ${nf(expected)} ${many} have a stage 4 file; ${nf(expected - found)} ${expected - found === 1 ? "is" : "are"} missing.`;
  return `None of the ${nf(expected)} ${many} has a stage 4 file.`;
}

/** The reader-facing page of a stage 3 file. Prose chapters need their book code. */
export function stage3Route(kind: S4Kind, id: string, book?: string | null): string | null {
  if (kind === "v") return to.verse(id);
  if (kind === "l") return to.lecture(id);
  if (kind === "t") return to.letter(id);
  if (kind === "b") return book ? to.proseChapter(book, id) : null;
  return `/songs/${id}`;
}
export const kgKind = (kind: S4Kind): KgKind | null => (kind === "s" ? null : kind);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "1976-06-18" → "18 June 1976" · "1976-06-00" → "June 1976" · "1976-00-00" → "1976" (the corpus marks unknown days and months with 00). */
export function dateWords(d: string | null | undefined): string {
  if (!d) return "undated";
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  if (!y) return d;
  if (!m || m > 12) return String(y);
  return day ? `${day} ${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} ${y}`;
}
export const itemTitle = (kind: S4Kind, id: string, label?: string | null) => (kind === "v" ? verseLabel(id) : label || id);

/* ───────────────────────────── meter ───────────────────────────── */

const HATCH: CSSProperties = { backgroundImage: "repeating-linear-gradient(135deg, var(--warn) 0 3px, color-mix(in oklab, var(--warn) 35%, transparent) 3px 6px)" };

/**
 * Coverage meter of a set of stage 3 files: solid = stage 4 complete, hatched = partly, empty track = none.
 * `pending` draws the whole track dashed (collection not extracted yet). The words beside it carry the numbers.
 */
export function CoverageMeter({ complete, partial, none, pending, className, label }: { complete: number; partial: number; none: number; pending?: boolean; className?: string; label: string }) {
  const total = complete + partial + none;
  const w = (n: number) => (total ? `${Math.max((n / total) * 100, n ? 0.75 : 0)}%` : "0%");
  return (
    <div role="img" aria-label={label} className={cn("flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full", pending ? "border border-dashed border-line-strong bg-transparent" : "bg-raised", className)}>
      {complete > 0 && <span className="h-full rounded-full bg-success" style={{ width: w(complete) }} />}
      {partial > 0 && <span className="h-full rounded-full" style={{ width: w(partial), ...HATCH }} />}
    </div>
  );
}
export const hatchStyle = HATCH;

/** Coverage of a collection in words, e.g. "6,477 of 6,582 · 98.4%". */
export function coverageWords(c: Pick<S4Collection, "complete" | "partial" | "stage3Files">) {
  return `${nf(c.complete)} of ${nf(c.stage3Files)} · ${s4Pct(c.complete, c.stage3Files)}`;
}

/* ───────────────────────────── tooltip (one floating layer per chart) ───────────────────────────── */

interface TipState { x: number; top: number; below: boolean; content: ReactNode }
/** A single hover/focus tooltip shared by all marks of a chart. It only repeats what the mark's label and the table view already say. */
export function useTip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const id = useId();
  const show = useCallback((el: Element, content: ReactNode) => {
    const r = el.getBoundingClientRect();
    const below = r.top < 150;
    const half = Math.min(150, window.innerWidth / 2 - 8);
    setTip({ x: Math.min(Math.max(r.left + r.width / 2, half + 8), window.innerWidth - half - 8), top: below ? r.bottom + 8 : r.top - 8, below, content });
  }, []);
  const hide = useCallback(() => setTip(null), []);
  const node = tip && typeof document !== "undefined"
    ? createPortal(
      <div id={id} role="tooltip" style={{ position: "fixed", left: tip.x, top: tip.top, transform: `translate(-50%, ${tip.below ? "0" : "-100%"})`, maxWidth: "min(300px, calc(100vw - 16px))" }}
        className="popover pointer-events-none z-[80] rounded-lg px-3 py-2 text-xs leading-5 text-ink">{tip.content}</div>, document.body)
    : null;
  return { show, hide, node, id };
}
export function TipRows({ title, rows, foot }: { title: ReactNode; rows: [label: string, value: ReactNode][]; foot?: ReactNode }) {
  return (
    <div className="min-w-40">
      <div className="mb-1 font-semibold text-ink">{title}</div>
      <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
        {rows.map(([l, v]) => <div key={l} className="contents"><dt className="text-muted">{l}</dt><dd className="text-right font-medium text-ink">{v}</dd></div>)}
      </dl>
      {foot && <div className="mt-1.5 text-faint">{foot}</div>}
    </div>
  );
}

/* ───────────────────────────── chart frame with a table twin ───────────────────────────── */

export type ChartView = "chart" | "table";
/** Card around a figure: title, one-line reading aid, and a Chart/Table switch so every figure can be read as plain rows. */
export function Figure({ title, lede, controls, chart, table, legend, footer, className, initial = "chart", view, onView }: {
  title: string; lede?: ReactNode; controls?: ReactNode; chart: ReactNode; table: ReactNode; legend?: ReactNode; footer?: ReactNode; className?: string;
  initial?: ChartView; view?: ChartView; onView?: (v: ChartView) => void;
}) {
  const [own, setOwn] = useState<ChartView>(initial);
  const v = view ?? own, set = onView ?? setOwn;
  const hid = useId();
  return (
    <section aria-labelledby={hid} className={cn("card min-w-0 p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 id={hid} className="font-display text-lg font-semibold text-ink">{title}</h3>
          {lede && <p className="mt-0.5 max-w-2xl text-pretty text-sm text-muted">{lede}</p>}
        </div>
        <Segmented size="sm" aria-label={`${title}: view as`} value={v} onChange={set} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
      </div>
      {controls && <div className="mt-3 flex flex-wrap items-center gap-2">{controls}</div>}
      {legend && v === "chart" && <div className="mt-3">{legend}</div>}
      <div className="mt-4 min-w-0">{v === "chart" ? chart : table}</div>
      {footer && <div className="mt-3 text-xs text-faint">{footer}</div>}
    </section>
  );
}

/** Legend row: swatch + label (+ value). Text stays in text tokens; the swatch carries the identity. */
export function Legend({ items, className }: { items: { label: string; color?: string; style?: CSSProperties; value?: ReactNode; hollow?: boolean; dashed?: boolean }[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted", className)}>
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2.5 shrink-0 rounded-[3px]", it.hollow && "border border-line-strong", it.dashed && "border border-dashed border-line-strong")} style={it.hollow || it.dashed ? undefined : { background: it.color, ...it.style }} />
          <span>{it.label}</span>{it.value != null && <span className="font-medium text-ink">{it.value}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Plain data table used as the accessible twin of the figures (scrolls sideways inside its card on phones). */
export function DataTable({ head, rows, caption, numeric, className, wrap }: { head: ReactNode[]; rows: ReactNode[][]; caption: string; numeric?: number[]; className?: string; wrap?: boolean }) {
  const num = new Set(numeric ?? []);
  // wrap: long identifiers break inside their cells so that the table fits a wide card (it still scrolls sideways on a phone)
  return (
    <div className={cn("scrollbar-thin overflow-auto rounded-lg border border-line", !wrap && "max-h-[26rem]", className)}>
      <table className={cn("w-full border-collapse text-sm", wrap ? "min-w-[56rem] [&_td]:align-top [&_td]:[overflow-wrap:anywhere] [&_tbody_th]:align-top" : "min-w-max")}>
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-[1] bg-raised text-left text-xs uppercase tracking-wide text-faint">
          <tr>{head.map((h, i) => <th key={i} scope="col" className={cn("px-3 py-2 font-medium", num.has(i) && "text-right")}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line">
              {r.map((c, j) => j === 0
                ? <th key={j} scope="row" className="px-3 py-1.5 text-left font-medium text-ink">{c}</th>
                : <td key={j} className={cn("px-3 py-1.5 text-muted", num.has(j) && "text-right tabular-nums")}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ───────────────────────────── URL state ───────────────────────────── */

/** Search params as page state: `set({ st: "missing", q: null })` replaces the entry and keeps the scroll position. */
export function useParams2() {
  const [sp, setSp] = useSearchParams();
  const set = useCallback((patch: Record<string, string | null | undefined>) => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") next.delete(k); else next.set(k, v); }
      return next;
    }, { replace: true, preventScrollReset: true });
  }, [setSp]);
  return [sp, set] as const;
}
