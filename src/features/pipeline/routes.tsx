/**
 * Routes of the stage 3 ↔ stage 4 feature. Mount in src/App.tsx:
 *   import { pipelineRoutes } from "./features/pipeline/routes";   …   children: [..., ...pipelineRoutes, { path: "*", … }]
 * A shortened address leads one level up, as the breadcrumbs do: /stage4 → /pipeline, /stage4/v → /pipeline/verses.
 */
import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, useParams, type RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";
import { S4_COLLECTION, isS4Kind, s4To } from "@/lib/stage4";

const PipelinePage = lazy(() => import("./PipelinePage"));
const Stage4ItemPage = lazy(() => import("./Stage4ItemPage"));

const page = (el: ReactNode) => <Suspense fallback={<Page><Loading /></Page>}>{el}</Suspense>;

/** /stage4/:kind without an id: the list of that kind's texts; an unknown kind gets the section's own "Unknown text" page. */
function KindOnly() {
  const { kind } = useParams();
  return isS4Kind(kind) ? <Navigate to={s4To.collection(S4_COLLECTION[kind])} replace /> : page(<Stage4ItemPage />);
}

export const pipelineRoutes: RouteObject[] = [
  { path: "/pipeline", element: page(<PipelinePage />) },
  { path: "/pipeline/:collection", element: page(<PipelinePage />) },
  { path: "/stage4", element: <Navigate to={s4To.dashboard()} replace /> },
  { path: "/stage4/:kind", element: <KindOnly /> },
  { path: "/stage4/:kind/:id", element: page(<Stage4ItemPage />) },
];
export const routes = pipelineRoutes;
