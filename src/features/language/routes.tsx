import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { PageSkeleton } from "@/features/reader/skeleton";

const Dictionary = lazy(() => import("./Dictionary"));
const WordPage = lazy(() => import("./WordPage"));
const Slokas = lazy(() => import("./Slokas"));
const s = (el: ReactNode) => <Suspense fallback={<PageSkeleton />}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/dictionary", element: s(<Dictionary />) },
  { path: "/dictionary/:word", element: s(<WordPage />) },
  { path: "/slokas", element: s(<Slokas />) },
];
