/* WebGL globe (globe.gl + three). Lazy-loaded by GlobePage. No external textures: the earth is drawn from
   the bundled world-atlas polygons with theme-aware colours. Place names are HTML labels, so they are set in the
   site's own type and keep their diacritics.
   The globe opens facing `focus` when the page already has one (a place named in the address), and turns to every
   later one. The selected place always wears its name. The globe's own layers (canvas, labels, hover label) are one
   stacking context: the hover label lies above the place names, and the texts the page lays over the stage above both. */
import { useEffect, useRef } from "react";
// globe.gl without the WebGPU renderer, TSL and the h3 hexagon library, none of which this globe uses (finding A9c-07):
// about half of the globe's script. Made by scripts/vendor/globe_gl.mjs; run it again when globe.gl is upgraded.
import Globe, { type GlobeInstance } from "./vendor/globe-gl.js";
import { MeshBasicMaterial, MeshPhongMaterial } from "three";
import { interpolateRgb } from "d3";
import { alpha, canRender3D, type ThemeColors, type World } from "./shared";

export interface GPoint { slug: string; name: string; lat: number; lng: number; weight: number; visited: boolean; /** second line of the hover label, e.g. "214 talks & letters"; "" for none */ note: string }
export interface GArc { key: string; a: { lat: number; lng: number }; b: { lat: number; lng: number }; hot: boolean }
export interface Globe3DProps {
  world: World; points: GPoint[]; arcs: GArc[];
  current: { lat: number; lng: number; name: string } | null;
  /** where to look: `n` changes with every new request; `ms` is the time the turn may take (1000 when not given) */
  focus: { lat: number; lng: number; altitude?: number; n: number; ms?: number } | null;
  activeSlug: string | null; colors: ThemeColors; width: number; height: number;
  onSelect: (slug: string) => void; onFail?: () => void;
  /** called once the globe has drawn a frame at the size it was given (the page shows its light stand-in until then) */
  onReady?: () => void;
}
type Tag = { kind: "here" | "name"; slug: string; lat: number; lng: number; name: string; size: number; active?: boolean };
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch);
const NAMES = 26;      // at most this many places are named at once; every place is named on hover and in the panel beside the globe

export default function Globe3D({ world, points, arcs, current, focus, activeSlug, colors, width, height, onSelect, onFail, onReady }: Globe3DProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const gRef = useRef<GlobeInstance | null>(null);
  const cb = useRef({ onSelect, onFail, onReady }); cb.current = { onSelect, onFail, onReady };
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const data = useRef({ points, current, activeSlug, focus, width, height }); data.current = { points, current, activeSlug, focus, width, height };
  const tags = useRef({ pool: new Map<string, Tag>(), here: null as Tag | null, shown: "", timer: 0 });
  const openedOn = useRef(0);      // the `n` of the focus the globe opened on: it is there already

  /* Which places to name: the selected place first — it is named even where another name is close — then the largest,
     each only where its label has room on screen right now (and is not at the very edge of the globe). Labels already
     showing keep their turn, so the set stays calm while the globe turns. */
  const relabel = () => {
    const g = gRef.current; if (!g) return;
    const { points, current, activeSlug: chosen, width: W, height: H } = data.current; const T = tags.current;
    const pov = g.pointOfView(); const rad = Math.PI / 180;
    const horizon = Math.acos(1 / (1 + Math.max(0.05, pov.altitude))) * 0.88;
    const front = (lat: number, lng: number) => Math.acos(Math.max(-1, Math.min(1, Math.sin(pov.lat * rad) * Math.sin(lat * rad) + Math.cos(pov.lat * rad) * Math.cos(lat * rad) * Math.cos((lng - pov.lng) * rad)))) < horizon;
    const max = points.reduce((m, p) => Math.max(m, p.weight), 1);
    const boxes: [number, number, number, number][] = []; const names: Tag[] = [];
    if (current) { const c = g.getScreenCoords(current.lat, current.lng, 0.04); const hw = current.name.length * 3.7 + 14; if (c) boxes.push([c.x - hw, c.y - 40, c.x + hw, c.y - 6]); }
    const was = new Set(T.shown.split("#")[0].split("|").map((k) => k.split(":")[0]));
    for (const p of [...points].sort((a, b) => +(b.slug === chosen) - +(a.slug === chosen) || +was.has(b.slug) - +was.has(a.slug) || b.weight - a.weight)) {
      if (names.length >= NAMES) break;
      if (p.name === current?.name || !front(p.lat, p.lng)) continue;      // the place he is in wears its own tag
      const active = p.slug === chosen;
      const size = active ? 14 : Math.round(11.5 + 2.5 * Math.sqrt(p.weight / max));      // 12 to 14 px: never under 12 (R12)
      const c = g.getScreenCoords(p.lat, p.lng, 0.012); if (!c) continue;
      const box: [number, number, number, number] = [c.x - 4, c.y - size * 0.75, c.x + 14 + p.name.length * size * (active ? 0.66 : 0.6), c.y + size * 0.75];
      if (box[0] < 0 || box[2] > W || box[1] < 0 || box[3] > H || (!active && boxes.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1]))) continue;
      boxes.push(box);
      let t = T.pool.get(p.slug);
      if (!t || t.size !== size || t.name !== p.name || !!t.active !== active) T.pool.set(p.slug, (t = { kind: "name", slug: p.slug, lat: p.lat, lng: p.lng, name: p.name, size, active }));
      names.push(t);
    }
    if (!current) T.here = null;
    else if (!T.here || T.here.name !== current.name || T.here.lat !== current.lat || T.here.lng !== current.lng) T.here = { kind: "here", slug: "@here", lat: current.lat, lng: current.lng, name: current.name, size: 12 };
    const full = `${names.map((t) => `${t.slug}:${t.size}${t.active ? "*" : ""}`).sort().join("|")}#${T.here?.name ?? ""}`;
    if (full === T.shown) return;      // nothing to change: the globe keeps its label elements
    T.shown = full;
    g.htmlElementsData(T.here ? [...names, T.here] : names);
  };
  const relabelSoon = () => { const T = tags.current; if (!T.timer) T.timer = window.setTimeout(() => { T.timer = 0; relabel(); }, 220); };

  useEffect(() => {
    const el = elRef.current; if (!el) return;
    // ask first: a renderer that cannot get its context throws, and logs the failure, before anyone can catch it quietly
    if (!canRender3D()) { cb.current.onFail?.(); return; }
    let g: GlobeInstance;
    try { g = new Globe(el, { animateIn: false, waitForGlobeReady: false, rendererConfig: { antialias: true, alpha: true, powerPreference: "high-performance" } }); }
    catch { cb.current.onFail?.(); return; }
    gRef.current = g;
    // the renderer starts at the window's size: give it the container's before anything is shown
    if (data.current.width > 0 && data.current.height > 0) g.width(data.current.width).height(data.current.height);
    // ready = the first build (land, points, arcs) is done and two frames have been drawn at that size
    let raf = 0; const readyTimer = window.setTimeout(() => { raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => cb.current.onReady?.()); }); }, 60);
    g.backgroundColor("rgba(0,0,0,0)").showGlobe(true).showAtmosphere(true).atmosphereAltitude(0.17).showGraticules(true)
      .polygonsTransitionDuration(0).polygonAltitude(0.007)
      .pointLat("lat").pointLng("lng").pointsMerge(false).pointResolution(14).pointsTransitionDuration(500)
      .arcStartLat((d) => (d as GArc).a.lat).arcStartLng((d) => (d as GArc).a.lng).arcEndLat((d) => (d as GArc).b.lat).arcEndLng((d) => (d as GArc).b.lng)
      .arcAltitudeAutoScale(0.42).arcsTransitionDuration(0)
      .arcDashLength((d) => ((d as GArc).hot ? 0.45 : 1)).arcDashGap((d) => ((d as GArc).hot ? 0.18 : 0)).arcDashAnimateTime((d) => ((d as GArc).hot && !reduced ? 1500 : 0))
      .arcStroke((d) => ((d as GArc).hot ? 0.62 : 0.2))
      .ringLat("lat").ringLng("lng").ringAltitude(0.012).ringMaxRadius(4.5).ringPropagationSpeed(2.4).ringRepeatPeriod(reduced ? 0 : 850)
      .htmlLat("lat").htmlLng("lng").htmlAltitude((d) => ((d as Tag).kind === "here" ? 0.04 : 0.012)).htmlTransitionDuration(0)
      .htmlElement((d) => {
        // the renderer owns the outer element's transform (it pins its centre to the place), so the tag is an inner element with its own offset
        const t = d as Tag; const pin = document.createElement("div"); const n = document.createElement("span");
        pin.style.cssText = "width:0;height:0;pointer-events:none";
        n.style.cssText = t.kind === "here"
          ? "position:absolute;left:0;bottom:12px;transform:translateX(-50%);white-space:nowrap;padding:3px 10px;border-radius:999px;font:600 12px 'Vani Diacritics Sans','Inter Variable',system-ui,sans-serif;background:var(--ink);color:var(--bg);box-shadow:0 4px 18px rgba(0,0,0,.35)"
          : `position:absolute;left:8px;top:0;transform:translateY(-50%);white-space:nowrap;font:${t.active ? 700 : 500} ${t.size}px 'Vani Diacritics Sans','Inter Variable',system-ui,sans-serif;color:var(--ink);text-shadow:0 0 3px var(--bg),0 0 3px var(--bg),0 0 6px var(--bg)`;
        n.textContent = t.name; pin.appendChild(n); return pin;
      })
      .pointLabel((d) => { const p = d as GPoint; return `<div style="background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:6px 10px;font:500 12px 'Vani Diacritics Sans','Inter Variable',system-ui,sans-serif"><b>${esc(p.name)}</b>${p.note ? `<br/><span style="color:var(--muted)">${esc(p.note)}</span>` : ""}</div>`; })
      .onPointClick((d) => cb.current.onSelect((d as GPoint).slug))
      .onZoom(() => relabelSoon());
    const controls = g.controls();
    controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.5; controls.enableDamping = true; controls.minDistance = 125; controls.maxDistance = 560;
    const stop = () => { controls.autoRotate = false; };
    el.addEventListener("pointerdown", stop); el.addEventListener("wheel", stop, { passive: true }); el.addEventListener("touchstart", stop, { passive: true }); el.addEventListener("keydown", stop);
    const settle = window.setTimeout(stop, 5000);     // movement that starts by itself stops within 5 s (WCAG 2.2.2; finding A9b-26)
    // a place asked for before the globe arrived (the address names it) is what the globe opens on: no swing from India
    const f0 = data.current.focus;
    if (f0) { controls.autoRotate = false; openedOn.current = f0.n; }
    g.pointOfView(f0 ? { lat: f0.lat, lng: f0.lng, altitude: f0.altitude ?? 1.7 } : { lat: 22, lng: 58, altitude: 2.2 }, 0);
    return () => {
      el.removeEventListener("pointerdown", stop); el.removeEventListener("wheel", stop); el.removeEventListener("touchstart", stop); el.removeEventListener("keydown", stop);
      window.clearTimeout(tags.current.timer); tags.current.timer = 0; window.clearTimeout(readyTimer); window.clearTimeout(settle); cancelAnimationFrame(raf);
      try { g.pauseAnimation(); g._destructor(); } catch { /* already gone */ }
      el.replaceChildren(); gRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // theme + land
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    // dark: a lit sphere with a faint halo. Light and sepia: flat paper colours — sea in the surface colour, land a step
    // darker than the raised colour, no shading and no halo (on a light page both read as smudges).
    const land = interpolateRgb(colors.raised, colors.ink)(colors.dark ? 0.2 : 0.1);
    const mat = colors.dark ? new MeshPhongMaterial({ color: colors.surface, shininess: 6, specular: "#222" }) : new MeshBasicMaterial({ color: colors.surface });
    g.globeMaterial(mat).showAtmosphere(colors.dark).atmosphereColor(colors.accent)
      .polygonsData(world.features.filter((f) => f.properties?.name !== "Antarctica"))
      .polygonCapColor(() => land).polygonSideColor(() => alpha(colors.accent, 0.12)).polygonStrokeColor(() => alpha(colors.faint, 0.75));
    return () => mat.dispose();
  }, [world, colors]);

  // places
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    const max = points.reduce((m, p) => Math.max(m, p.weight), 1);
    g.pointsData(points)
      .pointAltitude((d) => 0.01 + 0.11 * ((d as GPoint).weight / max))      // a column's height is a length: linear in the count (R11)
      .pointRadius((d) => 0.2 + 0.62 * Math.sqrt((d as GPoint).weight / max))
      .pointColor((d) => { const p = d as GPoint; return p.slug === activeSlug ? colors.ink : p.visited ? colors.accent : alpha(colors.faint, 0.7); });
  }, [points, activeSlug, colors]);

  // the place he is in (rings + its tag), and the names of the largest places that have room
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    g.ringsData(current ? [current] : []).ringColor(() => (t: number) => alpha(colors.ink, Math.max(0, 1 - t)));
    relabel();
  }, [points, current, colors, activeSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  // route
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    g.arcsData(arcs).arcColor((d: object) => ((d as GArc).hot ? [colors.accent, colors.ink] : [alpha(colors.accent, 0.42), alpha(colors.accent, 0.42)]));
  }, [arcs, colors]);

  useEffect(() => {
    const g = gRef.current; if (!g || !focus || focus.n === openedOn.current) return;
    g.controls().autoRotate = false;
    g.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: focus.altitude ?? 1.7 }, reduced ? 0 : focus.ms ?? 1000);
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const g = gRef.current; if (g && width > 0 && height > 0) { g.width(width).height(height); relabelSoon(); } }, [width, height]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {/* the place names are stacked 1…n by the renderer (nearest on top): the hover label goes above all of them */}
      <style>{".float-tooltip-kap{background:transparent!important;padding:0!important;z-index:1000!important}"}</style>
      <div ref={elRef} className="isolate size-full cursor-grab active:cursor-grabbing" role="img" aria-label="Interactive globe of the places Śrīla Prabhupāda visited, with the journeys between them. The same places are listed in the panel beside it and on the places page." />
    </>
  );
}
