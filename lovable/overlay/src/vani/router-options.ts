/**
 * Keeps TanStack Router and the react-router app (src/vani/VaniApp.tsx) from fighting over the URL.
 *
 * 1. Frozen client history. In the browser TanStack Router gets an in-memory history seeded with the URL of the
 *    page load. It therefore never patches window.history, never sees react-router's pushState / popstate, never
 *    re-matches (index <-> splat would remount the app), never resets scroll and never rewrites the address bar.
 *    After hydration it is a static shell; react-router owns navigation, back/forward and scrolling.
 *    Consequence: a page added later as a native TanStack route is reached by a full page load (plain <a href>),
 *    not by client-side navigation.
 *
 * 2. Raw query strings. TanStack parses ?a=1 into JSON-ish values and, on the server, REDIRECTS any request whose
 *    URL is not in its canonical form. Query strings belong to the react-router app (URLSearchParams, repeated
 *    keys, …), so they are passed through byte for byte.
 */
import { createMemoryHistory } from "@tanstack/react-router";

const RAW = "__qs";

export function vaniRouterOptions() {
  return {
    parseSearch: (searchStr: string): Record<string, string> => {
      const s = searchStr.startsWith("?") ? searchStr.slice(1) : searchStr;
      return s ? { [RAW]: s } : {};
    },
    stringifySearch: (search: Record<string, unknown>): string => {
      const raw = search[RAW];
      return typeof raw === "string" && raw ? `?${raw}` : "";
    },
    ...(typeof window !== "undefined"
      ? {
          history: createMemoryHistory({
            initialEntries: [window.location.pathname + window.location.search + window.location.hash],
          }),
        }
      : {}),
  };
}
