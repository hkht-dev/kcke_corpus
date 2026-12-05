import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigation } from "react-router-dom";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";

/** Reading pages that draw their own progress bar under the header: there the global bar only signals route changes. */
const OWN_PROGRESS = /^\/(lectures\/[^/]+|books\/[^/]+\/[^/]+)/;

/**
 * The 2px line on the top edge of the viewport.
 * · while a route is loading / just changed: a light sweeps across;
 * · on long pages: how far down the reader is (scroll progress).
 */
export function TopProgress() {
  const { key, pathname } = useLocation();
  const busy = useNavigation().state !== "idle";
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const spring = useSpring(scrollYProgress, { stiffness: 240, damping: 36, restDelta: 0.001 });
  const opacity = useTransform(scrollYProgress, [0, 0.015, 1], [0, 1, 1]);
  const [long, setLong] = useState(false);
  const first = useRef(true);
  const [sweep, setSweep] = useState<string | null>(null);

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
  return (
    <div data-shell="progress" aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden">
      {showScroll && <motion.div className="absolute inset-0 origin-left bg-[image:var(--grad-aurora)]" style={{ scaleX: reduce ? scrollYProgress : spring, opacity }} />}
      {!reduce && (busy || sweep) && (
        <div key={busy ? "busy" : sweep} className="absolute inset-y-0 left-0 w-full bg-[linear-gradient(90deg,transparent,var(--accent)_45%,var(--aurora-rose)_70%,transparent)]"
          style={{ animation: `route-sweep ${busy ? "1.1s" : "0.8s"} cubic-bezier(0.4,0,0.2,1) ${busy ? "infinite" : "1"} both` }} />
      )}
    </div>
  );
}
