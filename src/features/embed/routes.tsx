import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";
import { EmbedDailyVerse, EmbedLetter, EmbedTalk, EmbedToday, EmbedVerse } from "./embeds";
import { primeEmbedDocument } from "./frame";

primeEmbedDocument();

const EmbedPage = lazy(() => import("./EmbedPage"));

/** Chrome-less routes (no site header/footer) meant to be shown inside iframes on other websites.
 *  Query params: theme=light|sepia|dark · layers=deva,iast,tr,purport · accent=<hex> · compact=1 (talk: seg=3 · today: date=MM-DD). */
export const bareRoutes: RouteObject[] = [
  { path: "/embed/verse/:id", element: <EmbedVerse /> },
  { path: "/embed/letter/:id", element: <EmbedLetter /> },
  { path: "/embed/talk/:id", element: <EmbedTalk /> },
  { path: "/embed/today", element: <EmbedToday /> },
  { path: "/embed/daily-verse", element: <EmbedDailyVerse /> },
];
/** Normal in-site routes of this feature: the "Embed the Vāṇī" gallery and configurator. */
export const routes: RouteObject[] = [
  { path: "/embed", element: <Suspense fallback={<div className="min-h-dvh"><Loading /></div>}><EmbedPage /></Suspense> },
];
