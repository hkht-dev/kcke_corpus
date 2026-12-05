import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const GalleryPage = lazy(() => import("./GalleryPage"));
const JourneyPage = lazy(() => import("./JourneyPage"));

export const routes: RouteObject[] = [
  { path: "/journeys", element: <Suspense fallback={<Page wide><Loading /></Page>}><GalleryPage /></Suspense> },
  { path: "/journeys/:slug", element: <Suspense fallback={<Page wide><Loading /></Page>}><JourneyPage /></Suspense> },
];
