// TEMPORARY test harness for the embed feature (mounts only this feature's routes). Not part of the app; delete after testing.
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Outlet, RouterProvider } from "react-router-dom";
import "../../index.css";
import { usePrefs } from "@/lib/store";
import { EmbedButton } from "./EmbedButton";
import { bareRoutes, routes } from "./routes";

function Shell() {
  const theme = usePrefs((s) => s.theme);
  useEffect(() => { const c = document.documentElement.classList; c.remove("light", "sepia", "dark"); c.add(theme); }, [theme]);
  return <div className="min-h-dvh bg-bg text-ink"><Outlet /></div>;
}
function Demo() {
  return (
    <main className="flex flex-wrap items-center gap-3 p-10">
      <h1 className="w-full font-display text-2xl">Embed button demo</h1>
      <EmbedButton kind="verse" id="BG_2_13" />
      <EmbedButton kind="letter" id="LTR_19690128_MALATI_001" />
      <EmbedButton kind="talk" id="750203_MW_HONOLULU#S03" />
      <EmbedButton kind="verse" id="CC_MADHYA_20_108" />
    </main>
  );
}
const router = createBrowserRouter([...bareRoutes, { element: <Shell />, children: [...routes, { path: "/demo", element: <Demo /> }] }]);
createRoot(document.getElementById("root")!).render(
  <StrictMode><QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider></StrictMode>,
);
