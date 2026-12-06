# SEO & link previews

> **Status (5 December 2026): the library is private.** Reading requires sign-in and approval, so none of what is
> described below is active on the published site: a locked build is not prerendered, has no sitemap, sends
> `noindex, nofollow` on every page (`lovable/overlay/src/routes/__root.tsx`; `vite.config.ts` does the same for a
> locked build of this repository) and `public/robots.txt` closes the data folders. This document describes the
> OPEN build — it becomes relevant again only if the owners decide to open the library to the public.


Vāṇī Atlas is a client-rendered React app. Search engines can run JavaScript, but link-preview scrapers
(WhatsApp, X, Slack, iMessage, Telegram, Facebook, LinkedIn…) cannot: they fetch the URL once and read the
`<head>`. So after `vite build` a **prerender step** writes a small static HTML file for every item at its
own route. The app itself is unchanged.

| File | Purpose |
|---|---|
| `scripts/prerender.mjs` | the prerender (Node ≥ 18, no dependencies, worker threads) |
| `scripts/seo/vite-plugin-prerender.mjs` | runs it automatically at the end of `vite build` |
| `scripts/seo/build_og.mjs` + `scripts/seo/og-templates/card.html` | generator for the preview images |
| `public/og/*.png` | the six 1200 × 630 preview images |
| `public/robots.txt` | crawl rules (the `Sitemap:` line is rewritten at build time) |
| `index.html` | site-wide default meta, theme colour, canonical handling, `<noscript>` note |

## What is generated

| Route | File written | Count |
|---|---|---|
| `/verse/{id}` | `dist/verse/{id}/index.html` | 20,301 |
| `/lectures/{id}` | `dist/lectures/{id}/index.html` | 3,854 |
| `/letters/{id}` | `dist/letters/{id}/index.html` | 6,582 |
| `/books/{code}/{stem}` | `dist/books/{code}/{stem}/index.html` | 402 |
| `/read`, `/read/{book}`, `/read/{book}/{divKey}`, `/books`, `/books/{code}`, `/lectures`, `/letters`, `/qa`, `/timeline`, `/globe`, `/people`, `/dictionary`, `/slokas`, `/explore`, `/journeys`, `/today`, `/about`, `/open-data`, `/whats-new` | `dist/<route>/index.html` | 335 |
| `/` (also the SPA fallback shell) | `dist/index.html`, rewritten in place | 1 |
| — | `dist/sitemap.xml` (index) + `dist/sitemaps/*.xml` (≤ 20,000 URLs each) + `dist/robots.txt` | 31,475 URLs |

Each file is `dist/index.html` (the built template, so it boots the app exactly as before) plus:

- a specific `<title>` and `<meta name="description">` (plain text, markdown stripped, cut at a word near 155 characters);
- `<link rel="canonical">` — absolute, without trailing slash, ids percent-encoded (some lecture ids contain diacritics);
- Open Graph and Twitter card tags: `og:site_name`, `og:type` (`article` for items, `website`/`book` for sections),
  `og:title`, `og:description`, `og:url`, `og:image` (+ width, height, alt), `article:published_time` for fully dated
  letters and talks, `twitter:card = summary_large_image`, `twitter:image` (X falls back to the `og:` title and description);
- JSON-LD (`@graph`): verses → `CreativeWork`, letters and talks → `Article` with `datePublished`, book chapters → `Chapter`,
  section pages → `CollectionPage` / `Book` / `Chapter`; always `name`, `author` "A. C. Bhaktivedanta Swami Prabhupāda",
  `isPartOf`, `inLanguage`, `copyrightHolder` "The Bhaktivedanta Book Trust International, Inc.", plus a `BreadcrumbList`.
  The home page carries a `WebSite` object with a `SearchAction`;
- a readable excerpt inside `<div id="root">`: an `<article>` with breadcrumb links, one `<h1>` and about the first 1,500
  characters — verses: Devanagari/Bengali + IAST text, translation, start of the purport; letters: recipient, date, place and
  the start of the body; talks: title, kind, date, place and the opening; chapters: the opening. Chapter and book pages list
  links to all their verses / chapters, so the whole corpus can be crawled (and read) without JavaScript.

React is mounted with `createRoot`, which simply replaces whatever is inside `#root` — there is no hydration and so no
hydration mismatch. People with JavaScript see the excerpt for a moment (styled with the theme fonts and colours), then the
app; people and crawlers without JavaScript see real text and working links.

Everything is read from the untouched mirror `public/corpus/stage3/**` (or `dist/corpus/stage3/**`). The generated indexes in
`public/index/**` are optional extras: `manifest.json` gives the sync date used as `lastmod`, `verses/toc` and `books.json`
give chapter titles and order. The prerender works without them.

## How to run

```bash
npx vite build                      # writes dist/
node scripts/prerender.mjs          # ≈ 31,500 pages, ~230 MB of HTML, 6–15 s on 4 cores
```

Options: `--out=dist` · `--only=verses,letters,lectures,books,sections` · `--limit=N` (first N of each kind, for testing) ·
`--site=https://…` · `--workers=N` (default: up to 4; env `PRERENDER_WORKERS`) · `--quiet`.
The script is idempotent: it can be run again on the same `dist/` (it removes its own `<!--seo-->` / `<!--prerender-->` blocks first).
The sitemaps always list every route of the corpus, whatever `--only` / `--limit` say.

With the Vite plugin the second command is not needed — any host that just runs `vite build` gets the pages:

```ts
// vite.config.ts (abridged): the plugin is added only to an open build, made on purpose with VITE_REQUIRE_ACCESS=0;
// every other build gets privateHead() (noindex) and no prerender
import prerender from "./scripts/seo/vite-plugin-prerender.mjs";
plugins: [react(), tailwindcss(), stage4Files(), ...(open ? [openHead(), prerender()] : [privateHead()])],
```

`PRERENDER=0 vite build` skips it; `PRERENDER_ONLY=sections` / `PRERENDER_LIMIT=50` narrow it. A prerender error is logged
as a warning and never fails the build.

### Setting `SITE_URL`

Canonical URLs, `og:url`, `og:image`, JSON-LD and the sitemap must be absolute. The origin comes from the environment variable
`SITE_URL` (default `https://vani-atlas.lovable.app`, no trailing slash needed):

```bash
SITE_URL=https://example.org npx vite build         # with the plugin — put the domain you actually hold in place of example.org
SITE_URL=https://example.org node scripts/prerender.mjs
```

No custom domain is attached today (open decision 9 in `HANDOFF.md`), so leave `SITE_URL` unset: the default is the published
address. Set it in the host's build environment only once a domain the project holds is attached, then rebuild — otherwise
previews and canonicals keep pointing at the lovable.app address. (The prerender drops any `Sitemap:` line of
`public/robots.txt` and appends `Sitemap: <SITE_URL>/sitemap.xml`.)

## Preview images

`public/og/` holds six images: `default.png` (site and general pages), `verse.png`, `letter.png`, `talk.png`, `book.png`,
`explore.png` (timeline, globe, people, dictionary, explore, journeys, today). Regenerate them with

```bash
node scripts/seo/build_og.mjs       # [--only=verse,talk] [--out=public/og] [--keep-html]
```

It fills `scripts/seo/og-templates/card.html`, opens it in headless Chromium through Playwright and takes a 1200 × 630
screenshot. Fonts are the installed `@fontsource` files (Fraunces, Source Serif 4, Noto Serif Devanagari) inlined as `data:`
URLs — no network. Playwright is not a dependency of the site; the script uses the project's copy if there is one, otherwise
the global install (`npm i -g playwright && npx playwright install chromium`) or the Chrome at `$CHROME_PATH`.
The counts on the cards come from `public/index/manifest.json`. Files are 200–310 kB (WhatsApp ignores images above ~600 kB;
the glow is drawn as flat discs because large gradients triple the PNG size).

## How a preview happens

1. Someone pastes `https://…/verse/BG_2_13` into a chat.
2. The scraper requests that URL. The static host finds `verse/BG_2_13/index.html` and serves it (a real file wins over the
   SPA fallback rule `/* /index.html 200` in `public/_redirects`).
3. The scraper reads `og:title`, `og:description`, `og:image` and shows the card. No JavaScript runs.
4. A person who opens the link gets the same file; the app boots and replaces the excerpt.

Routes that are **not** prerendered (`/people/{slug}`, `/places/{slug}`, `/day/{date}`, `/dictionary/{word}`, `/compare/{id}`,
`/search`, …) are served the shell `dist/index.html` and therefore show the generic site card.

### `index.html`

- Plain defaults: the title "Vāṇī Atlas", the description "A private library, by invitation.", the same in `og:title` /
  `og:description`, `twitter:card = summary`, and **no** preview picture — by the owner's decision (6 Dec 2026) the public
  face of the private library says nothing about what is inside, and `public/og/*.png` name the collections. An open build's
  prerender writes its own title, description and `og:image` (`/og/<kind>.png`, absolute) into every page it writes,
  `/` included; the shell served for other routes keeps the plain defaults.
- **No static canonical.** The same file is served for every route without a prerendered page; a fixed canonical would tell
  search engines that all of those are duplicates of the home page. Instead a small inline script sets a self-referencing
  canonical, and keeps canonical + `og:url` in step with in-app navigation (browsers' share sheets use the canonical URL —
  without this, sharing after navigating would send the address of the page the visit started on). On prerendered pages the
  origin of the static canonical (= `SITE_URL`) is kept.
- `<html class="dark">` + `<meta name="color-scheme" content="dark light">`: dark is the app's default whatever the OS setting,
  so the first paint is dark instead of flashing the light tokens. The same script applies the saved theme (`vani-prefs` in
  localStorage) before React mounts and sets `theme-color` to match: `#fbf8f1` light, `#f3e9d2` sepia, the declared value
  (`#0a0b14`) in dark.
  (Media-query `theme-color` tags would follow the OS, not the app's own theme switch, and would be wrong for a dark app on a light phone.)
- `<noscript>` note under the excerpt.

### `robots.txt` and sitemaps

**Today `public/robots.txt` is the private library's**: it disallows the data folders (`/index/`, `/corpus/`, `/kg/`,
`/pagefind/`) and `/api/`, `/admin/`, `/embed/`, `/me`, `/login`, `/search`, and its comment says what to restore before the
library is opened. The prerender copies that file and only replaces its `Sitemap:` line, so an open build made today would
still ship the private rules. For an open site: **never disallow `/corpus/` or `/index/`** — the pages fetch those JSON files
in the browser, and Google must be able to fetch them too in order to render the pages. `sitemap.xml` is an index of `sitemaps/sections.xml`, `verses-1.xml`, `verses-2.xml`,
`lectures.xml`, `letters.xml`, `books.xml`; every URL has `lastmod` = the corpus sync date from `index/manifest.json`
(`source.commitDate`, else `generatedAt`, else today). Submit `https://<site>/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Checking

```bash
curl -s https://<site>/verse/BG_2_13 | grep -E '<title>|og:|canonical'     # what scrapers see
curl -sI https://<site>/og/verse.png                                        # 200, image/png
```

Preview debuggers: Facebook Sharing Debugger, LinkedIn Post Inspector, opengraph.xyz; structured data: Google Rich Results Test
and validator.schema.org. Scrapers cache for days — after changing a card, re-scrape in the debugger or share a URL with `?v=2`.

## Limits and future improvements

- **One image per kind, not per item.** A card showing the actual verse or the letter's first lines needs an image rendered on
  request — an edge function (e.g. Supabase Edge Function or the host's functions with `satori`/`resvg`, cached at the CDN) at
  something like `/og/verse/BG_2_13.png`, referenced from `og:image`. Generating 31,000 PNGs at build time (≈ 8 GB) is not practical.
- **Non-prerendered routes get the generic card** (people, places, days, dictionary words, search). People and places are the
  obvious next candidates: add them to `prerender.mjs` from `index/people.json` / `index/places.json`.
- **Size.** ≈ 31,500 extra files, ≈ 7 kB each (≈ 230 MB, ≈ 2.5 kB gzipped per request) next to the corpus mirror. Hosts with a
  file-count limit may need `PRERENDER_ONLY=…` or an edge function that renders the same HTML on request (the page builders in
  `prerender.mjs` are pure functions of one JSON file and would move there unchanged).
- **The host must serve `dir/index.html` for `/dir` before applying the SPA fallback** (Netlify, Cloudflare Pages, Vercel, GitHub
  Pages, S3/CloudFront and Lovable's static hosting do). Some hosts redirect `/verse/X` → `/verse/X/`; the canonical stays without
  the slash and the app's router accepts both.
- **Excerpts are static until the next build**; they change only when the corpus is re-synced, which is also when `lastmod` changes.
- **Only canonical / `og:url` follow in-app navigation.** Description and JSON-LD stay those of the entry page until a reload;
  crawlers load every URL fresh, so this does not affect indexing.
- **If `vite-plugin-pwa` (workbox) is ever enabled**, exclude the prerendered folders from the precache manifest
  (`globIgnores: ["verse/**", "lectures/**", "letters/**", "books/**", "read/**"]`), or every visitor would download them all.
- Not done: `hreflang` (single language), per-year landing pages for letters and talks, an RSS/Atom feed of the sync log.
