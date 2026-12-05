/** The framework every catalogue page is built on: data + URL state (useExplorer) and the page chrome (ExplorerShell). */
import { useCallback, useDeferredValue, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDownWideNarrow, CalendarRange, Dices, Loader2, Search, X } from "lucide-react";
import { kgTo, useCatalogIndex, type CatalogIndex, type CatalogName, type KgKind } from "@/lib/kg";
import { useTimeLens } from "@/lib/store";
import { Empty, Loading, Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { cn } from "@/lib/cn";
import { BROWSE, CATALOGS, KINDS, SORT_LABEL, applyFilters, pickRandom, readFilters, useCatalogRows, useUrlState, useUrlText, type Row, type Sort } from "./lib";
import { CatalogProvider, Facet, Preparing } from "./parts";

export interface ExplorerOpts {
  /** questions: match the title only, ignore small words */
  strictTitle?: boolean;
  eager?: number; budget?: number;
  /** page-specific filter; `sig` must change whenever `test` does; `keys` are its URL parameters (cleared by "Clear filters") */
  extra?: { sig: string; test: (r: Row) => boolean; keys: string[] } | null;
}
export function useExplorer(name: CatalogName, opts: ExplorerOpts = {}) {
  const params = useParams();
  const shard = params.shard && params.shard !== "all" ? params.shard : undefined;
  const indexQ = useCatalogIndex(name);
  const index: CatalogIndex | undefined = indexQ.data && Array.isArray(indexQ.data.shards) ? indexQ.data : undefined;
  const loaded = useCatalogRows(name, index, shard, { eager: opts.eager, budget: opts.budget });
  const { sp, set } = useUrlState();
  const [text, setText] = useUrlText(sp, set);
  const dq = useDeferredValue(text);
  const f = readFilters(sp);
  const kindsKey = [...f.kinds].sort().join(",");
  const lens = useTimeLens();
  const extra = opts.extra ?? null;
  const view = useMemo(
    () => applyFilters(loaded.rows, { q: dq, kinds: f.kinds, y1: f.y1, y2: f.y2, sort: f.sort, lens: { from: lens.from, to: lens.to }, extra: extra?.test, strictTitle: opts.strictTitle }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded.rows, dq, kindsKey, f.y1, f.y2, f.sort, lens.from, lens.to, extra?.sig, opts.strictTitle],
  );
  const picked = useMemo(() => (f.pick ? loaded.rows.find((r) => r.id === f.pick) : undefined), [f.pick, loaded.rows]);
  const spotRef = useRef<HTMLDivElement>(null);
  const surprise = useCallback(() => {
    const r = pickRandom(view.list.length ? view.list : loaded.rows);
    if (!r) return;
    set({ pick: r.id });
    requestAnimationFrame(() => requestAnimationFrame(() => spotRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })));
  }, [view.list, loaded.rows, set]);
  const toggleKind = (k: KgKind) => { const n = new Set(f.kinds); if (n.has(k)) n.delete(k); else n.add(k); set({ k: [...n].sort().join(",") || null }); };
  const extraKeys = extra?.keys ?? [];
  const extraActive = (opts.extra?.keys ?? []).some((k) => sp.get(k));
  const activeCount = (text.trim() ? 1 : 0) + (f.kinds.size ? 1 : 0) + (f.y1 != null || f.y2 != null ? 1 : 0) + (extraActive ? 1 : 0);
  const clear = () => { setText(""); set({ q: null, k: null, y1: null, y2: null, ...Object.fromEntries(extraKeys.map((k) => [k, null])) }); };
  const lensOn = !!(lens.from || lens.to);
  /** changes whenever the visible list is a different list (not when more domains arrive) — remount key for the grid */
  const viewKey = [name, shard ?? "*", dq, kindsKey, f.y1, f.y2, f.sort, extra?.sig, lens.from, lens.to].join("|");
  return { name, meta: CATALOGS[name], shard, indexQ, index, loaded, sp, set, text, setText, dq, f, view, picked, spotRef, surprise, toggleKind, activeCount, clear, lens, lensOn, viewKey };
}
export type Explorer = ReturnType<typeof useExplorer>;

/* ------------------------------------------------------------------ pieces of the chrome */
export function SurpriseButton({ ex, className }: { ex: Explorer; className?: string }) {
  return (
    <button type="button" onClick={ex.surprise} disabled={!ex.loaded.rows.length}
      className={cn("inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-40", className)}>
      <Dices className="size-4" />Surprise me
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
  const chip = (active: boolean) => cn("chip shrink-0 !py-1 transition-colors", active ? "!border-accent !bg-accent-soft !text-ink" : "hover:border-faint hover:text-ink");
  return (
    <nav aria-label="Domains" className="mb-4">
      <div className={cn("flex gap-1.5 pb-1", open ? "flex-wrap" : "overflow-x-auto scrollbar-thin sm:flex-wrap sm:overflow-visible")}>
        <Link to={`${kgTo.catalog(ex.name)}${qs}`} aria-current={!ex.shard ? "page" : undefined} className={chip(!ex.shard)}>All domains <span className="tabular-nums text-faint">{nf(ex.index.total)}</span></Link>
        {shown.map((s) => (
          <Link key={s.key} to={`${kgTo.catalog(ex.name, s.key)}${qs}`} aria-current={ex.shard === s.key ? "page" : undefined} className={chip(ex.shard === s.key)}>
            {s.label} <span className="tabular-nums text-faint">{nf(s.n)}</span>
          </Link>
        ))}
        {shards.length > shown.length || open ? (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="chip shrink-0 !border-dashed !py-1 hover:text-ink">
            {open ? "Show fewer" : `+${shards.length - shown.length} more`}
          </button>
        ) : null}
      </div>
    </nav>
  );
}

function YearBars({ years, y1, y2, onPick }: { years: Map<number, number>; y1: number | null; y2: number | null; onPick: (y: number) => void }) {
  const ys = [...years.keys()];
  if (ys.length < 3) return null;
  const min = Math.min(...ys), max = Math.max(...ys), top = Math.max(...years.values());
  const sel = y1 != null || y2 != null;
  const all: number[] = []; for (let y = min; y <= max; y++) all.push(y);
  return (
    <div className="hidden h-7 items-end gap-px xl:flex" role="group" aria-label="Items per year — select a year">
      {all.map((y) => {
        const n = years.get(y) ?? 0; const inSel = sel && (y1 == null || y >= y1) && (y2 == null || y <= y2);
        return (
          <button key={y} type="button" title={`${y} · ${nf(n)}`} aria-label={`${y}: ${nf(n)} items`} aria-pressed={inSel} onClick={() => onPick(y)} className="group/y flex h-full w-1.5 items-end">
            <span className={cn("w-full rounded-[1px] transition-colors", inSel ? "bg-accent" : "bg-faint/45 group-hover/y:bg-accent/70")} style={{ height: `${n ? Math.max(12, (n / top) * 100) : 4}%` }} />
          </button>
        );
      })}
    </div>
  );
}

const selectCls = "h-8 rounded-full border border-line bg-surface px-2.5 text-xs text-ink outline-none focus-visible:border-accent";
/** A row of filter chips: wraps on wide screens; on a phone it stays one line that scrolls sideways, out to the screen
    edges, so the list below starts on the first screen. Children must not shrink. */
export const ROW = "-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 scrollbar-thin sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0";
function Toolbar({ ex, slot, search = true, placeholder }: { ex: Explorer; slot?: ReactNode; search?: boolean; placeholder?: string }) {
  const { f, view, set } = ex;
  const ys = [...view.years.keys()];
  if (f.y1 != null) ys.push(f.y1); if (f.y2 != null) ys.push(f.y2);
  const minY = ys.length ? Math.min(...ys) : null, maxY = ys.length ? Math.max(...ys) : null;
  const years: number[] = []; if (minY != null && maxY != null) for (let y = minY; y <= maxY; y++) years.push(y);
  const pickYear = (y: number) => (f.y1 === y && f.y2 === y ? set({ y1: null, y2: null }) : set({ y1: String(y), y2: String(y) }));
  return (
    <div className="z-30 -mx-4 mb-4 border-y border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:sticky md:top-14">
      <div className="flex flex-wrap items-center gap-2">
        {search && (
          <label className="relative min-w-[13rem] flex-1">
            <span className="sr-only">Filter the loaded {ex.meta.many}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input type="search" value={ex.text} onChange={(e) => ex.setText(e.target.value)} placeholder={placeholder ?? `Filter ${ex.meta.many}… (diacritics optional)`}
              className="h-10 w-full rounded-full border border-line bg-surface pl-9 pr-9 text-sm text-ink outline-none placeholder:text-faint focus:border-accent [&::-webkit-search-cancel-button]:hidden" />
            {ex.text && <button type="button" aria-label="Clear the text filter" onClick={() => ex.setText("")} className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink"><X className="size-4" /></button>}
          </label>
        )}
        {/* on a phone: one row that scrolls sideways (to the screen edge), not two wrapped rows */}
        <div className="w-full sm:w-auto">
          <div className={ROW} role="group" aria-label="Source type">
            {KINDS.map((k) => <Facet key={k.k} active={f.kinds.has(k.k)} onClick={() => ex.toggleKind(k.k)} dot={k.color} count={view.kindCounts[k.k]}>{k.label}</Facet>)}
          </div>
        </div>
        {years.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <CalendarRange className="size-3.5 text-faint" aria-hidden />
            <select aria-label="From year" value={f.y1 ?? ""} onChange={(e) => set({ y1: e.target.value || null, y2: f.y2 != null && e.target.value && Number(e.target.value) > f.y2 ? e.target.value : f.y2 != null ? String(f.y2) : null })} className={selectCls}>
              <option value="">From</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <span aria-hidden>–</span>
            <select aria-label="To year" value={f.y2 ?? ""} onChange={(e) => set({ y2: e.target.value || null, y1: f.y1 != null && e.target.value && Number(e.target.value) < f.y1 ? e.target.value : f.y1 != null ? String(f.y1) : null })} className={selectCls}>
              <option value="">To</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <YearBars years={view.years} y1={f.y1} y2={f.y2} onPick={pickYear} />
          </div>
        )}
        <label className="ml-auto flex items-center gap-1.5 text-xs text-muted">
          <ArrowDownWideNarrow className="size-3.5 text-faint" aria-hidden /><span className="sr-only">Sort</span>
          <select value={f.sort} onChange={(e) => set({ sort: e.target.value === "rel" ? null : e.target.value })} className={selectCls}>
            {(Object.keys(SORT_LABEL) as Sort[]).map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
          </select>
        </label>
      </div>
      {slot && <div className="mt-2.5">{slot}</div>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted" aria-live="polite">
        <span><span className="font-semibold tabular-nums text-ink">{nf(view.list.length)}</span> {view.list.length === 1 ? ex.meta.one : ex.meta.many}
          {ex.activeCount > 0 || ex.lensOn ? <> of {nf(ex.loaded.rows.length)} loaded</> : null}
          {ex.shard ? null : ex.loaded.busy ? " · more arriving" : null}</span>
        {ex.lensOn && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft/60 px-2 py-0.5 text-ink">
            Time lens {ex.lens.from?.slice(0, 7) ?? "…"} – {ex.lens.to?.slice(0, 7) ?? "…"} · undated sources (verses, books) hidden
            <button type="button" onClick={ex.lens.clearLens} className="underline decoration-dotted underline-offset-2 hover:text-accent">clear</button>
          </span>
        )}
        {ex.activeCount > 0 && <button type="button" onClick={ex.clear} className="inline-flex items-center gap-1 text-accent hover:underline"><X className="size-3" />Clear filters</button>}
      </div>
    </div>
  );
}

function LoadProgress({ ex }: { ex: Explorer }) {
  const L = ex.loaded;
  if (ex.shard || (!L.busy && !L.paused && !L.failed)) return null;
  const total = L.order.reduce((a, s) => a + s.n, 0) || 1;
  const got = L.order.reduce((a, s) => a + (L.status.get(s.key) === "ok" ? s.n : 0), 0);
  return (
    <div role="status" aria-live="polite" className="mb-4 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2">
          {L.busy && <Loader2 className="size-3.5 animate-spin text-accent" />}
          {L.done} of {L.order.length} domains loaded · {nf(L.itemsLoaded)} {ex.meta.many}{L.failed ? ` · ${L.failed} could not be read` : ""}
        </span>
        {L.paused && (
          <button type="button" onClick={L.more} className="rounded-full border border-line px-3 py-1 text-ink hover:border-accent hover:text-accent">
            Load the other {L.order.length - L.wanted} domains ({nf(total - got)} more)
          </button>
        )}
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line" aria-hidden><div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${Math.max(2, (got / total) * 100)}%` }} /></div>
    </div>
  );
}

function Spotlight({ ex, render }: { ex: Explorer; render: (r: Row) => ReactNode }) {
  const reduce = useReducedMotion();
  const r = ex.picked;
  return (
    <div ref={ex.spotRef} className="scroll-mt-40">
      <AnimatePresence mode="wait" initial={false}>
        {r && (
          <motion.section key={r.id} aria-label={`Selected ${ex.meta.one}`} initial={reduce ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}
            className="mb-6 rounded-3xl border border-accent/40 bg-accent-soft/25 p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-accent"><Dices className="size-3.5" />Drawn from the catalogue</span>
              <span className="flex items-center gap-1.5">
                <button type="button" onClick={ex.surprise} className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted hover:border-accent hover:text-accent">Another</button>
                <button type="button" onClick={() => ex.set({ pick: null })} aria-label="Close the selected item" className="grid size-7 place-items-center rounded-full border border-line bg-surface text-muted hover:text-ink"><X className="size-3.5" /></button>
              </span>
            </div>
            <div className="mx-auto max-w-3xl">{render(r)}</div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ the shell */
export function ExplorerShell({ ex, children, filters, hero, search = true, placeholder, card, toolbar = true, rail = true, progress = true }: {
  ex: Explorer; children: ReactNode;
  /** page-specific filter row */ filters?: ReactNode;
  /** replaces the standard search box (questions) */ hero?: ReactNode; search?: boolean; placeholder?: string;
  /** how this catalogue draws one item (used for the spotlight) */ card: (r: Row) => ReactNode; toolbar?: boolean;
  /** domain chips / the loading bar can be switched off by pages that show them in their own way */ rail?: boolean; progress?: boolean;
}) {
  const { meta, loaded, view } = ex;
  const domain = ex.shard ? ex.index?.shards.find((s) => s.key === ex.shard)?.label : undefined;
  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Catalogues", to: BROWSE }, ...(domain ? [{ label: meta.short, to: kgTo.catalog(ex.name) }, { label: domain }] : [{ label: meta.short }])]}
        eyebrow={<>Knowledge layer · {ex.index ? `${nf(ex.index.total)} ${meta.many}` : "catalogue"}</>}
        // the tab title follows the h1 (components/Layout): name the domain there too, so a domain page is not titled like the whole catalogue
        title={domain ? <>{meta.title}<span className="sr-only"> — {domain}</span></> : meta.title} lede={meta.lede} actions={<SurpriseButton ex={ex} />} />
      <KgNotice className="mb-6" />
      {ex.indexQ.isLoading ? <Loading label="Opening the catalogue…" /> : !ex.index ? <Preparing what={`The catalogue of ${meta.many}`} /> : (
        <CatalogProvider name={ex.name} domains={ex.index.shards}>
          {rail && <DomainRail ex={ex} />}
          {hero}
          {toolbar && <Toolbar ex={ex} slot={filters} search={search} placeholder={placeholder} />}
          {progress && <LoadProgress ex={ex} />}
          <Spotlight ex={ex} render={card} />
          {loaded.missing ? <Preparing detail={<>This domain could not be opened — it may not have been generated yet. Try <Link className="text-accent hover:underline" to={kgTo.catalog(ex.name)}>all domains</Link>.</>} />
            : loaded.first ? <Loading label={domain ? `Opening “${domain}”…` : `Fetching the largest domains first…`} />
            : loaded.rows.length === 0 && !loaded.busy ? <Preparing what={`The catalogue of ${meta.many}`} />
            : view.list.length === 0 ? (
              <Empty>
                <p>No {meta.one} matches{ex.loaded.busy ? " yet — more domains are still loading" : " these filters"}.</p>
                {ex.lensOn && <p className="mt-1 text-sm">The time lens is on, which hides undated sources. <button type="button" onClick={ex.lens.clearLens} className="text-accent hover:underline">Clear the lens</button></p>}
                {ex.activeCount > 0 && <button type="button" onClick={ex.clear} className="mt-3 rounded-full border border-line bg-surface px-4 py-2 text-sm text-ink hover:border-accent">Clear filters</button>}
              </Empty>
            ) : children}
        </CatalogProvider>
      )}
    </Page>
  );
}
