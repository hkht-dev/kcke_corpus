import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { catLabel } from "@/lib/refs";
import type { LectureStub } from "@/lib/types";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CAT_GROUPS, talkKindColor, catGroup, talkDate, type CatGroup } from "./lib";
import { roveKeys } from "./controls";

type Row = { year: string; total: number } & Record<CatGroup, number>;
const groupLabel = (g: CatGroup) => (g === "other" ? "Other occasions" : catLabel(g));
const M = { t: 18, r: 6, b: 24, l: 36 };

/** Rounded data-end (top), square at the baseline. */
function topRounded(x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`;
}

/** Year × category stacked columns. Clicking a segment filters by year + category; the column or its label filters by year.
 *  `rows` are the talks to count — the caller passes each recording once. A talk known only to its year or month
 *  (`dp`) is counted in that year; only a talk with no date at all is left out, and the chart says how many.
 *  Keyboard: the columns are one Tab stop and the legend another; the arrow keys move between years (or kinds),
 *  Enter or Space chooses. */
export function YearCategoryChart({ rows, year, cat, onPick }: {
  rows: LectureStub[]; year: string | null; cat: string | null; onPick: (year: string | null, cat: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(() => (typeof window === "undefined" ? 640 : Math.max(260, Math.min(640, window.innerWidth - 80))));
  const [hover, setHover] = useState<string | null>(null);
  const [atYear, setAtYear] = useState<string | null>(null);      // the column and the legend chip the keyboard was on last
  const [atGroup, setAtGroup] = useState<CatGroup | null>(null);
  const h = w < 480 ? 190 : 230;

  const { data, undated, totals } = useMemo(() => {
    const by = new Map<string, Row>();
    const totals = Object.fromEntries(CAT_GROUPS.map((g) => [g, 0])) as Record<CatGroup, number>;
    let undated = 0;
    for (const l of rows) {
      const g = catGroup(l.cat);
      totals[g]++;
      const date = talkDate(l);
      if (!date) { undated++; continue; }
      const y = date.slice(0, 4);
      let r = by.get(y);
      if (!r) { r = { year: y, total: 0, regular_class: 0, room_conversation: 0, morning_walk: 0, initiation: 0, interview: 0, other: 0 }; by.set(y, r); }
      r[g]++; r.total++;
    }
    const ys = [...by.keys()].map(Number);
    const data: Row[] = ys.length
      ? d3.range(Math.min(...ys), Math.max(...ys) + 1).map((y) => by.get(String(y)) ?? { year: String(y), total: 0, regular_class: 0, room_conversation: 0, morning_walk: 0, initiation: 0, interview: 0, other: 0 })
      : [];
    return { data, undated, totals };
  }, [rows]);

  const empty = data.length === 0;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(Math.max(260, Math.floor(el.clientWidth)));
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [empty]);

  const x = useMemo(() => d3.scaleBand<string>().domain(data.map((d) => d.year)).range([M.l, w - M.r]).paddingInner(0.2).paddingOuter(0.1), [data, w]);
  const y = useMemo(() => d3.scaleLinear().domain([0, Math.max(1, d3.max(data, (d) => d.total) ?? 1)]).nice(4).range([h - M.b, M.t]), [data, h]);
  const series = useMemo(() => d3.stack<Row, CatGroup>().keys([...CAT_GROUPS])(data), [data]);
  const bw = Math.min(24, x.bandwidth());
  const labelAll = x.bandwidth() >= 30;      // room for a number above every column; on a phone only the tallest is labelled
  const selGroup = cat ? catGroup(cat) : null;
  const peak = data.reduce<Row | null>((a, d) => (!a || d.total > a.total ? d : a), null);
  const hv = hover ? data.find((d) => d.year === hover) : undefined;
  const plotted = data.reduce((a, d) => a + d.total, 0);
  const topOf = (d: Row) => [...CAT_GROUPS].reverse().find((g) => d[g] > 0);
  // beside the hovered column (never on top of it): to its right while there is room, otherwise to its left
  const TIP_W = 176;
  const hx = hv ? (x(hv.year) ?? 0) + x.bandwidth() / 2 : 0;
  const tipLeft = Math.max(0, Math.min(w - TIP_W, hx + bw / 2 + 10 + TIP_W <= w ? hx + bw / 2 + 10 : hx - bw / 2 - 10 - TIP_W));

  if (!data.length) return <div ref={box} className="grid h-40 place-items-center text-sm text-muted">No dated talks match these filters.</div>;
  // the one column and the one legend chip that Tab reaches: where the keyboard was last, else the chosen one, else the first
  const has = (yr: string | null) => !!yr && data.some((d) => d.year === yr);
  const tabYear = has(atYear) ? atYear : has(year) ? year : data[0].year;
  const legend = CAT_GROUPS.filter((g) => totals[g] > 0);
  const tabGroup = atGroup && legend.includes(atGroup) ? atGroup : selGroup && legend.includes(selGroup) ? selGroup : legend[0];

  return (
    <div>
      <div ref={box} className="relative w-full min-w-0" onMouseLeave={() => setHover(null)}>
        <svg width={w} height={h} role="group" onKeyDown={roveKeys}
          aria-label={`Talks per year, stacked by occasion: ${nf(plotted)} talks from ${data[0].year} to ${data[data.length - 1].year}. The arrow keys move between the years; Enter chooses one. The same numbers follow as a table.`} className="block overflow-visible">
          {y.ticks(4).map((t) => (
            <g key={t} transform={`translate(0,${y(t)})`}>
              <line x1={M.l} x2={w - M.r} stroke="var(--line)" strokeWidth={1} />
              <text x={M.l - 8} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--faint)" style={{ fontVariantNumeric: "tabular-nums" }}>{nf(t)}</text>
            </g>
          ))}
          <text x={M.l - 8} y={8} textAnchor="end" fontSize={11} fill="var(--faint)">talks</text>
          {data.map((d) => {
            const bx = (x(d.year) ?? 0) + (x.bandwidth() - bw) / 2;
            const dimYear = !!year && year !== d.year;
            const top = topOf(d);
            return (
              <g key={d.year} data-rove tabIndex={d.year === tabYear ? 0 : -1} role="button" aria-pressed={year === d.year}
                aria-label={`${d.year}: ${nf(d.total)} talks. ${CAT_GROUPS.filter((g) => d[g]).map((g) => `${groupLabel(g)} ${d[g]}`).join(", ")}`}
                className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-[var(--accent)]"
                onMouseEnter={() => setHover(d.year)} onFocus={() => { setHover(d.year); setAtYear(d.year); }} onBlur={() => setHover(null)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(year === d.year ? null : d.year, cat); } }}>
                <rect x={x(d.year)} y={M.t - 6} width={x.bandwidth()} height={h - M.t + 6} rx={6} fill={hover === d.year ? "var(--raised)" : "transparent"} strokeWidth={1.5} stroke="transparent"
                  onClick={() => onPick(year === d.year ? null : d.year, cat)} />
                {series.map((s) => {
                  const pt = s[data.indexOf(d)];
                  const v = pt[1] - pt[0];
                  if (!v) return null;
                  const y1 = y(pt[1]), full = y(pt[0]) - y1;
                  const hh = Math.max(full - 2, Math.min(full, 1)); // 2px surface gap between segments
                  const dim = dimYear || (!!selGroup && selGroup !== s.key);
                  const common = {
                    fill: talkKindColor(s.key), opacity: dim ? 0.25 : 1, className: "transition-opacity duration-200 hover:opacity-80",
                    onClick: () => (year === d.year && selGroup === s.key ? onPick(null, null) : onPick(d.year, s.key)),
                  };
                  return s.key === top
                    ? <path key={s.key} d={topRounded(bx, y1, bw, hh, 4)} {...common} />
                    : <rect key={s.key} x={bx} y={y1} width={bw} height={hh} {...common} />;
                })}
                {d.total > 0 && (labelAll || peak?.year === d.year) && (
                  <text x={bx + bw / 2} y={y(d.total) - 5} textAnchor="middle" fontSize={11} fontWeight={peak?.year === d.year ? 600 : 400} fill={peak?.year === d.year ? "var(--ink)" : "var(--muted)"}
                    opacity={dimYear ? 0.5 : 1} style={{ fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>{nf(d.total)}</text>
                )}
                <text x={(x(d.year) ?? 0) + x.bandwidth() / 2} y={h - 7} textAnchor="middle" fontSize={11} fontWeight={year === d.year ? 700 : 400}
                  fill={year === d.year ? "var(--accent)" : "var(--muted)"} style={{ fontVariantNumeric: "tabular-nums" }}
                  onClick={() => onPick(year === d.year ? null : d.year, cat)}>
                  {x.bandwidth() >= 34 ? d.year : `’${d.year.slice(2)}`}
                </text>
              </g>
            );
          })}
          <line x1={M.l} x2={w - M.r} y1={y(0)} y2={y(0)} stroke="var(--faint)" strokeWidth={1} />
        </svg>
        {hv && (
          <div role="status" className="pointer-events-none absolute z-10 rounded-xl border border-line bg-raised p-2.5 text-xs shadow-e2" style={{ left: tipLeft, top: 0, width: TIP_W }}>
            <div className="flex items-baseline justify-between gap-2"><span className="font-display text-base font-semibold text-ink">{hv.year}</span><span className="tabular-nums text-muted">{nf(hv.total)} talks</span></div>
            <ul className="mt-1 space-y-0.5">
              {CAT_GROUPS.filter((g) => hv[g] > 0).map((g) => (
                <li key={g} className="flex items-center gap-1.5 text-muted"><span className="size-2 rounded-sm" style={{ background: talkKindColor(g) }} /><span className="truncate">{groupLabel(g)}</span><span className="ml-auto tabular-nums text-ink">{nf(hv[g])}</span></li>
              ))}
            </ul>
            <div className="mt-1.5 text-xs text-faint">Click a colour to filter</div>
          </div>
        )}
      </div>
      {/* on a phone: one row that scrolls sideways (design rule R12), not three rows of chips under the chart */}
      <div className="mt-3 flex flex-wrap gap-1.5 max-sm:-m-1 max-sm:mt-2 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:p-1 max-sm:[scrollbar-width:none] max-sm:*:shrink-0 max-sm:*:whitespace-nowrap max-sm:[&::-webkit-scrollbar]:hidden" role="group" aria-label="Categories" onKeyDown={roveKeys}>
        {legend.map((g) => (
          <button key={g} type="button" data-rove tabIndex={g === tabGroup ? 0 : -1} onFocus={() => setAtGroup(g)} aria-pressed={selGroup === g} onClick={() => onPick(year, selGroup === g ? null : g)}
            className={cn("chip transition-colors hover:text-ink max-sm:min-h-11 max-sm:!px-3", selGroup === g && "!border-accent/50 !bg-accent-soft !text-accent [&_.text-faint]:text-muted",!!selGroup && selGroup !== g && "opacity-60")}>
            <span className="size-2 rounded-sm" style={{ background: talkKindColor(g) }} />{groupLabel(g)}<span className="tabular-nums text-faint">{nf(totals[g])}</span>
          </button>
        ))}
        {undated > 0 && <span className="chip border-dashed max-sm:min-h-11 max-sm:!px-3">{nf(undated)} undated not plotted</span>}
      </div>
      <table className="sr-only table-fixed">
        <caption className="whitespace-normal">Talks per year by occasion ({nf(plotted)} talks{undated > 0 ? `; ${nf(undated)} without a date are not in the table` : ""})</caption>
        <thead><tr><th scope="col">Year</th>{CAT_GROUPS.map((g) => <th key={g} scope="col">{groupLabel(g)}</th>)}<th scope="col">Total</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.year}><th scope="row">{d.year}</th>{CAT_GROUPS.map((g) => <td key={g}>{d[g]}</td>)}<td>{d.total}</td></tr>)}</tbody>
        <tfoot><tr><th scope="row">All years</th>{CAT_GROUPS.map((g) => <td key={g}>{data.reduce((a, d) => a + d[g], 0)}</td>)}<td>{plotted}</td></tr></tfoot>
      </table>
    </div>
  );
}
