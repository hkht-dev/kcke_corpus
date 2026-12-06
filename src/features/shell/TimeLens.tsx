/**
 * The global time lens — one period that the whole site honours (store: useTimeLens in @/lib/store).
 *
 *   <TimeLensChip/>   header chip + glass popover: talks & letters per year with a brush, From / To dates, presets,
 *                     single years (a second year makes a span) and live counts
 *   useLensFilter()   { active, from, to, test(date), label } for any list that follows the lens
 *   <LensBanner/>     inline "Showing 1973–1975 only · Clear · Copy link with this period" notice; nothing while no lens
 *                     is set. The copied link carries the period (`?lens=1973..1975`); opening it sets the lens (Undo)
 *
 * A lens may be exact to the day (the timeline's "Use as time lens" sets one, so do the date fields). The panel shows
 * the period that is set, as it is set, and Apply without a change keeps it so.
 */
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { useLocation, useNavigate } from "react-router-dom";
import { CalendarRange, Link2, MapPin, X } from "lucide-react";
import { inLens, useTimeLens } from "@/lib/store";
import { getJSON, indexUrl, useJourney, useLectures, useManifest, usePlaces, useStats } from "@/lib/data";
import { fold } from "@/lib/refs";
import type { Days } from "@/lib/types";
import { nf, useBackCloses } from "@/components/ui";
import { cn } from "@/lib/cn";
import { trapTab } from "./dom";

/* ------------------------------------------------------------------ the time axis */
const Y0 = 1947, Y1 = 1977;
const YEARS = Y1 - Y0 + 1;
/** The brush works in month indexes: 0 = January 1947 … 372 = the end of December 1977. A selection is [start, endExclusive). */
const MONTHS = YEARS * 12;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FIRST_DAY = `${Y0}-01-01`, LAST_DAY = `${Y1}-12-31`;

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

/** A period as the store holds it: ISO days, inclusive; null = open at that end. */
interface Period { from: string | null; to: string | null }
const coversAll = (p: Period) => (p.from ?? FIRST_DAY) <= FIRST_DAY && (p.to ?? LAST_DAY) >= LAST_DAY;
/** The whole months [a, b) a period consists of — null when it starts or ends inside a month. */
function wholeMonths(p: Period): Range | null {
  const f = parseIso(p.from ?? FIRST_DAY), t = parseIso(p.to ?? LAST_DAY);
  if (!f || !t || f.d !== 1 || t.d !== lastDay(t.y, t.m)) return null;
  const a = clamp((f.y - Y0) * 12 + f.m - 1, 0, MONTHS), b = clamp((t.y - Y0) * 12 + t.m, 0, MONTHS);
  return b > a ? [a, b] : null;
}
/** Position of a day on the month axis: its month index plus the part of the month before it (or through it, `end`). */
function dayPos(iso: string, end: boolean): number {
  const p = parseIso(iso);
  if (!p) return end ? MONTHS : 0;
  return clamp((p.y - Y0) * 12 + p.m - 1 + (p.d - (end ? 0 : 1)) / lastDay(p.y, p.m), 0, MONTHS);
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

/* ------------------------------------------------------------------ the lens in the address (A13-25) */
/** The address parameter: `?lens=1968..1969` · `1968-03..1969-08` · `1968-03-05..1969-08-20` · `1970..` · `..1969` ·
 *  `1968` (one year). Both ends are written as finely as the finer of the two needs. */
const LENS_PARAM = "lens";
function lensParam(from: string | null, to: string | null): string {
  const f = parseIso(from), t = parseIso(to);
  const g = Math.max(f ? grain(f, "from") : 0, t ? grain(t, "to") : 0);
  const part = (p: Ymd | null) => (!p ? "" : g === 0 ? String(p.y) : g === 1 ? `${p.y}-${pad2(p.m)}` : `${p.y}-${pad2(p.m)}-${pad2(p.d)}`);
  return f && t && g === 0 && f.y === t.y ? String(f.y) : `${part(f)}..${part(t)}`;
}
const END = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;
/** One end of the parameter as an ISO day; null = open; undefined = not a date inside 1947–1977. */
function paramEnd(s: string, edge: "from" | "to"): string | null | undefined {
  if (!s) return null;
  const m = END.exec(s);
  if (!m) return undefined;
  const y = +m[1], mo = m[2] ? +m[2] : edge === "from" ? 1 : 12;
  if (y < Y0 || y > Y1 || mo < 1 || mo > 12) return undefined;
  const d = m[3] ? +m[3] : edge === "from" ? 1 : lastDay(y, mo);
  return d >= 1 && d <= lastDay(y, mo) ? `${y}-${pad2(mo)}-${pad2(d)}` : undefined;
}
/** The period a `?lens=` value names, or null when it names none (not readable, backwards, or every year). */
function readLensParam(v: string | null): Period | null {
  const parts = (v ?? "").trim().split("..");
  if (parts.length > 2 || (!parts[0] && parts.length < 2)) return null;
  const from = paramEnd(parts[0], "from"), to = paramEnd(parts.length === 2 ? parts[1] : parts[0], "to");
  if (from === undefined || to === undefined || (from && to && from > to)) return null;
  const p = { from, to };
  return (from || to) && !coversAll(p) ? p : null;
}

const rangeLabel = (r: Range, tight = false) => (isFull(r) ? "All years" : lensLabel(startIso(r[0]), endIso(r[1]), tight));
const monthName = (i: number) => `${MONTH_LONG[i % 12]} ${Y0 + Math.floor(i / 12)}`;
const dayName = (iso: string) => { const p = parseIso(iso); return p ? `${p.d} ${MONTH_LONG[p.m - 1]} ${p.y}` : iso; };
/** "1 letter", "no talks", "1,285 letters" */
const count = (n: number, one: string) => (n === 0 ? `no ${one}s` : `${nf(n)} ${n === 1 ? one : `${one}s`}`);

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

/** Below 640 px, and on any touch screen, a control is at least 44 px high (DESIGN_RULES R12). */
const TOUCH_H = "max-sm:min-h-11 pointer-coarse:min-h-11";

/** Drop above any list that honours the lens. Renders nothing while no lens is set. */
export function LensBanner({ className }: { className?: string }) {
  const { active, from, to } = useLensFilter();
  const clearLens = useTimeLens((s) => s.clearLens);
  const hasChip = useLensUi((s) => s.chips > 0), setOpen = useLensUi((s) => s.setOpen);
  // "Copy link": this page's address with the period in it (`?lens=`), so that the list can be shared as it is seen
  const [copied, setCopied] = useState<boolean | null>(null);
  useEffect(() => {
    if (copied === null) return;
    const t = window.setTimeout(() => setCopied(null), 2500);
    return () => window.clearTimeout(t);
  }, [copied]);
  useEffect(() => setCopied(null), [from, to]);
  if (!active) return null;
  const period = lensLabel(from, to, true);
  const copyLink = async () => {
    const u = new URL(window.location.href);
    u.searchParams.set(LENS_PARAM, lensParam(from, to));
    setCopied(await copyText(u.toString()));
  };
  return (
    <div role="status" className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-accent/30 bg-accent-soft/60 px-3 py-2 text-sm text-muted max-sm:py-0 pointer-coarse:py-0", className)}>
      <CalendarRange aria-hidden className="size-4 shrink-0 text-accent" />
      <span className="flex items-center gap-x-1">
        Showing{" "}
        {hasChip
          ? <button type="button" onClick={() => setOpen(true)} title="Change the period" className={cn("inline-flex items-center font-semibold text-ink underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent", TOUCH_H)}>{period}</button>
          : <b className="font-semibold text-ink">{period}</b>}
        {" "}only
      </span>
      <span aria-hidden className="text-faint">·</span>
      <button type="button" onClick={clearLens} className={cn("inline-flex items-center px-1 font-medium text-accent underline-offset-4 hover:underline max-sm:min-w-11 max-sm:justify-center", TOUCH_H)}>Clear</button>
      <span aria-hidden className="text-faint max-sm:hidden">·</span>
      <button type="button" onClick={() => void copyLink()} data-lens-copy title="Copy the address of this page with the period in it"
        className={cn("inline-flex items-center gap-1 px-1 font-medium text-accent underline-offset-4 hover:underline", TOUCH_H)}>
        <Link2 aria-hidden className="size-3.5" />
        {copied === true ? "Link copied" : copied === false ? "Could not copy"
          : <>Copy link<span className="max-sm:hidden"> with this period</span></>}
      </button>
    </div>
  );
}

async function copyText(s: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(s); return true; } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = s; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove();
      return ok;
    } catch { return false; }
  }
}

/**
 * A link with `?lens=` sets the time lens when it is opened, and the parameter leaves the address at once (a later
 * reload, or a page that rewrites its own parameters, must not set it again after the reader changed the period). A
 * note under the header says so and offers Undo, which puts back the period that was set before (or all years); it
 * stays until it is closed or another page is opened. Every tab shares the lens (A3a-12), so the link's period is the
 * reader's lens from then on, as if chosen in the panel.
 */
function LensFromLink() {
  const loc = useLocation(), navigate = useNavigate();
  const [note, setNote] = useState<{ path: string; set: Period | null; prev: Period } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(loc.search);
    if (!q.has(LENS_PARAM)) return;
    const p = readLensParam(q.get(LENS_PARAM));
    q.delete(LENS_PARAM);
    const rest = q.toString();
    navigate({ pathname: loc.pathname, search: rest ? `?${rest}` : "", hash: loc.hash }, { replace: true, state: loc.state });
    const { from, to, setLens } = useTimeLens.getState();
    if (p && p.from === from && p.to === to) return;
    if (p) setLens(p.from, p.to);
    setNote({ path: loc.pathname, set: p, prev: { from, to } });
  }, [loc.search]);      // eslint-disable-line react-hooks/exhaustive-deps -- the rest belongs to the same address
  if (!note || note.path !== loc.pathname) return null;
  const close = () => setNote(null);
  const undo = () => { useTimeLens.getState().setLens(note.prev.from, note.prev.to); close(); };
  const before = note.prev.from || note.prev.to ? lensLabel(note.prev.from, note.prev.to) : null;
  return createPortal(
    <div role="status" data-lens-link
      className="fixed inset-x-3 top-[4.25rem] z-50 mx-auto flex max-w-md items-center gap-2 rounded-xl border border-accent/30 bg-surface py-1 pl-3 pr-1 text-sm text-muted shadow-e2">
      <CalendarRange aria-hidden className="size-4 shrink-0 text-accent" />
      <p className="min-w-0 flex-1 py-1.5">
        {note.set
          ? <>The link set the time lens to <b className="font-semibold text-ink">{lensLabel(note.set.from, note.set.to)}</b>.</>
          : <>The period in this link could not be read; the time lens is unchanged.</>}
      </p>
      {note.set && (
        <button type="button" onClick={undo} title={before ? `Back to ${before}` : "Show all years again"}
          className={cn("inline-flex shrink-0 items-center rounded-lg px-2 font-medium text-accent underline-offset-4 hover:underline min-h-9", TOUCH_H)}>Undo</button>
      )}
      <button type="button" onClick={close} aria-label="Close this note"
        className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-ink max-sm:size-11 pointer-coarse:size-11">
        <X aria-hidden className="size-4" />
      </button>
    </div>,
    document.body,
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
  // The frame is an inset ring, not a border: the two buttons fill the whole 44 px height (36 px from lg), side by side,
  // so the × never reaches over the label and a tap on the label never clears the lens.
  return (
    <div ref={wrap} className={cn("flex h-11 shrink-0 items-center rounded-full text-sm shadow-e1 ring-1 ring-inset transition-colors lg:h-9",
      active ? "bg-accent-soft text-accent ring-accent/50" : "bg-surface text-muted ring-line hover:text-ink hover:ring-line-strong")}>
      <button ref={btn} type="button" onClick={() => setOpen(!open)} aria-haspopup="dialog" aria-expanded={open}
        aria-label={active ? `Time lens: ${label}. Change the period` : "Time lens: all years. Limit the site to a period"}
        title="Time lens — limit the whole site to a period"
        className={cn("flex h-full min-w-11 items-center justify-center gap-1.5 rounded-full pl-2.5 lg:min-w-0", active ? "pr-0.5 max-sm:pl-3" : "pr-2.5 sm:pr-3")}>
        {/* on a phone a set lens shows its period alone (the tinted chip and its × say what it is): the header's row of
            44 px controls has no room for the icon as well at 320 px */}
        <CalendarRange aria-hidden className={cn("size-4 shrink-0", active && "max-sm:hidden")} />
        <span className="hidden whitespace-nowrap tabular-nums md:inline">{label}</span>
        <span className="whitespace-nowrap tabular-nums max-sm:text-xs md:hidden">{lensShort(from, to)}</span>
      </button>
      {active && (
        <button type="button" onClick={clearLens} aria-label="Clear the time lens" title="Clear — show all years"
          className="group grid h-full w-11 shrink-0 place-items-center rounded-full lg:w-8">
          <span className="grid size-6 place-items-center rounded-full transition-colors group-hover:bg-accent/15"><X aria-hidden className="size-3.5" /></span>
        </button>
      )}
      {open && <LensPopover anchor={wrap} onClose={close} />}
      <LensFromLink />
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

/* ------------------------------------------------------------------ a date field */
/** A day typed or picked. The value on screen follows `value` except while the reader is in the field, so a half-typed
 *  date is never overwritten; a complete date is handed on at once, and leaving the field shows what was taken. */
/** The stays of the journey index (index/journey.json, in order), named by place (index/places.json): a few letters of
 *  the place or a year narrow the list; choosing one sets the period to its days. Fetched when the list is first opened. */
function StayList({ onChoose }: { onChoose: (from: string, to: string) => void }) {
  const journey = useJourney(), places = usePlaces();
  const [q, setQ] = useState("");
  const stays = useMemo(() => {
    const names = new Map((places.data ?? []).map((p) => [p.slug, p.name] as const));
    return (journey.data ?? []).filter((s) => s.from <= LAST_DAY).map((s, i) => {
      const to = s.to > LAST_DAY ? LAST_DAY : s.to, name = names.get(s.place) ?? s.place, label = lensLabel(s.from, to);
      return { i, from: s.from, to, name, label, hay: fold(`${name} ${label} ${s.from.slice(0, 4)} ${to.slice(0, 4)}`) };
    });
  }, [journey.data, places.data]);
  const tokens = fold(q).split(/\s+/).filter(Boolean);
  const hits = tokens.length ? stays.filter((s) => tokens.every((t) => s.hay.includes(t))) : stays;
  return (
    <div className="mt-1.5">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoFocus spellCheck={false} placeholder="Place or year, e.g. Los Angeles 1970"
        aria-label="Find a stay by place or year" className="input h-9 w-full text-sm" />
      {journey.isError ? <p role="status" className="mt-1.5 text-sm text-muted">The stays could not be loaded.</p>
        : !journey.data ? <p role="status" className="mt-1.5 text-sm text-muted">Loading the stays…</p>
        : (
          <>
            <p role="status" className="sr-only">{hits.length === 1 ? "1 stay" : `${nf(hits.length)} stays`}</p>
            <ul aria-label="Stays, in order" className="scrollbar-thin mt-1.5 max-h-48 overflow-y-auto overscroll-contain rounded-lg border border-line">
              {hits.map((s) => (
                <li key={s.i}>
                  <button type="button" onClick={() => onChoose(s.from, s.to)}
                    className={cn("flex min-h-9 w-full items-center justify-between gap-3 px-3 py-1 text-left text-sm transition-colors hover:bg-[var(--hover)] focus-visible:bg-[var(--hover)]", TOUCH_H)}>
                    <span className="min-w-0 truncate text-ink">{s.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-muted">{s.label}</span>
                  </button>
                </li>
              ))}
              {!hits.length && <li className="px-3 py-2 text-sm text-muted">No stay matches “{q.trim()}”.</li>}
            </ul>
          </>
        )}
    </div>
  );
}

function DateField({ label, value, onCommit }: { label: string; value: string; onCommit: (iso: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value);
  useEffect(() => { if (document.activeElement !== ref.current) setText(value); }, [value]);
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted">
      <span className="shrink-0">{label}</span>
      <input ref={ref} type="date" value={text} min={FIRST_DAY} max={LAST_DAY} required
        onChange={(e) => { setText(e.target.value); if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) onCommit(e.target.value); }}
        onBlur={() => setText(value)}
        className={cn("input h-9 min-w-0 flex-1 px-2 text-sm tabular-nums", TOUCH_H)} />
    </label>
  );
}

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
/** `started`: on a touch screen a new span begins only once the finger has moved sideways — an up-or-down swipe that
 *  starts on the chart scrolls the panel and leaves the selection alone. `before`: what to put back if the browser takes
 *  the gesture over (pointercancel). */
interface Drag { kind: DragKind; anchor: number; grab: number; width: number; startX: number; startY: number; moved: boolean; started: boolean; before: Choice }
/** What the panel holds: the brush (whole months), the exact days when the period is not whole months, whether the
 *  reader has changed anything, and the first year of a span being chosen in the year grid. */
interface Choice { sel: Range; exact: { from: string; to: string } | null; dirty: boolean }

function LensPopover({ anchor, onClose }: { anchor: RefObject<HTMLElement | null>; onClose: (refocus: boolean) => void }) {
  useBackCloses(true, () => onClose(false));          // on a phone, Back closes the lens instead of leaving the page (A13-04)
  const from = useTimeLens((s) => s.from), to = useTimeLens((s) => s.to);
  const setLens = useTimeLens((s) => s.setLens), clearLens = useTimeLens((s) => s.clearLens);
  const [choice, setChoice] = useState<Choice>(() => ({ sel: lensToRange(from, to), exact: null, dirty: false }));
  const { sel, exact, dirty } = choice;
  // a move that ends on the same months changes nothing — a lens exact to the day stays exact
  const setSel = useCallback((next: Range | ((r: Range) => Range)) => setChoice((c) => {
    const r = typeof next === "function" ? next(c.sel) : next;
    return sameRange(c.sel, r) ? c : { sel: r, exact: null, dirty: true };
  }), []);
  // a preset or a year the reader chose: that period exactly, even where the brush already covers it (a lens exact to the day)
  const choose = useCallback((r: Range) => setChoice((c) => (c.dirty && !c.exact && sameRange(c.sel, r) ? c : { sel: r, exact: null, dirty: true })), []);
  const [monthMode, setMonthMode] = useState(() => !yearAligned(lensToRange(from, to)));
  const [spanFrom, setSpanFrom] = useState<number | null>(null);
  const [staysOpen, setStaysOpen] = useState(false);
  const [hover, setHover] = useState<Range | null>(null);
  const [dragging, setDragging] = useState(false);
  const titleId = useId();
  const clipId = `lens-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const panel = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const handleA = useRef<SVGGElement>(null), handleB = useRef<SVGGElement>(null);
  const drag = useRef<Drag | null>(null);

  /** The period on show: the one that is set until the reader changes something, then theirs; null = all years. */
  const period = useMemo<Period | null>(() => {
    const p: Period = !dirty ? { from, to } : exact ?? (isFull(sel) ? { from: null, to: null } : { from: startIso(sel[0]), to: endIso(sel[1]) });
    return (p.from || p.to) && !coversAll(p) ? p : null;
  }, [dirty, exact, sel, from, to]);
  const months = period ? wholeMonths(period) : FULL;      // null: the period starts or ends inside a month
  const full = !period;

  /* ---- data ----
     Every figure is counted the way the lists count. Talks (features/lectures/lib.ts): each recording once — the second
     file of a recording kept twice (`dupOf`) is left out — and a talk known only to its month or year counts in every
     period that touches that month or year; they come from lectures.json, the talks list's own file. stats.json counts
     every file, so until lectures.json is in it only shapes the bars and no figure is shown. Letters per year come from
     stats.json; per month or day (only once that precision is wanted) from days.json, which holds the letters with a
     full date — the few known only to their year are the difference to the year's figure and, as in the letters list,
     count in every period that touches their year. All years at once is the whole archive: every letter, the 50 with no
     date at all included, as the Letters page counts them (index/manifest.json). */
  const stats = useStats();
  const lectures = useLectures();
  const manifest = useManifest();
  const days = useQuery({ queryKey: ["index", "days.json"], queryFn: () => getJSON<Days>(indexUrl("days.json")), enabled: monthMode || (!!period && !months), staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  const talks = useMemo(() => {
    if (!lectures.data) return null;
    const byMonth = new Uint16Array(MONTHS), partial: Range[] = [];       // partial: the [first, end) months a partial date spans
    let all = 0;
    for (const l of lectures.data) {
      if (l.dupOf) continue;
      all++;
      const f = parseIso(l.d);
      if (f) { const i = (f.y - Y0) * 12 + f.m - 1; if (i >= 0 && i < MONTHS) byMonth[i]++; continue; }
      const p = /^(\d{4})(?:-(\d{2}))?/.exec(l.dp ?? "");                // "1966" or "1972-02"; no date at all: in no period
      const a = p ? (+p[1] - Y0) * 12 + (p[2] ? +p[2] - 1 : 0) : -1;
      if (p && a >= 0 && a < MONTHS) partial.push([a, p[2] ? a + 1 : a + 12]);
    }
    return { byMonth, partial, all };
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
  /** Talks and letters inside the months [a, b), as the lists count them; null while the figures needed are loading. */
  const countMonths = useCallback((a: number, b: number): { L: number; T: number } | null => {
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
  /** … and inside the days [f, t] (inclusive), for a period that does not consist of whole months. */
  const countDays = useCallback((f: string, t: string): { L: number; T: number } | null => {
    if (!lectures.data || !days.data || !monthly) return null;
    let L = 0, T = 0;
    for (const l of lectures.data) {
      if (l.dupOf) continue;
      if (l.d) { if (l.d >= f && l.d <= t) L++; continue; }
      if (!l.dp) continue;
      const month = l.dp.length > 4, start = month ? `${l.dp}-01` : `${l.dp}-01-01`, end = month ? `${l.dp}-31` : `${l.dp}-12-31`;
      if (start <= t && end >= f) L++;
    }
    for (const [d, v] of Object.entries(days.data)) if (d >= f && d <= t) T += v.T?.length ?? 0;
    for (let y = +f.slice(0, 4); y <= +t.slice(0, 4); y++) T += monthly.yearOnlyT[y - Y0] ?? 0;
    return { L, T };
  }, [lectures.data, days.data, monthly]);
  const totals = useMemo(() => {
    if (!period) return talks && manifest.data ? { L: talks.all, T: manifest.data.counts.letters } : null;
    if (months) return countMonths(months[0], months[1]);
    return countDays(period.from ?? FIRST_DAY, period.to ?? LAST_DAY);
  }, [period, months, talks, manifest.data, countMonths, countDays]);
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
    // nothing changed: the lens stays exactly as it was set (days included)
    if (dirty) { if (!period) clearLens(); else setLens(period.from, period.to); }
    onClose(true);
  };
  const clear = () => { clearLens(); onClose(true); };
  const pick = (r: Range) => { choose(r); setMonthMode(false); setSpanFrom(null); };
  /** First tap: that year. Second tap on another year: the span from the first through this one. A third starts again. */
  const tapYear = (y: number) => {
    if (spanFrom !== null && spanFrom !== y && !exact && sameRange(sel, yearsRange(spanFrom, spanFrom))) {
      choose(yearsRange(Math.min(spanFrom, y), Math.max(spanFrom, y)));
      setSpanFrom(null);
    } else {
      choose(yearsRange(y, y));
      setSpanFrom(spanFrom === y ? null : y);
    }
    setMonthMode(false);
  };
  /** A period given by its days (typed dates, a stay): whole months are kept as months, any other span to the day. */
  const chooseDays = (f: string, t: string) => {
    const whole = wholeMonths({ from: f, to: t });
    setChoice({ sel: whole ?? lensToRange(f, t), exact: whole ? null : { from: f, to: t }, dirty: true });
    if (whole && !yearAligned(whole)) setMonthMode(true);
    setSpanFrom(null);
  };
  const setDate = (edge: "from" | "to", iso: string) => {
    const v = iso < FIRST_DAY ? FIRST_DAY : iso > LAST_DAY ? LAST_DAY : iso;
    let f = edge === "from" ? v : period?.from ?? FIRST_DAY, t = edge === "to" ? v : period?.to ?? LAST_DAY;
    if (f > t) { if (edge === "from") t = f; else f = t; }
    chooseDays(f, t);
  };
  const toggleMonths = () => {
    if (monthMode && !exact) setSel(([a, b]) => [Math.floor(a / 12) * 12, Math.ceil(b / 12) * 12]);   // back to whole years: widen, never drop a month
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
    const m = toMonth(e.clientX), [a, b] = sel, px = inner / MONTHS, touch = e.pointerType !== "mouse";
    const reach = touch ? 16 : 9, innerReach = Math.min(reach, ((b - a) * px) / 4);
    // a handle is grabbed from just outside the selection, or from its outer quarter; the middle slides the whole span
    const nearA = m <= a ? (a - m) * px <= reach : (m - a) * px <= innerReach;
    const nearB = m >= b ? (m - b) * px <= reach : (b - m) * px <= innerReach;
    const kind: DragKind = nearA && (!nearB || m - a < b - m) ? "a" : nearB ? "b" : !full && m > a && m < b ? "move" : "new";
    drag.current = { kind, anchor: m, grab: m - a, width: b - a, startX: e.clientX, startY: e.clientY, moved: false, started: !(touch && kind === "new"), before: choice };
    if (kind === "new" && !touch) setSel(unitAt(m, u));
    if (kind === "a") handleA.current?.focus({ preventScroll: true });
    if (kind === "b") handleB.current?.focus({ preventScroll: true });
    setDragging(true); setHover(null); setSpanFrom(null);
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
    const dx = Math.abs(e.clientX - d.startX), dy = Math.abs(e.clientY - d.startY);
    if (!d.started) {
      if (dx < 6 || dx < dy) return;        // still a tap, or a swipe up or down that the browser is about to take over
      d.started = true;
    }
    const fine = monthMode || e.shiftKey, u = fine ? 1 : 12;
    if (fine && !monthMode) setMonthMode(true);
    if (dx > 2) d.moved = true;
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
    if (e.type === "pointercancel") setChoice(d.before);       // the browser took the gesture (a scroll): nothing was chosen
    else if (!d.started && d.kind === "new") choose(unitAt(d.anchor, monthMode ? 1 : 12));      // a tap on the chart: the year (month) under it
    // a plain click inside the selection picks the single year (or month) under the pointer
    else if (d.kind === "move" && !d.moved) choose(unitAt(d.anchor, monthMode ? 1 : 12));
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
    setSpanFrom(null);
    setSel(([a, b]) => (edge === "a" ? [clamp(a + d, 0, b - u), b] : [a, clamp(b + d, a + u, MONTHS)]));
  };

  /* ---- derived readouts ---- */
  const dayExact = period && !months ? { from: period.from ?? FIRST_DAY, to: period.to ?? LAST_DAY } : null;
  const hov = hover ? { range: hover, n: countMonths(hover[0], hover[1]) } : null;
  const hovLabel = hover ? (hover[1] - hover[0] === 1 ? `${MON[hover[0] % 12]} ${Y0 + Math.floor(hover[0] / 12)}` : rangeLabel(hover, true)) : null;
  // the shaded span: exact to the day when the period is
  const [pa, pb] = dayExact ? [dayPos(dayExact.from, false), dayPos(dayExact.to, true)] : sel;
  const xa = xOf(pa), xb = xOf(pb), mid = PAD.t + PLOT_H / 2;
  const valueText = (edge: "a" | "b") => {
    if (dayExact) return `${edge === "a" ? "from" : "through"} ${dayName(edge === "a" ? dayExact.from : dayExact.to)}`;
    const i = edge === "a" ? sel[0] : sel[1] - 1, y = Y0 + Math.floor(i / 12);
    const whole = edge === "a" ? sel[0] % 12 === 0 : sel[1] % 12 === 0;
    return `${edge === "a" ? "from" : "through"} ${whole ? y : monthName(i)}`;
  };

  /** "Months": snap to months instead of whole years. Under the chart on a wide screen, in the footer on a phone. */
  const monthsSwitch = (className: string) => (
    <button type="button" role="switch" aria-checked={monthMode} onClick={toggleMonths} title="Snap to months instead of whole years (or hold Shift while dragging)"
      className={cn("group items-center gap-2 rounded-full text-muted transition-colors hover:text-ink", className)}>
      <span>Months</span>
      <span aria-hidden className={cn("relative h-4 w-7 rounded-full border transition-colors", monthMode ? "border-accent/60 bg-accent-soft" : "border-line-strong bg-raised")}>
        <span className={cn("absolute top-0.5 size-2.5 rounded-full transition-all", monthMode ? "left-[0.8rem] bg-accent" : "left-0.5 bg-muted")} />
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
          <div id={titleId} className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Time lens</div>
          <div className="mt-0.5 truncate font-display text-2xl font-semibold tracking-tight text-ink">{period ? lensLabel(period.from, period.to) : "All years"}</div>
        </div>
        <button type="button" onClick={() => onClose(true)} aria-label="Close the time lens" className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-[var(--hover)] hover:text-ink max-sm:-mr-2.5 max-sm:-mt-2.5 max-sm:size-11 pointer-coarse:size-11">
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {/* one line that never wraps (the note gives way first), so nothing below moves while the figures change */}
      <p aria-live="polite" aria-atomic="true" className="mt-1 flex min-h-5 items-center text-sm text-muted">
        {totals ? (
          <span className="flex min-w-0 items-center gap-x-3 whitespace-nowrap">
            <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2 rounded-full bg-lectures" /><b className="font-semibold tabular-nums text-ink">{nf(totals.L)}</b> {totals.L === 1 ? "talk" : "talks"}</span>
            <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2 rounded-full bg-letters" /><b className="font-semibold tabular-nums text-ink">{nf(totals.T)}</b> {totals.T === 1 ? "letter" : "letters"}</span>
            <span className="min-w-0 truncate text-faint">{full ? "in the whole archive" : "in this period"}</span>
          </span>
        ) : <span className="text-faint">{stats.isError || lectures.isError || days.isError || manifest.isError ? "Counts are unavailable right now — the period can still be set." : "Counting…"}</span>}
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
                <text x={PAD.l - 6} y={y} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="var(--faint)" style={{ fontVariantNumeric: "tabular-nums" }}>{nf(v)}</text>
              </g>
            );
          })}
          {TICK_YEARS.map((y) => (
            <text key={y} x={n2(xOf((y - Y0) * 12 + 6))} y={BASE + 14} textAnchor="middle" fontSize={11} fill="var(--faint)" style={{ fontVariantNumeric: "tabular-nums" }}>{y}</text>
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
          <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-[3px] bg-lectures" />{hov?.n ? <><b className="font-semibold tabular-nums text-ink">{nf(hov.n.L)}</b> {hov.n.L === 1 ? "talk" : "talks"}</> : "Talks"}</span>
          <span className="flex shrink-0 items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-[3px] bg-letters" />{hov?.n ? <><b className="font-semibold tabular-nums text-ink">{nf(hov.n.T)}</b> {hov.n.T === 1 ? "letter" : "letters"}</> : "Letters"}</span>
          {monthsSwitch("ml-auto hidden py-0.5 pl-2 text-xs sm:flex")}
        </div>
      </div>

      {/* exact days: typed, or picked from the device's own calendar */}
      <div role="group" aria-label="Exact dates" className="mt-3 flex gap-3">
        <DateField label="From" value={period?.from ?? FIRST_DAY} onCommit={(v) => setDate("from", v)} />
        <DateField label="To" value={period?.to ?? LAST_DAY} onCommit={(v) => setDate("to", v)} />
      </div>
      {/* the stays of the journey as ready-made periods: a place and its days */}
      <div className="mt-2">
        <button type="button" aria-expanded={staysOpen} onClick={() => setStaysOpen((o) => !o)}
          className={cn("inline-flex items-center gap-1.5 text-sm text-accent underline-offset-4 hover:underline", TOUCH_H)}>
          <MapPin aria-hidden className="size-3.5" />{staysOpen ? "Hide the stays" : "Choose a stay: place and dates"}
        </button>
        {staysOpen && <StayList onChoose={(f, t) => { chooseDays(f, t); setStaysOpen(false); }} />}
      </div>

      {/* presets: one row (sideways on a phone) */}
      <div role="group" aria-label="Periods" className="scrollbar-none -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {PRESETS.map((p) => {
          const on = !dayExact && sameRange(sel, p.range) && !!period;
          return (
            <button key={p.label} type="button" aria-pressed={on} onClick={() => pick(p.range)}
              onMouseEnter={() => setHover(p.range)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.range)} onBlur={() => setHover(null)}
              className={cn("chip h-7 shrink-0 cursor-pointer tabular-nums max-sm:h-11 max-sm:px-3 pointer-coarse:h-11", on ? "border-accent/60 bg-accent-soft text-accent" : "hover:border-line-strong hover:text-ink")}>
              <span className={cn("font-semibold", !on && "text-ink")}>{p.label}</span>{p.note && <span>{p.note}</span>}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label="Single years — choose a second year for a span" className="mt-2 grid grid-cols-6 gap-1 sm:grid-cols-11 sm:gap-[3px]">
        {Array.from({ length: YEARS }, (_, i) => {
          const y = Y0 + i, r = yearsRange(y, y), n = yearly ? yearly.L[i] + yearly.T[i] : -1;
          const on = !!period && !dayExact && sameRange(sel, r), within = !!period && !on && pa <= r[0] && pb >= r[1];
          return (
            <button key={y} type="button" aria-pressed={on} onClick={() => tapYear(y)}
              aria-label={yearly?.exact ? `${y}: ${count(yearly.L[i], "talk")}, ${count(yearly.T[i], "letter")}` : String(y)}
              onMouseEnter={() => setHover(r)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(r)} onBlur={() => setHover(null)}
              className={cn("h-11 rounded-md text-xs tabular-nums transition-colors sm:h-6 pointer-coarse:h-11",
                on ? "bg-accent-soft font-semibold text-accent ring-1 ring-inset ring-accent/60" : within ? "bg-accent-soft text-accent" : n === 0 ? "text-faint hover:bg-[var(--hover)]" : "text-muted hover:bg-[var(--hover)] hover:text-ink")}>
              ’{String(y).slice(2)}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-1 min-h-4 text-xs text-muted">{spanFrom !== null ? `From ${spanFrom}: choose the last year as well, or Apply for ${spanFrom} alone.` : ""}</p>

      <div className="mt-2 flex items-center gap-2 border-t border-line pt-3">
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
.vani-lens-pop .scrollbar-none { scrollbar-width: none; }
.vani-lens-pop .scrollbar-none::-webkit-scrollbar { display: none; }
@media (prefers-reduced-motion: reduce) { .vani-lens-pop { animation: none; } .vani-lens-handle .grip, .vani-lens-handle .ring { transition: none; } }
`;
