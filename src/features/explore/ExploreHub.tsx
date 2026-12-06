import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import * as d3 from "d3";
import { sankey as d3Sankey, sankeyLinkHorizontal, type SankeyLink, type SankeyNode } from "d3-sankey";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useCiteCounts, useDictIndex, useManifest, useStats, useVerseToc } from "@/lib/data";
import { divisionKey, to, verseLabel } from "@/lib/refs";
import type { AtlasNode, Stats } from "@/lib/types";
import type { Regions } from "@/features/sem/engine";
import { Page, PageHeader, Skeleton, Stat, compact, nf } from "@/components/ui";
import { CorpusPulse } from "./CorpusPulse";
import { heatScale } from "@/features/reader/lib";
import { heatRamp } from "./HeatPage";
import { EXPLORE, collectionOf, listed, useBox, usePalette, type Palette } from "./viz";

const PH = 150; // preview height
/** Colour of a collection in the previews: one per collection, every kind of talk in the talks colour. */
const tint = (name: string | undefined | null, pal: Palette): string | null => { const c = collectionOf(name); return c ? pal[c === "convo" ? "lectures" : c] : null; };

/* ------------------------------------------------------------------ live previews (non-interactive: the whole card is the link) */
function AtlasPreview({ stats, pal }: { stats?: Stats; pal: Palette }) {
  const [ref, width] = useBox();
  const tiles = useMemo(() => {
    if (!stats?.atlas || !width) return [];
    const root = d3.hierarchy<AtlasNode>(stats.atlas, (d) => (d.children?.length ? d.children : undefined)).sum((d) => (d.children?.length ? 0 : (d.words ?? 0))).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    return d3.treemap<AtlasNode>().size([width, PH]).paddingInner(1.5).round(true)(root).descendants().filter((n) => n.depth === Math.min(2, root.height));
  }, [stats, width]);
  return (
    <div ref={ref} className="relative w-full" style={{ height: PH }}>
      {tiles.map((n, i) => {
        const top = n.ancestors().find((a) => a.depth === 1) ?? n, c = tint(top.data.key, pal) ?? tint(top.data.name, pal), w = n.x1 - n.x0, h = n.y1 - n.y0;
        return (
          <div key={i} className="absolute overflow-hidden rounded-[3px]" style={{ left: n.x0, top: n.y0, width: w, height: h, background: `color-mix(in oklab, ${c ?? pal.faint} 34%, ${pal.surface})` }}>
            {w > 60 && h > 22 && <span className="block truncate px-1.5 pt-1 text-[11px] leading-none text-ink/80">{n.data.name}</span>}
          </div>
        );
      })}
    </div>
  );
}

function HeatPreview({ pal }: { pal: Palette }) {
  const [ref, width] = useBox();
  const toc = useVerseToc("BG");
  const counts = useCiteCounts();
  const rows = useMemo(() => {
    const divs = toc.data?.groups[0]?.divisions ?? [];
    const by = new Map<string, Map<number, number>>();
    let max = 0;
    for (const [id, n] of Object.entries(counts.data ?? {})) {
      if (!id.startsWith("BG_")) continue;
      const k = divisionKey(id), num = parseInt(id.slice(id.lastIndexOf("_") + 1), 10);
      if (!by.has(k)) by.set(k, new Map());
      by.get(k)!.set(num, n);
      if (n > max) max = n;
    }
    return { max, rows: divs.map((d) => { const m = by.get(d.key); const len = Math.max(d.count, m ? Math.max(...m.keys()) : 0); return Array.from({ length: len }, (_, i) => m?.get(i + 1) ?? 0); }) };
  }, [toc.data, counts.data]);
  const longest = Math.max(1, ...rows.rows.map((r) => r.length));
  const s = Math.max(2, Math.min(PH / Math.max(1, rows.rows.length), width / longest));
  const ramp = heatRamp(pal), scale = heatScale(rows.max);
  return (
    <div ref={ref} className="flex w-full items-center" style={{ height: PH }}>
      {width > 0 && rows.rows.length > 0 && (
        <svg width={width} height={rows.rows.length * s} aria-hidden>
          {rows.rows.map((r, ri) => r.map((n, i) => <rect key={`${ri}-${i}`} x={i * s} y={ri * s} width={Math.max(1, s - 1)} height={Math.max(1, s - 1)} rx={s > 5 ? 1.5 : 0} fill={ramp(scale.level(n))} />))}
        </svg>
      )}
    </div>
  );
}

interface PN { id: string; color: string }
interface PL { source: string; target: string; value: number }
function FlowsPreview({ stats, pal }: { stats?: Stats; pal: Palette }) {
  const [ref, width] = useBox();
  const g = useMemo(() => {
    if (!stats?.flows?.length || !width) return null;
    const agg = new Map<string, { d: number; s: number }>();
    for (const f of stats.flows) {
      if (!(f.n > 0)) continue;
      const k = `${f.from}|${f.to.split("_")[0]}`, e = agg.get(k) ?? { d: 0, s: 0 };
      if (f.to.includes("_")) e.s += f.n; else e.d += f.n;
      agg.set(k, e);
    }
    const nodes = new Map<string, PN>(), links: PL[] = [];
    for (const [k, e] of agg) {
      const [from, book] = k.split("|"), value = e.d && e.s ? Math.max(e.d, e.s) : e.d + e.s;
      if (!value) continue;
      nodes.set(`s:${from}`, { id: `s:${from}`, color: from === "letter" ? pal.letters : from === "book" ? pal.books : from === "purport" ? pal.verses : pal.lectures });
      nodes.set(`b:${book}`, { id: `b:${book}`, color: pal.verses });
      links.push({ source: `s:${from}`, target: `b:${book}`, value });
    }
    if (!links.length) return null;
    return d3Sankey<PN, PL>().nodeId((d) => d.id).nodeWidth(6).nodePadding(4).extent([[0, 2], [width, PH - 2]])({ nodes: [...nodes.values()], links });
  }, [stats, width, pal]);
  const path = sankeyLinkHorizontal<PN, PL>();
  return (
    <div ref={ref} className="w-full" style={{ height: PH }}>
      {g && (
        <svg width={width} height={PH} aria-hidden>
          <g fill="none">{g.links.map((l: SankeyLink<PN, PL>, i) => <path key={i} d={path(l) ?? ""} stroke={(l.source as SankeyNode<PN, PL>).color} strokeOpacity={0.34} strokeWidth={Math.max(1, l.width ?? 1)} />)}</g>
          {g.nodes.map((n) => <rect key={n.id} x={n.x0} y={n.y0} width={(n.x1 ?? 0) - (n.x0 ?? 0)} height={Math.max(1, (n.y1 ?? 0) - (n.y0 ?? 0))} rx={1.5} fill={n.color} />)}
        </svg>
      )}
    </div>
  );
}

function ConstellationPreview({ stats, pal }: { stats?: Stats; pal: Palette }) {
  const [ref, width] = useBox();
  const top = (stats?.topCited ?? []).slice(0, 42);
  const max = top[0]?.[1] ?? 1, cx = width / 2, cy = PH / 2;
  const pts = top.map(([id, n], i) => {
    const a = i * 2.39996, rr = i === 0 ? 0 : 14 + Math.sqrt(i) * (Math.min(width, 520) / 2 - 20) / Math.sqrt(42);
    return { id, n, x: cx + Math.cos(a) * rr * 1.5, y: cy + Math.sin(a) * rr * 0.62, r: 2 + 7 * Math.sqrt(n / max) };
  });
  return (
    <div ref={ref} className="w-full" style={{ height: PH }}>
      {width > 0 && pts.length > 0 && (
        <svg width={width} height={PH} aria-hidden>
          {pts.slice(1).map((p) => <line key={p.id} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={pal.faint} strokeOpacity={0.3} />)}
          {pts.map((p, i) => <circle key={p.id} cx={p.x} cy={p.y} r={p.r} fill={pal.verses} fillOpacity={i === 0 ? 1 : 0.85} stroke={pal.surface} strokeWidth={1.5} />)}
          <text x={cx} y={cy + pts[0].r + 13} textAnchor="middle" fontSize={11} fontWeight={600} fill={pal.ink} stroke={pal.surface} strokeWidth={3} paintOrder="stroke">{verseLabel(pts[0].id)}</text>
        </svg>
      )}
    </div>
  );
}

function WordsPreview() {
  const dict = useDictIndex();
  const top = (dict.data?.top ?? []).slice(0, 16);
  const max = top[0]?.[1] ?? 1;
  return (
    <div className="flex w-full flex-wrap content-center items-baseline justify-center gap-x-3 gap-y-1 overflow-hidden px-2" style={{ height: PH }} aria-hidden>
      {top.map(([w, n], i) => <span key={w} className="font-serif italic leading-tight" style={{ fontSize: 12 + 20 * Math.sqrt(n / max), color: i < 3 ? "var(--ink)" : i < 9 ? "var(--muted)" : "var(--faint)" }}>{w}</span>)}
    </div>
  );
}

/** The map by meaning in small: its regions as dots where the map puts them, sized by their passages and coloured by the
    collection most of their passages come from (R2). The page and its data are the meaning search's (/meaning/map,
    src/features/sem): the regions are read with its own loader, imported only when this card is drawn, so the Explore
    page does not carry the meaning engine. Nothing is drawn while they load, or if the meaning index is absent. */
const KIND_TINT = { verse: "verses", talk: "lectures", letter: "letters", book: "books" } as const;
const useRegions = () => useQuery({ queryKey: ["sem", "regions"], queryFn: () => import("@/features/sem/engine").then((m) => m.loadClusters()), staleTime: Infinity, retry: false });
function MapPreview({ regions, pal }: { regions?: Regions; pal: Palette }) {
  const [ref, width] = useBox();
  const dots = useMemo(() => {
    if (!regions?.clusters?.length || !width || !regions.width || !regions.height) return [];
    const k = Math.min((width - 16) / regions.width, (PH - 16) / regions.height);
    const ox = (width - regions.width * k) / 2, oy = (PH - regions.height * k) / 2;
    const max = Math.max(1, ...regions.clusters.map((c) => c.size));
    return [...regions.clusters].sort((a, b) => b.size - a.size).map((c) => ({
      id: c.id, x: ox + c.x * k, y: oy + c.y * k, r: 2 + 8 * Math.sqrt(c.size / max), color: pal[KIND_TINT[c.dominant] ?? "verses"], o: 0.35 + 0.5 * (c.share ?? 0),
    }));
  }, [regions, width, pal]);
  return (
    <div ref={ref} className="w-full" style={{ height: PH }}>
      {dots.length > 0 && (
        <svg width={width} height={PH} aria-hidden>
          {dots.map((d) => <circle key={d.id} cx={d.x} cy={d.y} r={d.r} fill={d.color} fillOpacity={d.o} stroke={pal.surface} strokeWidth={1} />)}
        </svg>
      )}
    </div>
  );
}

/** "Six", "Seven": the number of pictures, said in the lede. */
const COUNT_WORD = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** A figure of a headline tile: the number once its file has arrived, until then a bar of the very same height, so that
    the tile, and with it the cards below, stands where it will stay. */
const figure = (v: string | null | undefined) => v ?? <Skeleton className="h-[1em] w-24 max-w-full" />;
/** A sub-line that keeps the room of its longest wording from the first paint (`room` is laid out, unseen, in the same
    cell): the line may then turn up, or change, without moving anything. */
const Held = ({ room, children }: { room: string; children?: ReactNode }) => (
  <span className="grid tabular-nums"><span aria-hidden className="invisible col-start-1 row-start-1">{room}</span><span className="col-start-1 row-start-1">{children}</span></span>
);

export default function ExploreHub() {
  const stats = useStats();
  const manifest = useManifest();
  const regions = useRegions();
  const pal = usePalette();
  const c = manifest.data?.counts;
  const waiting = !stats.data && !stats.error;
  const dup = stats.data?.quality?.duplicateRecordings ?? 0;      // second files of a recording: the talk is counted once
  // words and files are taken from one and the same entry of the index — the tree the atlas draws — so that the two
  // figures always describe the same set of files; its branches say which collections that is
  const atlas = stats.data?.atlas;
  const held = atlas?.children?.map((n) => (n.key === "lectures" ? "talks" : n.name.toLowerCase())) ?? [];
  const previews: Record<string, ReactNode> = {
    [to.exploreView("atlas")]: <AtlasPreview stats={stats.data} pal={pal} />,
    [to.exploreView("heat")]: <HeatPreview pal={pal} />,
    [to.exploreView("trends")]: <CorpusPulse height={PH} preview />,
    [to.exploreView("flows")]: <FlowsPreview stats={stats.data} pal={pal} />,
    [to.constellation()]: <ConstellationPreview stats={stats.data} pal={pal} />,
    [to.exploreView("words")]: <WordsPreview />,
    [to.meaningMap()]: <MapPreview regions={regions.data} pal={pal} />,
  };
  const onMap = regions.data?.clusters?.reduce((a, c) => a + c.size, 0) ?? 0;
  const facts: Record<string, string | undefined> = {
    [to.exploreView("atlas")]: atlas?.words != null && atlas.items != null ? `${compact(atlas.words)} words in ${nf(atlas.items)} files` : undefined,
    [to.exploreView("heat")]: c ? `${nf(c.verses)} verses` : undefined,
    [to.exploreView("trends")]: manifest.data ? `${manifest.data.years[0]}–${manifest.data.years[1]}` : undefined,
    [to.exploreView("flows")]: stats.data ? `${nf(stats.data.flows.reduce((a, f) => a + (f.to.includes("_") ? 0 : f.n), 0) || stats.data.flows.reduce((a, f) => a + f.n, 0))} citations` : undefined,
    [to.constellation()]: stats.data?.topCited?.[0] ? `${verseLabel(stats.data.topCited[0][0])} · cited ${nf(stats.data.topCited[0][1])}×` : undefined,
    [to.exploreView("words")]: c ? `${nf(c.dictWords)} words` : undefined,
    [to.meaningMap()]: onMap > 0 ? `${nf(onMap)} passages in ${nf(regions.data!.clusters.length)} regions` : undefined,
  };
  return (
    <Page wide>
      <PageHeader eyebrow="The corpus in pictures" title="Explore hub"
        lede={`${COUNT_WORD[EXPLORE.length] ?? nf(EXPLORE.length)} ways of seeing the teachings whole: their size, their heat, their rhythm in time, the threads of citation that bind every talk and letter back to the verses, and a map of the passages by the words they share. Every mark opens the text behind it.`} />
      {/* the five tiles stand from the first paint; each figure fills in when its file arrives */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-busy={!c || waiting || undefined}>
        <Stat label="Verses" tone="verses" value={figure(c && nf(c.verses))} sub="in five scriptures" />
        <Stat label="Talks" tone="lectures" value={figure(c && !waiting ? nf(c.lectures - dup) : null)}
          sub={<Held room="recordings · 000 of them held in two files">{waiting ? "" : dup ? `recordings · ${nf(dup)} of them held in two files` : "lectures and conversations"}</Held>} />
        <Stat label="Letters" tone="letters" value={figure(c && nf(c.letters))} />
        <Stat label="Book chapters" tone="books" value={figure(c && nf(manifest.data?.prose?.chapters ?? c.bookChapters))} />
        <Stat label="Words" value={figure(atlas?.words != null ? compact(atlas.words) : !waiting && c ? compact(c.words) : null)} className="col-span-2 sm:col-span-1"
          sub={<Held room="in the verses, talks, letters and books">{held.length ? `in the ${listed(held)}` : ""}</Held>} />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {EXPLORE.map((e, i) => (
          <motion.div key={e.path} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.05, ease: "easeOut" }} whileHover={{ y: -3 }}>
            <Link to={e.path} className="card group block h-full overflow-hidden transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-accent">
              <div className="pointer-events-none border-b border-line bg-bg/40 p-4">{previews[e.path]}</div>
              <div className="p-5">
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center rounded-xl bg-accent-soft text-accent"><e.icon className="size-4" /></span>
                  <h2 className="h-card">{e.title}</h2>
                  <ArrowRight className="ml-auto size-4 text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">{e.blurb}</p>
                {/* the line is there from the start (its figure comes with the index), so the card keeps its height */}
                <p className="mt-3 min-h-4 text-xs tabular-nums text-faint">{facts[e.path] ?? ""}</p>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
      {stats.error ? <p className="mt-6 text-sm text-muted">The statistics index could not be loaded yet, so previews may be empty. <Link to={to.home()} className="text-accent hover:underline">Back home</Link></p> : null}
    </Page>
  );
}
