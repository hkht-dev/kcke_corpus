/* Shared pieces of the knowledge atlas (hub, galaxy, concept, domain, review pages): theme palette for
   canvas/SVG work, colour assignment, plain-word labels, links back to the source texts, the
   "being prepared" state, a size hook, two small charts and the instant concept search box. */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Search, Telescope } from "lucide-react";
import { cn } from "@/lib/cn";
import { nf, type Tone } from "@/components/ui";
import { VerseRef } from "@/components/RichText";
import { useBooks, useLectureMap, useLetterMap } from "@/lib/data";
import { BOOK_TITLES, fmtDate, to, verseLabel } from "@/lib/refs";
import { kgTo, useConceptSearch, type ConceptSearchRow, type KgKind, type KgSrc } from "@/lib/kg";
import { bookCodeOf, conceptFamily, passageAt, passagePlace, tierNote, type MarkShape, type Passage } from "@/features/kg/panel/kgview";
import { prepare, searchConcepts, type Found } from "./search";

/* ------------------------------------------------------------------ palette */
export interface Pal {
  dark: boolean;
  bg: string; surface: string; raised: string; ink: string; muted: string; faint: string; line: string;
  accent: string; accentSoft: string;
  verses: string; lectures: string; letters: string; books: string; convo: string;
  /** the three identity hues of the design system (--chart-1, --chart-2, --chart-3) as this theme defines them.
      Only these three: in a scatter every pair of marks can meet, and they are the only chart tokens that stay
      pairwise distinguishable for normal and colour-deficient vision in the dark, light and sepia themes. */
  cat: string[];
}
/** Perceived lightness of a CSS hex colour, 0…1 (used to tell a dark surface from a light one — the high-contrast
    and print variants of a theme keep its class but may change its surface). */
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const h = m[1].length === 3 ? m[1].replace(/./g, "$&$&") : m[1];
  const ch = [0, 2, 4].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function readPal(): Pal {
  const el = document.documentElement;
  const cs = getComputedStyle(el);
  const v = (n: string, fb: string) => cs.getPropertyValue(n).trim() || fb;
  const bg = v("--bg", "#0a0b14");
  return {
    dark: luminance(bg) < 0.2,
    bg, surface: v("--surface", "#11131f"), raised: v("--raised", "#1a1d2e"),
    ink: v("--ink", "#f3efe6"), muted: v("--muted", "#b9b5c6"), faint: v("--faint", "#8d8aa0"), line: v("--line", "#262a41"),
    accent: v("--accent", "#f0ab45"), accentSoft: v("--accent-soft", "#3a2c14"),
    verses: v("--c-verses", "#f0ab45"), lectures: v("--c-lectures", "#3fc7c0"), letters: v("--c-letters", "#f07a98"),
    books: v("--c-books", "#8aa2ff"), convo: v("--c-convo", "#b794f6"),
    cat: [v("--chart-1", "#338ced"), v("--chart-2", "#e76624"), v("--chart-3", "#00a888")],
  };
}
const samePal = (a: Pal, b: Pal) => a.dark === b.dark && a.bg === b.bg && a.ink === b.ink && a.muted === b.muted && a.accent === b.accent && a.cat.join() === b.cat.join();
/** Theme colours for canvas work; re-read whenever the theme class on <html> changes. */
export function usePal(): Pal {
  const [p, setP] = useState<Pal>(readPal);
  useEffect(() => {
    const read = () => setP((old) => { const n = readPal(); return samePal(old, n) ? old : n; });
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return p;
}

/* ------------------------------------------------------------------ words */
/** A machine code in plain words: "theological_entity" -> "Theological entity", "PASS_WITH_WARNINGS" -> "Pass with
    warnings". ONLY for codes (type names, status codes, slugs): it lower-cases, so never feed it a written label. */
export function human(s: string | null | undefined): string {
  const t = (s ?? "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return t ? (t[0].toUpperCase() + t.slice(1)).replace(/\bai\b/gi, "AI") : "Unspecified";
}
/** A machine code (snake_case / SCREAMING_SNAKE, no spaces) rather than a written label. */
export const isCode = (s: string) => /^[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+$/.test(s.trim());
/** Text for a value that is usually already a display label ("Theology / Bhagavat-tattva", "Verses · SB",
    "Kṛṣṇa-tattva"): shown verbatim; only a machine code is put into plain words. */
export function labelOf(s: string | null | undefined): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "Unspecified";
  return isCode(t) ? human(t) : t;
}
/** Relationship type in plain words: LEADS_TO -> "leads to". The data carries no direction for a pair of concepts,
    so these words are always shown as the name of the link ("linked by …"), never as a sentence "A … B".
    (The digest cuts a type name at 40 characters; a name of exactly that length is marked as cut.) */
export const relWords = (rel: string | null | undefined) => {
  if (!rel || rel === "CO") return "mentioned together";
  const t = rel.replace(/_+/g, " ").trim().toLowerCase();
  return rel.length >= 40 ? `${t}…` : t;
};
/** How two concepts are tied, phrased without implying which way the relation runs. */
export const relPhrase = (rel: string | null | undefined) => (!rel || rel === "CO" ? "often mentioned together" : `linked by “${relWords(rel)}”`);
/** The same, as a short tag beside a concept's name in a list. */
export const relTag = (rel: string | null | undefined) => (!rel || rel === "CO" ? "mentioned together" : `link: “${relWords(rel)}”`);

export const KIND_ORDER: KgKind[] = ["v", "l", "t", "b"];
/** many: the collection ("found in …"); units: what one source unit of that kind is; parts: what a mention or a tag is
    COUNTED in — a verse, a segment of a talk, a letter, a passage of a book chapter. A talk is cut into about nine
    segments and a chapter into about three passages, so a figure of mentions is never labelled "Talks" or "Books":
    "Talks 9,453" stood beside a library of 3,854 talks (review finding A5a-21). */
export const KIND: Record<KgKind, { one: string; many: string; units: string; parts: string; css: string; dot: string; tone: Tone }> = {
  v: { one: "Verse", many: "Verses", units: "Verses", parts: "Verses", css: "var(--c-verses)", dot: "bg-verses", tone: "verses" },
  l: { one: "Talk", many: "Talks", units: "Talks", parts: "Talk segments", css: "var(--c-lectures)", dot: "bg-lectures", tone: "lectures" },
  t: { one: "Letter", many: "Letters", units: "Letters", parts: "Letters", css: "var(--c-letters)", dot: "bg-letters", tone: "letters" },
  b: { one: "Book chapter", many: "Books", units: "Book chapters", parts: "Book passages", css: "var(--c-books)", dot: "bg-books", tone: "books" },
};
/** The same in a sentence: "counted once in each verse, talk segment, letter and book passage that mentions it". */
export const PARTS_SENTENCE = "verse, talk segment, letter and book passage";

/** Where the hub lists every subject area: the id of its section, and the address of it (the breadcrumb of a subject
    area leads there, not to the top of the hub: review finding A5a-23). */
export const SUBJECT_AREAS_ID = "subject-areas";
export const SUBJECT_AREAS = `${kgTo.hub()}#${SUBJECT_AREAS_ID}`;

/* ------------------------------------------------------------------ links back to the source texts */
export interface SrcInfo { kind: KgKind; id: string; href: string; label: string; sub: string | null }
const prettyId = (id: string) => id.replace(/_/g, " ");
/** Resolve a KgSrc to a route and a human label (verse label / talk title + date / letter recipient + date / chapter). */
export function useSrcInfo() {
  const lm = useLectureMap().data;
  const tm = useLetterMap().data;
  const books = useBooks().data;
  const chapters = useMemo(() => {
    const m = new Map<string, { code: string; book: string; title: string; n: number | null }>();
    for (const b of books ?? []) for (const c of b.chapters) m.set(c.id, { code: b.code, book: b.title, title: c.title, n: c.n });
    return m;
  }, [books]);
  return useCallback((src: KgSrc): SrcInfo => {
    const [kind, id, part] = src;
    if (kind === "v") return { kind, id, href: to.verse(id), label: verseLabel(id), sub: BOOK_TITLES[id.split("_")[0]] ?? null };
    if (kind === "l") {
      const l = lm?.get(id);
      return { kind, id, href: to.lecture(id, part), label: l?.t || prettyId(id), sub: l ? [fmtDate(l.d), l.loc].filter(Boolean).join(" · ") : null };
    }
    if (kind === "t") {
      const l = tm?.get(id);
      return { kind, id, href: to.letter(id), label: l ? `Letter to ${l.to}` : prettyId(id), sub: l ? [fmtDate(l.d), l.loc].filter(Boolean).join(" · ") : null };
    }
    const ch = chapters.get(id);
    const code = ch?.code ?? bookCodeOf(id);
    /* A book chapter is cut into passages and the digest names the passage a statement comes from (1 = the chapter's
       first; it is chunk_index + 1 of the source file, also in the chapters that are split over several files). The
       link carries it in the form of a talk link, "#S03", so that the chapter page can open at the passage
       (asked of the chapter page: docs/audit/fix/requests/reader-books--kg-atlas--A5a-06.md). */
    return { kind, id, href: `${to.proseChapter(code, id)}${part ? `#S${String(part).padStart(2, "0")}` : ""}`, label: ch ? ch.title || (ch.n != null ? `Chapter ${ch.n}` : prettyId(id)) : prettyId(id), sub: ch?.book ?? code };
  }, [lm, tm, chapters]);
}

/* ------------------------------------------------------------------ states */
/** Friendly empty state for a knowledge file that is not there (yet). */
export function KgPreparing({ what = "This part of the map", className }: { what?: string; className?: string }) {
  return (
    <div role="status" className={cn("card flex flex-col items-center gap-3 px-6 py-14 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent"><Telescope className="size-6" /></span>
      <h2 className="h-section">The knowledge layer is being prepared</h2>
      <p className="max-w-md text-sm text-muted">{what} is not available yet. The concepts, claims and connections are still being distilled from the source texts — please look in again shortly.</p>
      <div className="mt-1 flex flex-wrap justify-center gap-2 text-sm">
        <Link to={kgTo.hub()} className="btn max-sm:h-11">Knowledge hub</Link>
        <Link to={to.library()} className="btn max-sm:h-11">Read the books</Link>
      </div>
    </div>
  );
}
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-pulse rounded-xl bg-raised", className)} />;

/** `hint`: a short remark at the right of the heading. `note`: a full-width line under the heading, for what a reader has
    to know before reading the section (a hint at the far right of a wide screen is not read: review finding A5a-02). */
export function Section({ title, hint, note, children, className, id }: { title: ReactNode; hint?: ReactNode; note?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("mt-10", className)}>
      <div className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1", note ? "mb-2" : "mb-4")}>
        <h2 className="h-section">{title}</h2>
        {hint && <div className="text-sm text-muted">{hint}</div>}
      </div>
      {note && <p className="mb-4 max-w-3xl text-sm text-muted">{note}</p>}
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ size */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const r = e.contentRect;
      setSize((s) => (Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/* ------------------------------------------------------------------ charts */
const niceMax = (m: number) => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m)); const f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
/** 153,289 -> "153k", 5,264 -> "5.3k": a figure where the space is short (an axis, a bar on a phone) */
export const short = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

/** R11: no chart with fewer than five marks. The number is kept here only. */
export const MIN_MARKS = 5;
export const enoughMarks = (n: number) => n >= MIN_MARKS;

/** Vertical bars over the years (one series, so the title names it — no legend).
    · One tab stop: Left and Right read the years, Home and End jump to the first and the last one, Escape lets go; the
      figure of the year is shown and read out (findings A9b-14, A5a-33: there were up to 67 unnamed tab stops a page).
    · Fewer than five years with a figure: no chart (R11), the years stand as a small table (finding A9d-22).
    · `undated`: what the same count holds in sources without a known year — said in words, never drawn. */
export function YearChart({ data, unit = "mentions", color = "var(--accent)", height = 220, label, undated: undatedGiven = 0, undatedIn = "sources without a known year" }: {
  data: Record<string, number>; unit?: string; color?: string; height?: number; label: string; undated?: number; undatedIn?: string;
}) {
  const { years, undated, max } = useMemo(() => {
    const dated = Object.entries(data).filter(([y]) => /^\d{4}$/.test(y)).map(([y, n]) => [Number(y), n] as const);
    const und = undatedGiven + Object.entries(data).filter(([y]) => !/^\d{4}$/.test(y)).reduce((s, [, n]) => s + n, 0);
    if (!dated.length) return { years: [] as YearCount[], undated: und, max: 0 };
    const by = new Map(dated); const lo = Math.min(...by.keys()); const hi = Math.max(...by.keys());
    const ys: YearCount[] = [];
    for (let y = lo; y <= hi; y++) ys.push({ y, n: by.get(y) ?? 0 });
    return { years: ys, undated: und, max: Math.max(...ys.map((d) => d.n)) };
  }, [data, undatedGiven]);
  const rest = undated > 0 ? <p className="mt-2 text-xs text-muted">Plus {nf(undated)} in {undatedIn}.</p> : null;
  if (!years.length) return <p className="py-8 text-center text-sm text-muted">No {unit} in a source with a known year{undated ? ` (${nf(undated)} in ${undatedIn})` : ""}.</p>;
  const filled = years.filter((d) => d.n > 0);
  if (!enoughMarks(filled.length)) {
    return (
      <div>
        <table className="w-full max-w-[16rem] text-sm">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-1.5 pr-4 text-left font-medium">Year</th>
              <th scope="col" className="py-1.5 text-right font-medium">{unit[0].toUpperCase() + unit.slice(1)}</th>
            </tr>
          </thead>
          <tbody>
            {filled.map((d) => (
              <tr key={d.y} className="border-b border-line/60 last:border-0">
                <th scope="row" className="py-1.5 pr-4 text-left font-normal tabular-nums text-ink">{d.y}</th>
                <td className="py-1.5 text-right tabular-nums text-ink">{nf(d.n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rest}
      </div>
    );
  }
  return <><YearBars years={years} filled={filled} max={max} unit={unit} color={color} height={height} label={label} />{rest}</>;
}
interface YearCount { y: number; n: number }
/** The drawn chart (a component of its own, so that it measures itself whenever it is on the page). */
function YearBars({ years, filled, max, unit, color, height, label }: { years: YearCount[]; filled: YearCount[]; max: number; unit: string; color: string; height: number; label: string }) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const [hot, setHot] = useState<number | null>(null);
  const live = useId();
  const m = { l: 38, r: 6, t: 12, b: 24 };
  const W = Math.max(w, 240); if (W < 420) height = Math.min(height, 220); // a phone keeps the chart compact
  const iw = W - m.l - m.r; const ih = height - m.t - m.b;
  const top = niceMax(max); const step = iw / years.length; const bw = Math.max(1.5, Math.min(26, step - 2));
  const y = (n: number) => m.t + ih - (n / top) * ih;
  const every = years.length > 24 ? 5 : years.length > 12 ? 2 : 1;
  // axis labels: every round year; the first one shown carries the century, the rest are shortened ("’55").
  // The very first year gets a label of its own only when the next round year is far enough away not to collide.
  const round = years.findIndex((d) => d.y % every === 0);
  const lead = round > 0 && round * step >= 34;
  const tickText = (i: number): string | null => {
    const d = years[i];
    if (i === 0 && (lead || round === 0 || round < 0)) return String(d.y);
    if (i === 0 || d.y % every !== 0) return null;
    return every > 1 && (lead || i !== round) ? `’${String(d.y).slice(2)}` : String(d.y);
  };
  const h = hot != null ? years[hot] : null;
  const peak = filled.reduce((a, d) => (d.n > a.n ? d : a), filled[0]);
  const onKey = (e: ReactKeyboardEvent) => {
    const last = years.length - 1;
    const go = (i: number) => { e.preventDefault(); setHot(Math.max(0, Math.min(last, i))); };
    if (e.key === "ArrowRight" || e.key === "ArrowDown") go(hot == null ? 0 : hot + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(hot == null ? last : hot - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(last);
    else if (e.key === "Escape" && hot != null) { e.preventDefault(); setHot(null); }
  };
  return (
    <div ref={ref} tabIndex={0} role="group" aria-roledescription="chart" aria-describedby={live}
      aria-label={`${label}: ${filled.map((d) => `${d.y} ${nf(d.n)}`).join(", ")}. The highest is ${peak.y}. Left and Right arrow keys read the years.`}
      onKeyDown={onKey} onBlur={() => setHot(null)} onPointerLeave={() => setHot(null)}
      className="relative rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/60">
      <svg aria-hidden width="100%" height={height} viewBox={`0 0 ${W} ${height}`} className="block">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={m.l} x2={W - m.r} y1={y(top * f)} y2={y(top * f)} stroke="var(--line)" strokeWidth={1} strokeDasharray={f ? "2 4" : undefined} />
            <text x={m.l - 6} y={y(top * f)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--faint)" className="tabular-nums">{short(Math.round(top * f))}</text>
          </g>
        ))}
        {years.map((d, i) => {
          const x = m.l + i * step + (step - bw) / 2; const bh = d.n ? Math.max(2, (d.n / top) * ih) : 0; const r = Math.min(4, bw / 2, bh);
          const y0 = m.t + ih; const y1 = y0 - bh;
          return (
            <g key={d.y}>
              {hot === i && <rect x={m.l + i * step} y={m.t} width={step} height={ih} fill="var(--raised)" opacity={0.7} />}
              {bh > 0 && <path d={`M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 + r}V${y0}Z`} fill={color} opacity={hot == null || hot === i ? 0.92 : 0.45} />}
              <rect x={m.l + i * step} y={m.t} width={step} height={ih} fill="transparent" onPointerEnter={() => setHot(i)} onPointerDown={() => setHot(i)} />
              {tickText(i) && <text x={m.l + i * step + step / 2} y={height - 7} textAnchor="middle" fontSize={11} fill="var(--faint)" className="tabular-nums">{tickText(i)}</text>}
            </g>
          );
        })}
      </svg>
      {h && hot != null && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1 text-xs text-ink shadow-e2"
          style={{ left: `${Math.min(88, Math.max(12, ((m.l + hot * step + step / 2) / W) * 100))}%`, top: Math.max(26, y(h.n) - 4) }}>
          <span className="font-semibold tabular-nums">{nf(h.n)}</span> <span className="text-muted">{unit} · {h.y}</span>
        </div>
      )}
      <span id={live} aria-live="polite" className="sr-only">{h ? `${h.y}: ${nf(h.n)} ${unit}` : ""}</span>
    </div>
  );
}

export interface BarRow { key: string; label: ReactNode; value: number; href?: string; color?: string; note?: string }
/** Ranked horizontal bars with the value written beside each one (doubles as the table view). */
export function HBars({ rows, unit, max, format = nf }: { rows: BarRow[]; unit?: string; max?: number; format?: (n: number) => string }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-1.5">
      {rows.map((r, i) => {
        const body = (
          <>
            <span className="line-clamp-2 min-w-0 break-words text-sm leading-snug text-ink group-hover:text-accent">{r.label}</span>
            <span className="relative h-2 overflow-hidden rounded-r-[4px] bg-raised">
              <span className="absolute inset-y-0 left-0 rounded-r-[4px]" style={{ width: `${Math.max(1.5, (r.value / top) * 100)}%`, background: r.color ?? "var(--accent)" }} />
            </span>
            <span className="text-right text-sm tabular-nums text-muted">{format(r.value)}</span>
          </>
        );
        const cls = cn("group grid grid-cols-[minmax(0,9.5rem)_1fr_4.5rem] items-center gap-3 rounded-lg px-1 py-0.5 sm:grid-cols-[minmax(0,13rem)_1fr_4.5rem]", r.href && "max-sm:min-h-11");
        const title = `${typeof r.label === "string" ? r.label : r.key}: ${format(r.value)}${unit ? ` ${unit}` : ""}${r.note ? ` · ${r.note}` : ""}`;
        return <li key={`${r.key}-${i}`}>{r.href ? <Link to={r.href} title={title} className={cn(cls, "hover:bg-raised/60")}>{body}</Link> : <div title={title} className={cls}>{body}</div>}</li>;
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ concept search */
function SearchLoader({ onRows, onFail }: { onRows: (r: ConceptSearchRow[]) => void; onFail: () => void }) {
  const q = useConceptSearch();
  useEffect(() => { if (q.data) onRows(q.data); }, [q.data, onRows]);
  useEffect(() => { if (q.isError) onFail(); }, [q.isError, onFail]);
  return null;
}
/** Instant concept lookup. Diacritics, the common English spellings of Sanskrit names ("Krishna", "Shiva", "Vrindavan")
    and Devanagari are read alike, and the entry whose name was typed comes first, the most mentioned of that name before
    its smaller namesakes (./search.ts). Without `rows` it loads kg/concepts/search.json on first focus.
    `label` names the field for assistive technology — the placeholder is only a hint; `shortPlaceholder` is the hint on a
    phone, where the long one is cut off. */
export function ConceptSearch({ rows: given, onPick, placeholder = "Search concepts…", shortPlaceholder, label, className, limit = 10 }: {
  rows?: ConceptSearchRow[]; onPick: (row: ConceptSearchRow) => void; placeholder?: string; shortPlaceholder?: string; label?: string; className?: string; limit?: number;
}) {
  const [q, setQ] = useState("");
  const [armed, setArmed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState<ConceptSearchRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const listId = useId();
  const narrow = useMedia("(max-width: 639px)");
  const rows = given ?? loaded;
  const prepared = useMemo(() => (rows ? prepare(rows) : null), [rows]);
  const found: Found = useMemo(() => (prepared ? searchConcepts(prepared, q, limit) : { hits: [], guess: false }), [q, prepared, limit]);
  const results = found.hits;
  // a guess ("nearest names") is never chosen by Enter alone: nothing is marked until the reader moves down to one
  useEffect(() => setActive(found.guess ? -1 : 0), [q, found.guess]);
  const pick = (r: ConceptSearchRow) => { onPick(r); setQ(""); setOpen(false); };
  const show = open && q.trim().length > 0;
  const hint = narrow && shortPlaceholder ? shortPlaceholder : placeholder;
  return (
    <div className={cn("relative", className)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      {armed && !given && <SearchLoader onRows={setLoaded} onFail={fail} />}
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input type="search" role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list" aria-label={label ?? placeholder}
        aria-activedescendant={show && results[active] ? `${listId}-${active}` : undefined}
        value={q} placeholder={hint} autoComplete="off" spellCheck={false}
        onFocus={() => { setArmed(true); setOpen(true); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(results.length - 1, a + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === "Enter" && show && results[active]) { e.preventDefault(); pick(results[active].r); }
          else if (e.key === "Escape") { setOpen(false); }
        }}
        className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-faint focus:border-accent" />
      {show && (
        <ul id={listId} role="listbox" aria-label="Matching concepts" className="scrollbar-thin absolute inset-x-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-e3">
          {found.guess && results.length > 0 && <li role="presentation" className="px-3 pb-1 pt-2 text-xs text-muted">No concept is named like that. Nearest names:</li>}
          {results.map((h, i) => {
            const r = h.r;
            const more = h.via ? `also called ${h.via}` : h.twin ? (h.twin.first ? `most mentioned of ${nf(h.twin.of)} entries with this name` : "another entry with this name") : null;
            return (
              <li key={r[0]} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                onPointerEnter={() => setActive(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(r)}
                className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm text-ink max-sm:min-h-11", i === active && "bg-raised")}>
                <span className="min-w-0">
                  <span className="block truncate">{r[1]} <span className="text-xs text-faint">· {human(r[2])}</span></span>
                  {more && <span className="block truncate text-xs text-muted">{more}</span>}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted" title="mentions">{nf(r[3])}</span>
              </li>
            );
          })}
          {!results.length && <li role="presentation" className="px-3 py-3 text-sm text-muted">{failed ? "The concept index is still being prepared." : !rows ? "Loading the concept index…" : "No concept is named like that. Try another spelling, or one word of the name."}</li>}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ identity marks (hue + shape)
   The galaxy is a scatter of thousands of marks, so identity is a composite of two channels: one of the three
   validated hues (or the neutral) AND a shape. See the encoding in panel/kgview.ts. */
export const SHAPES: MarkShape[] = ["circle", "diamond", "triangle", "square"];
/** css: the token to use in the DOM (legend, chips); color: the same resolved for canvas work. */
export interface Mark { css: string; color: string; shape: MarkShape }
/** Resolve one of the tokens used by the encoding (var(--chart-1…3), var(--muted)) to this theme's colour. */
export function palColor(pal: Pal, css: string): string {
  const m = /^var\(--chart-([123])\)$/.exec(css);
  if (m) return pal.cat[Number(m[1]) - 1];
  return css === "var(--muted)" ? pal.muted : css === "var(--faint)" ? pal.faint : css;
}
/** Neutral "starlight" shared by every category beyond the hued ones. */
export const otherMark = (pal: Pal): Mark => ({ css: "var(--muted)", color: pal.muted, shape: "circle" });
/** The mark of a concept's kind: the family's hue and shape (fixed — it follows the kind, never a filter or a rank). */
export function familyMark(type: string | null | undefined, pal: Pal): Mark {
  const f = conceptFamily(type);
  return { css: f.css, color: palColor(pal, f.css), shape: f.shape };
}
/** Marks for a ranked list of categories (the domains): the nine largest get a hue × shape pair of their own, in a
    fixed order — hue 1·2·3 as circles, then as diamonds, then as triangles; everything after shares the neutral. */
export const RANKED_MARKS = 9;
export function rankMarks(keysByFrequency: string[], pal: Pal): Map<string, Mark> {
  const m = new Map<string, Mark>();
  keysByFrequency.forEach((k, i) => m.set(k, i < RANKED_MARKS ? { css: `var(--chart-${(i % 3) + 1})`, color: pal.cat[i % 3], shape: SHAPES[Math.floor(i / 3)] } : otherMark(pal)));
  return m;
}
export function useMedia(query: string) {
  const [on, setOn] = useState(() => (typeof window !== "undefined" ? window.matchMedia(query).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(query); const f = () => setOn(mq.matches);
    f(); mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [query]);
  return on;
}

/* A card that is a link: the shared .card with its hover lift (R5). `pill` is the small inline link in the same family. */
export const tile = "card card-hover focus-visible:border-accent";
export const pill = "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink transition-colors hover:border-accent hover:text-accent focus-visible:border-accent sm:min-h-0";   // 44 px on a phone (R12); the site's focus ring is kept

/* ------------------------------------------------------------------ the words of the source (U2, step 1)
   A statement of the extraction carries the passage of the text it rests on (KgPassage: [where, words, speaker?]): the
   words exactly as the text has them, found by program. They are set as what they are — a quotation in the reading face,
   at the reading size the reader chose (--reading-scale: finding A9a-06) — with the speaker named whenever the words are
   not Śrīla Prabhupāda's, and their place in the text, which is a link there. An AI-written statement is never set so. */
export const VERSE_CHIP = "inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-ink no-underline hover:border-accent hover:text-accent max-sm:min-h-11 max-sm:px-3";
/** A usable passage from a digest field, or nothing (a digest written before 6 Dec 2026 has none; a field may be malformed). */
export function readPassage(at: unknown): Passage | undefined { return passageAt([at], 0); }
/** Where in its text a passage stands, in words: "purport, paragraph 2" · "part 3, turn 12" · "passage 4" · "postscript". */
export function passageWhere(kind: KgKind, part: number | null, where: string): string {
  if (kind === "b") return part ? `passage ${part}` : "";
  if (kind === "l") return [part != null ? `part ${part}` : "", passagePlace(kind, where)].filter(Boolean).join(", ");
  return passagePlace(kind, where);
}
/** The address of the passage: a purport paragraph opens at itself (#p2, marked by the verse page); else the text's own link. */
export function passageLink(info: SrcInfo, where: string): string {
  const m = info.kind === "v" ? where.match(/^p(\d+)$/) : null;
  if (info.kind === "t" && /^(?:b[1-9]\d*|ps)$/.test(where)) return `${info.href}#${where}`;   // the letter page marks the file's paragraph / postscript (letters-people)
  return m && Number(m[1]) > 0 ? `${info.href}#p${Number(m[1])}` : info.href;
}
const langOfWords = (where: string, words: string) => (/[ऀ-ॿ]/.test(words) ? "sa" : /[ঀ-৿]/.test(words) ? "bn" : where === "v" ? "sa-Latn" : undefined);
export function SourceWords({ at, info, part, label, className }: { at: Passage; info: SrcInfo; part: number | null; label: string; className?: string }) {
  const who = at.speaker ? (at.speaker === "?" ? "Speaker not recorded" : at.speaker) : null;
  const place = passageWhere(info.kind, part, at.where);
  return (
    <figure data-source-words className={cn("min-w-0", className)}>
      <div className="label">{label}</div>
      <blockquote lang={langOfWords(at.where, at.words)} className="mt-1 border-l-2 border-accent/45 pl-3 font-serif leading-relaxed text-ink text-pretty"
        style={{ fontSize: "calc(1rem * var(--reading-scale, 1))" }}>
        {who && <span data-speaker className="mr-1.5 font-sans text-xs font-semibold text-muted">{who}:</span>}{at.words}
      </blockquote>
      <figcaption className="mt-1 pl-3 text-xs text-muted">
        <Link to={passageLink(info, at.where)} className="inline-flex items-center gap-1 hover:text-accent hover:underline max-sm:min-h-11">
          — {info.label}{place ? `, ${place}` : ""}<ArrowUpRight aria-hidden className="size-3 shrink-0" />
        </Link>
        {who && <span className="block">The words of {who === "Speaker not recorded" ? "a speaker the transcript does not name" : who} — not Śrīla Prabhupāda’s.</span>}
      </figcaption>
    </figure>
  );
}
/** The extraction's confidence in one statement, as a bar and a figure. */
export function Confidence({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <span className="inline-flex items-center gap-2" title="How confident the extraction is that the source says this">
      <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-raised" aria-hidden><span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${v}%` }} /></span>
      <span><span className="tabular-nums text-ink">{v}%</span> extraction confidence</span>
    </span>
  );
}
/** The text a statement comes from: its kind, its name (a link) and when and where it was spoken or written. */
export function SourceLink({ info }: { info: SrcInfo }) {
  const K = KIND[info.kind];
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1.5 text-faint"><span className={cn("size-2 rounded-full", K.dot)} />{K.one}</span>
      {info.kind === "v" && <VerseRef id={info.id} className={VERSE_CHIP}>{info.label}</VerseRef>}
      <Link to={info.href} className="inline-flex min-w-0 items-center gap-1 font-medium text-ink hover:text-accent max-sm:min-h-11">
        <span className="truncate">{info.kind === "v" ? "Open the verse" : info.label}</span><ArrowUpRight className="size-3.5 shrink-0" />
      </Link>
      {info.kind !== "v" && info.sub && <span className="text-faint">{info.sub}</span>}
    </span>
  );
}
/** An item's own authority code (where it differs from its text's) as a small mark, its meaning in the title. */
export function TierMark({ code }: { code: string }) {
  const t = tierNote(code);
  return (
    <span title={t.long} className={cn("label rounded-md border px-1.5 py-px", t.his ? "border-line bg-raised text-muted" : "border-warn/45 bg-warn/10 text-warn")}>
      {t.short}<span className="sr-only"> — {t.long}</span>
    </span>
  );
}
