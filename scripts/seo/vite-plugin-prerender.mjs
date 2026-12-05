/* Vite plugin: run scripts/prerender.mjs once the bundle has been written, so any host that just runs
   `vite build` (e.g. Lovable) also gets the prerendered pages, sitemap and robots.txt.

   vite.config.ts:
     import prerender from "./scripts/seo/vite-plugin-prerender.mjs";
     plugins: [react(), tailwindcss(), prerender()],

   Skip it with PRERENDER=0. Options: { only?: "verses,letters,lectures,books,sections", limit?: number, site?: string, quiet?: boolean }
   (env PRERENDER_ONLY / PRERENDER_LIMIT / SITE_URL do the same without touching the config). */
import path from "node:path";
import fs from "node:fs";

export default function vaniPrerender(options = {}) {
  let config;
  let ran = false;
  return {
    name: "vani-atlas:prerender",
    apply: "build",
    enforce: "post",
    configResolved(resolved) { config = resolved; },
    async closeBundle() {
      if (ran || process.env.PRERENDER === "0" || !config || config.build.ssr || config.build.watch) return;
      const out = path.resolve(config.root, config.build.outDir);
      if (!fs.existsSync(path.join(out, "index.html"))) return; // the build failed or wrote no HTML entry
      ran = true;
      const { prerender } = await import("../prerender.mjs");
      try {
        await prerender({
          out, root: config.root,
          site: options.site,
          only: options.only ?? process.env.PRERENDER_ONLY,
          limit: options.limit ?? process.env.PRERENDER_LIMIT,
          quiet: options.quiet ?? config.logLevel === "silent",
        });
      } catch (err) {
        // never fail the deployment because of the SEO extras: the app itself is already built
        config.logger.warn(`[prerender] skipped: ${err?.message || err}`);
      }
    },
  };
}
