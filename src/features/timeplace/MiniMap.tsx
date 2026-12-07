/* 2D world map (d3-geo + bundled world-atlas). Used as the compact map across the site and as the
   no-WebGL fallback of the globe. Theme-aware: every colour is a CSS token.
   Keyboard: the map is ONE tab stop, however many places it shows. Tab reaches one circle (the one last visited, else
   the highlighted place, else the largest); the arrow keys walk the circles from the largest to the smallest, Home and
   End jump to the first and the last, Enter or Space opens the place. */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { geoGraticule10, geoNaturalEarth1, geoOrthographic, geoPath, scaleSqrt, select, zoom as d3zoom, zoomIdentity, type GeoProjection, type ZoomBehavior } from "d3";
import { ChevronDown, Minus, Plus, RotateCcw } from "lucide-react";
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
  /** a key to the circle sizes in the lower left corner: round numbers drawn with the map's own scale */
  sizeKey?: boolean;
  className?: string;
  ariaLabel?: string;
}

const ITEMS = ["item", "items"] as const;
/** "1 talk or letter" · "2,104 talks & letters" · "" when the map was given no unit */
function tally(n: number, unit: NonNullable<MiniMapProps["unit"]>): string {
  const u = typeof unit === "string" ? unit : unit[n === 1 ? 0 : 1];
  return u ? `${nf(n)} ${u}` : "";
}
interface Pt { p: MiniMapPlace; x: number; y: number; r: number; key: string }

export function MiniMap({ places, height = 240, legs, current, activeSlug, center, globeFill = 1, labels = 0, zoomable = false, onSelect, onHover, unit = ITEMS, sizeKey = false, className, ariaLabel }: MiniMapProps) {
  const world = useWorld();
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");      // several maps can share a page: their gradient and filter ids must differ
  const oceanId = `mm-ocean-${uid}`, glowId = `mm-glow-${uid}`, hintId = `mm-keys-${uid}`;
  const nav = useNavigate();
  const still = useReducedMotion();
  const [setEl, { w }] = useSize<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [tf, setTf] = useState({ k: 1, x: 0, y: 0 });
  // the place under the pointer or the keyboard focus, at its place on the map (`keys`: reached with the keyboard)
  const [hover, setHover] = useState<{ p: MiniMapPlace; x: number; y: number; keys: boolean } | null>(null);
  const [rover, setRover] = useState<string | null>(null);      // the circle that holds the map's one tab stop
  const nodes = useRef(new Map<string, SVGGElement>());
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
  // largest first: the order in which the circles are drawn (smaller ones on top) and in which the arrow keys walk them.
  // The order does not depend on the highlighted place, so a circle keeps the keyboard focus when another place is chosen.
  const pts = useMemo(() => {
    const out: Pt[] = [];
    places.forEach((p, i) => {
      if (p.lat == null || p.lng == null || Number.isNaN(p.lat) || Number.isNaN(p.lng)) return;
      if (center && !path({ type: "Point", coordinates: [p.lng, p.lat] })) return; // behind the globe
      const xy = projection([p.lng, p.lat]); if (!xy) return;
      out.push({ p, x: xy[0], y: xy[1], r: rScale(p.weight), key: p.slug ?? `${p.label ?? ""}#${i}` });
    });
    return out.sort((a, b) => b.r - a.r);
  }, [places, projection, path, rScale, center]);
  const activePt = useMemo(() => (activeSlug ? pts.find((d) => d.p.slug === activeSlug) ?? null : null), [pts, activeSlug]);
  const cur = useMemo(() => {
    if (!current) return null;
    if (center && !path({ type: "Point", coordinates: [current.lng, current.lat] })) return null;
    const xy = projection([current.lng, current.lat]); return xy ? { x: xy[0], y: xy[1] } : null;
  }, [current, projection, path, center]);
  // The marker of the current place writes that place's name itself: the place under it does not wear a second label.
  const curLabel = cur && current?.label ? current.label : null;
  const underMarker = (p: MiniMapPlace) => !!curLabel && !!current && Math.abs(p.lat - current.lat) < 1e-4 && Math.abs(p.lng - current.lng) < 1e-4;
  const curLeft = !!cur && !!curLabel && cur.x * tf.k + tf.x + 9 + curLabel.length * 7.6 > width - 2;      // no room on the right: written on the left
  // greedy label placement in screen space: biggest places first, skip anything that would collide
  //   a label that would run past the right edge is written on the left of its circle (1: right, -1: left)
  const labelled = useMemo(() => {
    const out = new Map<MiniMapPlace, 1 | -1>(); const boxes: [number, number, number, number][] = [];
    const k = tf.k; let tried = 0;
    if (cur && curLabel) { const sx = cur.x * k + tf.x, sy = cur.y * k + tf.y, w = curLabel.length * 7.6; boxes.push(curLeft ? [sx - 9 - w, sy - 8, sx - 9, sy + 8] : [sx + 9, sy - 8, sx + 9 + w, sy + 8]); }
    for (const d of pts) {
      if (out.size >= labels || tried++ > labels * 4) break;
      if (!d.p.label || underMarker(d.p)) continue;
      const sx = d.x * k + tf.x, sy = d.y * k + tf.y, gap = d.r * Math.sqrt(k) + 3, w = d.p.label.length * 6.4 + 4;
      const side: 1 | -1 = sx + gap + w > width - 2 ? -1 : 1;
      const x0 = side === 1 ? sx + gap : sx - gap - w, x1 = x0 + w, y0 = sy - 7, y1 = sy + 7;
      if (x0 < 2 || boxes.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1])) continue;
      boxes.push([x0, y0, x1, y1]); out.set(d.p, side);
    }
    return out;
  }, [pts, labels, tf.k, tf.x, tf.y, width, cur, curLabel, curLeft, current?.lat, current?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  /** the side of its circle a label is written on: the placed side, else the side with room for it */
  const sideOf = (p: MiniMapPlace, x: number, chars: number, px: number): 1 | -1 => labelled.get(p) ?? (x * tf.k + tf.x + 12 + chars * px > width - 2 ? -1 : 1);
  const legPaths = useMemo(() => (legs ?? []).map((l, i) => ({ i, hot: !!l.hot, d: path({ type: "LineString", coordinates: [l.a, l.b] }) ?? "" })).filter((l) => l.d), [legs, path]);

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

  /* one tab stop: the circles that can be opened, in the order of the arrow keys */
  const stops = pts.filter((d) => clickable(d.p));
  const roverKey = (rover != null && stops.some((d) => d.key === rover) ? rover : (activePt && clickable(activePt.p) ? activePt.key : stops[0]?.key)) ?? null;
  const onKeys = (e: KeyboardEvent<SVGGElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const from = (e.target as Element).closest<SVGGElement>("[data-k]")?.dataset.k;
    const i = stops.findIndex((d) => d.key === from); if (i < 0) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(stops[i].p); return; }
    const n = stops.length;
    const j = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + n) % n
      : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : e.key === "PageDown" ? Math.min(n - 1, i + 10) : e.key === "PageUp" ? Math.max(0, i - 10) : -1;
    if (j < 0) return;
    e.preventDefault();
    nodes.current.get(stops[j].key)?.focus();
  };
  /** a zoomed map follows the keyboard: a circle that takes the focus outside the visible part is brought to the middle */
  const reveal = (d: Pt) => {
    if (!zoomable || !svgRef.current || !zoomRef.current) return;
    const sx = d.x * k + tf.x, sy = d.y * k + tf.y;
    if (sx < 12 || sx > width - 12 || sy < 12 || sy > height - 12) zoomRef.current.translateTo(select(svgRef.current), d.x, d.y);
  };
  const verb = onSelect ? "selects" : "opens";
  // the key to the sizes: 1 · 10 · 100 · 1,000 … up to the largest place, at the size the circles have on the screen now (they
  // grow with the zoom), the three largest that fit the corner
  const keyValues = useMemo(() => {
    if (!sizeKey) return [];
    const out: number[] = [];
    for (let v = 10 ** Math.floor(Math.log10(maxW)); v >= 1 && out.length < 3; v /= 10) if (rScale(v) * Math.sqrt(k) <= 22) out.unshift(v);
    return out;
  }, [sizeKey, maxW, rScale, k]);
  const keyUnit = typeof unit === "string" ? unit : unit[1];
  const hx = hover ? hover.x * k + tf.x : 0, hy = hover ? hover.y * k + tf.y : 0;

  return (
    <div ref={setEl} className={cn("relative w-full select-none overflow-hidden rounded-2xl", className)} style={{ height }}>
      <svg ref={svgRef} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role={stops.length ? "group" : "img"} aria-label={ariaLabel ?? `Map of ${places.length} places`}
        aria-describedby={stops.length > 1 ? hintId : undefined}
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
          <g onKeyDown={onKeys}>
            {pts.map((d) => {
              const { p, x, y, r, key } = d;
              const active = d === activePt, can = clickable(p);
              const rr = (active ? Math.max(r, 5) : r) / Math.sqrt(k);
              return (
                <g key={key} data-k={key} ref={(el) => { if (el) nodes.current.set(key, el); else nodes.current.delete(key); }} transform={`translate(${x},${y})`}
                  className={cn(can && "cursor-pointer")} tabIndex={can ? (key === roverKey ? 0 : -1) : undefined}
                  role={can ? (onSelect ? "button" : "link") : undefined} aria-pressed={can && onSelect ? active : undefined}
                  aria-label={p.label ? [p.label, tally(p.weight, unit)].filter(Boolean).join(": ") : undefined}
                  onMouseEnter={() => { setHover({ p, x, y, keys: false }); onHover?.(p); }} onMouseLeave={() => { setHover(null); onHover?.(null); }}
                  onFocus={(e) => { const keys = e.currentTarget.matches(":focus-visible"); setRover(key); setHover({ p, x, y, keys }); if (keys) reveal(d); }} onBlur={() => setHover(null)}
                  onClick={() => pick(p)}>
                  {/* the highlighted place is drawn once more on top of its neighbours (below); here it keeps its hit area */}
                  {active ? <circle r={rr * 1.9} fill="transparent" /> : (
                    <>
                      {!p.dim && <circle r={rr * 1.9} fill="var(--accent)" opacity={0.12} />}
                      <circle r={rr} fill={p.dim ? "var(--faint)" : "var(--accent)"} fillOpacity={p.dim ? 0.55 : 0.82} stroke="var(--bg)" strokeWidth={0.8 / k} filter={pts.length < 60 && !p.dim ? `url(#${glowId})` : undefined} />
                    </>
                  )}
                </g>
              );
            })}
          </g>
          {activePt && (() => {
            const rr = Math.max(activePt.r, 5) / Math.sqrt(k);
            return (
              <g transform={`translate(${activePt.x},${activePt.y})`} style={{ pointerEvents: "none" }} aria-hidden>
                {!activePt.p.dim && <circle r={rr * 1.9} fill="var(--accent)" opacity={0.3} />}
                <circle r={rr} fill="var(--ink)" stroke="var(--bg)" strokeWidth={0.8 / k} />
              </g>
            );
          })()}
          <g style={{ pointerEvents: "none" }} aria-hidden>
            {[...pts.filter((d) => d !== activePt), ...(activePt ? [activePt] : [])].map(({ p, x, y, r, key }) => {
              const active = !!activePt && p === activePt.p;
              if (!p.label || underMarker(p) || !(active || labelled.has(p))) return null;
              const rr = (active ? Math.max(r, 5) : r) / Math.sqrt(k);
              const side = sideOf(p, x, p.label.length, active ? 7.3 : 6.4);
              return <text key={key} x={x + side * (rr + 4 / k)} y={y + 3.5 / k} textAnchor={side === 1 ? "start" : "end"} fontSize={(active ? 12 : 11) / k} fontWeight={active ? 600 : 500} fill="var(--ink)" stroke="var(--bg)" strokeWidth={3 / k} paintOrder="stroke">{p.label}</text>;
            })}
          </g>
          {cur && (
            <g transform={`translate(${cur.x},${cur.y})`} style={{ pointerEvents: "none" }} aria-hidden>
              <circle r={(still ? 11 : 5) / k} fill="none" stroke="var(--ink)" strokeOpacity={still ? 0.5 : 1} strokeWidth={1.5 / k}>
                {!still && <animate attributeName="r" values={`${5 / k};${20 / k}`} dur="1.8s" repeatCount="indefinite" />}
                {!still && <animate attributeName="opacity" values="0.9;0" dur="1.8s" repeatCount="indefinite" />}
              </circle>
              <circle r={4.5 / k} fill="var(--ink)" stroke="var(--accent)" strokeWidth={2 / k} />
              {curLabel && <text x={(curLeft ? -9 : 9) / k} textAnchor={curLeft ? "end" : "start"} y={4 / k} fontSize={12.5 / k} fontWeight={600} fill="var(--ink)" stroke="var(--bg)" strokeWidth={3.5 / k} paintOrder="stroke">{curLabel}</text>}
            </g>
          )}
        </g>
      </svg>
      {stops.length > 1 && <p id={hintId} className="sr-only">{nf(stops.length)} places. The arrow keys move from place to place, the largest first; Enter {verb} a place.</p>}
      {world.isLoading && <div className="absolute inset-0 grid place-items-center text-xs text-faint">Drawing the map…</div>}
      {hover && (
        <div aria-hidden className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: Math.min(Math.max(hx, 70), width - 70), top: Math.max(hy - 10, hover.keys && stops.length > 1 ? 52 : 34) }}>
          <div className="font-medium text-ink">{hover.p.label ?? "Place"}</div>
          {tally(hover.p.weight, unit) && <div className="tabular-nums text-muted">{tally(hover.p.weight, unit)}</div>}
          {hover.keys && stops.length > 1 && <div className="mt-0.5 text-faint">← → next place · Enter {verb} it</div>}
        </div>
      )}
      {keyValues.length > 0 && (
        <div className="pointer-events-none absolute bottom-2 left-2 flex items-end gap-2.5 rounded-lg border border-line bg-surface/85 px-2.5 py-1.5 text-[11px] leading-none tabular-nums text-muted backdrop-blur-sm">
          <span className="sr-only">Circle sizes:</span>
          {keyValues.map((v) => { const r = rScale(v) * Math.sqrt(k); return (
            <span key={v} className="flex flex-col items-center gap-1">
              <svg aria-hidden width={2 * r + 2} height={2 * r + 2}><circle cx={r + 1} cy={r + 1} r={r} fill="var(--accent)" fillOpacity={0.82} stroke="var(--bg)" strokeWidth={0.8} /></svg>
              {nf(v)}
            </span>
          ); })}
          {keyUnit && <span>{keyUnit}</span>}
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
/** The places of a map as a list (WCAG 2.5.8 "equivalent", finding A9b-29): the map's circles are small targets on a
 *  phone, so a page whose map is the only way to a place puts this disclosure beside it — the same places, largest
 *  first, each a link to its page (or, with `onSelect`, a button that selects it as a circle does), 44 px rows on phones. */
export function MapPlaceList({ places, unit = ITEMS, onSelect, activeSlug, title, className }: {
  places: MiniMapPlace[]; unit?: MiniMapProps["unit"]; onSelect?: (p: MiniMapPlace) => void; activeSlug?: string | null; title?: string; className?: string;
}) {
  const rows = useMemo(() => places.filter((p) => p.slug && p.label).sort((a, b) => b.weight - a.weight || (a.label! < b.label! ? -1 : 1)), [places]);
  if (!rows.length) return null;
  const row = "flex w-full items-baseline justify-between gap-3 rounded-lg px-2 py-1 text-left text-sm hover:bg-raised max-sm:min-h-11 max-sm:items-center focus-visible:outline-2 focus-visible:outline-accent";
  return (
    <details className={cn("group/list", className)}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 [&::-webkit-details-marker]:hidden">
        <ChevronDown aria-hidden className="size-4 transition-transform group-open/list:rotate-180" />
        {title ?? `The ${nf(rows.length)} places of the map, as a list`}
      </summary>
      <ul className="scrollbar-thin mt-2 max-h-80 overflow-y-auto overscroll-contain sm:columns-2 sm:gap-4">
        {rows.map((p) => {
          const count = tally(p.weight, unit);
          const body = <><span className={cn("min-w-0 truncate", p.dim ? "text-muted" : "text-ink", p.slug === activeSlug && "font-semibold")}>{p.label}</span>{count && <span className="shrink-0 tabular-nums text-xs text-faint">{count}</span>}</>;
          return (
            <li key={p.slug} className="break-inside-avoid">
              {onSelect
                ? <button type="button" aria-pressed={p.slug === activeSlug} onClick={() => onSelect(p)} className={row}>{body}</button>
                : <Link to={to.place(p.slug!)} className={row}>{body}</Link>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
export default MiniMap;
