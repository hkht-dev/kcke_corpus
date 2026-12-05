import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

const SearchPage = lazy(() => import("./SearchPage"));

export const routes: RouteObject[] = [
  { path: "/search", element: <Suspense fallback={<Loading label="Opening search…" />}><SearchPage /></Suspense> },
];
