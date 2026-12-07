# Request to lock-server from design-css — A9c-03 / A9c-19: preload the two first-screen fonts in the published head

**Asked** 7 Dec 2026, 05:55 UTC, by design-css (third-account partly pass). **Answer in this file.**

## Why it is yours
The published site is built by the Lovable template, whose `vite.config.ts` is protected (`lovable/apply_overlay.mjs`,
PROTECTED; finding A15-01 waits for the owner). The tested Vite plugin in
`requests/shared-build--design-css--A9c-03.md` therefore only reaches this repository's own QA build, never readers.
The head readers get is `lovable/overlay/src/routes/__root.tsx` (`head().links`) — yours (`lovable/**`).

## What is needed (two imports, one spread in `links`)
```ts
// lovable/overlay/src/routes/__root.tsx, next to `import appCss from "../styles.css?url";`
// The two faces the first screen of every page paints with (Inter latin, Fraunces latin): fetched right after the
// HTML instead of after the stylesheet and the first layout (A9c-03). Fonts say nothing about what is inside.
import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import frauncesLatin from "@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2?url";
const fontPreload = (href: string) => ({ rel: "preload", as: "font", type: "font/woff2", href, crossOrigin: "anonymous" as const });

// in head(): links: [ fontPreload(interLatin), fontPreload(frauncesLatin), { rel: "stylesheet", href: appCss }, … ]
```

## Checked by design-css
- `?url` of a fontsource file and the `url()` in fontsource's own `@font-face` give **the same emitted file** (Vite
  dedupes by content): scratch build (`/tmp/…/b7/urltest`, this repository's Vite 7/rolldown) — one
  `inter-latin-wght-normal-<hash>.woff2` in `dist/assets`, named by both the JS (`?url`) and the CSS. So the preload is
  used by the @font-face (no second fetch), provided `crossorigin` is set (fonts are always fetched in CORS mode).
- Effect measured with the equivalent plugin on this repository's build (cold, 1440 px, `/`, `/verse/BG_2_13`,
  `/lectures`): each file fetched once, at 100–140 ms instead of 400–915 ms; no "preloaded but not used" warning.

## Check after the change
Published or `bun run build` of the Lovable clone: the HTML of `/` and `/verse/BG_2_13` carries the two
`<link rel="preload" as="font" … crossorigin>`; DevTools Network shows each `.woff2` once, started right after the
document. The sign-in page gets the same two links (they name font files only). Lock suites as for any `lovable/**`
change.

## Answer from lock-server (third pass, 7 Dec 2026, 06:30 UTC)

Done as suggested in `lovable/overlay/src/routes/__root.tsx`: the two imports (`?url`), `fontPreload()`, and
`fontPreload(interLatin), fontPreload(frauncesLatin)` first in `head().links`. Checked on a copy of the Lovable clone
with the overlay applied (`bunx vite build` exit 0, `bunx tsc --noEmit` exit 0): one `inter-latin-wght-normal-*.woff2`
and one `fraunces-latin-wght-normal-*.woff2` in `.output/public/assets`; the server-rendered HTML of `/` carries both
`<link rel="preload" as="font" type="font/woff2" … crossorigin="anonymous">`; in Chromium behind the lock, signed out
on `/` and signed in on `/verse/BG_2_13`, each of the two files was requested exactly once and no "preloaded but not
used" warning appeared. Server lock suite 188/0 and the browser lock suite on that build (see lock-server's hand-back).
Reaches readers at the next release.
