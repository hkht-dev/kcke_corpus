/* A small concept map of ONE unit: its concepts as dots, joined when they occur in the same part
   (talk segment / chapter part). Laid out once with d3-force (no animation), drawn as SVG so every dot is a
   real, focusable link to the concept's page. Hue + shape = type family (see the encoding in kgview.ts); a legend
   and the hover / focus card name the type, so identity never rests on colour alone. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from "d3";
import { kgTo, type KgKind, type KgPart } from "@/lib/kg";
import { cn } from "@/lib/cn";
import { FamilyMark } from "@/features/kg/FamilyMark";
import { conceptFamily, familiesOf, humanize, markPath, partNoun } from "./kgview";
import { LABEL } from "./sections";

const MAX_NODES = 40;
/* The map is drawn only where it can say something the list of concepts does not (R11): the text has several parts
   — within ONE part every concept meets every other, so the lines would be a complete graph by construction — and
   at least five concepts. */
const MIN_NODES = 5;
interface Node extends SimulationNodeDatum { id: string; label: string; short: string; type: string; n: number; r: number; named: boolean; x: number; y: number; lx: number }   // lx: label centre (kept inside the frame)
interface Edge extends SimulationLinkDatum<Node> { a: string; b: string; w: number }
interface Graph { nodes: Omit<Node, "x" | "y" | "lx" | "r" | "named">[]; edges: { a: string; b: string; w: number }[]; total: number; maxN: number; maxW: number }

const shorten = (label: string, max: number) => {
  const s = label.replace(/\s*\([^)]*\)/g, "").trim() || label;
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
};

function buildGraph(parts: KgPart[]): Graph {
  const rows = new Map<string, { id: string; label: string; short: string; type: string; n: number }>();
  const perPart: string[][] = [];
  for (const p of parts) {
    const ids: string[] = [];
    for (const c of p.concepts ?? []) {
      if (!Array.isArray(c) || !c[0] || ids.includes(c[0])) continue;
      ids.push(c[0]);
      const row = rows.get(c[0]);
      if (row) row.n++; else rows.set(c[0], { id: c[0], label: c[1] || c[0], short: "", type: c[2] || "other", n: 1 });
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
    r: g.maxN > 1 ? 5 + 6.5 * Math.sqrt((d.n - 1) / (g.maxN - 1)) : 6, x: 0, y: 0, lx: 0,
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
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const graph = useMemo(() => buildGraph(parts), [parts]);
  const count = graph.nodes.length;
  const H = Math.min(W < 520 ? (count > 16 ? 400 : 330) : 460, 140 + 36 * count);   // a few dots do not get a tall frame
  const lay = useMemo(() => (W > 0 ? layout(graph, W, H) : null), [graph, W, H]);
  const near = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const e of graph.edges) { (m.get(e.a) ?? m.set(e.a, new Set()).get(e.a)!).add(e.b); (m.get(e.b) ?? m.set(e.b, new Set()).get(e.b)!).add(e.a); }
    return m;
  }, [graph]);

  const multi = parts.length > 1;
  if (!multi || count < MIN_NODES) return null;
  const noun = partNoun(kind).toLowerCase();
  const fams = familiesOf(graph.nodes);
  const hov = hot && lay ? lay.nodes.find((n) => n.id === hot) : undefined;
  const lit = (id: string) => !hot || id === hot || !!near.get(hot)?.has(id);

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
            {lay.nodes.map((n) => {
              const fam = conceptFamily(n.type), on = lit(n.id), show = n.named || n.id === hot;
              return (
                <Link key={n.id} to={kgTo.concept(n.id)} aria-label={`${n.label} — ${humanize(n.type).toLowerCase() || "concept"}`}
                  onMouseEnter={() => setHot(n.id)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(n.id)} onBlur={() => setHot(null)}
                  className="cursor-pointer outline-none [&:focus-visible>.mark]:stroke-[var(--ring)]" style={{ opacity: on ? 1 : 0.28, transition: "opacity .15s" }}>
                  <circle cx={n.x} cy={n.y} r={n.r + 9} fill="transparent" />
                  <path className="mark" d={markPath(fam.shape, n.id === hot ? n.r + 1.5 : n.r)} transform={`translate(${n.x} ${n.y})`} fill={fam.css} stroke="var(--surface)" strokeWidth={2} strokeLinejoin="round" />
                  {show && (
                    <text x={n.lx} y={n.y + n.r + 12} textAnchor="middle" fontSize={11} fontWeight={n.id === hot ? 600 : 500}
                      fill={n.id === hot ? "var(--ink)" : "var(--muted)"} stroke="var(--surface)" strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" style={{ pointerEvents: "none" }}>
                      {n.short}
                    </text>
                  )}
                </Link>
              );
            })}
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
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
        {fams.map(({ fam, n }) => (
          <span key={fam.key} className="inline-flex items-center gap-1.5"><FamilyMark fam={fam} size={11} />{fam.label}<span className="tabular-nums text-faint">{n}</span></span>
        ))}
        <span className="ml-auto text-faint">Select a dot to open the concept</span>
      </div>
    </figure>
  );
}
