import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

/**
 * /meaning — search by meaning. When the address carries a thought (?q=) the page's code and the first files of the
 * meaning index (≈ 3 MB compressed, see docs/SEM_NOTES.md) start loading together; otherwise the index is fetched from
 * the reader's first keystroke (SemPage), so that opening the page costs nothing. Like every page this one renders only
 * for a reader the access gate has let in, so nothing is fetched before that.
 * /meaning/map — the map of the passages by the words they share (MapPage).
 */
const SemPage = lazy(() => {
  if (new URLSearchParams(window.location.search).get("q")) import("./engine").then((e) => e.loadSearch()).catch(() => undefined);
  return import("./SemPage");
});

const MapPage = lazy(() => import("./MapPage"));

export const routes: RouteObject[] = [
  { path: "/meaning", element: <Suspense fallback={<div className="min-h-dvh"><Loading label="Opening search by meaning…" /></div>}><SemPage /></Suspense> },
  { path: "/meaning/map", element: <Suspense fallback={<div className="min-h-dvh"><Loading label="Opening the map…" /></div>}><MapPage /></Suspense> },
];
