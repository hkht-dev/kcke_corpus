import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";
import { FACETS, loadPagefind, recordsOfKind, asKind, searchWords } from "./pagefind";
import { loadTable } from "./table";
import { planQuery } from "./deva";

/**
 * Started together with the page's own code instead of after it: the record table, Pagefind and — for a link that
 * carries words — the same word search the page makes (searchWords keeps it); for a link that lists a type of text
 * without words, that list. Like every page, this one is rendered only for a reader the access gate has let in, so
 * nothing here is fetched before that.
 */
function warmUp() {
  loadTable().catch(() => {});
  const sp = new URLSearchParams(window.location.search);
  const text = planQuery(sp.get("q") ?? "").primary.trim();
  if (text) { searchWords(text).catch(() => {}); return; }
  if (FACETS.some((f) => (sp.get(f) ?? "").trim())) {
    // a list without words has an instance of its own; the one for typing waits until the list is drawn (SearchPage),
    // so that the index is not fetched twice before the first rows (review finding A9c-05)
    for (const k of (sp.get("kind") ?? "").split(",").map(asKind)) if (k) recordsOfKind(k).catch(() => {});
    return;
  }
  loadPagefind().catch(() => {});
}

const SearchPage = lazy(() => {
  warmUp();
  return import("./SearchPage");
});

export const routes: RouteObject[] = [
  // the placeholder is as tall as the window, so the footer is out of sight until the page is there and nothing jumps
  { path: "/search", element: <Suspense fallback={<div className="min-h-dvh"><Loading label="Opening search…" /></div>}><SearchPage /></Suspense> },
];
