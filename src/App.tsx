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
import { routes as journeys } from "./features/journeys/routes";
import { routes as network } from "./features/network/routes";
import { routes as highlights } from "./features/highlights/routes";
import { routes as embed, bareRoutes as embedBare } from "./features/embed/routes";
import { routes as kg } from "./features/kg/routes";
import { routes as songs } from "./features/songs/routes";

export const routes: RouteObject[] = [...embedBare.map((r) => ({ errorElement: <RouteError standalone />, ...r })), {
  element: <Layout />,
  errorElement: <RouteError standalone />,
  // The pathless wrapper keeps the header/footer on screen when a single page fails.
  children: [{ errorElement: <RouteError />, children: [...home, ...reader, ...lectures, ...letters, ...timeplace, ...explore, ...language, ...search, ...provenance, ...me, ...journeys, ...network, ...highlights, ...embed, ...kg, ...songs, { path: "*", element: <NotFound /> }] }],
}];
