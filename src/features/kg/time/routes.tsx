import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// its own chunk: the charts load only when Themes over time is opened
const Time = lazy(() => import("./TimePage"));

export const routes: RouteObject[] = [
  { path: "/knowledge/time", element: <Suspense fallback={<Page wide><Loading label="Reading the years…" /></Page>}><Time /></Suspense> },
];
