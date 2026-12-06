import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import * as d3 from "d3";
import type { LetterStub } from "@/lib/types";
import { to } from "@/lib/refs";
import { nf } from "@/components/ui";
import { ChartTip, Segmented } from "./parts";
import { FIRST_YEAR, LAST_YEAR, MONTHS, dateParts, isoOf, niceDate, plural, tint, useWidth, weekday } from "./lib";

type Mode = "week" | "day";
interface Bin { n: number; days: { date: string; items: LetterStub[] }[] }
const DAY = 86_400_000;
const MONTH_START = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]; // day-of-year of each month's first day
const YEARS = d3.range(FIRST_YEAR, LAST_YEAR + 1);
/** Sequential, one hue (the letters colour): more letters = further from the surface, in every theme. */
const STEPS = [40, 54, 68, 84, 100];
const THRESHOLDS: Record<Mode, number[]> = { week: [4, 8, 15, 25], day: [2, 3, 5, 8] };
const classLabels = (t: number[]) => [t[0] - 1 === 1 ? "1" : `1–${t[0] - 1}`, ...t.slice(0, -1).map((a, i) => (t[i + 1] - 1 === a ? `${a}` : `${a}–${t[i + 1] - 1}`)), `${t[t.length - 1]}+`];

/** Hero calendar: one row per year 1947–1977, one cell per week (or day), coloured by the number of letters. */
export default function CalendarHeatmap({ letters, year, onYear }: { letters: LetterStub[]; year: string | null; onYear: (y: string | null) => void }) {
  const navigate = useNavigate();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [mode, setMode] = useState<Mode>("week");
  const [hover, setHover] = useState<{ y: number; b: number } | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);        // the year label the keyboard last stood on
  const yearEls = useRef(new Map<number, SVGGElement>());

  const model = useMemo(() => {
    const rows = new Map<number, Map<number, Bin>>();
    const totals = new Map<number, number>();
    const months = new Map<number, number[]>();        // per year: Jan … Dec, then the letters whose month is not recorded
    let offCalendar = 0; let noYear = 0; let max = 0;
    for (const l of letters) {
      const p = dateParts(l.d);
      if (!p || p.y < FIRST_YEAR || p.y > LAST_YEAR) { offCalendar++; noYear++; continue; }
      totals.set(p.y, (totals.get(p.y) ?? 0) + 1);
      let mm = months.get(p.y); if (!mm) months.set(p.y, (mm = new Array<number>(13).fill(0)));
      mm[p.m === null ? 12 : p.m - 1]++;
      if (p.m === null || p.d === null) { offCalendar++; continue; }
      const doy = Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(p.y, 0, 1)) / DAY);
      const b = mode === "week" ? Math.floor(doy / 7) : doy;
      let row = rows.get(p.y); if (!row) rows.set(p.y, (row = new Map()));
      let bin = row.get(b); if (!bin) row.set(b, (bin = { n: 0, days: [] }));
      const date = isoOf(p.y, p.m, p.d);
      let day = bin.days.find((d) => d.date === date); if (!day) bin.days.push((day = { date, items: [] }));
      day.items.push(l); bin.n++;
      if (bin.n > max) max = bin.n;
    }
    return { rows, totals, months, offCalendar, noYear, max };
  }, [letters, mode]);

  const cols = mode === "week" ? 53 : 366;
  const compact = width < 560;
  const labelW = compact ? 36 : 44;
  const totalW = compact ? 32 : 44;
  const svgW = Math.max(width, mode === "day" ? labelW + totalW + cols * 2 : 300);
  const step = (svgW - labelW - totalW) / cols;
  const gap = mode === "week" ? Math.min(2, step * 0.14) : 0;
  const rowH = compact ? 12 : 15;
  const rowStep = rowH + (compact ? 2 : 3);
  const top = 20;
  const height = top + YEARS.length * rowStep + 2;
  const color = useMemo(() => d3.scaleThreshold<number, string>().domain(THRESHOLDS[mode]).range(STEPS.map((s) => tint("var(--c-letters)", s))), [mode]);
  const selected = year && /^\d{4}$/.test(year) ? +year : null;

  const cellAt = (e: MouseEvent<SVGSVGElement>) => {
    const t = (e.target as Element).closest<SVGElement>("[data-b]");
    return t ? { y: +t.dataset.y!, b: +t.dataset.b! } : null;
  };
  const busiest = (bin: Bin) => bin.days.reduce((a, d) => (d.items.length > a.items.length || (d.items.length === a.items.length && d.date < a.date) ? d : a));
  const hovered = hover ? model.rows.get(hover.y)?.get(hover.b) : undefined;
  const span = (y: number, b: number) => {
    if (mode === "day") return niceDate(new Date(Date.UTC(y, 0, 1 + b)).toISOString().slice(0, 10));
    const a = new Date(Date.UTC(y, 0, 1 + b * 7)); const last = new Date(Math.min(Date.UTC(y, 0, 7 + b * 7), Date.UTC(y, 11, 31)));
    const f = (d: Date, withMonth: boolean) => `${d.getUTCDate()}${withMonth ? ` ${MONTHS[d.getUTCMonth()]}` : ""}`;
    return `${f(a, a.getUTCMonth() !== last.getUTCMonth())}–${f(last, true)} ${y}`;
  };
  // The year labels are one stop for the Tab key; ↑ ↓ Home End move between them (a toolbar, not 31 stops before the
  // search box). A year without letters is not offered as a filter — unless it is the filter that is set, so that it can
  // be cleared. On a phone the labels are plain text: rows of 12 px cannot be touched one at a time, and the Year
  // picker under the calendar (44 px) does the same.
  const offered = (y: number) => (model.totals.get(y) ?? 0) > 0 || selected === y;
  const stops = compact ? [] : YEARS.filter(offered);
  const tabYear = cursor !== null && stops.includes(cursor) ? cursor : selected !== null && stops.includes(selected) ? selected : stops[0];
  const yearKey = (e: KeyboardEvent, y: number) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onYear(selected === y ? null : String(y)); return; }
    const i = stops.indexOf(y);
    const next = e.key === "ArrowDown" ? stops[i + 1] : e.key === "ArrowUp" ? stops[i - 1] : e.key === "Home" ? stops[0] : e.key === "End" ? stops[stops.length - 1] : null;
    if (next === null) return;
    e.preventDefault();
    if (next !== undefined && next !== y) { setCursor(next); yearEls.current.get(next)?.focus(); }
  };
  const peak = [...model.totals].sort((a, b) => b[1] - a[1])[0];
  const labels = classLabels(THRESHOLDS[mode]);

  return (
    <section aria-label="Calendar of letters" className="card overflow-hidden p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="h-card">Thirty-one years, letter by letter</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Each row is a year, each cell a {mode}: the stronger the colour, the more letters were written.
            {peak && <> The fullest year is <button type="button" onClick={() => onYear(String(peak[0]))} className="font-medium text-ink underline decoration-accent/50 decoration-dotted underline-offset-4 hover:text-accent">{peak[0]}</button> with {nf(peak[1])}.</>}
            {" "}Select a cell to open that day{compact ? "." : "; select a year to filter."}
          </p>
        </div>
        <Segmented label="Cell size" value={mode} onChange={(m) => { setMode(m); setHover(null); }} options={[{ value: "week", label: "Weeks" }, { value: "day", label: "Days" }]} />
      </div>

      <div ref={ref} className="scrollbar-thin overflow-x-auto">
        <div className="relative" style={{ width: svgW }}>
          {width > 0 && (
            <svg width={svgW} height={height} role="group" className="block select-none"
              aria-label={`Calendar of letters per ${mode}, ${FIRST_YEAR} to ${LAST_YEAR}: ${nf(letters.length - model.offCalendar)} letters with a full date${model.offCalendar ? `; ${nf(model.offCalendar)} without one are not drawn` : ""}${peak ? `. Most letters in ${peak[0]}: ${nf(peak[1])}` : ""}. The same numbers follow as a table by year and month.`}
              onMouseMove={(e) => { const c = cellAt(e); setHover((h) => (c ? (h && h.y === c.y && h.b === c.b ? h : c) : null)); }}
              onMouseLeave={() => setHover(null)}
              onClick={(e) => { const c = cellAt(e); const bin = c && model.rows.get(c.y)?.get(c.b); if (bin) navigate(to.day(busiest(bin).date)); }}>
              {/* month axis */}
              {MONTH_START.map((doy, i) => (
                <text key={i} x={labelW + (mode === "week" ? doy / 7 : doy) * step} y={12} fontSize={11} style={{ fill: "var(--faint)" }}>
                  {step * (mode === "week" ? 4.3 : 30) > 26 ? MONTHS[i] : MONTHS[i][0]}
                </text>
              ))}
              {YEARS.map((y, i) => {
                const row = model.rows.get(y); const yy = top + i * rowStep; const on = selected === y; const dim = selected !== null && !on;
                const label = (
                  <text x={labelW - 8} y={yy + rowH / 2} textAnchor="end" dominantBaseline="central" fontSize={11} fontWeight={on ? 700 : 500}
                    style={{ fill: on ? "var(--accent)" : model.totals.get(y) ? "var(--muted)" : "var(--faint)", fontVariantNumeric: "tabular-nums" }}>{y}</text>
                );
                return (
                  <g key={y} opacity={dim ? 0.35 : 1}>
                    {stops.includes(y) ? (
                      <g ref={(el) => { if (el) yearEls.current.set(y, el); else yearEls.current.delete(y); }} role="button" tabIndex={y === tabYear ? 0 : -1} aria-pressed={on}
                        aria-label={`${y}: ${plural(model.totals.get(y) ?? 0, "letter")}. ${on ? "Clear year filter" : "Filter to this year"}`}
                        onFocus={() => setCursor(y)} onClick={(e) => { e.stopPropagation(); onYear(on ? null : String(y)); }} onKeyDown={(e) => yearKey(e, y)}
                        className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[var(--accent)] [&:hover>text]:fill-[var(--accent)]">
                        <rect x={0} y={yy - 1} width={labelW - 4} height={rowH + 2} rx={4} fill="transparent" stroke="transparent" strokeWidth={1.5} />
                        {label}
                      </g>
                    ) : label}
                    <rect x={labelW} y={yy} width={svgW - labelW - totalW} height={rowH} rx={3} style={{ fill: "color-mix(in oklab, var(--line) 42%, transparent)" }} />
                    {row && [...row].map(([b, bin]) => (
                      <rect key={b} data-y={y} data-b={b} x={labelW + b * step + gap / 2} y={yy} width={Math.max(1, step - gap)} height={rowH} rx={mode === "week" ? 2 : 0}
                        className="cursor-pointer" style={{ fill: color(bin.n) }} />
                    ))}
                    <text x={svgW - 2} y={yy + rowH / 2} textAnchor="end" dominantBaseline="central" fontSize={11} style={{ fill: "var(--faint)", fontVariantNumeric: "tabular-nums" }}>
                      {model.totals.get(y) ? nf(model.totals.get(y)) : ""}
                    </text>
                  </g>
                );
              })}
              {hover && hovered && (
                <rect pointerEvents="none" x={labelW + hover.b * step + gap / 2 - 1} y={top + (hover.y - FIRST_YEAR) * rowStep - 1} width={Math.max(1, step - gap) + 2} height={rowH + 2} rx={3}
                  fill="none" strokeWidth={1.5} style={{ stroke: "var(--ink)" }} />
              )}
            </svg>
          )}
          {hover && hovered && (
            <ChartTip x={labelW + (hover.b + 0.5) * step} y={top + (hover.y - FIRST_YEAR) * rowStep} width={svgW}>
              <div className="font-medium text-ink">{mode === "day" ? `${weekday(hovered.days[0].date)}, ` : ""}{span(hover.y, hover.b)}</div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-sm" style={{ background: color(hovered.n) }} />
                <span className="tabular-nums text-ink">{plural(hovered.n, "letter")}</span>
                {mode === "week" && hovered.days.length > 1 && <span>· busiest {niceDate(busiest(hovered).date, true).replace(/ \d{4}$/, "")} ({busiest(hovered).items.length})</span>}
              </div>
              <div className="mt-1 line-clamp-2 text-faint">
                To {[...new Set(hovered.days.flatMap((d) => d.items.map((l) => l.to)))].slice(0, 4).join(", ")}
                {new Set(hovered.days.flatMap((d) => d.items.map((l) => l.to))).size > 4 ? " and others" : ""}
              </div>
            </ChartTip>
          )}
        </div>
      </div>

      {/* the same numbers as text: letters per month of every year */}
      <table className="sr-only table-fixed">
        <caption className="whitespace-normal">
          Letters per month, {FIRST_YEAR} to {LAST_YEAR}: {nf(letters.length - model.noYear)} letters
          {model.noYear > 0 ? `; ${nf(model.noYear)} more have no year and are not in this table` : ""}.
        </caption>
        <thead><tr><th scope="col">Year</th>{MONTHS.map((m) => <th key={m} scope="col">{m}</th>)}<th scope="col">Month not recorded</th><th scope="col">Total</th></tr></thead>
        <tbody>
          {YEARS.filter((y) => model.totals.has(y)).map((y) => {
            const mm = model.months.get(y) ?? [];
            return <tr key={y}><th scope="row">{y}</th>{mm.map((n, i) => <td key={i}>{n}</td>)}<td>{model.totals.get(y)}</td></tr>;
          })}
        </tbody>
      </table>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-label={`Colour scale: letters per ${mode}`}>
          <span className="label">Letters per {mode}</span>
          {labels.map((lab, i) => (
            <span key={lab} className="flex items-center gap-1.5">
              <span className="inline-block size-3 rounded-[3px]" style={{ background: tint("var(--c-letters)", STEPS[i]) }} />
              <span className="tabular-nums">{lab}</span>
            </span>
          ))}
        </div>
        <div className="text-faint">
          Year totals at right.
          {model.offCalendar > 0 && <> {plural(model.offCalendar, "letter")} without a full date {model.offCalendar === 1 ? "is" : "are"} not on the calendar.</>}
        </div>
      </div>
    </section>
  );
}
