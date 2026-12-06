import { useEffect } from "react";

/** Pages that are read from top to bottom: a talk, a letter, a chapter of scripture, a chapter of a book. */
const READING = /^\/((lectures|letters)\/[^/]+|read\/[^/]+\/[^/]+|books\/[^/]+\/[^/]+)\/?$/;
/** How far the reader scrolls one way before the frame follows (px), and the top part where it always shows. */
const STEP = 48, TOP = 120, END = 96;
/** Fields that bring up a phone's keyboard. */
const FIELD = 'input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"], input[type="password"], textarea, [contenteditable=""], [contenteditable="true"]';
const typingIn = (el: EventTarget | Element | null) => el instanceof Element && el.matches(FIELD) && !!el.closest("#content");

/**
 * Reading on a phone (below lg, where the tab bar shows): the header and the tab bar slide away while the reader scrolls
 * down a reading page, and come back on any scroll up, near the top and near the end of the page, and when focus goes
 * into them (keyboard). The text then has the whole screen but for the page's own sticky bar.
 * · `html.chrome-away` moves them (classes on the header and the tab bar), and `--header-h` is 0 meanwhile, so that a
 *   page's bar that sticks under the header (`top-[var(--header-h,3.5rem)]`) moves up with it.
 * · A phone held sideways (under 30rem high) has no tab bar at all on reading pages (`html.tabbar-off`, `--tabbar-h` 0):
 *   the header's menu holds the same links.
 * · On every page of a touch screen below lg, the tab bar also steps aside while a text field of the page has focus: the
 *   keyboard leaves little room, and the bar would sit over the field or the first results (A13-13, search's request).
 * Other pages, and every width from lg up, keep the frame where it is.
 */
export function useChromeAway(pathname: string): void {
  const reading = READING.test(pathname);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const html = document.documentElement;
    const narrow = window.matchMedia("(max-width: 1023.98px)");
    const short = window.matchMedia("(max-width: 1023.98px) and (max-height: 30rem)");
    const touch = window.matchMedia("(max-width: 1023.98px) and (pointer: coarse)");
    let away = false, typing = typingIn(document.activeElement), back = 0;
    const setAway = (v: boolean) => {
      if (v === away) return;
      away = v;
      html.classList.toggle("chrome-away", v);
      if (v) html.style.setProperty("--header-h", "0px"); else html.style.removeProperty("--header-h");
    };
    const tabbar = () => {
      const off = (reading && short.matches) || (typing && touch.matches);
      html.classList.toggle("tabbar-off", off);
      if (off) html.style.setProperty("--tabbar-h", "0px"); else html.style.removeProperty("--tabbar-h");
    };
    // the bar comes back a moment after the field lets go, unless focus returns to a field meanwhile (a tap on a box's
    // Clear button gives focus back to the box; Safari does not say where focus went): no flash of the bar in between
    const fieldIn = (e: FocusEvent) => { if (typingIn(e.target)) { clearTimeout(back); if (!typing) { typing = true; tabbar(); } } };
    const fieldOut = (e: FocusEvent) => {
      if (!typing || typingIn(e.relatedTarget)) return;
      clearTimeout(back);
      back = window.setTimeout(() => { if (!typingIn(document.activeElement)) { typing = false; tabbar(); } }, 200);
    };
    const offTabbar = () => {
      clearTimeout(back);
      short.removeEventListener("change", tabbar);
      document.removeEventListener("focusin", fieldIn);
      document.removeEventListener("focusout", fieldOut);
      html.classList.remove("tabbar-off");
      html.style.removeProperty("--tabbar-h");
    };
    tabbar();
    short.addEventListener("change", tabbar);
    document.addEventListener("focusin", fieldIn);
    document.addEventListener("focusout", fieldOut);
    if (!reading) return offTabbar;

    let lastY = window.scrollY, run = 0, raf = 0;
    const check = () => {
      raf = 0;
      const y = window.scrollY, dy = y - lastY;
      lastY = y;
      if (!narrow.matches) { run = 0; setAway(false); return; }
      if (dy === 0) return;
      if (dy > 0 !== run > 0) run = 0;
      run += dy;
      if (y < TOP || y + window.innerHeight >= html.scrollHeight - END) setAway(false);
      else if (run > STEP) setAway(true);
      else if (run < -STEP) setAway(false);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    const onFocus = (e: FocusEvent) => {
      const t = e.target as Element | null;
      if (t?.closest?.('[data-shell="header"], [data-shell="tabbar"]')) setAway(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("focusin", onFocus);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("focusin", onFocus);
      setAway(false);
      offTabbar();
    };
    // again on every page change: a new page starts with the frame in view, and a field that left with the old page
    // (without a focusout) no longer holds the tab bar away
  }, [reading, pathname]);
}
