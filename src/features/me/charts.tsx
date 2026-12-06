/**
 * Charts of /me: the calendar of reading days, the last 30 days, and reading time by part of the site.
 * Plain HTML/CSS and theme tokens only. Every chart names its unit and explains its colours; lengths are linear.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import { cn } from "@/lib/cn";
import { ACTIVE_DAY } from "./stats";
import { addDays, dayKey, fmtLong, SECTION_META, SECTIONS, type DayTime, type Section } from "./store";

/* ------------------------------------------------------------------ calendar */
/** A day without reading: clearly a square in every theme (the raised tone alone disappears on the dark surface). */
const EMPTY = "color-mix(in oklab, var(--ink) 11%, var(--surface))";
/** One hue, pale → full: no reading · three steps below the daily goal · goal reached. */
const LEVELS = [
  EMPTY,
  "color-mix(in oklab, var(--accent) 34%, var(--surface))",
  "color-mix(in oklab, var(--accent) 56%, var(--surface))",
  "color-mix(in oklab, var(--accent) 78%, var(--surface))",
  "var(--accent)",
];
/**
 * Where the steps lie, in whole minutes, for a daily goal of `goal` minutes: a third and two thirds of it.
 * The legend prints these same numbers, so what it says is exactly what the colours mean.
 */
export function calendarSteps(goal: number): { t1: number; t2: number; goal: number } {
  const g = Math.max(1, Math.round(goal));
  if (g < 3) return { t1: g, t2: g, goal: g };
  const t1 = Math.max(1, Math.round(g / 3));
  const t2 = Math.min(g - 1, Math.max(t1 + 1, Math.round((2 * g) / 3)));
  return { t1, t2, goal: g };
}
function level(seconds: number, steps: { t1: number; t2: number; goal: number }) {
  if (seconds <= 0) return 0;
  const m = seconds / 60;
  return m >= steps.goal ? 4 : m >= steps.t2 ? 3 : m >= steps.t1 ? 2 : 1;
}
const MAX_WEEKS = 53;
const MIN_CELL = 12; // px — a day never gets smaller than this; fewer weeks are shown instead
const GAP = 3;
const LABEL_W = 30;

export function Heatmap({ days, goalMinutes }: { days: Record<string, DayTime>; goalMinutes: number }) {
  const todayKey = dayKey();
  const wrap = useRef<HTMLDivElement>(null);
  // as many weeks as fit the card without scrolling: a year on a desktop, about four months on a phone
  const [weeks, setWeeks] = useState(MAX_WEEKS);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setWeeks(Math.max(8, Math.min(MAX_WEEKS, Math.floor((el.clientWidth - LABEL_W + GAP) / (MIN_CELL + GAP)))));
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const steps = useMemo(() => calendarSteps(goalMinutes), [goalMinutes]);

  const { cells, months, active, total } = useMemo(() => {
    const today = new Date();
    const mondayOffset = (today.getDay() + 6) % 7;
    const start = addDays(today, -mondayOffset - (weeks - 1) * 7);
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
      if (seconds >= ACTIVE_DAY) active++;
      total += seconds;
      cells.push({ key, date, seconds, col, row });
    }
    // a label needs three columns; one that starts in the last two would be cut off
    while (months.length && months[months.length - 1].col > weeks - 3) months.pop();
    return { cells, months, active, total };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, todayKey, weeks]);

  const [tip, setTip] = useState<{ x: number; y: number; title: string; sub: string } | null>(null);
  const show = (e: React.SyntheticEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-day]");
    const box = wrap.current;
    if (!el || !box) { setTip(null); return; }
    const a = el.getBoundingClientRect(); const b = box.getBoundingClientRect();
    const seconds = Number(el.dataset.s ?? 0);
    setTip({
      x: Math.min(Math.max(a.left - b.left + a.width / 2, 84), b.width - 84), y: a.top - b.top,
      title: seconds > 0 ? fmtLong(seconds) : "No reading",
      sub: format(new Date(`${el.dataset.day}T00:00:00`), "EEEE d MMMM yyyy"),
    });
  };
  const span = weeks >= MAX_WEEKS ? "the last 12 months" : `the last ${weeks} weeks`;
  // the same days for the keyboard and for screen readers: every day with reading, month by month, newest first
  const byMonth = useMemo(() => {
    const out: { key: string; label: string; total: number; days: { key: string; date: Date; seconds: number }[] }[] = [];
    for (const c of cells) {
      if (c.seconds <= 0) continue;
      const key = c.key.slice(0, 7);
      let m = out.find((x) => x.key === key);
      if (!m) { m = { key, label: format(c.date, "MMMM yyyy"), total: 0, days: [] }; out.push(m); }
      m.total += c.seconds; m.days.push({ key: c.key, date: c.date, seconds: c.seconds });
    }
    out.forEach((m) => m.days.reverse());
    return out.reverse();
  }, [cells]);
  const legend: { bg: string; label: string }[] = [
    { bg: LEVELS[0], label: "none" },
    ...(steps.t1 < steps.goal ? [{ bg: LEVELS[1], label: `under ${steps.t1}` }, { bg: LEVELS[2], label: `${steps.t1}–${steps.t2}` }, { bg: LEVELS[3], label: `${steps.t2}–${steps.goal}` }]
      : [{ bg: LEVELS[1], label: `under ${steps.goal}` }]),
    { bg: LEVELS[4], label: `${steps.goal} or more — your goal` },
  ];

  return (
    <div ref={wrap} className="relative" onMouseLeave={() => setTip(null)}>
      <div role="img" aria-label={`Reading time on each day of ${span}: ${active} ${active === 1 ? "day" : "days"} with at least a minute of reading, ${fmtLong(total)} in all.`}
        className="grid" onMouseOver={show} onClick={show}
        style={{ gap: GAP, gridTemplateColumns: `${LABEL_W - GAP}px repeat(${weeks}, minmax(0, 1fr))` }}>
        {months.map((m) => <div key={m.col} className="whitespace-nowrap pb-1 text-[11px] leading-none text-faint" style={{ gridColumn: `${m.col + 2} / span 3`, gridRow: 1 }}>{m.label}</div>)}
        {["Mon", "Wed", "Fri"].map((d, i) => <div key={d} className="self-center text-[11px] leading-none text-faint" style={{ gridColumn: 1, gridRow: i * 2 + 2 }}>{d}</div>)}
        {cells.map((c) => (
          <div key={c.key} data-day={c.key} data-s={c.seconds}
            className={cn("aspect-square rounded-[3px]", c.key === todayKey && "outline outline-1 outline-offset-1 outline-ink/60")}
            style={{ gridColumn: c.col + 2, gridRow: c.row + 2, background: LEVELS[level(c.seconds, steps)] }} />
        ))}
      </div>
      {tip && (
        <div className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-e2" style={{ left: tip.x, top: tip.y - 6 }}>
          <div className="font-semibold text-ink">{tip.title}</div>
          <div className="text-muted">{tip.sub}</div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted">
        <span><span className="tabular-nums text-ink">{active}</span> {active === 1 ? "day" : "days"} with reading · <span className="tabular-nums text-ink">{fmtLong(total)}</span> in {span}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5" aria-label="What the colours mean">
          <span>Minutes read in a day:</span>
          {legend.map((l) => <span key={l.label} className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden className="size-3 rounded-[3px]" style={{ background: l.bg }} />{l.label}</span>)}
        </span>
      </div>
      {/* the squares answer the mouse only; this gives each day's figure to the keyboard and to screen readers */}
      <details className="mt-3 text-xs text-muted">
        <summary className="inline-flex min-h-8 cursor-pointer select-none items-center rounded-md hover:text-ink max-sm:min-h-11">Show {span} as a table</summary>
        {!byMonth.length ? <p className="mt-1">No reading in {span}.</p> : (
          <table className="mt-1 w-full max-w-xs tabular-nums">
            <caption className="sr-only">Reading time on each day of {span} with reading, by month, the latest first</caption>
            <thead><tr className="text-left"><th scope="col" className="label py-1">Day</th><th scope="col" className="label py-1 text-right">Read</th></tr></thead>
            {byMonth.map((m) => (
              <tbody key={m.key}>
                <tr className="border-t border-line">
                  <th scope="rowgroup" className="py-1.5 text-left font-semibold text-ink">{m.label}</th>
                  <td className="py-1.5 text-right text-ink">{fmtLong(m.total)} · {m.days.length} {m.days.length === 1 ? "day" : "days"}</td>
                </tr>
                {m.days.map((d) => <tr key={d.key} className="border-t border-line/60"><td className="py-1 pl-3">{format(d.date, "EEE d MMM")}</td><td className="py-1 text-right">{fmtLong(d.seconds)}</td></tr>)}
              </tbody>
            ))}
          </table>
        )}
        <p className="mt-1.5 text-faint">Days without reading are left out.</p>
      </details>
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
  if (!total) return <p className="py-6 text-center text-sm text-muted">No reading in the last 30 days yet — a bar appears for each day you read.</p>;
  return (
    <div>
      <div className="flex gap-2">
        <div className="relative h-44 w-12 shrink-0 text-[11px] tabular-nums text-faint" aria-hidden="true">
          {ticks.map((t) => <span key={t} className="absolute right-0 translate-y-1/2 whitespace-nowrap leading-none" style={{ bottom: `${(t / maxMin) * 100}%` }}>{t} min</span>)}
        </div>
        <div className="relative h-44 min-w-0 flex-1" role="img" aria-label={`Reading time on each of the last 30 days, ${fmtLong(total)} in all. Daily goal ${fmtLong(goalSeconds)}.`}>
          {ticks.map((t) => <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / maxMin) * 100}%` }} />)}
          <div className="absolute inset-x-0 border-t border-dashed border-faint" style={{ bottom: `${goalPct}%` }} />
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <div key={d.key} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
                <div className="relative w-full max-w-6" style={{ height: `${(d.seconds / max) * 100}%`, minHeight: d.seconds > 0 ? 2 : 0 }}>
                  <div className="size-full rounded-t-[4px] bg-accent opacity-85 transition-opacity group-hover:opacity-100" />
                  <div className={cn("pointer-events-none absolute bottom-full z-20 mb-1.5 hidden whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-e2 group-hover:block",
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
      <div className="ml-14 mt-1.5 flex gap-[2px] text-[11px] text-faint" aria-hidden="true">
        {data.map((d, i) => {
          const last = i === data.length - 1;
          const showLabel = last || (i % 7 === (data.length - 1) % 7 && i < data.length - 4);
          return <div key={d.key} className="relative h-3 min-w-0 flex-1">{showLabel && <span className={cn("absolute top-0 whitespace-nowrap leading-none", last ? "right-0 text-muted" : "left-1/2 -translate-x-1/2")}>{last ? "Today" : format(d.date, "d MMM")}</span>}</div>;
        })}
      </div>
      <div className="ml-14 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2.5 rounded-[3px] bg-accent" />Minutes read that day</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="w-4 border-t border-dashed border-faint" />Daily goal ({fmtLong(goalSeconds)})</span>
        <span className="tabular-nums"><span className="text-ink">{fmtLong(total)}</span> in the 30 days</span>
      </div>
      <details className="mt-3 text-xs text-muted">
        <summary className="inline-flex min-h-8 cursor-pointer select-none items-center rounded-md hover:text-ink max-sm:min-h-11">Show the 30 days as a table</summary>
        <table className="mt-1 w-full max-w-xs tabular-nums">
          <thead><tr className="text-left"><th className="label py-1">Day</th><th className="label py-1 text-right">Read</th></tr></thead>
          <tbody>{[...data].reverse().map((d) => <tr key={d.key} className="border-t border-line"><td className="py-1">{format(d.date, "EEE d MMM")}</td><td className="py-1 text-right text-ink">{d.seconds > 0 ? fmtLong(d.seconds) : "—"}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}

/* ------------------------------------------------------------------ time by part of the site */
/**
 * Seven labelled bars in a fixed order (the parts of the site never change places), each as long as its share of the
 * largest. A part that was not read keeps its row — empty — so the reader also sees what has not been opened yet.
 */
export function SectionBars({ totals, empty = "No reading time in this period yet." }: { totals: Partial<Record<Section, number>>; empty?: string }) {
  const rows = SECTIONS.map((s) => ({ s, v: totals[s] ?? 0 }));
  const total = rows.reduce((a, d) => a + d.v, 0);
  const peak = Math.max(...rows.map((d) => d.v), 1);
  const pct = (v: number) => { const p = (v / total) * 100; return p > 0 && p < 1 ? "under 1%" : `${Math.round(p)}%`; };
  // seven empty bars say nothing: one sentence instead (design rule R11)
  if (!total) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="-mx-2" aria-label="Reading time by part of the site">
      {rows.map(({ s, v }) => (
        <li key={s}>
          {/* the whole row is the link: a full-height target on a phone */}
          <Link to={SECTION_META[s].to} className="group block rounded-xl px-2 py-1.5 transition-colors hover:bg-raised"
            aria-label={`${SECTION_META[s].label}: ${v > 0 ? `${fmtLong(v)}, ${pct(v)}` : "not read"}`}>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="inline-flex min-w-0 items-center gap-2 text-ink group-hover:text-accent">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: SECTION_META[s].color }} />
                <span className="truncate">{SECTION_META[s].label}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted">
                {v > 0 ? <><span className="text-ink">{fmtLong(v)}</span> · {pct(v)}</> : <span className="text-faint">not read</span>}
              </span>
            </span>
            <span className="mt-1 block h-2 overflow-hidden rounded-full bg-raised" aria-hidden="true">
              {v > 0 && <span className="block h-full rounded-full" style={{ width: `${Math.max((v / peak) * 100, 1)}%`, background: SECTION_META[s].color }} />}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
