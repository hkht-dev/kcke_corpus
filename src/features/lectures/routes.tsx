import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const LecturesPage = lazy(() => import("./LecturesPage"));
const LecturePage = lazy(() => import("./LecturePage"));
const QaPage = lazy(() => import("./QaPage"));
const wrap = (el: ReactNode) => <Suspense fallback={<Page><Loading /></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/lectures", element: wrap(<LecturesPage />) },
  { path: "/lectures/:id", element: wrap(<LecturePage />) },
  { path: "/qa", element: wrap(<QaPage />) },
];
