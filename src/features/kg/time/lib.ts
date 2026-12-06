/* Figures of "Themes over time", all computed from kg/timeline.json (nothing is hard-coded but the two opening sets).
   The measure is the SHARE of a year's text: of the talk segments (or the letters) of that year, the part that mentions a
   concept or carries a subject-area tag. Raw counts would mostly show that more was recorded in 1972–1977.
   A year with fewer than MIN_PARTS segments or letters gets no share: it is drawn greyed and labelled, never as a figure. */
import type { KgTimeline } from "@/lib/kg";
import { fold } from "@/lib/refs";

export type Kind = "l" | "t";
export interface KindInfo { k: Kind; label: string; one: string; many: string; color: string }
export const KINDS: KindInfo[] = [
  { k: "l", label: "Talks", one: "talk segment", many: "talk segments", color: "var(--c-lectures)" },
  { k: "t", label: "Letters", one: "letter", many: "letters", color: "var(--c-letters)" },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.k, k])) as Record<Kind, KindInfo>;
/** The least number of segments or letters a year needs for a share (below it one mention moves the share by a point or more). */
export const MIN_PARTS = 100;
/** The recorded talks begin in 1966; the axis starts there for both sources (no earlier year holds MIN_PARTS letters). */
export const TALKS_BEGIN = 1966;
export const MAX_LINES = 5;
/** A subject area gets a chart of its own when this source has at least this many dated parts tagged with it (about 25 a year). */
export const MIN_AREA_PARTS = 300;
/** A concept enters the "rose / fell" lists with at least this many mentions in the two periods together. */
export const MIN_MENTIONS = 30;
/** A change smaller than this share of the earlier level counts as "held steady". */
export const STEADY = 0.1;

export type Concept = KgTimeline["concepts"][number];
export type Area = KgTimeline["domains"][number];
type Series = { l: number[]; t: number[] };

/* ------------------------------------------------------------------ the axis and the periods */
export interface Axis {
  /** indexes into the file's years (every series is aligned to them), from TALKS_BEGIN to the last year */ idx: number[];
  years: number[];
  /** the first three and the last three years of the axis, compared in the lists */ early: number[]; late: number[];
}
const axisCache = new WeakMap<KgTimeline, Axis>();
export function axisOf(tl: KgTimeline): Axis {
  let a = axisCache.get(tl);
  if (a) return a;
  const first = Math.max(0, tl.years.indexOf(TALKS_BEGIN));
  const idx = tl.years.map((_, i) => i).filter((i) => i >= first);
  a = { idx, years: idx.map((i) => tl.years[i]), early: idx.slice(0, 3), late: idx.slice(-3) };
  axisCache.set(tl, a);
  return a;
}
/** "1966–1968" for a run of year indexes. */
export const spanLabel = (tl: KgTimeline, idx: number[]) => (idx.length ? (idx.length === 1 ? String(tl.years[idx[0]]) : `${tl.years[idx[0]]}–${tl.years[idx[idx.length - 1]]}`) : "");
export const shortYear = (y: number) => `’${String(y).slice(2)}`;

/** Share of a year's segments or letters, or null when that year has too few of them for a share to mean anything. */
export const shareAt = (series: number[], parts: number[], i: number): number | null => (parts[i] >= MIN_PARTS ? series[i] / parts[i] : null);
export const thin = (tl: KgTimeline, kind: Kind, i: number) => tl.parts[kind][i] < MIN_PARTS;

/** How densely a year is tagged: the subject-area tags and the concept mentions its parts carry on average. A year far
    below the typical one (under 88 % of the median of the drawn years) is "thinly tagged" — its shares run lower partly
    for that reason, not only because the subject was spoken of less (review finding A5b-29: the talk segments of 1977
    carry 6.5 tags each, the other years 7.5 to 7.8). Read from the file, so a later extraction that evens it out
    removes the note by itself. */
export interface Density { year: number; tags: number; mentions: number }
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return !s.length ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function tagDensity(tl: KgTimeline, kind: Kind): { thin: Density[]; typical: { tags: number; mentions: number } } {
  const rows: Density[] = axisOf(tl).idx.filter((i) => !thin(tl, kind, i)).map((i) => {
    const p = tl.parts[kind][i];
    return { year: tl.years[i], tags: tl.domains.reduce((s, d) => s + (d[kind][i] ?? 0), 0) / p, mentions: (tl.mentions[kind][i] ?? 0) / p };
  });
  const typical = { tags: median(rows.map((r) => r.tags)), mentions: median(rows.map((r) => r.mentions)) };
  return { thin: rows.filter((r) => r.tags < typical.tags * 0.88), typical };
}

export interface Pool { n: number; of: number; share: number | null }
/** Share over several years taken together (mentions summed over parts summed), or null without enough parts. */
export function pooled(series: number[], parts: number[], idx: number[]): Pool {
  let n = 0, of = 0;
  for (const i of idx) { n += series[i] ?? 0; of += parts[i] ?? 0; }
  return { n, of, share: of >= MIN_PARTS ? n / of : null };
}

/* ------------------------------------------------------------------ one row of figures (an area or a concept) */
export interface Row<T> {
  item: T; early: Pool; late: Pool; delta: number;
  /** yearly shares along the axis (null: too few parts that year) */ shares: (number | null)[];
  /** the highest yearly share and its position on the axis */ peak: { at: number; share: number };
}
export type Trend = "rose" | "steady" | "fell";
export const trendOf = (r: Pick<Row<unknown>, "early" | "late" | "delta">): Trend =>
  Math.abs(r.delta) < STEADY * Math.max(r.early.share ?? 0, 1e-9) ? "steady" : r.delta > 0 ? "rose" : "fell";

function rowOf<T extends Series>(tl: KgTimeline, kind: Kind, item: T): Row<T> | null {
  const ax = axisOf(tl), parts = tl.parts[kind], s = item[kind];
  const early = pooled(s, parts, ax.early), late = pooled(s, parts, ax.late);
  if (early.share == null || late.share == null) return null;
  const shares = ax.idx.map((i) => shareAt(s, parts, i));
  let peak = { at: 0, share: -1 };
  shares.forEach((v, at) => { if (v != null && v > peak.share) peak = { at, share: v }; });
  return { item, early, late, delta: late.share - early.share, shares, peak: { at: peak.at, share: Math.max(0, peak.share) } };
}

/* ------------------------------------------------------------------ subject areas */
export interface Areas { rose: Row<Area>[]; steady: Row<Area>[]; fell: Row<Area>[]; few: Area[] }
const areaCache = new WeakMap<KgTimeline, Partial<Record<Kind, Areas>>>();
/** The subject areas of one source in three groups: those whose share rose from the first three years to the last three,
    those that held steady (a change under STEADY of the earlier level) and those that fell; each ranked by the size of
    the change. Areas with fewer than MIN_AREA_PARTS tagged parts are listed apart (`few`), without a chart. */
export function areasOf(tl: KgTimeline, kind: Kind): Areas {
  const hit = areaCache.get(tl)?.[kind];
  if (hit) return hit;
  const out: Areas = { rose: [], steady: [], fell: [], few: [] };
  for (const d of tl.domains) {
    const n = d[kind].reduce((a, b) => a + b, 0);
    const r = n >= MIN_AREA_PARTS ? rowOf(tl, kind, d) : null;
    if (!r) { out.few.push(d); continue; }
    out[trendOf(r)].push(r);
  }
  out.rose.sort((a, b) => b.delta - a.delta);
  out.fell.sort((a, b) => a.delta - b.delta);
  out.steady.sort((a, b) => (b.late.share ?? 0) - (a.late.share ?? 0));
  out.few.sort((a, b) => b[kind].reduce((x, y) => x + y, 0) - a[kind].reduce((x, y) => x + y, 0));
  areaCache.set(tl, { ...areaCache.get(tl), [kind]: out });
  return out;
}
export const partsTagged = (a: Area, kind: Kind) => a[kind].reduce((x, y) => x + y, 0);

/* ------------------------------------------------------------------ names recorded under several entries */
/** Words that do not tell one name from another: articles and the honorifics and titles the extraction adds or leaves out. */
const HONORIFICS = new Set(["the", "of", "a", "an", "and", "sri", "srila", "srimati", "lord", "supreme", "mahaprabhu", "maharaja", "maharaj", "prabhu", "gosvami", "goswami", "thakura"]);
/** A name without word order, case, diacritics and honorifics: "Śrī Caitanya Mahāprabhu" and "Lord Caitanya" give the same key.
    A name made of honorifics only keeps its own folded form, so that it is never grouped with every other such name. */
export function nameKey(label: string): string {
  const words = fold(label).split(/[^a-z0-9]+/).filter(Boolean);
  const kept = [...new Set(words.filter((w) => !HONORIFICS.has(w)))].sort();
  return kept.length ? kept.join(" ") : words.join(" ");
}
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
/** True when another entry with the same name is at least a quarter the size of `c`: its curve may then only show which
    name the extraction chose in which years. */
export const hasTwin = (tl: KgTimeline, c: Concept) => sameName(tl, c).some((o) => o !== c && o.n >= c.n * 0.25);

/* ------------------------------------------------------------------ concepts that rose and fell */
export interface Movers { rose: Row<Concept>[]; fell: Row<Concept>[]; considered: number; twins: number; small: number }
const moverCache = new WeakMap<KgTimeline, Partial<Record<Kind, Movers>>>();
/** The concepts whose share moved most between the first three years and the last three, in percentage points.
    Left out: entries with fewer than MIN_MENTIONS mentions in the two periods together, and entries whose name is also
    recorded under another entry of comparable size (hasTwin). */
export function moversOf(tl: KgTimeline, kind: Kind, n = 8): Movers {
  const hit = moverCache.get(tl)?.[kind];
  if (hit) return { ...hit, rose: hit.rose.slice(0, n), fell: hit.fell.slice(0, n) };
  const rows: Row<Concept>[] = [];
  let twins = 0, small = 0;
  for (const c of tl.concepts) {
    const r = rowOf(tl, kind, c);
    if (!r || r.early.n + r.late.n < MIN_MENTIONS) { small++; continue; }
    if (hasTwin(tl, c)) { twins++; continue; }
    rows.push(r);
  }
  const all: Movers = {
    rose: rows.filter((r) => r.delta > 0 && trendOf(r) === "rose").sort((a, b) => b.delta - a.delta),
    fell: rows.filter((r) => r.delta < 0 && trendOf(r) === "fell").sort((a, b) => a.delta - b.delta),
    considered: rows.length, twins, small,
  };
  moverCache.set(tl, { ...moverCache.get(tl), [kind]: all });
  return { ...all, rose: all.rose.slice(0, n), fell: all.fell.slice(0, n) };
}

/* ------------------------------------------------------------------ the comparison's opening sets */
/** Chosen after looking at the data, one set per source, each with four curves of different shapes on one readable
    scale (four, so that one slot is free for the reader's own choice).
    Talks: the "Kṛṣṇa consciousness movement" climbs in 1968–1971 and stays; the transmigration of the soul swells to a
    peak in 1973; book distribution surges at the very end; Brahman slowly recedes.
    Letters: saṅkīrtana and Deity worship peak in 1970 and recede; book distribution climbs to 1973 and stays high; the
    second initiation appears from 1972. */
const OPENING: Record<Kind, string[]> = {
  l: ["Concept_KrishnaConsciousnessMovement", "Concept_Transmigration", "Concept_BookDistribution", "Concept_Brahman"],
  t: ["Concept_Sankirtana", "Concept_DeityWorship", "Concept_BookDistribution", "Concept_SecondInitiation"],
};
export function openingSet(tl: KgTimeline, kind: Kind): string[] {
  const have = new Set(tl.concepts.map((c) => c.id));
  const set = OPENING[kind].filter((id) => have.has(id));
  if (set.length >= 3) return set;
  // a digest without those entries: the strongest movers of this source instead
  const m = moversOf(tl, kind, 3);
  return [...new Set([...m.rose, ...m.fell].map((r) => r.item.id))].slice(0, MAX_LINES - 1);
}

/* ------------------------------------------------------------------ URL state */
export interface View {
  kind: Kind;
  /** the lines of the comparison by slot (a slot keeps its colour and shape; null = freed) */ ids: (string | null)[];
  areasTable: boolean; cmpTable: boolean;
}
/** ?in=t letters (talks without it) · ?c=id,id,… the comparison (the opening set without it; empty: no line) ·
    ?areas=table and ?cmp=table the table views. */
export function readView(sp: URLSearchParams, tl: KgTimeline): View {
  const kind: Kind = sp.get("in") === "t" ? "t" : "l";
  const have = new Set(tl.concepts.map((c) => c.id));
  const c = sp.get("c");
  const seen = new Set<string>();
  const ids = c == null ? openingSet(tl, kind) : c.split(",").slice(0, MAX_LINES).map((id) => (id && have.has(id) && !seen.has(id) ? (seen.add(id), id) : null));
  while (ids.length && ids[ids.length - 1] == null) ids.pop();
  return { kind, ids, areasTable: sp.get("areas") === "table", cmpTable: sp.get("cmp") === "table" };
}
/** The `c` parameter for a set of lines; null (no parameter) when it is the opening set of the source. */
export function writeIds(ids: (string | null)[], tl: KgTimeline, kind: Kind): string | null {
  const trimmed = [...ids];
  while (trimmed.length && trimmed[trimmed.length - 1] == null) trimmed.pop();
  const s = trimmed.map((x) => x ?? "").join(",");
  return s === openingSet(tl, kind).join(",") ? null : s;
}
/** Adds a line in the first free slot; null when all MAX_LINES slots are taken. */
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
/** Evenly spaced ticks from 0 to `top` (inclusive), 3–5 of them, at round values. */
export function ticksTo(top: number, max = 4): number[] {
  const p = 10 ** Math.floor(Math.log10(top));
  for (const step of [p / 10, p / 5, p / 4, p / 2, p, p * 2]) {
    const n = Math.round(top / step);
    if (n <= max && Math.abs(n * step - top) < top * 1e-9) return Array.from({ length: n + 1 }, (_, i) => i * step);
  }
  return [0, top];
}
