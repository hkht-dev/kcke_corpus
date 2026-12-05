import { defineConfig, loadEnv, type Plugin, type Connect } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import fs from "node:fs";
import prerender from "./scripts/seo/vite-plugin-prerender.mjs";

/** The raw stage 4 mirror lives outside public/ (data/stage4, 5.7 GB) so it is never copied into a build.
 *  In dev and preview it is served at /corpus/stage4/**; in production the host maps the same path
 *  (on Lovable: the data proxy; elsewhere set VITE_STAGE4_BASE to wherever the files are published). */
function stage4Files(): Plugin {
  const root = path.resolve(__dirname, "data/stage4");
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const url = (req.url ?? "").split("?")[0];
    if (!url.startsWith("/corpus/stage4/")) return next();
    let rel: string;
    try { rel = decodeURIComponent(url.slice("/corpus/stage4/".length)); } catch { return next(); }
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep) || !file.endsWith(".json")) return next();
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.statusCode = 404; res.setHeader("Content-Type", "application/json"); res.end('{"error":"not found"}'); return; }
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Length", String(st.size));
      res.setHeader("Cache-Control", "public, max-age=3600");
      fs.createReadStream(file).pipe(res);
    });
  };
  return {
    name: "vani-atlas:stage4-files",
    configureServer(server) { server.middlewares.use(serve); },
    configurePreviewServer(server) { server.middlewares.use(serve); },
  };
}

/** A locked build (sign-in + approval) asks search engines to stay away: the pages hold nothing for them. */
function privateHead(): Plugin {
  return {
    name: "vani-atlas:private-head",
    transformIndexHtml: (html) => html.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, nofollow" />'),
  };
}

export default defineConfig(({ mode }) => {
  // The locked site (sign-in + approval: src/features/me/access.ts) must not ship corpus text as static HTML — the
  // prerendered pages would be readable by anyone, past the gate. Prerendering therefore only runs for an OPEN build:
  // no Supabase configured, or the gate switched off with VITE_REQUIRE_ACCESS=0.
  const env = loadEnv(mode, __dirname, "VITE_");
  const locked = !!env.VITE_SUPABASE_URL && !!(env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY) && env.VITE_REQUIRE_ACCESS !== "0";
  return {
  plugins: [react(), tailwindcss(), stage4Files(), ...(locked ? [privateHead()] : [prerender()])],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  // BUILD_COPY_PUBLIC=0 builds the app only (QA: scripts/qa/serve.mjs serves public/ next to it; Lovable: data is proxied).
  build: { copyPublicDir: process.env.BUILD_COPY_PUBLIC !== "0" },
  // The mirrored corpus (public/**, data/**) is tens of thousands of files: never watch it (inotify limits, memory).
  server: { host: "::", port: 8080, watch: { ignored: ["**/data/**", "**/public/**", "**/dist/**", "**/lovable/**", "**/scripts/**", "**/docs/**"] } },
  };
});
