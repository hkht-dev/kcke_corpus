import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";
import ConstellationRedirect from "./ConstellationPage";

// Every page is its own chunk: d3, d3-sankey and the canvas code only load when a visualisation is opened.
const Hub = lazy(() => import("./ExploreHub"));
const Atlas = lazy(() => import("./AtlasPage"));
const Heat = lazy(() => import("./HeatPage"));
const Trends = lazy(() => import("./TrendsPage"));
const Flows = lazy(() => import("./FlowsPage"));
const Words = lazy(() => import("./WordsPage"));

// While a page's code loads, the placeholder is as wide as the page and as tall as the screen: the footer stays below
// it instead of showing first and then being pushed away (the pattern of lectures/routes.tsx).
const lazyPage = (el: ReactNode) => <Suspense fallback={<Page wide><div className="min-h-dvh"><Loading label="Preparing the picture…" /></div></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/explore", element: lazyPage(<Hub />) },
  { path: "/explore/atlas", element: lazyPage(<Atlas />) },
  { path: "/explore/heat", element: lazyPage(<Heat />) },
  { path: "/explore/trends", element: lazyPage(<Trends />) },
  { path: "/explore/flows", element: lazyPage(<Flows />) },
  // one constellation for the whole site: old links lead to /constellation (see ConstellationPage.tsx)
  { path: "/explore/constellation/:id?", element: <ConstellationRedirect /> },
  { path: "/explore/words", element: lazyPage(<Words />) },
];
