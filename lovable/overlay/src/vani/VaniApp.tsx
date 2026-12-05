/**
 * Vāṇī Atlas — the whole react-router single-page app, mounted inside Lovable's TanStack Start shell.
 * Mirrors kcke_corpus/src/main.tsx. CLIENT ONLY: this module (and everything it imports) touches window/localStorage
 * at module scope, so it is only ever loaded through the lazy import in ./VaniHost.tsx.
 *
 * The router and the query client live at MODULE scope on purpose: they are created exactly once per page load, so
 * nothing TanStack Router does (re-render, re-match, remount of the host route) can reset the app's state.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { routes } from "@/App";

const queryClient = new QueryClient();
const router = createBrowserRouter(routes);

export default function VaniApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
