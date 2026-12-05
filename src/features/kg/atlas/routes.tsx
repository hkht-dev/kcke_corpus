import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// Each page is its own chunk: the canvas, d3 and the charts load only when a knowledge page is opened.
const Hub = lazy(() => import("./HubPage"));
const Galaxy = lazy(() => import("./GalaxyPage"));
const Concept = lazy(() => import("./ConceptPage"));
const Domain = lazy(() => import("./DomainPage"));
const Review = lazy(() => import("./ReviewPage"));

const page = (el: ReactNode, label = "Opening the map of ideas…") => <Suspense fallback={<Page wide><Loading label={label} /></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/knowledge", element: page(<Hub />) },
  { path: "/knowledge/atlas", element: page(<Galaxy />, "Charting the concepts…") },
  { path: "/knowledge/concept/:id", element: page(<Concept />) },
  { path: "/knowledge/domain/:slug", element: page(<Domain />) },
  { path: "/knowledge/review", element: page(<Review />) },
];
