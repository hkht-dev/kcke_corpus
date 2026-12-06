import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

const PlansPage = lazy(() => import("./PlansPage"));

export const routes: RouteObject[] = [
  { path: "/plans", element: <Suspense fallback={<Loading />}><PlansPage /></Suspense> },
];
