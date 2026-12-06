import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const LecturesPage = lazy(() => import("./LecturesPage"));
const LecturePage = lazy(() => import("./LecturePage"));
const QaPage = lazy(() => import("./QaPage"));
// While a page's code loads, the placeholder is as wide as the page and as tall as the screen: the footer stays below
// it instead of showing and then being pushed down, and nothing moves sideways (layout shifts on every first visit).
const wrap = (el: ReactNode) => <Suspense fallback={<Page wide><div className="min-h-dvh"><Loading /></div></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/lectures", element: wrap(<LecturesPage />) },
  { path: "/lectures/:id", element: wrap(<LecturePage />) },
  { path: "/qa", element: wrap(<QaPage />) },
];
