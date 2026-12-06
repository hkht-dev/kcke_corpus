# Request to shared-build from design-css — A9c-03 / A9c-19: preload the two faces of every first screen

**Done (design-css):** the diacritic letters come from small cut faces (166 KB less font on every cold reading page,
132 KB on lists), and the home watermark is a drawing (no 54 KB Devanagari 600 file). **Left:** no font is preloaded,
so the two faces every first screen draws with — Inter (UI) and Fraunces (headings), Latin — are asked for only once
the CSS has been parsed and the page laid out (400–900 ms after the start on this machine).

**Why it is yours:** the file names are hashed by Vite, so the `<link rel="preload">` has to be written at build time —
`vite.config.ts` (yours). Nothing in it says what is inside the library (two font files; CLAUDE.md rule 3 holds).

**Suggested code (tested):** add to `vite.config.ts` and put `preloadFonts()` into `plugins`:

```ts
/** Preload the two faces every first screen draws with: Inter (UI) and Fraunces (headings), Latin (audit A9c-03). */
function preloadFonts(): Plugin {
  const want = [/^assets\/inter-latin-wght-normal-[\w-]+\.woff2$/, /^assets\/fraunces-latin-wght-normal-[\w-]+\.woff2$/];
  let base = "/";
  return {
    name: "vani-atlas:preload-fonts",
    apply: "build",
    configResolved(c) { base = c.base; },
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        return Object.keys(ctx.bundle ?? {}).filter((f) => want.some((re) => re.test(f))).map((f) => ({
          tag: "link", injectTo: "head-prepend" as const,
          attrs: { rel: "preload", as: "font", type: "font/woff2", href: `${base}${f}`, crossorigin: "" },
        }));
      },
    },
  };
}
```

**How it was checked (design-css, 6 Dec 2026, 09:03 UTC):** a scratch config that wraps the real `vite.config.ts` and
adds this plugin (`BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --config <scratch>/vite.preload.config.mts`). The built
`index.html` carries exactly two links (`fraunces-latin-wght-normal-….woff2`, `inter-latin-wght-normal-….woff2`).
Chromium, cold visits at 1440 px on `/`, `/verse/BG_2_13`, `/lectures`: each file is fetched once (the preload is used
by the @font-face, `crossorigin` matches), at 100–140 ms instead of 400–915 ms; no "preloaded but not used" warning;
first paint unchanged within the noise of a busy machine. Check after the change: the same three pages, DevTools
Network — the two files start right after the HTML and are not fetched twice. No answer needed; tell the coordinator
when it is in.
