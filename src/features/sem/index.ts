/**
 * Search by meaning — what other features may use.
 *
 *   <CloseInMeaning kind id [seg] [limit] />   a quiet rail of 6–8 passages close in meaning (loaded lazily: the rail's
 *                                              code and data arrive only when it is rendered and comes near the window)
 *
 * The page is /meaning (routes.tsx). The engine (search, neighbours, embed, the map data) is in ./engine — import it
 * directly where needed; it is not re-exported here, so that importing the rail never pulls the engine into a page.
 */
import { createElement, lazy, Suspense } from "react";
import type { CloseInMeaningProps } from "./CloseInMeaning";

export type { CloseInMeaningProps } from "./CloseInMeaning";
export type { SemKind } from "./core";

const Rail = lazy(() => import("./CloseInMeaning"));

export function CloseInMeaning(props: CloseInMeaningProps) {
  return createElement(Suspense, { fallback: null }, createElement(Rail, props));
}
