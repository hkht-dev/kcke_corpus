import type { Plugin } from "vite";

export interface PrerenderPluginOptions {
  /** Comma-separated subset: "verses,letters,lectures,books,sections" (default: everything; env PRERENDER_ONLY). */
  only?: string;
  /** Only the first N items of each kind — for testing (env PRERENDER_LIMIT). */
  limit?: number;
  /** Absolute site origin for canonical / og:url / sitemap (default: env SITE_URL, then https://vani-atlas.lovable.app). */
  site?: string;
  quiet?: boolean;
}

/** Runs scripts/prerender.mjs after the bundle is written. Skipped when PRERENDER=0. */
export default function vaniPrerender(options?: PrerenderPluginOptions): Plugin;
