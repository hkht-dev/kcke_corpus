import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

const Library = lazy(() => import("./Library"));
const BookToc = lazy(() => import("./BookToc"));
const Chapter = lazy(() => import("./Chapter"));
const VersePage = lazy(() => import("./VersePage"));
const Compare = lazy(() => import("./Compare"));
const ProseLibrary = lazy(() => import("./Prose").then((m) => ({ default: m.ProseLibrary })));
const ProseBookToc = lazy(() => import("./Prose").then((m) => ({ default: m.ProseBookToc })));
const ProseChapter = lazy(() => import("./Prose").then((m) => ({ default: m.ProseChapter })));

const page = (el: ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/read", element: page(<Library />) },
  { path: "/read/:book", element: page(<BookToc />) },
  { path: "/read/:book/:divKey", element: page(<Chapter />) },
  { path: "/verse/:id", element: page(<VersePage />) },
  { path: "/compare/:id", element: page(<Compare />) },
  { path: "/books", element: page(<ProseLibrary />) },
  { path: "/books/:code", element: page(<ProseBookToc />) },
  { path: "/books/:code/:stem", element: page(<ProseChapter />) },
];
