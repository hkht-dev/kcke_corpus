import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";
import { FACETS, loadPagefind, pagefindSearch } from "./pagefind";
import { planQuery } from "./deva";

/**
 * Started together with the page's own code instead of after it: Pagefind and — for a link that carries a query — the
 * same first search the page makes for a list in best-match order (SearchPage: usePagefindSearch), which the page then
 * picks up on its way (pagefindSearch keeps it). Like every page, this one is rendered only for a reader the access gate
 * has let in, so nothing here is fetched before that.
 */
function warmUp() {
  loadPagefind().catch(() => {});
  const sp = new URLSearchParams(window.location.search);
  const q = sp.get("q") ?? "";
  const narrowed = FACETS.some((f) => f !== "kind" && (sp.get(f) ?? "").split(",").some((v) => v.trim()));
  if (narrowed || (sp.get("sort") ?? "relevance") !== "relevance") return;
  const text = planQuery(q).primary;
  if (text.trim()) pagefindSearch("fast", text).catch(() => {});
}

const SearchPage = lazy(() => {
  warmUp();
  return import("./SearchPage");
});

export const routes: RouteObject[] = [
  // the placeholder is as tall as the window, so the footer is out of sight until the page is there and nothing jumps
  { path: "/search", element: <Suspense fallback={<div className="min-h-dvh"><Loading label="Opening search…" /></div>}><SearchPage /></Suspense> },
];
