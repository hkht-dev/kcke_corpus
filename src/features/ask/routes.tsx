import { lazy, Suspense } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

/**
 * /ask — a question answered only with Śrīla Prabhupāda's own passages (roadmap U3; AskPage.tsx). The question is never
 * part of the address: nothing of it is kept in the history or sent. The meaning index is fetched at the first question.
 */
const AskPage = lazy(() => import("./AskPage"));

export const routes: RouteObject[] = [
  { path: "/ask", element: <Suspense fallback={<div className="min-h-dvh"><Loading label="Opening Ask…" /></div>}><AskPage /></Suspense> },
];
