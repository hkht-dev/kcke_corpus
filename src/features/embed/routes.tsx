import type { RouteObject } from "react-router-dom";
/** Chrome-less routes (no site header/footer) meant to be shown inside iframes on other websites. */
export const bareRoutes: RouteObject[] = [];
/** Normal in-site routes of this feature (e.g. an embed gallery / how-to page). */
export const routes: RouteObject[] = [];
