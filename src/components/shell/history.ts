import { useEffect, useRef, useState } from "react";

/**
 * Back closes an open layer (the phone's menu sheet) instead of leaving the page, as it does in an app.
 *
 * While the layer is open, an entry of its own sits on top of the page's in the browser history: the same address and
 * the router's own state, with a mark. Back takes that entry off — the layer closes and the reader stays where they
 * were. Closed in any other way (its button, Escape, the scrim), the layer takes its entry off again itself.
 * A link inside the layer must *replace* that entry while it is there (the hook returns true then): Back from the new
 * page then returns to the page below the layer, not to a copy of it.
 */
export function useBackCloses(open: boolean, close: () => void): boolean {
  const closeRef = useRef(close);
  closeRef.current = close;
  const [pushed, setPushed] = useState(false);
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const id = Math.random().toString(36).slice(2);
    const before: unknown = window.history.state;
    window.history.pushState({ ...(before && typeof before === "object" ? before : {}), vaniLayer: id }, "");
    setPushed(true);
    let popped = false;
    const onPop = () => { popped = true; setPushed(false); closeRef.current(); };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      setPushed(false);
      // still on top (nothing replaced it): take it off, so that the next Back leaves the page as it should
      const now: unknown = window.history.state;
      if (!popped && now && typeof now === "object" && (now as { vaniLayer?: string }).vaniLayer === id) window.history.back();
    };
  }, [open]);
  return pushed;
}
