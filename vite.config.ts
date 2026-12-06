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

/**
 * index.html is written for the private library: "noindex", and nothing a visitor can read before signing in says
 * what is inside (CLAUDE.md rule 3). Every build except an open one keeps it so — and also loses the HTML comments,
 * which a built page would otherwise carry to anyone who looks at its source.
 */
function privateHead(): Plugin {
  return {
    name: "vani-atlas:private-head",
    transformIndexHtml: (html) => html
      .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, nofollow" />')
      .replace(/[ \t]*<!--[\s\S]*?-->\n?/g, ""),
  };
}
/** An open build (the public library, on purpose) asks to be indexed and tells a reader without JavaScript what the
 *  prerendered page is. */
const OPEN_NOSCRIPT = "Vāṇī Atlas is an interactive library of Śrīla Prabhupāda's books, lectures, conversations and letters. This page shows only the beginning of the text — please enable JavaScript for the full reader, search and visualisations.";
function openHead(): Plugin {
  return {
    name: "vani-atlas:open-head",
    transformIndexHtml: (html) => html
      .replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="index, follow, max-image-preview:large" />')
      .replace(/(<noscript>\s*<p[^>]*>)[\s\S]*?(<\/p>)/, `$1${OPEN_NOSCRIPT}$2`),
  };
}

export default defineConfig(({ command, mode }) => {
  // Three kinds of build — the safe one is the default:
  //  - locked: sign-in is configured (database address and key; src/features/me/access.ts). Nothing is shown before an
  //    administrator has approved the reader; "noindex"; nothing prerendered (static pages would be readable by anyone,
  //    past the gate).
  //  - open, only on purpose: VITE_REQUIRE_ACCESS=0. The public library: indexable, every text prerendered as static
  //    HTML unless PRERENDER=0. Before publishing one, give public/robots.txt its "Allow: /" back (it keeps every crawler
  //    out of the private site; scripts/prerender.mjs adds the sitemap line).
  //  - the app alone, for checks on this machine (BUILD_COPY_PUBLIC=0, no sign-in): no gate, "noindex", nothing
  //    prerendered, and no data in the output (scripts/qa/serve.mjs serves public/ beside it).
  // A build that would carry the library itself (public/ copied) with neither sign-in nor an explicit
  // VITE_REQUIRE_ACCESS=0 stops: put on a static host, it would hand every text to anyone.
  const env = loadEnv(mode, __dirname, "VITE_");
  const signIn = !!env.VITE_SUPABASE_URL && !!(env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY);
  const open = env.VITE_REQUIRE_ACCESS === "0";
  const copyPublic = process.env.BUILD_COPY_PUBLIC !== "0";
  if (command === "build" && copyPublic && !signIn && !open) {
    throw new Error([
      "This build would carry every text of the library (public/ is copied) and has no sign-in: anyone could read it.",
      "  locked site:        set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY",
      "  public copy:        set VITE_REQUIRE_ACCESS=0 (on purpose only)",
      "  the app alone:      BUILD_COPY_PUBLIC=0 (local checks; scripts/qa/serve.mjs serves the data beside it)",
    ].join("\n"));
  }
  return {
  plugins: [react(), tailwindcss(), stage4Files(), ...(open ? [openHead(), prerender()] : [privateHead()])],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  // BUILD_COPY_PUBLIC=0 builds the app only (QA: scripts/qa/serve.mjs serves public/ next to it; Lovable: data is proxied).
  build: { copyPublicDir: process.env.BUILD_COPY_PUBLIC !== "0" },
  // The mirrored corpus (public/**, data/**) is tens of thousands of files: never watch it (inotify limits, memory).
  server: { host: "::", port: 8080, watch: { ignored: ["**/data/**", "**/public/**", "**/dist/**", "**/lovable/**", "**/scripts/**", "**/docs/**"] } },
  };
});
