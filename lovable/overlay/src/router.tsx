import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { vaniRouterOptions } from "./vani/router-options";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // Vāṇī Atlas: the react-router app in src/vani owns scrolling, history and the query string
    // (see src/vani/router-options.ts), so TanStack's scroll restoration stays off.
    scrollRestoration: false,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    ...vaniRouterOptions(),
  });

  return router;
};
