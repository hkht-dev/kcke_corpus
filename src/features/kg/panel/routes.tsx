import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// The full knowledge view pulls in d3-force for its concept map — keep it out of the main bundle.
const UnitPage = lazy(() => import("./UnitPage"));

// While the page's code loads, the placeholder is as wide as the page and as tall as the screen: the footer stays below
// it instead of showing and then being pushed down (a layout shift on every first visit — review finding A5b-18).
const holding = <Page wide><div className="min-h-dvh"><Loading /></div></Page>;

export const routes: RouteObject[] = [
  { path: "/knowledge/unit/:kind/:id", element: <Suspense fallback={holding}><UnitPage /></Suspense> },
];
