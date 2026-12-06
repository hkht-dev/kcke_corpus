import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import {
  drag as d3drag, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, select, zoom as d3zoom, zoomIdentity,
  type D3DragEvent, type D3ZoomEvent, type SimulationLinkDatum, type SimulationNodeDatum, type ZoomTransform,
} from "d3";
import { Maximize2, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Shape } from "./lib";

/** A node of the canvas graph. `color` is a CSS custom property name (e.g. "--c-letters") so the graph follows the theme. */
export interface FGNode {
  id: string; label: string; sub?: string; r: number; color: string; shape?: Shape; hollow?: boolean;
  /** what the node is called on the picture when that differs from its name: shortened, or with its date where several
      nodes carry the same name. Not cut again here. The pointer's note keeps `label` and `sub`. */
  short?: string;
  /** target position (layout "target"): the node glides there */
  tx?: number; ty?: number;
  /** a "+N more" affordance: drawn as a dashed ring with the label inside */
  more?: boolean;
}
export interface FGLink { s: string; t: string; w: number }
/** A group's heading on the picture. `align` "start": the text begins at (x, y) and runs outwards to the right; "end":
    it ends there (a heading beside its group, so that it does not lie back over the group's outer marks); none: centred. */
export interface FGNote { x: number; y: number; text: string; align?: "start" | "end" }
export interface FGHandle { focus: (id: string, scale?: number) => void; fit: () => void; zoomBy: (f: number) => void }

interface Props {
  nodes: FGNode[]; links: FGLink[];
  /** "force": free force-directed layout · "target": every node glides to its (tx, ty) */
  layout?: "force" | "target";
  centerId?: string | null; selectedId?: string | null;
  /** id of the node new nodes bloom out of when the data changes */
  spawnFrom?: string | null;
  /** 0..1 opacity multipliers (time lens etc.); read on every frame */
  nodeAlpha?: (id: string) => number; linkAlpha?: (l: FGLink) => number;
  notes?: FGNote[];
  /** nodes at least this big on screen (px radius) are always labelled */
  labelMinR?: number;
  /** when set: at rest only the N largest nodes carry a label (plus the hovered, selected and centre nodes and the
      neighbours of the hovered one); the others get theirs once zooming has made them `labelMinR` big */
  labelTop?: number;
  onNodeClick?: (id: string) => void; onHover?: (id: string | null) => void;
  ariaLabel: string; className?: string;
}

interface SNode extends SimulationNodeDatum { id: string; d: FGNode }
interface SLink extends SimulationLinkDatum<SNode> { source: SNode; target: SNode; d: FGLink }
interface Subj { x: number; y: number; node: SNode; sx: number; sy: number; dragging: boolean }
interface Engine { setData: (n: FGNode[], l: FGLink[], m: "force" | "target") => void; redraw: () => void; focus: (id: string, k?: number) => void; fit: (animate: boolean) => void; zoomBy: (f: number) => void; destroy: () => void }

function shapePath(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number, r: number) {
  ctx.beginPath();
  switch (shape) {
    case "square": { const s = r * 0.9; if (typeof ctx.roundRect === "function") ctx.roundRect(x - s, y - s, s * 2, s * 2, s * 0.35); else ctx.rect(x - s, y - s, s * 2, s * 2); break; }
    case "diamond": { const s = r * 1.2; ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); break; }
    case "triangle": { const s = r * 1.25; ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.92, y + s * 0.72); ctx.lineTo(x - s * 0.92, y + s * 0.72); ctx.closePath(); break; }
    case "hex": { const s = r * 1.1; for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i + Math.PI / 6; if (i) ctx.lineTo(x + s * Math.cos(a), y + s * Math.sin(a)); else ctx.moveTo(x + s * Math.cos(a), y + s * Math.sin(a)); } ctx.closePath(); break; }
    default: ctx.arc(x, y, r, 0, Math.PI * 2);
  }
}

function createEngine(canvas: HTMLCanvasElement, wrap: HTMLDivElement, ctx: CanvasRenderingContext2D, tip: HTMLDivElement, hint: HTMLDivElement, getProps: () => Props): Engine {
  let w = 0, h = 0, dpr = 1, raf = 0, animRaf = 0, fitStage = 0, touched = false, mode: "force" | "target" = "force";
  let topIds = new Set<string>(), hintTimer = 0;
  let t: ZoomTransform = zoomIdentity;
  let snodes: SNode[] = [], slinks: SLink[] = [];
  let byId = new Map<string, SNode>();
  let adj = new Map<string, Set<string>>();
  let hover: string | null = null;
  const colours = new Map<string, string>();
  const widths = new Map<string, number>();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const css = (name: string) => {
    let c = colours.get(name);
    if (!c) { c = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888"; colours.set(name, c); }
    return c;
  };
  const requestDraw = () => { if (!raf) raf = requestAnimationFrame(draw); };

  const sim = forceSimulation<SNode, SLink>().stop();
  sim.on("tick", () => {
    requestDraw();
    // frame the free layout once it has taken shape and once more when it has settled — unless the reader has taken over
    if (mode === "force" && !touched) {
      const al = sim.alpha();
      if (fitStage === 0 && al < 0.3) { fitStage = 1; fit(true); } else if (fitStage === 1 && al < 0.05) { fitStage = 2; fit(true); }
    }
  });

  /* The graph never takes the page's own gestures away: the wheel and one finger scroll the page as everywhere else.
     Zooming is Ctrl (or ⌘) + wheel, a trackpad pinch, two fingers on a touch screen, or the buttons; a mouse drags the
     picture. When a plain wheel or a sideways one-finger swipe shows that the reader meant the graph, a line says how. */
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const showHint = (text: string) => {
    hint.textContent = text; hint.style.opacity = "1";
    window.clearTimeout(hintTimer); hintTimer = window.setTimeout(() => { hint.style.opacity = "0"; }, 1500);
  };
  const sel = select<HTMLCanvasElement, unknown>(canvas);
  const zoomB = d3zoom<HTMLCanvasElement, unknown>().scaleExtent([0.12, 8])
    .filter((e: Event) => {
      if (e.type === "wheel") {
        const we = e as WheelEvent;
        if (we.ctrlKey || we.metaKey) return true;
        showHint(`Hold ${mac ? "⌘" : "Ctrl"} and scroll to zoom the graph`);
        return false;
      }
      // a second finger that lands while the page is already scrolling cannot take the gesture over: leave it to the page
      const touches = (e as TouchEvent).touches;
      if (touches) return touches.length > 1 && e.cancelable;
      return !(e as MouseEvent).button;
    })
    // a pinch on a trackpad arrives as small Ctrl+wheel steps and is amplified; the notches of a real wheel are not
    .wheelDelta((e: WheelEvent) => -e.deltaY * (e.deltaMode === 1 ? 0.05 : e.deltaMode ? 1 : 0.002) * (e.ctrlKey && Math.abs(e.deltaY) < 40 ? 10 : 1))
    .on("zoom", (e: D3ZoomEvent<HTMLCanvasElement, unknown>) => { if (e.sourceEvent) { touched = true; cancelAnimationFrame(animRaf); } t = e.transform; requestDraw(); });
  let swipe: { x: number; y: number } | null = null;
  const onTouchStart = (e: TouchEvent) => { swipe = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
  const onTouchMove = (e: TouchEvent) => {
    if (!swipe || e.touches.length !== 1) return;
    const dx = Math.abs(e.touches[0].clientX - swipe.x), dy = Math.abs(e.touches[0].clientY - swipe.y);
    if (dx > 24 && dx > dy * 1.5) { showHint("Use two fingers to move and zoom the graph"); swipe = null; }
  };
  canvas.addEventListener("touchstart", onTouchStart, { passive: true });
  canvas.addEventListener("touchmove", onTouchMove, { passive: true });

  /** the node under a point of the canvas; `slop` widens every mark by that many screen pixels (more for a finger) */
  const pick = (px: number, py: number, slop = 5): SNode | null => {
    const [x, y] = t.invert([px, py]);
    let best: SNode | null = null, bd = Infinity;
    for (const n of snodes) {
      const dx = (n.x ?? 0) - x, dy = (n.y ?? 0) - y, d2 = dx * dx + dy * dy, rr = n.d.r + slop / t.k;
      if (d2 <= rr * rr && d2 < bd) { best = n; bd = d2; }
    }
    return best;
  };

  type DragEv = D3DragEvent<HTMLCanvasElement, unknown, Subj | undefined>;
  // nodes are dragged with a mouse or pen only (a finger scrolls the page); a press that moves less than 4 px is a click
  const dragB = d3drag<HTMLCanvasElement, unknown, Subj | undefined>().container(canvas).clickDistance(4)
    .filter((e: Event) => !("touches" in e) && !(e as MouseEvent).ctrlKey && !(e as MouseEvent).button)
    .subject((e: DragEv) => { const n = pick(e.x, e.y); return n ? { x: e.x, y: e.y, node: n, sx: e.x, sy: e.y, dragging: false } : undefined; })
    .on("drag", (e: DragEv) => {
      const s = e.subject!;
      if (!s.dragging && Math.hypot(e.x - s.sx, e.y - s.sy) < 4) return;
      if (!s.dragging) { s.dragging = true; touched = true; sim.alphaTarget(0.22).restart(); hideTip(); }
      const [x, y] = t.invert([e.x, e.y]);
      s.node.fx = x; s.node.fy = y;
    })
    .on("end", (e: DragEv) => {
      const s = e.subject!;
      if (s.dragging) { s.node.fx = null; s.node.fy = null; sim.alphaTarget(0); if (mode === "target") sim.alpha(0.4).restart(); }
    });
  sel.call(dragB).call(zoomB).on("dblclick.zoom", null);
  // one place for choosing a node, whatever the pointer: the click (a mouse click, a pen or finger tap)
  const onClick = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    const n = pick(e.clientX - rect.left, e.clientY - rect.top, (e as PointerEvent).pointerType === "touch" ? 14 : 5);
    if (n) getProps().onNodeClick?.(n.id);
  };
  canvas.addEventListener("click", onClick);

  const hideTip = () => { tip.style.display = "none"; };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    const n = pick(px, py);
    if ((n?.id ?? null) !== hover) {
      hover = n?.id ?? null;
      canvas.style.cursor = n ? "pointer" : "grab";
      getProps().onHover?.(hover);
      requestDraw();
    }
    if (n) {
      (tip.firstElementChild as HTMLElement).textContent = n.d.label;
      (tip.lastElementChild as HTMLElement).textContent = n.d.sub ?? "";
      tip.style.display = "block";
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.transform = `translate(${Math.max(4, Math.min(w - tw - 4, px + 14))}px, ${py + th + 22 > h ? py - th - 10 : py + 16}px)`;
    } else hideTip();
  };
  const onLeave = () => { if (hover) { hover = null; getProps().onHover?.(null); requestDraw(); } hideTip(); };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);

  const moveTo = (target: ZoomTransform, animate: boolean) => {
    cancelAnimationFrame(animRaf);
    if (!animate || reduce.matches) { zoomB.transform(sel, target); return; }
    const from = t, t0 = performance.now(), dur = 650;
    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      zoomB.transform(sel, zoomIdentity.translate(from.x + (target.x - from.x) * e, from.y + (target.y - from.y) * e).scale(from.k + (target.k - from.k) * e));
      if (u < 1) animRaf = requestAnimationFrame(step);
    };
    animRaf = requestAnimationFrame(step);
  };
  const fit = (animate: boolean) => {
    if (!snodes.length || !w || !h) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of snodes) {
      const x = mode === "target" ? n.d.tx ?? 0 : n.x ?? 0, y = mode === "target" ? n.d.ty ?? 0 : n.y ?? 0, r = n.d.r + 6;
      x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r);
    }
    for (const a of getProps().notes ?? []) {
      const l = a.align === "start" ? 8 : a.align === "end" ? 90 : 40, r = a.align === "start" ? 90 : a.align === "end" ? 8 : 40;
      x0 = Math.min(x0, a.x - l); x1 = Math.max(x1, a.x + r); y0 = Math.min(y0, a.y - 10); y1 = Math.max(y1, a.y + 10);
    }
    const pad = Math.min(48, w * 0.06);
    const k = Math.max(0.12, Math.min((w - pad * 2) / Math.max(1, x1 - x0), (h - pad * 2) / Math.max(1, y1 - y0), mode === "target" ? 1.5 : 2.4));
    moveTo(zoomIdentity.translate(w / 2, h / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2), animate);
  };
  const focus = (id: string, k = 2.2) => {
    const n = byId.get(id);
    if (!n || !w) return;
    touched = true;
    moveTo(zoomIdentity.translate(w / 2, h / 2).scale(Math.max(t.k, k)).translate(-(n.x ?? 0), -(n.y ?? 0)), true);
  };

  const setData = (nodes: FGNode[], links: FGLink[], m: "force" | "target") => {
    mode = m;
    const old = byId, first = old.size === 0;
    const spawnId = getProps().spawnFrom;
    const spawn = spawnId ? old.get(spawnId) : undefined;
    const ox = spawn?.x ?? 0, oy = spawn?.y ?? 0;
    snodes = nodes.map((d) => {
      const o = old.get(d.id);
      if (o) { o.d = d; o.fx = null; o.fy = null; return o; }
      const n: SNode = { id: d.id, d };
      if (m === "target" || !first) { n.x = ox + (Math.random() - 0.5) * 8; n.y = oy + (Math.random() - 0.5) * 8; }
      return n;
    });
    byId = new Map(snodes.map((n) => [n.id, n]));
    const top = getProps().labelTop;
    topIds = new Set(top ? [...snodes].filter((n) => !n.d.more).sort((a, b) => b.d.r - a.d.r).slice(0, top).map((n) => n.id) : []);
    slinks = [];
    adj = new Map();
    for (const l of links) {
      const a = byId.get(l.s), b = byId.get(l.t);
      if (!a || !b) continue;
      slinks.push({ source: a, target: b, d: l });
      (adj.get(a.id) ?? adj.set(a.id, new Set()).get(a.id)!).add(b.id);
      (adj.get(b.id) ?? adj.set(b.id, new Set()).get(b.id)!).add(a.id);
    }
    if (hover && !byId.has(hover)) { hover = null; hideTip(); }
    sim.nodes(snodes);
    if (m === "target") {
      sim.force("link", null).force("charge", null)
        .force("x", forceX<SNode>((n) => n.d.tx ?? 0).strength(0.075)).force("y", forceY<SNode>((n) => n.d.ty ?? 0).strength(0.075))
        .force("collide", forceCollide<SNode>((n) => n.d.r + 1.5).strength(0.5));
      sim.velocityDecay(0.32);
    } else {
      // Tuned numerically for ~500 nodes: the layout takes the shape of the canvas and stays compact enough that, once
      // framed, even the smallest node is a mark of about 8px; small (phone) canvases pack tighter still.
      const small = w > 0 && Math.min(w, h) < 520, portrait = h > w * 1.05;
      const weak = small ? 0.08 : 0.06, strong = small ? 0.16 : 0.12;
      sim.force("link", forceLink<SNode, SLink>(slinks).distance((l) => 34 + 70 / Math.sqrt(l.d.w)).strength((l) => Math.min(0.7, 0.04 + l.d.w / 60)))
        .force("charge", forceManyBody<SNode>().strength((n) => (small ? -4 - n.d.r * 2.5 : -10 - n.d.r * 4)).distanceMax(small ? 240 : 300))
        .force("x", forceX<SNode>(0).strength(portrait ? strong : weak)).force("y", forceY<SNode>(0).strength(portrait ? weak : strong))
        .force("collide", forceCollide<SNode>((n) => n.d.r + 2));
      sim.velocityDecay(0.4);
    }
    if (reduce.matches) {
      sim.stop();
      if (m === "target") for (const n of snodes) { n.x = n.d.tx ?? 0; n.y = n.d.ty ?? 0; }
      else { sim.alpha(1); sim.tick(240); }
      fitStage = 2; fit(false); requestDraw();
    } else {
      sim.alpha(first || m === "target" ? 1 : 0.5).restart();
      if (m === "target") fit(!first);
    }
  };

  function draw() {
    raf = 0;
    if (!w || !h) return;
    const p = getProps();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ink = css("--ink"), surface = css("--surface"), muted = css("--muted"), faint = css("--faint"), accent = css("--accent");
    const hot = hover ?? p.selectedId ?? null;
    const near = hot ? adj.get(hot) : undefined;
    const alphaOf = new Map<string, number>();

    ctx.save();
    ctx.translate(t.x, t.y); ctx.scale(t.k, t.k);
    ctx.lineCap = "round";
    const lw = 1 / Math.sqrt(t.k);
    for (const l of slinks) {
      const a = l.source, b = l.target;
      let alpha = p.linkAlpha ? p.linkAlpha(l.d) : 0.3;
      const lit = !!hot && (a.id === hot || b.id === hot);
      if (hot) alpha = lit ? Math.min(1, alpha * 1.6 + 0.25) : alpha * 0.15;
      if (alpha < 0.012) continue;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = lit ? accent : muted;
      ctx.lineWidth = Math.min(7, 0.5 + Math.sqrt(l.d.w) * 0.45) * lw;
      ctx.beginPath(); ctx.moveTo(a.x ?? 0, a.y ?? 0); ctx.lineTo(b.x ?? 0, b.y ?? 0); ctx.stroke();
    }
    for (const n of snodes) {
      let alpha = p.nodeAlpha ? p.nodeAlpha(n.id) : 1;
      if (hot && n.id !== hot && !near?.has(n.id)) alpha *= 0.22;
      alphaOf.set(n.id, alpha);
      const x = n.x ?? 0, y = n.y ?? 0, col = css(n.d.color);
      ctx.globalAlpha = alpha;
      shapePath(ctx, n.d.shape ?? "circle", x, y, n.d.r);
      if (n.d.more || n.d.hollow) {
        ctx.fillStyle = surface; ctx.fill();
        ctx.setLineDash(n.d.more ? [3 / t.k, 3 / t.k] : []);
        ctx.lineWidth = Math.max(1.5, n.d.r * 0.24); ctx.strokeStyle = n.d.more ? muted : col; ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = 1.5 / t.k; ctx.strokeStyle = surface; ctx.stroke(); // surface ring keeps overlapping marks apart
      }
      if (n.id === p.centerId || n.id === p.selectedId || n.id === hover) {
        ctx.globalAlpha = Math.max(alpha, 0.9);
        shapePath(ctx, n.d.shape ?? "circle", x, y, n.d.r + 4 / t.k + (n.id === p.centerId ? 2 : 0));
        ctx.lineWidth = 2 / t.k; ctx.strokeStyle = n.id === hover ? ink : accent; ctx.stroke();
      }
    }
    ctx.restore();

    // text in screen space: constant size whatever the zoom
    const boxes: [number, number, number, number][] = [];
    const free = (b: [number, number, number, number]) => { for (const o of boxes) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false; return true; };
    const measure = (font: string, s: string) => { const key = font + s; let m = widths.get(key); if (m === undefined) { m = ctx.measureText(s).width; widths.set(key, m); } return m; };
    ctx.textBaseline = "middle"; ctx.textAlign = "center"; ctx.lineJoin = "round";
    const sans = '"Vani Diacritics Sans", "Inter Variable", ui-sans-serif, system-ui, sans-serif';
    if (p.notes?.length) {
      const font = `600 11px ${sans}`; ctx.font = font;
      for (const a of p.notes) {
        const [px, sy] = t.apply([a.x, a.y]); const text = a.text.toUpperCase(); const tw = measure(font, text) + 8;
        const ax = a.align === "start" ? px + tw / 2 : a.align === "end" ? px - tw / 2 : px;     // the centre of the text
        // keep a group's note whole inside the canvas (on a phone the graph is narrower than its notes)
        if (ax < -tw / 2 || ax > w + tw / 2 || sy < -10 || sy > h + 10) continue;
        const sx = tw >= w ? w / 2 : Math.min(Math.max(ax, tw / 2), w - tw / 2);
        ctx.globalAlpha = 0.9; ctx.lineWidth = 6; ctx.strokeStyle = surface; ctx.strokeText(text, sx, sy);
        ctx.fillStyle = faint; ctx.fillText(text, sx, sy);
        boxes.push([sx - tw / 2, sy - 8, sx + tw / 2, sy + 8]);
      }
    }
    const minR = p.labelMinR ?? 9;
    // the marks themselves, in screen space: an ordinary label keeps off its neighbours' marks as well as off other labels
    const marks: [number, number, number, number, SNode][] = [];
    for (const n of snodes) {
      const [mx, my] = t.apply([n.x ?? 0, n.y ?? 0]), mr = n.d.r * t.k + 1;
      if (mx > -mr && mx < w + mr && my > -mr && my < h + mr) marks.push([mx - mr, my - mr, mx + mr, my + mr, n]);
    }
    const clear = (b: [number, number, number, number], self: SNode) => { for (const m of marks) if (m[4] !== self && b[0] < m[2] && b[2] > m[0] && b[1] < m[3] && b[3] > m[1]) return false; return true; };
    const cands: { n: SNode; pr: number }[] = [];
    for (const n of snodes) {
      const alpha = alphaOf.get(n.id) ?? 1;
      if (n.d.more) { cands.push({ n, pr: 3 }); continue; }
      const special = n.id === hover ? 6 : n.id === p.centerId ? 5 : n.id === p.selectedId ? 4 : hot && near?.has(n.id) ? 2 : 0;
      const top = !hot && topIds.has(n.id);
      if (!special && (alpha < 0.5 || (!top && n.d.r * t.k < minR))) continue;
      cands.push({ n, pr: special || (top ? 1 : 0) });
    }
    cands.sort((a, b) => b.pr - a.pr || b.n.d.r - a.n.d.r);
    let drawn = 0;
    for (const { n, pr } of cands) {
      const [sx, sy] = t.apply([n.x ?? 0, n.y ?? 0]);
      if (sx < -80 || sx > w + 80 || sy < -30 || sy > h + 30) continue;
      if (n.d.more) {
        const font = `600 ${Math.max(8, Math.min(11, n.d.r * t.k * 0.7))}px ${sans}`; ctx.font = font;
        ctx.globalAlpha = 1; ctx.fillStyle = muted; ctx.fillText(n.d.label, sx, sy + 0.5);
        continue;
      }
      if (drawn > 140 && pr < 4) continue;
      const big = pr >= 5;
      const font = `${big ? 600 : 500} ${big ? 13 : 12}px ${sans}`; ctx.font = font;
      const text = n.d.short ?? (n.d.label.length > 30 ? `${n.d.label.slice(0, 29)}…` : n.d.label);
      // under the mark; a label that would run into one already placed tries above, then right, then left of it.
      // An ordinary node (not hovered, chosen, or one of the largest) is named only where its label covers no other
      // mark either: in a crowded group the labels thin out instead of lying over each other and over the marks.
      // (In the free layout such a label stands under its mark or not at all.)
      const tw = measure(font, text), rr = n.d.r * t.k * (n.d.shape === "diamond" || n.d.shape === "triangle" ? 1.25 : 1);
      const spots: [number, number][] = [[sx, sy + rr + 10], [sx, sy - rr - 10], [sx + rr + 6 + tw / 2, sy], [sx - rr - 6 - tw / 2, sy]];
      let at: [number, number] | null = null, box: [number, number, number, number] = [0, 0, 0, 0];
      for (const [lx, ly] of pr >= 1 || mode === "target" ? spots : spots.slice(0, 1)) {
        box = [lx - tw / 2 - 4, ly - 8, lx + tw / 2 + 4, ly + 8];
        if (free(box) && (pr >= 1 || clear(box, n))) { at = [lx, ly]; break; }
      }
      if (!at) { if (pr < 4) continue; at = spots[0]; box = [sx - tw / 2 - 4, at[1] - 8, sx + tw / 2 + 4, at[1] + 8]; }
      boxes.push(box); drawn++;
      ctx.globalAlpha = pr >= 1 ? 1 : 0.92;
      ctx.lineWidth = 6; ctx.strokeStyle = surface; ctx.strokeText(text, at[0], at[1]);      // a 3 px halo in the surface colour
      ctx.fillStyle = pr >= 1 ? ink : muted; ctx.fillText(text, at[0], at[1]);
    }
    ctx.globalAlpha = 1;
  }

  const resize = () => {
    const rect = wrap.getBoundingClientRect();
    const nw = Math.max(1, Math.round(rect.width)), nh = Math.max(1, Math.round(rect.height));
    if (nw === w && nh === h) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(nw * dpr); canvas.height = Math.round(nh * dpr);
    if (!w) zoomB.transform(sel, zoomIdentity.translate(nw / 2, nh / 2));
    else zoomB.translateBy(sel, (nw - w) / 2 / t.k, (nh - h) / 2 / t.k);
    const firstSize = !w;
    w = nw; h = nh;
    if (firstSize && snodes.length && mode === "target") fit(false);
    requestDraw();
  };
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
  const mo = new MutationObserver(() => { colours.clear(); requestDraw(); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  canvas.style.cursor = "grab";

  return {
    setData, redraw: requestDraw, focus, fit, zoomBy: (f) => { touched = true; cancelAnimationFrame(animRaf); zoomB.scaleBy(sel, f); },
    destroy: () => {
      sim.stop(); sim.on("tick", null); ro.disconnect(); mo.disconnect();
      cancelAnimationFrame(raf); cancelAnimationFrame(animRaf);
      canvas.removeEventListener("pointermove", onMove); canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick); canvas.removeEventListener("touchstart", onTouchStart); canvas.removeEventListener("touchmove", onTouchMove);
      window.clearTimeout(hintTimer);
      sel.on(".zoom", null).on(".drag", null);
    },
  };
}

/**
 * Canvas graph shared by the people network and the constellation: d3-force layout, d3-zoom (Ctrl/⌘ + wheel, pinch,
 * two fingers, buttons; the plain wheel and one finger are left to the page), nodes draggable with a mouse, hover
 * highlighting of neighbours, theme-aware colours, DPR-aware, honours prefers-reduced-motion.
 * The canvas is presented to assistive technology as an image; pages put an equivalent keyboard-accessible list next to it.
 */
export const ForceGraph = forwardRef<FGHandle, Props>(function ForceGraph(props, ref) {
  const { nodes, links, layout = "force", className, ariaLabel } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const engine = useRef<Engine | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current, tip = tipRef.current, hint = hintRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !wrap || !tip || !hint || !ctx) return;
    const e = createEngine(canvas, wrap, ctx, tip, hint, () => latest.current);
    engine.current = e;
    return () => { e.destroy(); engine.current = null; };
  }, []);
  useEffect(() => { engine.current?.setData(nodes, links, layout); }, [nodes, links, layout]);
  useEffect(() => { engine.current?.redraw(); });
  useImperativeHandle(ref, () => ({
    focus: (id, k) => engine.current?.focus(id, k), fit: () => engine.current?.fit(true), zoomBy: (f) => engine.current?.zoomBy(f),
  }), []);

  const btn = "grid size-8 place-items-center rounded-full border border-line bg-surface/90 text-muted backdrop-blur hover:text-ink focus-visible:outline-2 focus-visible:outline-accent max-sm:size-11";
  return (
    <div ref={wrapRef} className={cn("relative overflow-hidden", className)}>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} className="absolute inset-0 block size-full touch-pan-y select-none" />
      <div ref={hintRef} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-4 z-10 mx-auto w-fit max-w-[calc(100%-7rem)] rounded-full bg-ink px-3.5 py-1.5 text-center text-xs font-medium text-bg opacity-0 shadow-e2 transition-opacity duration-200" />
      <div ref={tipRef} aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 hidden max-w-64 rounded-lg border border-line bg-raised px-2.5 py-1.5 text-xs shadow-e2">
        <div className="font-medium text-ink" /><div className="text-muted" />
      </div>
      <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
        <button type="button" aria-label="Zoom in" className={btn} onClick={() => engine.current?.zoomBy(1.4)}><Plus className="size-4" /></button>
        <button type="button" aria-label="Zoom out" className={btn} onClick={() => engine.current?.zoomBy(1 / 1.4)}><Minus className="size-4" /></button>
        <button type="button" aria-label="Fit the whole graph in view" className={btn} onClick={() => engine.current?.fit(true)}><Maximize2 className="size-3.5" /></button>
      </div>
    </div>
  );
});
