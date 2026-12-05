/* Figures of "Themes over time", all computed from kg/timeline.json (nothing is hard-coded).
   The measure is the SHARE: of the talk segments (or letters) of a year, the part that mentions a concept. A year with
   fewer than MIN_PARTS segments or letters gets no share — it is shown as a gap, never as a figure. */
import type { KgTimeline } from "@/lib/kg";
import { fold } from "@/lib/refs";

export type Kind = "l" | "t";
export const KINDS: { k: Kind; label: string; one: string; many: string; color: string }[] = [
  { k: "l", label: "Talks", one: "talk segment", many: "talk segments", color: "var(--c-lectures)" },
  { k: "t", label: "Letters", one: "letter", many: "letters", color: "var(--c-letters)" },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.k, k])) as Record<Kind, (typeof KINDS)[number]>;
export const MIN_PARTS = 20;
/** The talks begin in 1966; the letters go back further, but no earlier year has MIN_PARTS of them. */
export const TALKS_BEGIN = 1966;
export const MAX_LINES = 5;

export type Concept = KgTimeline["concepts"][number];
export type Theme = KgTimeline["domains"][number];

/** Index of a year in the file's `years` (every series is aligned to it); -1 if the file does not hold it. */
export const yearAt = (tl: KgTimeline, year: number) => tl.years.indexOf(year);
/** The first index to draw: 1966 by default, the first year of the file with `whole`. */
export const firstIndex = (tl: KgTimeline, whole: boolean) => (whole ? 0 : Math.max(0, yearAt(tl, TALKS_BEGIN)));

/** Share of a year's segments or letters, or null when that year has too few of them for a share to mean anything. */
export const shareAt = (series: number[], parts: number[], i: number): number | null => (parts[i] >= MIN_PARTS ? series[i] / parts[i] : null);

/** Share over several years taken together (mentions summed over segments summed), or null without enough parts. */
export function pooled(series: number[], parts: number[], idx: number[]): { n: number; of: number; share: number | null } {
  let n = 0, of = 0;
  for (const i of idx) { n += series[i] ?? 0; of += parts[i] ?? 0; }
  return { n, of, share: of >= MIN_PARTS ? n / of : null };
}

/* ------------------------------------------------------------------ names recorded under several entries */
const HONORIFICS = new Set(["the", "of", "a", "an", "and", "sri", "srila", "srimati", "lord", "supreme"]);
/** A name without word order, case, diacritics and honorifics: "Śrī Caitanya Mahāprabhu" and "Caitanya Mahāprabhu" give the same key. */
export const nameKey = (label: string) => [...new Set(fold(label).split(/[^a-z0-9]+/).filter((w) => w && !HONORIFICS.has(w)))].sort().join(" ");
const twinCache = new WeakMap<KgTimeline, Map<string, Concept[]>>();
/** The entries of the list that carry the same name as `c` (itself included). The digest does not merge them. */
export function sameName(tl: KgTimeline, c: Concept): Concept[] {
  let groups = twinCache.get(tl);
  if (!groups) {
    groups = new Map();
    for (const x of tl.concepts) { const k = nameKey(x.label); const g = groups.get(k); if (g) g.push(x); else groups.set(k, [x]); }
    twinCache.set(tl, groups);
  }
  return groups.get(nameKey(c.label)) ?? [c];
}

/* ------------------------------------------------------------------ what changed */
export const EARLY = [1968, 1969, 1970], LATE = [1975, 1976, 1977];
export const MIN_MENTIONS = 30;
export interface Change { c: Concept; early: number; late: number; delta: number; /** yearly shares from the first early year to the last late year */ spark: (number | null)[] }
export interface Changes { rising: Change[]; falling: Change[]; steady: Change[]; considered: number; leftOutTwins: number; ok: boolean }

/** Three ranked lists from the shares: the pooled share of 1968–1970 against that of 1975–1977.
    Left out: entries with fewer than MIN_MENTIONS mentions in the two periods together, and entries whose name is also
    recorded under another entry at least a quarter their size (their curve may only show which name the extraction chose). */
export function changesOf(tl: KgTimeline, kind: Kind, n = 6): Changes {
  const e = EARLY.map((y) => yearAt(tl, y)), l = LATE.map((y) => yearAt(tl, y));
  const parts = tl.parts[kind];
  const empty: Changes = { rising: [], falling: [], steady: [], considered: 0, leftOutTwins: 0, ok: false };
  if ([...e, ...l].some((i) => i < 0)) return empty;
  const from = e[0], to = l[l.length - 1];
  const rows: Change[] = [];
  let twins = 0;
  for (const c of tl.concepts) {
    const a = pooled(c[kind], parts, e), b = pooled(c[kind], parts, l);
    if (a.share == null || b.share == null || a.n + b.n < MIN_MENTIONS) continue;
    if (sameName(tl, c).some((o) => o !== c && o.n >= c.n * 0.25)) { twins++; continue; }
    const spark: (number | null)[] = [];
    for (let i = from; i <= to; i++) spark.push(shareAt(c[kind], parts, i));
    rows.push({ c, early: a.share, late: b.share, delta: b.share - a.share, spark });
  }
  const byDelta = [...rows].sort((x, y) => y.delta - x.delta);
  const moved = (r: Change) => (r.early > 0 ? Math.abs(r.delta) / r.early : Infinity);
  return {
    rising: byDelta.filter((r) => r.delta > 0).slice(0, n),
    falling: byDelta.filter((r) => r.delta < 0).reverse().slice(0, n),
    steady: rows.filter((r) => moved(r) < 0.1).sort((x, y) => y.early + y.late - (x.early + x.late)).slice(0, n),
    considered: rows.length, leftOutTwins: twins, ok: true,
  };
}

/* ------------------------------------------------------------------ the comparison's opening set */
/** Chosen after looking at the data, to show the two sources pulling apart: book distribution climbs in the letters and
    then in the talks, saṅkīrtana recedes from the letters, Deity worship peaks in the letters of 1970, the gurukula
    appears from 1972, and the transmigration of the soul fills the talks while the letters hardly mention it.
    Each of the five is recorded under one entry only (no second entry carries the same name). */
const OPENING = ["Concept_BookDistribution", "Concept_Sankirtana", "Concept_DeityWorship", "Concept_Gurukula", "Concept_Transmigration"];
export function openingSet(tl: KgTimeline): string[] {
  const have = new Set(tl.concepts.map((c) => c.id));
  const set = OPENING.filter((id) => have.has(id));
  if (set.length >= 3) return set;
  // a digest without those entries: the strongest movers of the letters and the talks instead
  const t = changesOf(tl, "t", 2), l = changesOf(tl, "l", 2);
  return [...new Set([...t.rising, ...t.falling, ...l.rising].map((r) => r.c.id))].slice(0, MAX_LINES);
}

/* ------------------------------------------------------------------ URL state */
export type Measure = "share" | "count";
export interface View {
  /** the lines of the comparison by slot (a slot keeps its colour and shape; null = freed) */ ids: (string | null)[];
  measure: Measure; whole: boolean; table: boolean; changed: Kind; themesTable: boolean; themesKind: Kind; heat: Kind; heatFigures: boolean;
}
const kindOf = (v: string | null): Kind => (v === "t" ? "t" : "l");
export function readView(sp: URLSearchParams, tl: KgTimeline): View {
  const have = new Set(tl.concepts.map((c) => c.id));
  const c = sp.get("c");
  const seen = new Set<string>();
  const ids = c == null ? openingSet(tl) : c.split(",").slice(0, MAX_LINES).map((id) => (id && have.has(id) && !seen.has(id) ? (seen.add(id), id) : null));
  while (ids.length && ids[ids.length - 1] == null) ids.pop();
  return {
    ids, measure: sp.get("m") === "count" ? "count" : "share", whole: sp.get("from") === String(tl.years[0]) && tl.years[0] < TALKS_BEGIN,
    table: sp.get("view") === "table", changed: kindOf(sp.get("in")), themesTable: sp.get("themes") === "table", themesKind: kindOf(sp.get("tk")),
    heat: kindOf(sp.get("heat")), heatFigures: sp.get("hv") === "figures",
  };
}
/** The `c` parameter for a set of lines; null (no parameter) when it is the opening set. */
export function writeIds(ids: (string | null)[], tl: KgTimeline): string | null {
  const trimmed = [...ids];
  while (trimmed.length && trimmed[trimmed.length - 1] == null) trimmed.pop();
  const s = trimmed.map((x) => x ?? "").join(",");
  return s === openingSet(tl).join(",") ? null : s;
}
export function addLine(ids: (string | null)[], id: string): (string | null)[] | null {
  if (ids.includes(id)) return ids;
  const free = ids.indexOf(null);
  if (free >= 0) { const n = [...ids]; n[free] = id; return n; }
  return ids.length < MAX_LINES ? [...ids, id] : null;
}
export const dropLine = (ids: (string | null)[], id: string) => ids.map((x) => (x === id ? null : x));

/* ------------------------------------------------------------------ small helpers */
/** A round maximum for an axis that starts at zero: 0.187 -> 0.2, 0.065 -> 0.08, 437 -> 500. */
export function niceTop(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), f = v / p;
  return (f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10) * p;
}
export const shortYear = (y: number) => `’${String(y).slice(2)}`;
/** Runs of consecutive indexes (inclusive) where `test` holds. */
export function runs(n: number, test: (i: number) => boolean): [number, number][] {
  const out: [number, number][] = [];
  let start = -1;
  for (let i = 0; i <= n; i++) {
    const ok = i < n && test(i);
    if (ok && start < 0) start = i;
    if (!ok && start >= 0) { out.push([start, i - 1]); start = -1; }
  }
  return out;
}
