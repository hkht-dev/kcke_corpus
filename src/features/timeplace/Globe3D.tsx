/* WebGL globe (globe.gl + three). Lazy-loaded by GlobePage. No external textures: the earth is drawn from
   the bundled world-atlas polygons with theme-aware colours. */
import { useEffect, useRef } from "react";
import Globe, { type GlobeInstance } from "globe.gl";
import { MeshPhongMaterial } from "three";
import { interpolateRgb } from "d3";
import { TALKS_LETTERS, alpha, type ThemeColors, type World } from "./shared";

export interface GPoint { slug: string; name: string; lat: number; lng: number; weight: number; visited: boolean }
export interface GArc { key: string; a: { lat: number; lng: number }; b: { lat: number; lng: number }; hot: boolean }
export interface Globe3DProps {
  world: World; points: GPoint[]; arcs: GArc[];
  current: { lat: number; lng: number; name: string } | null;
  focus: { lat: number; lng: number; altitude?: number; n: number } | null;
  activeSlug: string | null; colors: ThemeColors; width: number; height: number;
  onSelect: (slug: string) => void; onFail?: () => void;
}
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? ch);

export default function Globe3D({ world, points, arcs, current, focus, activeSlug, colors, width, height, onSelect, onFail }: Globe3DProps) {
  const elRef = useRef<HTMLDivElement>(null);
  const gRef = useRef<GlobeInstance | null>(null);
  const cb = useRef({ onSelect, onFail }); cb.current = { onSelect, onFail };
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const el = elRef.current; if (!el) return;
    let g: GlobeInstance;
    try { g = new Globe(el, { animateIn: !reduced, waitForGlobeReady: false, rendererConfig: { antialias: true, alpha: true, powerPreference: "high-performance" } }); }
    catch (e) { console.warn("Globe unavailable", e); cb.current.onFail?.(); return; }
    gRef.current = g;
    g.backgroundColor("rgba(0,0,0,0)").showGlobe(true).showAtmosphere(true).atmosphereAltitude(0.17).showGraticules(true)
      .polygonsTransitionDuration(0).polygonAltitude(0.007)
      .pointLat("lat").pointLng("lng").pointsMerge(false).pointResolution(14).pointsTransitionDuration(500)
      .arcStartLat((d) => (d as GArc).a.lat).arcStartLng((d) => (d as GArc).a.lng).arcEndLat((d) => (d as GArc).b.lat).arcEndLng((d) => (d as GArc).b.lng)
      .arcAltitudeAutoScale(0.42).arcsTransitionDuration(0)
      .arcDashLength((d) => ((d as GArc).hot ? 0.45 : 1)).arcDashGap((d) => ((d as GArc).hot ? 0.18 : 0)).arcDashAnimateTime((d) => ((d as GArc).hot && !reduced ? 1500 : 0))
      .arcStroke((d) => ((d as GArc).hot ? 0.62 : 0.2))
      .ringLat("lat").ringLng("lng").ringAltitude(0.012).ringMaxRadius(4.5).ringPropagationSpeed(2.4).ringRepeatPeriod(reduced ? 0 : 850)
      .labelLat("lat").labelLng("lng").labelText((d) => plain((d as GPoint).name)).labelIncludeDot(true).labelDotRadius(0.1).labelDotOrientation(() => "right").labelAltitude(0.012).labelResolution(2).labelsTransitionDuration(0)
      .htmlLat("lat").htmlLng("lng").htmlAltitude(0.04)
      .htmlElement((d) => {
        const n = document.createElement("div");
        n.style.cssText = "pointer-events:none;transform:translate(-50%,-150%);white-space:nowrap;padding:3px 10px;border-radius:999px;font:600 12px 'Inter Variable',system-ui,sans-serif;background:var(--ink);color:var(--bg);box-shadow:0 4px 18px rgba(0,0,0,.35)";
        n.textContent = (d as { name: string }).name; return n;
      })
      .pointLabel((d) => { const p = d as GPoint; return `<div style="background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:6px 10px;font:500 12px 'Inter Variable',system-ui,sans-serif"><b>${esc(p.name)}</b><br/><span style="color:var(--muted)">${p.weight.toLocaleString("en-US")} ${esc(TALKS_LETTERS[p.weight === 1 ? 0 : 1])}</span></div>`; })
      .onPointClick((d) => cb.current.onSelect((d as GPoint).slug))
      .onLabelClick((d) => cb.current.onSelect((d as GPoint).slug));
    const controls = g.controls();
    controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.5; controls.enableDamping = true; controls.minDistance = 125; controls.maxDistance = 560;
    const stop = () => { controls.autoRotate = false; };
    el.addEventListener("pointerdown", stop); el.addEventListener("wheel", stop, { passive: true }); el.addEventListener("touchstart", stop, { passive: true }); el.addEventListener("keydown", stop);
    g.pointOfView({ lat: 22, lng: 58, altitude: 2.2 }, 0);
    return () => {
      el.removeEventListener("pointerdown", stop); el.removeEventListener("wheel", stop); el.removeEventListener("touchstart", stop); el.removeEventListener("keydown", stop);
      try { g.pauseAnimation(); g._destructor(); } catch { /* already gone */ }
      el.replaceChildren(); gRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // theme + land
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    const land = interpolateRgb(colors.raised, colors.ink)(colors.dark ? 0.2 : 0.16);
    const mat = new MeshPhongMaterial({ color: colors.dark ? colors.surface : colors.raised, shininess: 6, specular: colors.dark ? "#222" : "#111" });
    g.globeMaterial(mat).atmosphereColor(colors.accent)
      .polygonsData(world.features.filter((f) => f.properties?.name !== "Antarctica"))
      .polygonCapColor(() => land).polygonSideColor(() => alpha(colors.accent, 0.12)).polygonStrokeColor(() => alpha(colors.faint, 0.75));
    return () => mat.dispose();
  }, [world, colors]);

  // places
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    const max = points.reduce((m, p) => Math.max(m, p.weight), 1);
    g.pointsData(points)
      .pointAltitude((d) => 0.01 + 0.11 * Math.sqrt((d as GPoint).weight / max))
      .pointRadius((d) => 0.2 + 0.62 * Math.sqrt((d as GPoint).weight / max))
      .pointColor((d) => { const p = d as GPoint; return p.slug === activeSlug ? colors.ink : p.visited ? colors.accent : alpha(colors.faint, 0.7); });
    g.labelsData([...points].sort((a, b) => b.weight - a.weight).slice(0, 18).filter((p) => p.name !== current?.name)).labelSize((d) => 0.75 + 0.9 * Math.sqrt((d as GPoint).weight / max)).labelColor(() => alpha(colors.ink, 0.85));
  }, [points, activeSlug, colors, current?.name]);

  // route
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    g.arcsData(arcs).arcColor((d: object) => ((d as GArc).hot ? [colors.accent, colors.ink] : [alpha(colors.accent, 0.42), alpha(colors.accent, 0.42)]));
  }, [arcs, colors]);

  // current location
  useEffect(() => {
    const g = gRef.current; if (!g) return;
    g.ringsData(current ? [current] : []).ringColor(() => (t: number) => alpha(colors.ink, Math.max(0, 1 - t)));
    g.htmlElementsData(current ? [current] : []);
  }, [current, colors]);

  useEffect(() => {
    const g = gRef.current; if (!g || !focus) return;
    g.controls().autoRotate = false;
    g.pointOfView({ lat: focus.lat, lng: focus.lng, altitude: focus.altitude ?? 1.7 }, reduced ? 0 : 1000);
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const g = gRef.current; if (g && width > 0 && height > 0) g.width(width).height(height); }, [width, height]);

  return (
    <>
      <style>{".float-tooltip-kap{background:transparent!important;padding:0!important}"}</style>
      <div ref={elRef} className="size-full cursor-grab active:cursor-grabbing" role="img" aria-label="Interactive globe of the places Śrīla Prabhupāda visited. The same information is available in the panel and on the places page." />
    </>
  );
}
