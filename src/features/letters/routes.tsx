import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// d3-heavy pages are split out of the main bundle.
const LettersExplorer = lazy(() => import("./LettersExplorer"));
const LetterPage = lazy(() => import("./LetterPage"));
const PeoplePage = lazy(() => import("./PeoplePage"));
const PersonPage = lazy(() => import("./PersonPage"));

const page = (el: ReactNode) => <Suspense fallback={<Page><Loading /></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/letters", element: page(<LettersExplorer />) },
  { path: "/letters/:id", element: page(<LetterPage />) },
  { path: "/people", element: page(<PeoplePage />) },
  { path: "/people/:slug", element: page(<PersonPage />) },
];
