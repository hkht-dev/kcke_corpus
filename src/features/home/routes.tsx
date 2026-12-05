import type { RouteObject } from "react-router-dom";
import Home from "./Home";

/** The landing page ships in the entry chunk (it is the first paint); its heavier embeds are lazy inside ./embeds. */
export const routes: RouteObject[] = [{ path: "/", element: <Home /> }];
