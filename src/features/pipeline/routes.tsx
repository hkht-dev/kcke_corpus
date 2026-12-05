/**
 * Routes of the stage 3 ↔ stage 4 feature. Mount in src/App.tsx:
 *   import { pipelineRoutes } from "./features/pipeline/routes";   …   children: [..., ...pipelineRoutes, { path: "*", … }]
 */
import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const PipelinePage = lazy(() => import("./PipelinePage"));
const Stage4ItemPage = lazy(() => import("./Stage4ItemPage"));

const page = (el: ReactNode) => <Suspense fallback={<Page><Loading /></Page>}>{el}</Suspense>;

export const pipelineRoutes: RouteObject[] = [
  { path: "/pipeline", element: page(<PipelinePage />) },
  { path: "/pipeline/:collection", element: page(<PipelinePage />) },
  { path: "/stage4/:kind/:id", element: page(<Stage4ItemPage />) },
];
export const routes = pipelineRoutes;
