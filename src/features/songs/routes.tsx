import { lazy, Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const SongsLibrary = lazy(() => import("./SongsLibrary"));
const SongPage = lazy(() => import("./SongPage"));
const SongBookPage = lazy(() => import("./SongLists").then((m) => ({ default: m.SongBookPage })));
const SongAuthorPage = lazy(() => import("./SongLists").then((m) => ({ default: m.SongAuthorPage })));
const SongRagasPage = lazy(() => import("./SongLists").then((m) => ({ default: m.SongRagasPage })));
const SongRagaPage = lazy(() => import("./SongLists").then((m) => ({ default: m.SongRagaPage })));
const SongMoodPage = lazy(() => import("./SongLists").then((m) => ({ default: m.SongMoodPage })));

// the placeholder is as tall as the window, so the footer is out of sight until the page is there and nothing jumps
const page = (el: ReactNode) => <Suspense fallback={<Page className="min-h-dvh"><Loading /></Page>}>{el}</Suspense>;

export const routes: RouteObject[] = [
  { path: "/songs", element: page(<SongsLibrary />) },
  { path: "/songs/books/:id", element: page(<SongBookPage />) },
  { path: "/songs/authors/:id", element: page(<SongAuthorPage />) },
  { path: "/songs/ragas", element: page(<SongRagasPage />) },
  { path: "/songs/ragas/:id", element: page(<SongRagaPage />) },
  { path: "/songs/moods/:id", element: page(<SongMoodPage />) },
  { path: "/songs/:id", element: page(<SongPage />) },
];
