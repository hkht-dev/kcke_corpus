import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

// its own chunk: the charts and the list load only when the Question atlas is opened
const Asked = lazy(() => import("./AskedPage"));

export const routes: RouteObject[] = [
  { path: "/knowledge/asked", element: <Suspense fallback={<Page wide><div className="min-h-dvh"><Loading label="Gathering the questions…" /></div></Page>}><Asked /></Suspense> },
];
