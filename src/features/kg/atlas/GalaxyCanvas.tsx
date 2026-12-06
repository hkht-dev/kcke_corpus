/* The concept galaxy canvas: the most-discussed concepts as a zoomable point cloud at their precomputed positions.
   One 2-D canvas, drawn on demand (no idle animation loop): points are batched per colour and shape, hit-testing
   goes through a quadtree, labels are placed greedily (largest first) with collision avoidance and reveal more as
   you zoom. Identity is a composite of hue and shape (see panel/kgview.ts); size is the number of mentions. */
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { easeCubicInOut, interpolateZoom, quadtree, select, zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from "d3";
import { useReducedMotion } from "framer-motion";
import { Maximize, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { nf } from "@/components/ui";
import type { ConceptLink, ConceptStub } from "@/lib/kg";
import { fold } from "@/lib/refs";
import { human, useSize, type Pal } from "./shared";

export interface GalaxyProps {
  stubs: ConceptStub[];
  links?: ConceptLink[];
  pal: Pal;
  /** colour of every concept (same order as stubs) */
  colors: string[];
  /** shape of every concept's mark: an index into SHAPES (circle, diamond, triangle, square), same order as stubs. Circles when omitted. */
  shapes?: Uint8Array;
  /** 1 where the concept passes the current filters (same order as stubs) */
  pass: Uint8Array;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  /** change `tick` to fly to concept `id` */
  fly?: { id: string; tick: number } | null;
  /** px on the right that a detail drawer covers (kept clear when flying) */
  padRight?: number;
  /** share of the height (0…1) that a details sheet covers at the bottom on a phone: the selected concept is brought to the
      middle of the part above it (review finding A5a-17: it was centred 16 px under the sheet's top edge) */
  padBottomShare?: number;
  /** static preview: no zoom, hover or selection */
  teaser?: boolean;
  className?: string;
}

const TAU = Math.PI * 2;
const K_MIN = 0.7, K_MAX = 60;
/** Label size: 13 px for the selected and the largest concepts; the others 11.5 px, and 12 px on a phone (R12). */
const labelPx = (bold: boolean, small: boolean) => (bold ? 13 : small ? 12 : 11.5);
const FONT = (bold: boolean, small: boolean) => `${bold ? 600 : 500} ${labelPx(bold, small)}px "Vani Diacritics Sans", "Inter Variable", ui-sans-serif, system-ui, sans-serif`;
const sizeAt = (k: number) => Math.pow(k, 0.42); // points grow slower than the map, so zooming opens up space
/** Radius in px at zoom 1 of a concept whose mentions sit at `t` (0…1) on the log scale between the least and the most mentioned. */
export const starRadius = (t: number) => 1.5 + 9.5 * t * t;
/** Marks shrink with the picture on a small screen (a phone), so the cloud does not clot. */
export const markScale = (w: number, h: number) => (w > 0 && h > 0 ? Math.max(0.55, Math.min(1, Math.min(w, h) / 620)) : 1);
/** On-screen radius from which a mark is drawn with a thin ring in the surface colour, so that overlapping marks stay apart. */
const RING = 2.8;
/* Marks of every shape cover the same area as a circle of radius r (the factors of markPath in panel/kgview.ts);
   REACH is how far each shape extends beyond that circle — for rings, labels and the hover card. */
const REACH = [1, 1.2533, 1.5551, 1.2533];
function trace(ctx: CanvasRenderingContext2D, shape: number, x: number, y: number, r: number) {
  if (shape === 1) { const d = r * 1.2533; ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); }
  else if (shape === 2) { const R = r * 1.5551, hx = R * 0.866, hy = R * 0.5; ctx.moveTo(x, y - R); ctx.lineTo(x + hx, y + hy); ctx.lineTo(x - hx, y + hy); ctx.closePath(); }
  else if (shape === 3) { const a = r * 0.8862; ctx.rect(x - a, y - a, a * 2, a * 2); }
  else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
}

export const GalaxyCanvas = memo(function GalaxyCanvas({ stubs, links, pal, colors, shapes, pass, selected = null, onSelect, fly = null, padRight = 0, padBottomShare = 0, teaser = false, className }: GalaxyProps) {
  const [wrapRef, size] = useSize<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  /** `small`: the labels were last measured at the phone size (their widths are measured again when it changes) */
  const view = useRef({ t: zoomIdentity as ZoomTransform, hover: -1, raf: 0, anim: 0, small: false });
  const reduce = useReducedMotion();

  /* ---- per-dataset model: draw order, radii (log scale of mentions), id lookup ---- */
  const model = useMemo(() => {
    const n = stubs.length;
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => stubs[b].n - stubs[a].n);
    const rank = new Uint32Array(n); order.forEach((i, r) => { rank[i] = r; });
    let lo = Infinity, hi = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const s of stubs) {
      const v = Math.log(Math.max(1, s.n)); if (v < lo) lo = v; if (v > hi) hi = v;
      if (s.x < x0) x0 = s.x; if (s.x > x1) x1 = s.x; if (s.y < y0) y0 = s.y; if (s.y > y1) y1 = s.y;
    }
    const span = Math.max(1e-6, hi - lo);
    const rad = new Float32Array(n); const nx = new Float32Array(n); const ny = new Float32Array(n);
    // fit the central 98% of the layout; the few outliers beyond it are pulled in softly instead of shrinking the map
    if (n > 200) {
      const xs = Float32Array.from(stubs, (s) => s.x).sort(), ys = Float32Array.from(stubs, (s) => s.y).sort(); const a = Math.floor(n * 0.01), b = n - 1 - a;
      x0 = xs[a]; x1 = xs[b]; y0 = ys[a]; y1 = ys[b];
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hx = (x1 - x0) / 2 || 1, hy = (y1 - y0) / 2 || 1;
    const soft = (v: number) => { const m = Math.abs(v); return m <= 1 ? v : Math.sign(v) * (1 + Math.tanh((m - 1) * 1.5) * 0.14); };
    let maxR = 0;
    for (let i = 0; i < n; i++) {
      const t = (Math.log(Math.max(1, stubs[i].n)) - lo) / span;
      rad[i] = starRadius(t); if (rad[i] > maxR) maxR = rad[i];
      nx[i] = soft((stubs[i].x - cx) / hx); ny[i] = soft((stubs[i].y - cy) / hy);
    }
    const text = stubs.map((s) => (s.label.length > 34 ? `${s.label.slice(0, 32)}…` : s.label));
    // several concept records can carry the same name ("Kṛṣṇa" is recorded under six ids): a name is written once per frame
    const name = stubs.map((s) => fold(s.label));
    return { n, order, rank, rad, maxR, nx, ny, text, name, index: new Map(stubs.map((s, i) => [s.id, i])), widths: new Float32Array(n) };
  }, [stubs]);

  /* ---- links: neighbours of every concept + the strongest ties as faint constellation lines ---- */
  const graph = useMemo(() => {
    const adj: { j: number; w: number }[][] = Array.from({ length: model.n }, () => []);
    const strong: number[] = [];
    if (links?.length) {
      let maxW = 0; for (const l of links) if (l.w > maxW) maxW = l.w;
      for (const l of [...links].sort((a, b) => b.w - a.w)) {
        const a = model.index.get(l.s), b = model.index.get(l.t);
        if (a == null || b == null || a === b) continue;
        const w = Math.sqrt(l.w / (maxW || 1));
        adj[a].push({ j: b, w }); adj[b].push({ j: a, w });
        if (strong.length < 2800) strong.push(a, b);
      }
    }
    return { adj, strong };
  }, [links, model]);

  /* ---- screen geometry at zoom 1 + quadtree of the concepts that pass the filters ---- */
  const geo = useMemo(() => {
    const { w, h } = size; const bx = new Float32Array(model.n), by = new Float32Array(model.n);
    if (w && h) {
      const half = Math.min(w, h) / 2; const sx = Math.min(w / 2, half * 1.5) * 0.8, sy = Math.min(h / 2, half * 1.5) * 0.8;
      for (let i = 0; i < model.n; i++) { bx[i] = w / 2 + model.nx[i] * sx; by[i] = h / 2 - model.ny[i] * sy; }
    }
    return { bx, by, unit: markScale(w, h) };
  }, [size, model]);
  const tree = useMemo(() => {
    const ids: number[] = []; for (let i = 0; i < model.n; i++) if (pass[i]) ids.push(i);
    return quadtree<number>().x((i) => geo.bx[i]).y((i) => geo.by[i]).addAll(ids);
  }, [geo, pass, model]);
  // one batch per colour × shape; inside a batch the concepts stay in draw order (most mentioned, i.e. largest, first)
  const buckets = useMemo(() => {
    const m = new Map<string, { color: string; shape: number; idx: number[] }>(); const dim: number[] = [];
    for (const i of model.order) {
      if (!pass[i]) { dim.push(i); continue; }
      const shape = shapes ? shapes[i] : 0; const key = `${colors[i]}|${shape}`;
      let b = m.get(key); if (!b) m.set(key, (b = { color: colors[i], shape, idx: [] })); b.idx.push(i);
    }
    return { list: [...m.values()].sort((a, b) => b.idx.length - a.idx.length), dim };
  }, [colors, shapes, pass, model]);

  const selectedIdx = selected ? model.index.get(selected) ?? -1 : -1;
  const data = useRef({ stubs, model, graph, geo, tree, buckets, pal, colors, shapes, pass, size, selectedIdx, teaser, dpr: 1 });
  data.current = { stubs, model, graph, geo, tree, buckets, pal, colors, shapes, pass, size, selectedIdx, teaser, dpr: data.current.dpr };

  /* ---- drawing ---- */
  const draw = useCallback(() => {
    const c = canvasRef.current; const D = data.current; const ctx = c?.getContext("2d");
    const { w, h } = D.size;
    if (!c || !ctx || !w || !h) return;
    const { bx, by } = D.geo; const { rad, order, rank, text, name, widths } = D.model; const { pal: P, pass: ok, colors: col } = D;
    const shp = (i: number) => (D.shapes ? D.shapes[i] : 0);
    const { t, hover } = view.current; const k = t.k, tx = t.x, ty = t.y; const grow = sizeAt(k) * D.geo.unit; const sel = D.selectedIdx;
    const X = (i: number) => bx[i] * k + tx, Y = (i: number) => by[i] * k + ty;
    const out = (x: number, y: number, m: number) => x < -m || x > w + m || y < -m || y > h + m;
    ctx.setTransform(D.dpr, 0, 0, D.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const base = sel >= 0 ? 0.32 : 0.92;

    // concepts outside the current filters stay as faint dust, so the shape of the map is kept
    if (D.buckets.dim.length) {
      ctx.globalAlpha = P.dark ? 0.2 : 0.16; ctx.fillStyle = P.faint; ctx.beginPath();
      for (const i of D.buckets.dim) { const x = X(i), y = Y(i); if (out(x, y, 8)) continue; const r = Math.max(0.8, rad[i] * grow * 0.55); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
      ctx.fill();
    }
    // constellation lines: the strongest ties
    const strong = D.graph.strong;
    if (strong.length) {
      ctx.globalAlpha = (P.dark ? 0.1 : 0.08) * (sel >= 0 ? 0.5 : 1); ctx.strokeStyle = P.muted; ctx.lineWidth = 0.6; ctx.beginPath();
      for (let p = 0; p < strong.length; p += 2) {
        const a = strong[p], b = strong[p + 1]; if (!ok[a] || !ok[b]) continue;
        const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b);
        if ((x1 < 0 && x2 < 0) || (x1 > w && x2 > w) || (y1 < 0 && y2 < 0) || (y1 > h && y2 > h)) continue;
        ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    }
    // glow of the larger stars (additive light on dark themes)
    if (P.dark) ctx.globalCompositeOperation = "lighter";
    for (const b of D.buckets.list) {
      ctx.fillStyle = b.color; ctx.globalAlpha = base * (P.dark ? 0.14 : 0.1); ctx.beginPath();
      for (const i of b.idx) { if (rad[i] < 3) break; const x = X(i), y = Y(i); const r = rad[i] * grow * 2.3; if (out(x, y, r)) continue; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    // the stars: the small ones first, then the larger ones — each with a thin ring in the surface colour, so that
    // marks which overlap stay apart and their shapes stay readable (in every theme)
    for (const b of D.buckets.list) {
      ctx.fillStyle = b.color; ctx.globalAlpha = base; ctx.beginPath();
      for (let q = b.idx.length - 1; q >= 0; q--) { const i = b.idx[q]; const r = rad[i] * grow; if (r >= RING) break; const x = X(i), y = Y(i); if (out(x, y, r * 1.6)) continue; trace(ctx, b.shape, x, y, r); }
      ctx.fill();
    }
    ctx.lineJoin = "round"; ctx.lineWidth = 1; ctx.strokeStyle = P.bg;
    for (const b of D.buckets.list) {
      ctx.fillStyle = b.color; ctx.globalAlpha = base; ctx.beginPath();
      for (const i of b.idx) { const r = rad[i] * grow; if (r < RING) break; const x = X(i), y = Y(i); if (out(x, y, r * 1.6)) continue; trace(ctx, b.shape, x, y, r); }
      ctx.fill(); ctx.globalAlpha = Math.min(1, base * 1.6) * 0.9; ctx.stroke();
    }

    // links and neighbours of the selected / hovered concept
    const lit = new Set<number>();
    const focus = (f: number, primary: boolean) => {
      const fx = X(f), fy = Y(f); const near = new Set<number>();
      // neighbours are stored strongest first: draw the 48 strongest ties, label the 14 strongest
      const nb = D.graph.adj[f].filter((e) => ok[e.j]).slice(0, 48); const top = nb.length ? nb[0].w : 1;
      ctx.strokeStyle = P.accent;
      nb.forEach(({ j, w: raw }, q) => {
        near.add(j); if (q < 14) lit.add(j);
        const wt = raw / top; const x = X(j), y = Y(j); const dx = x - fx, dy = y - fy;
        ctx.globalAlpha = (primary ? 0.2 : 0.12) + 0.5 * wt; ctx.lineWidth = 0.6 + 1.6 * wt; ctx.beginPath(); ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo((fx + x) / 2 - dy * 0.12, (fy + y) / 2 + dx * 0.12, x, y); ctx.stroke();
      });
      ctx.globalAlpha = 0.16; ctx.lineWidth = 0.6; ctx.strokeStyle = P.muted; ctx.beginPath();
      for (const j of near) for (const e of D.graph.adj[j]) if (e.j > j && near.has(e.j)) { ctx.moveTo(X(j), Y(j)); ctx.lineTo(X(e.j), Y(e.j)); }
      ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.strokeStyle = P.bg;
      for (const j of near) { const r = Math.max(2.2, rad[j] * grow); ctx.fillStyle = col[j]; ctx.beginPath(); trace(ctx, shp(j), X(j), Y(j), r); ctx.fill(); if (r >= RING) ctx.stroke(); }
      const r = Math.max(2.6, rad[f] * grow); ctx.fillStyle = col[f]; ctx.beginPath(); trace(ctx, shp(f), fx, fy, r); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = P.accent; ctx.lineWidth = primary ? 2 : 1.25; ctx.beginPath(); ctx.arc(fx, fy, r * REACH[shp(f)] + 4, 0, TAU); ctx.stroke();
    };
    if (sel >= 0) focus(sel, true);
    if (hover >= 0 && hover !== sel) focus(hover, false);

    // labels: greedy placement, most-mentioned first; more become eligible as the zoom grows
    const placed: number[] = []; const queue: { i: number; x: number; y: number; bold: boolean; color: string; a: number }[] = [];
    const said = new Set<string>();
    const small = w < 640;
    if (view.current.small !== small) { view.current.small = small; widths.fill(0); }
    ctx.font = FONT(false, small); ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const width = (i: number) => widths[i] || (widths[i] = ctx.measureText(text[i]).width);
    const place = (i: number, bold: boolean, color: string, a: number, force: boolean) => {
      const x = X(i), y = Y(i); if (out(x, y, 30)) return false;
      if (!force && said.has(name[i])) return false;
      const r = rad[i] * grow * (shp(i) ? 1.25 : 1); const fs = labelPx(bold, small); const tw = width(i) * (bold ? 13 / labelPx(false, small) * 1.04 : 1);
      const opts = [x + r + 5, y, x - r - 5 - tw, y, x - tw / 2, y - r - 10, x - tw / 2, y + r + 11];
      for (let o = 0; o < 8; o += 2) {
        const lx = opts[o], ly = opts[o + 1]; const a0 = lx - 3, b0 = ly - fs * 0.66, a1 = lx + tw + 3, b1 = ly + fs * 0.66;
        const last = o === 6;
        if (a0 < 2 || a1 > w - 2 || b0 < 2 || b1 > h - 2) { if (!(force && last)) continue; }
        let clash = false;
        for (let p = 0; p < placed.length; p += 4) if (a0 < placed[p + 2] && a1 > placed[p] && b0 < placed[p + 3] && b1 > placed[p + 1]) { clash = true; break; }
        if (clash && !(force && last)) continue;
        placed.push(a0, b0, a1, b1); queue.push({ i, x: Math.min(Math.max(lx, 4), Math.max(4, w - tw - 4)), y: ly, bold, color, a });
        said.add(name[i]);
        return true;
      }
      return false;
    };
    if (sel >= 0) place(sel, true, P.ink, 1, true);
    if (hover >= 0 && hover !== sel) place(hover, true, P.ink, 1, true);
    for (const j of lit) if (j !== sel && j !== hover) place(j, false, P.ink, 0.95, false);
    const budget = D.teaser ? Math.min(14, Math.round((w * h) / 26000)) : Math.min(90, Math.max(10, Math.round((w * h) / 15000)));
    const eligible = Math.min(order.length, D.teaser ? 60 : Math.round(60 * Math.pow(k, 1.8)));
    const quiet = sel >= 0 ? 0.42 : 0.94;
    for (let q = 0, seen = 0; q < eligible && queue.length < budget + lit.size + 2 && seen < 700; q++) {
      const i = order[q]; if (!ok[i] || i === sel || i === hover || lit.has(i)) continue;
      const x = X(i), y = Y(i); if (out(x, y, 0)) continue;
      seen++; place(i, rank[i] < 12, P.ink, quiet, false);
    }
    ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = P.bg;
    for (const bold of [false, true]) {
      ctx.font = FONT(bold, small);
      for (const l of queue) { if (l.bold !== bold) continue; ctx.globalAlpha = l.a * 0.85; ctx.strokeText(text[l.i], l.x, l.y); ctx.globalAlpha = l.a; ctx.fillStyle = l.color; ctx.fillText(text[l.i], l.x, l.y); }
    }
    ctx.globalAlpha = 1;

    // hover card
    const tip = tipRef.current;
    if (tip) {
      if (hover >= 0 && !D.teaser) {
        const s = D.stubs[hover];
        tip.style.display = "block"; tip.style.left = `${Math.min(Math.max(X(hover), 70), w - 70)}px`; tip.style.top = `${Math.max(34, Y(hover) - rad[hover] * grow * REACH[shp(hover)] - 22)}px`;
        (tip.firstElementChild as HTMLElement).textContent = `${human(s.type)} · ${nf(s.n)} mentions`;
      } else tip.style.display = "none";
    }
  }, []);
  const schedule = useCallback(() => {
    if (view.current.raf) return;
    view.current.raf = requestAnimationFrame(() => { view.current.raf = 0; draw(); });
  }, [draw]);

  // backing store follows the element size and the device pixel ratio
  useEffect(() => {
    const c = canvasRef.current; if (!c || !size.w || !size.h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); data.current.dpr = dpr;
    c.width = Math.round(size.w * dpr); c.height = Math.round(size.h * dpr);
    draw();
  }, [size, draw]);
  useEffect(() => { schedule(); }, [geo, buckets, graph, pal, selectedIdx, schedule]);
  // (the handles are cleared as well: a remount that keeps the refs — StrictMode in development, Fast Refresh — would
  //  otherwise find a stale frame id in `raf` and never schedule a redraw again)
  useEffect(() => () => { cancelAnimationFrame(view.current.raf); cancelAnimationFrame(view.current.anim); view.current.raf = 0; view.current.anim = 0; }, []);
  // fonts arrive late: label widths measured with the fallback font would be wrong
  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => { if (live) { data.current.model.widths.fill(0); schedule(); } });
    return () => { live = false; };
  }, [model, schedule]);

  /* ---- zoom & pan (d3-zoom: wheel, drag, pinch). On a touch screen ONE finger is left to the page, so that it scrolls past
          the map (review finding A5a-18: a swipe that started on the map never moved the page); two fingers move and zoom
          the map, a tap still chooses a point (the click below). The canvas allows the browser to pan, not to pinch. ---- */
  useEffect(() => {
    const c = canvasRef.current; if (!c || teaser) return;
    const z = zoom<HTMLCanvasElement, unknown>().scaleExtent([K_MIN, K_MAX])
      .filter((e: Event) => (e.type.startsWith("touch") ? (e as TouchEvent).touches.length >= 2 : (!(e as MouseEvent).ctrlKey || e.type === "wheel") && !(e as MouseEvent).button))
      .on("zoom", (e) => { view.current.t = e.transform; schedule(); });
    zoomRef.current = z;
    const s = select(c); s.call(z);
    return () => { s.on(".zoom", null); zoomRef.current = null; };
  }, [teaser, schedule]);
  useEffect(() => {
    const { w, h } = size; if (!w || !h) return;
    zoomRef.current?.extent([[0, 0], [w, h]]).translateExtent([[-w * 0.75, -h * 0.75], [w * 1.75, h * 1.75]]);
  }, [size]);

  const animateTo = useCallback((target: ZoomTransform, quick = false) => {
    const c = canvasRef.current, z = zoomRef.current; const { w, h } = data.current.size;
    if (!c || !z || !w) return;
    cancelAnimationFrame(view.current.anim);
    const s = select(c); const from = view.current.t;
    if (reduce) { s.call(z.transform, target); return; }
    const ip = interpolateZoom([(w / 2 - from.x) / from.k, (h / 2 - from.y) / from.k, w / from.k], [(w / 2 - target.x) / target.k, (h / 2 - target.y) / target.k, w / target.k]);
    const dur = quick ? 260 : Math.min(1300, Math.max(380, ip.duration * 0.6)); const t0 = performance.now();
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / dur); const [cx, cy, vw] = ip(easeCubicInOut(u)); const k = w / vw;
      s.call(z.transform, zoomIdentity.translate(w / 2 - cx * k, h / 2 - cy * k).scale(k));
      if (u < 1) view.current.anim = requestAnimationFrame(step);
    };
    view.current.anim = requestAnimationFrame(step);
  }, [reduce]);
  const zoomBy = useCallback((f: number) => {
    const { w, h } = data.current.size; const t = view.current.t; const k = Math.min(K_MAX, Math.max(K_MIN, t.k * f)); const cx = w / 2, cy = h / 2;
    animateTo(zoomIdentity.translate(cx - ((cx - t.x) * k) / t.k, cy - ((cy - t.y) * k) / t.k).scale(k), true);
  }, [animateTo]);

  // the part of the map that a details panel leaves free: on the right (beside it) and above it (a phone's sheet)
  const ready = size.w > 0 && size.h > 0;
  const freeW = size.w - padRight, freeH = size.h - (padBottomShare > 0 ? Math.round(size.h * padBottomShare) + 8 : 0);
  // the selected concept stays in the free part: a point chosen by a tap under the panel is brought to its middle at the
  // same zoom (declared before the flight below, which replaces this move when both start together)
  useEffect(() => {
    if (teaser || !ready || selectedIdx < 0) return;
    const { bx, by } = data.current.geo; const t = view.current.t; const m = 28;
    const x = bx[selectedIdx] * t.k + t.x, y = by[selectedIdx] * t.k + t.y;
    if (x >= m && x <= freeW - m && y >= m && y <= freeH - m) return;
    animateTo(zoomIdentity.translate(freeW / 2 - bx[selectedIdx] * t.k, freeH / 2 - by[selectedIdx] * t.k).scale(t.k));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIdx, freeW, freeH, ready]);
  // fly to a concept on request (search, list, related links, deep link): it lands in the middle of the free part
  const flyTick = fly?.tick ?? 0;
  useEffect(() => {
    if (!fly || teaser || !ready) return;
    const i = data.current.model.index.get(fly.id); if (i == null) return;
    const { w } = data.current.size; const { bx, by } = data.current.geo;
    const k = Math.min(K_MAX, Math.max(view.current.t.k, w < 640 ? 5 : 7));
    animateTo(zoomIdentity.translate(freeW / 2 - bx[i] * k, freeH / 2 - by[i] * k).scale(k));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTick, ready]);

  /* ---- pointer: hover + click through the quadtree ---- */
  const hit = (mx: number, my: number) => {
    const D = data.current; const { bx, by } = D.geo; const { rad, maxR } = D.model; const t = view.current.t; const k = t.k; const grow = sizeAt(k) * D.geo.unit;
    const x = t.invertX(mx), y = t.invertY(my); const R = (maxR * grow + 8) / k;
    let best = -1, bestD = 8;
    D.tree.visit((node, x0, y0, x1, y1) => {
      if (x0 > x + R || x1 < x - R || y0 > y + R || y1 < y - R) return true;
      if (!node.length) {
        let leaf: typeof node | undefined = node;
        do { const i = leaf.data; const d = Math.hypot(bx[i] - x, by[i] - y) * k - rad[i] * grow; if (d < bestD) { bestD = d; best = i; } } while ((leaf = leaf.next));
      }
      return false;
    });
    return best;
  };
  const local = (e: { clientX: number; clientY: number }) => { const r = canvasRef.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  const setHover = (i: number) => {
    if (view.current.hover === i) return;
    view.current.hover = i; if (canvasRef.current) canvasRef.current.style.cursor = i >= 0 ? "pointer" : "grab";
    schedule();
  };

  const n = stubs.length;
  return (
    <div ref={wrapRef} className={cn("relative h-full w-full overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-accent/60", className)}
      {...(teaser ? { "aria-hidden": true } : {
        tabIndex: 0, role: "application", "aria-roledescription": "map",
        "aria-label": `Concept galaxy: ${nf(n)} concepts. Arrow keys pan, plus and minus zoom, zero resets. Use “Browse as list” for a fully keyboard-accessible table.`,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.target !== e.currentTarget) return;
          const c = canvasRef.current, z = zoomRef.current; if (!c || !z) return;
          const pan = (dx: number, dy: number) => { e.preventDefault(); const t = view.current.t; select(c).call(z.transform, zoomIdentity.translate(t.x + dx, t.y + dy).scale(t.k)); };
          if (e.key === "ArrowLeft") pan(80, 0); else if (e.key === "ArrowRight") pan(-80, 0); else if (e.key === "ArrowUp") pan(0, 80); else if (e.key === "ArrowDown") pan(0, -80);
          else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomBy(1.6); } else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomBy(1 / 1.6); }
          else if (e.key === "0") { e.preventDefault(); animateTo(zoomIdentity); } else if (e.key === "Escape") onSelect?.(null);
        },
      })}>
      <canvas ref={canvasRef} role="img" aria-label={`Point-cloud map of ${nf(n)} concepts`} className="block h-full w-full" style={{ touchAction: teaser ? "auto" : "pan-x pan-y", cursor: teaser ? "inherit" : "grab" }}
        onPointerMove={teaser ? undefined : (e) => { if (e.pointerType === "touch" || e.buttons) return; const [x, y] = local(e); setHover(hit(x, y)); }}
        onPointerLeave={teaser ? undefined : () => setHover(-1)}
        onClick={teaser ? undefined : (e) => { const [x, y] = local(e); const i = hit(x, y); onSelect?.(i >= 0 ? stubs[i].id : null); }} />
      {!teaser && (
        <>
          <div ref={tipRef} className="pointer-events-none absolute z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-raised/95 px-2.5 py-0.5 text-xs text-muted shadow-e2"><span /></div>
          <div className="absolute bottom-3 left-3 z-10 flex flex-col overflow-hidden rounded-xl border border-line bg-surface/90 shadow-e2 backdrop-blur">
            <button type="button" onClick={() => zoomBy(1.6)} aria-label="Zoom in" title="Zoom in" className="grid size-11 place-items-center sm:size-9 text-muted hover:bg-raised hover:text-ink"><Plus className="size-4" /></button>
            <button type="button" onClick={() => zoomBy(1 / 1.6)} aria-label="Zoom out" title="Zoom out" className="grid size-11 place-items-center sm:size-9 border-t border-line text-muted hover:bg-raised hover:text-ink"><Minus className="size-4" /></button>
            <button type="button" onClick={() => animateTo(zoomIdentity)} aria-label="Show the whole galaxy" title="Show the whole galaxy" className="grid size-11 place-items-center sm:size-9 border-t border-line text-muted hover:bg-raised hover:text-ink"><Maximize className="size-4" /></button>
          </div>
        </>
      )}
    </div>
  );
});
