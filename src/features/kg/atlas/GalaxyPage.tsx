/* /knowledge/atlas — the concept galaxy: map + filters + detail drawer, with a virtualised table as the
   keyboard / screen-reader alternative ("Browse as list"). */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowRight, ChevronDown, ChevronUp, List, LocateFixed, Orbit, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { fold } from "@/lib/refs";
import { Loading, Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { kgTo, useConcept, useConceptLinks, useConceptTop, useKgManifest, type ConceptSearchRow, type ConceptStub } from "@/lib/kg";
import { GalaxyCanvas } from "./GalaxyCanvas";
import { ConceptSearch, KIND, KIND_ORDER, KgPreparing, Skeleton, human, identityColors, otherColor, pill, relWords, useMedia, usePal } from "./shared";

const NONE: ConceptStub[] = [];
type Mode = "type" | "domain";

export default function GalaxyPage() {
  const top = useConceptTop();
  const links = useConceptLinks();
  const manifest = useKgManifest();
  const pal = usePal();
  const navigate = useNavigate();
  const wide = useMedia("(min-width: 768px)");
  const [sp, setSp] = useSearchParams();
  const selected = sp.get("c");
  const view = sp.get("view") === "list" ? "list" : "map";
  const [mode, setMode] = useState<Mode>("type");
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const [domain, setDomain] = useState("");
  const [step, setStep] = useState(0);
  const [fly, setFly] = useState<{ id: string; tick: number } | null>(null);
  const stubs = top.data ?? NONE;

  const stats = useMemo(() => {
    const tc = new Map<string, number>(), dc = new Map<string, number>(); let lo = Infinity, hi = 1;
    for (const s of stubs) { tc.set(s.type, (tc.get(s.type) ?? 0) + 1); dc.set(s.dom, (dc.get(s.dom) ?? 0) + 1); if (s.n < lo) lo = s.n; if (s.n > hi) hi = s.n; }
    const desc = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
    return { types: desc(tc), doms: desc(dc), lo: Number.isFinite(lo) ? Math.max(1, lo) : 1, hi, index: new Map(stubs.map((s) => [s.id, s])) };
  }, [stubs]);
  const domName = useMemo(() => {
    const m = new Map((manifest.data?.domains ?? []).map((d) => [d.slug, d.tag]));
    return (slug: string) => human(m.get(slug) ?? slug);
  }, [manifest.data]);
  const minN = step === 0 ? 0 : Math.round(Math.exp(Math.log(stats.lo) + (Math.log(stats.hi) - Math.log(stats.lo)) * (step / 100) * 0.85));

  const typeColors = useMemo(() => identityColors(stats.types.map(([k]) => k), pal), [stats, pal]);
  const domColors = useMemo(() => identityColors(stats.doms.map(([k]) => k), pal), [stats, pal]);
  const colors = useMemo(() => stubs.map((s) => (mode === "type" ? typeColors.get(s.type) : domColors.get(s.dom)) ?? otherColor(pal)), [stubs, mode, typeColors, domColors, pal]);
  const pass = useMemo(() => {
    const p = new Uint8Array(stubs.length);
    for (let i = 0; i < stubs.length; i++) { const s = stubs[i]; p[i] = !off.has(s.type) && (!domain || s.dom === domain) && s.n >= minN ? 1 : 0; }
    return p;
  }, [stubs, off, domain, minN]);
  const visible = useMemo(() => stubs.filter((_, i) => pass[i]), [stubs, pass]);
  const searchRows = useMemo<ConceptSearchRow[]>(() => stubs.map((s) => [s.id, s.label, s.type, s.n]), [stubs]);
  const filtered = off.size > 0 || !!domain || step > 0;

  const setParam = useCallback((k: string, v: string | null) => setSp((prev) => { const n = new URLSearchParams(prev); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true }), [setSp]);
  const select = useCallback((id: string | null) => setParam("c", id), [setParam]);
  /** select a concept and travel to it — or open its page when it is not among the mapped ones */
  const go = useCallback((id: string) => {
    if (!stats.index.has(id)) { navigate(kgTo.concept(id)); return; }
    setSp((prev) => { const n = new URLSearchParams(prev); n.set("c", id); n.delete("view"); return n; }, { replace: true });
    setFly({ id, tick: Date.now() });
  }, [stats, navigate, setSp]);
  // deep link (?c=…): travel there once the map has loaded
  const flown = useRef(false);
  useEffect(() => { if (!flown.current && selected && stats.index.has(selected)) { flown.current = true; setFly({ id: selected, tick: Date.now() }); } }, [selected, stats]);

  const legend = (mode === "type" ? stats.types : stats.doms).slice(0, pal.cat.length);
  const restCount = (mode === "type" ? stats.types : stats.doms).length - legend.length;
  const neighbours = useMemo(() => {
    if (!selected || !links.data) return [];
    const out: [string, string, string, number][] = [];
    for (const l of links.data) {
      const other = l.s === selected ? l.t : l.t === selected ? l.s : null;
      const st = other ? stats.index.get(other) : undefined;
      if (st) out.push([st.id, st.label, l.rel, l.w]);
    }
    return out.sort((a, b) => b[3] - a[3]).slice(0, 10);
  }, [selected, links.data, stats]);

  return (
    <Page wide className="pb-12">
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept galaxy" }]} eyebrow="Knowledge layer" title="Concept galaxy"
        lede={<span className="hidden sm:inline">Every point is an idea, person, place or practice found in the teachings — discussed together, placed together; mentioned more, shining larger.</span>} />
      <KgNotice compact className="mb-4" />

      {top.isError ? <KgPreparing what="The concept galaxy" /> : top.isLoading ? <Loading label="Charting the concepts…" /> : (
        <>
          {/* filters — one row above the picture */}
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <ConceptSearch rows={searchRows} onPick={(r) => go(r[0])} placeholder="Find a concept and fly to it…" className="w-full sm:w-72" />
            <div role="group" aria-label="Colour the map by" className="inline-flex h-11 items-center rounded-full border border-line bg-surface p-1 text-sm">
              {(["type", "domain"] as Mode[]).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cn("h-full rounded-full px-3.5 transition-colors", mode === m ? "bg-accent text-accent-ink" : "text-muted hover:text-ink")}>{m === "type" ? "By kind" : "By domain"}</button>
              ))}
            </div>
            <label className="flex h-11 items-center gap-2 rounded-full border border-line bg-surface pl-4 pr-2 text-sm text-muted">
              <span className="shrink-0">Domain</span>
              <select value={domain} onChange={(e) => setDomain(e.target.value)} className="h-8 max-w-[11rem] rounded-full bg-transparent pr-1 text-ink outline-none">
                <option value="">All domains</option>
                {stats.doms.map(([slug, n]) => <option key={slug} value={slug}>{domName(slug)} ({nf(n)})</option>)}
              </select>
            </label>
            <label className="flex h-11 items-center gap-3 rounded-full border border-line bg-surface px-4 text-sm text-muted">
              <span className="shrink-0">Mentions ≥ <span className="inline-block min-w-[2.5rem] tabular-nums text-ink">{nf(minN || stats.lo)}</span></span>
              <input type="range" min={0} max={100} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Minimum number of mentions" className="w-28 accent-[var(--accent)]" />
            </label>
            <div className="ml-auto inline-flex h-11 items-center rounded-full border border-line bg-surface p-1 text-sm" role="group" aria-label="View">
              <button type="button" aria-pressed={view === "map"} onClick={() => setParam("view", null)} className={cn("flex h-full items-center gap-1.5 rounded-full px-3.5", view === "map" ? "bg-raised text-ink" : "text-muted hover:text-ink")}><Orbit className="size-4" />Map</button>
              <button type="button" aria-pressed={view === "list"} onClick={() => setParam("view", "list")} className={cn("flex h-full items-center gap-1.5 rounded-full px-3.5", view === "list" ? "bg-raised text-ink" : "text-muted hover:text-ink")}><List className="size-4" />Browse as list</button>
            </div>
          </div>
          <div className="scrollbar-thin -mx-1 mb-3 flex items-center gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Kinds of concept shown">
            {stats.types.map(([t, n]) => {
              const on = !off.has(t);
              return (
                <button key={t} type="button" aria-pressed={on} onClick={() => setOff((old) => { const s = new Set(old); if (s.has(t)) s.delete(t); else s.add(t); return s; })}
                  className={cn(pill, "shrink-0 whitespace-nowrap px-2.5 text-xs hover:text-ink", !on && "text-faint line-through opacity-60")}>
                  {mode === "type" && <span className="size-2 rounded-full" style={{ background: typeColors.get(t) }} />}
                  {human(t)} <span className="tabular-nums text-faint">{nf(n)}</span>
                </button>
              );
            })}
            {off.size > 0 && stats.types.length > 1 && <button type="button" onClick={() => setOff(new Set())} className="shrink-0 px-2 text-xs text-accent hover:underline">Show all kinds</button>}
          </div>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            Showing <span className="tabular-nums text-ink">{nf(visible.length)}</span> of {nf(stubs.length)} most-discussed concepts
            {manifest.data ? <> (of {nf(manifest.data.counts.concepts)} extracted in all)</> : null}.
            {filtered && <button type="button" onClick={() => { setOff(new Set()); setDomain(""); setStep(0); }} className="ml-2 text-accent hover:underline">Clear filters</button>}
          </p>

          {view === "map" ? (
            <div className="relative h-[72vh] max-h-[880px] min-h-[440px] overflow-hidden rounded-2xl border border-line"
              style={{ background: "radial-gradient(120% 90% at 50% 38%, color-mix(in oklab, var(--raised) 60%, var(--bg)) 0%, var(--bg) 64%)" }}>
              <GalaxyCanvas stubs={stubs} links={links.data} pal={pal} colors={colors} pass={pass} selected={selected} onSelect={select} fly={fly} padRight={wide && selected ? 364 : 0} />
              <div className={cn("pointer-events-none absolute left-3 top-3 z-10 max-w-[70%] rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted backdrop-blur", selected && "hidden md:block")}>
                <div className="mb-1 font-semibold uppercase tracking-wider text-faint">{mode === "type" ? "Kind of concept" : "Dominant domain"}</div>
                <ul className="space-y-0.5">
                  {legend.map(([k], i) => <li key={k} className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: pal.cat[i] }} /><span className="truncate text-ink">{mode === "type" ? human(k) : domName(k)}</span></li>)}
                  {restCount > 0 && <li className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: otherColor(pal) }} /><span>{nf(restCount)} other {mode === "type" ? "kinds" : "domains"}</span></li>}
                </ul>
                <div className="mt-1.5 flex items-center gap-1.5 text-faint"><span className="size-1 rounded-full bg-current" /><span className="size-2 rounded-full bg-current" /><span className="size-3 rounded-full bg-current" /><span className="ml-0.5">more mentions</span></div>
              </div>
              {!selected && <p className="pointer-events-none absolute inset-x-0 bottom-3 z-10 hidden text-center text-xs text-faint sm:block">Scroll or pinch to zoom · drag to move · click a point to read about it</p>}
              <AnimatePresence>
                {selected && <ConceptDrawer key="drawer" id={selected} stub={stats.index.get(selected)} fallbackRelated={neighbours} onClose={() => select(null)} onGo={go} domName={domName} />}
              </AnimatePresence>
            </div>
          ) : (
            <ConceptTable rows={visible} domName={domName} onShow={go} />
          )}
        </>
      )}
    </Page>
  );
}

/* ------------------------------------------------------------------ detail drawer */
function ConceptDrawer({ id, stub, fallbackRelated, onClose, onGo, domName }: { id: string; stub?: ConceptStub; fallbackRelated: [string, string, string, number][]; onClose: () => void; onGo: (id: string) => void; domName: (slug: string) => string }) {
  const q = useConcept(id);
  const c = q.data;
  const reduce = useReducedMotion();
  const label = c?.label ?? stub?.label ?? id.replace(/^[A-Za-z]+_/, "");
  const related = c?.related?.length ? c.related.slice(0, 10) : fallbackRelated;
  return (
    <motion.aside aria-label={`About ${label}`} initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }} transition={{ duration: 0.22 }}
      className="scrollbar-thin absolute inset-x-2 bottom-2 z-20 max-h-[52%] overflow-y-auto rounded-2xl border border-line bg-surface/95 p-4 shadow-2xl backdrop-blur md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:max-h-none md:w-[340px]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-accent">{human(c?.type ?? stub?.type)}</div>
          <h2 className="mt-0.5 font-display text-2xl font-semibold leading-tight text-ink">{label}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close details" className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><X className="size-4" /></button>
      </div>
      <p className="mt-1 text-sm text-muted"><span className="tabular-nums text-ink">{nf(c?.n ?? stub?.n)}</span> mentions{stub?.dom ? <> · mostly in <Link to={kgTo.domain(stub.dom)} className="text-accent hover:underline">{domName(stub.dom)}</Link></> : null}</p>
      {q.isLoading ? <div className="mt-4 space-y-2"><Skeleton className="h-4" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" /></div>
        : c ? (
          <>
            {c.desc && <p className="mt-3 font-serif text-[15px] leading-relaxed text-ink">{c.desc}</p>}
            <dl className="mt-4 grid grid-cols-4 gap-1.5 text-center">
              {KIND_ORDER.map((k) => (
                <div key={k} className="rounded-xl bg-raised/70 px-1 py-2">
                  <dd className="font-display text-lg font-semibold tabular-nums text-ink">{nf(c.byKind?.[k])}</dd>
                  <dt className="flex items-center justify-center gap-1 text-[11px] text-muted"><span className={cn("size-1.5 rounded-full", KIND[k].dot)} />{KIND[k].many}</dt>
                </div>
              ))}
            </dl>
          </>
        ) : <p className="mt-3 text-sm text-muted">The full description of this concept is still being prepared.</p>}
      {related.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-faint">Closely related</h3>
          <ul className="space-y-0.5">
            {related.map(([rid, rlabel, rel]) => (
              <li key={rid}>
                <button type="button" onClick={() => onGo(rid)} className="group flex w-full items-baseline justify-between gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-raised">
                  <span className="min-w-0 truncate text-ink group-hover:text-accent">{rlabel}</span>
                  <span className="shrink-0 text-xs text-faint">{relWords(rel)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link to={kgTo.concept(id)} className="mt-4 flex items-center justify-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:opacity-90">Open concept page <ArrowRight className="size-4" /></Link>
      <KgNotice compact className="mt-3" />
    </motion.aside>
  );
}

/* ------------------------------------------------------------------ list alternative */
type SortKey = "label" | "type" | "n";
function ConceptTable({ rows, domName, onShow }: { rows: ConceptStub[]; domName: (slug: string) => string; onShow: (id: string) => void }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "n", dir: -1 });
  const sorted = useMemo(() => {
    const f = new Map(rows.map((r) => [r.id, fold(r.label)]));
    const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
    return [...rows].sort((x, y) => {
      if (sort.key === "n") return (x.n - y.n) * sort.dir || cmp(f.get(x.id)!, f.get(y.id)!);
      if (sort.key === "type") return cmp(x.type, y.type) * sort.dir || y.n - x.n;
      return cmp(f.get(x.id)!, f.get(y.id)!) * sort.dir;
    });
  }, [rows, sort]);
  const parent = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: sorted.length, getScrollElement: () => parent.current, estimateSize: () => 48, overscan: 14 });
  useEffect(() => { parent.current?.scrollTo({ top: 0 }); }, [sort]);
  const cols = "grid grid-cols-[minmax(0,1fr)_5rem_2.75rem] items-center gap-3 px-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_6rem_2.75rem]";
  const Head = ({ k, children, className }: { k: SortKey; children: string; className?: string }) => (
    <div role="columnheader" aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={className}>
      <button type="button" onClick={() => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 1 ? -1 : 1 } : { key: k, dir: k === "n" ? -1 : 1 }))} className={cn("inline-flex items-center gap-1 py-2.5 uppercase tracking-wider hover:text-ink", sort.key === k && "text-ink")}>
        {children}{sort.key === k ? (sort.dir === 1 ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />) : null}
      </button>
    </div>
  );
  if (!rows.length) return <div className="card py-16 text-center text-muted">No concept matches these filters.</div>;
  return (
    <div role="table" aria-label="Concepts" aria-rowcount={sorted.length + 1} className="card overflow-hidden">
      <div role="row" className={cn(cols, "border-b border-line bg-raised/50 text-xs font-semibold uppercase tracking-wider text-faint")}>
        <Head k="label">Concept</Head>
        <Head k="type" className="hidden md:block">Kind</Head>
        <div role="columnheader" className="hidden md:block">Dominant domain</div>
        <Head k="n" className="text-right">Mentions</Head>
        <div role="columnheader"><span className="sr-only">Show on map</span></div>
      </div>
      <div ref={parent} className="scrollbar-thin h-[68vh] min-h-[360px] overflow-y-auto">
        <div role="rowgroup" className="relative" style={{ height: v.getTotalSize() }}>
          {v.getVirtualItems().map((it) => {
            const r = sorted[it.index];
            return (
              <div key={r.id} role="row" aria-rowindex={it.index + 2} className={cn(cols, "absolute inset-x-0 border-b border-line/60 hover:bg-raised/40")} style={{ height: it.size, transform: `translateY(${it.start}px)` }}>
                <div role="cell" className="min-w-0">
                  <Link to={kgTo.concept(r.id)} className="block truncate text-sm font-medium text-ink hover:text-accent">{r.label}</Link>
                  <div className="truncate text-xs text-faint md:hidden">{human(r.type)}</div>
                </div>
                <div role="cell" className="hidden truncate text-sm text-muted md:block">{human(r.type)}</div>
                <div role="cell" className="hidden min-w-0 md:block"><Link to={kgTo.domain(r.dom)} className="block truncate text-sm text-muted hover:text-accent">{domName(r.dom)}</Link></div>
                <div role="cell" className="text-right text-sm tabular-nums text-ink">{nf(r.n)}</div>
                <div role="cell"><button type="button" onClick={() => onShow(r.id)} aria-label={`Show ${r.label} on the map`} title="Show on the map" className="grid size-8 place-items-center rounded-full text-muted hover:bg-raised hover:text-accent"><LocateFixed className="size-4" /></button></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
