/* CorpusPulse — a compact, control-free picture of the whole record in time: talks and letters per year. The year axis
   starts in 1965; the eighteen sparse years before it are gathered into one column, set apart from the rest.
   Every column is a link — for the keyboard as for the pointer — to that year on the timeline; the legend has a row of
   its own above the plot, so no label of the plot can ever be drawn over it.
   Import path and export name are part of the contract with the home page. */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { max as d3max, scaleLinear } from "d3";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useTimeLens } from "@/lib/store";
import { lensLabel, useLensFilter } from "@/features/shell/TimeLens";
import { SeriesKey } from "@/features/timeplace/shared";
import { AXIS_FROM, EARLY_LABEL, Tip, TipHint, TipRow, TipTitle, columnInLens, earlyAxis, earlyHref, focusPoint, foldEarly, lensHint, useBox, useTip, useYearSeries, yearHref, type YearPoint } from "./viz";

/** Rectangle with rounded top corners only (the data end), square at the baseline. */
export function topRound(x: number, y: number, w: number, h: number, r: number) {
  const q = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + q}Q${x},${y} ${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h}Z`;
}

const TALKS = "var(--c-lectures)", LETTERS = "var(--c-letters)";
type Col = { r: YearPoint; early: boolean };
const many = (n: number, one: string) => `${nf(n)} ${n === 1 ? one : `${one}s`}`;

/** `height` is the height of the whole block (legend and plot). `preview`: a still picture for a card that is itself one
    link (the Explore page) — no links inside, no tooltips, and the whole record whatever the time lens says. */
export function CorpusPulse({ className, height = 160, preview = false }: { className?: string; height?: number; preview?: boolean }) {
  const { data } = useYearSeries();
  const lensNow = useLensFilter();
  const clearLens = useTimeLens((s) => s.clearLens);
  const [ref, width] = useBox();
  const head = useRef<HTMLDivElement | null>(null);
  const [headH, setHeadH] = useState(20);
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<number | null>(null);      // a year, or 0 for the early column
  const { early, years } = useMemo(() => foldEarly(data?.rows ?? []), [data]);
  const cols = useMemo<Col[]>(() => (data ? [{ r: early, early: true }, ...years.map((r) => ({ r, early: false }))] : []), [data, early, years]);
  const lensOn = lensNow.active && !preview, ready = !!data;
  const inLens = (c: Col) => !lensOn || columnInLens(c.early ? null : c.r.year, lensNow);

  // the legend takes the room it needs (it wraps on a narrow card, and gains a line while a lens is set); the plot gets the rest
  useLayoutEffect(() => {
    const el = head.current;
    if (!el) return;
    const read = () => setHeadH((h) => { const n = Math.ceil(el.getBoundingClientRect().height); return n === h ? h : n; });
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ready, lensOn]);

  const W = Math.max(width, 240), H = Math.max(84, height - headH);
  const m = { t: 18, r: 4, b: 20, l: 4 };
  const ax = earlyAxis(m.l, W - m.r);
  const peak = d3max(cols, (c) => c.r.talks + c.r.letters) ?? 0;
  const y = scaleLinear().domain([0, peak || 1]).range([H - m.b, m.t]);
  const base = y(0);
  const bw = Math.min(ax.bw, 28);
  const left = (c: Col) => (c.early ? ax.stubX : ax.x(c.r.year)) + (ax.bw - bw) / 2;
  const peakCol = cols.find((c) => c.r.talks + c.r.letters === peak && peak > 0);
  const r66 = years.find((r) => r.year === 1966); const x66 = ax.x(1966) + ax.bw / 2;
  const noteLeft = x66 - 8 > 124;      // room for the 1966 note on its left; otherwise it goes to the right of the line
  const ticks = ax.slot >= 22 ? [1970, 1975, 1977].concat(ax.slot >= 30 ? [AXIS_FROM] : []) : [1970, 1977];
  const undated = data ? data.undatedLetters + data.undatedTalks : 0;
  const label = data
    ? `Talks and letters per year. ${nf(data.talks)} talks and ${nf(data.letters)} letters with a date${peakCol && !peakCol.early ? `, most of them in ${peakCol.r.year}` : ""}. The first column gathers the years 1947 to ${AXIS_FROM - 1}.${undated ? ` ${nf(undated)} without a date are not shown.` : ""}${preview ? "" : " Each column opens its year on the timeline."}`
    : "Talks and letters per year";
  const tipOf = (c: Col) => {
    const hint = lensOn ? lensHint(c.early ? null : c.r.year, lensNow) : "";
    return (
      <>
        <TipTitle>{c.early ? `1947–${AXIS_FROM - 1}` : c.r.year}</TipTitle>
        <TipRow color={TALKS} label="Talks" value={nf(c.r.talks)} /><TipRow color={LETTERS} label="Letters" value={nf(c.r.letters)} />
        <TipHint>{c.early ? `Eighteen years in one column · open them on the timeline` : `Open ${c.r.year} on the timeline`}</TipHint>
        {hint && <TipHint>{hint}</TipHint>}
      </>
    );
  };
  const off = () => { setHot(null); hide(); };

  return (
    <div ref={ref} className={cn("relative w-full select-none", className)} style={{ minHeight: height }}>
      {data && (
        <div ref={head} className="pb-1 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-1">
            <SeriesKey kind="talks">Talks <span className="tabular-nums text-faint">{nf(data.talks)}</span></SeriesKey>
            <SeriesKey kind="letters">Letters <span className="tabular-nums text-faint">{nf(data.letters)}</span></SeriesKey>
            {undated > 0 && <span className="text-faint">· {nf(undated)} without a date not shown</span>}
          </div>
          {lensOn && (
            <p data-lens-line className="mt-0.5 flex flex-wrap items-center gap-x-1.5 pl-1 text-faint">
              <span>Years outside the time lens ({lensLabel(lensNow.from, lensNow.to, true)}) are dimmed</span>
              <span aria-hidden>·</span>
              <button type="button" onClick={clearLens} title="Clear the time lens: every page shows all years again"
                className="select-auto font-medium text-accent underline-offset-4 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center">Clear</button>
            </p>
          )}
        </div>
      )}
      {width > 0 && data && (
        <svg width={W} height={H} role={preview ? undefined : "group"} aria-label={preview ? undefined : label} aria-hidden={preview || undefined} className="block overflow-visible">
          <line x1={m.l} x2={ax.breakX - ax.slot * 0.14} y1={base + 0.5} y2={base + 0.5} stroke="var(--line)" />
          <line x1={ax.breakX + ax.slot * 0.14} x2={W - m.r} y1={base + 0.5} y2={base + 0.5} stroke="var(--line)" />
          {cols.map((c) => {
            const k = c.early ? 0 : c.r.year;
            const hT = c.r.talks ? Math.max(1.5, base - y(c.r.talks)) : 0;
            const gap = c.r.talks && c.r.letters ? 2 : 0;
            const hL = c.r.letters ? Math.max(1.5, base - y(c.r.letters) - gap) : 0;
            const dim = (hot != null && hot !== k) || !inLens(c);
            return (
              <g key={k} opacity={dim ? 0.4 : 1} style={{ transition: "opacity 160ms" }}>
                {hT > 0 && <path d={topRound(left(c), base - hT, bw, hT, hL > 0 ? 0 : 3)} fill={TALKS} />}
                {hL > 0 && <path d={topRound(left(c), base - hT - gap - hL, bw, hL, 3)} fill={LETTERS} />}
              </g>
            );
          })}
          {r66 && (
            <g className="pointer-events-none">
              <line x1={x66} x2={x66} y1={m.t + 16} y2={Math.max(m.t + 16, y(r66.talks + r66.letters) - 3)} stroke="var(--faint)" />
              <text x={noteLeft ? x66 - 5 : x66 + 5} y={m.t + 22} textAnchor={noteLeft ? "end" : "start"} fontSize={11} fill="var(--muted)">1966 · ISKCON founded</text>
            </g>
          )}
          {peakCol && (
            <text className="pointer-events-none" x={left(peakCol) + bw / 2} y={y(peak) - 5} textAnchor={!peakCol.early && peakCol.r.year >= 1976 ? "end" : "middle"} fontSize={11} fontWeight={600} fill="var(--ink)" style={{ fontVariantNumeric: "tabular-nums" }}>{nf(peak)}</text>
          )}
          <text x={m.l} y={H - 5} fontSize={11} fill="var(--faint)" style={{ fontVariantNumeric: "tabular-nums" }}>{EARLY_LABEL}</text>
          {ticks.map((t) => (
            <text key={t} x={ax.x(t) + ax.bw / 2} y={H - 5} textAnchor={t === 1977 ? "end" : "middle"} fontSize={11} fill="var(--faint)" style={{ fontVariantNumeric: "tabular-nums" }}>{t}</text>
          ))}
          {/* one link per column, in the order of the years: Tab walks them, Enter opens the year, and the figures the
              pointer gets in a tooltip are read out from the link's name */}
          {!preview && cols.map((c) => {
            const k = c.early ? 0 : c.r.year; const x0 = c.early ? m.l : ax.x(c.r.year) - (ax.slot - ax.bw) / 2;
            const name = `${c.early ? `1947 to ${AXIS_FROM - 1}` : c.r.year}: ${many(c.r.talks, "talk")}, ${many(c.r.letters, "letter")}${inLens(c) ? "" : ", outside the time lens"} — open on the timeline`;
            return (
              <Link key={k} to={c.early ? earlyHref() : yearHref(c.r.year)} aria-label={name} className="group/col outline-none"
                onPointerMove={(e) => { setHot(k); show(e, tipOf(c)); }} onPointerLeave={off}
                onFocus={(e) => { setHot(k); show(focusPoint(e.currentTarget), tipOf(c)); }} onBlur={off}>
                <rect x={x0} y={m.t - 2} width={c.early ? ax.slot * 1.25 : ax.slot} height={H - m.t - m.b + 4} rx={3} fill="transparent" strokeWidth={2}
                  className="cursor-pointer [stroke:transparent] group-focus-visible/col:[stroke:var(--ring)]" />
              </Link>
            );
          })}
        </svg>
      )}
      {!preview && <Tip tip={tip} />}
    </div>
  );
}
export default CorpusPulse;
