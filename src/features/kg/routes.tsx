import type { RouteObject } from "react-router-dom";
import { routes as atlas } from "./atlas/routes";
import { routes as catalogs } from "./catalogs/routes";
import { routes as panel } from "./panel/routes";
import { routes as asked } from "./asked/routes";
export const routes: RouteObject[] = [...asked, ...atlas, ...catalogs, ...panel];
