import type { RouteObject } from "react-router-dom";
import { Layout } from "./components/Layout";
import { NotFound, RouteError } from "./components/NotFound";
// Each feature owns its folder and exports its own routes. Do not add pages here; add them to the feature's routes.tsx.
import { routes as home } from "./features/home/routes";
import { routes as reader } from "./features/reader/routes";
import { routes as lectures } from "./features/lectures/routes";
import { routes as letters } from "./features/letters/routes";
import { routes as timeplace } from "./features/timeplace/routes";
import { routes as explore } from "./features/explore/routes";
import { routes as language } from "./features/language/routes";
import { routes as search } from "./features/search/routes";
import { routes as provenance } from "./features/provenance/routes";
import { routes as me } from "./features/me/routes";

export const routes: RouteObject[] = [{
  element: <Layout />,
  errorElement: <RouteError standalone />,
  // The pathless wrapper keeps the header/footer on screen when a single page fails.
  children: [{ errorElement: <RouteError />, children: [...home, ...reader, ...lectures, ...letters, ...timeplace, ...explore, ...language, ...search, ...provenance, ...me, { path: "*", element: <NotFound /> }] }],
}];
