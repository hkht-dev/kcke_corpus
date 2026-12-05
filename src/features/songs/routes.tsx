import type { RouteObject } from "react-router-dom";
import { ComingUp } from "@/components/NotFound";
export const routes: RouteObject[] = [{ path: "/songs", element: <ComingUp name="songs" /> }];
