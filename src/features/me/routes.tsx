import type { RouteObject } from "react-router-dom";
import { ComingUp } from "@/components/NotFound";
export const routes: RouteObject[] = [{ path: "/me", element: <ComingUp name="me" /> }];
