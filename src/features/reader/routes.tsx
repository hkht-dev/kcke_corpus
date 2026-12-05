import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { PageSkeleton } from "./skeleton";

const Library = lazy(() => import("./Library"));
const BookToc = lazy(() => import("./BookToc"));
const Chapter = lazy(() => import("./Chapter"));
const VersePage = lazy(() => import("./VersePage"));
const Compare = lazy(() => import("./Compare"));
const ProseLibrary = lazy(() => import("./Prose").then((m) => ({ default: m.ProseLibrary })));
const ProseBookToc = lazy(() => import("./Prose").then((m) => ({ default: m.ProseBookToc })));
const ProseChapter = lazy(() => import("./Prose").then((m) => ({ default: m.ProseChapter })));

/* while a page's code is on its way, a page-sized placeholder holds the viewport (no spinner with the footer under it) */
const page = (el: ReactNode, reading = false) => <Suspense fallback={<PageSkeleton reading={reading} />}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/read", element: page(<Library />) },
  { path: "/read/:book", element: page(<BookToc />) },
  { path: "/read/:book/:divKey", element: page(<Chapter />, true) },
  { path: "/verse/:id", element: page(<VersePage />, true) },
  { path: "/compare/:id", element: page(<Compare />, true) },
  { path: "/books", element: page(<ProseLibrary />) },
  { path: "/books/:code", element: page(<ProseBookToc />) },
  { path: "/books/:code/:stem", element: page(<ProseChapter />, true) },
];
