/* A small concept map of ONE unit: its concepts as dots, joined when they occur in the same part
   (talk segment / chapter part). Laid out once with d3-force (no animation), drawn as SVG so every dot of a concept
   that has a page is a real, focusable link to it (a concept recorded once has none: its dot is hollow and leads
   nowhere — door.ts). Hue + shape = type family (see the encoding in kgview.ts); a legend and the hover / focus card
   name the type, so identity never rests on colour alone. */
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Delaunay, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from "d3";
import type { KgKind, KgPart } from "@/lib/kg";
import { cn } from "@/lib/cn";
import { FamilyMark } from "@/features/kg/FamilyMark";
import { conceptFamily, conceptPage, doorAnswer, familiesOf, humanize, markPath, onceNote, partNoun, type HasPage } from "./kgview";
import { useConceptDoor, useDoors } from "./door";
import { LABEL } from "./sections";

const MAX_NODES = 40;
/* The map is drawn only where it can say something the list of concepts does not (R11): the text has several parts
   — within ONE part every concept meets every other, so the lines would be a complete graph by construction — and
   at least five concepts. */
const MIN_NODES = 5;
/** Radius of the area around a dot that takes the pointer or the finger: 44 px across (R12). */
const HIT = 22;
interface Node extends SimulationNodeDatum { id: string; label: string; short: string; type: string; n: number; page: HasPage; r: number; cell: string; named: boolean; x: number; y: number; lx: number }   // lx: label centre (kept inside the frame); cell: the part of the frame nearer to this dot than to any other
interface Edge extends SimulationLinkDatum<Node> { a: string; b: string; w: number }
interface Graph { nodes: Omit<Node, "x" | "y" | "lx" | "r" | "cell" | "named">[]; edges: { a: string; b: string; w: number }[]; total: number; maxN: number; maxW: number }

const shorten = (label: string, max: number) => {
  const s = label.replace(/\s*\([^)]*\)/g, "").trim() || label;
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
};

function buildGraph(parts: KgPart[]): Graph {
  const rows = new Map<string, { id: string; label: string; short: string; type: string; n: number; page: HasPage }>();
  const perPart: string[][] = [];
  for (const p of parts) {
    const ids: string[] = [];
    for (const c of p.concepts ?? []) {
      if (!Array.isArray(c) || !c[0] || ids.includes(c[0])) continue;
      ids.push(c[0]);
      const row = rows.get(c[0]);
      if (row) { row.n++; row.page ??= conceptPage(c); }
      else rows.set(c[0], { id: c[0], label: c[1] || c[0], short: "", type: c[2] || "other", n: 1, page: conceptPage(c) });
    }
    perPart.push(ids);
  }
  const nodes = [...rows.values()].sort((a, b) => b.n - a.n).slice(0, MAX_NODES);
  const keep = new Set(nodes.map((n) => n.id));
  const w = new Map<string, number>();
  for (const ids of perPart) {
    const here = ids.filter((i) => keep.has(i));
    for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
      const k = here[i] < here[j] ? `${here[i]}\u0000${here[j]}` : `${here[j]}\u0000${here[i]}`;
      w.set(k, (w.get(k) ?? 0) + 1);
    }
  }
  const edges = [...w].map(([k, n]) => { const [a, b] = k.split("\u0000"); return { a, b, w: n }; });
  return { nodes, edges, total: rows.size, maxN: Math.max(1, ...nodes.map((n) => n.n)), maxW: Math.max(1, ...edges.map((e) => e.w)) };
}

/** Static force layout. Simulated in a box squeezed horizontally by `K`, then stretched back — so the room kept
    around each dot is a wide ellipse, which is the shape a text label needs. */
function layout(g: Graph, W: number, H: number): { nodes: Node[]; edges: Edge[] } {
  const narrow = W < 520;
  const padX = narrow ? 30 : 64, padTop = 18, padBottom = 30;
  const K = Math.max(1.15, Math.min(2.5, ((W - 2 * padX) / (H - padTop - padBottom)) * 1.1));   // squeeze ≈ the frame's shape
  const few = g.nodes.length <= (narrow ? 8 : 16);
  const nodes: Node[] = g.nodes.map((d, i) => ({
    ...d, short: shorten(d.label, narrow ? 18 : few ? 28 : 22), named: few || i < (narrow ? 10 : 18),   // label candidates; see the fitting pass below
    r: g.maxN > 1 ? 5 + 6.5 * Math.sqrt((d.n - 1) / (g.maxN - 1)) : 6, cell: "", x: 0, y: 0, lx: 0,
  }));
  const edges: Edge[] = g.edges.map((e) => ({ ...e, source: e.a, target: e.b }));
  const clique = g.maxW === 1;
  // When every concept occurs with every other (a single part), the lines say little — so let the layout say
  // something else: concepts of the same type family gather together.
  const fams = [...new Set(nodes.map((n) => conceptFamily(n.type).key))];
  const home = new Map(fams.map((k, i) => [k, fams.length > 1 ? [Math.cos((2 * Math.PI * i) / fams.length) * 46, Math.sin((2 * Math.PI * i) / fams.length) * 62] : [0, 0]]));
  const hx = (d: Node) => (clique ? home.get(conceptFamily(d.type).key)![0] : 0), hy = (d: Node) => (clique ? home.get(conceptFamily(d.type).key)![1] : 0);
  const sim = forceSimulation<Node>(nodes)
    .force("link", forceLink<Node, Edge>(edges).id((d) => d.id).distance((l) => (clique ? 90 : 70 / Math.sqrt(l.w))).strength((l) => (clique ? 0.004 : 0.03 + 0.25 * (l.w / g.maxW))))
    .force("charge", forceManyBody<Node>().strength(-Math.min(240, 40 + 1800 / Math.max(1, nodes.length))))
    .force("collide", forceCollide<Node>().radius((d) => d.r + (d.named ? 17 : 6)).iterations(2))
    .force("x", forceX<Node>(hx).strength(clique ? 0.2 : 0.07))
    .force("y", forceY<Node>(hy).strength(clique ? 0.2 : 0.07))
    .stop();
  for (let i = 0; i < 280; i++) sim.tick();

  // stretch back, then fit into the frame (labels hang below the dots → more room at the bottom);
  // the slack axis may stretch a little further so the map uses the room it has
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const n of nodes) { n.x *= K; x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
  const fx = (W - 2 * padX) / Math.max(1, x1 - x0), fy = (H - padTop - padBottom) / Math.max(1, y1 - y0);
  const s = Math.min(1.5, fx, fy), sx = Math.min(fx, s * 1.3), sy = Math.min(fy, s * 1.3);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, ox = W / 2, oy = padTop + (H - padTop - padBottom) / 2;
  for (const n of nodes) { n.x = ox + (n.x - cx) * sx; n.y = oy + (n.y - cy) * sy; }
  // The area that takes the pointer or the finger is a circle of 44 px around each dot (R12; the marks themselves are
  // 10–23 px) — cut along the border of the dot's cell, so that where two dots stand closer than 44 px a touch goes to
  // the nearer one and no dot takes another's.
  if (nodes.length > 1) {
    const cells = Delaunay.from(nodes, (n) => n.x, (n) => n.y).voronoi([0, 0, W, H]);
    nodes.forEach((n, i) => { n.cell = cells.renderCell(i) ?? ""; });
  }

  // Labels: the most frequent concepts first; a label is kept only where it collides with no label already
  // placed and covers no other dot — the rest show on hover / focus.
  const placed: [number, number, number, number][] = [];
  for (const n of nodes) {
    const w = n.short.length * 6.2 + 6, top = n.y + n.r + 2, bottom = top + 14;
    n.lx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, n.x));
    if (!n.named) continue;
    const l = n.lx - w / 2, r = n.lx + w / 2;
    const hitsLabel = placed.some(([a, b, c, d]) => l < c && r > a && top < d && bottom > b);
    const hitsDot = nodes.some((m) => m !== n && m.x > l - m.r && m.x < r + m.r && m.y > top - m.r && m.y < bottom + m.r);
    if (hitsLabel || hitsDot) n.named = false; else placed.push([l, top, r, bottom]);
  }
  return { nodes, edges };
}

export function ConceptMap({ parts, kind, className }: { parts: KgPart[]; kind: KgKind; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [hot, setHot] = useState<string | null>(null);
  const [said, setSaid] = useState<{ id: string; t: string } | null>(null);   // the answer of the last look-up that did not lead to a page
  const doorOf = useDoors();
  const uid = `kgmap${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
  const graph = useMemo(() => buildGraph(parts), [parts]);
  const count = graph.nodes.length;
  const shown = parts.length > 1 && count >= MIN_NODES;
  /* The frame's height depends on its width (460 px from 520 px of width, 330–400 px below), so the width is measured
     BEFORE the first paint: measured after it, the frame grew by up to 130 px and pushed the notes under it down. */
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    setW(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown]);

  const H = Math.min(W < 520 ? (count > 16 ? 400 : 330) : 460, 140 + 36 * count);   // a few dots do not get a tall frame
  const lay = useMemo(() => (W > 0 ? layout(graph, W, H) : null), [graph, W, H]);
  const near = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const e of graph.edges) { (m.get(e.a) ?? m.set(e.a, new Set()).get(e.a)!).add(e.b); (m.get(e.b) ?? m.set(e.b, new Set()).get(e.b)!).add(e.a); }
    return m;
  }, [graph]);

  if (!shown) return null;
  const noun = partNoun(kind).toLowerCase();
  const fams = familiesOf(graph.nodes);
  const hov = hot && lay ? lay.nodes.find((n) => n.id === hot) : undefined;
  const lit = (id: string) => !hot || id === hot || !!near.get(hot)?.has(id);
  const once = graph.nodes.filter((n) => doorOf(n.id, n.page) === "none").length;
  const onHot = (id: string | null) => { setHot(id); if (id) setSaid((s) => (s && s.id !== id ? null : s)); };   // an answer stays until the reader turns to another dot

  return (
    <figure className={cn("card overflow-hidden", className)}>
      <figcaption className="px-4 pt-4 sm:px-5">
        <div className={LABEL}>Concept map</div>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">
          Lines join concepts that occur in the same {noun}; a heavier line means they meet in more {noun}s, a larger dot that the concept returns in more {noun}s.
          {graph.total > graph.nodes.length && <> Showing the {graph.nodes.length} most frequent of {graph.total} concepts.</>}
        </p>
      </figcaption>

      <div ref={box} className="relative" style={{ height: H }}>
        {lay && (
          <svg width={W} height={H} role="group" aria-label={`Map of ${graph.nodes.length} concepts and how they occur together`} className="block select-none">
            <g aria-hidden>
              {lay.edges.map((e) => {
                const s = e.source as Node, t = e.target as Node, k = e.w / graph.maxW;
                const on = !!hot && (e.a === hot || e.b === hot);
                return <line key={`${e.a}|${e.b}`} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke={on ? "var(--ink)" : "var(--faint)"}
                  strokeWidth={graph.maxW === 1 ? 0.75 : 0.6 + 1.9 * k} strokeOpacity={hot ? (on ? 0.6 : 0.04) : graph.maxW === 1 ? 0.11 : 0.14 + 0.5 * k} strokeLinecap="round" />;
              })}
            </g>
            {lay.nodes.map((n, i) => <Dot key={n.id} n={n} clip={`${uid}-${i}`} kind={kind} hot={n.id === hot} lit={lit(n.id)} onHot={onHot}
              onAnswer={(has) => { const t = doorAnswer(n.label, kind, has); setSaid(t ? { id: n.id, t } : null); }} />)}
          </svg>
        )}
        {hov && (
          <div role="tooltip" className="pointer-events-none absolute z-10 w-max max-w-[15rem] -translate-x-1/2 -translate-y-full rounded-lg border border-line-strong bg-raised px-2.5 py-1.5 text-xs shadow-e2"
            style={{ left: Math.max(96, Math.min(W - 96, hov.x)), top: Math.max(56, hov.y - hov.r - 8) }}>
            <div className="font-semibold text-ink">{hov.label}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-muted">
              <FamilyMark fam={conceptFamily(hov.type)} size={10} />
              {humanize(hov.type) || "Concept"}<span className="tabular-nums text-faint">· in {hov.n} of {parts.length} {noun}s</span>
            </div>
            {doorOf(hov.id, hov.page) === "none" && <div className="mt-0.5 text-muted">{cap(onceNote(kind))}</div>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
        {fams.map(({ fam, n }) => (
          <span key={fam.key} className="inline-flex items-center gap-1.5"><FamilyMark fam={fam} size={11} />{fam.label}<span className="tabular-nums text-faint">{n}</span></span>
        ))}
        {once > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <svg aria-hidden width={11} height={11} viewBox="-8 -8 16 16" className="shrink-0"><circle r={5} fill="none" stroke="var(--muted)" strokeWidth={1.6} strokeDasharray="2.6 2" /></svg>
            Hollow: {onceNote(kind)}<span className="tabular-nums text-faint">{once}</span>
          </span>
        )}
        <span className="ml-auto text-faint">Select a dot to open the concept</span>
      </div>
      <p role="status" className={cn("px-4 text-xs text-muted sm:px-5", said && "pb-3")}>{said?.t}</p>
    </figure>
  );
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** One dot of the map: a link to the concept's page when it has one (door.ts), otherwise the mark alone, drawn hollow. */
function Dot({ n, clip, kind, hot, lit, onHot, onAnswer }: { n: Node; clip: string; kind: KgKind; hot: boolean; lit: boolean; onHot: (id: string | null) => void; onAnswer: (has: boolean | null) => void }) {
  const fam = conceptFamily(n.type);
  const { door, busy, props } = useConceptDoor(n.id, n.page, onAnswer);
  const none = door === "none";
  const type = humanize(n.type).toLowerCase() || "concept";
  return (
    <a {...props} data-door={door} aria-label={none ? undefined : `${n.label} — ${type}`}
      onMouseEnter={() => onHot(n.id)} onMouseLeave={() => onHot(null)} onFocus={() => onHot(n.id)} onBlur={() => onHot(null)}
      className={cn("outline-none [&:focus-visible>.mark]:stroke-[var(--ring)]", none ? "cursor-default" : busy ? "cursor-progress" : "cursor-pointer")} style={{ opacity: lit ? 1 : 0.28, transition: "opacity .15s" }}>
      {none && <title>{`${n.label} — ${type}; ${onceNote(kind)}`}</title>}
      {n.cell && <clipPath id={clip} clipPathUnits="userSpaceOnUse"><path d={n.cell} /></clipPath>}
      <circle cx={n.x} cy={n.y} r={HIT} fill="transparent" clipPath={n.cell ? `url(#${clip})` : undefined} />
      <path className="mark" d={markPath(fam.shape, hot ? n.r + 1.5 : n.r)} transform={`translate(${n.x} ${n.y})`} strokeLinejoin="round"
        {...(none ? { fill: "var(--surface)", stroke: fam.css, strokeWidth: 1.6, strokeDasharray: "2.6 2" } : { fill: fam.css, stroke: "var(--surface)", strokeWidth: 2 })} />
      {(n.named || hot) && (
        <text x={n.lx} y={n.y + n.r + 12} textAnchor="middle" fontSize={11} fontWeight={hot ? 600 : 500}
          fill={hot ? "var(--ink)" : "var(--muted)"} stroke="var(--surface)" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" style={{ pointerEvents: "none" }}>
          {n.short}
        </text>
      )}
    </a>
  );
}
