import { useContext, useLayoutEffect } from "react";
import { UNSAFE_DataRouterStateContext, useLocation, useNavigationType } from "react-router-dom";

/** Pages that put the reader back themselves (a talk, a chapter, a book chapter: features/lectures/position.ts and the
 *  reader's own "resume"): left to them. */
const OWN_PLACE = /^\/(lectures\/[^/]+|read\/[^/]+\/[^/]+|books\/[^/]+\/[^/]+)/;

/**
 * Back or Forward to a page whose data is no longer in memory — after a reload, or when a phone has reloaded the tab in
 * the background — puts the reader back at the place they left.
 *
 * The router (<ScrollRestoration>) restores the position at once, while the page is still its short loading placeholder:
 * the browser can scroll only as far as the page is tall, which is into the footer, and the place is lost (and saved
 * again, wrong). Here the router's own position for this history entry is applied again whenever the page grows
 * (#content watched) and is tall enough — for a few seconds, until the reader scrolls, taps, clicks or presses a key.
 * Nothing happens where the router could get there itself (the page was still in memory).
 */
export function useRestoreWhenTall(): void {
  const target = useContext(UNSAFE_DataRouterStateContext)?.restoreScrollPosition;
  const { key, pathname } = useLocation();
  const how = useNavigationType();
  useLayoutEffect(() => {
    if (how !== "POP" || typeof target !== "number" || target <= 0 || OWN_PLACE.test(pathname)) return;
    const root = document.documentElement;
    const reach = () => root.scrollHeight - window.innerHeight;
    if (Math.abs(window.scrollY - target) <= 2 && reach() >= target) return;
    let live = true;
    const events = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    const apply = () => { if (live && reach() >= target - 1 && Math.abs(window.scrollY - target) > 1) window.scrollTo(0, target); };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    const stop = () => {
      if (!live) return;
      live = false;
      ro?.disconnect();
      window.clearTimeout(timer);
      for (const e of events) window.removeEventListener(e, stop);
    };
    for (const e of events) window.addEventListener(e, stop, { passive: true });
    ro?.observe(document.getElementById("content") ?? document.body);
    const timer = window.setTimeout(stop, 8000);
    apply();
    return stop;
    // once per history entry: the position belongs to this entry
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
