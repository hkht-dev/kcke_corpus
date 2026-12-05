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
import { routes as pipeline } from "./features/pipeline/routes";
import { AccessGate } from "./features/me/AccessGate";

const pages: RouteObject[] = [...embedBare.map((r) => ({ errorElement: <RouteError standalone />, ...r })), {
  element: <Layout />,
  errorElement: <RouteError standalone />,
  // The pathless wrapper keeps the header/footer on screen when a single page fails.
  children: [{ errorElement: <RouteError />, children: [...home, ...reader, ...lectures, ...letters, ...timeplace, ...explore, ...language, ...search, ...provenance, ...me, ...journeys, ...network, ...highlights, ...embed, ...kg, ...songs, ...pipeline, { path: "*", element: <NotFound /> }] }],
}];

// The site is closed: the access gate wraps EVERY route (bare embeds included), so nothing of the app is mounted —
// and no corpus, index, knowledge or search request is made — until a signed-in reader has been approved.
// Without a configured sign-in backend (plain local development) the gate lets everything through.
export const routes: RouteObject[] = [{ element: <AccessGate />, errorElement: <RouteError standalone />, children: pages }];
