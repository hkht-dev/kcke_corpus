import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigation } from "react-router-dom";

/** Reading pages that draw their own progress bar under the header: there the global bar only signals route changes. */
const OWN_PROGRESS = /^\/(lectures\/[^/]+|books\/[^/]+\/[^/]+)/;
const lessMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The 2px line on the top edge of the viewport.
 * · while a route is loading / just changed: a light sweeps across (not for readers who asked for less motion);
 * · on long pages: how far down the reader is (scroll progress), drawn from a passive scroll listener, one frame at a time.
 */
export function TopProgress() {
  const { key, pathname } = useLocation();
  const busy = useNavigation().state !== "idle";
  const [reduce] = useState(lessMotion);
  const [long, setLong] = useState(false);
  const first = useRef(true);
  const [sweep, setSweep] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  // a page counts as long when there is more than ~1.5 screens to scroll
  useEffect(() => {
    const measure = () => setLong(document.documentElement.scrollHeight > window.innerHeight * 2.5);
    measure();
    const ro = new ResizeObserver(measure); ro.observe(document.body);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSweep(key);
    const t = window.setTimeout(() => setSweep(null), 900);
    return () => window.clearTimeout(t);
  }, [key]);

  const showScroll = long && !OWN_PROGRESS.test(pathname);
  useEffect(() => {
    if (!showScroll) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const el = bar.current; if (!el) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.transform = `scaleX(${p})`;
      el.style.opacity = p < 0.015 ? String(p / 0.015) : "1";
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, [showScroll]);

  return (
    <div data-shell="progress" aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden">
      {showScroll && <div ref={bar} className="absolute inset-0 origin-left bg-[image:var(--grad-aurora)] opacity-0 transition-transform duration-100 ease-out" style={{ transform: "scaleX(0)" }} />}
      {!reduce && (busy || sweep) && (
        <div key={busy ? "busy" : sweep} className="absolute inset-y-0 left-0 w-full bg-[linear-gradient(90deg,transparent,var(--accent)_45%,var(--aurora-rose)_70%,transparent)]"
          style={{ animation: `route-sweep ${busy ? "1.1s" : "0.8s"} cubic-bezier(0.4,0,0.2,1) ${busy ? "infinite" : "1"} both` }} />
      )}
    </div>
  );
}
