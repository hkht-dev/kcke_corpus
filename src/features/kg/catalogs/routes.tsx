import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading, Page } from "@/components/ui";

const Browse = lazy(() => import("./BrowsePage"));
const pages: Record<string, LazyExoticComponent<ComponentType>> = {
  analogies: lazy(() => import("./AnalogiesPage")),
  refuted: lazy(() => import("./RefutedPage")),
  chains: lazy(() => import("./ChainsPage")),
  instructions: lazy(() => import("./InstructionsPage")),
  stories: lazy(() => import("./StoriesPage")),
  questions: lazy(() => import("./QuestionsPage")),
};
// while the page's code loads the placeholder is as wide as the page and as tall as the screen, so the footer stays
// below it instead of showing and then being pushed away (asked by kg-panel with A5b-18; the footer itself is A9c-01)
const holding = <Page wide><div className="min-h-dvh"><Loading /></div></Page>;
const wrap = (C: LazyExoticComponent<ComponentType>) => <Suspense fallback={holding}><C /></Suspense>;

/** /knowledge/browse, and for each catalogue /knowledge/{name} (all domains) + /knowledge/{name}/{shard} (one domain). */
export const routes: RouteObject[] = [
  { path: "/knowledge/browse", element: wrap(Browse) },
  ...Object.entries(pages).flatMap(([name, C]) => [
    { path: `/knowledge/${name}`, element: wrap(C) },
    { path: `/knowledge/${name}/:shard`, element: wrap(C) },
  ]),
];
