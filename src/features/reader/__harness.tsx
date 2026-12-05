/* TEMPORARY isolated harness for visual checks of the reader feature (not part of the app). */
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from "react-router-dom";
import "@/index.css";
import { usePrefs } from "@/lib/store";
import { VerseDrawer } from "@/components/VerseDrawer";
import { routes } from "./routes";

function Shell() {
  const { theme, readingScale } = usePrefs();
  useEffect(() => { const c = document.documentElement.classList; c.remove("light", "sepia", "dark"); c.add(theme); }, [theme]);
  useEffect(() => { document.documentElement.style.setProperty("--reading-scale", String(readingScale)); }, [readingScale]);
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <header className="sticky top-0 z-40 flex h-14 items-center border-b border-line bg-bg/85 px-6 font-display text-lg backdrop-blur-md">Vāṇī Atlas · reader harness</header>
      <div className="flex-1"><Outlet /></div>
      <VerseDrawer /><ScrollRestoration />
    </div>
  );
}
const router = createBrowserRouter([{ element: <Shell />, children: [...routes, { path: "*", element: <div className="p-10">not a reader route</div> }] }]);
createRoot(document.getElementById("root")!).render(<StrictMode><QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider></StrictMode>);
