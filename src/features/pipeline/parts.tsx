/** Shared pieces of the coverage pages and embeds: the public vocabulary, status marks, meters, tooltips, chart frame, URL state. */
import { useCallback, useId, useState, type ComponentType, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { CircleCheck, CircleDashed, CircleDot, CircleSlash } from "lucide-react";
import { nf, type Tone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to, verseLabel } from "@/lib/refs";
import type { KgKind } from "@/lib/kg";
import { s4Pct, type S4Collection, type S4CollectionKey, type S4Kind, type S4Status, type S4Summary } from "@/lib/stage4";

/* ───────────────────────────── vocabulary ─────────────────────────────
   One public word per thing. A "knowledge file" is the extraction file made from a text; a text either has it ("extracted"),
   is "waiting" for it, or no file is "planned" for it. The words of the people who run the extraction (stage 3, stage 4,
   orphans, quarantine, alias twins…) appear only in the closed "Technical details" sections, each with its explanation. */

export const KIND_LABEL: Record<S4Kind, string> = { v: "Verse", l: "Talk", t: "Letter", b: "Book chapter", s: "Song" };
/** the text itself, in a sentence: "this verse", "this talk" */
export const KIND_UNIT: Record<S4Kind, string> = { v: "verse", l: "talk", t: "letter", b: "chapter", s: "song" };
/** what one knowledge file is made from */
export const KIND_PART: Record<S4Kind, [one: string, many: string]> = { v: ["verse", "verses"], l: ["segment", "segments"], t: ["letter", "letters"], b: ["part", "parts"], s: ["part", "parts"] };
/** The five collections under their public names (R2: one colour each, and those colours mean nothing else). */
export const COLL_SHORT: Record<S4CollectionKey, string> = { verses: "Verses", lectures: "Talks", letters: "Letters", prose: "Books", songs: "Songs" };
export const COLL_UNIT: Record<S4CollectionKey, [one: string, many: string]> = { verses: ["verse", "verses"], lectures: ["talk", "talks"], letters: ["letter", "letters"], prose: ["book chapter", "book chapters"], songs: ["song", "songs"] };
export const SERIES: Record<S4CollectionKey, string> = { verses: "var(--c-verses)", lectures: "var(--c-lectures)", letters: "var(--c-letters)", prose: "var(--c-books)", songs: "var(--c-songs)" };
export const COLL_TONE: Record<S4CollectionKey, Tone> = { verses: "verses", lectures: "lectures", letters: "letters", prose: "books", songs: "songs" };

/** Texts still waiting for their knowledge file. Texts for which none is planned are not waiting (they are inside `none` in the index). */
export const waitingOf = (c: { none: number; excluded: number }) => Math.max(0, c.none - c.excluded);

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
export const STATUS: Record<S4Status, { label: string; short: string; tone: Tone; text: string; Icon: IconType }> = {
  complete: { label: "Knowledge file extracted", short: "Has a file", tone: "success", text: "text-success", Icon: CircleCheck },
  partial: { label: "Knowledge file partly extracted", short: "Partly extracted", tone: "warn", text: "text-warn", Icon: CircleDot },
  missing: { label: "Knowledge file not extracted yet", short: "Waiting", tone: "neutral", text: "text-muted", Icon: CircleDashed },
  pending: { label: "Knowledge file not extracted yet", short: "Waiting", tone: "neutral", text: "text-muted", Icon: CircleDashed },
  excluded: { label: "No knowledge file planned", short: "Not planned", tone: "neutral", text: "text-faint", Icon: CircleSlash },
};
const TONE_SOFT: Partial<Record<Tone, string>> = {
  neutral: "border-line bg-raised text-muted", success: "border-success/30 bg-success/12 text-success", warn: "border-warn/30 bg-warn/12 text-warn", danger: "border-danger/30 bg-danger/12 text-danger",
};

/** Icon + words: the state is never carried by colour alone. */
export function StatusBadge({ status, children, className }: { status: S4Status; children?: ReactNode; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold leading-5", TONE_SOFT[s.tone], className)}>
      <s.Icon aria-hidden className="size-3.5 shrink-0" />{children ?? s.short}
    </span>
  );
}
export function StatusIcon({ status, className, title }: { status: S4Status; className?: string; title?: string }) {
  const s = STATUS[status];
  return <span title={title ?? s.label} className={cn("inline-flex shrink-0", s.text, className)}><s.Icon aria-hidden className="size-4" /><span className="sr-only">{title ?? s.label}</span></span>;
}
/** The status as it stands in a list row: mark and word, both in the text colour of the state. */
export function StatusWord({ status, children, className }: { status: S4Status; children?: ReactNode; className?: string }) {
  const s = STATUS[status];
  return <span className={cn("inline-flex min-w-0 items-center gap-1.5", status === "complete" ? "text-ink" : "text-muted", className)}><s.Icon aria-hidden className={cn("size-4 shrink-0", s.text)} /><span>{children ?? s.short}</span></span>;
}

/** One plain sentence for any text: does it have its knowledge file? */
export function statusSentence(kind: S4Kind, status: S4Status, found: number, expected: number): string {
  const unit = KIND_UNIT[kind], [, many] = KIND_PART[kind];
  if (status === "excluded") return `No knowledge file is planned for this ${unit}.`;
  if (status === "pending" || status === "missing") return `This ${unit} is waiting: its knowledge file has not been extracted yet.`;
  if (status === "complete") return expected > 1 ? `All ${nf(expected)} ${many} of this ${unit} have their knowledge file.` : `This ${unit} has its knowledge file.`;
  return `${nf(found)} of the ${nf(expected)} ${many} of this ${unit} have their knowledge file; ${nf(expected - found)} ${expected - found === 1 ? "is" : "are"} waiting.`;
}

/** The reading page of a text. Book chapters need their book code. */
export function stage3Route(kind: S4Kind, id: string, book?: string | null): string | null {
  if (kind === "v") return to.verse(id);
  if (kind === "l") return to.lecture(id);
  if (kind === "t") return to.letter(id);
  if (kind === "b") return book ? to.proseChapter(book, id) : null;
  return to.song(id);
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
/** "1974-12" → "December 1974" · "1974-00" → "1974, month unknown" */
export function monthWords(key: string, short = false): string {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  if (!m) return key;
  const mm = Number(m[2]);
  if (mm < 1 || mm > 12) return `${m[1]}, month unknown`;
  return `${short ? MONTHS[mm - 1].slice(0, 3) : MONTHS[mm - 1]} ${m[1]}`;
}
export const itemTitle = (kind: S4Kind, id: string, label?: string | null) => (kind === "v" ? verseLabel(id) : label || id);
export const plural = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`;

/** Native selects of the coverage pages (D102): the shared input look, pill-shaped; 44 px high on a phone. */
export const SELECT = "input h-11 w-auto max-w-full cursor-pointer rounded-full py-0 pl-3 pr-2 text-sm sm:h-8";

/* ───────────────────────────── meter ───────────────────────────── */

/** Waiting: hatched in the text colour, so that it reads the same beside every collection colour. */
export const WAIT_HATCH: CSSProperties = {
  backgroundImage: "repeating-linear-gradient(135deg, color-mix(in oklab, var(--ink) 62%, transparent) 0 1.5px, transparent 1.5px 5px)",
  boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--ink) 55%, transparent)",
};
const PART_HATCH: CSSProperties = { backgroundImage: "repeating-linear-gradient(135deg, var(--warn) 0 3px, color-mix(in oklab, var(--warn) 35%, transparent) 3px 6px)" };
export const hatchStyle = PART_HATCH;
/** Not planned: an empty dotted outline. */
export const SKIP_STYLE: CSSProperties = { boxShadow: "inset 0 0 0 1px var(--faint)", backgroundImage: "radial-gradient(var(--faint) 0.7px, transparent 0.9px)", backgroundSize: "4px 4px" };

/**
 * Coverage of a set of texts on one bar: solid = has its knowledge file (in `color`, the collection's own), hatched = waiting,
 * dotted = not planned. Widths are exact shares of the texts; a non-empty share is never thinner than 3 px. The words beside it carry the numbers.
 */
export function CoverageMeter({ complete, partial = 0, waiting, none, excluded = 0, color = "var(--success)", className, label }: {
  complete: number; partial?: number; waiting?: number; excluded?: number; color?: string; className?: string;
  /** what the bar says, for readers who cannot see it; leave out when the words stand right beside it */
  label?: string;
  /** older callers: everything that has no file (waiting and not planned together) */
  none?: number; pending?: boolean;
}) {
  const seg = (n: number, style: CSSProperties, key: string) => n > 0 && <span key={key} className="h-full min-w-[3px] rounded-[3px]" style={{ flex: `${n} 0 0`, ...style }} />;
  return (
    <div role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("flex h-2.5 w-full gap-0.5", className)}>
      {seg(complete, { background: color }, "c")}{seg(partial, PART_HATCH, "p")}{seg(waiting ?? Math.max(0, (none ?? 0) - excluded), WAIT_HATCH, "w")}{seg(excluded, SKIP_STYLE, "x")}
    </div>
  );
}

/**
 * Every text of the corpus on one bar: one stretch per collection, as wide as its number of texts, in the collection's colour;
 * inside it, the waiting texts are hatched and those without a planned file dotted.
 */
export function CollectionBar({ s, className, legend = true }: { s: Pick<S4Summary, "order" | "collections">; className?: string; legend?: boolean }) {
  const colls = s.order.map((k) => s.collections[k]);
  const seg = (n: number, style: CSSProperties, key: string) => n > 0 && <span key={key} className="h-full min-w-[3px] rounded-[2px]" style={{ flex: `${n} 0 0`, ...style }} />;
  const anyPartial = colls.some((c) => c.partial > 0), anyExcluded = colls.some((c) => c.excluded > 0);
  return (
    <div className={cn("min-w-0", className)}>
      <div role="img" aria-label={colls.map((c) => `${COLL_SHORT[c.key]}: ${nf(c.complete)} of ${nf(c.stage3Files)} have their knowledge file`).join("; ")} className="flex h-3 w-full gap-1">
        {colls.map((c) => (
          <span key={c.key} className="flex h-full min-w-[6px] gap-px" style={{ flex: `${c.stage3Files} 0 0` }}>
            {seg(c.complete, { background: SERIES[c.key] }, "c")}{seg(c.partial, PART_HATCH, "p")}{seg(waitingOf(c), WAIT_HATCH, "w")}{seg(c.excluded, SKIP_STYLE, "x")}
          </span>
        ))}
      </div>
      {legend && (
        <Legend className="mt-2.5" items={[
          ...colls.map((c) => ({ label: COLL_SHORT[c.key], color: SERIES[c.key] })),
          ...(anyPartial ? [{ label: "Partly extracted", style: PART_HATCH }] : []),
          { label: "Waiting", style: WAIT_HATCH },
          ...(anyExcluded ? [{ label: "Not planned", style: SKIP_STYLE }] : []),
        ]} />
      )}
    </div>
  );
}

/** Coverage of a collection in words, e.g. "6,538 of 6,582 · 99.3%". */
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

/* ───────────────────────────── one choice among its peers (R7: the .tab look) ───────────────────────────── */

export interface ChoiceOption<T extends string = string> { value: T; label: ReactNode; count?: ReactNode; title?: string }
/** A radiogroup of pills. The chosen one wears the site's one "selected" look; arrow keys move, as in any radiogroup. */
export function Choice<T extends string>({ options, value, onChange, size = "md", className, "aria-label": ariaLabel }: {
  options: ChoiceOption<T>[]; value: T; onChange: (v: T) => void; size?: "sm" | "md"; className?: string; "aria-label": string;
}) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step && e.key !== "Home" && e.key !== "End") return;
    const els = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-choice]"));
    const i = els.indexOf(document.activeElement as HTMLButtonElement);
    if (!els.length) return;
    e.preventDefault();
    const j = e.key === "Home" ? 0 : e.key === "End" ? els.length - 1 : (Math.max(i, 0) + step + els.length) % els.length;
    els[j].focus();
    onChange(els[j].dataset.choice as T);
  };
  return (
    <div role="radiogroup" aria-label={ariaLabel} onKeyDown={onKey} className={cn("flex min-w-0 flex-wrap items-center gap-1", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} data-choice={o.value} title={o.title} onClick={() => onChange(o.value)}
            className={cn("tab min-h-11 shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring", size === "sm" ? "px-2.5 py-1 text-xs sm:min-h-7" : "px-3 py-1.5 sm:min-h-8")}>
            {o.label}{o.count != null && <span className={cn("tabular-nums", on ? "opacity-80" : "text-faint")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── chart frame with a table twin ───────────────────────────── */

export type ChartView = "chart" | "table";
/** Card around a figure: title, one-line reading aid, legend, and a Chart/Table switch so every figure can be read as plain rows. */
export function Figure({ title, lede, controls, chart, table, legend, footer, className, initial = "chart", view, onView, as: Tag = "h3" }: {
  title: string; lede?: ReactNode; controls?: ReactNode; chart: ReactNode; table: ReactNode; legend?: ReactNode; footer?: ReactNode; className?: string;
  initial?: ChartView; view?: ChartView; onView?: (v: ChartView) => void; as?: "h2" | "h3" | "h4";
}) {
  const [own, setOwn] = useState<ChartView>(initial);
  const v = view ?? own, set = onView ?? setOwn;
  const hid = useId();
  return (
    <section aria-labelledby={hid} className={cn("card min-w-0 p-4 sm:p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <Tag id={hid} className="h-card">{title}</Tag>
          {lede && <p className="mt-1 max-w-3xl text-pretty text-sm text-muted">{lede}</p>}
        </div>
        <Choice size="sm" aria-label={`${title}: show as`} value={v} onChange={set} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
      </div>
      {controls && <div className="mt-3 flex flex-wrap items-center gap-2">{controls}</div>}
      {legend && v === "chart" && <div className="mt-3">{legend}</div>}
      <div className="mt-4 min-w-0">{v === "chart" ? chart : table}</div>
      {footer && <div className="mt-4 text-sm text-muted">{footer}</div>}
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
/** The three states of a text, as every coverage figure draws them. */
export function coverageLegend(color: string, opts: { waiting?: boolean; partial?: boolean; excluded?: boolean; hasLabel?: string } = {}) {
  return [
    { label: opts.hasLabel ?? "Has its knowledge file", color },
    ...(opts.partial ? [{ label: "Partly extracted", style: PART_HATCH }] : []),
    ...(opts.waiting === false ? [] : [{ label: "Waiting", style: WAIT_HATCH }]),
    ...(opts.excluded ? [{ label: "Not planned", style: SKIP_STYLE }] : []),
  ];
}

/** Plain data table used as the accessible twin of the figures (scrolls sideways inside its card on phones). */
export function DataTable({ head, rows, caption, numeric, className, wrap }: { head: ReactNode[]; rows: ReactNode[][]; caption: string; numeric?: number[]; className?: string; wrap?: boolean }) {
  const num = new Set(numeric ?? []);
  // wrap: long identifiers break inside their cells so that the table fits a wide card (it still scrolls sideways on a phone)
  return (
    <div tabIndex={0} role="group" aria-label={caption} className={cn("scrollbar-thin overflow-auto rounded-lg border border-line outline-none focus-visible:ring-2 focus-visible:ring-ring", !wrap && "max-h-[26rem]", className)}>
      <table className={cn("w-full border-collapse text-sm", wrap ? "min-w-[56rem] [&_td]:align-top [&_td]:[overflow-wrap:anywhere] [&_tbody_th]:align-top" : "min-w-max")}>
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-[1] bg-raised text-left">
          <tr>{head.map((h, i) => <th key={i} scope="col" className={cn("label px-3 py-2", num.has(i) && "text-right")}>{h}</th>)}</tr>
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

/** Search params as page state: `set({ st: "waiting", q: null })` replaces the entry and keeps the scroll position. */
export function useParams2() {
  const [sp, setSp] = useSearchParams();
  // patches the address as it is NOW: the router hands an updater the parameters of its last render, so a delayed
  // write (the search box's) would otherwise bring back what "Reset filters" had just removed
  const set = useCallback((patch: Record<string, string | null | undefined>) => {
    setSp(() => {
      const next = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") next.delete(k); else next.set(k, v); }
      return next;
    }, { replace: true, preventScrollReset: true });
  }, [setSp]);
  return [sp, set] as const;
}
