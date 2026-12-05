import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

/**
 * /meaning — search by meaning. The page's code and the first files of the meaning index (≈ 3 MB compressed, see
 * docs/SEM_NOTES.md) start loading together; like every page this one renders only for a reader the access gate has let
 * in, so nothing is fetched before that.
 */
const SemPage = lazy(() => {
  const sp = new URLSearchParams(window.location.search);
  if (sp.get("q") || !sp.get("like")) import("./engine").then((e) => e.loadSearch()).catch(() => undefined);
  return import("./SemPage");
});

export const routes: RouteObject[] = [
  { path: "/meaning", element: <Suspense fallback={<div className="min-h-dvh"><Loading label="Opening search by meaning…" /></div>}><SemPage /></Suspense> },
];
