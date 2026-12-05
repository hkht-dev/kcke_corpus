/**
 * A release replaces the code files. A tab that was opened before it fails on the next piece it loads lazily — a page,
 * a panel, a chart — because the file names it knows are gone. The cure is to load the page again; these helpers
 * recognise that failure and reload, once.
 *
 *   import { isStaleChunkError, reloadOnce } from "@/features/shell/stale";
 *   if (isStaleChunkError(error) && reloadOnce()) return <p>Updating to the latest version…</p>;
 *
 * The layout also listens for Vite's `vite:preloadError`, so most lazy pieces recover without any code of their own;
 * an error boundary only needs the two calls above to show a calm line instead of nothing while the reload is on its way.
 */
import { isTypingTarget } from "./dom";

const KEY = "vani-reloaded-at";
/** No second automatic reload within this time: if the first one did not help, the reader is shown a button instead. */
const GUARD_MS = 60_000;
let reloading = false;

/* What the browsers say when a code file is gone:
   Chrome, Edge   "Failed to fetch dynamically imported module: https://…/assets/Page-1a2b3c.js"
   Firefox        "error loading dynamically imported module: https://…"
   Safari         "Importing a module script failed."  ·  "'text/html' is not a valid JavaScript MIME type."
   Vite           "Unable to preload CSS for /assets/Page-1a2b3c.css"
   A plain "Failed to fetch" is NOT in the list: that is a data request that did not get through, and no reload cures it. */
const STALE = /dynamically imported module|Importing a module script failed|is not a valid JavaScript MIME type|Unable to preload CSS/i;

/** True when `err` is a lazily loaded code file that could not be fetched — the sign of a tab older than the release. */
export function isStaleChunkError(err: unknown): boolean {
  if (!err) return false;
  const text = typeof err === "string" ? err : `${(err as { name?: unknown }).name ?? ""} ${(err as { message?: unknown }).message ?? ""}`;
  return STALE.test(text);
}

/**
 * Load the page again — at most once a minute per tab (the time of the last automatic reload is kept in sessionStorage).
 * The address bar already shows the page the reader asked for, so that is the page that comes back.
 * Returns true when the reload is on its way, false when the guard refuses (a reload less than a minute ago did not
 * help, the browser is offline, or sessionStorage is not available, so a loop could not be noticed): show a Reload button then.
 */
export function reloadOnce(): boolean {
  if (reloading) return true;
  if (typeof window === "undefined" || navigator.onLine === false) return false;
  try {
    const last = Number(sessionStorage.getItem(KEY)) || 0;
    if (Date.now() - last < GUARD_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false;
  }
  reloading = true;
  window.location.reload();
  return true;
}

/** An automatic reload has been started in this page: whatever fails now is about to be replaced. */
export const isReloading = () => reloading;

let listening = false;
/**
 * Vite announces every failed lazy import (and its CSS) with a `vite:preloadError` event on window. Reload instead of
 * letting the piece fail — unless the reader is typing (a note or a query would be lost; the next page change reloads).
 * Called once, when the app starts (components/Layout).
 */
export function recoverFromStaleChunks() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("vite:preloadError", (e) => {
    // an import can also fail because the module itself throws: that is a defect, not an old tab, and it must surface
    if (!isStaleChunkError((e as Event & { payload?: unknown }).payload)) return;
    if (!isTypingTarget(document.activeElement) && reloadOnce()) e.preventDefault();
  });
}
