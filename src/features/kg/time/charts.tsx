/* The charts of "Themes over time". Every length is on a linear scale from zero, every colour is a CSS variable (dark,
   light and sepia all work), and a year with too few segments or letters has no share: it is drawn greyed and labelled.
   — BaseChart:   what each year holds (the denominators of every share on the page)
   — AreaPanel:   one subject area as a small multiple (a link to its page)
   — Spark:       the same curve, tiny, for a row of a list
   — CompareChart: up to five concepts against each other (crosshair, every line opens its concept) */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { area as d3area, line as d3line } from "d3";
import { cn } from "@/lib/cn";
import { nf } from "@/components/ui";
import { kgTo, type KgTimeline } from "@/lib/kg";
import { labelOf, useSize } from "../atlas/shared";
import { Marker, SHAPES, ShapeMark, Tip, TipHint, TipRow, TipTitle, pct, points, useTip } from "../asked/viz";
import { KIND, MIN_PARTS, axisOf, niceTop, shortYear, spanLabel, thin, ticksTo, type Area, type Concept, type Kind, type Row } from "./lib";

/** An axis tick as a percentage: 0.05 -> "5%", 0.025 -> "2.5%". */
export const tickPct = (v: number) => `${+(v * 100).toFixed(1)}%`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
type Pt = readonly [number, number] | null;
const lineOf = d3line<Pt>().defined((p) => p != null).x((p) => p![0]).y((p) => p![1]);
const areaOf = (y0: number) => d3area<Pt>().defined((p) => p != null).x((p) => p![0]).y0(y0).y1((p) => p![1]);
/** The top-rounded column used by the base chart: the data end is rounded, the baseline end square. */
function column(x: number, y: number, w: number, h: number, r = 4): string {
  const q = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + q}Q${x},${y} ${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h}Z`;
}

/* ------------------------------------------------------------------ the base: what each year holds */
export function BaseChart({ tl, kind, height = 176 }: { tl: KgTimeline; kind: Kind; height?: number }) {
  const ax = axisOf(tl), K = KIND[kind];
  const [ref, { w }] = useSize<HTMLDivElement>();
  const { tip, at, hide } = useTip();
  const vals = ax.idx.map((i) => tl.parts[kind][i]);
  const thinAt = ax.idx.map((i) => thin(tl, kind, i));
  const anyThin = thinAt.some(Boolean);
  const top = niceTop(Math.max(1, ...vals));
  const ticks = ticksTo(top, 4);
  const M = { top: 18, right: 2, bottom: anyThin ? 34 : 22, left: 42 };
  const iw = Math.max(0, w - M.left - M.right), ih = height - M.top - M.bottom;
  const n = vals.length, band = n ? iw / n : 0, bw = Math.max(3, Math.min(24, band * 0.62));
  const y = (v: number) => ih - (v / top) * ih;
  const peak = vals.indexOf(Math.max(...vals));
  const longYear = band >= 38;
  const [hot, setHot] = useState<number | null>(null);

  const content = (j: number): ReactNode => {
    const i = ax.idx[j];
    return (
      <>
        <TipTitle>{ax.years[j]}</TipTitle>
        <TipRow label={cap(K.many)} value={nf(vals[j])} />
        {kind === "l" && <TipRow label="from talks" value={nf(tl.units.l[i])} />}
        <TipRow label="Concept mentions in them" value={nf(tl.mentions[kind][i])} />
        <TipHint>{thinAt[j] ? `Fewer than ${MIN_PARTS}: too few for a share, so this year shows none` : `Every share of ${ax.years[j]} on this page is a part of these ${nf(vals[j])}`}</TipHint>
      </>
    );
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const j = Math.floor((e.clientX - r.left - M.left) / (band || 1));
    if (j < 0 || j >= n) { setHot(null); hide(); return; }
    setHot(j); at(e.clientX, e.clientY, content(j));
  };
  const out = () => { setHot(null); hide(); };
  const label = `${cap(K.many)} per year: ${ax.years.map((yr, j) => `${yr}: ${nf(vals[j])}${thinAt[j] ? " (too few for a share)" : ""}`).join(", ")}`;

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {w > 0 && (
        <svg role="img" aria-label={label} width={w} height={height} className="block touch-pan-y" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={out}>
          <g transform={`translate(${M.left},${M.top})`}>
            {ticks.map((v) => (
              <g key={v} transform={`translate(0,${y(v)})`}>
                <line x2={iw} stroke="var(--line)" strokeWidth={1} />
                <text x={-8} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)" className="tabular-nums">{nf(v)}</text>
              </g>
            ))}
            {vals.map((v, j) => {
              const cx = band * (j + 0.5), h = ih - y(v);
              const fill = thinAt[j] ? "var(--line-strong)" : K.color;
              return (
                <g key={ax.years[j]}>
                  {hot === j && <rect x={cx - band / 2 + 1} y={-6} width={Math.max(0, band - 2)} height={ih + 6} rx={5} fill="var(--hover)" />}
                  {h > 0 && <path d={column(cx - bw / 2, y(v), bw, Math.max(1.5, h))} fill={fill} />}
                  {j === peak && !thinAt[j] && <text x={cx} y={y(v) - 5} textAnchor="middle" fontSize={11} fill="var(--muted)" className="tabular-nums">{nf(v)}</text>}
                  <text x={cx} y={ih + 15} textAnchor="middle" fontSize={11} fill={thinAt[j] ? "var(--faint)" : "var(--muted)"} className="tabular-nums">{longYear ? ax.years[j] : shortYear(ax.years[j])}</text>
                  {thinAt[j] && <text x={cx} y={ih + 28} textAnchor="middle" fontSize={10} fill="var(--faint)">too few</text>}
                </g>
              );
            })}
            <line x2={iw} y1={ih} y2={ih} stroke="var(--line-strong)" strokeWidth={1} />
          </g>
        </svg>
      )}
      <Tip tip={tip} />
    </div>
  );
}

/* ------------------------------------------------------------------ a subject area as a small multiple */
export function AreaPanel({ tl, kind, row }: { tl: KgTimeline; kind: Kind; row: Row<Area> }) {
  const ax = axisOf(tl), K = KIND[kind], a = row.item, name = labelOf(a.tag);
  const [ref, { w }] = useSize<HTMLSpanElement>();
  const { tip, at, hide } = useTip();
  const [hot, setHot] = useState<number | null>(null);
  const H = 72, M = { top: 6, right: 5, bottom: 16, left: 30 };
  const iw = Math.max(0, w - M.left - M.right), ih = H - M.top - M.bottom;
  const n = ax.idx.length;
  const top = niceTop(Math.max(row.peak.share, 0.005));
  const x = (j: number) => M.left + (n > 1 ? (j / (n - 1)) * iw : iw / 2);
  const y = (v: number) => M.top + ih - (v / top) * ih;
  const pts = useMemo<Pt[]>(() => row.shares.map((v, j) => (v == null ? null : [x(j), y(v)] as const)), [row, w, top]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastJ = row.shares.map((v, j) => (v == null ? -1 : j)).reduce((m, j) => Math.max(m, j), -1);
  const thinAt = ax.idx.map((i) => thin(tl, kind, i));
  const early = spanLabel(tl, ax.early), late = spanLabel(tl, ax.late);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "touch") return; // a tap opens the subject area; its figures are in the table view
    const r = e.currentTarget.getBoundingClientRect();
    const j = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - M.left) / (iw || 1)) * (n - 1))));
    const i = ax.idx[j], v = row.shares[j];
    setHot(j);
    at(e.clientX, e.clientY, (
      <>
        <TipTitle>{name} · {ax.years[j]}</TipTitle>
        {v == null
          ? <div className="text-muted">{nf(tl.parts[kind][i])} {K.many}: too few for a share</div>
          : <TipRow label={`of the ${K.many}`} value={pct(v)} sub={`${nf(a[kind][i])} of ${nf(tl.parts[kind][i])}`} />}
        <TipHint>Press to open the subject area</TipHint>
      </>
    ));
  };
  const out = () => { setHot(null); hide(); };
  /* the link is named by what it shows — the name first, then the figures in words (the figures as drawn are hidden from
     a screen reader): an aria-label would not contain the visible text (axe label-content-name-mismatch) */
  const said = `: ${pct(row.early.share ?? 0)} of the ${K.many} of ${early}, ${pct(row.late.share ?? 0)} of those of ${late}, a change of ${points(row.delta)} points; highest ${pct(row.peak.share)} in ${ax.years[row.peak.at]}. Open the subject area.`;

  return (
    <Link to={kgTo.domain(a.slug)} className="card card-hover group block min-w-0 p-3 outline-none focus-visible:border-accent sm:p-4">
      {/* two lines are kept for every name, so that the small charts of a row line up */}
      <span className="line-clamp-2 block min-h-[2.25rem] text-[0.8125rem] font-semibold leading-snug text-ink group-hover:text-accent">{name}</span>
      <span className="sr-only">{said}</span>
      <span aria-hidden className="mt-1 flex items-baseline justify-between gap-2 text-xs tabular-nums">
        <span className="min-w-0 text-muted">{pct(row.early.share ?? 0)} → {pct(row.late.share ?? 0)}</span>
        <span className="shrink-0 font-semibold text-ink">{points(row.delta)}</span>
      </span>
      <span ref={ref} className="relative mt-1.5 block" style={{ height: H }}>
        {w > 0 && (
          <svg aria-hidden width={w} height={H} className="block" onPointerMove={onMove} onPointerLeave={out}>
            {thinAt.map((t, j) => t && <rect key={j} x={x(j) - iw / (2 * Math.max(1, n - 1))} y={M.top} width={iw / Math.max(1, n - 1)} height={ih} fill="var(--raised)" />)}
            <line x1={M.left} x2={M.left + iw} y1={M.top} y2={M.top} stroke="var(--line)" strokeWidth={1} />
            <text x={M.left - 5} y={M.top} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--faint)" className="tabular-nums">{tickPct(top)}</text>
            <text x={M.left - 5} y={M.top + ih} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--faint)" className="tabular-nums">0</text>
            <path d={areaOf(M.top + ih)(pts) ?? ""} fill={K.color} opacity={0.14} />
            <path d={lineOf(pts) ?? ""} fill="none" stroke={K.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <line x1={M.left} x2={M.left + iw} y1={M.top + ih} y2={M.top + ih} stroke="var(--line-strong)" strokeWidth={1} />
            {hot != null && <line x1={x(hot)} x2={x(hot)} y1={M.top} y2={M.top + ih} stroke="var(--line-strong)" strokeWidth={1} />}
            {hot != null && row.shares[hot] != null && <circle cx={x(hot)} cy={y(row.shares[hot]!)} r={4} fill={K.color} stroke="var(--surface)" strokeWidth={2} paintOrder="stroke" />}
            {hot == null && lastJ >= 0 && <circle cx={x(lastJ)} cy={y(row.shares[lastJ]!)} r={3.5} fill={K.color} stroke="var(--surface)" strokeWidth={2} paintOrder="stroke" />}
            <text x={M.left} y={H - 3} fontSize={10} fill="var(--faint)" className="tabular-nums">{ax.years[0]}</text>
            <text x={M.left + iw} y={H - 3} textAnchor="end" fontSize={10} fill="var(--faint)" className="tabular-nums">{ax.years[n - 1]}</text>
          </svg>
        )}
      </span>
      <Tip tip={tip} />
    </Link>
  );
}

/* ------------------------------------------------------------------ a curve for a row of a list */
export function Spark({ shares, color, width = 96, height = 26 }: { shares: (number | null)[]; color: string; width?: number; height?: number }) {
  const n = shares.length, max = Math.max(0.0001, ...shares.map((v) => v ?? 0));
  const pad = 3, iw = width - pad * 2, ih = height - pad * 2;
  const pts: Pt[] = shares.map((v, j) => (v == null ? null : [pad + (n > 1 ? (j / (n - 1)) * iw : iw / 2), pad + ih - (v / max) * ih] as const));
  const last = [...pts].reverse().find((p) => p != null);
  return (
    <svg aria-hidden width={width} height={height} className="block shrink-0 overflow-visible">
      <line x1={pad} x2={pad + iw} y1={pad + ih} y2={pad + ih} stroke="var(--line)" strokeWidth={1} />
      <path d={areaOf(pad + ih)(pts) ?? ""} fill={color} opacity={0.14} />
      <path d={lineOf(pts) ?? ""} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
      {last && <circle cx={last[0]} cy={last[1]} r={2.5} fill={color} />}
    </svg>
  );
}

/* ------------------------------------------------------------------ concepts against each other */
export interface Line { id: string; slot: number; c: Concept; shares: (number | null)[] }
/** The colour and the marker of a slot: they follow the line (its slot), never its rank. */
export const slotColor = (slot: number) => `var(--chart-${slot + 1})`;
export const slotShape = (slot: number) => SHAPES[slot % SHAPES.length];

export function CompareChart({ tl, kind, lines, onOpen, height = 300 }: { tl: KgTimeline; kind: Kind; lines: Line[]; onOpen: (id: string) => void; height?: number }) {
  const ax = axisOf(tl), K = KIND[kind];
  const [ref, { w }] = useSize<HTMLDivElement>();
  const box = useRef<HTMLDivElement>(null);
  const { tip, at, hide } = useTip();
  const [hot, setHot] = useState<{ j: number; s: number } | null>(null);
  // the year and line read last stay under the chart as a way on (A5b-34): to the questions asked that year
  const [last, setLast] = useState<{ j: number; s: number } | null>(null);
  const live = useId();
  const n = ax.idx.length;
  const thinAt = ax.idx.map((i) => thin(tl, kind, i));
  const anyThin = thinAt.some(Boolean);
  const max = Math.max(0, ...lines.flatMap((l) => l.shares.map((v) => v ?? 0)));
  const top = niceTop(max || 0.01);
  const ticks = ticksTo(top, 4);
  const M = { top: 12, right: 8, bottom: anyThin ? 36 : 24, left: 46 };
  const iw = Math.max(0, w - M.left - M.right), ih = height - M.top - M.bottom;
  const band = n ? iw / n : 0;
  const x = (j: number) => M.left + band * (j + 0.5);
  const y = (v: number) => M.top + ih - (v / top) * ih;
  const longYear = band >= 38;
  const paths = useMemo(() => lines.map((l) => lineOf(l.shares.map((v, j) => (v == null ? null : [x(j), y(v)] as const))) ?? ""), [lines, w, top, height]); // eslint-disable-line react-hooks/exhaustive-deps

  // a reading that no longer exists (a line removed, the source switched) is dropped
  useEffect(() => { setHot(null); setLast(null); hide(); }, [lines, kind, hide]);

  const reading = (j: number, s: number | null): ReactNode => {
    const i = ax.idx[j];
    const order = lines.map((l, k) => ({ l, k, v: l.shares[j] })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
    return (
      <>
        <TipTitle>{ax.years[j]} · {nf(tl.parts[kind][i])} {K.many}</TipTitle>
        {thinAt[j] ? <div className="text-muted">Too few {K.many} for a share (fewer than {MIN_PARTS}).</div> : order.map(({ l, k, v }) => (
          <TipRow key={l.id} mark={<ShapeMark shape={slotShape(l.slot)} color={slotColor(l.slot)} size={11} />}
            label={<span className={cn(k === s && "font-semibold text-ink")}>{l.c.label}</span>}
            value={v == null ? "–" : pct(v)} sub={v == null ? undefined : `(${nf(l.c[kind][i])})`} />
        ))}
        {!thinAt[j] && <TipHint>In brackets: the {K.many} that mention it.{s != null ? ` Press to open “${lines[s].c.label}” and the passages it comes from.` : ""}</TipHint>}
      </>
    );
  };
  const show = (j: number, s: number | null, pin: boolean, clientX?: number, clientY?: number) => {
    setHot(s == null ? null : { j, s });
    if (s != null && !thinAt[j]) setLast({ j, s });
    const el = box.current;
    if (pin && el && s != null) {
      const r = el.getBoundingClientRect(), v = lines[s]?.shares[j];
      at(r.left + x(j), r.top + (v == null ? M.top : y(v)), reading(j, s), true);
    } else if (clientX != null && clientY != null) at(clientX, clientY, reading(j, s));
  };
  const nearest = (j: number, py: number): number | null => {
    let best: number | null = null, d = Infinity;
    lines.forEach((l, k) => { const v = l.shares[j]; if (v == null) return; const dd = Math.abs(y(v) - py); if (dd < d) { d = dd; best = k; } });
    return best;
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    if (px < M.left - 8 || px > M.left + iw + 8) { setHot(null); hide(); return; }
    const j = Math.max(0, Math.min(n - 1, Math.floor((px - M.left) / (band || 1))));
    show(j, nearest(j, py), false, e.clientX, e.clientY);
  };
  const onClick = () => { if (hot && lines[hot.s]) onOpen(lines[hot.s].id); };
  const firstDefined = (s: number) => { const k = lines[s]?.shares.findIndex((v) => v != null) ?? -1; return k < 0 ? 0 : k; };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!lines.length) return;
    const cur = hot ?? { j: n - 1, s: 0 };
    let { j, s } = cur;
    if (e.key === "ArrowRight") j = Math.min(n - 1, j + 1);
    else if (e.key === "ArrowLeft") j = Math.max(0, j - 1);
    else if (e.key === "ArrowDown") s = (s + 1) % lines.length;
    else if (e.key === "ArrowUp") s = (s + lines.length - 1) % lines.length;
    else if (e.key === "Home") j = firstDefined(s);
    else if (e.key === "End") j = n - 1;
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (hot) onOpen(lines[hot.s].id); return; }
    else if (e.key === "Escape") { setHot(null); hide(); return; }
    else return;
    e.preventDefault();
    show(j, s, true);
  };
  const said = hot && lines[hot.s] ? (() => {
    const i = ax.idx[hot.j];
    if (thinAt[hot.j]) return `${ax.years[hot.j]}: too few ${K.many} for a share.`;
    const parts = lines.map((l) => `${l.c.label} ${l.shares[hot.j] == null ? "no share" : pct(l.shares[hot.j]!)}`).join("; ");
    return `${ax.years[hot.j]}, ${nf(tl.parts[kind][i])} ${K.many}: ${parts}. Selected: ${lines[hot.s].c.label}.`;
  })() : "";

  return (
    <div ref={ref}>
      <div ref={box} tabIndex={lines.length ? 0 : -1} role="group" aria-roledescription="chart" aria-describedby={live}
        aria-label={`Share of the ${K.many} of each year that mention ${lines.map((l) => l.c.label).join(", ")}. Arrow keys read the years and the lines; Enter opens the selected concept.`}
        onPointerMove={onMove} onPointerLeave={() => { setHot(null); hide(); }} onClick={onClick} onKeyDown={onKey} onFocus={(e) => { if (e.target === e.currentTarget && !hot && lines.length && e.currentTarget.matches(":focus-visible")) show(n - 1, 0, true); }}
        onBlur={() => { setHot(null); hide(); }}
        className={cn("relative rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent/60", hot && "cursor-pointer")} style={{ height }}>
        {w > 0 && (
          <svg aria-hidden width={w} height={height} className="block">
            {thinAt.map((t, j) => t && (
              <g key={j}>
                <rect x={x(j) - band / 2 + 1} y={M.top} width={Math.max(0, band - 2)} height={ih} rx={4} fill="var(--raised)" />
                <text x={x(j)} y={M.top + ih + 29} textAnchor="middle" fontSize={10} fill="var(--faint)">too few</text>
              </g>
            ))}
            {ticks.map((v) => (
              <g key={v} transform={`translate(0,${y(v)})`}>
                <line x1={M.left} x2={M.left + iw} stroke="var(--line)" strokeWidth={1} />
                <text x={M.left - 8} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--muted)" className="tabular-nums">{tickPct(v)}</text>
              </g>
            ))}
            <line x1={M.left} x2={M.left + iw} y1={M.top + ih} y2={M.top + ih} stroke="var(--line-strong)" strokeWidth={1} />
            {ax.years.map((yr, j) => (
              <text key={yr} x={x(j)} y={M.top + ih + 16} textAnchor="middle" fontSize={11} fill={hot?.j === j ? "var(--ink)" : thinAt[j] ? "var(--faint)" : "var(--muted)"} fontWeight={hot?.j === j ? 600 : 400} className="tabular-nums">
                {longYear ? yr : shortYear(yr)}
              </text>
            ))}
            {hot && <line x1={x(hot.j)} x2={x(hot.j)} y1={M.top} y2={M.top + ih} stroke="var(--line-strong)" strokeWidth={1} />}
            {lines.map((l, k) => {
              const dim = hot != null && hot.s !== k;
              const color = slotColor(l.slot), shape = slotShape(l.slot);
              return (
                <g key={l.id} opacity={dim ? 0.3 : 1}>
                  <path d={paths[k]} fill="none" stroke={color} strokeWidth={hot?.s === k ? 2.75 : 2} strokeLinejoin="round" strokeLinecap="round" />
                  {l.shares.map((v, j) => v != null && <Marker key={j} shape={shape} color={color} r={hot?.s === k && hot.j === j ? 5.5 : 4} x={x(j)} y={y(v)} />)}
                </g>
              );
            })}
          </svg>
        )}
        <span id={live} aria-live="polite" className="sr-only">{said}</span>
      </div>
      <Tip tip={tip} />
      {last && lines[last.s] && (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span>In the talks of {ax.years[last.j]}:</span>
          <Link to={`${kgTo.asked()}?y=${ax.years[last.j]}&q=${encodeURIComponent(askName(lines[last.s].c.label))}`} className="inline-flex items-center text-accent underline-offset-4 hover:underline max-sm:min-h-11">the questions that name “{askName(lines[last.s].c.label)}”</Link>
          <Link to={`${kgTo.asked()}?y=${ax.years[last.j]}`} className="inline-flex items-center text-accent underline-offset-4 hover:underline max-sm:min-h-11">every question asked</Link>
        </p>
      )}
    </div>
  );
}
/** The name searched for among the questions: the label without a gloss in brackets ("Individual soul (jīva)" -> "Individual soul"). */
const askName = (label: string) => label.replace(/\s*\([^()]*\)\s*$/, "").trim() || label;
