/**
 * What anyone can read in the head of a page of this site without being let in — and what a link preview (a chat
 * app, a search result) shows when a member pastes an address: a deep link such as /verse/BG_2_13 as much as the home
 * page. By the owner's decision (6 Dec 2026) it says nothing about what is inside the library: the name, one sentence,
 * and the app icon as the picture. Members see everything else once they are let in.
 *
 * Every page names its preview picture itself, as an ABSOLUTE address (Open Graph and X take nothing else): a page
 * without og:image gets the hosting's own picture injected — the project's latest screenshot, kept at a public storage
 * address, which can show a signed-in page of the library (audit O-03). twitter:card is "summary" (a small square),
 * never "summary_large_image".
 *
 * Used by routes/__root.tsx (every page the app renders) and routes/index.tsx; server/access.ts writes the same tags
 * into the page a person gets for a data address without a pass. Checked by kcke_corpus/scripts/release/
 * test_server_lock.sh (the home page, a deep link, an unknown address and that refusal page). kcke_corpus/index.html
 * and public/manifest.webmanifest say the same.
 */
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

export const PUBLIC_TITLE = "Vāṇī Atlas";
export const PUBLIC_DESCRIPTION = "A private library, by invitation.";
/** In public/, served to everyone without a pass: the icon every visitor's browser loads anyway. */
export const PREVIEW_IMAGE = "/icons/icon-512.png";

export type HeadMeta = { title: string } | { name: string; content: string } | { property: string; content: string };

/**
 * The tags, for a site at `origin` (scheme://host[:port], as the browser asked for it). With an origin that is not a
 * plain http(s) address the picture stays relative — still the app icon, never nothing.
 */
export function publicHeadMeta(origin: string): HeadMeta[] {
  const base = /^https?:\/\/[^/\s"'<>]+$/i.test(origin) ? origin : "";
  const image = `${base}${PREVIEW_IMAGE}`;
  return [
    { title: PUBLIC_TITLE },
    { name: "description", content: PUBLIC_DESCRIPTION },
    { property: "og:site_name", content: PUBLIC_TITLE },
    { property: "og:title", content: PUBLIC_TITLE },
    { property: "og:description", content: PUBLIC_DESCRIPTION },
    { property: "og:type", content: "website" },
    { property: "og:image", content: image },
    { property: "og:image:alt", content: PUBLIC_TITLE },
    { name: "twitter:card", content: "summary" },
    { name: "twitter:image", content: image },
  ];
}

/** This site's address as the browser asked for it: on the server the request's, in the browser the address bar's. */
const requestOrigin = createIsomorphicFn()
  .server(() => new URL(getRequest().url).origin)
  .client(() => window.location.origin);

/** The tags for the page being rendered (a route's head()). Never throws: a head that fails loses its noindex too. */
export function pageHeadMeta(): HeadMeta[] {
  let origin = "";
  try {
    origin = requestOrigin();
  } catch {
    /* no request to read (a build step): the picture stays relative */
  }
  return publicHeadMeta(origin);
}
