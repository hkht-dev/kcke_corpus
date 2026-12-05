import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

const MePage = lazy(() => import("./MePage"));
const LoginPage = lazy(() => import("./LoginPage"));
const AdminAccessPage = lazy(() => import("./AdminAccessPage"));

// The lock itself is not a route of this list: <AccessGate/> (./AccessGate) wraps the whole route tree in src/App.tsx.
export const routes: RouteObject[] = [
  { path: "/me", element: <Suspense fallback={<Loading />}><MePage /></Suspense> },
  { path: "/login", element: <Suspense fallback={<Loading />}><LoginPage /></Suspense> },
  { path: "/admin/access", element: <Suspense fallback={<Loading />}><AdminAccessPage /></Suspense> },
];
