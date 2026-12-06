import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const FIELD = "input, textarea, select, [contenteditable=''], [contenteditable='true']";
const heading = () => document.querySelector<HTMLElement>("#content main h1");

/**
 * Page changes are told to keyboard and screen-reader users (WCAG 2.4.3, 4.1.3):
 * · a new page (a link, the menu, the tab bar, the palette): focus moves to its h1, once the h1 is on screen, without
 *   scrolling — the next Tab goes on from the top of the page, and a screen reader reads the page's name;
 * · Back and Forward return to a place: focus is left alone (the page may be scrolled to where the reader was), and the
 *   page's name is said in a polite live region instead.
 * Nothing moves when only the query or the hash changes (filters, tabs, sections), when focus is already inside the new
 * page (a field that takes focus by itself), while the reader types in the page, or while a dialog is open.
 * Returns the text for the live region.
 */
export function usePageArrival(): string {
  const { pathname } = useLocation();
  const how = useNavigationType();
  const last = useRef(pathname);
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    if (how === "REPLACE") return;
    let tries = 0;
    let t = 0;
    const content = () => document.getElementById("content");
    const go = () => {
      const h = heading();
      // wait for the heading (a page draws it once its data is here), and for a closing dialog (the palette) to be gone
      if (!h || document.querySelector("[aria-modal='true']")) { if (++tries < 40) t = window.setTimeout(go, 100); return; }
      const name = (h.textContent ?? "").replace(/\s+/g, " ").trim();
      if (how === "POP") { setSaid(name); return; }
      const a = document.activeElement;
      if (a && a !== document.body && content()?.contains(a)) return;     // the page put focus somewhere itself, or the reader did
      if (a?.matches(FIELD) && !a.closest("header, [role='dialog']")) return;
      if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
    };
    setSaid("");
    t = window.setTimeout(go, 0);
    return () => window.clearTimeout(t);
  }, [pathname, how]);
  return said;
}
