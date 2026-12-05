/**
 * Runs before React renders (src/App.tsx calls it when the app starts, embed/routes.tsx again when the site loads):
 * the site paints a dark page by default, so an embed frame must turn transparent (and take its own theme) as early
 * as possible to avoid flashing on the host page. A file of its own so that the app's first, small part can call it
 * without the embeds themselves.
 */
import { parseOpts } from "./opts";

export function primeEmbedDocument() {
  if (typeof document === "undefined" || !/^\/embed\/./.test(window.location.pathname)) return;
  const html = document.documentElement;
  const o = parseOpts(new URLSearchParams(window.location.search));
  html.classList.remove("light", "sepia", "dark");
  html.classList.add(o.theme);
  html.style.background = "transparent";
  html.style.colorScheme = "light";
  html.style.filter = "none";
  if (document.body) document.body.style.background = "transparent";
  // A frame is a thin copy of a page that already exists on the site: keep it out of search indexes.
  let robots = document.querySelector('meta[name="robots"]');
  if (!robots) { robots = document.createElement("meta"); robots.setAttribute("name", "robots"); document.head.appendChild(robots); }
  robots.setAttribute("content", "noindex, follow");
}
