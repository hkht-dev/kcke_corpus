import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// d3-heavy pages are split out of the main bundle.
const LettersExplorer = lazy(() => import("./LettersExplorer"));
const LetterPage = lazy(() => import("./LetterPage"));
const PeoplePage = lazy(() => import("./PeoplePage"));
const PersonPage = lazy(() => import("./PersonPage"));

// While a page's code loads, the placeholder is as wide as the page and as tall as the screen: the footer stays below
// it instead of showing and then being pushed down, and nothing moves sideways (layout shifts on every first visit).
const page = (el: ReactNode) => <Suspense fallback={<Page wide><div className="min-h-dvh"><Loading /></div></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/letters", element: page(<LettersExplorer />) },
  { path: "/letters/:id", element: page(<LetterPage />) },
  { path: "/people", element: page(<PeoplePage />) },
  { path: "/people/:slug", element: page(<PersonPage />) },
];
