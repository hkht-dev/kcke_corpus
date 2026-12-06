/** The framework every catalogue page is built on: data + URL state (useExplorer) and the page chrome (ExplorerShell). */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownWideNarrow, CalendarRange, Dices, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { kgTo, useCatalogIndex, useKgManifest, type CatalogName, type KgKind } from "@/lib/kg";
import { useTimeLens } from "@/lib/store";
import { Empty, ErrorState, Loading, Page, PageHeader, Sheet, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { cn } from "@/lib/cn";
import { pill, useMedia } from "../atlas/shared";
import { BROWSE, CATALOGS, KINDS, SORT_LABEL, applyFilters, pickRandom, readFilters, rowsOf, shardQuery, useCatalogRows, useUrlState, useUrlText, type IndexPlus, type Row, type Sort } from "./lib";
import { CatalogProvider, Facet, Preparing } from "./parts";

export interface ExplorerOpts {
  /** questions: match the title only, ignore small words */
  strictTitle?: boolean;
  /** how many of the largest domains the page of all domains reads at once (default 1) */
  eager?: number;
  /** the page shows figures of the whole catalogue (the instructions by area): read every domain */
  all?: boolean;
  /** page-specific filter; `sig` must change whenever `test` does; `keys` are its URL parameters (cleared by "Clear filters") */
  extra?: { sig: string; test: (r: Row) => boolean; keys: string[] } | null;
}
/** The file is not there (as against: could not be fetched). */
export const is404 = (e: unknown) => /^404\b/.test(String((e as Error | null)?.message ?? ""));

export function useExplorer(name: CatalogName, opts: ExplorerOpts = {}) {
  const params = useParams();
  const shard = params.shard && params.shard !== "all" ? params.shard : undefined;
  const indexQ = useCatalogIndex(name);
  const index: IndexPlus | undefined = indexQ.data && Array.isArray(indexQ.data.shards) ? (indexQ.data as IndexPlus) : undefined;
  const { sp, set } = useUrlState();
  const [text, setText] = useUrlText(sp, set);
  const dq = useDeferredValue(text);
  const f = readFilters(sp);
  const kindsKey = [...f.kinds].sort().join(",");
  const lens = useTimeLens();
  const lensOn = !!(lens.from || lens.to);
  const extra = opts.extra ?? null;
  const extraKeys = extra?.keys ?? [];
  const extraActive = extraKeys.some((k) => sp.get(k));
  const activeCount = (text.trim() ? 1 : 0) + (f.kinds.size ? 1 : 0) + (f.y1 != null || f.y2 != null ? 1 : 0) + (extraActive ? 1 : 0);
  /** every entry has to be looked at: the reader searches, filters, orders by date or has the time lens on */
  const needAll = activeCount > 0 || f.sort !== "rel" || lensOn || !!opts.all;
  const loaded = useCatalogRows(name, index, shard, { eager: opts.eager, all: needAll });
  const view = useMemo(
    () => applyFilters(loaded.rows, { q: dq, kinds: f.kinds, y1: f.y1, y2: f.y2, sort: f.sort, lens: { from: lens.from, to: lens.to }, extra: extra?.test, strictTitle: opts.strictTitle }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded.rows, dq, kindsKey, f.y1, f.y2, f.sort, lens.from, lens.to, extra?.sig, opts.strictTitle],
  );
  const picked = useMemo(() => (f.pick ? loaded.rows.find((r) => r.id === f.pick) : undefined), [f.pick, loaded.rows]);
  // a link to one entry was opened on the page of all domains and its domain is not read yet: read on until it is found
  const { complete, busy, more } = loaded;
  useEffect(() => { if (f.pick && !picked && !complete && !busy) more(); }, [f.pick, picked, complete, busy, more]);

  const qc = useQueryClient();
  const spotRef = useRef<HTMLDivElement>(null);
  const [drawing, setDrawing] = useState(false);
  const { order, want } = loaded;
  const surprise = useCallback(async () => {
    let pool = view.list.length ? view.list : loaded.rows;
    if (!shard && !needAll && !complete && order.length) {
      // a fair draw over the whole catalogue although only part of it is read: choose a domain by its size, read it, draw from it
      let x = Math.random() * order.reduce((a, s) => a + s.n, 0);
      const s = order.find((o) => (x -= o.n) < 0) ?? order[0];
      setDrawing(true);
      try { const data = await qc.fetchQuery(shardQuery(name, s.key)); if (Array.isArray(data) && data.length) { pool = rowsOf(data, s.key); want(s.key); } }
      catch { /* that file cannot be read just now: draw from what is on the page */ }
      setDrawing(false);
    }
    const r = pickRandom(pool);
    if (!r) return;
    set({ pick: r.id });
    requestAnimationFrame(() => requestAnimationFrame(() => spotRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })));
  }, [view.list, loaded.rows, shard, needAll, complete, order, want, qc, name, set]);
  const toggleKind = (k: KgKind) => { const n = new Set(f.kinds); if (n.has(k)) n.delete(k); else n.add(k); set({ k: [...n].sort().join(",") || null }); };
  const clear = () => { setText(""); set({ q: null, k: null, y1: null, y2: null, ...Object.fromEntries(extraKeys.map((k) => [k, null])) }); };
  /** changes whenever the visible list is a different list (not when more domains arrive) — remount key for the grid */
  const viewKey = [name, shard ?? "*", dq, kindsKey, f.y1, f.y2, f.sort, extra?.sig, lens.from, lens.to].join("|");
  /** the domain of a domain page, as the index names it */
  const domain = shard ? index?.shards.find((s) => s.key === shard) : undefined;
  /** the figures are those of everything this page lists, not of a part of it */
  const exact = shard ? loaded.done > 0 : loaded.complete && !loaded.failed;
  return { name, meta: CATALOGS[name], shard, domain, indexQ, index, loaded, needAll, exact, sp, set, text, setText, dq, f, view, picked, spotRef, surprise, drawing, toggleKind, activeCount, extraActive, clear, lens, lensOn, viewKey };
}
export type Explorer = ReturnType<typeof useExplorer>;

/* ------------------------------------------------------------------ pieces of the chrome */
export function SurpriseButton({ ex, className }: { ex: Explorer; className?: string }) {
  return (
    <button type="button" onClick={() => void ex.surprise()} disabled={ex.drawing || (!ex.loaded.rows.length && !ex.loaded.order.length)}
      className={cn("btn max-sm:h-11", className)}>
      {ex.drawing ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Dices className="size-4" aria-hidden />}Surprise me
    </button>
  );
}

function DomainRail({ ex }: { ex: Explorer }) {
  const [open, setOpen] = useState(false);
  const shards = useMemo(() => [...(ex.index?.shards ?? [])].sort((a, b) => b.n - a.n), [ex.index]);
  if (!ex.index || shards.length === 0) return null;
  const keep = new URLSearchParams(ex.sp); keep.delete("pick");
  const qs = keep.toString() ? `?${keep}` : "";
  const LIMIT = 10;
  const shown = open ? shards : shards.filter((s, i) => i < LIMIT || s.key === ex.shard);
  const L = ex.loaded, narrowed = ex.activeCount > 0 || ex.lensOn;
  /* One rule for every figure on these chips, so that the figures of a screen agree (review findings A5b-02, A3a-34):
     with no filter, the entries of the domain — counted where its file is read, from the index where it is not;
     with a filter or the time lens, the entries that match — and no figure where this page cannot know it. */
  const figure = (key: string): number | null =>
    !narrowed ? L.countOf(key)
      : ex.shard ? (key === ex.shard && ex.exact ? ex.view.list.length : null)
      : L.status.get(key) === "ok" && !L.busy ? ex.view.byShard.get(key) ?? 0 : null;
  const allFigure = !narrowed ? L.catalogTotal : !ex.shard && ex.exact ? ex.view.list.length : null;
  const chip = (active: boolean, dim = false) => cn("chip shrink-0 !py-1 transition-colors max-sm:min-h-11 max-sm:!px-3.5", active ? "!border-accent/50 !bg-accent-soft !text-accent" : "hover:border-faint hover:text-ink", dim && !active && "opacity-55");
  return (
    <nav aria-label="Domains" className="mb-4">
      <div className={cn("flex gap-1.5 pb-1", open ? "flex-wrap" : "overflow-x-auto scrollbar-thin sm:flex-wrap sm:overflow-visible")}>
        <Link to={`${kgTo.catalog(ex.name)}${qs}`} aria-current={!ex.shard ? "page" : undefined} className={chip(!ex.shard)}>All domains{allFigure != null && <> <span className="tabular-nums text-faint">{nf(allFigure)}</span></>}</Link>
        {shown.map((s) => {
          const n = figure(s.key);
          return (
            <Link key={s.key} to={`${kgTo.catalog(ex.name, s.key)}${qs}`} aria-current={ex.shard === s.key ? "page" : undefined} className={chip(ex.shard === s.key, narrowed && n === 0)}>
              {s.label}{n != null && <> <span className="tabular-nums text-faint">{nf(n)}</span></>}
            </Link>
          );
        })}
        {shards.length > shown.length || open ? (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="chip shrink-0 !border-dashed !py-1 hover:text-ink max-sm:min-h-11 max-sm:!px-3.5">
            {open ? "Show fewer" : `+${shards.length - shown.length} more`}
          </button>
        ) : null}
      </div>
      {narrowed && <p className="mt-1 text-xs text-faint">A figure beside a domain counts the entries that match {ex.activeCount > 0 ? "the filters" : ""}{ex.activeCount > 0 && ex.lensOn ? " and " : ""}{ex.lensOn ? "the time lens" : ""}.</p>}
    </nav>
  );
}

/** Entries per year as a small picture. The two year boxes beside it are the control: a bar 6 px wide is no target
    for a finger or an unsteady hand (review finding A9b-13, WCAG 2.5.8). */
function YearBars({ years, y1, y2 }: { years: Map<number, number>; y1: number | null; y2: number | null }) {
  const ys = [...years.keys()];
  if (ys.length < 3) return null;
  const min = Math.min(...ys), max = Math.max(...ys), top = Math.max(...years.values());
  const peak = ys.reduce((a, y) => ((years.get(y) ?? 0) > (years.get(a) ?? 0) ? y : a), ys[0]);
  const sel = y1 != null || y2 != null;
  const all: number[] = []; for (let y = min; y <= max; y++) all.push(y);
  return (
    <div className="hidden h-7 items-end gap-px xl:flex" role="img" aria-label={`Entries per year, ${min} to ${max}; the most in ${peak}: ${nf(top)}`}>
      {all.map((y) => {
        const n = years.get(y) ?? 0; const inSel = sel && (y1 == null || y >= y1) && (y2 == null || y <= y2);
        return (
          <span key={y} title={`${y} · ${nf(n)}`} className="flex h-full w-1.5 items-end">
            <span className={cn("w-full rounded-[1px]", inSel ? "bg-accent" : "bg-faint/45")} style={{ height: `${n ? Math.max(12, (n / top) * 100) : 4}%` }} />
          </span>
        );
      })}
    </div>
  );
}

const selectCls = "h-11 rounded-full border border-line bg-surface px-2.5 text-xs text-ink outline-none focus-visible:border-accent sm:h-8";   // 44 px on a phone (R12)
/** A row of filter chips. It wraps: on a wide screen under the toolbar, on a phone inside the "Filters" sheet. */
export const ROW = "flex flex-wrap items-center gap-1.5";
function Toolbar({ ex, slot, search = true, placeholder }: { ex: Explorer; slot?: ReactNode; search?: boolean; placeholder?: string }) {
  const { f, view, set } = ex;
  const L = ex.loaded;
  const wide = useMedia("(min-width: 640px)");
  const [sheet, setSheet] = useState(false);
  useEffect(() => { if (wide) setSheet(false); }, [wide]);
  const narrowed = ex.activeCount > 0 || ex.lensOn;
  /* Figures and years of the whole list: counted when everything is read; from the index while only part is read
     (if the index carries them); otherwise not shown — never a figure counted from a part. */
  const fromIndex = !ex.exact && !narrowed ? ex.index : undefined;
  const indexYears = useMemo(() => new Map(Object.entries(ex.index?.years ?? {}).map(([y, n]) => [Number(y), n] as const).filter(([y]) => Number.isFinite(y))), [ex.index]);
  const ys = [...view.years.keys(), ...indexYears.keys()];
  if (f.y1 != null) ys.push(f.y1); if (f.y2 != null) ys.push(f.y2);
  const minY = ys.length ? Math.min(...ys) : null, maxY = ys.length ? Math.max(...ys) : null;
  const years: number[] = []; if (minY != null && maxY != null) for (let y = minY; y <= maxY; y++) years.push(y);
  const barYears = ex.exact ? view.years : fromIndex && indexYears.size ? indexYears : null;

  const kinds = (
    <div className={ROW} role="group" aria-label="Source type">
      {KINDS.map((k) => <Facet key={k.k} active={f.kinds.has(k.k)} onClick={() => ex.toggleKind(k.k)} dot={k.color} count={ex.exact ? view.kindCounts[k.k] : fromIndex?.kinds?.[k.k]}>{k.label}</Facet>)}
    </div>
  );
  const yearBoxes = years.length > 0 && (
    <div className="flex items-center gap-1.5 text-xs text-muted">
      <CalendarRange className="size-3.5 text-faint" aria-hidden />
      <select aria-label="From year" value={f.y1 ?? ""} onChange={(e) => set({ y1: e.target.value || null, y2: f.y2 != null && e.target.value && Number(e.target.value) > f.y2 ? e.target.value : f.y2 != null ? String(f.y2) : null })} className={selectCls}>
        <option value="">From</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      <span aria-hidden>–</span>
      <select aria-label="To year" value={f.y2 ?? ""} onChange={(e) => set({ y2: e.target.value || null, y1: f.y1 != null && e.target.value && Number(e.target.value) < f.y1 ? e.target.value : f.y1 != null ? String(f.y1) : null })} className={selectCls}>
        <option value="">To</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      {barYears && <YearBars years={barYears} y1={f.y1} y2={f.y2} />}
    </div>
  );
  const order = (
    <label className="flex items-center gap-1.5 text-xs text-muted sm:ml-auto">
      <ArrowDownWideNarrow className="size-3.5 text-faint" aria-hidden /><span className="sr-only">Sort</span>
      <select value={f.sort} onChange={(e) => set({ sort: e.target.value === "rel" ? null : e.target.value })} className={selectCls}>
        {(Object.keys(SORT_LABEL) as Sort[]).map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
      </select>
    </label>
  );
  // what is set inside the sheet (the text box stays on the page, so it is not counted on the button)
  const inSheet = (f.kinds.size ? 1 : 0) + (f.y1 != null || f.y2 != null ? 1 : 0) + (f.sort !== "rel" ? 1 : 0) + (ex.extraActive ? 1 : 0);
  const n = view.list.length;
  return (
    <div className="z-30 -mx-4 mb-4 border-y border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:sticky md:top-14">
      {/* a phone gets one row: the text box and one "Filters" control (design rule R12; review finding A5b-11) */}
      <div className="flex flex-wrap items-center gap-2">
        {search && (
          <label className="relative min-w-0 flex-1 sm:min-w-[13rem]">
            <span className="sr-only">Filter the {ex.meta.many}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input type="search" value={ex.text} onChange={(e) => ex.setText(e.target.value)} placeholder={placeholder ?? `Filter ${ex.meta.many}… (diacritics optional)`}
              className="h-11 w-full rounded-full border border-line bg-surface pl-9 pr-11 text-sm sm:pr-9 text-ink outline-none placeholder:text-faint focus:border-accent sm:h-10 [&::-webkit-search-cancel-button]:hidden" />
            {ex.text && <button type="button" aria-label="Clear the text filter" onClick={() => ex.setText("")} className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink sm:right-2 sm:size-7"><X className="size-4" /></button>}
          </label>
        )}
        {wide ? <>{kinds}{yearBoxes}{order}</> : (
          <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" className="btn h-11 shrink-0">
            <SlidersHorizontal className="size-4" aria-hidden />Filters
            {inSheet > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent-soft px-1.5 text-xs font-semibold tabular-nums text-accent">{inSheet}<span className="sr-only"> set</span></span>}
          </button>
        )}
      </div>
      {wide && slot && <div className="mt-2.5">{slot}</div>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted" aria-live="polite">
        {L.done === 0 && L.busy ? <span>Reading {ex.shard ? "this domain" : ex.needAll ? "the domains" : "the largest domain"}…</span> : (
          <span><span className="font-semibold tabular-nums text-ink">{nf(n)}</span> {n === 1 ? ex.meta.one : ex.meta.many}
            {ex.exact
              ? (narrowed ? <> of {nf(L.total)}</> : null)
              : L.busy ? <> so far · reading {ex.shard ? "this domain" : "the other domains"}</>
              : <> read so far, of {nf(L.total)}</>}</span>
        )}
        {ex.lensOn && (
          <span className="inline-flex flex-wrap items-center gap-x-1.5 rounded-xl bg-accent-soft/60 px-2 py-0.5 text-ink">
            Time lens {ex.lens.from?.slice(0, 7) ?? "…"} – {ex.lens.to?.slice(0, 7) ?? "…"}
            {view.undated > 0 && <> · {nf(view.undated)} from sources without a date (verses, books, undated letters) not shown</>}
            <button type="button" onClick={ex.lens.clearLens} className="inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-accent sm:min-h-6">clear</button>
          </span>
        )}
        {ex.activeCount > 0 && <button type="button" onClick={ex.clear} className="inline-flex min-h-11 items-center gap-1 text-accent hover:underline sm:min-h-6"><X className="size-3" />Clear filters</button>}
      </div>
      {!wide && (
        <Sheet open={sheet} onClose={() => setSheet(false)} side="bottom" title="Filters"
          footer={<>
            {(inSheet > 0 || ex.activeCount > 0) && <button type="button" onClick={() => { ex.clear(); set({ sort: null }); }} className="btn h-11">Clear all</button>}
            <button type="button" data-autofocus onClick={() => setSheet(false)} className="btn btn-primary h-11">Show {nf(n)} {n === 1 ? ex.meta.one : ex.meta.many}</button>
          </>}>
          <div className="space-y-5">
            <div><div className="label mb-2">Source type</div>{kinds}</div>
            {yearBoxes && <div><div className="label mb-2">Years</div>{yearBoxes}</div>}
            <div><div className="label mb-2">Order</div>{order}</div>
            {slot && <div>{slot}</div>}
          </div>
        </Sheet>
      )}
    </div>
  );
}

/** What has been read on the page of all domains, and the way to read the rest. */
function LoadProgress({ ex }: { ex: Explorer }) {
  const L = ex.loaded;
  if (ex.shard || (L.complete && !L.failed)) return null;
  const all = L.order.length;
  const got = L.order.reduce((a, s) => a + (L.status.get(s.key) === "ok" ? L.countOf(s.key) : 0), 0);
  return (
    <div role="status" aria-live="polite" className="mb-4 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-2">
          {L.busy && <Loader2 className="size-3.5 shrink-0 animate-spin text-accent motion-reduce:animate-none" aria-hidden />}
          <span>
            {L.done} of {all} domains read · {nf(got)} of {nf(L.total)} {ex.meta.many}
            {L.failed ? <> · {L.failed} could not be read</> : null}
            {!L.busy && !L.complete && <> — the largest first. The others are read as you scroll on, search or filter.</>}
          </span>
        </span>
        <span className="flex shrink-0 gap-2">
          {L.failed > 0 && !L.busy && <button type="button" onClick={L.retry} className="btn btn-sm max-sm:h-11">Try again</button>}
          {!L.busy && !L.complete && <button type="button" onClick={L.more} className="btn btn-sm max-sm:h-11">Read all {all} domains</button>}
        </span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(2, (got / Math.max(1, L.total)) * 100)}%` }} /></div>
    </div>
  );
}

/** Under the list on the page of all domains: when the reader comes near the end of what is read, the next domain is read. */
function ReadOn({ ex }: { ex: Explorer }) {
  const { next, busy, done } = ex.loaded;
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!el || busy || typeof IntersectionObserver === "undefined") return;
    // looked at afresh after every file (`done`): the list has grown, so its end may be far away again
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) next(); }, { rootMargin: "700px" });
    io.observe(el);
    return () => io.disconnect();
  }, [el, busy, done, next]);
  return <div ref={setEl} aria-hidden className="h-px" />;
}

function Spotlight({ ex, render }: { ex: Explorer; render: (r: Row) => ReactNode }) {
  const reduce = useReducedMotion();
  const r = ex.picked;
  return (
    <div ref={ex.spotRef} className="scroll-mt-40">
      <AnimatePresence mode="wait" initial={false}>
        {r && (
          <motion.section key={r.id} aria-label={`Selected ${ex.meta.one}`} initial={reduce ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}
            className="card mb-6 border-accent/40 bg-accent-soft/25 p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 className="label inline-flex items-center gap-2"><Dices className="size-3.5 text-accent" aria-hidden />Drawn from the catalogue</h2>
              <span className="flex items-center gap-1.5">
                <button type="button" onClick={() => void ex.surprise()} disabled={ex.drawing} className="btn btn-sm max-sm:h-11">Another</button>
                <button type="button" onClick={() => ex.set({ pick: null })} aria-label="Close the selected item" className="btn btn-sm btn-icon max-sm:size-11"><X className="size-3.5" aria-hidden /></button>
              </span>
            </div>
            <div className="mx-auto max-w-4xl">{render(r)}</div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

/** One sentence under the lede: the catalogue is a selection of what was extracted, and how it was chosen (review
    finding A5b-06). The larger figure is the manifest's — the one the knowledge hub shows — or the index's own. */
function Selection({ ex }: { ex: Explorer }) {
  const manifest = useKgManifest().data;
  const extracted = manifest?.counts?.[ex.name] ?? ex.index?.extracted;
  const held = ex.loaded.catalogTotal;
  if (!ex.index || !extracted || extracted <= held) return null;
  return (
    <span className="mt-2 block text-sm">
      A selection: {nf(held)} of the {nf(extracted)} {ex.meta.many} the extraction found are held here — from each kind of source (verses, books, talks, letters) the ones it ranked highest, as many as the site can carry.
    </span>
  );
}

/* ------------------------------------------------------------------ the shell */
export function ExplorerShell({ ex, children, filters, hero, search = true, placeholder, card, toolbar = true, rail = true, progress = true, bare = false, heading = true }: {
  ex: Explorer; children: ReactNode;
  /** page-specific filter row */ filters?: ReactNode;
  /** replaces the standard search box (questions) */ hero?: ReactNode; search?: boolean; placeholder?: string;
  /** how this catalogue draws one item (used for the spotlight) */ card: (r: Row) => ReactNode; toolbar?: boolean;
  /** domain chips / the reading bar can be switched off by pages that show them in their own way */ rail?: boolean; progress?: boolean;
  /** the page draws its own first view and reads the domain files itself (the subjects of the questions) */ bare?: boolean;
  /** a heading for the list, for readers who move by headings; off where the page has section headings of its own */ heading?: boolean;
}) {
  const { meta, loaded, view } = ex;
  const manifestQ = useKgManifest();
  const domain = ex.domain?.label;
  const crumbsBase = [{ label: "Knowledge", to: kgTo.hub() }, { label: "Catalogues", to: BROWSE }];

  // the address names a domain this catalogue does not have: say so, and request nothing (review finding A9a-14)
  if (loaded.unknown) {
    return (
      <Page wide>
        <PageHeader crumbs={[...crumbsBase, { label: meta.short, to: kgTo.catalog(ex.name) }, { label: "Not found" }]} title="Domain not found"
          lede={<>“{meta.title}” has no domain under this address. The address may be mistyped, or the domain was renamed when the knowledge layer was rebuilt.</>} />
        <KgNotice compact className="mb-6 w-fit" />
        <div className="flex flex-wrap gap-2">
          <Link to={kgTo.catalog(ex.name)} className={pill}>All domains of “{meta.short}”</Link>
          <Link to={BROWSE} className={pill}>All catalogues</Link>
          <Link to={kgTo.hub()} className={pill}>Knowledge hub</Link>
        </div>
      </Page>
    );
  }

  const total = loaded.total;
  const narrowed = ex.activeCount > 0 || ex.lensOn;
  return (
    <Page wide>
      <PageHeader
        crumbs={[...crumbsBase, ...(domain ? [{ label: meta.short, to: kgTo.catalog(ex.name) }, { label: domain }] : [{ label: meta.short }])]}
        // the figure is that of this page: of the domain on a domain page, of the whole catalogue otherwise (review finding A5b-02)
        eyebrow={<>Knowledge layer · {ex.index ? <>{nf(total)} {total === 1 ? meta.one : meta.many}{domain ? <> in {domain}</> : null}</> : "catalogue"}</>}
        // the tab title follows the h1 (components/Layout): name the domain there too, so a domain page is not titled like the whole catalogue
        title={domain ? <>{meta.title}<span className="sr-only"> — {domain}</span></> : meta.title} lede={<>{meta.lede}<Selection ex={ex} /></>} actions={<SurpriseButton ex={ex} />} />
      <KgNotice className="mb-6" />
      {ex.indexQ.isLoading ? <Loading label="Opening the catalogue…" />
        : !ex.index ? (
          /* "being prepared" only when the knowledge layer itself is not there (its manifest is missing); any other
             failure is a failure, and can be tried again (review finding A9a-14) */
          manifestQ.isError && is404(manifestQ.error) ? <Preparing what={`The catalogue of ${meta.many}`} />
            : <ErrorState error={ex.indexQ.error ?? new Error("The index of this catalogue is not a list of domains.")} title={`The catalogue of ${meta.many} could not be opened.`} onRetry={() => void ex.indexQ.refetch()} />
        ) : (
          <CatalogProvider name={ex.name} domains={ex.index.shards}>
            {rail && <DomainRail ex={ex} />}
            {hero}
            {toolbar && <Toolbar ex={ex} slot={filters} search={search} placeholder={placeholder} />}
            {progress && <LoadProgress ex={ex} />}
            <Spotlight ex={ex} render={card} />
            {heading && <h2 className="sr-only">{domain ? `${meta.short}: ${domain}` : `${meta.short}: all domains`}</h2>}
            {loaded.missing ? <ErrorState error={loaded.error} title={<>The domain “{domain}” could not be read.</>} onRetry={loaded.retry} />
              : bare ? children
              : loaded.first ? <Loading label={domain ? `Opening “${domain}”…` : "Reading the largest domain first…"} />
              : loaded.rows.length === 0 && !loaded.busy ? (loaded.failed
                ? <ErrorState error={loaded.error} title={`The ${meta.many} could not be read.`} onRetry={loaded.retry} />
                : <Empty title={`No ${meta.many} here`}>This {domain ? "domain" : "catalogue"} holds no entry a reader can use.</Empty>)
              : view.list.length === 0 ? (
                <Empty>
                  <p>No {meta.one} matches{loaded.busy ? " yet — the other domains are still being read" : narrowed ? (ex.activeCount > 0 ? " these filters" : " the time lens") : ""}.</p>
                  {ex.lensOn && <p className="mt-1 text-sm">The time lens is on{view.undated > 0 ? <>: {nf(view.undated)} {view.undated === 1 ? meta.one : meta.many} from sources without a date (verses, books, undated letters) cannot be placed in it</> : null}. <button type="button" onClick={ex.lens.clearLens} className="inline-flex min-h-11 items-center text-accent hover:underline sm:min-h-6">Clear the lens</button></p>}
                  {ex.activeCount > 0 && <button type="button" onClick={ex.clear} className="btn mt-3">Clear filters</button>}
                </Empty>
              ) : children}
            {!bare && !ex.shard && !ex.needAll && !loaded.complete && loaded.done > 0 && <ReadOn ex={ex} />}
          </CatalogProvider>
        )}
    </Page>
  );
}
