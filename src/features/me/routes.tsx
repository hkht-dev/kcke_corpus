import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

const MePage = lazy(() => import("./MePage"));
const LoginPage = lazy(() => import("./LoginPage"));

export const routes: RouteObject[] = [
  { path: "/me", element: <Suspense fallback={<Loading />}><MePage /></Suspense> },
  { path: "/login", element: <Suspense fallback={<Loading />}><LoginPage /></Suspense> },
];
