import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// Every page is its own chunk: d3, d3-sankey and the canvas code only load when a visualisation is opened.
const Hub = lazy(() => import("./ExploreHub"));
const Atlas = lazy(() => import("./AtlasPage"));
const Heat = lazy(() => import("./HeatPage"));
const Trends = lazy(() => import("./TrendsPage"));
const Flows = lazy(() => import("./FlowsPage"));
const Constellation = lazy(() => import("./ConstellationPage"));
const Words = lazy(() => import("./WordsPage"));

const lazyPage = (el: ReactNode) => <Suspense fallback={<Page wide><Loading label="Preparing the picture…" /></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/explore", element: lazyPage(<Hub />) },
  { path: "/explore/atlas", element: lazyPage(<Atlas />) },
  { path: "/explore/heat", element: lazyPage(<Heat />) },
  { path: "/explore/trends", element: lazyPage(<Trends />) },
  { path: "/explore/flows", element: lazyPage(<Flows />) },
  { path: "/explore/constellation/:id?", element: lazyPage(<Constellation />) },
  { path: "/explore/words", element: lazyPage(<Words />) },
];
