/** Charts for the personal dashboard: calendar heatmap, 30-day columns, time-by-section donut. Plain SVG/CSS, theme tokens only. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { cn } from "@/lib/cn";
import { addDays, dayKey, fmtDur, fmtLong, SECTION_META, SECTIONS, type DayTime, type Section } from "./store";

/* ------------------------------------------------------------------ heatmap */
/** One hue, pale → full: none · under ⅓ of the goal · under ⅔ · under the goal · goal reached. */
const LEVELS = [
  "var(--raised)",
  "color-mix(in oklab, var(--accent) 28%, var(--raised))",
  "color-mix(in oklab, var(--accent) 52%, var(--raised))",
  "color-mix(in oklab, var(--accent) 76%, var(--raised))",
  "var(--accent)",
];
const LEVEL_LABEL = ["No reading", "Under a third of your goal", "Under two thirds", "Close to your goal", "Goal reached"];
function level(seconds: number, goal: number) {
  if (seconds <= 0) return 0;
  const f = seconds / Math.max(goal, 1);
  return f >= 1 ? 4 : f >= 2 / 3 ? 3 : f >= 1 / 3 ? 2 : 1;
}
const WEEKS = 53;

export function Heatmap({ days, goalSeconds }: { days: Record<string, DayTime>; goalSeconds: number }) {
  const todayKey = dayKey();
  const { cells, months, active, total } = useMemo(() => {
    const today = new Date();
    const mondayOffset = (today.getDay() + 6) % 7;
    const start = addDays(today, -mondayOffset - (WEEKS - 1) * 7);
    const cells: { key: string; date: Date; seconds: number; col: number; row: number }[] = [];
    const months: { col: number; label: string }[] = [];
    let active = 0; let total = 0; let lastMonth = -1;
    for (let i = 0; ; i++) {
      const date = addDays(start, i);
      if (date > today) break;
      const key = dayKey(date);
      const seconds = days[key]?.total ?? 0;
      const col = Math.floor(i / 7); const row = i % 7;
      if (row === 0 && date.getMonth() !== lastMonth) {
        // a new month starts in this column (skip a label that would collide with the previous one)
        if (months.length && col - months[months.length - 1].col < 3) months.pop();
        months.push({ col, label: format(date, date.getMonth() === 0 ? "MMM yyyy" : "MMM") });
        lastMonth = date.getMonth();
      }
      if (seconds >= 60) active++;
      total += seconds;
      cells.push({ key, date, seconds, col, row });
    }
    return { cells, months, active, total };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, todayKey]);

  const wrap = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; title: string; sub: string } | null>(null);
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, []);
  const show = (e: React.SyntheticEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-day]");
    const box = wrap.current;
    if (!el || !box) { setTip(null); return; }
    const a = el.getBoundingClientRect(); const b = box.getBoundingClientRect();
    const seconds = Number(el.dataset.s ?? 0);
    setTip({
      x: Math.min(Math.max(a.left - b.left + a.width / 2, 80), b.width - 80), y: a.top - b.top,
      title: seconds > 0 ? fmtLong(seconds) : "No reading",
      sub: format(new Date(`${el.dataset.day}T00:00:00`), "EEEE d MMMM yyyy"),
    });
  };

  return (
    <div ref={wrap} className="relative">
      <div ref={scroller} className="scrollbar-thin overflow-x-auto pb-2" onMouseLeave={() => setTip(null)}>
        <div role="img" aria-label={`Daily reading over the last 12 months: ${active} days with reading, ${fmtLong(total)} in total.`}
          className="grid min-w-[760px] gap-[3px]" onMouseOver={show} onClick={show}
          style={{ gridTemplateColumns: `auto repeat(${WEEKS}, minmax(11px, 1fr))` }}>
          {months.map((m) => <div key={m.col} className="whitespace-nowrap pb-1 text-[10px] leading-none text-faint" style={{ gridColumn: `${m.col + 2} / span 3`, gridRow: 1 }}>{m.label}</div>)}
          {["Mon", "Wed", "Fri"].map((d, i) => <div key={d} className="self-center pr-1.5 text-[10px] leading-none text-faint" style={{ gridColumn: 1, gridRow: i * 2 + 2 }}>{d}</div>)}
          {cells.map((c) => (
            <div key={c.key} data-day={c.key} data-s={c.seconds}
              className={cn("aspect-square rounded-[3px]", c.key === todayKey && "outline outline-1 outline-offset-1 outline-ink/50")}
              style={{ gridColumn: c.col + 2, gridRow: c.row + 2, background: LEVELS[level(c.seconds, goalSeconds)] }} />
          ))}
        </div>
      </div>
      {tip && (
        <div className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-lg" style={{ left: tip.x, top: tip.y - 6 }}>
          <div className="font-semibold text-ink">{tip.title}</div>
          <div className="text-muted">{tip.sub}</div>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span><span className="tabular-nums text-ink">{active}</span> {active === 1 ? "day" : "days"} with reading · <span className="tabular-nums text-ink">{fmtDur(total)}</span> in the last 12 months</span>
        <span className="flex items-center gap-1.5 text-faint">
          Less
          {LEVELS.map((bg, i) => <span key={i} title={LEVEL_LABEL[i]} className="size-3 rounded-[3px]" style={{ background: bg }} />)}
          More <span className="hidden sm:inline">· full colour = daily goal reached</span>
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ last 30 days */
function niceMax(minutes: number) {
  for (const n of [5, 10, 20, 30, 40, 60, 90, 120, 180, 240, 360, 480, 720, 1440]) if (minutes <= n) return n;
  return Math.ceil(minutes / 60) * 60;
}
export interface DayPoint { key: string; date: Date; seconds: number }

export function DayBars({ data, goalSeconds }: { data: DayPoint[]; goalSeconds: number }) {
  const peak = Math.max(...data.map((d) => d.seconds), goalSeconds, 60);
  const maxMin = niceMax(Math.ceil(peak / 60));
  const max = maxMin * 60;
  const ticks = [0, maxMin / 2, maxMin];
  const goalPct = (goalSeconds / max) * 100;
  const total = data.reduce((a, d) => a + d.seconds, 0);
  return (
    <div>
      <div className="flex gap-2">
        <div className="relative h-44 w-9 shrink-0 text-[10px] tabular-nums text-faint" aria-hidden="true">
          {ticks.map((t) => <span key={t} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(t / maxMin) * 100}%` }}>{t}m</span>)}
        </div>
        <div className="relative h-44 min-w-0 flex-1" role="img" aria-label={`Reading time per day over the last 30 days, ${fmtLong(total)} in total. Daily goal ${fmtLong(goalSeconds)}.`}>
          {ticks.map((t) => <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / maxMin) * 100}%` }} />)}
          <div className="absolute inset-x-0 border-t border-faint" style={{ bottom: `${goalPct}%` }} />
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <div key={d.key} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
                <div className="relative w-full max-w-6" style={{ height: `${(d.seconds / max) * 100}%`, minHeight: d.seconds > 0 ? 2 : 0 }}>
                  <div className="size-full rounded-t-[4px] bg-accent opacity-85 transition-opacity group-hover:opacity-100" />
                  <div className={cn("pointer-events-none absolute bottom-full z-20 mb-1.5 hidden whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-lg group-hover:block",
                    i < 5 ? "left-0" : i > data.length - 6 ? "right-0" : "left-1/2 -translate-x-1/2")}>
                    <div className="font-semibold text-ink">{d.seconds > 0 ? fmtLong(d.seconds) : "No reading"}</div>
                    <div className="text-muted">{format(d.date, "EEE d MMM")}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="ml-11 mt-1.5 flex gap-[2px] text-[10px] text-faint" aria-hidden="true">
        {data.map((d, i) => {
          const last = i === data.length - 1;
          const showLabel = last || (i % 7 === (data.length - 1) % 7 && i < data.length - 4);
          return <div key={d.key} className="relative h-3 min-w-0 flex-1">{showLabel && <span className={cn("absolute top-0 whitespace-nowrap leading-none", last ? "right-0 text-muted" : "left-1/2 -translate-x-1/2")}>{last ? "Today" : format(d.date, "d MMM")}</span>}</div>;
        })}
      </div>
      <div className="ml-11 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-[3px] bg-accent" />Minutes read</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t border-faint" />Daily goal ({fmtDur(goalSeconds)})</span>
        <span className="tabular-nums text-faint">{fmtDur(total)} in 30 days</span>
      </div>
      <details className="mt-2 text-xs text-muted">
        <summary className="cursor-pointer select-none hover:text-ink">Show as a table</summary>
        <table className="mt-2 w-full max-w-xs tabular-nums">
          <thead><tr className="text-left text-faint"><th className="py-1 font-normal">Day</th><th className="py-1 text-right font-normal">Reading</th></tr></thead>
          <tbody>{[...data].reverse().map((d) => <tr key={d.key} className="border-t border-line"><td className="py-1">{format(d.date, "EEE d MMM")}</td><td className="py-1 text-right text-ink">{d.seconds > 0 ? fmtLong(d.seconds) : "—"}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

/* ------------------------------------------------------------------ time by section */
export function SectionDonut({ totals }: { totals: Partial<Record<Section, number>> }) {
  const navigate = useNavigate();
  const [hover, setHover] = useState<Section | null>(null);
  const data = SECTIONS.map((s) => ({ s, v: totals[s] ?? 0 })).filter((d) => d.v > 0);
  const total = data.reduce((a, d) => a + d.v, 0);
  const size = 184; const stroke = 22; const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const gap = data.length > 1 ? 2 : 0; // 2px of surface between neighbours
  let acc = 0;
  const arcs = data.map((d) => { const len = (d.v / total) * c; const a = { ...d, len, start: acc }; acc += len; return a; });
  const pct = (v: number) => { const p = (v / total) * 100; return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`; };
  const focus = hover ? arcs.find((a) => a.s === hover) : undefined;
  if (!total) return <p className="py-10 text-center text-sm text-muted">No reading time in this period yet.</p>;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img"
          aria-label={`Reading time by section: ${arcs.map((a) => `${SECTION_META[a.s].label} ${pct(a.v)}`).join(", ")}.`}>
          {arcs.map((a) => (
            <circle key={a.s} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={SECTION_META[a.s].color}
              strokeWidth={hover === a.s ? stroke + 5 : stroke} strokeDasharray={`${Math.max(a.len - gap, 0.75)} ${c}`} strokeDashoffset={-a.start}
              opacity={hover && hover !== a.s ? 0.45 : 1} pointerEvents="stroke" className="cursor-pointer" style={{ transition: "stroke-width .15s, opacity .15s" }}
              onMouseEnter={() => setHover(a.s)} onMouseLeave={() => setHover(null)} onClick={() => navigate(SECTION_META[a.s].to)} />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-faint">{focus ? SECTION_META[focus.s].label : "Total"}</div>
            <div className="font-display text-2xl font-semibold text-ink">{fmtDur(focus ? focus.v : total)}</div>
            {focus && <div className="text-xs tabular-nums text-muted">{pct(focus.v)}</div>}
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 text-sm">
        {arcs.map((a) => (
          <li key={a.s} onMouseEnter={() => setHover(a.s)} onMouseLeave={() => setHover(null)}
            className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors", hover === a.s && "bg-raised")}>
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: SECTION_META[a.s].color }} />
            <Link to={SECTION_META[a.s].to} className="min-w-0 flex-1 truncate text-ink hover:text-accent">{SECTION_META[a.s].label}</Link>
            <span className="tabular-nums text-muted">{fmtDur(a.v)}</span>
            <span className="w-10 text-right tabular-nums text-faint">{pct(a.v)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
