/* /knowledge/atlas — the concept galaxy: map + filters + detail drawer, with a virtualised list as the keyboard and
   screen-reader alternative ("Browse as list").
   The view lives in the address, so that it can be shared and survives a reload (review finding A5a-18):
     ?c=<concept id>   the selected concept          ?view=list      the list instead of the map
     ?by=area          colour and shape by subject area (default: by kind of concept)
     ?area=<slug>      only one subject area          ?min=<n>        only concepts with at least n mentions
     ?hide=<kinds>     kinds of concept switched off (keys of FAMILIES, comma-separated) */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowRight, ChevronDown, ChevronUp, List, LocateFixed, Orbit, Search, SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Loading, Page, PageHeader, Sheet, nf, useDisclosure } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { FamilyMark } from "@/features/kg/FamilyMark";
import { FAMILIES, conceptFamily } from "@/features/kg/panel/kgview";
import { kgTo, useConcept, useConceptLinks, useConceptTop, useKgManifest, type ConceptSearchRow, type ConceptStub } from "@/lib/kg";
import { GalaxyCanvas, markScale, starRadius } from "./GalaxyCanvas";
import { plainKey, spellKey } from "./search";
import { ConceptSearch, KIND, KIND_ORDER, KgPreparing, RANKED_MARKS, SHAPES, Skeleton, familyMark, human, labelOf, otherMark, pill, rankMarks, relTag, useMedia, usePal, useSize, type Mark } from "./shared";

const NONE: ConceptStub[] = [];
type Mode = "type" | "domain";
/** the details sheet of a phone takes this share of the map's height (max-h-[52%] below) */
const SHEET_SHARE = 0.52;
/** the form of every concept id in the digest (28,068 of 28,068: "Concept_Krishna", "Person_…", "Place_…") */
const CONCEPT_ID = /^[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_-]+$/;
/** A frame that holds a control: it shows the focus of the control inside it (the select and the slider have no outline
    of their own; review finding A5a-33 — the select showed nothing at all). */
const FIELD = "flex h-11 items-center rounded-full border border-line bg-surface text-sm text-muted focus-within:border-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring";

export default function GalaxyPage() {
  const top = useConceptTop();
  const links = useConceptLinks();
  const manifest = useKgManifest();
  const pal = usePal();
  const navigate = useNavigate();
  const wide = useMedia("(min-width: 768px)");        // the details stand beside the map, not over its lower half
  const roomy = useMedia("(min-width: 1024px)");      // the filters stand above the map, not in a sheet
  const touch = useMedia("(pointer: coarse)");
  const sheet = useDisclosure();
  const [boxRef, box] = useSize<HTMLDivElement>();
  const [sp, setSp] = useSearchParams();
  const selected = sp.get("c");
  const view = sp.get("view") === "list" ? "list" : "map";
  const mode: Mode = sp.get("by") === "area" ? "domain" : "type";
  const [fly, setFly] = useState<{ id: string; tick: number } | null>(null);
  /** the address named a concept that does not exist: said once, without repeating what the address said */
  const [strayed, setStrayed] = useState(false);
  const stubs = top.data ?? NONE;

  const stats = useMemo(() => {
    const fc = new Map<string, number>(), dc = new Map<string, number>(); let lo = Infinity, hi = 1;
    const fam = stubs.map((s) => conceptFamily(s.type).key);
    stubs.forEach((s, i) => { fc.set(fam[i], (fc.get(fam[i]) ?? 0) + 1); dc.set(s.dom, (dc.get(s.dom) ?? 0) + 1); if (s.n < lo) lo = s.n; if (s.n > hi) hi = s.n; });
    return {
      fam, // family key of every stub
      fams: FAMILIES.filter((f) => fc.has(f.key)).map((f) => ({ fam: f, n: fc.get(f.key)! })), // fixed order: the mark follows the kind
      doms: [...dc].sort((a, b) => b[1] - a[1]),
      lo: Number.isFinite(lo) ? Math.max(1, lo) : 1, hi, index: new Map(stubs.map((s) => [s.id, s])),
    };
  }, [stubs]);
  const domName = useMemo(() => {
    const m = new Map((manifest.data?.domains ?? []).map((d) => [d.slug, d.tag]));
    return (slug: string) => { const tag = m.get(slug); return tag ? labelOf(tag) : human(slug); };
  }, [manifest.data]);

  const setParam = useCallback((k: string, v: string | null) => setSp((prev) => { const n = new URLSearchParams(prev); if (v) n.set(k, v); else n.delete(k); return n; }, { replace: true }), [setSp]);

  /* ---- the filters, read from the address (a value the data does not know is ignored) ---- */
  const areaParam = sp.get("area") ?? "", hideParam = sp.get("hide") ?? "";
  const domain = useMemo(() => (areaParam && stats.doms.some(([k]) => k === areaParam) ? areaParam : ""), [areaParam, stats]);
  /** families (kinds of concept) switched off — keys of FAMILIES */
  const off = useMemo(() => new Set(hideParam.split(",").filter((k) => stats.fams.some((f) => f.fam.key === k))), [hideParam, stats]);
  const toggleKind = (key: string) => { const next = new Set(off); if (next.has(key)) next.delete(key); else next.add(key); setParam("hide", next.size ? FAMILIES.filter((f) => next.has(f.key)).map((f) => f.key).join(",") : null); };
  /* "Mentions ≥": the slider walks through the distinct thresholds of a logarithmic scale between the least and the most
     mentioned concept; the address holds the threshold itself (?min=150). While the slider moves, the map follows at
     once and the address is written when it is let go (pointer up, key up, leaving it): a browser allows only so many
     changes of the address in a row, and a delayed write could bring back filters cleared in the meantime. */
  const levels = useMemo(() => {
    const span = Math.log(stats.hi) - Math.log(stats.lo); const out = [0];
    if (span > 0) for (let s = 1; s <= 100; s++) { const v = Math.round(Math.exp(Math.log(stats.lo) + span * (s / 100) * 0.85)); if (v > stats.lo && v > out[out.length - 1]) out.push(v); }
    return out;
  }, [stats]);
  const levelOf = useCallback((min: number) => { let i = 0; while (i + 1 < levels.length && levels[i + 1] <= min) i++; return i; }, [levels]);
  const urlMin = Math.max(0, Math.floor(Number(sp.get("min")) || 0));
  const [level, setLevel] = useState(0);
  useEffect(() => { setLevel((cur) => (levels[cur] === urlMin ? cur : levelOf(urlMin))); }, [urlMin, levels, levelOf]);   // a shared address, Back
  /** the slider stands somewhere else than the address says: it is being moved */
  const moving = levelOf(urlMin) !== level;
  const minN = moving ? levels[Math.min(level, levels.length - 1)] ?? 0 : urlMin;
  const commitLevel = () => { if (moving) { const v = levels[level] ?? 0; setParam("min", v ? String(v) : null); } };

  // identity = hue + shape. By kind: the family's own mark. By subject area: the nine largest get a mark each.
  const domMarks = useMemo(() => rankMarks(stats.doms.map(([k]) => k), pal), [stats, pal]);
  const marks = useMemo<Mark[]>(() => stubs.map((s) => (mode === "type" ? familyMark(s.type, pal) : domMarks.get(s.dom) ?? otherMark(pal))), [stubs, mode, domMarks, pal]);
  const colors = useMemo(() => marks.map((m) => m.color), [marks]);
  const shapes = useMemo(() => Uint8Array.from(marks, (m) => SHAPES.indexOf(m.shape)), [marks]);
  const pass = useMemo(() => {
    const p = new Uint8Array(stubs.length);
    for (let i = 0; i < stubs.length; i++) { const s = stubs[i]; p[i] = !off.has(stats.fam[i]) && (!domain || s.dom === domain) && s.n >= minN ? 1 : 0; }
    return p;
  }, [stubs, stats, off, domain, minN]);
  const visible = useMemo(() => stubs.filter((_, i) => pass[i]), [stubs, pass]);
  const searchRows = useMemo<ConceptSearchRow[]>(() => stubs.map((s) => [s.id, s.label, s.type, s.n]), [stubs]);
  const active = (off.size > 0 ? 1 : 0) + (domain ? 1 : 0) + (minN > 0 ? 1 : 0);
  const clear = () => { setLevel(0); setSp((prev) => { const n = new URLSearchParams(prev); n.delete("hide"); n.delete("area"); n.delete("min"); return n; }, { replace: true }); };

  /** the selected concept, when it is one of the mapped ones: only then is there a point and a details panel */
  const known = selected && stats.index.has(selected) ? selected : null;
  const select = useCallback((id: string | null) => { setStrayed(false); setParam("c", id); }, [setParam]);
  /** select a concept and travel to it — or open its page when it is not among the mapped ones */
  const go = useCallback((id: string) => {
    if (!stats.index.has(id)) { navigate(kgTo.concept(id)); return; }
    setStrayed(false);
    setSp((prev) => { const n = new URLSearchParams(prev); n.set("c", id); n.delete("view"); return n; }, { replace: true });
    setFly({ id, tick: Date.now() });
  }, [stats, navigate, setSp]);
  // deep link (?c=…): travel there once the map has loaded
  const flown = useRef(false);
  useEffect(() => { if (!flown.current && known) { flown.current = true; setFly({ id: known, tick: Date.now() }); } }, [known]);
  const stray = useCallback(() => { setParam("c", null); setStrayed(true); }, [setParam]);

  // legend: what each mark stands for (always shown) + what its size means, with real figures
  const legend = useMemo<{ key: string; label: string; mark: Pick<Mark, "css" | "shape"> }[]>(() => {
    if (mode === "type") return stats.fams.map(({ fam }) => ({ key: fam.key, label: fam.plural, mark: fam }));
    const rows = stats.doms.slice(0, RANKED_MARKS).map(([slug]) => ({ key: slug, label: domName(slug), mark: domMarks.get(slug)! }));
    const rest = stats.doms.length - rows.length;
    return rest > 0 ? [...rows, { key: "·rest", label: `${nf(rest)} other subject areas`, mark: otherMark(pal) }] : rows;
  }, [mode, stats, domName, domMarks, pal]);
  const sizes = useMemo(() => {
    const span = Math.log(stats.hi) - Math.log(stats.lo);
    if (!(span > 0)) return [];
    const steps: number[] = []; for (let v = 10 ** Math.ceil(Math.log10(stats.lo)); v <= stats.hi; v *= 10) steps.push(v);
    const unit = markScale(box.w, box.h); // the picture's own scale, so the key shows the sizes as drawn (before zooming in)
    return steps.slice(-3).map((v) => ({ v, r: starRadius((Math.log(v) - Math.log(stats.lo)) / span) * unit }));
  }, [stats, box]);
  const neighbours = useMemo(() => {
    if (!known || !links.data) return [];
    const out: [string, string, string, number][] = [];
    for (const l of links.data) {
      const other = l.s === known ? l.t : l.t === known ? l.s : null;
      const st = other ? stats.index.get(other) : undefined;
      if (st) out.push([st.id, st.label, l.rel, l.w]);
    }
    return out.sort((a, b) => b[3] - a[3]).slice(0, 10);
  }, [known, links.data, stats]);

  /* ---- the filter controls: one row above the picture on a roomy screen, a sheet below 1024 px (`full`: in the sheet,
          where every control is 44 px high — R12) ---- */
  const modeToggle = (full: boolean) => (
    <div role="group" aria-label="Colour and shape show" className={cn("inline-flex items-center rounded-full border border-line bg-surface text-sm", full ? "p-0.5" : "h-11 p-1")}>
      {(["type", "domain"] as Mode[]).map((m) => (
        <button key={m} type="button" aria-pressed={mode === m} onClick={() => setParam("by", m === "domain" ? "area" : null)}
          className={cn("rounded-full px-3.5 transition-colors", full ? "min-h-11 px-4" : "h-full", mode === m ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-ink")}>{m === "type" ? "By kind" : "By subject area"}</button>
      ))}
    </div>
  );
  const domainSelect = (full: boolean) => (
    <label className={cn(FIELD, "gap-2 pl-4 pr-2", full && "w-full")}>
      <span className="shrink-0">Subject area</span>
      <select value={domain} onChange={(e) => setParam("area", e.target.value || null)} className={cn("min-w-0 rounded-full bg-transparent pr-1 text-ink outline-none", full ? "h-11 flex-1" : "h-8 max-w-[11rem]")}>
        <option value="">All subject areas</option>
        {stats.doms.map(([slug, n]) => <option key={slug} value={slug}>{domName(slug)} ({nf(n)})</option>)}
      </select>
    </label>
  );
  const mentions = (full: boolean) => (
    <label className={cn(FIELD, "gap-3 px-4", full && "w-full")}>
      <span className="shrink-0">Mentions ≥ <span className="inline-block min-w-[2.5rem] tabular-nums text-ink">{nf(minN || stats.lo)}</span></span>
      <input type="range" min={0} max={Math.max(1, levels.length - 1)} value={Math.min(level, levels.length - 1)} onChange={(e) => setLevel(Number(e.target.value))}
        onPointerUp={commitLevel} onKeyUp={commitLevel} onBlur={commitLevel}
        aria-label="Least number of mentions" aria-valuetext={minN ? `${nf(minN)} mentions or more` : "every concept"} className={cn("accent-[var(--accent)] outline-none", full ? "h-11 min-w-0 flex-1" : "w-28")} />
    </label>
  );
  const kindChips = () => (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Kinds of concept shown">
      {stats.fams.map(({ fam, n }) => {
        const on = !off.has(fam.key);
        return (
          <button key={fam.key} type="button" aria-pressed={on} onClick={() => toggleKind(fam.key)}
            className={cn(pill, "shrink-0 whitespace-nowrap px-2.5 text-xs hover:text-ink lg:min-h-0 lg:px-2", !on && "text-faint line-through opacity-60")}>
            <FamilyMark fam={mode === "type" ? fam : { shape: fam.shape, css: "var(--faint)" }} size={11} />
            {fam.plural} <span className="tabular-nums text-faint">{nf(n)}</span>
          </button>
        );
      })}
      {off.size > 0 && stats.fams.length > 1 && <button type="button" onClick={() => setParam("hide", null)} className="shrink-0 px-2 text-xs text-accent hover:underline max-lg:min-h-11">Show all kinds</button>}
    </div>
  );
  const viewBtn = (v: "map" | "list", icon: ReactNode, text: string) => (
    <button type="button" aria-pressed={view === v} aria-label={text} title={text} onClick={() => setParam("view", v === "map" ? null : "list")}
      className={cn("relative flex h-full items-center gap-1.5 rounded-full px-3 transition-colors after:absolute after:-inset-1.5 after:content-[''] sm:px-3.5", view === v ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-ink")}>{icon}<span className="hidden sm:inline">{text}</span></button>
  );
  const count = (
    <p className="text-sm text-muted" aria-live="polite">
      Showing <span className="tabular-nums text-ink">{nf(visible.length)}</span> of the {nf(stubs.length)} most discussed concepts
      {manifest.data ? <span className="hidden sm:inline"> ({nf(manifest.data.counts.concepts)} were extracted in all)</span> : null}.
      {active > 0 && <button type="button" onClick={clear} className="ml-2 text-accent hover:underline max-lg:min-h-11">Clear filters</button>}
    </p>
  );
  const legendItems = legend.map((l) => <li key={l.key} className="flex min-w-0 items-center gap-1.5"><FamilyMark fam={l.mark} size={12} /><span className="truncate text-ink">{l.label}</span></li>);
  const legendTitle = mode === "type" ? "Kind of concept" : "Main subject area";
  const sizeKey = sizes.length > 0 && (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-faint" role="img" aria-label={`Size shows the number of mentions: ${sizes.map((x) => nf(x.v)).join(", ")}`}>
      <span>Mentions</span>
      {sizes.map((x) => (
        <span key={x.v} className="inline-flex items-center gap-1">
          <svg aria-hidden width={Math.ceil(x.r * 2) + 2} height={Math.ceil(x.r * 2) + 2}><circle cx={x.r + 1} cy={x.r + 1} r={x.r} fill="var(--muted)" /></svg>
          <span className="tabular-nums">{nf(x.v)}</span>
        </span>
      ))}
    </div>
  );
  /* the legend lies over the map only where it leaves the map free: not on a phone, and not beside an open details
     panel below 1024 px (the two left 114 px of map between them) — there it stands under the map */
  const legendOver = wide && (roomy || !known);

  return (
    <Page wide className="pb-12">
      {/* a short head, so that the map is on the first screen; how to read it is said under the map */}
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept galaxy" }]} eyebrow="Knowledge layer" title="Concept galaxy" className="mb-3 sm:mb-4" />
      <KgNotice compact className="mb-3" />

      {top.isError ? <KgPreparing what="The concept galaxy" /> : top.isLoading ? <Loading label="Charting the concepts…" /> : (
        <>
          {/* one row above the picture (R12); below 1024 px everything but the search folds into a sheet */}
          <div className="mb-3 flex items-center gap-2 lg:flex-wrap lg:gap-x-3">
            <ConceptSearch rows={searchRows} onPick={(r) => go(r[0])} label="Find a concept and fly to it" placeholder="Find a concept and fly to it…" shortPlaceholder="Find a concept…" className="min-w-0 flex-1 lg:w-64 lg:flex-none" />
            <button type="button" onClick={sheet.open} aria-haspopup="dialog" aria-label={active ? `Filters (${active} active)` : "Filters"}
              className="relative inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm text-ink hover:border-accent lg:hidden">
              <SlidersHorizontal aria-hidden className="size-4" /><span className="hidden min-[400px]:inline">Filters</span>
              {active > 0 && <span className="grid size-5 place-items-center rounded-full bg-accent text-xs font-semibold tabular-nums text-accent-ink">{active}</span>}
            </button>
            <div className="hidden lg:contents">{modeToggle(false)}{domainSelect(false)}{mentions(false)}</div>
            <div className="inline-flex h-11 shrink-0 items-center rounded-full border border-line bg-surface p-1 text-sm lg:ml-auto" role="group" aria-label="View">
              {viewBtn("map", <Orbit aria-hidden className="size-4" />, "Map")}
              {viewBtn("list", <List aria-hidden className="size-4" />, "Browse as list")}
            </div>
          </div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="hidden lg:block">{kindChips()}</div>
            {count}
          </div>
          {strayed && (
            <p role="status" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-muted">
              The address named a concept that the knowledge layer does not have. Nothing is selected.
              <button type="button" onClick={() => setStrayed(false)} className="text-accent hover:underline max-sm:min-h-11">Dismiss</button>
            </p>
          )}
          {selected && !known && stubs.length > 0 && <OffMap id={selected} mapped={stubs.length} onStray={stray} onClose={() => select(null)} />}
          <Sheet open={sheet.isOpen} onClose={sheet.close} side="bottom" title="Filters" description={`Showing ${nf(visible.length)} of ${nf(stubs.length)} concepts`}
            footer={<>
              {active > 0 && <button type="button" onClick={clear} className="btn btn-ghost">Clear filters</button>}
              <button type="button" onClick={sheet.close} className="btn btn-primary max-sm:h-11" data-autofocus>Show {nf(visible.length)} concepts</button>
            </>}>
            <div className="space-y-4">
              <div><div className="mb-1.5 label">Colour and shape show</div>{modeToggle(true)}</div>
              <div><div className="mb-1.5 label">Only one subject area</div>{domainSelect(true)}</div>
              <div><div className="mb-1.5 label">Most-mentioned only</div>{mentions(true)}</div>
              <div><div className="mb-1.5 label">Kinds of concept</div>{kindChips()}</div>
            </div>
          </Sheet>

          {view === "map" ? (
            <>
              {/* the picture ends on the first screen: below 1024 px above the bottom tab bar (its zoom buttons were under it on a
                  tablet), and a swipe beside or on it scrolls the page */}
              <div ref={boxRef} className="relative h-[calc(100svh-25.5rem)] max-h-[880px] min-h-[340px] overflow-hidden rounded-2xl border border-line sm:min-h-[440px] lg:h-[calc(100svh-23.5rem)]"
                style={{ background: "radial-gradient(120% 90% at 50% 38%, color-mix(in oklab, var(--raised) 60%, var(--bg)) 0%, var(--bg) 64%)" }}>
                <GalaxyCanvas stubs={stubs} links={links.data} pal={pal} colors={colors} shapes={shapes} pass={pass} selected={known} onSelect={select} fly={fly}
                  padRight={wide && known ? 364 : 0} padBottomShare={!wide && known ? SHEET_SHARE : 0} />
                {legendOver && (
                  <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[15rem] rounded-xl border border-line bg-surface/85 px-3 py-2 text-xs text-muted backdrop-blur">
                    <div className="mb-1 label">{legendTitle}</div>
                    <ul className="space-y-0.5">{legendItems}</ul>
                    {sizeKey && <div className="mt-2 border-t border-line pt-1.5">{sizeKey}</div>}
                  </div>
                )}
                {!known && (
                  <p className="pointer-events-none absolute bottom-3 left-16 right-3 z-10 text-center text-xs text-muted sm:left-3">
                    {touch ? "Two fingers move and zoom the map · one finger scrolls the page · tap a point to read about it" : "Scroll or pinch to zoom · drag to move · click a point to read about it"}
                  </p>
                )}
                <AnimatePresence>
                  {known && <ConceptDrawer key="drawer" id={known} stub={stats.index.get(known)!} fallbackRelated={neighbours} onClose={() => select(null)} onGo={go} domName={domName} />}
                </AnimatePresence>
              </div>
              {/* the same legend below the picture where an overlay would hide the map */}
              {!legendOver && (
                <div className="mt-3 text-xs text-muted">
                  <div className="mb-1.5 label">{legendTitle}</div>
                  <ul className="flex flex-wrap gap-x-4 gap-y-1.5">{legendItems}</ul>
                  {sizeKey && <div className="mt-2">{sizeKey}</div>}
                </div>
              )}
              <p className="mt-3 max-w-3xl text-sm text-muted">Every point is an idea, person, place or practice found in the teachings: discussed together, placed together; mentioned more, drawn larger.</p>
            </>
          ) : (
            <ConceptTable rows={visible} domName={domName} onShow={go} wide={wide} />
          )}
        </>
      )}
    </Page>
  );
}

/* ------------------------------------------------------------------ a ?c= that is not on the map
   The address can name any text. A concept that has a record but is not among the mapped ones is named from its
   record, with the way to its page; anything else is dropped from the address and nothing of it is shown
   (review finding A5a-16: a made-up card "Unspecified · 0 mentions" took its title from the address). */
function OffMap({ id, mapped, onStray, onClose }: { id: string; mapped: number; onStray: () => void; onClose: () => void }) {
  const plausible = CONCEPT_ID.test(id);       // every record's id has this form: anything else is not looked up at all
  const q = useConcept(plausible ? id : undefined);
  const missing = !plausible || (!q.isLoading && !q.data);
  useEffect(() => { if (missing) onStray(); }, [missing, onStray]);
  if (!q.data) return null;
  return (
    <p role="status" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-muted">
      <span>“<span className="text-ink">{q.data.label}</span>” is not among the {nf(mapped)} most discussed concepts drawn on this map.</span>
      <Link to={kgTo.concept(id)} className="inline-flex items-center gap-1 font-medium text-accent hover:underline max-sm:min-h-11">Open its page <ArrowRight className="size-3.5" aria-hidden /></Link>
      <button type="button" onClick={onClose} className="text-accent hover:underline max-sm:min-h-11">Dismiss</button>
    </p>
  );
}

/* ------------------------------------------------------------------ detail drawer */
function ConceptDrawer({ id, stub, fallbackRelated, onClose, onGo, domName }: { id: string; stub: ConceptStub; fallbackRelated: [string, string, string, number][]; onClose: () => void; onGo: (id: string) => void; domName: (slug: string) => string }) {
  const q = useConcept(id);
  const c = q.data;
  const reduce = useReducedMotion();
  const label = c?.label ?? stub.label;
  const related = c?.related?.length ? c.related.slice(0, 10) : fallbackRelated;
  return (
    <motion.aside aria-label={`About ${label}`} initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }} transition={{ duration: 0.22 }}
      className="scrollbar-thin absolute inset-x-2 bottom-2 z-20 max-h-[52%] overflow-y-auto rounded-2xl border border-line bg-surface/95 p-4 shadow-e3 backdrop-blur md:inset-x-auto md:bottom-3 md:right-3 md:top-3 md:max-h-none md:w-[340px]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="eyebrow">{human(c?.type ?? stub.type)}</div>
          <h2 className="h-section mt-0.5 leading-tight">{label}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close details" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"><X className="size-4" /></button>
      </div>
      {/* the notice stands before what the extraction wrote, where it is read (review finding A5a-02) */}
      <KgNotice compact className="mt-2" />
      <p className="mt-2 text-sm text-muted"><span className="tabular-nums text-ink">{nf(c?.n ?? stub.n)}</span> mentions{stub.dom ? <> · mostly in <Link to={kgTo.domain(stub.dom)} className="text-accent hover:underline">{domName(stub.dom)}</Link></> : null}</p>
      {q.isLoading ? <div className="mt-4 space-y-2"><Skeleton className="h-4" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-4 w-2/3" /></div>
        : c ? (
          <>
            {c.desc && (
              <div className="mt-3">
                <div className="label">Summary</div>
                <p className="mt-1 text-sm leading-relaxed text-ink">{c.desc}</p>
              </div>
            )}
            {/* mentions are counted in verses, talk segments, letters and book passages — not in talks or books */}
            <dl className="mt-4 grid grid-cols-4 gap-1.5 text-center">
              {KIND_ORDER.map((k) => (
                <div key={k} className="flex flex-col-reverse justify-end rounded-xl bg-raised/70 px-1 py-2">
                  <dt className="flex items-start justify-center gap-1 text-xs leading-tight text-muted"><span className={cn("mt-1 size-1.5 shrink-0 rounded-full", KIND[k].dot)} />{KIND[k].parts}</dt>
                  <dd className="font-display text-lg font-semibold tabular-nums text-ink">{nf(c.byKind?.[k])}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : <p className="mt-3 text-sm text-muted">The description of this concept could not be loaded.</p>}
      {related.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1.5 label">Closely related</h3>
          <ul className="space-y-0.5">
            {related.map(([rid, rlabel, rel]) => (
              <li key={rid}>
                <button type="button" onClick={() => onGo(rid)} title={`${rlabel} — ${relTag(rel)}`} className="group flex w-full items-baseline justify-between gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-raised max-md:min-h-11 max-md:items-center">
                  <span className="min-w-0 flex-1 truncate text-ink group-hover:text-accent">{rlabel}</span>
                  <span className="max-w-[48%] shrink-0 truncate text-xs text-faint">{relTag(rel)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-1 px-2 text-xs text-faint">The link names come from the extraction and carry no direction.</p>
        </div>
      )}
      <Link to={kgTo.concept(id)} className="btn btn-primary mt-4 w-full max-sm:h-11">Open concept page <ArrowRight className="size-4" aria-hidden /></Link>
    </motion.aside>
  );
}

/* ------------------------------------------------------------------ list alternative
   A grid with ONE tab stop (review finding A5a-19: three stops a row, 4,000 rows, no way past — 150 presses of Tab
   reached row 52). Up and Down move through the rows, Left and Right between the links of a row, Page Up / Page Down a
   screenful, Home / End to the first and last link of the row, Ctrl+Home / Ctrl+End to the first and last row; Tab
   leaves the list. The rows are drawn as they come into view, so the cell to focus is looked up after it is drawn. */
type SortKey = "label" | "type" | "n";
function ConceptTable({ rows, domName, onShow, wide }: { rows: ConceptStub[]; domName: (slug: string) => string; onShow: (id: string) => void; wide: boolean }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "n", dir: -1 });
  const [text, setText] = useState("");
  const keyed = useMemo(() => rows.map((r) => { const p = plainKey(r.label); return { r, p, k: spellKey(p) }; }), [rows]);
  const sorted = useMemo(() => {
    const qp = plainKey(text), qk = spellKey(qp);
    const list = qp ? keyed.filter((x) => x.p.includes(qp) || x.k.includes(qk)) : keyed;
    const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
    return [...list].sort((x, y) => {
      if (sort.key === "n") return (x.r.n - y.r.n) * sort.dir || cmp(x.p, y.p);
      if (sort.key === "type") return cmp(x.r.type, y.r.type) * sort.dir || y.r.n - x.r.n;
      return cmp(x.p, y.p) * sort.dir;
    }).map((x) => x.r);
  }, [keyed, text, sort]);
  const rowH = wide ? 48 : 56;
  const parent = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: sorted.length, getScrollElement: () => parent.current, estimateSize: () => rowH, overscan: 14 });
  /** the columns that hold a control: 0 the concept, 1 its subject area (wide screens only), 2 "Show on the map" */
  const cols = useMemo(() => (wide ? [0, 1, 2] : [0, 2]), [wide]);
  const [cur, setCur] = useState({ row: 0, col: 0 });
  const want = useRef<{ row: number; col: number } | null>(null);
  useEffect(() => { parent.current?.scrollTo({ top: 0 }); setCur({ row: 0, col: 0 }); }, [sort, text]);
  useEffect(() => {
    const w = want.current; if (!w) return;
    const el = parent.current?.querySelector<HTMLElement>(`[data-cell="${w.row}:${w.col}"]`);
    if (el) { want.current = null; el.focus({ preventScroll: true }); }
  });
  const items = v.getVirtualItems();
  /* exactly one control of the list is a tab stop: the cell last used — or, when its row is not drawn, the first drawn row */
  const tabRow = items.some((it) => it.index === cur.row) ? cur.row : items[0]?.index ?? 0;
  const tab = (row: number, col: number) => (row === tabRow && col === (row === cur.row && cols.includes(cur.col) ? cur.col : cols[0]) ? 0 : -1);
  const move = (row: number, col: number) => {
    const r = Math.max(0, Math.min(sorted.length - 1, row)), c = cols.includes(col) ? col : cols[0];
    want.current = { row: r, col: c }; setCur({ row: r, col: c }); v.scrollToIndex(r, { align: "auto" });
  };
  const onKey = (e: ReactKeyboardEvent) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]"); if (!cell) return;
    const [row, col] = cell.dataset.cell!.split(":").map(Number); const ci = Math.max(0, cols.indexOf(col));
    const page = Math.max(1, Math.floor((parent.current?.clientHeight ?? 480) / rowH) - 1);
    const to: [number, number] | null =
      e.key === "ArrowDown" ? [row + 1, col] : e.key === "ArrowUp" ? [row - 1, col]
      : e.key === "ArrowRight" ? [row, cols[Math.min(cols.length - 1, ci + 1)]] : e.key === "ArrowLeft" ? [row, cols[Math.max(0, ci - 1)]]
      : e.key === "PageDown" ? [row + page, col] : e.key === "PageUp" ? [row - page, col]
      : e.key === "Home" ? (e.ctrlKey || e.metaKey ? [0, col] : [row, cols[0]])
      : e.key === "End" ? (e.ctrlKey || e.metaKey ? [sorted.length - 1, col] : [row, cols[cols.length - 1]]) : null;
    if (to) { e.preventDefault(); move(to[0], to[1]); }
  };
  const grid = "grid grid-cols-[minmax(0,1fr)_5rem_2.75rem] items-center gap-3 px-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_6rem_2.75rem]";
  const Head = ({ k, children, className }: { k: SortKey; children: string; className?: string }) => (
    <div role="columnheader" aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={className}>
      <button type="button" onClick={() => setSort((s) => (s.key === k ? { key: k, dir: s.dir === 1 ? -1 : 1 } : { key: k, dir: k === "n" ? -1 : 1 }))} className={cn("inline-flex items-center gap-1 py-2.5 uppercase hover:text-ink max-sm:min-h-11", sort.key === k && "text-ink")}>
        {children}{sort.key === k ? (sort.dir === 1 ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />) : null}
      </button>
    </div>
  );
  if (!rows.length) return <div className="card py-16 text-center text-muted">No concept matches these filters.</div>;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href="#galaxy-list-end" className="sr-only focus-visible:not-sr-only focus-visible:rounded-full focus-visible:border focus-visible:border-line focus-visible:bg-surface focus-visible:px-3 focus-visible:py-2 focus-visible:text-sm focus-visible:text-ink">Skip the list</a>
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} aria-label="Filter the list by name" placeholder="Filter the list by name…" autoComplete="off" spellCheck={false}
            className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-faint focus:border-accent" />
        </div>
        <p className="text-xs text-muted" aria-live="polite">{text.trim() ? `${nf(sorted.length)} of ${nf(rows.length)} concepts` : `${nf(rows.length)} concepts`}<span className="hidden md:inline"> · in the list, the arrow keys move through the rows and Tab leaves it</span></p>
      </div>
      {!sorted.length ? <div className="card py-16 text-center text-muted">No concept in the list is named like that.</div> : (
        <div role="grid" aria-label="Concepts. Up and Down move through the rows, Left and Right between the links of a row; Tab leaves the list." aria-rowcount={sorted.length + 1} aria-colcount={5} className="card overflow-hidden">
          <div role="row" aria-rowindex={1} className={cn(grid, "border-b border-line bg-raised/50 label")}>
            <Head k="label">Concept</Head>
            <Head k="type" className="hidden md:block">Kind</Head>
            <div role="columnheader" className="hidden md:block">Main subject area</div>
            <Head k="n" className="text-right">Mentions</Head>
            <div role="columnheader"><span className="sr-only">Show on the map</span></div>
          </div>
          <div ref={parent} onKeyDown={onKey} className="scrollbar-thin h-[68vh] min-h-[360px] overflow-y-auto">
            <div role="rowgroup" className="relative" style={{ height: v.getTotalSize() }}>
              {items.map((it) => {
                const r = sorted[it.index], i = it.index;
                return (
                  <div key={r.id} role="row" aria-rowindex={i + 2} className={cn(grid, "absolute inset-x-0 border-b border-line/60 hover:bg-raised/40 focus-within:bg-raised/60")} style={{ height: it.size, transform: `translateY(${it.start}px)` }}>
                    <div role="gridcell" className="min-w-0">
                      <Link to={kgTo.concept(r.id)} data-cell={`${i}:0`} tabIndex={tab(i, 0)} onFocus={() => setCur({ row: i, col: 0 })}
                        className="block truncate text-sm font-medium text-ink hover:text-accent max-md:after:absolute max-md:after:inset-0 max-md:after:content-['']">{r.label}</Link>
                      {/* a phone has no columns for them: kind and subject area tell entries of one name apart */}
                      <div className="truncate text-xs text-muted md:hidden">{human(r.type)} · {domName(r.dom)}</div>
                    </div>
                    <div role="gridcell" className="hidden truncate text-sm text-muted md:block">{human(r.type)}</div>
                    <div role="gridcell" className="hidden min-w-0 md:block">
                      <Link to={kgTo.domain(r.dom)} data-cell={`${i}:1`} tabIndex={tab(i, 1)} onFocus={() => setCur({ row: i, col: 1 })} className="block truncate text-sm text-muted hover:text-accent">{domName(r.dom)}</Link>
                    </div>
                    <div role="gridcell" className="text-right text-sm tabular-nums text-ink">{nf(r.n)}</div>
                    <div role="gridcell">
                      <button type="button" data-cell={`${i}:2`} tabIndex={tab(i, 2)} onFocus={() => setCur({ row: i, col: 2 })} onClick={() => onShow(r.id)} aria-label={`Show ${r.label} on the map`} title="Show on the map"
                        className="relative z-[1] grid size-11 place-items-center rounded-full text-muted hover:bg-raised hover:text-accent md:size-8"><LocateFixed className="size-4" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <div id="galaxy-list-end" tabIndex={-1} className="outline-none" />
    </div>
  );
}
