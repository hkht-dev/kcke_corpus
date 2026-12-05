import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

// d3-force / d3-zoom canvas pages: loaded on demand
const NetworkPage = lazy(() => import("./NetworkPage"));
const ConstellationPage = lazy(() => import("./ConstellationPage"));

const wrap = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/people/network", element: wrap(<NetworkPage />) },
  { path: "/constellation", element: wrap(<ConstellationPage />) },
  { path: "/constellation/:kind/:id", element: wrap(<ConstellationPage />) },
];
