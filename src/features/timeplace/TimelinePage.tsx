/* Master timeline 1947–1977: canvas swim-lanes with zoom/pan, an overview brush, a journey strip and a virtualised feed. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { brushX, easeCubicInOut, scaleUtc, select, zoom as d3zoom, zoomIdentity, type BrushBehavior, type ZoomBehavior, type ZoomTransform } from "d3";
import { Minus, Plus, Maximize2, ChevronLeft, ChevronRight, Focus } from "lucide-react";
import { useJourney, useLectures, useLetters, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub, Stay } from "@/lib/types";
import { catLabel, fmtDate, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useTimeLens } from "@/lib/store";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { DAY, LANES, LANE_INDEX, LetterRow, TalkRow, Toggle, VirtualList, alpha, fmtRange, iconBtn, isIso, isoToMs, laneOfCat, msToIso, placeColor, useSize, useThemeColors, type LaneKey, type ThemeColors } from "./shared";

const FULL: [number, number] = [Date.UTC(1947, 0, 1), Date.UTC(1978, 0, 1)];
const MIN_SPAN = 12 * DAY;
const AXIS_H = 26, STRIP_H = 24, GAP = 6, OV_H = 46;
const YEARS = Array.from({ length: 31 }, (_, i) => 1947 + i);

interface Item { ms: number; day: number; lane: number; stack: number; lec?: LectureStub; let?: LetterStub }
interface StayX { a: number; b: number; s: Stay; name: string }
type Hit = { kind: "item"; it: Item } | { kind: "bin"; lane: number; a: number; b: number; n: number } | { kind: "stay"; st: StayX } | null;

function buildItems(lectures: LectureStub[], letters: LetterStub[]): Item[] {
  const out: Item[] = [];
  for (const l of letters) if (isIso(l.d)) { const ms = isoToMs(l.d); if (ms >= FULL[0] && ms < FULL[1]) out.push({ ms, day: Math.round(ms / DAY), lane: 0, stack: 0, let: l }); }
  for (const l of lectures) if (isIso(l.d)) { const ms = isoToMs(l.d); if (ms >= FULL[0] && ms < FULL[1]) out.push({ ms, day: Math.round(ms / DAY), lane: laneOfCat(l.cat), stack: 0, lec: l }); }
  out.sort((a, b) => a.ms - b.ms || a.lane - b.lane);
  let prev = -1; const cnt = [0, 0, 0, 0, 0];
  for (const it of out) { if (it.day !== prev) { cnt.fill(0); prev = it.day; } it.stack = cnt[it.lane]++; }
  return out;
}
function lowerBound(items: Item[], ms: number) { let lo = 0, hi = items.length; while (lo < hi) { const m = (lo + hi) >> 1; if (items[m].ms < ms) lo = m + 1; else hi = m; } return lo; }
const clampDomain = (d0: number, d1: number): [number, number] => {
  let span = Math.min(FULL[1] - FULL[0], Math.max(MIN_SPAN, d1 - d0));
  let a = (d0 + d1) / 2 - span / 2;
  if (a < FULL[0]) a = FULL[0];
  if (a + span > FULL[1]) a = FULL[1] - span;
  return [a, a + span];
};
const itemTitle = (it: Item) => (it.lec ? it.lec.t || it.lec.id : `Letter to ${it.let!.to || "unknown recipient"}`);
const itemHref = (it: Item) => (it.lec ? to.lecture(it.lec.id) : to.letter(it.let!.id));

export default function TimelinePage() {
  const lectures = useLectures(); const letters = useLetters(); const journey = useJourney(); const places = usePlaces();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const colors = useThemeColors();
  const [setWrap, { w: W }] = useSize<HTMLDivElement>();
  const laneH = W < 640 ? 46 : 60;
  const LANES_TOP = AXIS_H + STRIP_H + GAP * 2;
  const H = LANES_TOP + LANES.length * (laneH + GAP);

  // the site-wide time lens narrows everything on this page (chart, overview, year counts and the feed) to its period
  const lensFilter = useLensFilter();
  const items = useMemo(() => (lectures.data && letters.data ? buildItems(lectures.data.filter((l) => lensFilter.test(l.d)), letters.data.filter((l) => lensFilter.test(l.d))) : []), [lectures.data, letters.data, lensFilter]);
  const byDay = useMemo(() => { const m = new Map<number, Item[]>(); for (const it of items) { const a = m.get(it.day); if (a) a.push(it); else m.set(it.day, [it]); } return m; }, [items]);
  const placeName = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p.name])), [places.data]);
  const stays = useMemo<StayX[]>(() => (journey.data ?? []).filter((s) => isIso(s.from) && isIso(s.to)).map((s) => ({ a: isoToMs(s.from), b: isoToMs(s.to) + DAY, s, name: placeName.get(s.place) ?? s.place.replace(/-/g, " ") })), [journey.data, placeName]);
  const yearCounts = useMemo(() => { const c: Record<number, number> = {}; for (const it of items) { const y = new Date(it.ms).getUTCFullYear(); c[y] = (c[y] ?? 0) + 1; } return c; }, [items]);
  const maxYear = useMemo(() => Math.max(1, ...Object.values(yearCounts)), [yearCounts]);

  /* ---- state that lives outside React for 60fps drawing ---- */
  const lens = useTimeLens();
  const initial = useRef<[number, number]>((() => {
    const f = params.get("from"), t = params.get("to");
    if (isIso(f) && isIso(t) && isoToMs(t) > isoToMs(f)) return clampDomain(isoToMs(f), isoToMs(t) + DAY);
    const y = Number(params.get("year"));      // ?year=YYYY (Explore charts, atlas links) is shorthand for that whole year
    if (Number.isInteger(y) && y >= YEARS[0] && y <= YEARS[YEARS.length - 1]) return clampDomain(Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1));
    if (isIso(lens.from) && isIso(lens.to) && isoToMs(lens.to) > isoToMs(lens.from)) return clampDomain(isoToMs(lens.from), isoToMs(lens.to) + DAY);
    return FULL;
  })());
  const yearsRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState<boolean[]>(() => {
    const t = params.get("types"); if (!t) return LANES.map(() => true);
    const on = new Set(t.split(",")); return LANES.map((l) => on.has(l.key));
  });
  const [range, setRange] = useState<[number, number]>(initial.current);
  const domainRef = useRef<[number, number]>(initial.current);
  const tRef = useRef<ZoomTransform>(zoomIdentity);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const brushGRef = useRef<SVGGElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(null);
  const brushRef = useRef<BrushBehavior<unknown> | null>(null);
  const hoverRef = useRef<{ x: number; y: number; hit: Hit } | null>(null);
  const rafRef = useRef(0); const tweenRef = useRef(0); const rangeTimer = useRef(0); const brushing = useRef(false);
  const S = useRef({ W: 0, H: 0, laneH: 60, items, byDay, stays, colors, enabled });
  S.current = { W, H, laneH, items, byDay, stays, colors, enabled };
  const x0 = useMemo(() => scaleUtc().domain(FULL).range([0, Math.max(W, 1)]), [W]);

  /* ---- drawing ---- */
  const draw = useCallback(() => {
    const s = S.current; const cv = canvasRef.current; if (!cv || s.W < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (cv.width !== Math.round(s.W * dpr) || cv.height !== Math.round(s.H * dpr)) { cv.width = Math.round(s.W * dpr); cv.height = Math.round(s.H * dpr); }
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const c = s.colors;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, s.W, s.H);
    const x = tRef.current.rescaleX(x0);
    const [t0, t1] = x.domain().map(Number);
    const pxDay = x(DAY) - x(0);
    const lanesTop = AXIS_H + STRIP_H + GAP * 2;
    const hov = hoverRef.current;

    // lane backgrounds
    for (let i = 0; i < LANES.length; i++) {
      const y = lanesTop + i * (s.laneH + GAP);
      ctx.fillStyle = alpha(c.raised, c.dark ? 0.45 : 0.55);
      ctx.beginPath(); ctx.roundRect(0, y, s.W, s.laneH, 8); ctx.fill();
    }
    // axis + gridlines
    const ticks = x.ticks(Math.max(3, Math.floor(s.W / 96))); const fmt = x.tickFormat();
    ctx.font = "500 11px 'Inter Variable', ui-sans-serif, system-ui, sans-serif"; ctx.textBaseline = "middle";
    for (const tk of ticks) {
      const px = Math.round(x(tk)) + 0.5;
      ctx.strokeStyle = alpha(c.faint, 0.22); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, AXIS_H - 6); ctx.lineTo(px, s.H); ctx.stroke();
      ctx.fillStyle = c.muted; ctx.textAlign = px < 24 ? "left" : px > s.W - 24 ? "right" : "center";
      ctx.fillText(fmt(tk), px, AXIS_H / 2 - 1);
    }
    // journey strip
    const sy = AXIS_H + GAP;
    ctx.fillStyle = alpha(c.raised, 0.5); ctx.beginPath(); ctx.roundRect(0, sy, s.W, STRIP_H, 6); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(0, sy, s.W, STRIP_H, 6); ctx.clip();
    ctx.textAlign = "left";
    for (const st of s.stays) {
      if (st.b < t0 || st.a > t1) continue;
      const xa = x(st.a), xb = x(st.b); const w = Math.max(1, xb - xa - (pxDay > 2 ? 1 : 0));
      const hot = hov?.hit?.kind === "stay" && hov.hit.st === st;
      const col = placeColor(st.s.place, c);
      ctx.fillStyle = alpha(col, hot ? 0.95 : 0.62); ctx.fillRect(xa, sy, w, STRIP_H);
      if (w > 34) {
        const vis0 = Math.max(xa, 0), vis1 = Math.min(xb, s.W); const room = vis1 - vis0 - 10;
        if (room > 24) {
          let label = st.name; let tw = ctx.measureText(label).width;
          if (tw > room) { while (label.length > 3 && ctx.measureText(label + "…").width > room) label = label.slice(0, -1); label = label.length > 3 ? label + "…" : ""; tw = room; }
          if (label) { ctx.fillStyle = c.dark ? c.bg : c.surface; ctx.font = "600 11px 'Inter Variable', ui-sans-serif, system-ui, sans-serif"; ctx.fillText(label, vis0 + 5, sy + STRIP_H / 2 + 0.5); }
        }
      }
    }
    ctx.restore();

    // marks
    const i0 = lowerBound(s.items, t0 - DAY), i1 = lowerBound(s.items, t1 + DAY);
    const dotMode = pxDay >= 7;
    if (dotMode) {
      const r = Math.min(4.6, Math.max(2.3, pxDay / 2 - 1.2));
      const maxStack = [0, 0, 0, 0, 0];
      for (let i = i0; i < i1; i++) { const it = s.items[i]; if (it.stack > maxStack[it.lane]) maxStack[it.lane] = it.stack; }
      for (let ln = 0; ln < LANES.length; ln++) {
        const yb = lanesTop + ln * (s.laneH + GAP) + s.laneH - 5 - r;
        const step = Math.min(2 * r + 1.5, maxStack[ln] > 0 ? (s.laneH - 12 - 2 * r) / maxStack[ln] : 99);
        ctx.fillStyle = alpha(c[LANES[ln].color] as string, s.enabled[ln] ? 0.92 : 0.18);
        ctx.beginPath();
        for (let i = i0; i < i1; i++) {
          const it = s.items[i]; if (it.lane !== ln) continue;
          const cx = x(it.ms) + pxDay / 2, cy = yb - it.stack * step;
          ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      if (hov?.hit?.kind === "item") {
        const it = hov.hit.it; const yb = lanesTop + it.lane * (s.laneH + GAP) + s.laneH - 5 - r;
        const step = Math.min(2 * r + 1.5, maxStack[it.lane] > 0 ? (s.laneH - 12 - 2 * r) / maxStack[it.lane] : 99);
        ctx.strokeStyle = c.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x(it.ms) + pxDay / 2, yb - it.stack * step, r + 2.5, 0, Math.PI * 2); ctx.stroke();
      }
    } else {
      const binDays = Math.max(1, Math.ceil(3 / pxDay));
      const b0 = Math.floor(t0 / DAY / binDays) - 1, nb = Math.ceil((t1 - t0) / DAY / binDays) + 3;
      const counts = LANES.map(() => new Uint16Array(nb)); const mx = [1, 1, 1, 1, 1];
      for (let i = i0; i < i1; i++) { const it = s.items[i]; const b = Math.floor(it.day / binDays) - b0; if (b < 0 || b >= nb) continue; const v = ++counts[it.lane][b]; if (v > mx[it.lane]) mx[it.lane] = v; }
      const bw = binDays * pxDay;
      for (let ln = 0; ln < LANES.length; ln++) {
        const yb = lanesTop + ln * (s.laneH + GAP) + s.laneH - 3; const maxH = s.laneH - 16;
        ctx.fillStyle = alpha(c[LANES[ln].color] as string, s.enabled[ln] ? 0.9 : 0.16);
        const cs = counts[ln];
        for (let b = 0; b < nb; b++) {
          if (!cs[b]) continue;
          const h = Math.max(2, (cs[b] / mx[ln]) * maxH);
          const bx = x((b + b0) * binDays * DAY);
          ctx.fillRect(bx, yb - h, Math.max(1, bw - (bw > 3 ? 1 : 0)), h);
        }
      }
      if (hov?.hit?.kind === "bin") {
        const y = lanesTop + hov.hit.lane * (s.laneH + GAP);
        ctx.fillStyle = alpha(c.ink, 0.1); ctx.fillRect(x(hov.hit.a), y, Math.max(2, x(hov.hit.b) - x(hov.hit.a)), s.laneH);
      }
    }
    // crosshair
    if (hov) {
      const px = Math.round(hov.x) + 0.5;
      ctx.strokeStyle = alpha(c.accent, 0.7); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, AXIS_H); ctx.lineTo(px, s.H); ctx.stroke(); ctx.setLineDash([]);
    }
  }, [x0]);
  const schedule = useCallback(() => { if (!rafRef.current) rafRef.current = requestAnimationFrame(() => { rafRef.current = 0; draw(); }); }, [draw]);

  const drawOverview = useCallback(() => {
    const s = S.current; const cv = ovRef.current; if (!cv || s.W < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = Math.round(s.W * dpr); cv.height = Math.round(OV_H * dpr);
    const ctx = cv.getContext("2d"); if (!ctx) return; const c = s.colors;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, s.W, OV_H);
    const nb = Math.max(1, Math.floor(s.W / 3)); const span = FULL[1] - FULL[0];
    const tot = LANES.map(() => new Float32Array(nb)); let mx = 1;
    for (const it of s.items) { if (!s.enabled[it.lane]) continue; const b = Math.min(nb - 1, Math.floor(((it.ms - FULL[0]) / span) * nb)); tot[it.lane][b]++; }
    for (let b = 0; b < nb; b++) { let t = 0; for (const a of tot) t += a[b]; if (t > mx) mx = t; }
    const bw = s.W / nb;
    for (let b = 0; b < nb; b++) {
      let y = OV_H - 13;
      for (let ln = 0; ln < LANES.length; ln++) {
        const v = tot[ln][b]; if (!v) continue;
        const h = Math.max(0.6, (v / mx) * (OV_H - 16)); ctx.fillStyle = alpha(c[LANES[ln].color] as string, 0.85);
        ctx.fillRect(b * bw, y - h, Math.max(1, bw - 0.5), h); y -= h;
      }
    }
    ctx.font = "500 10px 'Inter Variable', ui-sans-serif, system-ui, sans-serif"; ctx.textBaseline = "alphabetic"; ctx.textAlign = "center";
    const every = s.W < 520 ? 10 : s.W < 900 ? 5 : 2;
    for (let y = 1950; y <= 1977; y++) {
      if (y % every) continue; const px = x0(Date.UTC(y, 0, 1));
      ctx.fillStyle = alpha(c.faint, 0.5); ctx.fillRect(Math.round(px), OV_H - 13, 1, 3);
      ctx.fillStyle = c.faint; ctx.fillText(String(y), px, OV_H - 1);
    }
  }, [x0]);

  /* ---- domain control ---- */
  const applyDomain = useCallback((d0: number, d1: number) => {
    const cv = canvasRef.current; const z = zoomRef.current; if (!cv || !z || S.current.W < 10) return;
    const [a, b] = clampDomain(d0, d1);
    const k = S.current.W / (x0(b) - x0(a));
    z.transform(select(cv), zoomIdentity.scale(k).translate(-x0(a), 0));
  }, [x0]);
  const flyTo = useCallback((d0: number, d1: number) => {
    cancelAnimationFrame(tweenRef.current);
    const [a0, b0] = domainRef.current; const [a1, b1] = clampDomain(d0, d1);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { applyDomain(a1, b1); return; }
    const start = performance.now(); const dur = 520;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur), e = easeCubicInOut(t);
      // interpolate span geometrically so zooming feels even
      const span = Math.exp(Math.log(b0 - a0) + (Math.log(b1 - a1) - Math.log(b0 - a0)) * e);
      const mid = (a0 + b0) / 2 + ((a1 + b1) / 2 - (a0 + b0) / 2) * e;
      applyDomain(mid - span / 2, mid + span / 2);
      if (t < 1) tweenRef.current = requestAnimationFrame(step);
    };
    tweenRef.current = requestAnimationFrame(step);
  }, [applyDomain]);
  const zoomBy = (f: number) => { const [a, b] = domainRef.current; const mid = (a + b) / 2, span = (b - a) / f; flyTo(mid - span / 2, mid + span / 2); };
  const panBy = (f: number) => { const [a, b] = domainRef.current; const d = (b - a) * f; flyTo(a + d, b + d); };

  /* ---- hit testing ---- */
  const hitTest = useCallback((mx: number, my: number): Hit => {
    const s = S.current; const x = tRef.current.rescaleX(x0); const pxDay = x(DAY) - x(0);
    const t = x.invert(mx).getTime(); const lanesTop = AXIS_H + STRIP_H + GAP * 2;
    if (my >= AXIS_H + GAP && my <= AXIS_H + GAP + STRIP_H) { for (const st of s.stays) if (t >= st.a && t < st.b) return { kind: "stay", st }; return null; }
    const ln = Math.floor((my - lanesTop) / (s.laneH + GAP));
    if (ln < 0 || ln >= LANES.length || my - lanesTop - ln * (s.laneH + GAP) > s.laneH) return null;
    if (pxDay >= 7) {
      const day = Math.floor(t / DAY); const list = (s.byDay.get(day) ?? []).filter((it) => it.lane === ln);
      if (!list.length) return null;
      const r = Math.min(4.6, Math.max(2.3, pxDay / 2 - 1.2));
      const [t0, t1] = x.domain().map(Number); let maxStack = 0;
      for (let i = lowerBound(s.items, t0 - DAY), e = lowerBound(s.items, t1 + DAY); i < e; i++) if (s.items[i].lane === ln && s.items[i].stack > maxStack) maxStack = s.items[i].stack;
      const step = Math.min(2 * r + 1.5, maxStack > 0 ? (s.laneH - 12 - 2 * r) / maxStack : 99);
      const yb = lanesTop + ln * (s.laneH + GAP) + s.laneH - 5 - r;
      const idx = Math.max(0, Math.min(list.length - 1, Math.round((yb - my) / step)));
      return { kind: "item", it: list[idx] };
    }
    const binDays = Math.max(1, Math.ceil(3 / pxDay)); const b = Math.floor(t / DAY / binDays);
    const a = b * binDays * DAY, e = a + binDays * DAY; let n = 0;
    for (let i = lowerBound(s.items, a), end = lowerBound(s.items, e); i < end; i++) if (s.items[i].lane === ln) n++;
    return n ? { kind: "bin", lane: ln, a, b: e, n } : null;
  }, [x0]);

  const showTip = useCallback((mx: number, my: number, hit: Hit) => {
    const el = tipRef.current; if (!el) return;
    if (!hit) { el.style.opacity = "0"; return; }
    const [h1, h2, h3] = Array.from(el.children) as HTMLElement[];
    if (hit.kind === "item") {
      const it = hit.it; h1.textContent = itemTitle(it);
      h2.textContent = `${it.lec ? catLabel(it.lec.cat || "talk") : "Letter"} · ${fmtDate(msToIso(it.ms))}${(it.lec?.loc ?? it.let?.loc) ? ` · ${it.lec?.loc ?? it.let?.loc}` : ""}`;
      h3.textContent = "Click to open";
    } else if (hit.kind === "bin") {
      h1.textContent = `${nf(hit.n)} ${hit.n === 1 ? LANES[hit.lane].one.toLowerCase() : LANES[hit.lane].label.toLowerCase()}`;
      h2.textContent = fmtRange(msToIso(hit.a), msToIso(hit.b - DAY)); h3.textContent = "Click to zoom in";
    } else {
      h1.textContent = hit.st.name; h2.textContent = `${fmtRange(hit.st.s.from, hit.st.s.to)} · ${Math.round((hit.st.b - hit.st.a) / DAY)} day${hit.st.b - hit.st.a > DAY ? "s" : ""}`;
      h3.textContent = `${nf(hit.st.s.n)} item${hit.st.s.n === 1 ? "" : "s"} · click for the place`;
    }
    const W = S.current.W; const left = Math.min(Math.max(mx, 110), Math.max(110, W - 110));
    el.style.opacity = "1"; el.style.left = `${left}px`; el.style.top = `${Math.max(my - 14, 60)}px`;
  }, []);

  /* ---- zoom + brush wiring ---- */
  useEffect(() => {
    const cv = canvasRef.current; if (!cv || W < 10) return;
    const sel = select(cv);
    const z = d3zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([1, (FULL[1] - FULL[0]) / MIN_SPAN]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
      .filter((e: Event) => (e.type === "wheel" ? Math.abs((e as WheelEvent).deltaY) >= Math.abs((e as WheelEvent).deltaX) : !(e as MouseEvent).button))
      .on("zoom", (e) => {
        tRef.current = e.transform as ZoomTransform;
        const x = tRef.current.rescaleX(x0); const d = x.domain().map(Number) as [number, number];
        domainRef.current = d;
        if (e.sourceEvent) { hoverRef.current = null; if (tipRef.current) tipRef.current.style.opacity = "0"; cancelAnimationFrame(tweenRef.current); }
        schedule();
        if (!brushing.current && brushGRef.current && brushRef.current) select(brushGRef.current).call(brushRef.current.move as never, [x0(d[0]), x0(d[1])]);
        window.clearTimeout(rangeTimer.current); rangeTimer.current = window.setTimeout(() => setRange(d), 110);
      });
    zoomRef.current = z; sel.call(z).on("dblclick.zoom", null);
    const onWheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); z.translateBy(sel, -e.deltaX / tRef.current.k, 0); } };
    cv.addEventListener("wheel", onWheel, { passive: false });

    const brush = brushX().extent([[0, 0], [W, OV_H - 12]]).on("start brush end", (e) => {
      if (!e.sourceEvent) return;
      brushing.current = e.type !== "end";
      const selc = e.selection as [number, number] | null;
      if (!selc) { if (e.type === "end" && brushGRef.current) { const d = domainRef.current; select(brushGRef.current).call(brush.move as never, [x0(d[0]), x0(d[1])]); } return; }
      cancelAnimationFrame(tweenRef.current);
      applyDomain(x0.invert(selc[0]).getTime(), x0.invert(selc[1]).getTime());
      if (e.type === "end" && brushGRef.current) { const d = domainRef.current; select(brushGRef.current).call(brush.move as never, [x0(d[0]), x0(d[1])]); }
    });
    brushRef.current = brush;
    if (brushGRef.current) {
      const g = select(brushGRef.current); g.call(brush as never);
      g.select(".selection").attr("fill", "var(--accent)").attr("fill-opacity", 0.16).attr("stroke", "var(--accent)").attr("stroke-opacity", 0.9).attr("rx", 4);
      g.selectAll(".handle").attr("fill", "var(--accent)").attr("fill-opacity", 0.9).attr("rx", 2);
    }
    applyDomain(domainRef.current[0], domainRef.current[1]);
    drawOverview();
    return () => { sel.on(".zoom", null); cv.removeEventListener("wheel", onWheel); cancelAnimationFrame(tweenRef.current); window.clearTimeout(rangeTimer.current); };
  }, [W, H, x0, schedule, applyDomain, drawOverview]);
  useEffect(() => { schedule(); drawOverview(); }, [items, stays, colors, enabled, laneH, schedule, drawOverview]);
  useEffect(() => () => { cancelAnimationFrame(rafRef.current); rafRef.current = 0; }, []);

  /* ---- URL sync ---- */
  const lanesKey = enabled.every(Boolean) ? "" : LANES.filter((_, i) => enabled[i]).map((l) => l.key).join(",");
  useEffect(() => {
    const isFull = range[0] <= FULL[0] + DAY && range[1] >= FULL[1] - DAY;
    const next = new URLSearchParams(window.location.search);
    next.delete("year");      // the alias has been turned into the period by now; from/to carry it from here on
    if (isFull) { next.delete("from"); next.delete("to"); } else { next.set("from", msToIso(range[0])); next.set("to", msToIso(range[1] - DAY)); }
    if (lanesKey) next.set("types", lanesKey); else next.delete("types");
    if (next.toString() !== new URLSearchParams(window.location.search).toString()) setParams(next, { replace: true, preventScrollReset: true });
  }, [range, lanesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- feed ---- */
  const feed = useMemo(() => {
    const i0 = lowerBound(items, Math.floor(range[0] / DAY) * DAY), i1 = lowerBound(items, range[1]);
    const out: Item[] = []; const counts = [0, 0, 0, 0, 0];
    for (let i = i0; i < i1; i++) { const it = items[i]; counts[it.lane]++; if (enabled[it.lane]) out.push(it); }
    return { list: out, counts };
  }, [items, range, enabled]);
  const jumpNearest = () => {
    if (!items.length) return; const mid = (range[0] + range[1]) / 2; const i = Math.min(items.length - 1, lowerBound(items, mid));
    const it = items[i]; flyTo(it.ms - 45 * DAY, it.ms + 45 * DAY);
  };

  const onMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const mx = e.clientX - r.left, my = e.clientY - r.top;
    const hit = e.buttons ? null : hitTest(mx, my);
    hoverRef.current = { x: mx, y: my, hit }; e.currentTarget.style.cursor = hit ? "pointer" : "grab";
    showTip(mx, my, hit); schedule();
  };
  const onLeave = () => { hoverRef.current = null; showTip(0, 0, null); schedule(); };
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const hit = hitTest(e.clientX - r.left, e.clientY - r.top);
    if (!hit) return;
    if (hit.kind === "item") nav(itemHref(hit.it));
    else if (hit.kind === "stay") nav(to.place(hit.st.s.place));
    else { const mid = (hit.a + hit.b) / 2; const span = Math.max(40 * DAY, (domainRef.current[1] - domainRef.current[0]) / 8); flyTo(mid - span / 2, mid + span / 2); }
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); panBy(-0.25); } else if (e.key === "ArrowRight") { e.preventDefault(); panBy(0.25); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomBy(2); } else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomBy(0.5); }
    else if (e.key === "Home" || e.key === "0") { e.preventDefault(); flyTo(FULL[0], FULL[1]); }
  };

  const loading = lectures.isLoading || letters.isLoading; const error = lectures.error ?? letters.error;
  const spanDays = Math.round((range[1] - range[0]) / DAY);
  const activeYear = spanDays <= 366 && new Date(range[0] + DAY).getUTCFullYear() === new Date(range[1] - 2 * DAY).getUTCFullYear() ? new Date(range[0] + DAY).getUTCFullYear() : null;
  const dotMode = W > 0 && (W / spanDays) >= 7;
  const fromIso = msToIso(range[0]), toIso = msToIso(range[1] - DAY);
  const isFullRange = range[0] <= FULL[0] + DAY && range[1] >= FULL[1] - DAY;
  const lensOn = !!(lens.from || lens.to); const lensHere = lens.from === fromIso && lens.to === toIso;
  useEffect(() => { // keep the active (or, initially, the busiest late) years in view on narrow screens
    const el = yearsRef.current; if (!el) return;
    const b = el.querySelector<HTMLElement>(`[data-year="${activeYear ?? 1973}"]`);
    if (b) el.scrollLeft = b.offsetLeft - el.clientWidth / 2 + b.clientWidth / 2;
  }, [activeYear, W]);

  return (
    <Page wide>
      <PageHeader eyebrow="Time" title="Master timeline" lede="Thirty-one years of letters, classes, morning walks and conversations on one axis — zoom from decades down to single days, and see where Śrīla Prabhupāda was at every moment." />
      {error ? <ErrorState error={error} /> : (
        <>
          <LensBanner className="mb-4" />
          <div className="card overflow-hidden p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1 basis-full sm:basis-0">
                <div className="font-display text-xl font-semibold tabular-nums text-ink sm:text-2xl">{fmtRange(msToIso(range[0]), msToIso(range[1] - DAY))}</div>
                <div className="text-xs text-muted tabular-nums">{nf(feed.counts.reduce((a, b) => a + b, 0))} items · {nf(spanDays)} days · {dotMode ? "each dot is one talk or letter" : "bars show density — zoom in for single items"}</div>
              </div>
              <button type="button" className={iconBtn} aria-label="Pan earlier" onClick={() => panBy(-0.5)}><ChevronLeft className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Pan later" onClick={() => panBy(0.5)}><ChevronRight className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Zoom out" onClick={() => zoomBy(0.4)}><Minus className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Zoom in" onClick={() => zoomBy(2.5)}><Plus className="size-4" /></button>
              <button type="button" className={iconBtn} aria-label="Show all years" onClick={() => flyTo(FULL[0], FULL[1])}><Maximize2 className="size-4" /></button>
              {(lensOn || !isFullRange) && (
                <button type="button" aria-pressed={lensHere} onClick={() => (lensHere ? lens.clearLens() : lens.setLens(fromIso, toIso))}
                  title={lensHere ? "Stop limiting the other explorers to this period" : "Limit talks, letters, Q&A and people explorers to this period"}
                  className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent", lensHere ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:border-accent/50 hover:text-ink")}>
                  <Focus className="size-3.5" />{lensHere ? "Time lens on" : lensOn ? "Move time lens here" : "Use as time lens"}
                </button>
              )}
            </div>

            <div ref={yearsRef} className="scrollbar-thin -mx-1 mb-3 flex gap-0.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Jump to a year">
              {YEARS.map((y) => (
                <button key={y} type="button" onClick={() => flyTo(Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1))} aria-pressed={activeYear === y} title={`${nf(yearCounts[y] ?? 0)} items in ${y}`}
                  data-year={y}
                  className={cn("relative min-w-[36px] flex-1 rounded-lg px-0.5 pb-2 pt-1 text-[11px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-accent", activeYear === y ? "bg-accent text-accent-ink" : "text-muted hover:bg-raised hover:text-ink")}>
                  {y}
                  <span className="absolute inset-x-1.5 bottom-0.5 h-0.5 rounded-full bg-line"><span className={cn("block h-full rounded-full", activeYear === y ? "bg-accent-ink" : "bg-accent")} style={{ width: `${Math.sqrt((yearCounts[y] ?? 0) / maxYear) * 100}%` }} /></span>
                </button>
              ))}
            </div>

            <div ref={setWrap} className="relative" style={{ height: H }}>
              <canvas ref={canvasRef} tabIndex={0} role="img" onKeyDown={onKey} onMouseMove={onMove} onMouseLeave={onLeave} onClick={onClick}
                aria-label={`Timeline chart showing ${fmtRange(msToIso(range[0]), msToIso(range[1] - DAY))}. Use arrow keys to pan, plus and minus to zoom. All items are listed below the chart.`}
                className="absolute inset-0 block size-full cursor-grab rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent active:cursor-grabbing" style={{ touchAction: "pan-y" }} />
              <div className="pointer-events-none absolute left-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted" style={{ top: AXIS_H + GAP - 13 }} aria-hidden />
              {LANES.map((l, i) => (
                <div key={l.key} className="pointer-events-none absolute left-1.5 flex items-center gap-1.5 rounded-md bg-surface/80 px-1.5 py-0.5 text-[11px] font-medium backdrop-blur-sm" style={{ top: LANES_TOP + i * (laneH + GAP) + 4, opacity: enabled[i] ? 1 : 0.45 }}>
                  <span className="size-1.5 rounded-full" style={{ background: `var(${l.cssVar})` }} /><span className="text-ink">{l.label}</span><span className="tabular-nums text-faint">{nf(feed.counts[i])}</span>
                </div>
              ))}
              {!stays.length && !journey.isLoading && <div className="pointer-events-none absolute left-2 text-[11px] text-faint" style={{ top: AXIS_H + GAP + 4 }}>Journey data unavailable</div>}
              <div ref={tipRef} className="pointer-events-none absolute z-10 w-max max-w-[220px] -translate-x-1/2 -translate-y-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs opacity-0 shadow-xl transition-opacity">
                <div className="line-clamp-2 font-medium text-ink" /><div className="text-muted" /><div className="text-[10px] uppercase tracking-wider text-faint" />
              </div>
              {loading && <div className="absolute inset-0 grid place-items-center"><Loading label="Gathering thirty-one years…" /></div>}
            </div>

            <div className="relative mt-2" style={{ height: OV_H }}>
              <canvas ref={ovRef} className="absolute inset-0 block size-full" aria-hidden />
              <svg className="absolute inset-0 size-full overflow-visible" role="slider" aria-label="Selected period" aria-valuemin={1947} aria-valuemax={1977} aria-valuenow={new Date((range[0] + range[1]) / 2).getUTCFullYear()} aria-valuetext={fmtRange(msToIso(range[0]), msToIso(range[1] - DAY))}><g ref={brushGRef} /></svg>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-faint">
              <span>Scroll to zoom · drag to pan · drag the brush to pick a period · click a bar to zoom, a dot to read</span>
              <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-5 rounded-sm bg-lectures/60" /><span className="inline-block h-2 w-3 rounded-sm bg-verses/60" /><span className="inline-block h-2 w-4 rounded-sm bg-letters/60" />top strip: where he was</span>
            </div>
          </div>

          <section className="mt-8" aria-label="Items in the selected period">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="mr-2 font-display text-2xl font-semibold text-ink"><span className="tabular-nums">{nf(feed.list.length)}</span> <span className="text-muted">in view</span></h2>
              {LANES.map((l, i) => (
                <Toggle key={l.key} on={enabled[i]} color={`var(${l.cssVar})`} onClick={() => setEnabled((p) => p.map((v, j) => (j === i ? !v : v)))} title={`Show or hide ${l.label.toLowerCase()}`}>
                  {l.label} <span className="tabular-nums text-faint">{nf(feed.counts[i])}</span>
                </Toggle>
              ))}
              {!enabled.every(Boolean) && <button type="button" className="text-xs text-accent hover:underline" onClick={() => setEnabled(LANES.map(() => true))}>Show all</button>}
            </div>
            {loading ? <Loading /> : feed.list.length === 0 ? (
              <Empty>Nothing recorded in this period{lensFilter.active ? " inside the time lens" : ""}{enabled.every(Boolean) ? "" : " for the selected types"}. <button type="button" className="text-accent underline" onClick={jumpNearest}>Jump to the nearest items</button></Empty>
            ) : (
              <div className="card p-1.5">
                <VirtualList items={feed.list} height="70vh" estimate={66} resetKey={`${Math.round(range[0] / DAY)}-${lanesKey}`}
                  getKey={(it) => (it.lec ? it.lec.id : it.let!.id)}
                  render={(it) => (it.lec ? <TalkRow l={it.lec} /> : <LetterRow l={it.let!} />)} />
              </div>
            )}
          </section>
        </>
      )}
    </Page>
  );
}
export type { LaneKey, ThemeColors };
export { LANE_INDEX };
