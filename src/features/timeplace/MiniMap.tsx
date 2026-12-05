/* 2D world map (d3-geo + bundled world-atlas). Used as the compact map across the site and as the
   no-WebGL fallback of the globe. Theme-aware: every colour is a CSS token. */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { geoGraticule10, geoNaturalEarth1, geoOrthographic, geoPath, scaleSqrt, select, zoom as d3zoom, zoomIdentity, type GeoProjection, type ZoomBehavior } from "d3";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { to } from "@/lib/refs";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useSize, useWorld } from "./shared";

export interface MiniMapPlace { lat: number; lng: number; weight: number; label?: string; slug?: string; /** drawn quietly (e.g. not yet reached at the month shown) */ dim?: boolean }
export interface MiniMapLeg { a: [number, number]; b: [number, number]; hot?: boolean } // [lng, lat]
export interface MiniMapProps {
  places: MiniMapPlace[];
  height?: number;
  /** travel legs to draw as great-circle arcs */
  legs?: MiniMapLeg[];
  /** pulsing "he is here" marker */
  current?: { lat: number; lng: number; label?: string } | null;
  /** highlighted place */
  activeSlug?: string | null;
  /** centre an orthographic (half-globe) view on this point instead of the flat world */
  center?: { lat: number; lng: number } | null;
  /** with `center`: how much of the smaller side the half-globe fills (default 1) */
  globeFill?: number;
  /** number of largest places to label (default 0; the active place is always labelled) */
  labels?: number;
  zoomable?: boolean;
  /** called on click; default navigates to the place page when the place has a slug */
  onSelect?: (p: MiniMapPlace) => void;
  onHover?: (p: MiniMapPlace | null) => void;
  /** what a place's weight counts: a plural ("stops"), or [one, many] so that a count of 1 reads right (["stop", "stops"]); "" shows no count */
  unit?: string | readonly [one: string, many: string];
  className?: string;
  ariaLabel?: string;
}

const ITEMS = ["item", "items"] as const;
/** "1 talk or letter" · "2,104 talks & letters" · "" when the map was given no unit */
function tally(n: number, unit: NonNullable<MiniMapProps["unit"]>): string {
  const u = typeof unit === "string" ? unit : unit[n === 1 ? 0 : 1];
  return u ? `${nf(n)} ${u}` : "";
}

export function MiniMap({ places, height = 240, legs, current, activeSlug, center, globeFill = 1, labels = 0, zoomable = false, onSelect, onHover, unit = ITEMS, className, ariaLabel }: MiniMapProps) {
  const world = useWorld();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");      // several maps can share a page: their gradient and filter ids must differ
  const oceanId = `mm-ocean-${uid}`, glowId = `mm-glow-${uid}`;
  const nav = useNavigate();
  const still = useReducedMotion();
  const [setEl, { w }] = useSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [tf, setTf] = useState({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<{ p: MiniMapPlace; x: number; y: number } | null>(null);
  const width = Math.max(w, 120);

  const { projection, path } = useMemo(() => {
    let projection: GeoProjection;
    if (center) {
      const r = (Math.min(width, height) / 2 - 6) * globeFill;
      projection = geoOrthographic().rotate([-center.lng, -Math.max(-60, Math.min(60, center.lat)) * 0.85]).scale(r).translate([width / 2, height / 2]).clipAngle(90).precision(0.4);
    } else {
      projection = geoNaturalEarth1().precision(0.4).fitExtent([[4, 4], [width - 4, height - 4]], { type: "Sphere" });
    }
    return { projection, path: geoPath(projection) };
  }, [width, height, center?.lat, center?.lng, globeFill]); // eslint-disable-line react-hooks/exhaustive-deps

  const land = useMemo(() => (world.data ? world.data.features.map((f, i) => ({ d: path(f) ?? "", i })).filter((x) => x.d) : []), [world.data, path]);
  const sphere = useMemo(() => path({ type: "Sphere" }) ?? "", [path]);
  const grat = useMemo(() => path(geoGraticule10()) ?? "", [path]);

  const maxW = useMemo(() => places.reduce((m, p) => Math.max(m, p.weight), 1), [places]);
  const rScale = useMemo(() => scaleSqrt().domain([0, maxW]).range([2.4, Math.max(6, Math.min(20, height / 13))]), [maxW, height]);
  const pts = useMemo(() => {
    const out: { p: MiniMapPlace; x: number; y: number; r: number }[] = [];
    for (const p of places) {
      if (p.lat == null || p.lng == null || Number.isNaN(p.lat) || Number.isNaN(p.lng)) continue;
      if (center && !path({ type: "Point", coordinates: [p.lng, p.lat] })) continue; // behind the globe
      const xy = projection([p.lng, p.lat]); if (!xy) continue;
      out.push({ p, x: xy[0], y: xy[1], r: rScale(p.weight) });
    }
    return out.sort((a, b) => b.r - a.r);
  }, [places, projection, path, rScale, center]);
  // draw order: big first, small on top, the active place last of all
  const ordered = useMemo(() => (activeSlug ? [...pts.filter((d) => d.p.slug !== activeSlug), ...pts.filter((d) => d.p.slug === activeSlug)] : pts), [pts, activeSlug]);
  // greedy label placement in screen space: biggest places first, skip anything that would collide
  //   a label that would run past the right edge is written on the left of its circle (1: right, -1: left)
  const labelled = useMemo(() => {
    const out = new Map<MiniMapPlace, 1 | -1>(); const boxes: [number, number, number, number][] = [];
    const k = tf.k; let tried = 0;
    for (const d of pts) {
      if (out.size >= labels || tried++ > labels * 4) break;
      if (!d.p.label) continue;
      const sx = d.x * k + tf.x, sy = d.y * k + tf.y, gap = d.r * Math.sqrt(k) + 3, w = d.p.label.length * 6.4 + 4;
      const side: 1 | -1 = sx + gap + w > width - 2 ? -1 : 1;
      const x0 = side === 1 ? sx + gap : sx - gap - w, x1 = x0 + w, y0 = sy - 7, y1 = sy + 7;
      if (x0 < 2 || boxes.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1])) continue;
      boxes.push([x0, y0, x1, y1]); out.set(d.p, side);
    }
    return out;
  }, [pts, labels, tf.k, tf.x, tf.y, width]);
  /** the side of its circle a label is written on: the placed side, else the side with room for it */
  const sideOf = (p: MiniMapPlace, x: number, chars: number, px: number): 1 | -1 => labelled.get(p) ?? (x * tf.k + tf.x + 12 + chars * px > width - 2 ? -1 : 1);
  const legPaths = useMemo(() => (legs ?? []).map((l, i) => ({ i, hot: !!l.hot, d: path({ type: "LineString", coordinates: [l.a, l.b] }) ?? "" })).filter((l) => l.d), [legs, path]);
  const cur = useMemo(() => {
    if (!current) return null;
    if (center && !path({ type: "Point", coordinates: [current.lng, current.lat] })) return null;
    const xy = projection([current.lng, current.lat]); return xy ? { x: xy[0], y: xy[1] } : null;
  }, [current, projection, path, center]);

  useEffect(() => {
    if (!zoomable || !svgRef.current) return;
    const z = d3zoom<SVGSVGElement, unknown>().scaleExtent([1, 14]).translateExtent([[0, 0], [width, height]]).extent([[0, 0], [width, height]])
      .filter((e: Event) => (e.type === "wheel" ? (e as WheelEvent).ctrlKey || (e as WheelEvent).metaKey : !(e as MouseEvent).button))
      .on("zoom", (e) => setTf({ k: e.transform.k, x: e.transform.x, y: e.transform.y }));
    zoomRef.current = z;
    const sel = select(svgRef.current);
    sel.call(z).on("dblclick.zoom", null);
    return () => { sel.on(".zoom", null); };
  }, [zoomable, width, height]);
  const zoomBy = (f: number) => { if (svgRef.current && zoomRef.current) zoomRef.current.scaleBy(select(svgRef.current), f); };
  const reset = () => { if (svgRef.current && zoomRef.current) zoomRef.current.transform(select(svgRef.current), zoomIdentity); };

  const pick = (p: MiniMapPlace) => { if (onSelect) onSelect(p); else if (p.slug) nav(to.place(p.slug)); };
  const k = tf.k;
  const clickable = (p: MiniMapPlace) => !!onSelect || !!p.slug;

  return (
    <div ref={setEl} className={cn("relative w-full select-none overflow-hidden rounded-2xl", className)} style={{ height }}>
      <svg ref={svgRef} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel ?? `Map of ${places.length} places`}
        className={cn("block", zoomable && "cursor-grab active:cursor-grabbing")} style={zoomable ? { touchAction: "pan-y" } : undefined}>
        <defs>
          <radialGradient id={oceanId} cx="50%" cy="42%" r="70%">
            <stop offset="0%" stopColor="var(--raised)" /><stop offset="100%" stopColor="var(--surface)" />
          </radialGradient>
          <filter id={glowId} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <g transform={`translate(${tf.x},${tf.y}) scale(${k})`}>
          <path d={sphere} fill={`url(#${oceanId})`} stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          <path d={grat} fill="none" stroke="var(--line)" strokeOpacity={0.55} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />
          <g>{land.map((l) => <path key={l.i} d={l.d} fill="var(--bg)" stroke="var(--faint)" strokeOpacity={0.55} strokeWidth={0.5} vectorEffect="non-scaling-stroke" />)}</g>
          <g fill="none" strokeLinecap="round">
            {legPaths.map((l) => <path key={l.i} d={l.d} stroke="var(--accent)" strokeOpacity={l.hot ? 0.95 : 0.28} strokeWidth={l.hot ? 1.8 : 0.9} vectorEffect="non-scaling-stroke" strokeDasharray={l.hot ? "5 4" : undefined}>
              {l.hot && !still && <animate attributeName="stroke-dashoffset" from="18" to="0" dur="0.9s" repeatCount="indefinite" />}
            </path>)}
          </g>
          <g>
            {ordered.map(({ p, x, y, r }, i) => {
              const active = !!activeSlug && p.slug === activeSlug;
              const rr = (active ? Math.max(r, 5) : r) / Math.sqrt(k);
              return (
                <g key={(p.slug ?? p.label ?? "") + i} transform={`translate(${x},${y})`}
                  className={cn(clickable(p) && "cursor-pointer")} tabIndex={clickable(p) ? 0 : undefined} role={clickable(p) ? "link" : undefined}
                  aria-label={p.label ? [p.label, tally(p.weight, unit)].filter(Boolean).join(": ") : undefined}
                  onMouseEnter={() => { setHover({ p, x: x * k + tf.x, y: y * k + tf.y }); onHover?.(p); }} onMouseLeave={() => { setHover(null); onHover?.(null); }}
                  onFocus={() => setHover({ p, x: x * k + tf.x, y: y * k + tf.y })} onBlur={() => setHover(null)}
                  onClick={() => pick(p)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(p); } }}>
                  {!p.dim && <circle r={rr * 1.9} fill="var(--accent)" opacity={active ? 0.3 : 0.12} />}
                  <circle r={rr} fill={active ? "var(--ink)" : p.dim ? "var(--faint)" : "var(--accent)"} fillOpacity={active ? 1 : p.dim ? 0.55 : 0.82} stroke="var(--bg)" strokeWidth={0.8 / k} filter={pts.length < 60 && !p.dim ? `url(#${glowId})` : undefined} />
                </g>
              );
            })}
          </g>
          <g style={{ pointerEvents: "none" }}>
            {ordered.map(({ p, x, y, r }, i) => {
              const active = !!activeSlug && p.slug === activeSlug;
              if (!p.label || !(active || labelled.has(p))) return null;
              const rr = (active ? Math.max(r, 5) : r) / Math.sqrt(k);
              const side = sideOf(p, x, p.label.length, active ? 7.3 : 6.4);
              return <text key={(p.slug ?? p.label) + i} x={x + side * (rr + 4 / k)} y={y + 3.5 / k} textAnchor={side === 1 ? "start" : "end"} fontSize={(active ? 12 : 11) / k} fontWeight={active ? 600 : 500} fill="var(--ink)" stroke="var(--bg)" strokeWidth={3 / k} paintOrder="stroke">{p.label}</text>;
            })}
          </g>
          {cur && (
            <g transform={`translate(${cur.x},${cur.y})`} style={{ pointerEvents: "none" }}>
              <circle r={(still ? 11 : 5) / k} fill="none" stroke="var(--ink)" strokeOpacity={still ? 0.5 : 1} strokeWidth={1.5 / k}>
                {!still && <animate attributeName="r" values={`${5 / k};${20 / k}`} dur="1.8s" repeatCount="indefinite" />}
                {!still && <animate attributeName="opacity" values="0.9;0" dur="1.8s" repeatCount="indefinite" />}
              </circle>
              <circle r={4.5 / k} fill="var(--ink)" stroke="var(--accent)" strokeWidth={2 / k} />
              {current?.label && <text x={(cur.x * k + tf.x + 9 + current.label.length * 7.6 > width - 2 ? -9 : 9) / k} textAnchor={cur.x * k + tf.x + 9 + current.label.length * 7.6 > width - 2 ? "end" : "start"} y={4 / k} fontSize={12.5 / k} fontWeight={600} fill="var(--ink)" stroke="var(--bg)" strokeWidth={3.5 / k} paintOrder="stroke">{current.label}</text>}
            </g>
          )}
        </g>
      </svg>
      {world.isLoading && <div className="absolute inset-0 grid place-items-center text-xs text-faint">Drawing the map…</div>}
      {hover && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: Math.min(Math.max(hover.x, 70), width - 70), top: Math.max(hover.y - 10, 34) }}>
          <div className="font-medium text-ink">{hover.p.label ?? "Place"}</div>
          {tally(hover.p.weight, unit) && <div className="tabular-nums text-muted">{tally(hover.p.weight, unit)}</div>}
        </div>
      )}
      {zoomable && (
        <div className="absolute bottom-2 right-2 flex flex-col gap-1">
          <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.8)} className="grid size-8 place-items-center rounded-lg border border-line bg-surface/90 text-muted hover:text-ink max-sm:size-11"><Plus className="size-4" /></button>
          <button type="button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.8)} className="grid size-8 place-items-center rounded-lg border border-line bg-surface/90 text-muted hover:text-ink max-sm:size-11"><Minus className="size-4" /></button>
          <button type="button" aria-label="Reset map" onClick={reset} className="grid size-8 place-items-center rounded-lg border border-line bg-surface/90 text-muted hover:text-ink max-sm:size-11"><RotateCcw className="size-3.5" /></button>
        </div>
      )}
    </div>
  );
}
export default MiniMap;
