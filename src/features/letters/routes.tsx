import type { RouteObject } from "react-router-dom";
import { ComingUp } from "@/components/NotFound";
export const routes: RouteObject[] = [{ path: "/letters", element: <ComingUp name="letters" /> }];
