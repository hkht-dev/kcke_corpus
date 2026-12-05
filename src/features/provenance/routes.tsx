import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { PageSkeleton } from "@/features/reader/skeleton";

const SourceBrowser = lazy(() => import("./SourceBrowser"));
const WhatsNew = lazy(() => import("./WhatsNew"));
const OpenData = lazy(() => import("./OpenData"));
const About = lazy(() => import("./About"));
const s = (el: ReactNode) => <Suspense fallback={<PageSkeleton />}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/source", element: s(<SourceBrowser />) },
  { path: "/source/*", element: s(<SourceBrowser />) },
  { path: "/whats-new", element: s(<WhatsNew />) },
  { path: "/open-data", element: s(<OpenData />) },
  { path: "/about", element: s(<About />) },
];
