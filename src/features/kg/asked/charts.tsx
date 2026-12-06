/* The two chart forms of the Question atlas. Both are filters: every mark is a real button (keyboard and screen reader
   included), pressing it filters the list, pressing it again clears that filter.
   — YearStack: questions per year, stacked "answer point extracted" (filled) over "none extracted" (outlined).
   — BarList: ranked horizontal bars with the name and the figure beside each one. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { scaleLinear } from "d3";
import { cn } from "@/lib/cn";
import { nf } from "@/components/ui";
import { useSize } from "../atlas/shared";
import { Swatch, Tip, TipHint, TipRow, TipTitle, useTip } from "./viz";

const HUE = "var(--c-lectures)";        // every question comes from a talk: the talks colour (design ruling R2)
const DIM = 0.32;

/* ------------------------------------------------------------------ questions per year */
/** A rectangle whose top corners are rounded (the data end); the baseline end stays square. */
function topRounded(x: number, y: number, w: number, h: number, r: number): string {
  const q = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + q}Q${x},${y} ${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h}Z`;
}

export function YearStack({ years, yes, no, year, ans, onYear, height = 216 }: {
  years: number[]; yes: number[]; no: number[]; year: number | null; ans: 0 | 1 | null; onYear: (y: number) => void; height?: number;
}) {
  const [ref, { w: ow }] = useSize<HTMLDivElement>();
  const { tip, bind } = useTip();
  // a narrow card (a phone): no margin for the scale — its figures stand inside the plot, at the right-hand end of their
  // lines — so that every column, which is a button, is at least 24 px wide (WCAG 2.5.8; review findings A5b-26, A9b-13);
  // where even that is not enough (twelve years on a 320 px screen) the chart is wider than its card and scrolls sideways
  const inside = ow > 0 && ow < 420;
  const M = { top: 8, right: inside ? 0 : 2, bottom: 24, left: inside ? 0 : 40 };
  const w = inside ? Math.max(ow, years.length * 24) : ow;
  const iw = Math.max(0, w - M.left - M.right), ih = height - M.top - M.bottom;
  const top = Math.max(1, ...years.map((_, i) => yes[i] + no[i]));
  const y = useMemo(() => scaleLinear().domain([0, top]).nice(4).range([ih, 0]), [top, ih]);
  const ticks = y.ticks(4).filter((v) => Number.isInteger(v));
  const band = years.length ? iw / years.length : 0;
  const bw = Math.max(3, Math.min(24, band * 0.62));
  const longYear = band >= 40;

  return (
    <div ref={ref} className={cn("relative", w > ow && "scrollbar-thin overflow-x-auto overflow-y-hidden")} style={{ height: w > ow ? height + 10 : height }}>
      {w > 0 && (
        <div className="relative" style={{ width: w, height }}>
          <svg aria-hidden width={w} height={height} className="absolute inset-0 block">
            <g transform={`translate(${M.left},${M.top})`}>
              {ticks.map((v) => (
                <g key={v} transform={`translate(0,${y(v)})`}>
                  <line x2={iw} stroke="var(--line)" strokeWidth={1} />
                  {!inside && <text x={-8} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)" className="tabular-nums">{nf(v)}</text>}
                </g>
              ))}
              {years.map((yr, i) => {
                const cx = band * (i + 0.5), x = cx - bw / 2;
                const hy = ih - y(yes[i]), hn = ih - y(no[i]);
                const gap = hy > 0 && hn > 0 ? 2 : 0;
                const off = year != null && year !== yr;
                const oYes = off || ans === 0 ? DIM : 1, oNo = off || ans === 1 ? DIM : 1;
                const on = year === yr;
                return (
                  <g key={yr}>
                    {on && <rect x={cx - band / 2 + 1} y={-4} width={Math.max(0, band - 2)} height={ih + 4 + M.bottom - 2} rx={6} fill="var(--accent-soft)" />}
                    {hy > 0 && (hn > 0
                      ? <rect x={x} y={ih - hy} width={bw} height={hy} fill={HUE} opacity={oYes} />
                      : <path d={topRounded(x, ih - hy, bw, hy, 4)} fill={HUE} opacity={oYes} />)}
                    {hn > 0 && (() => {
                      const h = Math.max(2.5, hn - gap), yTop = ih - hy - gap - h;
                      return <path d={topRounded(x + 0.75, yTop + 0.75, bw - 1.5, Math.max(1, h - 0.75), 3.25)} fill={`color-mix(in oklab, ${HUE} 16%, var(--surface))`} stroke={HUE} strokeWidth={1.5} opacity={oNo} />;
                    })()}
                    <text x={cx} y={ih + 16} textAnchor="middle" fontSize={11} className="tabular-nums" fill={on ? "var(--accent)" : "var(--muted)"} fontWeight={on ? 600 : 400}>
                      {longYear ? yr : `’${String(yr).slice(2)}`}
                    </text>
                  </g>
                );
              })}
              <line x2={iw} y1={ih} y2={ih} stroke="var(--line-strong)" strokeWidth={1} />
              {/* the scale inside the plot, drawn last and with a rim in the surface colour, so that it reads over a column too */}
              {inside && ticks.filter((v) => v > 0).map((v) => (
                <text key={v} x={iw - 3} y={y(v) - 4} textAnchor="end" fontSize={11} fill="var(--muted)" stroke="var(--surface)" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" className="tabular-nums">{nf(v)}</text>
              ))}
            </g>
          </svg>
          {/* the marks as buttons: one column per year, laid over the drawing */}
          <div role="group" aria-label="Questions per year. Choose a year to show only its questions" className="absolute grid" style={{ left: M.left, width: iw, top: 0, bottom: 0, gridTemplateColumns: `repeat(${years.length}, minmax(0, 1fr))` }}>
            {years.map((yr, i) => {
              const total = yes[i] + no[i], on = year === yr;
              return (
                <button key={yr} type="button" aria-pressed={on} onClick={() => onYear(yr)}
                  aria-label={`${yr}: ${nf(total)} ${total === 1 ? "question" : "questions"}, ${nf(yes[i])} with an answer point extracted, ${nf(no[i])} with none`}
                  className={cn("rounded-md transition-colors", !on && "hover:bg-[var(--hover)]")}
                  {...bind(() => (
                    <>
                      <TipTitle>{yr}</TipTitle>
                      <TipRow mark={<Swatch color={HUE} />} label="Answer point extracted" value={nf(yes[i])} />
                      <TipRow mark={<Swatch color={HUE} hollow />} label="None extracted" value={nf(no[i])} />
                      <TipRow mark={null} label="Questions" value={nf(total)} />
                      <TipHint>{on ? "Press again to show every year" : `Press to show only ${yr}`}</TipHint>
                    </>
                  ))} />
              );
            })}
          </div>
        </div>
      )}
      <Tip tip={tip} />
    </div>
  );
}

/** The two answer states under the year chart: a legend, and the filter on the answer state. */
export function AnswerLegend({ yes, no, ans, onAns }: { yes: number; no: number; ans: 0 | 1 | null; onAns: (v: 0 | 1) => void }) {
  const item = (v: 0 | 1, label: string, n: number) => (
    <button type="button" aria-pressed={ans === v} onClick={() => onAns(v)} title={ans === v ? "Press again to show both" : `Show only the questions with ${v ? "an answer point extracted" : "no answer point extracted"}`}
      className={cn("tab gap-1.5 px-2.5 py-1 text-xs max-md:min-h-11", ans === v && "is-active")}>
      <Swatch color={HUE} hollow={v === 0} className={cn(ans != null && ans !== v && "opacity-40")} />
      <span>{label}</span><span className={cn("tabular-nums", ans !== v && "text-faint")}>{nf(n)}</span>
    </button>
  );
  return (
    <div role="group" aria-label="Answer points" className="mt-2 flex flex-wrap items-center gap-x-1 gap-y-1">
      {item(1, "Answer point extracted", yes)}
      {item(0, "None extracted", no)}
    </div>
  );
}

/* ------------------------------------------------------------------ ranked bars */
let measurer: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();
/** How wide a bar's name is drawn (bold, as a chosen bar shows it), so that the names column can hold the longest name.
    `fonts`: whether the web fonts had loaded (a width measured with a fallback font is measured again once they have). */
function nameWidth(text: string, fonts: boolean): number {
  const key = (fonts ? "1" : "0") + text;
  let v = widths.get(key);
  if (v === undefined) {
    if (measurer === undefined) measurer = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    if (measurer) { measurer.font = `600 13px ${getComputedStyle(document.body).fontFamily}`; v = measurer.measureText(text).width; } else v = text.length * 7.4;
    widths.set(key, v);
  }
  return v;
}
/** Changes once the web fonts have loaded, so that names measured with a fallback font are measured again. */
function useFontsReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === "undefined" || document.fonts?.status === "loaded");
  useEffect(() => {
    if (ready || !document.fonts) return;
    let live = true;
    void document.fonts.ready.then(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [ready]);
  return ready;
}

/** The width each list of bars had when last drawn. Drawn again (Back from a talk), it starts at that width instead of
    none, so that the charts above the list keep their height and the browser lands on the same question. */
const lastWidth = new Map<string, number>();

export interface BarRow { key: string; label: string; value: number; color?: string; /** shown in the tooltip under the figure */ hint?: ReactNode }

export function BarList({ rows, selected, onPick, color = HUE, unit, label, columns = 1, max }: {
  rows: BarRow[]; selected: string | null; onPick: (key: string) => void; color?: string;
  /** what one unit of a bar is, plural: "questions" */ unit: string; /** names the group for assistive technology */ label: string;
  columns?: 1 | 2; max?: number;
}) {
  const [ref, size] = useSize<HTMLDivElement>();
  const w = size.w || lastWidth.get(label) || 0;
  useEffect(() => { if (size.w) lastWidth.set(label, size.w); }, [size.w, label]);
  const { tip, bind } = useTip();
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  const x = useMemo(() => scaleLinear().domain([0, top]).range([0, 100]), [top]);
  const cols = columns === 2 && w >= 560 ? 2 : 1;
  const colW = cols === 2 ? (w - 24) / 2 : w;
  // name · bar · figure on one line when the longest name fits in half the row; otherwise the bar goes under the name,
  // so that no name is cut short (the names column is the same for every row, so the bars start together)
  const fonts = useFontsReady();
  const need = Math.ceil(Math.max(0, ...rows.map((r) => nameWidth(r.label, fonts)))) + 4;
  const inner = colW - 16;
  const nameW = Math.max(inner * 0.42, need);
  const inline = colW >= 300 && nameW <= inner * 0.5;
  const perCol = Math.ceil(rows.length / cols);
  return (
    <div ref={ref}>
      <div role="group" aria-label={label} className="grid gap-x-6" style={cols === 2 ? { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridTemplateRows: `repeat(${perCol}, auto)`, gridAutoFlow: "column" } : undefined}>
        {rows.map((r) => {
          const on = selected === r.key, dim = selected != null && !on;
          const len = r.value > 0 ? Math.max(1.2, x(r.value)) : 0;
          const bar = <span aria-hidden className="block h-2 rounded-r-[4px] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${len}%`, background: r.color ?? color, opacity: dim ? DIM : 1 }} />;
          return (
            <button key={r.key} type="button" aria-pressed={on} onClick={() => onPick(r.key)}
              aria-label={`${r.label}: ${nf(r.value)} ${unit}`}
              style={inline ? { gridTemplateColumns: `${Math.floor(nameW)}px minmax(0,1fr) auto` } : undefined}
              className={cn("grid w-full items-center gap-x-2.5 rounded-lg px-2 text-left transition-colors max-md:min-h-11",
                inline ? "py-1" : "grid-cols-[minmax(0,1fr)_auto] gap-y-1 py-1.5",
                on ? "bg-accent-soft" : "hover:bg-[var(--hover)]", r.value === 0 && !on && "opacity-55")}
              {...bind(() => (
                <>
                  <TipTitle>{r.label}</TipTitle>
                  <TipRow label={unit[0].toUpperCase() + unit.slice(1)} value={nf(r.value)} />
                  {r.hint && <div className="mt-1 text-muted">{r.hint}</div>}
                  <TipHint>{on ? "Press again to clear this filter" : "Press to filter the list"}</TipHint>
                </>
              ))}>
              <span className={cn("truncate text-[0.8125rem] leading-5", on ? "font-semibold text-accent" : "text-ink")}>{r.label}</span>
              {inline && bar}
              <span className={cn("min-w-9 text-right text-xs tabular-nums", on ? "font-semibold text-accent" : "text-muted")}>{nf(r.value)}</span>
              {!inline && <span className="col-span-2 block">{bar}</span>}
            </button>
          );
        })}
      </div>
      <Tip tip={tip} />
    </div>
  );
}
