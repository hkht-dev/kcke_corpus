import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

const GalleryPage = lazy(() => import("./GalleryPage"));
const JourneyPage = lazy(() => import("./JourneyPage"));

export const routes: RouteObject[] = [
  { path: "/journeys", element: <Suspense fallback={<Loading />}><GalleryPage /></Suspense> },
  { path: "/journeys/:slug", element: <Suspense fallback={<Loading />}><JourneyPage /></Suspense> },
];
