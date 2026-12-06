/* Motion of the home page without framer-motion (finding A9c-09). The landing page ships in the script every page loads
   first, so anything it imports is paid for on every page: framer-motion was ≈ 58 KB gzip of it. What the page did with
   it is small enough for CSS and a few lines here:
   - `Reveal`: a block fades in and rises 14 px when it first comes into view (as framer's `whileInView`, once, 60 px
     inside the bottom edge). Only for readers who have not asked for less motion: the hidden start is behind Tailwind's
     `motion-safe:`, so with "reduce motion" nothing is ever hidden or moved, and turning the setting on mid-page shows
     everything at once.
   - `useCountUp`: a figure counts up to its value; with less motion it is written at once.
   The hero's own entrance uses the `.rise-in` class of index.css (also only without the reduced-motion setting). */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type TransitionEvent } from "react";
import { cn } from "@/lib/cn";

const REDUCE = "(prefers-reduced-motion: reduce)";
export const prefersLessMotion = () => typeof window !== "undefined" && !!window.matchMedia?.(REDUCE).matches;

type Tag = "div" | "section" | "article" | "li";
interface RevealProps {
  as?: Tag;
  /** seconds before the block starts to appear once in view (a short stagger in a grid) */
  delay?: number;
  /** IntersectionObserver rootMargin: where "in view" begins (default 60 px inside the bottom edge) */
  margin?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  "aria-labelledby"?: string;
  "aria-label"?: string;
}

export function Reveal({ as: As = "div", delay = 0, margin = "0px 0px -60px 0px", className, style, children, ...aria }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return (
    <As
      ref={(el: HTMLElement | null) => { ref.current = el; }}
      {...aria}
      className={cn(
        "motion-safe:transition-[opacity,translate] motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]",
        !shown && "motion-safe:translate-y-3.5 motion-safe:opacity-0",
        className,
      )}
      // the stagger only for the entrance: afterwards no delay is left on the block
      style={shown && delay ? { ...style, transitionDelay: `${delay}s` } : style}
      onTransitionEnd={delay ? (e: TransitionEvent<HTMLElement>) => { if (e.target === e.currentTarget) e.currentTarget.style.transitionDelay = ""; } : undefined}
    >
      {children}
    </As>
  );
}

/** easeOutExpo, close to the cubic-bezier(0.16, 1, 0.3, 1) the page used */
const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/** Writes `value` into the returned element's text, counting up from 0 over `ms`; a dash while the value is unknown;
 *  the value at once for a reader who asked for less motion. The text is written directly (no re-render per frame). */
export function useCountUp<E extends HTMLElement>(value: number | undefined, format: (n: number) => string, ms = 1800) {
  const ref = useRef<E>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (value == null) { el.textContent = "—"; return; }
    if (prefersLessMotion() || typeof requestAnimationFrame === "undefined") { el.textContent = format(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      el.textContent = format(Math.round(value * ease(t)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); el.textContent = format(value); };
  }, [value, format, ms]);
  return ref;
}
