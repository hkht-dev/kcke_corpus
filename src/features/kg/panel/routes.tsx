import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

// The full knowledge view pulls in d3-force for its concept map — keep it out of the main bundle.
const UnitPage = lazy(() => import("./UnitPage"));
const Preview = lazy(() => import("./_Preview")); // TEMP

export const routes: RouteObject[] = [
  { path: "/knowledge/unit/:kind/:id", element: <Suspense fallback={<Loading />}><UnitPage /></Suspense> },
  { path: "/knowledge/_panel-preview", element: <Suspense fallback={<Loading />}><Preview /></Suspense> }, // TEMP
];
