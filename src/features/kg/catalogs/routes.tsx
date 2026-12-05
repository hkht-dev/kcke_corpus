import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from "react";
import type { RouteObject } from "react-router-dom";
import { Loading } from "@/components/ui";

const Browse = lazy(() => import("./BrowsePage"));
const pages: Record<string, LazyExoticComponent<ComponentType>> = {
  analogies: lazy(() => import("./AnalogiesPage")),
  refuted: lazy(() => import("./RefutedPage")),
  chains: lazy(() => import("./ChainsPage")),
  instructions: lazy(() => import("./InstructionsPage")),
  stories: lazy(() => import("./StoriesPage")),
  questions: lazy(() => import("./QuestionsPage")),
};
const wrap = (C: LazyExoticComponent<ComponentType>) => <Suspense fallback={<Loading />}><C /></Suspense>;

/** /knowledge/browse, and for each catalogue /knowledge/{name} (all domains) + /knowledge/{name}/{shard} (one domain). */
export const routes: RouteObject[] = [
  { path: "/knowledge/browse", element: wrap(Browse) },
  ...Object.entries(pages).flatMap(([name, C]) => [
    { path: `/knowledge/${name}`, element: wrap(C) },
    { path: `/knowledge/${name}/:shard`, element: wrap(C) },
  ]),
];
