import { memo, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronDown, Dices, Quote, Search, X } from "lucide-react";
import { getJSON, indexUrl, useQaIndex, useQaYear } from "@/lib/data";
import { catLabel, fmtDate, fold, to } from "@/lib/refs";
import { inLens, useTimeLens } from "@/lib/store";
import { LensBanner } from "@/features/shell/TimeLens";
import type { QaItem } from "@/lib/types";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { TalkInline } from "./Transcript";
import { askerLabel, talkKindColor, hueFor, isQuestionRow } from "./lib";

const PAGE = 30;
const hayCache = new WeakMap<QaItem, string>();
const hayOf = (it: QaItem) => {
  let h = hayCache.get(it);
  if (h == null) { h = fold(`${it.q} ${it.a} ${it.who} ${it.loc ?? ""}`); hayCache.set(it, h); }
  return h;
};
/* In a few early transcripts the index's "question" still contains the following turns ("… Prabhupāda: Yes. Reporter: …").
   Cut the question at Prabhupāda's first reply and show that reply as the answer. */
const EMBEDDED = /\s(?:Śrīla\s)?Prabhupāda:\s/;
const repaired = new WeakMap<QaItem, QaItem>();
function repair(it: QaItem): QaItem {
  const hit = repaired.get(it);
  if (hit) return hit;
  let out = it;
  const m = it.q.match(EMBEDDED);
  if (m?.index != null) {
    const q = it.q.slice(0, m.index).trim();
    const rest = it.q.slice(m.index + m[0].length);
    const next = rest.search(/\s\p{Lu}[\p{L}.()\d -]{1,28}:\s/u);
    const a = (next > 0 ? rest.slice(0, next) : rest).trim();
    if (q.length >= 8 && a) out = { ...it, q, a };
  }
  repaired.set(it, out);
  return out;
}
const yearSort = (a: string, b: string) => (a === "unknown" ? 1 : b === "unknown" ? -1 : a.localeCompare(b));
const yearName = (y: string) => (y === "unknown" ? "Undated" : y);
/** How much there is to read: a real question with a developed answer floats to the top of the wall. */
const substance = (it: QaItem) =>
  Math.min(it.a.length, 700) + Math.min(it.q.length, 220) + (/\?["”’']?\s*$/.test(it.q) ? 160 : it.q.includes("?") ? 0 : -450) + (it.q.length < 25 ? -200 : 0);
const chrono = (a: QaItem, b: QaItem) => (a.d ?? "9999").localeCompare(b.d ?? "9999") || a.lec.localeCompare(b.lec) || a.seg - b.seg || a.id.localeCompare(b.id);

function Asker({ it, className }: { it: QaItem; className?: string }) {
  const a = askerLabel(it.who);       // "Question [translated]" and the like are labels, not names
  const chip = (
    <span title={a.note} className={cn("inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold text-ink", className)} style={{ background: `color-mix(in oklab, ${hueFor(it.who)} 16%, transparent)` }}>
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: hueFor(it.who) }} /><span className="truncate">{a.name}</span>
    </span>
  );
  return it.whoSlug ? <Link to={to.person(it.whoSlug)} className="inline-flex max-w-full hover:underline" title={`${it.who} — letters and talks`}>{chip}</Link> : chip;
}

const QaCard = memo(function QaCard({ it, featured }: { it: QaItem; featured?: boolean }) {
  const [open, setOpen] = useState(!!featured);
  const long = it.a.length > 300;
  const size = featured ? "text-2xl sm:text-3xl" : it.q.length < 70 ? "text-2xl" : it.q.length < 180 ? "text-xl" : "text-lg";
  return (
    <article className={cn("card relative overflow-hidden", featured ? "p-6 sm:p-8" : "p-5")} style={{ "--cat": talkKindColor(it.cat) } as CSSProperties}>
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: "var(--cat)" }} aria-hidden />
      <Quote className={cn("absolute right-4 top-4 text-accent/15", featured ? "size-16" : "size-10")} aria-hidden />
      <div className="relative">
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-sans text-xs text-muted">
          <Asker it={it} />
          <span>{askerLabel(it.who).label ? "" : "asked "}{it.d ? `on ${fmtDate(it.d, { day: "numeric", month: "short", year: "numeric" })}` : ""}{it.loc ? ` in ${it.loc}` : ""}</span>
        </div>
        <h3 className={cn("font-display font-medium leading-snug text-ink", size)}><TalkInline text={it.q} /></h3>
        <div className="mt-4 border-t border-line pt-3">
          <div className="mb-1 font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">Prabhupāda</div>
          <p className={cn("font-serif leading-relaxed text-ink/90", featured ? "text-lg" : "text-[1.02rem]", !open && long && "line-clamp-5")}>
            <TalkInline text={it.a} />{open && long && <span className="text-faint"> …</span>}
          </p>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 font-sans text-xs">
          <span className="chip !px-2 !py-0 !text-[11px]"><span className="size-1.5 rounded-full" style={{ background: "var(--cat)" }} />{catLabel(it.cat)}</span>
          {long && !featured && (
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-muted hover:text-ink">
              {open ? "Less" : "More of the answer"}<ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
            </button>
          )}
          <span className="ml-auto flex items-center gap-2">
            <BookmarkButton kind="qa" id={it.id} title={it.q.slice(0, 90)} href={to.lecture(it.lec, it.seg)} />
            <Link to={to.lecture(it.lec, it.seg)} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Read in context<ArrowRight className="size-3.5" /></Link>
          </span>
        </div>
      </div>
    </article>
  );
});

/** Tiny bar chart doubling as the year selector. */
function YearBars({ years, value, total, onPick, outside }: { years: [string, number][]; value: string; total: number; onPick: (y: string) => void; outside: (y: string) => boolean }) {
  const max = Math.max(1, ...years.map(([, n]) => n));
  return (
    <div className="flex items-end gap-1 sm:gap-1.5" role="group" aria-label="Year">
      <button type="button" aria-pressed={value === "all"} onClick={() => onPick("all")} title={`All years · ${nf(total)} questions`}
        className={cn("mr-1 flex h-[4.75rem] shrink-0 flex-col items-center justify-end rounded-xl border px-3 pb-1.5 text-xs transition-colors sm:mr-2", value === "all" ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface text-muted hover:text-ink")}>
        <span className="font-display text-base font-semibold tabular-nums text-ink">{nf(total)}</span>
        <span>All years</span>
      </button>
      {years.map(([y, n]) => {
        const on = value === y, off = outside(y);
        return (
          <button key={y} type="button" aria-pressed={on} onClick={() => onPick(y)} aria-label={`${yearName(y)}: ${nf(n)} questions${off ? " (outside the time lens)" : ""}`} title={`${yearName(y)} · ${nf(n)} questions${off ? " · outside the time lens" : ""}`}
            className={cn("group flex h-[4.75rem] min-w-0 flex-1 flex-col items-center justify-end gap-1 focus-visible:outline-2 focus-visible:outline-accent", off && !on && "opacity-40")}>
            <span className={cn("text-[10px] tabular-nums leading-none transition-opacity", on ? "font-semibold text-ink" : "text-faint opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>{nf(n)}</span>
            <span className={cn("w-full max-w-6 rounded-t transition-colors", on ? "bg-accent" : "bg-convo/45 group-hover:bg-convo")} style={{ height: `${Math.max(3, (n / max) * 40)}px` }} />
            <span className={cn("text-[10px] tabular-nums leading-none sm:text-[11px]", on ? "font-semibold text-accent" : "text-muted")}>{y === "unknown" ? "n.d." : `’${y.slice(2)}`}</span>
          </button>
        );
      })}
    </div>
  );
}

function useColumns(ref: React.RefObject<HTMLDivElement | null>, ready: boolean) {
  const [n, setN] = useState(() => (typeof window === "undefined" ? 1 : window.innerWidth < 700 ? 1 : window.innerWidth < 1180 ? 2 : 3));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const calc = (w: number) => setN(w < 640 ? 1 : w < 1080 ? 2 : 3);
    calc(el.clientWidth);
    const ro = new ResizeObserver(([e]) => calc(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, ready]);
  return n;
}

export default function QaPage() {
  const index = useQaIndex();
  const lens = useTimeLens();
  const reduce = useReducedMotion();
  const [sp, setSp] = useSearchParams();
  const set = (patch: Record<string, string | null>) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
      return n;
    }, { replace: true, preventScrollReset: true });

  const years = useMemo(() => Object.entries(index.data?.years ?? {}).filter(([, n]) => n > 0).sort((a, b) => yearSort(a[0], b[0])), [index.data]);
  const biggest = useMemo(() => {
    const dated = years.filter(([y]) => y !== "unknown");
    // with a time lens set, open on the busiest year inside it rather than on a year the lens hides completely
    const f = lens.from?.slice(0, 4), t = lens.to?.slice(0, 4);
    const within = f || t ? dated.filter(([k]) => (!f || k >= f) && (!t || k <= t)) : [];
    return (within.length ? within : dated).reduce<[string, number] | null>((a, y) => (!a || y[1] > a[1] ? y : a), null)?.[0];
  }, [years, lens.from, lens.to]);
  const yParam = sp.get("y");
  const y = yParam && (yParam === "all" || years.some(([k]) => k === yParam)) ? yParam : biggest ?? years[0]?.[0];
  const cat = sp.get("cat"), who = sp.get("who");
  const urlQ = sp.get("q") ?? "";
  const sortParam = sp.get("sort");
  const sort = sortParam === "date" || sortParam === "-date" ? sortParam : "best";
  const [text, setText] = useState(urlQ);
  useEffect(() => { setText(urlQ); }, [urlQ]);
  const q = useDeferredValue(text);

  /* one year: the ready-made hook; all years: every shard, a few at a time, sharing the same cache */
  const single = useQaYear(y && y !== "all" ? y : undefined);
  const [budget, setBudget] = useState(3);
  const shards = useQueries({
    queries: (y === "all" ? years : []).map(([yr], i) => ({
      queryKey: ["index", `qa/${yr}.json`], queryFn: () => getJSON<QaItem[]>(indexUrl(`qa/${yr}.json`)),
      staleTime: Infinity, gcTime: 30 * 60_000, retry: 1, enabled: i < budget,
    })),
  });
  const settled = shards.filter((s) => s.isSuccess || s.isError).length;
  useEffect(() => { if (settled + 3 > budget) setBudget(settled + 3); }, [settled, budget]);
  const shardData = shards.map((s) => s.data);
  const shardKey = shardData.map((d) => (d ? d.length : "-")).join(",");
  const { items, leftOut, listed } = useMemo(() => {
    // keep the first of any repeated row (same turn id twice)
    const seen = new Set<string>();
    const all = (y === "all" ? shardData.flatMap((d) => d ?? []) : single.data ?? []).filter((it) => !seen.has(it.id) && !!seen.add(it.id)).map(repair);
    // A few index entries are not questions at all: a line of the talk that the transcript split off as a "speaker"
    // ("And another: …"). They are left out — and named under the filters, so that the year's count can be checked.
    const items = all.filter(isQuestionRow);
    return { items, leftOut: all.filter((it) => !isQuestionRow(it)), listed: all.length };
  },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [y, single.data, shardKey]);
  const loadingAll = y === "all" && settled < years.length;
  const loading = y === "all" ? items.length === 0 && loadingAll : single.isLoading;
  const failed = y === "all" ? shards.length > 0 && shards.every((s) => s.isError) : single.isError;

  const lensFrom = lens.from, lensTo = lens.to;
  const view = useMemo(() => {
    const terms = fold(q).split(/\s+/).filter(Boolean);
    const lensed = { from: lensFrom, to: lensTo };
    const base = items.filter((it) => inLens(it.d, lensed) && (terms.length === 0 || terms.every((t) => hayOf(it).includes(t))));
    const cats = new Map<string, number>(), askers = new Map<string, number>();
    for (const it of base) {
      if (!who || it.who === who) cats.set(it.cat, (cats.get(it.cat) ?? 0) + 1);
      if (!cat || it.cat === cat) askers.set(it.who, (askers.get(it.who) ?? 0) + 1);
    }
    const rows = base.filter((it) => (!cat || it.cat === cat) && (!who || it.who === who)).sort(chrono);
    if (sort === "-date") rows.reverse();
    else if (sort === "best") { const sc = new Map(rows.map((it) => [it, substance(it)])); rows.sort((a, b) => sc.get(b)! - sc.get(a)!); }
    return { rows, cats: [...cats].sort((a, b) => b[1] - a[1]), askers: [...askers].sort((a, b) => b[1] - a[1]) };
  }, [items, q, cat, who, sort, lensFrom, lensTo]);
  const rows = view.rows;

  /* progressive wall */
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => { setLimit(PAGE); }, [y, q, cat, who, sort]);
  const wallRef = useRef<HTMLDivElement>(null);
  const ncol = useColumns(wallRef, !!index.data);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setLimit((l) => l + PAGE); }, { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [rows.length > limit, ncol, !!index.data]);
  const columns = useMemo(() => {
    const cols: QaItem[][] = Array.from({ length: ncol }, () => []);
    const hts = new Array<number>(ncol).fill(0);
    for (const it of rows.slice(0, limit)) {
      let k = 0;
      for (let i = 1; i < ncol; i++) if (hts[i] < hts[k] - 1) k = i;
      cols[k].push(it);
      hts[k] += 150 + Math.ceil(it.q.length / 34) * (it.q.length < 70 ? 34 : 28) + Math.min(5, Math.ceil(it.a.length / 46)) * 27;
    }
    return cols;
  }, [rows, limit, ncol]);

  /* random question — drawn only from the questions the filters and the time lens leave; when they leave none, none is drawn */
  const [picked, setPick] = useState<QaItem | null>(null);
  const rowIds = useMemo(() => new Set(rows.map((it) => it.id)), [rows]);
  const pick = picked && rowIds.has(picked.id) ? picked : null;       // a draw never outlives the filter it was drawn under
  const spotRef = useRef<HTMLDivElement>(null);
  const random = (scroll: boolean) => {
    const good = rows.filter((it) => it.q.includes("?") && it.q.length > 30 && it.a.length > 140);
    const pool = good.length > 5 ? good : rows;
    if (!pool.length) return;
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && next.id === pick?.id) next = pool[(pool.indexOf(next) + 1) % pool.length];
    setPick(next);
    if (scroll) spotRef.current?.scrollIntoView({ behavior: reduce ? "instant" : "smooth", block: "center" });
  };
  const lensOn = !!(lensFrom || lensTo);
  const outside = (yr: string) => lensOn && (yr === "unknown" || (!!lensFrom && yr < lensFrom.slice(0, 4)) || (!!lensTo && yr > lensTo.slice(0, 4)));
  const filtered = !!(cat || who || urlQ);

  if (index.isLoading) return <Page><Loading label="Gathering the questions…" /></Page>;
  if (index.isError || !index.data) {
    return <Page><PageHeader eyebrow="Q&A" title="Questions people asked Prabhupāda" /><ErrorState error={index.error ?? "The Q&A index is not available yet."} /></Page>;
  }
  const askerTop = view.askers.slice(0, 12);

  return (
    <Page wide>
      <PageHeader
        eyebrow="Q&A"
        title="Questions people asked Prabhupāda"
        lede={<>Reporters, professors, parents, sceptics and disciples — {nf(index.data.total)} questions put to him between 1966 and 1977, each with the start of his answer and a way back into the conversation it came from.</>}
        actions={
          <button type="button" onClick={() => random(true)} disabled={!rows.length}
            title={rows.length ? `Draw one of the ${nf(rows.length)} ${rows.length === 1 ? "question" : "questions"} listed below` : loading ? "Loading the questions…" : `No question matches${filtered ? " these filters" : ""}${lensOn ? `${filtered ? " and" : ""} the time lens` : ""}`}
            className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink shadow-sm transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-50 disabled:hover:scale-100">
            <Dices className="size-4" />Random question
          </button>
        }
      />

      {/* the site-wide time lens (already applied in `view`) is announced once, above the year picker and the wall */}
      <LensBanner className="mb-4" />
      <section className="card p-4 sm:p-5" aria-label="Choose a year">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-semibold text-ink">{y === "all" ? "Every year" : yearName(y ?? "")}</h2>
          <p className="text-xs text-muted">Questions recorded per year — pick one, or search them all{lensOn ? " · the bars count whole years; the time lens narrows the list below" : ""}</p>
        </div>
        <div className="scrollbar-thin overflow-x-auto pb-1"><div className="min-w-[30rem]"><YearBars years={years} value={y ?? ""} total={index.data.total} onPick={(v) => set({ y: v })} outside={outside} /></div></div>
        {y === "all" && (
          <div className="mt-3 flex items-center gap-3 text-xs text-muted" aria-live="polite">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(settled / Math.max(1, years.length)) * 100}%` }} /></div>
            <span className="tabular-nums">{loadingAll ? `Loading years ${settled} / ${years.length} · ${nf(items.length)} questions so far` : `All ${years.length} years loaded · ${nf(items.length)} questions${leftOut.length ? ` (${nf(listed)} index entries, ${nf(leftOut.length)} left out)` : ""}`}</span>
          </div>
        )}
      </section>

      <div className="sticky top-14 z-20 -mx-4 mt-5 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-64">
            <span className="sr-only">Search questions and answers</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input type="search" value={text} onChange={(e) => { setText(e.target.value); set({ q: e.target.value }); }}
              placeholder={y === "all" ? "Search every question — “soul”, “why Krsna”, “death”…" : `Search questions from ${yearName(y ?? "")}…`}
              className="w-full rounded-full border border-line bg-surface py-2 pl-10 pr-9 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
            {text && <button type="button" aria-label="Clear search" onClick={() => { setText(""); set({ q: null }); }} className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink"><X className="size-3.5" /></button>}
          </label>
          {y !== "all" && text && <button type="button" onClick={() => set({ y: "all" })} className="rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted hover:border-accent hover:text-accent">Search all years</button>}
          <label className="flex items-center rounded-full border border-line bg-surface px-3 py-1 text-sm">
            <span className="sr-only">Order</span>
            <select value={sort} onChange={(e) => set({ sort: e.target.value === "best" ? null : e.target.value })} className="bg-transparent py-1 text-sm text-ink focus:outline-none">
              <option value="best" className="bg-surface text-ink">Most substantial first</option><option value="date" className="bg-surface text-ink">Oldest first</option><option value="-date" className="bg-surface text-ink">Newest first</option>
            </select>
          </label>
          <div className="ml-auto text-sm tabular-nums text-muted" aria-live="polite"><span className="font-semibold text-ink">{nf(rows.length)}</span> {rows.length === 1 ? "question" : "questions"}</div>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <div className="scrollbar-thin -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Occasion">
          {view.cats.map(([c, n]) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => set({ cat: cat === c ? null : c })}
              className={cn("chip shrink-0 !py-1 transition-colors", cat === c ? "!border-accent !bg-accent-soft !text-ink" : "hover:border-faint hover:text-ink")}>
              <span className="size-2 rounded-full" style={{ background: talkKindColor(c) }} />{catLabel(c)}<span className="tabular-nums text-faint">{nf(n)}</span>
            </button>
          ))}
        </div>
        <div className="scrollbar-thin -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Asked by">
          <span className="shrink-0 text-xs text-faint">Asked by</span>
          {who && !askerTop.some(([w]) => w === who) && (
            <button type="button" aria-pressed onClick={() => set({ who: null })} className="chip shrink-0 !border-accent !bg-accent-soft !py-1 !text-ink"><span className="size-2 rounded-full" style={{ background: hueFor(who) }} />{askerLabel(who).name}<X className="size-3" /></button>
          )}
          {askerTop.map(([w, n]) => (
            <button key={w} type="button" aria-pressed={who === w} onClick={() => set({ who: who === w ? null : w })}
              className={cn("chip shrink-0 !py-1 transition-colors", who === w ? "!border-accent !bg-accent-soft !text-ink" : "hover:border-faint hover:text-ink")}>
              <span className="size-2 rounded-full" style={{ background: hueFor(w) }} />{askerLabel(w).name}<span className="tabular-nums text-faint">{nf(n)}</span>
            </button>
          ))}
          {view.askers.length > 12 && (
            <label className="chip shrink-0 !py-0.5 !pr-1">
              <span className="sr-only">All askers</span>
              <select value={who ?? ""} onChange={(e) => set({ who: e.target.value || null })} className="max-w-40 bg-transparent py-0.5 text-xs text-ink focus:outline-none">
                <option value="" className="bg-surface text-ink">{nf(view.askers.length)} people…</option>
                {view.askers.slice(0, 600).map(([w, n]) => <option key={w} value={w} className="bg-surface text-ink">{askerLabel(w).label ? `${askerLabel(w).name} — “${w}”` : w || "Unnamed"} ({n})</option>)}
              </select>
            </label>
          )}
        </div>
        {filtered && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted">
            <button type="button" onClick={() => { setText(""); set({ q: null, cat: null, who: null }); }} className="inline-flex items-center gap-1 text-accent hover:underline"><X className="size-3" />Clear filters</button>
          </div>
        )}
        {/* why the list can be shorter than the year's bar: the entries that are not questions, each one named */}
        {leftOut.length > 0 && (
          <details className="pt-1 text-xs text-muted">
            <summary className="cursor-pointer select-none hover:text-ink">
              The index lists {nf(listed)} entries {y === "all" ? "in all" : `for ${yearName(y ?? "")}`}; {nf(leftOut.length)} {leftOut.length === 1 ? "is" : "are"} not {leftOut.length === 1 ? "a question" : "questions"} and {leftOut.length === 1 ? "is" : "are"} left out.
            </summary>
            <ul className="mt-2 space-y-1.5 border-l border-line pl-3">
              {leftOut.map((it) => (
                <li key={it.id}>
                  A line of the talk that the transcript marks as a turn by “{it.who}”: <span className="font-serif text-[0.95rem] text-ink/90">“{it.q.length > 110 ? `${it.q.slice(0, 110).trimEnd()}…` : it.q}”</span>{" "}
                  <Link to={to.lecture(it.lec, it.seg)} className="whitespace-nowrap text-accent hover:underline">See it in the talk →</Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <div ref={spotRef} className="scroll-mt-32">
        <AnimatePresence mode="wait">
          {pick && (
            <motion.div key={pick.id} initial={{ opacity: 0, y: 14, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }} className="mt-6">
              <div className="mb-2 flex items-center gap-3 font-sans text-xs text-muted">
                <span className="font-semibold uppercase tracking-[0.18em] text-accent">Drawn at random</span><span className="normal-case">from the {nf(rows.length)} {rows.length === 1 ? "question" : "questions"} listed</span><span className="h-px flex-1 bg-line" />
                <button type="button" onClick={() => random(false)} className="inline-flex items-center gap-1 hover:text-accent"><Dices className="size-3.5" />Another</button>
                <button type="button" aria-label="Dismiss" onClick={() => setPick(null)} className="hover:text-ink"><X className="size-3.5" /></button>
              </div>
              <QaCard it={pick} featured />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div ref={wallRef} className="mt-6">
        {loading && <Loading label="Loading questions…" />}
        {failed && <ErrorState error={(y === "all" ? shards.find((s) => s.isError)?.error : single.error) ?? "Could not load this year."} />}
        {!loading && !failed && rows.length === 0 && (
          <Empty>
            No questions match{filtered ? " these filters" : ""}{lensOn ? `${filtered ? "," : ""} within the time lens` : ""}{loadingAll ? " yet — still loading the other years" : ""}.
            {y !== "all" && y && outside(y) ? ` ${yearName(y)} lies outside the lens.` : ""}
          </Empty>
        )}
        <div className="grid items-start gap-4" style={{ gridTemplateColumns: `repeat(${ncol}, minmax(0, 1fr))` }}>
          {columns.map((colItems, i) => (
            <div key={i} className="flex min-w-0 flex-col gap-4">
              {colItems.map((it) => <QaCard key={it.id} it={it} />)}
            </div>
          ))}
        </div>
        {rows.length > limit && <div ref={sentinel} className="py-8 text-center text-sm text-faint">Showing {nf(limit)} of {nf(rows.length)} — keep scrolling</div>}
      </div>
    </Page>
  );
}
