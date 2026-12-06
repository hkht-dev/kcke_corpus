import { Suspense, lazy, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// Heavy pages (d3 canvas, globe.gl/three, maps) are code-split.
const Timeline = lazy(() => import("./TimelinePage"));
const Globe = lazy(() => import("./GlobePage"));
const Places = lazy(() => import("./PlacesPage"));
const PlacePage = lazy(() => import("./PlacePage"));
const Day = lazy(() => import("./DayPage"));
const Today = lazy(() => import("./TodayPage"));
const Period = lazy(() => import("./PeriodPage"));

const wrap = (el: ReactNode) => <Suspense fallback={<Page wide><Loading /></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/timeline", element: wrap(<Timeline />) },
  { path: "/globe", element: wrap(<Globe />) },
  { path: "/places", element: wrap(<Places />) },
  { path: "/places/:slug", element: wrap(<PlacePage />) },
  { path: "/day/:date", element: wrap(<Day />) },
  { path: "/today", element: wrap(<Today />) },
  { path: "/period/:range", element: wrap(<Period />) },
];
