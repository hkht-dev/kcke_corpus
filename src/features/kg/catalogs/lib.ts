/** Shared machinery of the six catalogue explorers: catalogue metadata, progressive shard loading,
    diacritic-insensitive filtering and URL state. Presentation lives in parts.tsx / Explorer.tsx and the pages. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { BookOpenText, Lightbulb, ListChecks, MessageCircleQuestion, Scale, Workflow, type LucideIcon } from "lucide-react";
import { getJSON } from "@/lib/data";
import { kgTo, kgUrl, type CatalogIndex, type CatalogItem, type CatalogName, type KgKind } from "@/lib/kg";
import { fold } from "@/lib/refs";
import { inLens } from "@/lib/store";

/* ------------------------------------------------------------------ catalogue metadata */
export interface CatalogMeta {
  name: CatalogName; title: string; short: string; lede: string; one: string; many: string;
  icon: LucideIcon; /** one hue for every catalogue: the five collection colours mean verses, talks, letters, books and songs, nothing else (design ruling R2) */ tint: string; /** bookmark kind */ kind: string;
}
export const CATALOGS: Record<CatalogName, CatalogMeta> = {
  questions: { name: "questions", title: "Questions the teachings answer", short: "Questions", one: "question", many: "questions", icon: MessageCircleQuestion, tint: "var(--accent)", kind: "kg-question",
    lede: "Ask as you would ask a librarian. Every question here was drawn from a passage that addresses it — follow it back and read the answer in its own words." },
  analogies: { name: "analogies", title: "Analogies & examples", short: "Analogies", one: "analogy", many: "analogies", icon: Lightbulb, tint: "var(--accent)", kind: "kg-analogy",
    lede: "The comparisons and everyday examples used to make a point land, each traced to the verse, talk, letter or chapter where it appears." },
  refuted: { name: "refuted", title: "Views answered", short: "Views answered", one: "view", many: "views", icon: Scale, tint: "var(--accent)", kind: "kg-view",
    lede: "Positions raised in the texts, set beside the reply given to them — who holds the view on one side, how it is answered on the other." },
  chains: { name: "chains", title: "Processes", short: "Processes", one: "process", many: "processes", icon: Workflow, tint: "var(--accent)", kind: "kg-process",
    lede: "Sequences the texts describe — how one thing leads to the next — drawn as steps you can follow from first to last." },
  instructions: { name: "instructions", title: "Instructions for practice", short: "Instructions", one: "instruction", many: "instructions", icon: ListChecks, tint: "var(--accent)", kind: "kg-instruction",
    lede: "Practical directions gathered from the texts, grouped by the part of life they apply to." },
  stories: { name: "stories", title: "Stories, pastimes & events", short: "Stories", one: "story", many: "stories", icon: BookOpenText, tint: "var(--accent)", kind: "kg-story",
    lede: "Narratives, pastimes and remembered events that are told or referred to, with the people who appear in them." },
};
export const CATALOG_ORDER: CatalogName[] = ["questions", "analogies", "refuted", "chains", "instructions", "stories"];
export const BROWSE = "/knowledge/browse";

export const KINDS: { k: KgKind; label: string; one: string; color: string }[] = [
  { k: "v", label: "Verses", one: "Verse", color: "var(--c-verses)" },
  { k: "l", label: "Talks", one: "Talk", color: "var(--c-lectures)" },
  { k: "t", label: "Letters", one: "Letter", color: "var(--c-letters)" },
  { k: "b", label: "Books", one: "Book", color: "var(--c-books)" },
];
export const KIND_META = Object.fromEntries(KINDS.map((k) => [k.k, k])) as Record<KgKind, (typeof KINDS)[number]>;

/* ------------------------------------------------------------------ rows */
/** One catalogue item prepared for the explorers. `ht`/`hx` are folded haystacks, filled lazily. */
export interface Row { it: CatalogItem; id: string; shard: string; y: number | null; ht?: string; hx?: string }

/** 53-bit string hash (cyrb53) — stable, collision-safe ids for keys, bookmarks and ?pick= permalinks. */
function hash53(str: string): number {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
const NON_ASCII = /[^\x00-\x7f]/;
/** fold() with a fast path for plain-ASCII strings (most of the work when a 50,000-item shard is searched). */
export const ffold = (s: string) => (NON_ASCII.test(s) ? fold(s) : s.toLowerCase());
export function hay(r: Row): Row {
  if (r.ht === undefined) {
    r.ht = ffold(r.it.title ?? "");
    r.hx = ffold(`${(r.it.extra ?? []).join(" · ")} ${r.it.text ?? ""}`);
  }
  return r;
}

/** An identifier or machine code where words were expected ("760502_RC1_FIJI_S02_Q_001", "recipient_inquiry_about_books").
    A few catalogue items carry the id of a question instead of its wording — nothing a reader can use, so they are left out. */
export const isCodeLike = (s: string) => /^[A-Za-z0-9]+(?:_[A-Za-z0-9.-]+)+$/.test(s.trim());

const prepared = new WeakMap<CatalogItem[], Row[]>();
/** Rows of one shard, computed once per fetched array (exact duplicates inside a shard are dropped). */
function rowsOf(data: CatalogItem[], shard: string): Row[] {
  let rows = prepared.get(data);
  if (rows) return rows;
  rows = [];
  const seen = new Set<string>();
  for (const it of data) {
    if (!it || !Array.isArray(it.src) || !it.title || isCodeLike(it.title)) continue;
    const id = hash53(`${it.src[0]}|${it.src[1]}|${it.src[2] ?? ""}|${it.title}`).toString(36);
    if (seen.has(id)) continue;
    seen.add(id);
    const y = it.d ? Number(it.d.slice(0, 4)) : NaN;
    rows.push({ it, id, shard, y: Number.isFinite(y) && y > 0 ? y : null });
  }
  prepared.set(data, rows);
  return rows;
}

/* ------------------------------------------------------------------ progressive shard loading */
export interface ShardInfo { key: string; label: string; n: number }
export interface Loaded {
  rows: Row[];
  /** shards in loading order (largest first in "all domains" mode) */
  order: ShardInfo[];
  done: number; failed: number; wanted: number;
  itemsLoaded: number; itemsExpected: number;
  /** nothing has arrived yet */
  first: boolean;
  /** still fetching something */
  busy: boolean;
  /** loading stopped at the size budget; call more() to fetch the remaining domains */
  paused: boolean; more: () => void;
  /** the single requested shard does not exist / could not be read */
  missing: boolean;
  status: Map<string, "ok" | "err" | "load" | "wait">;
}
const shardPath = (name: CatalogName, key: string) => `catalog/${name}/${key}.json`;

/** Loads one domain shard, or — with no shard — all of them progressively, biggest first.
    `eager` shards start at once, the rest follow `concurrency` at a time until `budget` items are in memory. */
export function useCatalogRows(name: CatalogName, index: CatalogIndex | undefined, shard: string | undefined,
  opts: { eager?: number; concurrency?: number; budget?: number } = {}): Loaded {
  const { eager = 3, concurrency = 2, budget = 60_000 } = opts;
  const qc = useQueryClient();
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => { setUnlocked(false); }, [name, shard]);

  const order = useMemo<ShardInfo[]>(() => {
    const all = (index?.shards ?? []).filter((s) => s && s.key);
    if (shard) return [all.find((s) => s.key === shard) ?? { key: shard, label: shard.replace(/[-_]+/g, " "), n: 0 }];
    return [...all].sort((a, b) => b.n - a.n);
  }, [index, shard]);

  // how many shards the size budget allows before the reader has to ask for the rest
  const allowed = useMemo(() => {
    if (shard || unlocked) return order.length;
    let sum = 0, i = 0;
    for (; i < order.length; i++) { sum += order[i].n; if (i >= eager && sum > budget) break; }
    return i;
  }, [order, shard, unlocked, eager, budget]);

  const keyOf = (k: string) => ["kg", shardPath(name, k)];
  let settled = 0;
  for (let i = 0; i < allowed; i++) { const st = qc.getQueryState(keyOf(order[i].key))?.status; if (st === "success" || st === "error") settled++; }
  const limit = index ? Math.min(allowed, Math.max(eager, settled + concurrency)) : 0;

  const results = useQueries({
    queries: order.map((s, i) => ({
      queryKey: keyOf(s.key), queryFn: () => getJSON<CatalogItem[]>(kgUrl(shardPath(name, s.key))),
      staleTime: Infinity, gcTime: 10 * 60_000, retry: 0, enabled: i < limit,
    })),
  });

  const sig = results.map((r) => (Array.isArray(r.data) ? "1" : r.isError ? "x" : "0")).join("");
  const orderSig = order.map((s) => s.key).join("|");
  const rows = useMemo(() => {
    const parts: Row[][] = [];
    order.forEach((s, i) => { const d = results[i]?.data; if (Array.isArray(d)) parts.push(rowsOf(d, s.key)); });
    if (parts.length === 1) return parts[0];
    const out: Row[] = []; const seen = new Set<string>();
    for (const p of parts) for (const r of p) { if (seen.has(r.id)) continue; seen.add(r.id); out.push(r); }   // an item can sit in several domains
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, orderSig, sig]);

  // warm the folded haystacks in small slices so the first keystroke is instant even on huge shards
  useEffect(() => {
    let i = 0; let h: ReturnType<typeof setTimeout>;
    const step = () => { const end = Math.min(rows.length, i + 2500); for (; i < end; i++) hay(rows[i]); if (i < rows.length) h = setTimeout(step, 24); };
    h = setTimeout(step, 250);
    return () => clearTimeout(h);
  }, [rows]);

  const status = new Map<string, "ok" | "err" | "load" | "wait">();
  let done = 0, failed = 0, itemsExpected = 0;
  order.forEach((s, i) => {
    const r = results[i];
    const st = Array.isArray(r?.data) ? "ok" : r?.isError || r?.isSuccess ? "err" : i < limit ? "load" : "wait";
    status.set(s.key, st);
    if (st === "ok") done++; else if (st === "err") failed++;
    if (i < allowed) itemsExpected += s.n;
  });
  const more = useCallback(() => setUnlocked(true), []);
  return {
    rows, order, done, failed, wanted: allowed, itemsLoaded: rows.length, itemsExpected,
    first: done === 0 && done + failed < allowed,
    busy: done + failed < allowed, paused: !shard && !unlocked && allowed < order.length && done + failed >= allowed, more,
    missing: !!shard && failed > 0, status,
  };
}

/* ------------------------------------------------------------------ URL state */
export type Sort = "rel" | "date" | "-date";
export const SORT_LABEL: Record<Sort, string> = { rel: "Relevance", date: "Oldest first", "-date": "Newest first" };

export function useUrlState() {
  const [sp, setSp] = useSearchParams();
  // patches the address as it is NOW: the router hands an updater the parameters of its last render, so a delayed
  // write (the text box's) would otherwise bring back filters that "Clear filters" had just removed
  const set = useCallback((patch: Record<string, string | null | undefined>) => {
    setSp(() => {
      const n = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
      return n;
    }, { replace: true, preventScrollReset: true });
  }, [setSp]);
  return { sp, set };
}
/** A text box mirrored into a URL parameter: instant locally, written to the URL after a short pause. */
export function useUrlText(sp: URLSearchParams, set: (p: Record<string, string | null>) => void, key = "q") {
  const url = sp.get(key) ?? "";
  const [text, setText] = useState(url);
  const last = useRef(url);
  useEffect(() => { if (url !== last.current) { last.current = url; setText(url); } }, [url]);
  useEffect(() => {
    if (text === last.current) return;
    const t = setTimeout(() => { last.current = text; set({ [key]: text || null }); }, 260);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return [text, setText] as const;
}
const isKind = (s: string): s is KgKind => s === "v" || s === "l" || s === "t" || s === "b";
export function readFilters(sp: URLSearchParams) {
  const kinds = new Set((sp.get("k") ?? "").split(",").filter(isKind));
  const yr = (v: string | null) => { const n = v ? parseInt(v, 10) : NaN; return Number.isFinite(n) && n > 1800 && n < 2100 ? n : null; };
  const s = sp.get("sort");
  const sort: Sort = s === "date" || s === "-date" ? s : "rel";
  return { kinds, y1: yr(sp.get("y1")), y2: yr(sp.get("y2")), sort, pick: sp.get("pick") };
}

/* ------------------------------------------------------------------ filtering */
const STOP = new Set(["the", "a", "an", "of", "to", "in", "on", "is", "are", "am", "do", "does", "did", "be", "it", "we", "i", "and", "or", "for", "by", "at", "as", "can", "should", "would", "will", "one", "what", "why", "how", "who", "when", "where", "which", "that", "this", "there", "with", "from", "about", "my", "me", "you", "your", "if", "so", "has", "have", "was", "were"]);
export function tokenize(q: string): string[] {
  const all = ffold(q).split(/[^a-z0-9]+/).filter(Boolean);
  const long = all.filter((t) => t.length > 1);
  return long.length ? long : all;
}
/** Tokens that carry meaning ("what is the soul" → ["soul"]); falls back to all tokens when only small words were typed. */
export function contentTokens(tokens: string[]): string[] { const c = tokens.filter((t) => !STOP.has(t)); return c.length ? c : tokens; }

const wordStart = (h: string, t: string) => h.startsWith(t) || h.includes(` ${t}`);
/** Relevance of a row for folded tokens; 0 = no match. `strictTitle`: every token must be found in the title (questions). */
export function score(r: Row, tokens: string[], phrase: string, strictTitle = false, allowMiss = 0): number {
  hay(r);
  const ht = r.ht!, hx = r.hx!;
  let s = 0, miss = 0;
  for (const t of tokens) {
    if (ht.includes(t)) s += wordStart(ht, t) ? 6 : 4;
    else if (!strictTitle && hx.includes(t)) s += 1;
    else if (++miss > allowMiss) return 0;
  }
  if (s === 0) return 0;
  if (tokens.length > 1 && phrase && ht.includes(phrase)) s += 8;
  return s + Math.max(0, 2 - ht.length / 80);   // a slight preference for concise titles
}

export interface Filters {
  q: string; kinds: Set<KgKind>; y1: number | null; y2: number | null; sort: Sort;
  lens: { from: string | null; to: string | null };
  /** page-specific predicate (application domain, character…) */
  extra?: (r: Row) => boolean;
  strictTitle?: boolean;
}
export interface View { list: Row[]; kindCounts: Record<KgKind, number>; years: Map<number, number>; searched: boolean; relaxed: boolean }
const byDate = (a: Row, b: Row) => (a.it.d ?? "9999").localeCompare(b.it.d ?? "9999");
const byDateDesc = (a: Row, b: Row) => (b.it.d ?? "0000").localeCompare(a.it.d ?? "0000");

/** One pass over the loaded rows: the visible list plus facet counts (each facet ignores its own filter). */
export function applyFilters(rows: Row[], f: Filters): View {
  const all = tokenize(f.q);
  const tokens = f.strictTitle ? contentTokens(all) : all;
  const phrase = all.join(" ");
  const kindCounts: Record<KgKind, number> = { v: 0, l: 0, t: 0, b: 0 };
  const years = new Map<number, number>();
  const hasKinds = f.kinds.size > 0, hasYears = f.y1 != null || f.y2 != null;
  const run = (allowMiss: number) => {
    const out: { r: Row; s: number }[] = [];
    kindCounts.v = kindCounts.l = kindCounts.t = kindCounts.b = 0; years.clear();
    for (const r of rows) {
      if (!inLens(r.it.d, f.lens)) continue;
      if (f.extra && !f.extra(r)) continue;
      const s = tokens.length ? score(r, tokens, phrase, f.strictTitle, allowMiss) : 1;
      if (s === 0) continue;
      const okKind = !hasKinds || f.kinds.has(r.it.src[0]);
      const okYear = !hasYears || (r.y != null && (f.y1 == null || r.y >= f.y1) && (f.y2 == null || r.y <= f.y2));
      if (okYear) kindCounts[r.it.src[0]] = (kindCounts[r.it.src[0]] ?? 0) + 1;
      if (okKind && r.y != null) years.set(r.y, (years.get(r.y) ?? 0) + 1);
      if (okKind && okYear) out.push({ r, s });
    }
    return out;
  };
  let out = run(0), relaxed = false;
  if (f.strictTitle && tokens.length >= 3 && out.length < 4) { const loose = run(1); if (loose.length > out.length) { out = loose; relaxed = true; } }
  if (f.sort === "date") out.sort((a, b) => byDate(a.r, b.r));
  else if (f.sort === "-date") out.sort((a, b) => byDateDesc(a.r, b.r));
  else if (tokens.length) out.sort((a, b) => b.s - a.s);
  return { list: out.map((o) => o.r), kindCounts, years, searched: tokens.length > 0, relaxed };
}

/* ------------------------------------------------------------------ small helpers */
/** "argument_sequence" → "Argument sequence" */
export const pretty = (s: string) => { const t = s.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim(); return t ? t[0].toUpperCase() + t.slice(1) : t; };
/** A short machine label (a type such as "causal_chain") rather than a sentence? */
export const looksLikeType = (s: string | undefined | null): s is string => !!s && s.length <= 48 && !/[.!?,;:]/.test(s) && s.trim().split(/[\s_-]+/).length <= 4;
/** Fallback label for a concept id until concepts/search.json resolves it: "Concept_PureDevotee" → "Pure Devotee" */
export const conceptFallback = (id: string) => id.replace(/^[A-Za-z]+_/, "").replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").trim() || id;
/** Permalink of one catalogue item: its domain page with the item drawn out on top. */
export const itemHref = (name: CatalogName, r: Row) => `${kgTo.catalog(name, r.shard)}?pick=${r.id}`;
export const pickRandom = <T,>(a: T[]): T | undefined => (a.length ? a[Math.floor(Math.random() * a.length)] : undefined);

/* One person, several spellings: the extraction wrote "Śrīla Prabhupāda" (702 stories), "A.C. Bhaktivedanta Swami
   Prabhupada" (489) and "Prabhupāda" (206) as three characters. They are one filter and one name here — the site
   always says "Śrīla Prabhupāda". Only the bare name is folded; "Prabhupāda's father" stays what it is. */
const SP = "srila prabhupada";
const NAME_ALIAS = new Set(["prabhupada", "a.c. bhaktivedanta swami prabhupada", "a. c. bhaktivedanta swami prabhupada", "a.c. bhaktivedanta swami prabhupada…",
  "ac bhaktivedanta swami prabhupada", "his divine grace a.c. bhaktivedanta swami prabhupada", "bhaktivedanta swami prabhupada"]);
/** Folded key of one `extra` value (an application area, a character). */
export const xkey = (label: string) => { const k = ffold(label.trim()); return NAME_ALIAS.has(k) ? SP : k; };
/** The label to show for an `extra` value: as extracted, except for the spellings folded above. */
export const xlabel = (label: string) => (xkey(label) === SP ? "Śrīla Prabhupāda" : label);
/** Folded keys of a row's `extra` values (application domains, characters), cached per row. */
const extraKeys = new WeakMap<Row, string[]>();
export function xkeys(r: Row): string[] {
  let k = extraKeys.get(r);
  if (!k) { k = (r.it.extra ?? []).map((e) => xkey(String(e ?? ""))).filter(Boolean); extraKeys.set(r, k); }
  return k;
}
/** Tally of `extra` values across rows: [key, label, count], most frequent first. */
export function tallyExtra(rows: Row[]): [string, string, number][] {
  const m = new Map<string, [string, string, number]>();
  for (const r of rows) {
    const ks = xkeys(r); const ex = r.it.extra ?? []; const once = new Set<string>();   // a row counts once per key
    for (let i = 0, j = 0; i < ex.length; i++) {
      const label = String(ex[i] ?? "").trim(); if (!label) continue;
      const k = ks[j++]; if (!k || once.has(k)) continue;
      once.add(k);
      const e = m.get(k); if (e) e[2]++; else m.set(k, [k, xlabel(label), 1]);
    }
  }
  return [...m.values()].sort((a, b) => b[2] - a[2]);
}
