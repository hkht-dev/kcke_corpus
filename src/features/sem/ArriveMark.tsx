/**
 * Arriving on a passage — mounted once in the layout. When the address carries the passage's words (?hl=…, see
 * arrive.ts) the reading page scrolls to them and marks them; the mark stays while the words are in the address.
 * The page scrolls when the reader arrives by a link — not when coming back with Back or reloading (the page then
 * returns to where it was; the passage is still marked). Without ?hl= this component does nothing and loads nothing.
 */
import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { marksOf } from "./arrive";

let firstPage = true;

export function ArriveMark() {
  const loc = useLocation();
  const nav = useNavigationType();
  useEffect(() => {
    const first = firstPage;
    firstPage = false;
    const passages = marksOf(loc.search);
    if (!passages.length) return;
    const opened = (performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    const scroll = first ? opened === undefined || opened === "navigate" : nav !== "POP";
    let stop: (() => void) | null = null, gone = false;
    void import("./arriveRun").then((m) => { if (!gone) stop = m.arrive(passages, { scroll }).stop; }).catch(() => undefined);
    return () => { gone = true; stop?.(); };
    // the navigation type belongs to the location: it is read when the location changes, not watched on its own
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.pathname, loc.search]);
  return null;
}

export default ArriveMark;
