import { useEffect, useLayoutEffect } from "react";
import { useLocation, useNavigationType, type Location } from "react-router-dom";

/**
 * Back and Forward put the reader back at the place they left — the row of a list, the paragraph of a page — also
 * when the page has to load again (after a reload, or when a phone has reloaded the tab in the background).
 *
 * The router (<ScrollRestoration> in Layout) restores the pixel offset once, at once. Two things undo that:
 *  · after a reload the page is still its short loading placeholder: the browser can scroll only as far as the page is
 *    tall — into the footer — and the place is lost (A13-03);
 *  · a long window-virtualised list (talks, letters, the catalogues) measures its rows afresh after a return and moves
 *    them by a few rows, sometimes off the screen (design-css's request on A9a-01).
 * So, per history entry, the place is kept here too: the offset and the first link on screen with where it stood. After
 * Back or Forward that link is put back where it stood (or, until it is there, the offset is applied again as soon as
 * the page is tall enough) — repeated while the page settles, for a few seconds, and never once the reader scrolls,
 * taps, clicks or presses a key. Kept in sessionStorage at `pagehide`, so that it outlives a reload of the tab.
 *
 * Pages that put the reader back themselves are left to them: a talk, a chapter, a book chapter
 * (features/lectures/position.ts and the reader's own "resume").
 */
const OWN_PLACE = /^\/(lectures\/[^/]+|read\/[^/]+\/[^/]+|books\/[^/]+\/[^/]+)/;
const STORE = "vani-places";
const KEEP = 80;

interface Place { y: number; href?: string; top?: number }

/** The key the router's <ScrollRestoration> uses too (Layout): the history entry's own key. */
export const placeKey = (l: Pick<Location, "key" | "pathname" | "search">) => (l.key === "default" ? l.pathname + l.search : l.key);

const places = new Map<string, Place>();
if (typeof window !== "undefined") {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(STORE) ?? "[]");
    if (Array.isArray(kept)) for (const [k, p] of kept) if (typeof k === "string" && typeof p?.y === "number") places.set(k, p);
  } catch { /* nothing kept, or storage off: the router's own offset still applies */ }
}
function persist() {
  try { sessionStorage.setItem(STORE, JSON.stringify([...places].slice(-KEEP))); } catch { /* storage full or off */ }
}

/** A link inside something that does not scroll with the page (a sticky bar, a fixed panel, the shell). */
const MOVES_ALONE = '[class~="sticky"], [class*=":sticky"], [class~="fixed"], [class*=":fixed"], [data-shell], [aria-modal]';
const links = () => document.querySelectorAll<HTMLAnchorElement>("#content main a[href]");
function headerBottom() {
  const r = document.querySelector('[data-shell="header"]')?.getBoundingClientRect();
  return r ? Math.max(0, r.bottom) : 0;
}

/** The first link that stands on the screen, below the header. */
function firstLink(): { href: string; top: number } | null {
  const below = headerBottom() + 8, end = window.innerHeight - 40;
  for (const a of links()) {
    const r = a.getBoundingClientRect();
    if (r.height > 0 && r.top >= below && r.top < end && !a.closest(MOVES_ALONE)) return { href: a.getAttribute("href")!, top: r.top };
  }
  return null;
}

/** The link with that address nearest to where it stood — if it is near enough to be the one that was left (a list
 *  that measures its rows afresh moves them by a few rows, not by screens; a link that far off is another copy). */
function sameLink(p: Place): HTMLAnchorElement | null {
  let best: HTMLAnchorElement | null = null, off = Infinity;
  for (const a of links()) {
    if (a.getAttribute("href") !== p.href || a.closest(MOVES_ALONE)) continue;
    const r = a.getBoundingClientRect();
    if (r.height <= 0) continue;
    const d = Math.abs(r.top + window.scrollY - (p.top! + p.y));
    if (d < off) { off = d; best = a; }
  }
  return off <= Math.max(1200, window.innerHeight * 2) ? best : null;
}

export function useKeepPlace(): void {
  const loc = useLocation();
  const how = useNavigationType();
  const key = placeKey(loc);

  // Where the reader is: noted when the scrolling rests, at a click (the moment a link is followed: that link is the one
  // to find again) and when the tab goes.
  useEffect(() => {
    let t = 0, clicked = -Infinity;
    const note = (e?: Event) => {
      window.clearTimeout(t);
      if (e?.type === "click") clicked = performance.now();
      const a = e?.type === "click" && e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("#content main a[href]") : null;
      const r = a && !a.closest(MOVES_ALONE) ? a.getBoundingClientRect() : null;
      const l = r && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight ? { href: a!.getAttribute("href")!, top: r.top } : firstLink();
      places.delete(key);                            // most recent last: the oldest go first when the store is trimmed
      places.set(key, l ? { y: Math.round(window.scrollY), ...l } : { y: Math.round(window.scrollY) });
    };
    // (not in the moments after a click: the next page's code may still be on its way, and the link followed is the place)
    const rest = () => { window.clearTimeout(t); if (performance.now() - clicked > 1500) t = window.setTimeout(note, 150); };
    const leave = () => { note(); persist(); };
    window.addEventListener("scroll", rest, { passive: true });
    document.addEventListener("click", note, true);
    window.addEventListener("pagehide", leave);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("scroll", rest);
      document.removeEventListener("click", note, true);
      window.removeEventListener("pagehide", leave);
    };
  }, [key]);

  // Back or Forward: put the place back while the page settles.
  useLayoutEffect(() => {
    if (how !== "POP" || OWN_PLACE.test(loc.pathname)) return;
    const want = places.get(key);
    if (!want || (want.y <= 0 && !want.href)) return;
    const root = document.documentElement;
    const events = ["wheel", "touchstart", "keydown", "mousedown"] as const;
    let live = true, quiet = 0, height = -1, tick = 0, tall = false;
    /** One correction; true when the place is where it was left. */
    const settle = (): boolean => {
      if (!live) return false;
      const a = want.href ? sameLink(want) : null;
      if (!tall && (a || root.scrollHeight - window.innerHeight >= want.y - 1)) {
        // the page has arrived: from now on ten seconds to settle (until then it may take long to load, on a slow line or
        // a busy phone: up to two minutes, as long as the reader does nothing — any scroll, tap or key ends the wait)
        tall = true;
        window.clearTimeout(giveUp);
        giveUp = window.setTimeout(() => stop(), 10_000);
      }
      if (a) {
        const d = a.getBoundingClientRect().top - want.top!;
        if (Math.abs(d) <= 1) return true;
        window.scrollBy({ top: d, behavior: "instant" });
      } else if (root.scrollHeight - window.innerHeight >= want.y - 1) {
        if (Math.abs(window.scrollY - want.y) <= 1) return !want.href;
        window.scrollTo({ top: want.y, behavior: "instant" });
      }
      return false;
    };
    // Settled once the place is right and the page has kept its height for about 1.5 s (parts of a page that arrive
    // late, and the browser's own scroll anchoring after them, can still move the window until then).
    const loop = () => {
      const ok = settle(), h = root.scrollHeight;
      quiet = h === height ? quiet + 1 : 0;
      height = h;
      if (ok && quiet >= 12) stop(); else if (live) tick = window.setTimeout(loop, 120);
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { settle(); }) : null;
    let giveUp = window.setTimeout(() => stop(), 120_000);
    function stop() {
      if (!live) return;
      live = false;
      ro?.disconnect();
      window.clearTimeout(tick);
      window.clearTimeout(giveUp);
      for (const e of events) window.removeEventListener(e, stop);
    }
    for (const e of events) window.addEventListener(e, stop, { passive: true });
    ro?.observe(document.getElementById("content") ?? document.body);
    tick = window.setTimeout(loop, 40);                // after the router's own restore of this frame
    return stop;
    // once per history entry: the place belongs to this entry
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
