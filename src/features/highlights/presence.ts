/**
 * Way out for the floating bits of the highlights layer (toolbar, pop-up, toast), without an animation library
 * (finding A9c-09: framer-motion no longer loads on every page).
 *
 * The way in is CSS (`starting:` = @starting-style). For the way out the last value is kept for `ms` after it went
 * away, flagged `leaving`, so the element can fade (`data-[leaving]:opacity-0 …`) while it is `inert` and lets clicks
 * through. A new value shows at once. The reduced-motion rule of index.css makes the fade instant (it is still kept
 * for `ms`, invisible and inert).
 */
import { useEffect, useRef, useState } from "react";

export function useLeaving<T>(value: T | null, ms: number): { kept: T | null; leaving: boolean } {
  const last = useRef<T | null>(value);
  const [, bump] = useState(0);
  if (value !== null) last.current = value;
  const leaving = value === null && last.current !== null;
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => { last.current = null; bump((n) => n + 1); }, ms);
    return () => window.clearTimeout(t);
  }, [leaving, ms]);
  return { kept: value ?? last.current, leaving };
}
