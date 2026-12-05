import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const SongsLibrary = lazy(() => import("./SongsLibrary"));
const SongPage = lazy(() => import("./SongPage"));
const SongBookPage = lazy(() => import("./SongLists").then((m) => ({ default: m.SongBookPage })));
const SongAuthorPage = lazy(() => import("./SongLists").then((m) => ({ default: m.SongAuthorPage })));

const page = (el: ReactNode) => <Suspense fallback={<Page><Loading /></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/songs", element: page(<SongsLibrary />) },
  { path: "/songs/books/:id", element: page(<SongBookPage />) },
  { path: "/songs/authors/:id", element: page(<SongAuthorPage />) },
  { path: "/songs/:id", element: page(<SongPage />) },
];
