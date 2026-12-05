import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const HighlightsPage = lazy(() => import("./HighlightsPage"));

export const routes: RouteObject[] = [
  { path: "/me/highlights", element: <Suspense fallback={<Page><Loading /></Page>}><HighlightsPage /></Suspense> },
];
