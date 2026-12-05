import { useMemo, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import * as d3 from "d3";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useStats } from "@/lib/data";
import { to } from "@/lib/refs";
import type { AtlasNode } from "@/lib/types";
import { ErrorState, Loading, Page, PageHeader, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { COL_LABEL } from "@/features/lectures/lib";
import { ExploreNav, Legend, Seg, Tip, TipHint, TipRow, TipTitle, VizCard, collectionOf, fitText, useBox, usePalette, useTip, type Palette } from "./viz";

type HN = d3.HierarchyNode<AtlasNode>;
type Metric = "words" | "items";
interface Model { root: HN; ids: Map<HN, string>; byId: Map<string, HN> }

/** The site's names for the parts of the tree: "Talks" for the collection, "classes" for the lectures on a scripture. */
const NAMES: Record<string, string> = { lectures: "Talks", "lectures/BG": COL_LABEL.BG, "lectures/SB": COL_LABEL.SB, "lectures/CC": COL_LABEL.CC, "lectures/CONV": COL_LABEL.CONV };
const renamed = (n: AtlasNode): AtlasNode => ({ ...n, name: (n.key && NAMES[n.key]) || n.name, children: n.children?.map(renamed) });
function build(raw: AtlasNode | undefined, metric: Metric): Model | null {
  if (!raw) return null;
  const atlas = renamed(raw);
  const root = d3.hierarchy(atlas, (d) => (d.children && d.children.length ? d.children : undefined))
    .sum((d) => (d.children && d.children.length ? 0 : Math.max(0, (metric === "words" ? d.words : (d.items ?? 1)) ?? 0)));
  const ids = new Map<HN, string>(), byId = new Map<string, HN>();
  root.eachBefore((n) => { const id = n.parent ? `${ids.get(n.parent)}.${n.parent.children!.indexOf(n)}` : "0"; ids.set(n, id); byId.set(id, n); });
  return { root, ids, byId };
}
/** A depth-limited view of the subtree under `focus`; node.data is the original hierarchy node. */
function sub(focus: HN, levels: number) {
  return d3.hierarchy<HN>(focus, (n) => (n.depth - focus.depth < levels ? n.children : undefined))
    .sum((n) => (n.depth - focus.depth >= levels || !n.children ? (n.value ?? 0) : 0));
}
/** One colour per collection: a region wears the colour of the collection it belongs to (every kind of talk the talks colour). */
function colorOf(n: HN, pal: Palette): string {
  const top = n.ancestors().find((a) => a.depth === 1);
  if (!top) return pal.faint;
  const c = collectionOf(top.data.key) ?? collectionOf(top.data.name);
  return c ? pal[c === "convo" ? "lectures" : c] : pal.cat[(top.parent?.children?.indexOf(top) ?? 0) % pal.cat.length];
}
const trail = (n: HN) => n.ancestors().reverse().slice(1).map((a) => a.data.name).join(" › ");

interface ViewProps { focus: HN; width: number; pal: Palette; metric: Metric; pick: (n: HN) => void; up: () => void; tipFor: (n: HN) => React.ReactNode; show: (e: { clientX: number; clientY: number }, c: React.ReactNode) => void; hide: () => void; idOf: (n: HN) => string }

/* ------------------------------------------------------------------ treemap (HTML tiles: real buttons, real ellipsis) */
function Treemap({ focus, width, pal, pick, tipFor, show, hide, idOf }: ViewProps) {
  const H = width < 640 ? 480 : 620;
  const nodes = useMemo(() => {
    const r = sub(focus, 2).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    return d3.treemap<HN>().size([width, H]).paddingTop((n) => (n.depth === 1 && n.children ? 22 : 0)).paddingInner(2).round(true)(r).descendants().filter((n) => n.depth > 0);
  }, [focus, width, H]);
  return (
    <motion.div key={idOf(focus)} initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease: "easeOut" }} className="relative w-full" style={{ height: H }}>
      {nodes.map((n) => {
        const o = n.data, w = n.x1 - n.x0, h = n.y1 - n.y0;
        if (w < 1 || h < 1) return null;
        const color = colorOf(o, pal);
        const label = `${o.data.name}, ${nf(o.value)}${o.children ? ", zoom in" : o.data.href ? ", open" : ""}`;
        if (n.children) {
          return (
            <button key={idOf(o)} type="button" aria-label={label} onClick={() => pick(o)} onPointerMove={(e) => show(e, tipFor(o))} onPointerLeave={hide}
              className="group absolute flex items-baseline gap-2 overflow-hidden whitespace-nowrap text-left text-xs focus-visible:outline-2 focus-visible:outline-accent" style={{ left: n.x0, top: n.y0, width: w, height: 20 }}>
              <span className="size-2 shrink-0 self-center rounded-[2px]" style={{ background: color }} />
              <span className="truncate font-medium text-ink group-hover:text-accent">{o.data.name}</span>
              {w > 150 && <span className="tabular-nums text-faint">{compact(o.value)}</span>}
            </button>
          );
        }
        const big = w > 56 && h > 30;
        return (
          <button key={idOf(o)} type="button" aria-label={label} onClick={() => pick(o)} onPointerMove={(e) => show(e, tipFor(o))} onPointerLeave={hide}
            className={cn("absolute flex flex-col items-start justify-start overflow-hidden rounded-[4px] text-left transition-[filter] duration-150 hover:brightness-110 hover:saturate-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-accent", w > 30 && h > 16 ? "p-1.5" : "p-0")}
            style={{ left: n.x0, top: n.y0, width: w, height: h, background: `color-mix(in oklab, ${color} ${n.depth === 1 ? 34 : 26}%, ${pal.surface})` }}>
            {big ? (<><span className="block w-full truncate text-[11.5px] font-medium leading-tight text-ink">{o.data.name}</span>{h > 44 && <span className="block w-full truncate text-[10.5px] tabular-nums text-muted">{compact(o.value)}</span>}</>)
              : w > 30 && h > 16 ? <span className="block w-full truncate text-[11px] leading-none text-ink/80">{o.data.name}</span> : null}
          </button>
        );
      })}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ sunburst (three rings below the focus) */
function Sunburst({ focus, width, pal, pick, up, tipFor, show, hide, idOf }: ViewProps) {
  const size = Math.min(width, 660), R = size / 2 - 2;
  const { nodes, r } = useMemo(() => {
    const root = d3.partition<HN>().size([2 * Math.PI, 1])(sub(focus, 3));
    const rr = d3.scaleLinear().domain([root.y1, 1]).range([R * 0.27, R]);
    return { nodes: root.descendants().filter((n) => n.depth > 0 && n.x1 - n.x0 > 0.0015), r: rr };
  }, [focus, R]);
  const arc = d3.arc<d3.HierarchyRectangularNode<HN>>().startAngle((d) => d.x0).endAngle((d) => d.x1).padAngle((d) => Math.min((d.x1 - d.x0) / 2, 0.006)).padRadius(R / 2)
    .innerRadius((d) => r(d.y0)).outerRadius((d) => Math.max(r(d.y0), r(d.y1) - 2)).cornerRadius(2);
  const onKey = (n: HN) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(n); } };
  return (
    <motion.div key={idOf(focus)} initial={{ opacity: 0, rotate: -4, scale: 0.97 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} transition={{ duration: 0.4, ease: "easeOut" }} className="mx-auto" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} role="group" aria-label={`Sunburst of ${focus.data.name}`}>
        {nodes.map((n) => {
          const o = n.data, color = colorOf(o, pal);
          const mid = (n.x0 + n.x1) / 2, rad = (r(n.y0) + r(n.y1)) / 2, deg = (mid * 180) / Math.PI;
          const text = (n.x1 - n.x0) * rad > 13 ? fitText(o.data.name, r(n.y1) - r(n.y0) - 12, 6) : "";
          return (
            <g key={idOf(o)}>
              <path d={arc(n) ?? ""} fill={color} fillOpacity={n.depth === 1 ? 0.78 : n.depth === 2 ? 0.5 : 0.3} tabIndex={0} role="button" aria-label={`${trail(o)}, ${nf(o.value)}`}
                className="cursor-pointer outline-none transition-[fill-opacity] duration-150 hover:fill-opacity-100 focus-visible:fill-opacity-100" style={{ outline: "none" }}
                onClick={() => pick(o)} onKeyDown={onKey(o)} onPointerMove={(e) => show(e, tipFor(o))} onPointerLeave={hide} />
              {text && <text className="pointer-events-none" transform={`rotate(${deg - 90}) translate(${rad},0) rotate(${deg < 180 ? 0 : 180})`} textAnchor="middle" dy="0.35em" fontSize={10.5} fill={pal.ink}>{text}</text>}
            </g>
          );
        })}
        <circle r={R * 0.27 - 4} fill={pal.raised} className={focus.parent ? "cursor-pointer" : undefined} tabIndex={focus.parent ? 0 : -1} role={focus.parent ? "button" : undefined} aria-label={focus.parent ? `Zoom out to ${focus.parent.data.name}` : undefined}
          onClick={() => focus.parent && up()} onKeyDown={(e) => { if (focus.parent && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); up(); } }} />
        <g className="pointer-events-none" textAnchor="middle">
          <text y={-8} fontSize={12} fill={pal.muted}>{fitText(focus.data.name, R * 0.5, 6.4)}</text>
          <text y={14} fontSize={20} fontWeight={600} fill={pal.ink}>{compact(focus.value)}</text>
          {focus.parent && <text y={32} fontSize={11} fill={pal.faint}>click to zoom out</text>}
        </g>
      </svg>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ page */
export default function AtlasPage() {
  const stats = useStats();
  const pal = usePalette();
  const nav = useNavigate();
  const [ref, width] = useBox();
  const { tip, show, hide } = useTip();
  const [metric, setMetric] = useState<Metric>("words");
  const [viewRaw, setView] = useState<"treemap" | "sunburst" | "list" | null>(null);      // null: the list on a phone, the treemap elsewhere
  const view = viewRaw ?? (typeof window !== "undefined" && window.innerWidth < 640 ? "list" : "treemap");
  const [focusId, setFocusId] = useState("0");
  const model = useMemo(() => build(stats.data?.atlas, metric), [stats.data, metric]);
  const focus = model ? (model.byId.get(focusId) ?? model.root) : null;
  const unit = metric === "words" ? "words" : "items";

  const idOf = (n: HN) => model?.ids.get(n) ?? "0";
  const pick = (n: HN) => { hide(); if (n.children && n !== focus) setFocusId(idOf(n)); else if (n.data.href) nav(n.data.href); };
  const up = () => { hide(); if (focus?.parent) setFocusId(idOf(focus.parent)); };
  const tipFor = (n: HN) => (
    <>
      <TipTitle>{n.data.name}</TipTitle>
      {n.depth > 1 && <div className="mb-1 text-[11px] text-faint">{trail(n.parent ?? n)}</div>}
      <TipRow color={colorOf(n, pal)} label={metric === "words" ? "Words" : "Items"} value={nf(n.value)} />
      {metric === "words" && n.data.items != null && <TipRow label="Items" value={nf(n.data.items)} />}
      {metric === "items" && n.data.words != null && <TipRow label="Words" value={nf(n.data.words)} />}
      {focus && focus.value ? <TipRow label={`Share of ${focus.data.name}`} value={`${((100 * (n.value ?? 0)) / focus.value).toFixed(1)}%`} /> : null}
      <TipHint>{n.children ? "Click to zoom in" : n.data.href ? "Click to open" : ""}</TipHint>
    </>
  );
  const crumbs = focus ? focus.ancestors().reverse() : [];
  const kids = focus?.children ? [...focus.children].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)) : [];
  const kidMax = kids[0]?.value ?? 1;
  const tops = model?.root.children ?? [];
  // the parts of the region in view, ranked: the list view on a phone, and the text alternative under the map
  const list = (
    <>
      <ol className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
        {kids.slice(0, 60).map((k) => (
          <li key={idOf(k)}>
            <button type="button" onClick={() => pick(k)} disabled={!k.children && !k.data.href} className="group grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded py-1 text-left text-sm focus-visible:outline-2 focus-visible:outline-accent sm:min-h-0">
              <span className="truncate text-muted group-hover:text-accent group-disabled:group-hover:text-muted">{k.data.name}</span>
              <span className="tabular-nums text-ink">{nf(k.value)}</span>
              <span className="col-span-2 mt-0.5 h-1 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full" style={{ width: `${Math.max(1, (100 * (k.value ?? 0)) / kidMax)}%`, background: colorOf(k, pal) }} /></span>
            </button>
          </li>
        ))}
      </ol>
      {kids.length > 60 && <p className="mt-3 text-xs text-faint">…and {nf(kids.length - 60)} smaller parts. Zoom in to reach them.</p>}
    </>
  );

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Corpus atlas" }]} eyebrow="The corpus in pictures" title="Corpus atlas"
        lede="The whole body of teachings as one map. Area is proportional to the number of words; click any region to travel into it, down to a single chapter, year or book." />
      <ExploreNav />
      {stats.isLoading ? <Loading label="Drawing the atlas…" /> : stats.error || !model || !focus ? <ErrorState error={stats.error ?? "stats.json is not available yet"} /> : (
        <div className="space-y-5">
          <VizCard
            title={<span className="flex flex-wrap items-center gap-1 text-base">
              {crumbs.map((c, i) => (
                <span key={idOf(c)} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-3.5 text-faint" aria-hidden />}
                  {i < crumbs.length - 1 ? <button type="button" onClick={() => setFocusId(idOf(c))} className="rounded text-muted hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">{c.data.name}</button> : <span className="text-ink">{c.data.name}</span>}
                </span>
              ))}
            </span>}
            sub={<span className="tabular-nums">{nf(focus.value)} {unit}{focus.children ? ` in ${nf(focus.children.length)} parts` : ""}</span>}
            actions={<>
              <Seg label="Size by" value={metric} onChange={setMetric} options={[{ value: "words", label: "By words" }, { value: "items", label: "By items" }]} />
              <Seg label="Shown as" value={view} onChange={setView} options={[{ value: "treemap", label: "Treemap" }, { value: "sunburst", label: "Sunburst" }, { value: "list", label: "List" }]} />
            </>}>
            <Legend className="mb-3" items={tops.map((t) => ({ key: idOf(t), label: t.data.name, color: colorOf(t, pal), value: `${compact(t.value)} ${unit}` }))} />
            <div ref={ref} className="w-full">
              {view === "list" ? (kids.length > 0 ? list : <p className="py-16 text-center text-muted">{focus.data.name} has no further parts.</p>)
                : width > 0 && (focus.children
                  ? view === "treemap"
                    ? <Treemap focus={focus} width={width} pal={pal} metric={metric} pick={pick} up={up} tipFor={tipFor} show={show} hide={hide} idOf={idOf} />
                    : <Sunburst focus={focus} width={width} pal={pal} metric={metric} pick={pick} up={up} tipFor={tipFor} show={show} hide={hide} idOf={idOf} />
                  : <p className="py-16 text-center text-muted">{focus.data.name} has no further parts.</p>)}
            </div>
          </VizCard>
          {view !== "list" && kids.length > 0 && (
            <VizCard title={`Inside ${focus.data.name}`} sub={`Ranked by ${unit}: the figures of the map, for reading and for the keyboard.`}>{list}</VizCard>
          )}
        </div>
      )}
      <Tip tip={tip} />
    </Page>
  );
}
