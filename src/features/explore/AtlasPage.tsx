import { useMemo, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as d3 from "d3";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useStats } from "@/lib/data";
import { to } from "@/lib/refs";
import type { AtlasNode } from "@/lib/types";
import { ErrorState, Loading, Page, PageHeader, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { COL_LABEL } from "@/features/lectures/lib";
import { ExploreNav, Legend, Seg, Tip, TipHint, TipRow, TipTitle, ViewFoot, VizCard, collectionOf, fitText, listed, oneOf, useBox, usePalette, useTip, useViewState, type Palette } from "./viz";

type HN = d3.HierarchyNode<AtlasNode>;
const METRICS = ["words", "items"] as const;
type Metric = (typeof METRICS)[number];
const VIEWS = ["treemap", "sunburst", "list"] as const;
type View = (typeof VIEWS)[number];
/** `byKey`: the regions one can stand in (the nodes that have parts), by the key the index gives them — the name a zoom
    level has in the address (?at=SB_7), so that it survives a rebuild of the index, Back, a reload and a copied link. */
interface Model { root: HN; ids: Map<HN, string>; byKey: Map<string, HN> }

/** The site's names for the parts of the tree: "Talks" for the collection, "classes" for the lectures on a scripture. */
const NAMES: Record<string, string> = { lectures: "Talks", "lectures/BG": COL_LABEL.BG, "lectures/SB": COL_LABEL.SB, "lectures/CC": COL_LABEL.CC, "lectures/CONV": COL_LABEL.CONV };
const renamed = (n: AtlasNode): AtlasNode => ({ ...n, name: (n.key && NAMES[n.key]) || n.name, children: n.children?.map(renamed) });
function build(raw: AtlasNode | undefined, metric: Metric): Model | null {
  if (!raw) return null;
  const atlas = renamed(raw);
  const root = d3.hierarchy(atlas, (d) => (d.children && d.children.length ? d.children : undefined))
    .sum((d) => (d.children && d.children.length ? 0 : Math.max(0, (metric === "words" ? d.words : (d.items ?? 1)) ?? 0)));
  const ids = new Map<HN, string>(), byKey = new Map<string, HN>();
  root.eachBefore((n) => {
    ids.set(n, n.parent ? `${ids.get(n.parent)}.${n.parent.children!.indexOf(n)}` : "0");
    if (n.children && n.data.key && !byKey.has(n.data.key)) byKey.set(n.data.key, n);
  });
  return { root, ids, byKey };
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
const tile = "absolute flex flex-col items-start justify-start overflow-hidden rounded-[4px] text-left transition-[filter] duration-150 hover:brightness-110 hover:saturate-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-accent";
/** The text of a tile: the name, and the figure where there is room. Never under 12 px; a tile too small for that stays
    bare (its name is in the tooltip, in its accessible name and in the list under the map). */
function TileText({ name, value, w, h }: { name: string; value: number | undefined; w: number; h: number }) {
  if (w > 56 && h > 30) return <><span className="block w-full truncate text-xs font-medium leading-tight text-ink">{name}</span>{h > 46 && <span className="block w-full truncate text-xs tabular-nums text-muted">{compact(value)}</span>}</>;
  return w > 34 && h >= 20 ? <span className="block w-full truncate text-xs leading-none text-ink/80">{name}</span> : null;
}
const tilePad = (w: number, h: number) => (w > 56 && h > 30 ? "p-1.5" : w > 34 && h >= 20 ? "p-1" : "p-0");

/** On a phone a finger needs a tile it can hit: no tile is smaller than this in either direction. */
const MIN_TILE = 24;
interface PhoneLeaf { o: HN | null; v: number; children?: PhoneLeaf[] }
/** The phone treemap: the parts of `focus` only — one level, one collection at a time — and the smallest of them gathered
    into one tile ("12 smaller parts") until every tile is at least `MIN_TILE` px wide and high. Areas stay true to the
    figures: the gathered tile has the area of its parts together. */
function phoneTiles(focus: HN, W: number, H: number) {
  const kids = [...(focus.children ?? [])].sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  for (let m = kids.length; m >= 1; m--) {
    const rest = kids.slice(m), restValue = d3.sum(rest, (k) => k.value ?? 0);
    const leaves: PhoneLeaf[] = kids.slice(0, m).map((o) => ({ o, v: o.value ?? 0 }));
    if (rest.length) leaves.push({ o: null, v: restValue });
    const root = d3.hierarchy<PhoneLeaf>({ o: null, v: 0, children: leaves }).sum((d) => (d.children ? 0 : d.v));
    const tiles = d3.treemap<PhoneLeaf>().size([W, H]).paddingInner(2).round(true)(root).leaves();
    if (m === 1 || tiles.every((t) => t.x1 - t.x0 >= MIN_TILE && t.y1 - t.y0 >= MIN_TILE)) return { tiles, rest: rest.length };
  }
  return { tiles: [], rest: 0 };
}

function Treemap({ focus, width, pal, metric, pick, tipFor, show, hide, idOf, toList }: ViewProps & { toList: () => void }) {
  const phone = width < 640;
  const H = phone ? 480 : 620;
  const nodes = useMemo(() => {
    if (phone) return [];
    const r = sub(focus, 2).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    return d3.treemap<HN>().size([width, H]).paddingTop((n) => (n.depth === 1 && n.children ? 22 : 0)).paddingInner(2).round(true)(r).descendants().filter((n) => n.depth > 0);
  }, [focus, width, H, phone]);
  const small = useMemo(() => (phone ? phoneTiles(focus, width, H) : null), [focus, width, H, phone]);
  const unit = metric === "words" ? "words" : "items";
  return (
    <motion.div key={idOf(focus)} initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease: "easeOut" }} className="relative w-full" style={{ height: H }}>
      {small?.tiles.map((n) => {
        const o = n.data.o, w = n.x1 - n.x0, h = n.y1 - n.y0;
        if (w < 1 || h < 1) return null;
        if (!o) {
          return (
            <button key="rest" type="button" onClick={toList} aria-label={`${nf(small.rest)} smaller parts, ${nf(n.value)} ${unit} together, show them as a list`}
              className={cn(tile, tilePad(w, h), "border border-dashed border-faint/70 bg-raised")} style={{ left: n.x0, top: n.y0, width: w, height: h }}>
              <TileText name={`${nf(small.rest)} smaller parts · list`} value={n.value} w={w} h={h} />
            </button>
          );
        }
        return (
          <button key={idOf(o)} type="button" aria-label={`${o.data.name}, ${nf(o.value)}${o.children ? ", zoom in" : o.data.href ? ", open" : ""}`} onClick={() => pick(o)}
            onPointerMove={(e) => { if (e.pointerType === "mouse") show(e, tipFor(o)); }} onPointerLeave={hide}
            className={cn(tile, tilePad(w, h))} style={{ left: n.x0, top: n.y0, width: w, height: h, background: `color-mix(in oklab, ${colorOf(o, pal)} 34%, ${pal.surface})` }}>
            <TileText name={o.data.name} value={o.value} w={w} h={h} />
          </button>
        );
      })}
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
        return (
          <button key={idOf(o)} type="button" aria-label={label} onClick={() => pick(o)} onPointerMove={(e) => show(e, tipFor(o))} onPointerLeave={hide}
            className={cn(tile, tilePad(w, h))} style={{ left: n.x0, top: n.y0, width: w, height: h, background: `color-mix(in oklab, ${color} ${n.depth === 1 ? 34 : 26}%, ${pal.surface})` }}>
            <TileText name={o.data.name} value={o.value} w={w} h={h} />
          </button>
        );
      })}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ sunburst (three rings below the focus) */
/** An arc that has the keyboard focus is drawn in full colour inside a ring of the focus colour (the browser's own
    outline would be the rectangle around the arc, which marks nothing). The ring is drawn once more above every arc,
    between two bands of the card's colour: the arcs that follow would otherwise cover half of it, and on an arc of
    nearly the ring's own colour (the verses in the light theme) it would not show. */
const ARC_FOCUS = "outline-none transition-[fill-opacity] duration-150 hover:[fill-opacity:1] focus-visible:[fill-opacity:1] focus-visible:[stroke:var(--ring)] focus-visible:[stroke-width:2.5]";
function Sunburst({ focus, width, pal, pick, up, tipFor, show, hide, idOf }: ViewProps) {
  const size = Math.min(width, 660), R = size / 2 - 2;
  const [ringed, setRinged] = useState<string | null>(null);      // the arc that has the keyboard focus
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
          const text = (n.x1 - n.x0) * rad > 13 ? fitText(o.data.name, r(n.y1) - r(n.y0) - 12, 6.3) : "";
          return (
            <g key={idOf(o)}>
              <path d={arc(n) ?? ""} fill={color} fillOpacity={n.depth === 1 ? 0.78 : n.depth === 2 ? 0.5 : 0.3} tabIndex={0} role="button" aria-label={`${trail(o)}, ${nf(o.value)}${o.children ? ", zoom in" : o.data.href ? ", open" : ""}`}
                className={cn("cursor-pointer", ARC_FOCUS)}
                onClick={() => pick(o)} onKeyDown={onKey(o)} onPointerMove={(e) => show(e, tipFor(o))} onPointerLeave={hide}
                onFocus={(e) => setRinged(e.currentTarget.matches(":focus-visible") ? idOf(o) : null)} onBlur={() => setRinged(null)} />
              {text && <text className="pointer-events-none" transform={`rotate(${deg - 90}) translate(${rad},0) rotate(${deg < 180 ? 0 : 180})`} textAnchor="middle" dy="0.35em" fontSize={11} fill={pal.ink}>{text}</text>}
            </g>
          );
        })}
        {(() => {
          const n = ringed ? nodes.find((x) => idOf(x.data) === ringed) : undefined, d = n ? arc(n) : null;
          return d ? (
            <g aria-hidden className="pointer-events-none" fill="none" strokeLinejoin="round" data-arc-ring>
              <path d={d} stroke={pal.surface} strokeWidth={6.5} />
              <path d={d} stroke="var(--ring)" strokeWidth={2.5} />
            </g>
          ) : null;
        })()}
        <circle r={R * 0.27 - 4} fill={pal.raised} className={focus.parent ? cn("cursor-pointer", ARC_FOCUS) : undefined} tabIndex={focus.parent ? 0 : -1} role={focus.parent ? "button" : undefined} aria-label={focus.parent ? `Zoom out to ${focus.parent.data.name}` : undefined}
          onClick={() => focus.parent && up()} onKeyDown={(e) => { if (focus.parent && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); up(); } }} />
        <g className="pointer-events-none" textAnchor="middle">
          <text y={-8} fontSize={12} fill={pal.muted}>{fitText(focus.data.name, R * 0.5, 6.4)}</text>
          <text y={14} fontSize={20} fontWeight={600} fill={pal.ink}>{compact(focus.value)}</text>
          {focus.parent && <text y={32} fontSize={11} fill={pal.faint}>select to zoom out</text>}
        </g>
      </svg>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ page */
/** How many parts the list shows before it asks: a canto has two dozen chapters, a book up to a hundred. */
const LIST_FIRST = 60;

export default function AtlasPage() {
  const stats = useStats();
  const pal = usePalette();
  const nav = useNavigate();
  const [ref, width] = useBox();
  const { tip, show, hide } = useTip();
  // What the picture shows is in the address: ?by=items · ?view=sunburst · ?at=<key of the region in view>.
  // Each zoom step is an entry of the history (Back goes one level up); the two switches replace the entry.
  const [sp, write] = useViewState();
  const metric = oneOf(sp.get("by"), METRICS, "words");
  const view: View = oneOf(sp.get("view"), VIEWS, typeof window !== "undefined" && window.innerWidth < 640 ? "list" : "treemap");      // no choice yet: the list on a phone, the treemap elsewhere
  const at = sp.get("at");
  const [allOf, setAllOf] = useState<string | null>(null);      // the region whose list is shown in full
  const model = useMemo(() => build(stats.data?.atlas, metric), [stats.data, metric]);
  const focus = model ? ((at && model.byKey.get(at)) || model.root) : null;
  const unit = metric === "words" ? "words" : "items";

  const idOf = (n: HN) => model?.ids.get(n) ?? "0";
  const go = (n: HN) => write({ at: n.parent ? n.data.key : null }, true);
  const pick = (n: HN) => { hide(); if (n.children && n !== focus) go(n); else if (n.data.href) nav(n.data.href); };
  const up = () => { hide(); if (focus?.parent) go(focus.parent); };
  const tipFor = (n: HN) => (
    <>
      <TipTitle>{n.data.name}</TipTitle>
      {n.depth > 1 && <div className="mb-1 text-[11px] text-faint">{trail(n.parent ?? n)}</div>}
      <TipRow color={colorOf(n, pal)} label={metric === "words" ? "Words" : "Items"} value={nf(n.value)} />
      {metric === "words" && n.data.items != null && <TipRow label="Items" value={nf(n.data.items)} />}
      {metric === "items" && n.data.words != null && <TipRow label="Words" value={nf(n.data.words)} />}
      {focus && focus.value ? <TipRow label={`Share of ${focus.data.name}`} value={`${((100 * (n.value ?? 0)) / focus.value).toFixed(1)}%`} /> : null}
      <TipHint>{n.children ? "Select to zoom in" : n.data.href ? "Select to open" : ""}</TipHint>
    </>
  );
  const crumbs = focus ? focus.ancestors().reverse() : [];
  const kids = focus?.children ? [...focus.children].sort((a, b) => (b.value ?? 0) - (a.value ?? 0)) : [];
  const kidMax = kids[0]?.value ?? 1;
  const tops = model?.root.children ?? [];
  const all = !!focus && allOf === idOf(focus);
  // the parts of the region in view, ranked: the list view on a phone, and the text alternative under the map
  const list = (
    <>
      <ol className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
        {(all ? kids : kids.slice(0, LIST_FIRST)).map((k) => (
          <li key={idOf(k)}>
            <button type="button" onClick={() => pick(k)} disabled={!k.children && !k.data.href} className="group grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded py-1 text-left text-sm focus-visible:outline-2 focus-visible:outline-accent sm:min-h-0">
              <span className="truncate text-muted group-hover:text-accent group-disabled:group-hover:text-muted">{k.data.name}</span>
              <span className="tabular-nums text-ink">{nf(k.value)}</span>
              <span className="col-span-2 mt-0.5 h-1 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full" style={{ width: `${Math.max(1, (100 * (k.value ?? 0)) / kidMax)}%`, background: colorOf(k, pal) }} /></span>
            </button>
          </li>
        ))}
      </ol>
      {kids.length > LIST_FIRST && !all && focus && (
        <button type="button" aria-label={`Show all ${nf(kids.length)} parts of ${focus.data.name}`} onClick={() => setAllOf(idOf(focus))} className="btn btn-sm mt-3">Show the other {nf(kids.length - LIST_FIRST)} parts</button>
      )}
    </>
  );
  // what the map holds, said from the index itself: its top branches, its files and words, and what is not on it
  const root = model?.root.data;
  const dup = stats.data?.quality?.duplicateRecordings ?? 0;
  const holds = listed(tops.map((t) => t.data.name.toLowerCase()));
  const noSongs = !tops.some((t) => t.data.key === "songs");

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Corpus atlas" }]} eyebrow="The corpus in pictures" title="Corpus atlas"
        lede="The teachings as one map. Area is proportional to the number of words, or of items by the switch above the map; select any region to travel into it, down to a single chapter, year or book." />
      <ExploreNav />
      {stats.isLoading ? <Loading label="Drawing the atlas…" /> : stats.error || !model || !focus ? <ErrorState error={stats.error ?? "stats.json is not available yet"} /> : (
        <div className="space-y-5">
          <VizCard
            title={<span className="flex flex-wrap items-center gap-1 text-base">
              {crumbs.map((c, i) => (
                <span key={idOf(c)} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-3.5 text-faint" aria-hidden />}
                  {i < crumbs.length - 1 ? <button type="button" onClick={() => go(c)} className="rounded text-muted hover:text-accent focus-visible:outline-2 focus-visible:outline-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{c.data.name}</button> : <span className="text-ink">{c.data.name}</span>}
                </span>
              ))}
            </span>}
            sub={<span className="tabular-nums">{nf(focus.value)} {unit}{focus.children ? ` in ${nf(focus.children.length)} parts` : ""}</span>}
            actions={<>
              <Seg label="Size by" value={metric} onChange={(m) => write({ by: m === "words" ? null : m })} options={[{ value: "words", label: "By words" }, { value: "items", label: "By items" }]} />
              <Seg label="Shown as" value={view} onChange={(v) => write({ view: v })} options={[{ value: "treemap", label: "Treemap" }, { value: "sunburst", label: "Sunburst" }, { value: "list", label: "List" }]} />
            </>}
            footer={<ViewFoot>
              The map holds the {holds}{root?.items != null && root.words != null ? <>: <span className="tabular-nums">{nf(root.items)}</span> source files with <span className="tabular-nums">{nf(root.words)}</span> words</> : null}. An item is one source file{dup > 0 ? <>, so a recording that the source holds in two files ({nf(dup)} of the talks) is two items here</> : null}.
              {noSongs && <> The songs are not on this map; they are listed under <Link to={to.songs()} className="text-accent hover:underline">Songs</Link>.</>}
            </ViewFoot>}>
            <Legend className="mb-3" items={tops.map((t) => ({ key: idOf(t), label: t.data.name, color: colorOf(t, pal), value: `${compact(t.value)} ${unit}` }))} />
            <div ref={ref} className="w-full">
              {view === "list" ? (kids.length > 0 ? list : <p className="py-16 text-center text-muted">{focus.data.name} has no further parts.</p>)
                : width > 0 && (focus.children
                  ? view === "treemap"
                    ? <Treemap focus={focus} width={width} pal={pal} metric={metric} pick={pick} up={up} tipFor={tipFor} show={show} hide={hide} idOf={idOf} toList={() => write({ view: "list" })} />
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
