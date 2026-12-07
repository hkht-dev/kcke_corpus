/** Shared machinery of the six catalogue explorers: catalogue metadata, progressive shard loading,
    diacritic-insensitive filtering and URL state. Presentation lives in parts.tsx / Explorer.tsx and the pages. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { BookOpenText, Lightbulb, ListChecks, MessageCircleQuestion, Scale, Workflow, type LucideIcon } from "lucide-react";
import { getJSON } from "@/lib/data";
import { kgTo, kgUrl, type CatalogIndex, type CatalogItem, type CatalogName, type KgKind, type KgSrc } from "@/lib/kg";
import { fold } from "@/lib/refs";
import { talkInLens } from "@/features/lectures/lib";

/* ------------------------------------------------------------------ catalogue metadata */
export interface CatalogMeta {
  name: CatalogName; title: string; short: string; lede: string; one: string; many: string;
  icon: LucideIcon; /** one hue for every catalogue: the five collection colours mean verses, talks, letters, books and songs, nothing else (design ruling R2) */ tint: string; /** bookmark kind */ kind: string;
}
export const CATALOGS: Record<CatalogName, CatalogMeta> = {
  questions: { name: "questions", title: "Questions the teachings answer", short: "Questions", one: "question", many: "questions", icon: MessageCircleQuestion, tint: "var(--accent)", kind: "kg-question",
    lede: "Ask as you would ask a librarian. Every question here was drawn from a passage that addresses it — follow it back and read the answer in its own words." },
  analogies: { name: "analogies", title: "Analogies", short: "Analogies", one: "analogy", many: "analogies", icon: Lightbulb, tint: "var(--accent)", kind: "kg-analogy",
    lede: "The comparisons and everyday examples used to make a point land, each traced to the verse, talk, letter or chapter where it appears." },
  refuted: { name: "refuted", title: "Views answered", short: "Views answered", one: "view", many: "views", icon: Scale, tint: "var(--accent)", kind: "kg-view",
    lede: "Positions raised in the texts, set beside the reply given to them — who holds the view on one side, how it is answered on the other." },
  chains: { name: "chains", title: "Processes", short: "Processes", one: "process", many: "processes", icon: Workflow, tint: "var(--accent)", kind: "kg-process",
    lede: "Sequences the texts describe — how one thing leads to the next — drawn as steps you can follow from first to last." },
  instructions: { name: "instructions", title: "Instructions", short: "Instructions", one: "instruction", many: "instructions", icon: ListChecks, tint: "var(--accent)", kind: "kg-instruction",
    lede: "Practical directions gathered from the texts, grouped by the part of life they apply to." },
  stories: { name: "stories", title: "Stories", short: "Stories", one: "story", many: "stories", icon: BookOpenText, tint: "var(--accent)", kind: "kg-story",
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
/** One catalogue item prepared for the explorers. `ht`/`hx` are folded haystacks, filled lazily.
    `dp`: the month or year ("1972-02", "1966") of a source that has no full date — see partialDate(). */
export interface Row { it: CatalogItem; id: string; hid: string; shard: string; y: number | null; dp: string | null; ht?: string; hx?: string }

/* A few talks and letters are dated only to a month or a year. The catalogue files carry `d: null` for their entries,
   but the id of the source says what is known: a talk id begins YYMMDD_ ("720200_SB_1_1_1_LOS_ANGELES" = February 1972,
   "660000_…" = 1966), a letter id LTR_YYYYMMDD_ ("LTR_19640000_SIR_001" = 1964); 00 stands for what is not recorded.
   The talks list, the letters list and the Question atlas read the same ids the same way. */
const TALK_ID = /^(\d\d)(\d\d)\d\d_/, LETTER_ID = /^LTR_(\d{4})(\d\d)\d\d_/;
export function partialDate(src: KgSrc): string | null {
  const t = src[0] === "l" ? TALK_ID.exec(src[1]) : src[0] === "t" ? LETTER_ID.exec(src[1]) : null;
  if (!t) return null;
  const y = src[0] === "l" ? 1900 + Number(t[1]) : Number(t[1]), m = Number(t[2]);
  if (!(y > 1800 && y < 2100)) return null;
  return m >= 1 && m <= 12 ? `${y}-${t[2]}` : String(y);
}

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
export function rowsOf(data: CatalogItem[], shard: string): Row[] {
  let rows = prepared.get(data);
  if (rows) return rows;
  rows = [];
  const seen = new Set<string>();
  for (const it of data) {
    if (!it || !Array.isArray(it.src) || !it.title || isCodeLike(it.title)) continue;
    /* The key of an entry (saved items, ?pick=, list keys) is its stage 4 id, which stays the same when the digest is
       rebuilt from the same extraction (A10e-03); `hid`, the hash of source and title it was keyed by before, is kept
       so that links and saved items made with it still find the entry. A file without ids keys by the hash alone. */
    const hid = hash53(`${it.src[0]}|${it.src[1]}|${it.src[2] ?? ""}|${it.title}`).toString(36);
    const id = typeof it.id === "string" && it.id ? it.id : hid;
    if (seen.has(hid) || seen.has(id)) continue;
    seen.add(hid); seen.add(id);
    const dp = it.d ? null : partialDate(it.src);
    const y = Number((it.d ?? dp ?? "").slice(0, 4));
    rows.push({ it, id, hid, shard, y: Number.isFinite(y) && y > 0 ? y : null, dp });
  }
  prepared.set(data, rows);
  return rows;
}

/* ------------------------------------------------------------------ reading the domain files */
export interface ShardInfo {
  key: string; label: string; n: number;
  /** questions: a few entries of the domain as they stand in its file (the generator writes them into the index) */ sample?: CatalogItem[];
  /** a domain the generator wrote in several files (mergeParts): the files in order, with their entries */ parts?: { key: string; n: number }[];
}
/** The generator cuts a domain whose file would pass 4 MB into parts: "history-sacred-history", then
    "history-sacred-history-2" labelled "History / Sacred History (2)". On the page a domain is one domain — one chip,
    one domain page, one figure — read file by file: the parts are joined here into the entry of the first. */
export function mergeParts<T extends { shards: ShardInfo[] }>(index: T): T {
  const byKey = new Map(index.shards.filter((x) => x && x.key).map((x) => [x.key, x] as const));
  const partOf = new Map<string, string>();
  for (const x of byKey.values()) {
    const m = /^(.+)-(\d+)$/.exec(x.key), base = m ? byKey.get(m[1]) : undefined;
    if (m && base && +m[2] > 1 && x.label === `${base.label} (${m[2]})`) partOf.set(x.key, base.key);
  }
  if (!partOf.size) return index;
  const out = new Map<string, ShardInfo>();
  for (const x of byKey.values()) if (!partOf.has(x.key)) out.set(x.key, { ...x });
  const parts = [...partOf].sort((a, b) => +a[0].slice(a[0].lastIndexOf("-") + 1) - +b[0].slice(b[0].lastIndexOf("-") + 1));
  for (const [k, b] of parts) {
    const base = out.get(b)!, part = byKey.get(k)!;
    base.parts ??= [{ key: base.key, n: base.n }];
    base.parts.push({ key: part.key, n: part.n });
    base.n += part.n;
    if (Array.isArray(part.sample)) base.sample = [...(base.sample ?? []), ...part.sample];
  }
  return { ...index, shards: [...out.values()] };
}
/** The files of a domain (one, or its parts). */
export const filesOf = (s: ShardInfo) => s.parts?.length ? s.parts : [{ key: s.key, n: s.n }];
/** The index with the fields asked of the generator (request A9c-04), each used when it is there: the entries of the
    whole catalogue by kind of source and by year — so that these figures need not be counted from every domain file —
    and (questions) the name of a small file beside the index with a few entries of each of the largest domains, to
    show before a domain file is read: `{ [domain key]: CatalogItem[] }` — or, as the generator writes it, `sample` in each
    entry of `shards`. */
export type IndexPlus = Omit<CatalogIndex, "shards"> & {
  kinds?: Partial<Record<KgKind, number>>; years?: Record<string, number>; samples?: string;
  shards: ShardInfo[];
};
export type ShardStatus = "ok" | "err" | "load" | "wait";
export interface Loaded {
  rows: Row[];
  /** the domains in reading order: largest first on the page of all domains, the one domain on its own page */
  order: ShardInfo[];
  /** domain files read · domain files that could not be read */
  done: number; failed: number;
  /** nothing has arrived yet */
  first: boolean;
  /** a domain file is on its way */
  busy: boolean;
  /** every domain file of this page has been read (or has failed) */
  complete: boolean;
  /** read every domain · read the next largest one · read one by its key · ask again for the files that failed */
  more: () => void; next: () => void; want: (key: string) => void; retry: () => void;
  /** entries of one domain: counted where its file has been read (identifier titles and repeats left out),
      the figure of the index where it has not */
  countOf: (key: string) => number;
  /** the same for everything this page lists, and for the whole catalogue (the two differ on the page of one domain) */
  total: number; catalogTotal: number;
  /** the address names a domain the index does not list: nothing is requested */
  unknown: boolean;
  /** the one domain of a domain page could not be read; `error` is the first failure of any domain file */
  missing: boolean; error: unknown;
  status: Map<string, ShardStatus>;
}
export const shardPath = (name: CatalogName, key: string) => `catalog/${name}/${key}.json`;
export const shardQuery = (name: CatalogName, key: string) => ({
  queryKey: ["kg", shardPath(name, key)], queryFn: () => getJSON<CatalogItem[]>(kgUrl(shardPath(name, key))), staleTime: Infinity, gcTime: 10 * 60_000, retry: 0,
});

/** Reads the domain files of a catalogue. On the page of one domain: that file. On the page of all domains: the
    `eager` largest at once and the others only when they are asked for — `all` (the reader searches, filters, sorts
    or has the time lens on: every entry must be looked at), more(), next() or want(key). A first visit therefore
    costs one file, not thirty (review finding A9c-04). Files already in memory are always part of `rows`. */
export function useCatalogRows(name: CatalogName, index: CatalogIndex | undefined, shard: string | undefined,
  opts: { eager?: number; concurrency?: number; all?: boolean } = {}): Loaded {
  const { eager = 1, concurrency = 2, all = false } = opts;
  const qc = useQueryClient();
  // what the reader has asked for on this page; a new catalogue or domain starts afresh
  const scope = `${name}|${shard ?? ""}`;
  const [asked, setAsked] = useState<{ scope: string; all: boolean; keys: string[] }>({ scope, all: false, keys: [] });
  const ask = asked.scope === scope ? asked : { scope, all: false, keys: [] as string[] };

  // the domains (a domain in parts is one entry: mergeParts) and the files they are read from, file by file
  const list = useMemo<ShardInfo[]>(() => (index?.shards ?? []).filter((s) => s && s.key), [index]);
  const order = useMemo<ShardInfo[]>(() => (shard ? list.filter((s) => s.key === shard || !!s.parts?.some((p) => p.key === shard)) : [...list].sort((a, b) => b.n - a.n)), [list, shard]);
  const files = useMemo(() => order.flatMap((s, d) => filesOf(s).map((p) => ({ key: p.key, d }))), [order]);
  const unknown = !!shard && !!index && order.length === 0;

  const everything = !!shard || all || ask.all;
  const wanted = new Set<number>();
  files.forEach((x, i) => { if (everything || i < eager || ask.keys.includes(order[x.d].key)) wanted.add(i); });
  // `concurrency` files at a time, in reading order
  let settled = 0;
  for (const i of wanted) { const st = qc.getQueryState(shardQuery(name, files[i].key).queryKey)?.status; if (st === "success" || st === "error") settled++; }
  const active = new Set(index ? [...wanted].slice(0, settled + concurrency) : []);

  const results = useQueries({ queries: files.map((x, i) => ({ ...shardQuery(name, x.key), enabled: active.has(i) })) });

  const sig = results.map((r) => (Array.isArray(r.data) ? "1" : r.isError ? "x" : "0")).join("");
  const orderSig = files.map((x) => x.key).join("|");
  const { rows, counts } = useMemo(() => {
    // a domain's figure is counted only once all its files are read — never a figure counted from a part
    const parts: Row[][] = []; const counts = new Map<string, number>(); const short = new Set<string>();
    files.forEach((x, i) => {
      const k = order[x.d].key, d = results[i]?.data;
      if (Array.isArray(d)) { const p = rowsOf(d, k); parts.push(p); counts.set(k, (counts.get(k) ?? 0) + p.length); } else short.add(k);
    });
    for (const k of short) counts.delete(k);
    if (parts.length === 1) return { rows: parts[0], counts };
    const out: Row[] = []; const seen = new Set<string>();
    for (const p of parts) for (const r of p) { if (seen.has(r.id)) continue; seen.add(r.id); out.push(r); }   // an item can sit in several domains
    return { rows: out, counts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, orderSig, sig]);

  // warm the folded haystacks in small slices so the first keystroke is instant even on huge shards
  useEffect(() => {
    let i = 0; let h: ReturnType<typeof setTimeout>;
    const step = () => { const end = Math.min(rows.length, i + 2500); for (; i < end; i++) hay(rows[i]); if (i < rows.length) h = setTimeout(step, 24); };
    h = setTimeout(step, 250);
    return () => clearTimeout(h);
  }, [rows]);

  const status = new Map<string, ShardStatus>();
  let done = 0, failed = 0, pending = 0, sum = 0; let error: unknown = null;
  const fileStatus = files.map((_, i): ShardStatus => { const r = results[i]; return Array.isArray(r?.data) ? "ok" : r?.isError || r?.isSuccess ? "err" : wanted.has(i) ? "load" : "wait"; });
  order.forEach((s, d) => {
    const mine = files.flatMap((x, i) => (x.d === d ? [i] : []));
    const fs = mine.map((i) => fileStatus[i]);
    const st: ShardStatus = fs.every((x) => x === "ok") ? "ok" : fs.includes("err") ? "err" : fs.includes("load") ? "load" : "wait";
    const r = results[mine.find((i) => fileStatus[i] === "err") ?? mine[0]];
    status.set(s.key, st);
    if (st === "ok") done++; else if (st === "err") { failed++; error ??= r?.error ?? new Error("This domain file is not a list."); } else if (st === "load") pending++;
    sum += counts.get(s.key) ?? s.n;
  });
  const complete = !!index && done + failed === order.length;
  const countOf = (key: string) => counts.get(key) ?? list.find((s) => s.key === key)?.n ?? 0;
  // every figure of a screen comes from here: counted for the files that are read, from the index for the others
  const total = complete && !failed && !shard ? rows.length : sum;
  const catalogTotal = shard ? list.reduce((a, s) => a + countOf(s.key), 0) : total;

  const more = useCallback(() => setAsked((a) => ({ scope, all: true, keys: a.scope === scope ? a.keys : [] })), [scope]);
  const want = useCallback((key: string) => setAsked((a) => {
    const cur = a.scope === scope ? a : { scope, all: false, keys: [] as string[] };
    return cur.keys.includes(key) ? cur : { ...cur, keys: [...cur.keys, key] };
  }), [scope]);
  const live = useRef({ order, status, results }); live.current = { order, status, results };
  const next = useCallback(() => { const { order: o, status: s } = live.current; const k = o.find((x) => s.get(x.key) === "wait"); if (k) want(k.key); }, [want]);
  const retry = useCallback(() => { for (const r of live.current.results) if (r.isError) void r.refetch(); }, []);
  return {
    rows, order, done, failed, first: done === 0 && pending > 0, busy: pending > 0, complete, more, next, want, retry,
    countOf, total, catalogTotal, unknown, missing: !!shard && failed > 0, error, status,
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
export interface View {
  list: Row[]; kindCounts: Record<KgKind, number>; years: Map<number, number>; searched: boolean; relaxed: boolean;
  /** entries of the list per domain */ byShard: Map<string, number>;
  /** rows the time lens leaves out because their source has no date at all (verses, books, undated letters) */ undated: number;
}
/* a source dated only to its month or year stands at the head of that month or year ("1972-02" before "1972-02-01") */
const when = (r: Row) => r.it.d ?? r.dp;
const byDate = (a: Row, b: Row) => (when(a) ?? "9999").localeCompare(when(b) ?? "9999");
const byDateDesc = (a: Row, b: Row) => (when(b) ?? "0000").localeCompare(when(a) ?? "0000");

/** One pass over the loaded rows: the visible list plus facet counts (each facet ignores its own filter).
    Under the time lens a source known only to its month or year is inside when that period touches the lens — the
    rule of the talks and letters lists (talkInLens); a source without any date is left out and counted. */
export function applyFilters(rows: Row[], f: Filters): View {
  const all = tokenize(f.q);
  const tokens = f.strictTitle ? contentTokens(all) : all;
  const phrase = all.join(" ");
  const kindCounts: Record<KgKind, number> = { v: 0, l: 0, t: 0, b: 0 };
  const years = new Map<number, number>();
  const hasKinds = f.kinds.size > 0, hasYears = f.y1 != null || f.y2 != null;
  const lensOn = !!(f.lens.from || f.lens.to);
  let undated = 0;
  const run = (allowMiss: number) => {
    const out: { r: Row; s: number }[] = [];
    kindCounts.v = kindCounts.l = kindCounts.t = kindCounts.b = 0; years.clear(); undated = 0;
    for (const r of rows) {
      if (lensOn) {
        if (!r.it.d && !r.dp) { undated++; continue; }
        if (!talkInLens({ d: r.it.d, dp: r.dp }, f.lens)) continue;
      }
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
  const byShard = new Map<string, number>();
  for (const o of out) byShard.set(o.r.shard, (byShard.get(o.r.shard) ?? 0) + 1);
  return { list: out.map((o) => o.r), kindCounts, years, searched: tokens.length > 0, relaxed, byShard, undated };
}

/* ------------------------------------------------------------------ small helpers */
/** "argument_sequence" → "Argument sequence" */
export const pretty = (s: string) => { const t = s.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim(); return t ? t[0].toUpperCase() + t.slice(1) : t; };
/** A short machine label (a type such as "causal_chain") rather than a sentence? */
export const looksLikeType = (s: string | undefined | null): s is string => !!s && s.length <= 48 && !/[.!?,;:]/.test(s) && s.trim().split(/[\s_-]+/).length <= 4;
/** Fallback label for a concept id until concepts/search.json resolves it: "Concept_PureDevotee" → "Pure Devotee" */
export const conceptFallback = (id: string) => id.replace(/^[A-Za-z]+_/, "").replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").trim() || id;
/** Permalink of one catalogue item: its domain page with the item drawn out on top. */
export const itemHref = (name: CatalogName, r: Row) => `${kgTo.catalog(name, r.shard)}?pick=${encodeURIComponent(r.id)}`;
/** The entry a "?pick=" names: by its stage 4 id, or by the hash an older link or saved item carries. */
export const isPicked = (r: Row, pick: string) => r.id === pick || r.hid === pick;
/** The text a stage 4 id of a catalogue entry belongs to, where its form says so (a talk, a letter, a verse); else null.
    For an entry that is no longer in the catalogue: the reader is offered the text it came from. */
export function unitOfId(id: string): KgSrc | null {
  const s = id.replace(/#q\d+$/, "");
  let m = /^(LTR_\d{8}_.+?_\d{3})_/.exec(s);
  if (m) return ["t", m[1], null];
  m = /^(?:LECTURE_)?(\d{6}_.+?)_S(\d{2,3})_/.exec(s);
  if (m) return ["l", m[1], Number(m[2])];
  m = /^((?:BG|SB|CC|ISO|NOI)_(?:[A-Z]+_)?\d+(?:_\d+)*?)_(?:IC_\d+_)?[A-Z]+_\d+$/.exec(s);
  return m ? ["v", m[1], null] : null;
}
export const pickRandom = <T,>(a: T[]): T | undefined => (a.length ? a[Math.floor(Math.random() * a.length)] : undefined);

/* One person, several spellings. The extraction wrote "Śrīla Prabhupāda" (702 stories), "A.C. Bhaktivedanta Swami
   Prabhupada" (489) and "Prabhupāda" (206) as three characters, and "Śrī Caitanya Mahāprabhu" (1,030), "Caitanya
   Mahāprabhu" (185), "Lord Caitanya Mahāprabhu" (101), "Lord Caitanya" (52) and "Lord Śrī Caitanya Mahāprabhu" (41) as
   five. Each is one filter and one name here (review finding A5b-15):
   - the spellings of Śrīla Prabhupāda's bare name are one key, and the site always says "Śrīla Prabhupāda";
   - a leading title of respect (Śrī, Śrīla, Śrīmatī, Śrīmān, Lord) does not make another name;
   - "Mahārāja Parīkṣit" and "Parīkṣit Mahārāja" are one name; the older spellings "Krishna", "Chaitanya" and
     "Goswami" are "Kṛṣṇa", "Caitanya" and "Gosvāmī"; "Lord Caitanya" is Caitanya Mahāprabhu;
   - a node id where a name was expected ("Concept_Vyasadeva") is read as the name it spells.
   The key is a NAME, not a person: one name can belong to more than one person (Hayagrīva the disciple and Lord
   Hayagrīva; Mukunda Datta and Mukunda the disciple; the several called Bharata), and one person can still stand
   under two names ("Nṛsiṁhadeva", "Nṛsiṁha-deva"). Telling persons apart needs their identity in the data — asked of
   the generator. */
const SP = "srila prabhupada";
const NAME_ALIAS = new Set(["prabhupada", "a.c. bhaktivedanta swami prabhupada", "a. c. bhaktivedanta swami prabhupada", "a.c. bhaktivedanta swami prabhupada…",
  "ac bhaktivedanta swami prabhupada", "his divine grace a.c. bhaktivedanta swami prabhupada", "bhaktivedanta swami prabhupada"]);
const TITLES = new Set(["sri", "srila", "srimati", "sriman", "lord"]);
const HONORIFIC = /^(?:(?:sri|srila|srimati|sriman|lord)\s+)+(?=\S)/;
const respell = (k: string) => k.replace(/\bkrishna\b/g, "krsna").replace(/\bchaitanya\b/g, "caitanya").replace(/\bgoswami\b/g, "gosvami");
/** A node id of the extraction standing where words were expected ("Concept_NaradaMuni", "Person_Arjuna"). */
export const isNodeId = (s: string) => /^(?:Concept|Person)_[A-Za-z0-9]+(?:_[A-Za-z0-9]+)*$/.test(s);
/** Folded key of one `extra` value (an application area, a character). Applying it to a key gives the same key. */
export const xkey = (label: string) => {
  const raw = label.trim();
  let k = ffold(isNodeId(raw) ? conceptFallback(raw) : raw);
  if (NAME_ALIAS.has(k)) return SP;
  k = respell(k.replace(HONORIFIC, ""));
  const m = /^maharaja (\S+)$/.exec(k);
  if (m) k = `${m[1]} maharaja`;
  if (k === "caitanya") k = "caitanya mahaprabhu";
  return NAME_ALIAS.has(k) ? SP : k;
};
/** The words of a typed part of a name, folded as `xkey` folds names (titles of respect left out): a name matches
    when its key holds every one of them. */
export const xwords = (text: string) => {
  const all = respell(ffold(text.trim())).split(/\s+/).filter(Boolean);
  const w = all.filter((x) => !TITLES.has(x));
  return w.length ? w : all;
};
/** The label to show for an `extra` value: as extracted, except that Śrīla Prabhupāda is always named in full
    ("Prabhupāda's father" reads "Śrīla Prabhupāda's father") and a node id is shown as the name it spells. */
export const xlabel = (label: string) => {
  if (xkey(label) === SP) return "Śrīla Prabhupāda";
  const raw = label.trim();
  return isNodeId(raw) ? conceptFallback(raw) : raw.replace(/^Prabhup[āa]da(?=['’\s(])/, "Śrīla Prabhupāda");
};
/** Folded keys of a row's `extra` values (application domains, characters), cached per row. */
const extraKeys = new WeakMap<Row, string[]>();
export function xkeys(r: Row): string[] {
  let k = extraKeys.get(r);
  if (!k) { k = (r.it.extra ?? []).map((e) => xkey(String(e ?? ""))).filter(Boolean); extraKeys.set(r, k); }
  return k;
}
/** Names the data links to one concept record are one person: the stories carry `extraIds` beside `extra` (the record
    of a cast member where the part names exactly that concept), so "Nārada" and "Nārada Muni", "Yaśodā" and "mother
    Yaśodā" are joined under the key used most often. A key with the mark of an initiated name (dāsa, dāsī, brahmacārī) is
    never joined with one without it (Vāmanadeva dāsa is not Lord Vāmanadeva). Keys without a record keep the spelling
    fold of `xkey`. map: key → the key of its group (only keys that differ from theirs); sig: changes when the map does. */
const INITIATED = /\b(?:das|dasa|dasi|brahmacari)\b/;
export function castAliases(rows: Row[]): { map: Map<string, string>; sig: string } {
  const count = new Map<string, number>(), parent = new Map<string, string>();
  const find = (x: string): string => { let r = x; while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!; parent.set(x, r); return r; };
  const firstOf = new Map<string, string[]>();   // record id -> its first key without / with the initiated mark
  for (const r of rows) {
    const ks = xkeys(r), ex = r.it.extra ?? [], ids = Array.isArray(r.it.extraIds) ? r.it.extraIds : null;
    for (let i = 0, j = 0; i < ex.length; i++) {
      if (!String(ex[i] ?? "").trim()) continue;
      const k = ks[j++]; if (!k) continue;
      count.set(k, (count.get(k) ?? 0) + 1);
      const id = ids?.[i];
      if (typeof id !== "string" || !id) continue;
      const slot = INITIATED.test(k) ? 1 : 0;
      let f = firstOf.get(id); if (!f) firstOf.set(id, f = []);
      if (f[slot] === undefined) f[slot] = k;
      else { const a = find(f[slot]), b = find(k); if (a !== b) parent.set(b, a); }
    }
  }
  const groups = new Map<string, string[]>();
  for (const k of parent.keys()) { const g = find(k); const l = groups.get(g); if (l) l.push(k); else groups.set(g, [k]); }
  const map = new Map<string, string>();
  for (const keys of groups.values()) {
    if (keys.length < 2) continue;
    const head = keys.reduce((a, b) => { const d = (count.get(b) ?? 0) - (count.get(a) ?? 0); return d > 0 || (d === 0 && b < a) ? b : a; });
    for (const k of keys) if (k !== head) map.set(k, head);
  }
  return { map, sig: map.size ? hash53([...map].sort((a, b) => (a[0] < b[0] ? -1 : 1)).join("|")).toString(36) : "" };
}
/** Tally of `extra` values across rows: [key, label, count], most frequent first. The label of a key is the spelling
    the rows use most often for it (a spelling written out before a node id). With `alias` (castAliases) the keys of one
    group are counted as one. */
export function tallyExtra(rows: Row[], alias?: Map<string, string>): [string, string, number][] {
  const m = new Map<string, { n: number; spell: Map<string, number> }>();
  for (const r of rows) {
    const ks = xkeys(r); const ex = r.it.extra ?? []; const once = new Set<string>();   // a row counts once per key
    for (let i = 0, j = 0; i < ex.length; i++) {
      const label = String(ex[i] ?? "").trim(); if (!label) continue;
      const raw = ks[j++]; const k = raw && (alias?.get(raw) ?? raw); if (!k || once.has(k)) continue;
      once.add(k);
      let e = m.get(k); if (!e) { e = { n: 0, spell: new Map() }; m.set(k, e); }
      e.n++;
      const shown = xlabel(label);
      e.spell.set(shown, (e.spell.get(shown) ?? 0) + (isNodeId(label) ? 0.001 : 1));
    }
  }
  const out: [string, string, number][] = [];
  for (const [k, e] of m) { let best = "", top = -1; for (const [sp, n] of e.spell) if (n > top) { top = n; best = sp; } out.push([k, best, e.n]); }
  return out.sort((a, b) => b[2] - a[2]);
}
