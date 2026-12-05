import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { PageSkeleton } from "@/features/reader/skeleton";

const HighlightsPage = lazy(() => import("./HighlightsPage"));

export const routes: RouteObject[] = [
  { path: "/me/highlights", element: <Suspense fallback={<PageSkeleton />}><HighlightsPage /></Suspense> },
];
