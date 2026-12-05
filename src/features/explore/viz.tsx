/* Shared building blocks for the explore section: theme palette read from CSS variables, responsive box,
   portal tooltip, segmented toggle, legend, sub-navigation and a few data helpers. */
import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { NavLink, useNavigate } from "react-router-dom";
import { Activity, Compass, Grid3x3, LayoutGrid, Orbit, Type, Waypoints, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { useTimeLens } from "@/lib/store";
import type { Stats } from "@/lib/types";

/* ------------------------------------------------------------------ palette */
export interface Palette {
  dark: boolean;
  bg: string; surface: string; raised: string; ink: string; muted: string; faint: string; line: string;
  accent: string; accentSoft: string;
  verses: string; lectures: string; letters: string; books: string; convo: string;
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
    books: v("--c-books", "#8aa2ff"), convo: v("--c-convo", "#b794f6"),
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

export type CollectionKey = "verses" | "lectures" | "letters" | "books" | "convo";
/** Map a free-form name ("Verses", "Lectures", "letter", "room_conversation", …) to a collection colour key. */
export function collectionOf(name: string | undefined | null): CollectionKey | null {
  const s = (name ?? "").toLowerCase();
  if (!s) return null;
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

/* ------------------------------------------------------------------ small UI */
export function Seg<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex max-w-full flex-wrap rounded-full border border-line bg-surface p-0.5 text-sm", className)}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cn("rounded-full px-3 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent", value === o.value ? "bg-accent-soft text-accent" : "text-muted hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function VizCard({ title, sub, actions, children, className, footer }: { title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; footer?: ReactNode }) {
  return (
    <section className={cn("card p-4 sm:p-5", className)}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {title && <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h2>}
            {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
      {footer && <div className="mt-3 border-t border-line pt-3 text-xs text-faint">{footer}</div>}
    </section>
  );
}

export interface LegendItem { key: string; label: string; color: string; off?: boolean; value?: ReactNode }
/** Legend with optional toggling. Text stays in ink tokens; only the swatch carries the series colour. */
export function Legend({ items, onToggle, className, shape = "rect" }: { items: LegendItem[]; onToggle?: (key: string) => void; className?: string; shape?: "rect" | "line" | "dot" }) {
  const swatch = (it: LegendItem) => (
    <span aria-hidden className={cn("shrink-0", shape === "line" ? "h-0.5 w-4 rounded-full" : shape === "dot" ? "size-2.5 rounded-full" : "size-2.5 rounded-[3px]")} style={{ background: it.off ? "transparent" : it.color, boxShadow: it.off ? `inset 0 0 0 1.5px ${it.color}` : undefined }} />
  );
  return (
    <ul className={cn("flex flex-wrap gap-x-3 gap-y-1.5 text-xs", className)}>
      {items.map((it) => (
        <li key={it.key}>
          {onToggle ? (
            <button type="button" aria-pressed={!it.off} onClick={() => onToggle(it.key)} title={it.off ? `Show ${it.label}` : `Hide ${it.label}`}
              className={cn("flex items-center gap-1.5 rounded-full border border-line px-2 py-0.5 transition-colors hover:border-faint focus-visible:outline-2 focus-visible:outline-accent", it.off ? "text-faint" : "text-muted")}>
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
  { path: "/explore/atlas", title: "Corpus atlas", blurb: "Every scripture, talk, letter and book as one zoomable map, sized by words.", icon: LayoutGrid },
  { path: "/explore/heat", title: "Verse heat grids", blurb: "Each verse a cell, glowing by how often it is cited elsewhere in the teachings.", icon: Grid3x3 },
  { path: "/explore/trends", title: "Trends", blurb: "Thirty years of speaking and writing, year by year, with pipeline health.", icon: Activity },
  { path: "/explore/flows", title: "Citation flows", blurb: "Which kinds of talks, letters and books draw on which scriptures.", icon: Waypoints },
  { path: "/explore/constellation", title: "Constellation", blurb: "Wander from a verse to the talks that cite it, and on to their other verses.", icon: Orbit },
  { path: "/explore/words", title: "Sanskrit words", blurb: "The most frequent words of the word-for-word synonyms, sized by use.", icon: Type },
];

export function ExploreNav() {
  return (
    <nav aria-label="Explore sections" className="scrollbar-thin -mx-1 mb-6 flex gap-1 overflow-x-auto px-1 pb-1">
      <NavLink to={to.explore()} end className={({ isActive }) => cn("flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors", isActive ? "border-transparent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink")}>
        <Compass className="size-3.5" />Overview
      </NavLink>
      {EXPLORE.map((e) => (
        <NavLink key={e.path} to={e.path} className={({ isActive }) => cn("flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors", isActive ? "border-transparent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink")}>
          <e.icon className="size-3.5" />{e.title}
        </NavLink>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ data helpers */
export interface YearRow { year: number; lectures: number; letters: number; words: number; byCat: Record<string, number> }
/** Dense year rows (zero-filled) between two years, from stats.byYear. */
export function yearRows(stats: Stats | undefined, from: number, until: number): YearRow[] {
  if (!stats) return [];
  const out: YearRow[] = [];
  for (let y = from; y <= until; y++) {
    const r = stats.byYear[String(y)];
    out.push({ year: y, lectures: r?.lectures ?? 0, letters: r?.letters ?? 0, words: r?.words ?? 0, byCat: r?.byCat ?? {} });
  }
  return out;
}
/** Deep link to a year in one of the list pages: /lectures, /letters and /timeline all read ?year=YYYY (and /lectures also ?cat=). */
export const yearHref = (y: number | string, kind: "lectures" | "letters" | "timeline" = "timeline", cat?: string) =>
  `${kind === "lectures" ? to.lectures() : kind === "letters" ? to.letters() : to.timeline()}?year=${y}${cat ? `&cat=${encodeURIComponent(cat)}` : ""}`;

/** Click handler for year marks: focuses the site-wide time lens on that year, then opens the matching list. */
export function useYearJump() {
  const nav = useNavigate();
  const setLens = useTimeLens((s) => s.setLens);
  return useCallback((y: number, kind: "lectures" | "letters" | "timeline" = "timeline", cat?: string) => {
    setLens(`${y}-01-01`, `${y}-12-31`);
    nav(yearHref(y, kind, cat));
  }, [nav, setLens]);
}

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
