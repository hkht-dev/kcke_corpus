/* Shared pieces of the knowledge atlas (hub, galaxy, concept, domain, review pages): theme palette for
   canvas/SVG work, colour assignment, plain-word labels, links back to the source texts, the
   "being prepared" state, a size hook, two small charts and the instant concept search box. */
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Search, Telescope } from "lucide-react";
import { cn } from "@/lib/cn";
import { nf } from "@/components/ui";
import { useBooks, useLectureMap, useLetterMap } from "@/lib/data";
import { BOOK_TITLES, fmtDate, fold, to, verseLabel } from "@/lib/refs";
import { kgTo, useConceptSearch, type ConceptSearchRow, type KgKind, type KgSrc } from "@/lib/kg";

/* ------------------------------------------------------------------ palette */
export interface Pal {
  dark: boolean;
  bg: string; surface: string; raised: string; ink: string; muted: string; faint: string; line: string;
  accent: string; accentSoft: string;
  verses: string; lectures: string; letters: string; books: string; convo: string;
  /** identity hues for the galaxy, in a fixed order (never cycled — the tail folds into "Other") */
  cat: string[];
}
// blue, orange, aqua: the three slots of the validated categorical palette that stay distinguishable in a
// scatter (every pair on screen at once) for normal and colour-deficient vision, in both modes.
const CAT_LIGHT = ["#257de0", "#f47230", "#00b894"];
const CAT_DARK = ["#338ced", "#e76624", "#00a888"];

function readPal(): Pal {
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
    cat: dark ? CAT_DARK : CAT_LIGHT,
  };
}
/** Theme colours for canvas work; re-read whenever the theme class on <html> changes. */
export function usePal(): Pal {
  const [p, setP] = useState<Pal>(readPal);
  useEffect(() => {
    const read = () => setP((old) => { const n = readPal(); return old.dark === n.dark && old.bg === n.bg && old.ink === n.ink && old.accent === n.accent ? old : n; });
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return p;
}

/* ------------------------------------------------------------------ words */
/** "theological_entity" -> "Theological entity" */
export function human(s: string | null | undefined): string {
  const t = (s ?? "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return t ? (t[0].toUpperCase() + t.slice(1)).replace(/\bai\b/gi, "AI") : "Unspecified";
}
/** Relationship type in plain words: LEADS_TO -> "leads to". The data carries no direction for a pair of concepts,
    so these words are always shown as the name of the link ("linked by …"), never as a sentence "A … B". */
export const relWords = (rel: string | null | undefined) => (!rel || rel === "CO" ? "mentioned together" : rel.replace(/_+/g, " ").trim().toLowerCase());
/** How two concepts are tied, phrased without implying which way the relation runs. */
export const relPhrase = (rel: string | null | undefined) => (!rel || rel === "CO" ? "often mentioned together" : `linked by “${relWords(rel)}”`);

export const KIND_ORDER: KgKind[] = ["v", "l", "t", "b"];
/** many: the collection ("mentions in …"); units: what one source unit of that kind is */
export const KIND: Record<KgKind, { one: string; many: string; units: string; css: string; dot: string }> = {
  v: { one: "Verse", many: "Verses", units: "Verses", css: "var(--c-verses)", dot: "bg-verses" },
  l: { one: "Talk", many: "Talks", units: "Talks", css: "var(--c-lectures)", dot: "bg-lectures" },
  t: { one: "Letter", many: "Letters", units: "Letters", css: "var(--c-letters)", dot: "bg-letters" },
  b: { one: "Book chapter", many: "Books", units: "Book chapters", css: "var(--c-books)", dot: "bg-books" },
};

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
    const code = ch?.code ?? (id.includes("_CH") ? id.split("_CH")[0] : id.split("_")[0]);
    return { kind, id, href: to.proseChapter(code, id), label: ch ? ch.title || (ch.n != null ? `Chapter ${ch.n}` : prettyId(id)) : prettyId(id), sub: ch?.book ?? code };
  }, [lm, tm, chapters]);
}

/* ------------------------------------------------------------------ states */
/** Friendly empty state for a knowledge file that is not there (yet). */
export function KgPreparing({ what = "This part of the map", className }: { what?: string; className?: string }) {
  return (
    <div role="status" className={cn("card flex flex-col items-center gap-3 px-6 py-14 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent"><Telescope className="size-6" /></span>
      <h2 className="font-display text-2xl font-semibold text-ink">The knowledge layer is being prepared</h2>
      <p className="max-w-md text-sm text-muted">{what} is not available yet. The concepts, claims and connections are still being distilled from the source texts — please look in again shortly.</p>
      <div className="mt-1 flex flex-wrap justify-center gap-2 text-sm">
        <Link to={kgTo.hub()} className="rounded-full border border-line bg-surface px-4 py-1.5 text-ink hover:border-accent">Knowledge hub</Link>
        <Link to={to.library()} className="rounded-full border border-line bg-surface px-4 py-1.5 text-ink hover:border-accent">Read the books</Link>
      </div>
    </div>
  );
}
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("animate-pulse rounded-xl bg-raised", className)} />;

export function Section({ title, hint, children, className, id }: { title: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("mt-10", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h2>
        {hint && <div className="text-sm text-muted">{hint}</div>}
      </div>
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
const short = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n));

/** Vertical bars over the years (one series, so the title names it — no legend). Hover or focus a bar for the exact figure. */
export function YearChart({ data, unit = "mentions", color = "var(--accent)", height = 220, label }: { data: Record<string, number>; unit?: string; color?: string; height?: number; label: string }) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const [hot, setHot] = useState<number | null>(null);
  const { years, undated, max } = useMemo(() => {
    const dated = Object.entries(data).filter(([y]) => /^\d{4}$/.test(y)).map(([y, n]) => [Number(y), n] as const);
    const und = Object.entries(data).filter(([y]) => !/^\d{4}$/.test(y)).reduce((s, [, n]) => s + n, 0);
    if (!dated.length) return { years: [] as { y: number; n: number }[], undated: und, max: 0 };
    const by = new Map(dated); const lo = Math.min(...by.keys()); const hi = Math.max(...by.keys());
    const ys: { y: number; n: number }[] = [];
    for (let y = lo; y <= hi; y++) ys.push({ y, n: by.get(y) ?? 0 });
    return { years: ys, undated: und, max: Math.max(...ys.map((d) => d.n)) };
  }, [data]);
  if (!years.length) return <p className="py-8 text-center text-sm text-muted">No dated {unit} yet{undated ? ` (${nf(undated)} undated)` : ""}.</p>;
  const m = { l: 38, r: 6, t: 12, b: 24 };
  const W = Math.max(w, 240); const iw = W - m.l - m.r; const ih = height - m.t - m.b;
  const top = niceMax(max); const step = iw / years.length; const bw = Math.max(1.5, Math.min(26, step - 2));
  const y = (n: number) => m.t + ih - (n / top) * ih;
  const every = years.length > 24 ? 5 : years.length > 12 ? 2 : 1;
  const h = hot != null ? years[hot] : null;
  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHot(null)}>
      <svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label={`${label}: ${years.filter((d) => d.n).map((d) => `${d.y} ${d.n}`).join(", ")}`}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={m.l} x2={W - m.r} y1={y(top * f)} y2={y(top * f)} stroke="var(--line)" strokeWidth={1} strokeDasharray={f ? "2 4" : undefined} />
            <text x={m.l - 6} y={y(top * f)} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--faint)" className="tabular-nums">{short(Math.round(top * f))}</text>
          </g>
        ))}
        {years.map((d, i) => {
          const x = m.l + i * step + (step - bw) / 2; const bh = d.n ? Math.max(2, (d.n / top) * ih) : 0; const r = Math.min(4, bw / 2, bh);
          const y0 = m.t + ih; const y1 = y0 - bh;
          return (
            <g key={d.y}>
              {bh > 0 && <path d={`M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 + r}V${y0}Z`} fill={color} opacity={hot == null || hot === i ? 0.92 : 0.45} />}
              <rect x={m.l + i * step} y={m.t} width={step} height={ih} fill="transparent" tabIndex={d.n ? 0 : -1} aria-label={`${d.y}: ${nf(d.n)} ${unit}`}
                onPointerEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)} className="outline-none" />
              {(d.y % every === 0 || i === 0) && <text x={m.l + i * step + step / 2} y={height - 7} textAnchor="middle" fontSize={10} fill="var(--faint)" className="tabular-nums">{every > 1 && i !== 0 ? `’${String(d.y).slice(2)}` : d.y}</text>}
            </g>
          );
        })}
      </svg>
      {h && hot != null && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-raised px-2.5 py-1 text-xs text-ink shadow-lg"
          style={{ left: `${((m.l + hot * step + step / 2) / W) * 100}%`, top: Math.max(26, y(h.n) - 4) }}>
          <span className="font-semibold tabular-nums">{nf(h.n)}</span> <span className="text-muted">{unit} · {h.y}</span>
        </div>
      )}
      {undated > 0 && <p className="mt-1 text-xs text-faint">Plus {nf(undated)} in undated sources.</p>}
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
            <span className="min-w-0 truncate text-sm text-ink group-hover:text-accent">{r.label}</span>
            <span className="relative h-2 overflow-hidden rounded-r-[4px] bg-raised">
              <span className="absolute inset-y-0 left-0 rounded-r-[4px]" style={{ width: `${Math.max(1.5, (r.value / top) * 100)}%`, background: r.color ?? "var(--accent)" }} />
            </span>
            <span className="text-right text-sm tabular-nums text-muted">{format(r.value)}</span>
          </>
        );
        const cls = "group grid grid-cols-[minmax(0,9.5rem)_1fr_4.5rem] items-center gap-3 rounded-lg px-1 py-0.5 sm:grid-cols-[minmax(0,13rem)_1fr_4.5rem]";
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
/** Instant, diacritic-insensitive concept lookup. Without `rows` it loads kg/concepts/search.json on first focus. */
export function ConceptSearch({ rows: given, onPick, placeholder = "Search concepts…", className, limit = 10 }: { rows?: ConceptSearchRow[]; onPick: (row: ConceptSearchRow) => void; placeholder?: string; className?: string; limit?: number }) {
  const [q, setQ] = useState("");
  const [armed, setArmed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState<ConceptSearchRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const listId = useId();
  const rows = given ?? loaded;
  // most-mentioned first, so the scan below can stop as soon as it has enough matches
  const prepared = useMemo(() => rows && [...rows].sort((a, b) => b[3] - a[3]).map((r) => ({ r, f: fold(r[1]) })), [rows]);
  const results = useMemo(() => {
    const s = fold(q.trim());
    if (!s || !prepared) return [];
    const starts: ConceptSearchRow[] = []; const words: ConceptSearchRow[] = []; const inner: ConceptSearchRow[] = [];
    for (const { r, f } of prepared) {
      const at = f.indexOf(s);
      if (at < 0) continue;
      if (at === 0) { if (f.length === s.length) starts.unshift(r); else starts.push(r); }
      else if (/[\s\-(’']/.test(f[at - 1])) { if (words.length < limit) words.push(r); }
      else if (inner.length < limit) inner.push(r);
      if (starts.length >= limit + 1) break;
    }
    return [...starts, ...words, ...inner].slice(0, limit);
  }, [q, prepared, limit]);
  useEffect(() => setActive(0), [q]);
  const pick = (r: ConceptSearchRow) => { onPick(r); setQ(""); setOpen(false); };
  const show = open && q.trim().length > 0;
  return (
    <div className={cn("relative", className)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      {armed && !given && <SearchLoader onRows={setLoaded} onFail={fail} />}
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input type="search" role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list" aria-label={placeholder}
        aria-activedescendant={show && results[active] ? `${listId}-${active}` : undefined}
        value={q} placeholder={placeholder} autoComplete="off" spellCheck={false}
        onFocus={() => { setArmed(true); setOpen(true); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(results.length - 1, a + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === "Enter" && show && results[active]) { e.preventDefault(); pick(results[active]); }
          else if (e.key === "Escape") { setOpen(false); }
        }}
        className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink outline-none placeholder:text-faint focus:border-accent" />
      {show && (
        <ul id={listId} role="listbox" aria-label="Matching concepts" className="scrollbar-thin absolute inset-x-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-2xl">
          {results.map((r, i) => (
            <li key={r[0]} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onPointerEnter={() => setActive(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(r)}
              className={cn("flex cursor-pointer items-baseline justify-between gap-3 rounded-xl px-3 py-2 text-sm", i === active ? "bg-raised text-ink" : "text-ink")}>
              <span className="min-w-0 truncate">{r[1]} <span className="text-xs text-faint">· {human(r[2])}</span></span>
              <span className="shrink-0 text-xs tabular-nums text-muted">{nf(r[3])}</span>
            </li>
          ))}
          {!results.length && <li className="px-3 py-3 text-sm text-muted">{failed ? "The concept index is still being prepared." : !rows ? "Loading the concept index…" : "No concept matches that spelling."}</li>}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ identity colours */
/** Neutral "starlight" shared by every category beyond the hued ones. */
export const otherColor = (pal: Pal) => pal.muted;
/** The most frequent categories get the validated hues (fixed order, colour follows the category — not the filter); the rest share the neutral. */
export function identityColors(keysByFrequency: string[], pal: Pal): Map<string, string> {
  const m = new Map<string, string>();
  keysByFrequency.forEach((k, i) => m.set(k, i < pal.cat.length ? pal.cat[i] : otherColor(pal)));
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

/* .card / .chip in index.css are unlayered and therefore beat Tailwind utilities (hover colours, padding…);
   the interactive variants are spelled out with utilities instead. */
export const tile = "rounded-2xl border border-line bg-surface outline-none transition-colors hover:border-accent/60 focus-visible:border-accent";
export const pill = "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink outline-none transition-colors hover:border-accent hover:text-accent focus-visible:border-accent";
