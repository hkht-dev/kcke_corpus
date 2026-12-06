/**
 * The global time lens — one period that the whole site honours (store: useTimeLens in @/lib/store).
 *
 *   <TimeLensChip/>   header chip + glass popover: talks & letters per year with a brush, presets and live counts
 *   useLensFilter()   { active, from, to, test(date), label } for any list that follows the lens
 *   <LensBanner/>     inline "Showing 1973–1975 only · Clear" notice; renders nothing while no lens is set
 */
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { CalendarRange, X } from "lucide-react";
import { inLens, useTimeLens } from "@/lib/store";
import { getJSON, indexUrl, useLectures, useStats } from "@/lib/data";
import type { Days } from "@/lib/types";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { trapTab } from "./dom";

/* ------------------------------------------------------------------ the time axis */
const Y0 = 1947, Y1 = 1977;
const YEARS = Y1 - Y0 + 1;
/** The brush works in month indexes: 0 = January 1947 … 372 = the end of December 1977. A selection is [start, endExclusive). */
const MONTHS = YEARS * 12;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Range = readonly [number, number];
const FULL: Range = [0, MONTHS];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pad2 = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const isFull = (r: Range) => r[0] <= 0 && r[1] >= MONTHS;
const yearAligned = (r: Range) => r[0] % 12 === 0 && r[1] % 12 === 0;
const yearsRange = (y0: number, y1: number): Range => [(y0 - Y0) * 12, (y1 - Y0 + 1) * 12];
const sameRange = (a: Range, b: Range) => a[0] === b[0] && a[1] === b[1];

const startIso = (i: number) => `${Y0 + Math.floor(i / 12)}-${pad2((i % 12) + 1)}-01`;
const endIso = (endExclusive: number) => {
  const j = endExclusive - 1, y = Y0 + Math.floor(j / 12), m = (j % 12) + 1;
  return `${y}-${pad2(m)}-${pad2(lastDay(y, m))}`;
};

interface Ymd { y: number; m: number; d: number }
function parseIso(s: string | null | undefined): Ymd | null {
  const m = s ? /^(\d{4})-(\d{2})-(\d{2})/.exec(s) : null;
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
/** The stored lens as a brush range, widened to whole months and clamped to the corpus span. */
function lensToRange(from: string | null, to: string | null): Range {
  const f = parseIso(from), t = parseIso(to);
  const a = clamp(f ? (f.y - Y0) * 12 + (f.m - 1) : 0, 0, MONTHS - 1);
  const b = clamp(t ? (t.y - Y0) * 12 + t.m : MONTHS, a + 1, MONTHS);
  return [a, b];
}

/* ------------------------------------------------------------------ labels */
/** 0 = a whole year boundary, 1 = a month boundary, 2 = an arbitrary day */
function grain(p: Ymd, edge: "from" | "to"): 0 | 1 | 2 {
  if (edge === "from" ? p.m === 1 && p.d === 1 : p.m === 12 && p.d === 31) return 0;
  return (edge === "from" ? p.d === 1 : p.d === lastDay(p.y, p.m)) ? 1 : 2;
}
const fmt = (p: Ymd, g: 0 | 1 | 2) => (g === 0 ? String(p.y) : g === 1 ? `${MON[p.m - 1]} ${p.y}` : `${p.d} ${MON[p.m - 1]} ${p.y}`);

/**
 * "All years" · "1973 – 1975" · "1966" · "Mar – Aug 1973" · "Mar 1973 – Aug 1975" · "Since 1970" · "Until 1969".
 * `tight` closes up the dash between two plain years ("1973–1975"), the way it is set in running text.
 */
export function lensLabel(from: string | null, to: string | null, tight = false): string {
  const f = parseIso(from), t = parseIso(to);
  if (!f && !t) return "All years";
  if (f && t) {
    const g = Math.max(grain(f, "from"), grain(t, "to")) as 0 | 1 | 2;
    const a = fmt(f, g), b = fmt(t, g);
    if (a === b) return a;
    if (g === 0) return `${a}${tight ? "–" : " – "}${b}`;
    if (g === 1 && f.y === t.y) return `${MON[f.m - 1]} – ${MON[t.m - 1]} ${f.y}`;
    return `${a} – ${b}`;
  }
  return f ? `Since ${fmt(f, grain(f, "from"))}` : `Until ${fmt(t!, grain(t!, "to"))}`;
}
/** The shortest honest form, for the chip on a phone: "All" · "1966" · "’73–’75". */
function lensShort(from: string | null, to: string | null): string {
  const f = parseIso(from), t = parseIso(to), yy = (y: number) => `’${String(y).slice(2)}`;
  if (!f && !t) return "All";
  if (f && t) return f.y === t.y ? String(f.y) : `${yy(f.y)}–${yy(t.y)}`;
  return f ? `${yy(f.y)}→` : `→${yy(t!.y)}`;
}
const rangeLabel = (r: Range, tight = false) => (isFull(r) ? "All years" : lensLabel(startIso(r[0]), endIso(r[1]), tight));
const monthName = (i: number) => `${MONTH_LONG[i % 12]} ${Y0 + Math.floor(i / 12)}`;

/* ------------------------------------------------------------------ public hook + banner */
export interface LensFilter {
  /** true when a period is set */
  active: boolean;
  from: string | null;
  to: string | null;
  /** does this ISO date fall inside the lens? Undated items pass only while no lens is set. */
  test: (date: string | null | undefined) => boolean;
  /** "All years", "1973 – 1975", "Mar 1973 – Aug 1975" … */
  label: string;
}
/** The lens as a ready-made filter. The returned object is stable until the lens changes, so it is safe in dependency lists. */
export function useLensFilter(): LensFilter {
  const from = useTimeLens((s) => s.from), to = useTimeLens((s) => s.to);
  return useMemo(() => ({
    active: !!(from || to), from, to,
    test: (date: string | null | undefined) => inLens(date, { from, to }),
    label: lensLabel(from, to),
  }), [from, to]);
}

/** Popover visibility lives outside the chip so the banner (or anything else) can open it. */
const useLensUi = create<{ open: boolean; chips: number; setOpen: (open: boolean) => void; mount: (d: 1 | -1) => void }>((set) => ({
  open: false, chips: 0, setOpen: (open) => set({ open }), mount: (d) => set((s) => ({ chips: Math.max(0, s.chips + d) })),
}));
/** Open the time-lens popover from anywhere (needs the header chip on the page). */
export const openTimeLens = () => useLensUi.getState().setOpen(true);

/** Drop above any list that honours the lens. Renders nothing while no lens is set. */
export function LensBanner({ className }: { className?: string }) {
  const { active, from, to } = useLensFilter();
  const clearLens = useTimeLens((s) => s.clearLens);
  const hasChip = useLensUi((s) => s.chips > 0), setOpen = useLensUi((s) => s.setOpen);
  if (!active) return null;
  const period = lensLabel(from, to, true);
  return (
    <div role="status" className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-2 text-sm text-muted", className)}>
      <CalendarRange aria-hidden className="size-4 shrink-0 text-accent" />
      <span>
        Showing{" "}
        {hasChip
          ? <button type="button" onClick={() => setOpen(true)} title="Change the period" className="font-semibold text-ink underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent">{period}</button>
          : <b className="font-semibold text-ink">{period}</b>}
        {" "}only
      </span>
      <span aria-hidden className="text-faint">·</span>
      <button type="button" onClick={clearLens} className="font-medium text-accent underline-offset-4 hover:underline">Clear</button>
    </div>
  );
}

/* ------------------------------------------------------------------ header chip */
export function TimeLensChip() {
  const { active, from, to, label } = useLensFilter();
  const clearLens = useTimeLens((s) => s.clearLens);
  const open = useLensUi((s) => s.open), setOpen = useLensUi((s) => s.setOpen), mount = useLensUi((s) => s.mount);
  const wrap = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { mount(1); return () => { mount(-1); useLensUi.getState().setOpen(false); }; }, [mount]);
  const close = useCallback((refocus: boolean) => { setOpen(false); if (refocus) btn.current?.focus({ preventScroll: true }); }, [setOpen]);
  return (
    <div ref={wrap} className={cn("flex h-11 shrink-0 items-center rounded-full border text-sm shadow-e1 transition-colors lg:h-9",
      active ? "border-accent/50 bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink")}>
      <button ref={btn} type="button" onClick={() => setOpen(!open)} aria-haspopup="dialog" aria-expanded={open}
        aria-label={active ? `Time lens: ${label}. Change the period` : "Time lens: all years. Limit the site to a period"}
        title="Time lens — limit the whole site to a period"
        className={cn("flex h-full min-w-11 items-center justify-center gap-1.5 rounded-full pl-2.5 lg:min-w-0", active ? "pr-1.5" : "pr-2.5 sm:pr-3")}>
        <CalendarRange aria-hidden className="size-4 shrink-0" />
        <span className="hidden whitespace-nowrap tabular-nums md:inline">{label}</span>
        <span className="whitespace-nowrap tabular-nums md:hidden">{lensShort(from, to)}</span>
      </button>
      {active && (
        <button type="button" onClick={clearLens} aria-label="Clear the time lens" title="Clear — show all years"
          className="relative mr-1 grid size-6 shrink-0 place-items-center rounded-full transition-colors after:absolute after:-inset-2.5 after:content-[''] hover:bg-accent/15 lg:after:-inset-1.5">
          <X aria-hidden className="size-3.5" />
        </button>
      )}
      {open && <LensPopover anchor={wrap} onClose={close} />}
    </div>
  );
}

/* ------------------------------------------------------------------ histogram geometry */
const PAD = { l: 34, r: 8, t: 8 };
const PLOT_H = 112, AXIS_H = 20, SVG_H = PAD.t + PLOT_H + AXIS_H;
const BASE = PAD.t + PLOT_H;
const TICK_YEARS = [1950, 1955, 1960, 1965, 1970, 1975];
interface Bin { a: number; b: number; L: number; T: number }

function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  const step = Math.max(1, (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p);
  const out: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(v);
  return out;
}
const n2 = (v: number) => Math.round(v * 100) / 100;
/** A bar segment; only the data end (top) is rounded, the baseline end stays square. */
function barPath(x: number, y: number, w: number, h: number, r: number) {
  const q = Math.min(r, h, w / 2);
  if (q < 0.75) return `M${n2(x)},${n2(y)}h${n2(w)}v${n2(h)}h${n2(-w)}Z`;
  return `M${n2(x)},${n2(y + h)}V${n2(y + q)}Q${n2(x)},${n2(y)} ${n2(x + q)},${n2(y)}H${n2(x + w - q)}Q${n2(x + w)},${n2(y)} ${n2(x + w)},${n2(y + q)}V${n2(y + h)}Z`;
}

/** Stacked columns: talks from the baseline, letters on top, a 2px surface gap between neighbours. Memoised so brushing never redraws them. */
const Bars = memo(function Bars({ bins, width, yMax }: { bins: Bin[]; width: number; yMax: number }) {
  const inner = width - PAD.l - PAD.r, k = (PLOT_H - 2) / Math.max(1, yMax);
  return (
    <>
      {bins.map((b) => {
        const slot = ((b.b - b.a) / MONTHS) * inner, gap = slot >= 6 ? 2 : 0;
        const w = Math.max(slot - gap, 0.6), x = PAD.l + (b.a / MONTHS) * inner + gap / 2;
        const hL = b.L ? Math.max(2, b.L * k) : 0, hT = b.T ? Math.max(2, b.T * k) : 0;
        const sg = hL && hT && gap ? 2 : 0;
        return (
          <g key={b.a}>
            {hL > 0 && <path d={barPath(x, BASE - hL, w, hL, hT ? 0 : 3)} fill="var(--c-lectures)" />}
            {hT > 0 && <path d={barPath(x, Math.max(PAD.t, BASE - hL - sg - hT), w, hT, 3)} fill="var(--c-letters)" />}
          </g>
        );
      })}
    </>
  );
});

/* ------------------------------------------------------------------ popover */
const PRESETS: { label: string; note?: string; range: Range }[] = [
  { label: "1947–65", note: "Before America", range: yearsRange(1947, 1965) },
  { label: "1966", note: "New York", range: yearsRange(1966, 1966) },
  { label: "1967–69", range: yearsRange(1967, 1969) },
  { label: "1970–72", range: yearsRange(1970, 1972) },
  { label: "1973–75", range: yearsRange(1973, 1975) },
  { label: "1976–77", range: yearsRange(1976, 1977) },
];
type DragKind = "new" | "move" | "a" | "b";
interface Drag { kind: DragKind; anchor: number; grab: number; width: number; startX: number; moved: boolean }

function LensPopover({ anchor, onClose }: { anchor: RefObject<HTMLElement | null>; onClose: (refocus: boolean) => void }) {
  const from = useTimeLens((s) => s.from), to = useTimeLens((s) => s.to);
  const setLens = useTimeLens((s) => s.setLens), clearLens = useTimeLens((s) => s.clearLens);
  const [sel, setSel] = useState<Range>(() => lensToRange(from, to));
  const [monthMode, setMonthMode] = useState(() => !yearAligned(lensToRange(from, to)));
  const [hover, setHover] = useState<Range | null>(null);
  const [dragging, setDragging] = useState(false);
  const titleId = useId();
  const clipId = `lens-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const panel = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const handleA = useRef<SVGGElement>(null), handleB = useRef<SVGGElement>(null);
  const drag = useRef<Drag | null>(null);

  /* ---- data ----
     Every figure is counted the way the lists count. Talks (features/lectures/lib.ts): each recording once — the second
     file of a recording kept twice (`dupOf`) is left out — and a talk known only to its month or year counts in every
     period that touches that month or year; they come from lectures.json, the talks list's own file. stats.json counts
     every file, so until lectures.json is in it only shapes the bars and no figure is shown. Letters per year come from
     stats.json; per month (only once month precision is wanted) from days.json, which holds the letters with a full
     date — the few known only to their year are the difference to the year's figure and, as in the letters list, count
     in every period that touches their year. */
  const stats = useStats();
  const lectures = useLectures();
  const days = useQuery({ queryKey: ["index", "days.json"], queryFn: () => getJSON<Days>(indexUrl("days.json")), enabled: monthMode, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  const talks = useMemo(() => {
    if (!lectures.data) return null;
    const byMonth = new Uint16Array(MONTHS), partial: Range[] = [];       // partial: the [first, end) months a partial date spans
    for (const l of lectures.data) {
      if (l.dupOf) continue;
      const f = parseIso(l.d);
      if (f) { const i = (f.y - Y0) * 12 + f.m - 1; if (i >= 0 && i < MONTHS) byMonth[i]++; continue; }
      const p = /^(\d{4})(?:-(\d{2}))?/.exec(l.dp ?? "");                // "1966" or "1972-02"; no date at all: in no period
      const a = p ? (+p[1] - Y0) * 12 + (p[2] ? +p[2] - 1 : 0) : -1;
      if (p && a >= 0 && a < MONTHS) partial.push([a, p[2] ? a + 1 : a + 12]);
    }
    return { byMonth, partial };
  }, [lectures.data]);
  /** Per year. `exact` once lectures.json is in; until then the talks are stats.json's count of files, for the bars only. */
  const yearly = useMemo<{ L: number[]; T: number[]; exact: boolean } | null>(() => {
    if (!stats.data) return null;
    const L = new Array<number>(YEARS).fill(0), T = new Array<number>(YEARS).fill(0);
    for (const [y, v] of Object.entries(stats.data.byYear)) { const i = +y - Y0; if (i >= 0 && i < YEARS) { L[i] = v.lectures; T[i] = v.letters; } }
    if (talks) {
      L.fill(0);
      talks.byMonth.forEach((n, i) => { L[Math.floor(i / 12)] += n; });
      for (const [a] of talks.partial) L[Math.floor(a / 12)]++;
    }
    return { L, T, exact: !!talks };
  }, [stats.data, talks]);
  const monthly = useMemo<{ L: Uint16Array; T: Uint16Array; yearOnlyT: number[] } | null>(() => {
    if (!days.data || !talks || !yearly) return null;
    const L = Uint16Array.from(talks.byMonth), T = new Uint16Array(MONTHS);
    for (const [a, b] of talks.partial) if (b - a === 1) L[a]++;          // a talk known to its month is drawn in that month
    for (const [d, v] of Object.entries(days.data)) {
      const i = (+d.slice(0, 4) - Y0) * 12 + (+d.slice(5, 7) - 1);
      if (i >= 0 && i < MONTHS) T[i] += v.T?.length ?? 0;
    }
    const yearOnlyT = yearly.T.map((n, y) => Math.max(0, n - T.subarray(y * 12, y * 12 + 12).reduce((s, v) => s + v, 0)));
    return { L, T, yearOnlyT };
  }, [days.data, talks, yearly]);
  /** Talks and letters inside [a, b), as the lists count them; null while the figures needed for that span are loading. */
  const count = useCallback((a: number, b: number): { L: number; T: number } | null => {
    const whole = a % 12 === 0 && b % 12 === 0;
    if (!talks || !yearly || (!whole && !monthly)) return null;
    let L = 0, T = 0;
    for (let i = a; i < b; i++) L += talks.byMonth[i];
    for (const [p, q] of talks.partial) if (p < b && q > a) L++;
    if (whole) for (let y = a / 12; y < b / 12; y++) T += yearly.T[y];
    else if (monthly) {
      for (let i = a; i < b; i++) T += monthly.T[i];
      for (let y = Math.floor(a / 12); y < Math.ceil(b / 12); y++) T += monthly.yearOnlyT[y];
    }
    return { L, T };
  }, [talks, yearly, monthly]);
  const monthBars = monthMode && !!monthly;
  const bins = useMemo<Bin[]>(() => {
    if (monthBars && monthly) return Array.from({ length: MONTHS }, (_, i) => ({ a: i, b: i + 1, L: monthly.L[i], T: monthly.T[i] }));
    if (yearly) return Array.from({ length: YEARS }, (_, i) => ({ a: i * 12, b: i * 12 + 12, L: yearly.L[i], T: yearly.T[i] }));
    return [];
  }, [monthBars, monthly, yearly]);
  const yMax = useMemo(() => bins.reduce((m, b) => Math.max(m, b.L + b.T), 0), [bins]);
  const ticks = useMemo(() => niceTicks(yMax), [yMax]);

  /* ---- placement: under the chip, kept inside the viewport (the sticky header never scrolls, so neither does this) ---- */
  const [box, setBox] = useState<{ left: number; top: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const vw = document.documentElement.clientWidth, width = Math.min(440, vw - 16);
      const r = anchor.current?.getBoundingClientRect(), shown = !!r && r.width > 0;
      setBox({ width, top: Math.round(shown ? r.bottom + 10 : 12), left: Math.round(clamp((shown ? r.right : vw - 8) - width, 8, vw - width - 8)) });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor]);
  const width = box ? box.width - 32 : 0;      // the panel has 16px of padding on each side
  const inner = Math.max(1, width - PAD.l - PAD.r);
  const xOf = (m: number) => PAD.l + (m / MONTHS) * inner;

  /* ---- dismissal + focus ---- */
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(true); } };
    const down = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && (panel.current?.contains(t) || anchor.current?.contains(t))) return;
      onClose(false);
    };
    document.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", down, true);
    return () => { document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", down, true); };
  }, [anchor, onClose]);
  const ready = width > 0;
  useEffect(() => { if (ready) handleA.current?.focus({ preventScroll: true }); }, [ready]);

  /* ---- committing ---- */
  const apply = () => {
    if (isFull(sel)) clearLens(); else setLens(startIso(sel[0]), endIso(sel[1]));
    onClose(true);
  };
  const clear = () => { clearLens(); onClose(true); };
  const pick = (r: Range) => { setSel(r); setMonthMode(false); };
  const toggleMonths = () => {
    if (monthMode) setSel(([a, b]) => [Math.floor(a / 12) * 12, Math.ceil(b / 12) * 12]);   // back to whole years: widen, never drop a month
    setMonthMode(!monthMode);
  };

  /* ---- brush: drag the plot for a new span, the body to slide it, a handle to stretch it ---- */
  const toMonth = (clientX: number) => {
    const r = svg.current!.getBoundingClientRect();
    return clamp(((clientX - r.left - PAD.l) / inner) * MONTHS, 0, MONTHS);
  };
  const unitAt = (m: number, u: number): Range => { const a = Math.min(Math.floor(m / u) * u, MONTHS - u); return [a, a + u]; };
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const fine = monthMode || e.shiftKey, u = fine ? 1 : 12;
    if (fine && !monthMode) setMonthMode(true);
    const m = toMonth(e.clientX), [a, b] = sel, px = inner / MONTHS;
    const reach = e.pointerType === "mouse" ? 9 : 16, innerReach = Math.min(reach, ((b - a) * px) / 4);
    // a handle is grabbed from just outside the selection, or from its outer quarter; the middle slides the whole span
    const nearA = m <= a ? (a - m) * px <= reach : (m - a) * px <= innerReach;
    const nearB = m >= b ? (m - b) * px <= reach : (b - m) * px <= innerReach;
    const kind: DragKind = nearA && (!nearB || m - a < b - m) ? "a" : nearB ? "b" : !isFull(sel) && m > a && m < b ? "move" : "new";
    drag.current = { kind, anchor: m, grab: m - a, width: b - a, startX: e.clientX, moved: false };
    if (kind === "new") setSel(unitAt(m, u));
    if (kind === "a") handleA.current?.focus({ preventScroll: true });
    if (kind === "b") handleB.current?.focus({ preventScroll: true });
    setDragging(true); setHover(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current, m = toMonth(e.clientX);
    if (!d) {      // not brushing: the readout under the chart follows the pointer
      const r = e.currentTarget.getBoundingClientRect(), u = monthBars ? 1 : 12;
      const inPlot = e.pointerType === "mouse" && e.clientX - r.left >= PAD.l && e.clientX - r.left <= PAD.l + inner && e.clientY - r.top <= BASE + 2;
      const next = inPlot ? unitAt(m, u) : null;
      setHover((h) => (h && next && sameRange(h, next) ? h : next));
      return;
    }
    const fine = monthMode || e.shiftKey, u = fine ? 1 : 12;
    if (fine && !monthMode) setMonthMode(true);
    if (Math.abs(e.clientX - d.startX) > 2) d.moved = true;
    setSel((prev) => {
      const [a, b] = prev;
      let next: Range;
      if (d.kind === "new") {
        const lo = Math.floor(Math.min(d.anchor, m) / u) * u, hi = Math.ceil(Math.max(d.anchor, m) / u) * u;
        next = hi > lo ? [lo, hi] : unitAt(m, u);
      } else if (d.kind === "move") {
        const na = clamp(Math.round((m - d.grab) / u) * u, 0, MONTHS - d.width);
        next = [na, na + d.width];
      } else if (d.kind === "a") next = [clamp(Math.round(m / u) * u, 0, b - u), b];
      else next = [a, clamp(Math.round(m / u) * u, a + u, MONTHS)];
      return sameRange(prev, next) ? prev : next;      // same snapped span: keep the state object, skip the render
    });
  };
  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null; setDragging(false);
    if (!d) return;
    // a plain click inside the selection picks the single year (or month) under the pointer
    if (d.kind === "move" && !d.moved && e.type === "pointerup") setSel(unitAt(d.anchor, monthMode ? 1 : 12));
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const onHandleKey = (edge: "a" | "b") => (e: ReactKeyboardEvent<SVGGElement>) => {
    if (e.key === "Enter") { e.preventDefault(); apply(); return; }
    const fine = monthMode || e.shiftKey, u = fine ? 1 : 12;
    const d = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -u : e.key === "ArrowRight" || e.key === "ArrowUp" ? u
      : e.key === "PageDown" ? -60 : e.key === "PageUp" ? 60 : e.key === "Home" ? -MONTHS : e.key === "End" ? MONTHS : 0;
    if (!d) return;
    e.preventDefault();
    if (fine && !monthMode) setMonthMode(true);
    setSel(([a, b]) => (edge === "a" ? [clamp(a + d, 0, b - u), b] : [a, clamp(b + d, a + u, MONTHS)]));
  };

  /* ---- derived readouts ---- */
  const full = isFull(sel);
  const totals = count(sel[0], sel[1]);
  const hov = hover ? { range: hover, n: count(hover[0], hover[1]) } : null;
  const hovLabel = hover ? (hover[1] - hover[0] === 1 ? `${MON[hover[0] % 12]} ${Y0 + Math.floor(hover[0] / 12)}` : rangeLabel(hover, true)) : null;
  const xa = xOf(sel[0]), xb = xOf(sel[1]), mid = PAD.t + PLOT_H / 2;
  const valueText = (edge: "a" | "b") => {
    const i = edge === "a" ? sel[0] : sel[1] - 1, y = Y0 + Math.floor(i / 12);
    const whole = edge === "a" ? sel[0] % 12 === 0 : sel[1] % 12 === 0;
    return `${edge === "a" ? "from" : "through"} ${whole ? y : monthName(i)}`;
  };

  /** "Months": snap to months instead of whole years. Under the chart on a wide screen, in the footer on a phone. */
  const monthsSwitch = (className: string) => (
    <button type="button" role="switch" aria-checked={monthMode} onClick={toggleMonths} title="Snap to months instead of whole years (or hold Shift while dragging)"
      className={cn("group items-center gap-2 rounded-full text-muted transition-colors hover:text-ink", className)}>
      <span>Months</span>
      <span aria-hidden className={cn("relative h-4 w-7 rounded-full border transition-colors", monthMode ? "border-accent bg-accent" : "border-line-strong bg-raised")}>
        <span className={cn("absolute top-0.5 size-2.5 rounded-full transition-all", monthMode ? "left-[0.8rem] bg-accent-ink" : "left-0.5 bg-muted")} />
      </span>
    </button>
  );

  if (!box) return null;
  return createPortal(
    <div ref={panel} role="dialog" aria-labelledby={titleId} onKeyDown={(e) => trapTab(e, panel.current)}
      className="vani-lens-pop glass-strong scrollbar-thin fixed z-50 overflow-y-auto overscroll-contain rounded-2xl p-4 text-ink"
      style={{ left: box.left, top: box.top, width: box.width, maxHeight: `calc(100dvh - ${box.top + 12}px - var(--tabbar-h, 0px))` }}>
      <style>{LENS_CSS}</style>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div id={titleId} className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">Time lens</div>
          <div className="mt-0.5 truncate font-display text-2xl font-semibold tracking-tight text-ink">{rangeLabel(sel)}</div>
        </div>
        <button type="button" onClick={() => onClose(true)} aria-label="Close the time lens" className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-[var(--hover)] hover:text-ink max-sm:-mr-2.5 max-sm:-mt-2.5 max-sm:size-11">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {/* one line that never wraps (the note gives way first), so nothing below moves while the figures change */}
      <p aria-live="polite" aria-atomic="true" className="mt-1 flex min-h-5 items-center text-sm text-muted">
        {totals ? (
          <span className="flex min-w-0 items-center gap-x-3 whitespace-nowrap">
            <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2 rounded-full bg-lectures" /><b className="font-semibold tabular-nums text-ink">{nf(totals.L)}</b> talks</span>
            <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2 rounded-full bg-letters" /><b className="font-semibold tabular-nums text-ink">{nf(totals.T)}</b> letters</span>
            <span className="min-w-0 truncate text-faint">{full ? "in the whole archive" : "in this period"}</span>
          </span>
        ) : <span className="text-faint">{stats.isError || lectures.isError || days.isError ? "Counts are unavailable right now — the period can still be set." : "Counting…"}</span>}
      </p>

      {/* histogram + brush */}
      <div className="mt-3">
        <svg ref={svg} width={width} height={SVG_H} role="group"
          aria-label={`Talks and letters per ${monthBars ? "month" : "year"}, ${Y0} to ${Y1}. Drag across the chart, or move the two handles, to choose a period.`}
          className={cn("block select-none", dragging ? "cursor-grabbing" : "cursor-crosshair")} style={{ touchAction: "pan-y" }}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={() => { if (!drag.current) setHover(null); }}>
          <defs><clipPath id={clipId}><rect x={n2(xa)} y={0} width={n2(Math.max(0, xb - xa))} height={BASE} /></clipPath></defs>
          {/* recessive grid: solid hairlines, round figures */}
          {ticks.map((v) => {
            const y = n2(BASE - v * ((PLOT_H - 2) / Math.max(1, yMax)));
            return (
              <g key={v}>
                <line x1={PAD.l} x2={width - PAD.r} y1={y} y2={y} stroke={v === 0 ? "var(--line-strong, var(--line))" : "var(--line)"} strokeWidth={1} shapeRendering="crispEdges" />
                <text x={PAD.l - 6} y={y} textAnchor="end" dominantBaseline="middle" fontSize={10} fill="var(--faint)" style={{ fontVariantNumeric: "tabular-nums" }}>{nf(v)}</text>
              </g>
            );
          })}
          {TICK_YEARS.map((y) => (
            <text key={y} x={n2(xOf((y - Y0) * 12 + 6))} y={BASE + 14} textAnchor="middle" fontSize={10} fill="var(--faint)" style={{ fontVariantNumeric: "tabular-nums" }}>{y}</text>
          ))}
          {hover && <rect x={n2(xOf(hover[0]))} y={PAD.t} width={n2(Math.max(1, xOf(hover[1]) - xOf(hover[0])))} height={PLOT_H} fill="var(--ink)" opacity={0.08} rx={2} />}
          {/* every bar dimmed, then the same bars at full strength clipped to the selection */}
          <g opacity={0.28}><Bars bins={bins} width={width} yMax={yMax} /></g>
          <g clipPath={`url(#${clipId})`}><Bars bins={bins} width={width} yMax={yMax} /></g>
          {!bins.length && !stats.isError && <rect x={PAD.l} y={PAD.t + PLOT_H * 0.35} width={inner} height={PLOT_H * 0.65} rx={6} fill="var(--raised)" opacity={0.6} />}
          {/* the selection */}
          <rect x={n2(xa)} y={PAD.t - 4} width={n2(Math.max(0, xb - xa))} height={PLOT_H + 4} rx={3} fill="var(--accent)" fillOpacity={0.1}
            style={{ cursor: full ? undefined : dragging ? "grabbing" : "grab" }} />
          {([["a", xa, handleA, "Start of the period"], ["b", xb, handleB, "End of the period"]] as const).map(([edge, x, ref, name]) => (
            <g key={edge} ref={ref} role="slider" tabIndex={0} aria-label={name} aria-orientation="horizontal"
              aria-valuemin={edge === "a" ? 0 : sel[0] + 1} aria-valuemax={edge === "a" ? sel[1] - 1 : MONTHS} aria-valuenow={edge === "a" ? sel[0] : sel[1]} aria-valuetext={valueText(edge)}
              transform={`translate(${n2(x)},0)`} className="vani-lens-handle" onKeyDown={onHandleKey(edge)}>
              <rect x={-11} y={0} width={22} height={BASE + 2} fill="transparent" />
              <line y1={PAD.t - 4} y2={BASE} stroke="var(--accent)" strokeWidth={1.5} />
              <rect className="ring" x={-8} y={mid - 18} width={16} height={36} rx={8} fill="none" stroke="var(--ring, var(--accent))" strokeWidth={2} />
              <rect className="grip" x={-4.5} y={mid - 14} width={9} height={28} rx={4.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
              <path d={`M-1.5,${mid - 4}v8M1.5,${mid - 4}v8`} stroke="var(--accent-ink)" strokeWidth={1} strokeLinecap="round" opacity={0.7} />
            </g>
          ))}
        </svg>

        {/* legend that doubles as the readout for the hovered (or focused) year: one line of one height whatever it says,
            so the year buttons below never move under a finger (on a phone the Months switch sits in the footer) */}
        <div className="mt-1 flex h-6 items-center gap-x-3 whitespace-nowrap text-xs text-muted">
          <span className="w-[4.25rem] shrink-0 truncate font-medium tabular-nums text-ink">{hovLabel ?? (monthBars ? "Per month" : "Per year")}</span>
          <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-[3px] bg-lectures" />{hov?.n ? <><b className="font-semibold tabular-nums text-ink">{nf(hov.n.L)}</b> talks</> : "Talks"}</span>
          <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-[3px] bg-letters" />{hov?.n ? <><b className="font-semibold tabular-nums text-ink">{nf(hov.n.T)}</b> letters</> : "Letters"}</span>
          {monthsSwitch("ml-auto hidden py-0.5 pl-2 text-xs sm:flex")}
        </div>
      </div>

      {/* presets */}
      <div role="group" aria-label="Periods" className="mt-3 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => {
          const on = sameRange(sel, p.range);
          return (
            <button key={p.label} type="button" aria-pressed={on} onClick={() => pick(p.range)}
              onMouseEnter={() => setHover(p.range)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.range)} onBlur={() => setHover(null)}
              className={cn("chip h-7 cursor-pointer tabular-nums", on ? "border-accent/60 bg-accent-soft text-accent" : "hover:border-line-strong hover:text-ink")}>
              <span className={cn("font-semibold", !on && "text-ink")}>{p.label}</span>{p.note && <span>{p.note}</span>}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label="Single years" className="mt-2 grid grid-cols-11 gap-[3px]">
        {Array.from({ length: YEARS }, (_, i) => {
          const y = Y0 + i, r = yearsRange(y, y), n = yearly ? yearly.L[i] + yearly.T[i] : -1;
          const on = sameRange(sel, r), within = !full && !on && sel[0] <= r[0] && sel[1] >= r[1];
          return (
            <button key={y} type="button" aria-pressed={on} onClick={() => pick(r)}
              aria-label={yearly?.exact ? `${y}: ${nf(yearly.L[i])} talks, ${nf(yearly.T[i])} letters` : String(y)}
              onMouseEnter={() => setHover(r)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(r)} onBlur={() => setHover(null)}
              className={cn("h-6 rounded-md text-[11px] tabular-nums transition-colors",
                on ? "bg-accent font-semibold text-accent-ink" : within ? "bg-accent-soft text-accent" : n === 0 ? "text-faint/70 hover:bg-[var(--hover)]" : "text-muted hover:bg-[var(--hover)] hover:text-ink")}>
              ’{String(y).slice(2)}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
        <p className="hidden min-w-0 flex-1 text-[11px] leading-snug text-faint sm:block">Drag to choose · Shift-drag for months · arrow keys move a handle</p>
        {monthsSwitch("-ml-1 flex h-11 px-1 text-sm sm:hidden")}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <button type="button" onClick={clear} className="btn btn-ghost btn-sm">Clear</button>
          <button type="button" onClick={apply} className="btn btn-primary btn-sm">Apply</button>
        </div>
      </div>

      {/* the same figures as a table, for readers who do not use the chart. The wrapper is the visually hidden box: a
          table ignores the 1 px height of .sr-only, and its full height made the panel scroll on into empty space */}
      {yearly?.exact && (
        <div className="sr-only">
          <table>
            <caption>Talks and letters per year</caption>
            <thead><tr><th scope="col">Year</th><th scope="col">Talks</th><th scope="col">Letters</th></tr></thead>
            <tbody>{Array.from({ length: YEARS }, (_, i) => <tr key={i}><th scope="row">{Y0 + i}</th><td>{yearly.L[i]}</td><td>{yearly.T[i]}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>,
    document.body,
  );
}

const LENS_CSS = `
@keyframes vani-lens-in { from { opacity: 0; transform: translateY(-6px) scale(.985); } to { opacity: 1; transform: none; } }
.vani-lens-pop { animation: vani-lens-in .18s cubic-bezier(.16,1,.3,1); transform-origin: top right; }
.vani-lens-handle { outline: none; cursor: ew-resize; }
.vani-lens-handle:focus-visible { outline: none; }
.vani-lens-handle .ring { opacity: 0; transition: opacity .12s ease; }
.vani-lens-handle:focus-visible .ring { opacity: 1; }
.vani-lens-handle .grip { transform-box: fill-box; transform-origin: center; transition: transform .14s ease; }
.vani-lens-handle:hover .grip, .vani-lens-handle:focus-visible .grip { transform: scale(1.18, 1.06); }
@media (prefers-reduced-motion: reduce) { .vani-lens-pop { animation: none; } .vani-lens-handle .grip, .vani-lens-handle .ring { transition: none; } }
`;
