/* Shared building blocks for the explore section: theme palette read from CSS variables, responsive box,
   portal tooltip, segmented toggle, legend, sub-navigation and a few data helpers. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Activity, CalendarRange, ChartScatter, Check, Compass, Grid3x3, LayoutGrid, Link2, Orbit, Type, Waypoints, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { catLabel, to } from "@/lib/refs";
import { useLetters } from "@/lib/data";
import type { Stats } from "@/lib/types";
import { CAT_GROUPS, catGroup, type CatGroup } from "@/features/lectures/lib";
import { useRecordings, yearOfRecord } from "@/features/timeplace/shared";
import { lensLabel, openTimeLens, useLensFilter } from "@/features/shell/TimeLens";
import { yearInLens } from "./LensNotice";

/* ------------------------------------------------------------------ palette */
export interface Palette {
  dark: boolean;
  bg: string; surface: string; raised: string; ink: string; muted: string; faint: string; line: string;
  accent: string; accentSoft: string;
  verses: string; lectures: string; letters: string; books: string; convo: string; songs: string;
  /** categorical series colours in a fixed, colour-blind-checked order. Never cycle: fold the tail into "Other". */
  cat: string[];
  other: string;
}
const CAT_LIGHT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const CAT_DARK = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];

function readPalette(): Palette {
  const el = document.documentElement;
  const cs = getComputedStyle(el);
  const v = (n: string, fb: string) => cs.getPropertyValue(n).trim() || fb;
  const dark = el.classList.contains("dark");
  return {
    dark,
    bg: v("--bg", "#100e19"), surface: v("--surface", "#181527"), raised: v("--raised", "#221e36"),
    ink: v("--ink", "#efe9dc"), muted: v("--muted", "#b1a996"), faint: v("--faint", "#7a7388"), line: v("--line", "#2e2947"),
    accent: v("--accent", "#f0ab45"), accentSoft: v("--accent-soft", "#3a2c14"),
    verses: v("--c-verses", "#f0ab45"), lectures: v("--c-lectures", "#3fc7c0"), letters: v("--c-letters", "#f07a98"),
    books: v("--c-books", "#8aa2ff"), convo: v("--c-convo", "#b794f6"), songs: v("--c-songs", "#c4a3ff"),
    // the shared stylesheet publishes the validated categorical order as --chart-1…8; the arrays are only a fallback
    cat: (dark ? CAT_DARK : CAT_LIGHT).map((fb, i) => v(`--chart-${i + 1}`, fb)), other: v("--faint", "#7a7388"),
  };
}
const samePalette = (a: Palette, b: Palette) => a.dark === b.dark && a.bg === b.bg && a.surface === b.surface && a.ink === b.ink && a.verses === b.verses && a.line === b.line && a.cat.join() === b.cat.join();

/** Theme colours for SVG/canvas work. Re-reads the CSS variables whenever the theme class on <html> changes. */
export function usePalette(): Palette {
  const [p, setP] = useState<Palette>(readPalette);
  useEffect(() => {
    const read = () => setP((old) => { const n = readPalette(); return samePalette(old, n) ? old : n; });
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return p;
}

export type CollectionKey = "verses" | "lectures" | "letters" | "books" | "convo" | "songs";
/** Map a free-form name ("Verses", "Lectures", "letter", "room_conversation", …) to a collection colour key. */
export function collectionOf(name: string | undefined | null): CollectionKey | null {
  const s = (name ?? "").toLowerCase();
  if (!s) return null;
  if (/^songs?\b/.test(s)) return "songs";      // a branch the index may add to the atlas: it then wears its own colour (R2)
  if (/lectur|talk|class|address|initiation|festival|speech|sannyas|wedding|dictation|arrival|departure|bhajan|purport/.test(s)) return "lectures";
  if (/convers|walk|interview|press|convo|conv\b|darshan|meeting|discussion/.test(s)) return "convo";
  if (/letter|ltr|corresp/.test(s)) return "letters";
  if (/verse|scriptur|gītā|gita|bhāgavatam|bhagavatam|caritāmṛta|caritamrta|īśopaniṣad|isopanisad|^(bg|sb|cc|iso|noi)\b/.test(s)) return "verses";
  if (/book|prose|other_text|chapter/.test(s)) return "books";
  return null;
}

/* ------------------------------------------------------------------ layout helpers */
/** Callback-ref ResizeObserver: `const [ref, width] = useBox()` then `<div ref={ref}>`. */
export function useBox() {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!el) return;
    setWidth(Math.round(el.clientWidth));
    const ro = new ResizeObserver((es) => { const w = Math.round(es[0].contentRect.width); setWidth((o) => (o === w ? o : w)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, width, el] as const;
}

export function usePrefersReducedMotion() {
  const [r, setR] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const h = () => setR(m.matches);
    m.addEventListener("change", h);
    return () => m.removeEventListener("change", h);
  }, []);
  return r;
}

/* ------------------------------------------------------------------ tooltip */
export interface TipState { x: number; y: number; content: ReactNode }
export function useTip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const show = useCallback((e: { clientX: number; clientY: number }, content: ReactNode) => setTip({ x: e.clientX, y: e.clientY, content }), []);
  const hide = useCallback(() => setTip(null), []);
  return { tip, show, hide };
}
/** Pointer-following tooltip, portalled to <body> so transforms on ancestors never offset it. */
export function Tip({ tip }: { tip: TipState | null }) {
  if (!tip || typeof document === "undefined") return null;
  const vw = window.innerWidth, vh = window.innerHeight;
  const flipX = tip.x > vw - 290, flipY = tip.y > vh - 170;
  return createPortal(
    <div role="tooltip" className="pointer-events-none fixed z-[80] max-w-[270px] rounded-xl border border-line bg-raised px-3 py-2 font-sans text-xs leading-snug text-ink shadow-lg shadow-black/25"
      style={{ left: flipX ? undefined : tip.x + 14, right: flipX ? vw - tip.x + 14 : undefined, top: flipY ? undefined : tip.y + 14, bottom: flipY ? vh - tip.y + 14 : undefined }}>
      {tip.content}
    </div>, document.body);
}
export const TipTitle = ({ children }: { children: ReactNode }) => <div className="mb-1 font-medium text-ink">{children}</div>;
export const TipRow = ({ color, label, value }: { color?: string; label: ReactNode; value: ReactNode }) => (
  <div className="flex items-center gap-2 tabular-nums">
    <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: color ?? "transparent" }} />
    <span className="text-muted">{label}</span><span className="ml-auto pl-4 font-semibold text-ink">{value}</span>
  </div>
);
export const TipHint = ({ children }: { children: ReactNode }) => <div className="mt-1.5 text-[11px] text-faint">{children}</div>;

/* ------------------------------------------------------------------ a row that scrolls sideways */
const NO_SCROLLBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
/** One row of controls that scrolls sideways when it does not fit (design rule R12: a toolbar takes one row). The item
    matched by `current` is brought to the middle of the row whenever `dep` changes — the row alone moves, never the page —
    and an edge fades wherever more lies beyond it, so the reader sees that the row goes on. Spread the result on the row. */
export function useScrollRow<T extends HTMLElement>(current: string | null, dep?: unknown) {
  const ref = useRef<T | null>(null);
  const first = useRef(true);
  const [more, setMore] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 2, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
  }, []);
  useLayoutEffect(() => {
    const el = ref.current, cur = el && current ? el.querySelector<HTMLElement>(current) : null;
    if (el && cur && el.scrollWidth > el.clientWidth + 1) {
      const a = el.getBoundingClientRect(), b = cur.getBoundingClientRect();
      const smooth = !first.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ left: el.scrollLeft + b.left - a.left - (a.width - b.width) / 2, behavior: smooth ? "smooth" : "auto" });
    }
    first.current = false;
    measure();
  }, [current, dep, measure]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);
  const fade = "1.75rem";      // the width the knowledge panel fades its rows over
  const mask = more.left && more.right ? `linear-gradient(to right, transparent, #000 ${fade}, #000 calc(100% - ${fade}), transparent)`
    : more.right ? `linear-gradient(to right, #000 calc(100% - ${fade}), transparent)`
    : more.left ? `linear-gradient(to right, transparent, #000 ${fade})` : undefined;
  const style: CSSProperties = { maskImage: mask, WebkitMaskImage: mask };
  return { ref, onScroll: measure, style };
}

/* ------------------------------------------------------------------ small UI */
/** A switch between a few peers. Always one row: with many options (the ten cantos on a phone) it scrolls sideways and
    keeps the chosen one in view. */
export function Seg<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string; className?: string }) {
  const row = useScrollRow<HTMLDivElement>('[aria-pressed="true"]', `${value}|${options.length}`);
  return (
    <div {...row} role="group" aria-label={label} className={cn("inline-flex max-w-full scroll-px-8 overflow-x-auto rounded-full border border-line bg-surface p-0.5 text-sm", NO_SCROLLBAR, className)}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent max-sm:min-h-11 max-sm:min-w-11", value === o.value ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function VizCard({ title, sub, actions, children, className, footer }: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; footer?: ReactNode }) {
  return (
    <section className={cn("card p-5 sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {title && <h2 className="h-card">{title}</h2>}
            {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
          </div>
          {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
      {footer && <div className="mt-3 border-t border-line pt-3 text-xs text-faint">{footer}</div>}
    </section>
  );
}

/* ------------------------------------------------------------------ the state of a picture, kept in the address */
/** What a picture shows (zoom, scripture, canto, view) lives in the address — `?key=value` — so that Back, a reload and a
    copied link all give the same picture. `write` patches several keys in one step (two separate calls in one tick would
    each start from the same address and the second would undo the first); an empty value removes the key, so the plain
    address stays the default view. A step worth a place in the history (a zoom) is pushed, a switch replaces the entry.
    The page keeps its scroll position either way. */
export function useViewState() {
  const [sp, setSp] = useSearchParams();
  const write = useCallback((patch: Record<string, string | null | undefined>, push = false) => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") next.delete(k); else next.set(k, v); }
      return next;
    }, { replace: !push, preventScrollReset: true });
  }, [setSp]);
  return [sp, write] as const;
}
/** One of the allowed values of a key of the address, or the default. */
export const oneOf = <T extends string>(v: string | null, allowed: readonly T[], fallback: T): T => ((allowed as readonly string[]).includes(v ?? "") ? (v as T) : fallback);

/** "Copy link": the address already holds what the picture shows (see `useViewState`), so the link opens this very view. */
export function CopyViewLink({ className }: { className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(window.location.href); ok = true; } catch { ok = false; }
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2600);
  };
  const text = state === "copied" ? "Link copied" : state === "failed" ? "Copy it from the address bar" : "Copy link";
  return (
    <>
      <button type="button" onClick={copy} aria-label={state === "idle" ? "Copy link to this view" : text} title="Copy a link to this view: the address holds what the picture shows" className={cn("btn btn-sm", className)}>
        {state === "copied" ? <Check className="size-3.5" aria-hidden /> : <Link2 className="size-3.5" aria-hidden />}
        {text}
      </button>
      <span role="status" className="sr-only">{state === "copied" ? "The link to this view is on the clipboard." : state === "failed" ? "The link could not be copied. Copy it from the address bar." : ""}</span>
    </>
  );
}
/** The years a citation picture counts. The period is the site's time lens (its panel draws the talks and letters of
    every year, with a brush to choose from and to); this button names the period in force and opens that panel, so that
    the heat grid and the flows can be narrowed to some years from the picture itself. */
export function PeriodButton({ className }: { className?: string }) {
  const lens = useLensFilter();
  const period = lens.active ? lensLabel(lens.from, lens.to, true) : null;
  return (
    <button type="button" onClick={openTimeLens} aria-haspopup="dialog"
      aria-label={period ? `Years counted: ${period}. Change the period` : "Years counted: all. Count one period only"}
      title="Count the citations of one period only: the time lens of the whole site"
      className={cn("btn btn-sm max-sm:min-h-11", period && "border-accent/50 bg-accent-soft text-accent", className)}>
      <CalendarRange className="size-3.5" aria-hidden />
      <span className="tabular-nums">Years: {period ?? "all"}</span>
    </button>
  );
}

/** The foot of a picture's card: what the picture counts (the children), and the link to this very view. */
/** The foot of a picture: what it shows, in running text — a <p>, so that a link in it is underlined (R7a) — then
    `more` (block content: a fold, a list) under it, and the link to this view. */
export function ViewFoot({ children, more }: { children?: ReactNode; more?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-72"><p>{children}</p>{more}</div>
      <CopyViewLink />
    </div>
  );
}
/** "verses, talks, letters and books" */
export const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** What one citation is — said in the same words on every citation picture (heat grid, flows, most-cited list). The
    pictures count what the citation index of the library holds (index/xref, citecounts.json, stats.flows); which
    references that index reads is the index's to say: when stats.json carries `citations.note`, a sentence written by
    its builder, it is shown after the definition. Nothing is corrected or estimated on the page. */
export function CiteBasis({ stats }: { stats?: Stats }) {
  const note = (stats as (Stats & { citations?: { note?: unknown } }) | undefined)?.citations?.note;
  return (
    <span data-cite-basis>
      One citation is one place that refers to a verse: a passage of a talk, a letter, a chapter of a book, or the purport of another verse.
      The figures count the references that the index of this library has found, not every time a verse is spoken of.
      {typeof note === "string" && note.trim() ? ` ${note.trim()}` : ""}
    </span>
  );
}

export interface LegendItem { key: string; label: string; color: string; off?: boolean; value?: ReactNode }
/** Legend with optional toggling. Text stays in ink tokens; only the swatch carries the series colour. A legend that is
    also a row of switches is a toolbar: on a phone it stays one row and scrolls sideways (R12) instead of pushing the
    chart down by three or four rows of 44 px buttons; a legend that is only text may wrap. */
export function Legend({ items, onToggle, className, shape = "rect" }: { items: LegendItem[]; onToggle?: (key: string) => void; className?: string; shape?: "rect" | "line" | "dot" }) {
  const row = useScrollRow<HTMLUListElement>(null);
  const swatch = (it: LegendItem) => (
    <span aria-hidden className={cn("shrink-0", shape === "line" ? "h-0.5 w-4 rounded-full" : shape === "dot" ? "size-2.5 rounded-full" : "size-2.5 rounded-[3px]")} style={{ background: it.off ? "transparent" : it.color, boxShadow: it.off ? `inset 0 0 0 1.5px ${it.color}` : undefined }} />
  );
  return (
    <ul {...row} className={cn("flex gap-x-3 gap-y-1.5 text-xs", onToggle ? cn("max-sm:-mx-1 max-sm:scroll-px-8 max-sm:gap-x-2 max-sm:overflow-x-auto max-sm:p-1 sm:flex-wrap", NO_SCROLLBAR) : "flex-wrap", className)}>
      {items.map((it) => (
        <li key={it.key} className={onToggle ? "shrink-0" : undefined}>
          {onToggle ? (
            <button type="button" aria-pressed={!it.off} onClick={() => onToggle(it.key)} title={it.off ? `Show ${it.label}` : `Hide ${it.label}`}
              className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line px-2 py-0.5 transition-colors hover:border-faint max-sm:min-h-11 max-sm:px-3 focus-visible:outline-2 focus-visible:outline-accent", it.off ? "text-faint" : "text-muted")}>
              {swatch(it)}<span>{it.label}</span>{it.value != null && <span className="tabular-nums text-faint">{it.value}</span>}
            </button>
          ) : (
            <span className="flex items-center gap-1.5 text-muted">{swatch(it)}<span>{it.label}</span>{it.value != null && <span className="tabular-nums text-faint">{it.value}</span>}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ section map + sub-navigation */
export interface ExploreEntry { path: string; title: string; blurb: string; icon: LucideIcon }
export const EXPLORE: ExploreEntry[] = [
  { path: to.exploreView("atlas"), title: "Corpus atlas", blurb: "Every scripture, talk, letter and book as one zoomable map, sized by words.", icon: LayoutGrid },
  { path: to.exploreView("heat"), title: "Verse heat grids", blurb: "Each verse a cell, glowing by how often it is cited elsewhere in the teachings.", icon: Grid3x3 },
  { path: to.exploreView("trends"), title: "Trends", blurb: "Thirty-one years of speaking and writing, 1947–1977, year by year, and what the sources leave open.", icon: Activity },
  { path: to.exploreView("flows"), title: "Citation flows", blurb: "Which kinds of talks, letters and books draw on which scriptures.", icon: Waypoints },
  { path: to.constellation(), title: "Constellation", blurb: "Everything the record connects to one verse, talk, letter, person or place.", icon: Orbit },
  { path: to.exploreView("words"), title: "Sanskrit words", blurb: "The most frequent words of the word-for-word synonyms, sized by use.", icon: Type },
  // the page is the meaning search's own (src/features/sem/MapPage.tsx); Explore lists it beside the other pictures
  { path: to.meaningMap(), title: "Map by meaning", blurb: "Every passage placed by the words it shares with the others, in regions named by their frequent words.", icon: ChartScatter },
];

/** The row of sections under the introduction of every Explore page. Where it is wider than the screen (a phone) it
    scrolls sideways; the tab of the page in view is brought to the middle, so the reader always sees where he is, and
    the fading edges show that the row goes on. */
export function ExploreNav() {
  const { pathname } = useLocation();
  const row = useScrollRow<HTMLElement>('[aria-current="page"]', pathname);
  const tab = ({ isActive }: { isActive: boolean }) => cn("flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors max-sm:min-h-11", isActive ? "border-transparent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink");
  return (
    <nav {...row} aria-label="Explore sections" className="scrollbar-thin -mx-1 -mt-1 mb-6 flex scroll-px-8 gap-1 overflow-x-auto px-1 pb-1 pt-1">
      <NavLink to={to.explore()} end className={tab}>
        <Compass className="size-3.5" />Overview
      </NavLink>
      {EXPLORE.map((e) => (
        <NavLink key={e.path} to={e.path} className={tab}>
          <e.icon className="size-3.5" />{e.title}
        </NavLink>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ data helpers */
/** One year of the record, counted from the talk and letter indexes: one recording is one talk (a second file of the same
    recording is not counted again), and a record dated to a month or a year only is counted in its year. */
export interface YearPoint { year: number; talks: number; letters: number; wTalks: number; wLetters: number; kinds: Record<CatGroup, number> }
export interface YearSeries {
  rows: YearPoint[];                          // dense, `from`…`until`
  talks: number; letters: number;             // what the rows hold
  undatedTalks: number; undatedLetters: number;      // records with no year at all: on no year axis
  partial: number;                            // records dated to a month or a year only (counted in their year)
  other: [cat: string, n: number][];          // the occasions folded into "other talks", most frequent first
}
const blankYear = (year: number): YearPoint => ({ year, talks: 0, letters: 0, wTalks: 0, wLetters: 0, kinds: Object.fromEntries(CAT_GROUPS.map((g) => [g, 0])) as Record<CatGroup, number> });
export function useYearSeries(from = 1947, until = 1977) {
  const rec = useRecordings(); const letters = useLetters();
  const data = useMemo<YearSeries | null>(() => {
    if (!rec.talks || !letters.data) return null;
    const rows = Array.from({ length: until - from + 1 }, (_, i) => blankYear(from + i));
    const out: YearSeries = { rows, talks: 0, letters: 0, undatedTalks: 0, undatedLetters: 0, partial: 0, other: [] };
    const other = new Map<string, number>();
    for (const l of rec.talks) {
      const y = yearOfRecord(l);
      if (y == null || y < from || y > until) { out.undatedTalks++; continue; }
      const r = rows[y - from], g = catGroup(l.cat); r.talks++; r.wTalks += l.wc || 0; r.kinds[g]++; out.talks++;
      if (!l.d) out.partial++;
      if (g === "other") other.set(l.cat, (other.get(l.cat) ?? 0) + 1);
    }
    for (const l of letters.data) {
      const y = yearOfRecord(l);
      if (y == null || y < from || y > until) { out.undatedLetters++; continue; }
      const r = rows[y - from]; r.letters++; r.wLetters += l.wc || 0; out.letters++;
      if (!l.d) out.partial++;
    }
    out.other = [...other].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return out;
  }, [rec.talks, letters.data, from, until]);
  return { data, isLoading: rec.isLoading || letters.isLoading, error: rec.error ?? letters.error };
}
/** "Arrival address (59), Festival (33), …": what "other talks" gathers. */
export const otherKinds = (s: YearSeries) => s.other.map(([c, n]) => `${catLabel(c)} (${n.toLocaleString("en-GB")})`).join(", ");

/** The year axes of these pages start here; the eighteen sparse years before are gathered into one column. */
export const AXIS_FROM = 1965;
export const EARLY_LABEL = `1947–${String(AXIS_FROM - 1).slice(2)}`;
/** Split dense year rows into the sum of everything before `AXIS_FROM` and the years from there on. */
export function foldEarly(rows: YearPoint[]): { early: YearPoint; years: YearPoint[] } {
  const early = blankYear(rows[0]?.year ?? 1947);
  for (const r of rows) {
    if (r.year >= AXIS_FROM) continue;
    early.talks += r.talks; early.letters += r.letters; early.wTalks += r.wTalks; early.wLetters += r.wLetters;
    for (const g of CAT_GROUPS) early.kinds[g] += r.kinds[g];
  }
  return { early, years: rows.filter((r) => r.year >= AXIS_FROM) };
}
/** Geometry of such an axis between x0 and x1: one column for the early years, half a column of air, then one column per year.
    `x(year)` and `stubX` are left edges of a bar `bw` wide; `slot` is the full width of a column with its air. */
export function earlyAxis(x0: number, x1: number, until = 1977, pad = 0.24) {
  const n = until - AXIS_FROM + 1, slot = (x1 - x0) / (n + 1.5), bw = slot * (1 - pad), inset = (slot - bw) / 2;
  return { slot, bw, stubX: x0 + inset, breakX: x0 + slot * 1.25, x: (year: number) => x0 + slot * (1.5 + year - AXIS_FROM) + inset };
}
/** Does a year overlap the time lens? (Charts keep every year and dim the ones outside.) Defined beside the notice the
    list pages show for such a year, so that the charts and the lists can never disagree about "outside". */
export { yearInLens };
/** The column that gathers 1947–1964: does any of those years overlap the lens? */
export const earlyInLens = (lens: { active: boolean; from: string | null; to: string | null }) =>
  !lens.active || ((!lens.from || lens.from <= `${AXIS_FROM - 1}-12-31`) && (!lens.to || lens.to >= "1947-01-01"));
/** A column of a year axis (`year` null: the gathered early years) against the lens. */
export const columnInLens = (year: number | null, lens: { active: boolean; from: string | null; to: string | null }) => (year == null ? earlyInLens(lens) : yearInLens(year, lens));
/** The line a chart's tooltip adds for a column the time lens hides: the list behind the mark says the same and offers
    the way out (`LensNotice`). Empty while the column is inside the lens, or no lens is set. */
export const lensHint = (year: number | null, lens: { active: boolean; from: string | null; to: string | null; label: string }) =>
  (columnInLens(year, lens) ? "" : `Outside the time lens (${lens.label}): its list stays empty until the lens is moved or cleared`);

/** Deep link to a year in one of the list pages: /lectures, /letters and /timeline all read ?year=YYYY (and /lectures also ?cat=). */
export const yearHref = (y: number | string, kind: "lectures" | "letters" | "timeline" = "timeline", cat?: string) =>
  `${kind === "lectures" ? to.lectures() : kind === "letters" ? to.letters() : to.timeline()}?year=${y}${cat ? `&cat=${encodeURIComponent(cat)}` : ""}`;
/** The years before the axis starts, on the timeline. */
export const earlyHref = () => `${to.timeline()}?from=1947-01-01&to=${AXIS_FROM - 1}-12-31`;

/** Click handler for year marks: opens the matching list for that year. The link itself carries the year; the site-wide
    time lens is the reader's own setting and is left alone — where it hides the year, the list says so and offers to move
    or clear it (`LensNotice`). */
export function useYearJump() {
  const nav = useNavigate();
  return useCallback((y: number, kind: "lectures" | "letters" | "timeline" = "timeline", cat?: string) => nav(yearHref(y, kind, cat)), [nav]);
}

/** Where a pointer-less tooltip goes: the top middle of the mark that has the keyboard focus. */
export const focusPoint = (el: Element) => { const b = el.getBoundingClientRect(); return { clientX: b.left + b.width / 2, clientY: b.top + Math.min(24, b.height / 2) }; };

/** Moments worth marking on any year axis. */
export const MILESTONES: { year: number; label: string; short: string }[] = [
  { year: 1965, label: "Sails to America aboard the Jaladuta", short: "Jaladuta" },
  { year: 1966, label: "ISKCON founded in New York", short: "ISKCON founded" },
  { year: 1977, label: "Final year · Vṛndāvana, 14 November", short: "Final year" },
];

/** Truncate a label to a pixel budget (approximate glyph width), or return "" when even a stub will not fit. */
export function fitText(s: string, px: number, charW = 6.2): string {
  const max = Math.floor(px / charW);
  if (max < 3) return "";
  return s.length <= max ? s : `${s.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}
