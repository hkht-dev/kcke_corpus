/**
 * The site behind the access gate: the layout and every feature's pages. src/App.tsx loads this file lazily, once the
 * gate has let the reader in — a visitor who is not signed in never downloads it.
 *
 * Each feature owns its folder and exports its own routes. Do not add pages here; add them to the feature's routes.tsx
 * (a new feature's routes are added to the list below).
 *
 * These routes are matched below the gate's catch-all route (useRoutes), where the router's `errorElement` does not
 * apply; `<RouteBoundary>` puts up the same error screen in its place. Below that catch-all, `useParams()["*"]` holds
 * the whole path on every page: a page that needs the rest of its own path reads it from the address (useLocation),
 * as the source browser (/source/…) does.
 */
import { Navigate, Outlet, useRoutes, type RouteObject } from "react-router-dom";
import { to } from "@/lib/refs";
import { kgTo } from "@/lib/kg";
import { songTo } from "@/features/songs/lib";
// the few IAST letters the bundled serif faces lack: comes with the site, not the sign-in page (see the file)
import "./fonts/iast.css";
import { Layout } from "./Layout";
import { NotFound } from "./NotFound";
import { RouteBoundary } from "./RouteError";
import { usePrefetchOnIntent } from "./ui";
import { routes as home } from "@/features/home/routes";
import { routes as reader } from "@/features/reader/routes";
import { routes as lectures } from "@/features/lectures/routes";
import { routes as letters } from "@/features/letters/routes";
import { routes as timeplace } from "@/features/timeplace/routes";
import { routes as explore } from "@/features/explore/routes";
import { routes as language } from "@/features/language/routes";
import { routes as search } from "@/features/search/routes";
import { routes as provenance } from "@/features/provenance/routes";
import { routes as me } from "@/features/me/routes";
import { routes as journeys } from "@/features/journeys/routes";
import { routes as network } from "@/features/network/routes";
import { routes as highlights } from "@/features/highlights/routes";
import { routes as embed, bareRoutes as embedBare } from "@/features/embed/routes";
import { routes as kg } from "@/features/kg/routes";
import { routes as songs } from "@/features/songs/routes";
import { routes as pipeline } from "@/features/pipeline/routes";
import { routes as sem } from "@/features/sem/routes";
import { routes as ask } from "@/features/ask/routes";   // /ask (audit package ask, roadmap U3)
import { routes as plans } from "@/features/plans/routes";   // /plans (audit package plans, roadmap U9 parts 2–3)

/** A page that fails is replaced by the error screen inside the layout: the header and footer stay on screen. */
function PageBoundary() {
  return <RouteBoundary><Outlet /></RouteBoundary>;
}

/**
 * A shortened address leads one level up, the way the breadcrumbs do, instead of to the not-found page: addresses are
 * this library's citations, and people trim and retype them. Only parents that have no page of their own are listed;
 * a feature may answer its own (the pipeline does: /stage4 → /pipeline, /stage4/v → /pipeline/verses). A listed path
 * never shadows a page: a route with a fixed segment ranks above one with a parameter (/songs/books before /songs/:id).
 */
const PARENTS: [path: string, target: string][] = [
  ["/day", to.today()],
  ["/verse", to.library()], ["/compare", to.library()],
  ["/songs/books", songTo.library("books")], ["/songs/authors", songTo.library("authors")], ["/songs/moods", to.songs()],
  ["/constellation/:kind", to.constellation()],
  ["/knowledge/concept", kgTo.atlas()], ["/knowledge/domain", kgTo.hub()], ["/knowledge/unit", kgTo.hub()], ["/knowledge/unit/:kind", kgTo.hub()],
  ["/embed/:kind", to.embed()],
];
const upOneLevel: RouteObject[] = PARENTS.map(([path, target]) => ({ path, element: <Navigate to={target} replace /> }));

const pages: RouteObject[] = [
  // embed frames: no header or footer
  ...embedBare.map((r) => ({ ...r, element: <RouteBoundary standalone>{r.element}</RouteBoundary> })),
  {
    element: <RouteBoundary standalone><Layout /></RouteBoundary>,
    children: [{ element: <PageBoundary />, children: [...home, ...reader, ...lectures, ...letters, ...timeplace, ...explore, ...language, ...search, ...provenance, ...me, ...journeys, ...network, ...highlights, ...embed, ...kg, ...songs, ...pipeline, ...sem, ...ask, ...plans, ...upOneLevel, { path: "*", element: <NotFound /> }] }],
  },
];

export default function Site() {
  usePrefetchOnIntent(pages);   // a link's page starts loading on hover, touch or keyboard focus (ui.tsx, A9c-22)
  return useRoutes(pages);
}
