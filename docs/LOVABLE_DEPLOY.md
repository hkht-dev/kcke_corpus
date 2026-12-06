# Vāṇī Atlas on Lovable — deploy runbook

The site is hosted by Lovable from its own repository **`hkht-dev/v-atlas`** (a TanStack Start template that builds to a
Cloudflare Worker). This repository (`kcke_corpus`) stays the source of truth for the app **and** for the data:

- the **app** is copied on top of the Lovable repository by `lovable/apply_overlay.sh` (re-runnable);
- the **data** (about 7 GB on disk, 6 GB of it the raw stage 4 files) is never copied. The Lovable site streams it
  from this repository on GitHub through a small server-side proxy with edge caching.

```
browser ──/verse/BG_2_13──▶ Worker: TanStack route  src/routes/$.tsx  → HTML shell (head + splash)
        ◀── client JS ────  src/vani/VaniHost.tsx → lazy src/vani/VaniApp.tsx = our react-router app (client only)
browser ──/index/… /corpus/… /kg/… /pagefind/…──▶ Worker: src/routes/{index,corpus,kg,pagefind}/$.ts
                                                  → access pass checked (src/vani/server/access.ts)
                                                  → src/vani/server/data-proxy.ts → raw.githubusercontent.com
browser ──/api/access/session──▶ Worker: src/routes/api/access/session.ts → src/vani/server/access.ts
```

## 1. Sync the app into the Lovable repository (repeat after every change here)

```sh
git -C ../v-atlas pull --ff-only                 # take Lovable's own commits first (never rebase / force-push there)
lovable/apply_overlay.sh ../v-atlas              # copies the app, merges dependencies, runs `bun install` if needed
cd ../v-atlas
bunx vite build && bunx tsc --noEmit             # both must pass; the build also regenerates src/routeTree.gen.ts
git add -A && git commit -m "Sync Vāṇī Atlas from kcke_corpus" && git push   # a NORMAL push to the default branch
```

`apply_overlay.sh <clone> [--dry-run] [--no-install] [--force] [--no-pin | --data-ref <commit>]` — what it does, every time:

| Step | Detail |
| --- | --- |
| app source | `src/lib`, `src/components`, `src/features`, `src/App.tsx`, `src/vite-env.d.ts`, `src/index.css` (its `@import "tailwindcss";` line is commented out — `src/styles.css` imports Tailwind). `__smoke*` scratch files are skipped. |
| public assets | everything in `public/` **except** `corpus*`, `index*`, `kg*`, `pagefind*` (data, incl. scratch copies like `pagefind.tmp/`), `og/` (the link-preview pictures of an open build: they name what is inside, and the locked site shows none), `_redirects` (Netlify-style SPA fallback, meaningless here), hidden and `.tmp` / `.bak` / `.old` names, files > 5 MB and folders > 200 files / 20 MB. |
| overlay | `lovable/overlay/**` → same paths in the clone (routes, including `src/routes/api/access/session.ts`; `src/vani/**` with the access guard and the data proxy; `src/router.tsx`, `src/styles.css`, `.env.example`; and `src/features/me/supabaseClient.ts`, which replaces the app's own so that the app uses Lovable's generated client and its managed sign-in). |
| data snapshot | writes the newest **pushed** commit of `kcke_corpus` that changed `public/index`, `public/corpus`, `public/kg`, `public/pagefind` or `data/stage4` into `src/vani/data-ref.ts`; the data proxy reads that commit (see §4 "New data release"). The script prints the commit and warns about uncommitted or unpushed data. |
| `package.json` | adds what the app needs and Lovable lacks (see §5). Lovable's versions of everything it already has are kept. The lockfile is refreshed with `bun install` (the template is locked with bun; do not commit a `package-lock.json`). |
| `tsconfig.json` | sets 7 extra-strict flags to `false` and `lib` to ES2023 (see §5). |
| `.prettierignore`, `eslint.config.js` | our folders are excluded so `npm run format` / `lint` in the Lovable repo never restyle code that is synced from here. |
| clean-up | files installed by an earlier run that no longer exist here are removed. The list lives in `.vani-overlay.json` in the clone (commit it). |

Safety rules built into the script:

- It **replaces only five Lovable files**: `src/router.tsx`, `src/routes/__root.tsx`, `src/routes/index.tsx`,
  `src/styles.css`, `public/robots.txt`. Each is checked against the sha256 of the template version the overlay was
  derived from; if Lovable changes one of them later the script **stops** and says so (port the change into
  `lovable/overlay/…`, then add the hash to `OVERLAY_REPLACES`, or pass `--force`).
- It never writes to `src/components/ui/**` (shadcn), `src/integrations/**`, `supabase/**`, `drizzle/**`, `.env`
  and `.env.*` (but `.env.example`), `.lovable/**`, `AGENTS.md`, `bun.lock`, `bunfig.toml`, `components.json`,
  `vite.config.ts`, `src/server.ts`, `src/start.ts`, `src/routeTree.gen.ts`, and it refuses to overwrite any other file that exists in the clone and that it did not
  install itself. It deletes only files listed in its own manifest.
- A dependency is "ours" only while `package.json` still carries the exact range the script wrote; if Lovable edits
  it, it becomes Lovable's and is left alone.

## 2. One-time setup in Lovable

1. **GitHub**: Project settings → Git (done: `hkht-dev/v-atlas`, branch `main`).
2. **Secrets** (Project Settings → Secrets; the preview sees them at once, the published site after a re-publish):

   | Name | Value |
   | --- | --- |
   | `GITHUB_DATA_TOKEN` | optional today: `hkht-dev/kcke_corpus` is public, so the proxy works without it (verified). Add a fine-grained personal access token, **read-only "Contents"** on that repository only, for GitHub's higher rate limit — it becomes **required** the day the repository is made private. |
   | `DATA_REF` | normally **unset**. Each sync records in `src/vani/data-ref.ts` the newest pushed commit of `kcke_corpus` that changed a data folder, and the release reads exactly that commit. Set `DATA_REF` only to read something else: a commit or tag (fixed), or a branch name (the site then follows the branch, and a changed file can take up to 24 h to appear). Without a recorded commit the built-in fallback is the branch `claude/kind-dirac-nvp8a3`. |
   | `DATA_REPO` | only if the data moves; default `hkht-dev/kcke_corpus`. |

   The ref must contain `public/index/**`, `public/corpus/stage3/**`, `public/kg/**`, `public/pagefind/**` and
   `data/stage4/**`. Check `.git/info/exclude` and `.gitignore` here: a folder excluded from git is a 404 on the site.
   State on 2026-12-06 (commit `5d07fec`, 06:24 UTC): all five folders are on the branch — `public/index` (4,437
   files), `public/corpus/stage3` (32,705), `public/kg` (31,490), `public/pagefind` (11,531) and `data/stage4`
   (50,933). These counts change with every sync; `git ls-tree -r HEAD --name-only <folder> | wc -l` gives them.
3. **Database and sign-in**: Lovable Cloud is enabled (Lovable committed `.env` with `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` — Lovable-managed, never edit). The app's one client
   is `src/features/me/supabaseClient.ts`; on Lovable the overlay's copy of that file hands over Lovable's generated
   client (same variables, same session as the managed sign-in), and `src/features/me/supabase.ts` keeps the sign-in
   state on top of it. **The site is a private library**: with those variables
   present every page shows the sign-in landing page, and the server refuses the data files without an access pass
   (`docs/LOVABLE_SUPABASE.md` is the full guide: approving people, administrators, hand-over, troubleshooting).
   The tables are **not** created by the overlay (AGENTS.md there forbids adding `supabase/migrations/` by hand): the
   SQL of `supabase/migrations/0001_init.sql`, `0002_highlights.sql`, `0003_access.sql` and
   `0004_delete_my_data_highlights.sql` is applied to the Lovable Cloud database, in that order (all four are applied
   on the live project; each can be run again safely).
4. **Publish** in Lovable. Then check, signed out:
   - `/` and `/verse/BG_2_13` show the sign-in landing page (no text of the library);
   - `curl -s https://<site>/api/access/session` → `{"ok":true,"enforced":true,"ready":true,"valid":false}`
     (`enforced:false` = the lock is off; `ready:false` = the lock is on but its settings are incomplete, nobody can
     get in — see the support codes in `docs/LOVABLE_SUPABASE.md`);
   - `curl -i https://<site>/index/manifest.json` → `401` `{"error":"access_required"}`.
   And signed in as an approved member: the home page, `/verse/BG_2_13` (hard reload), `/search?q=krsna`; in the
   browser's network panel a data file answers `200` with `x-data-ref: <first 12 characters of the data commit>` and
   `x-data-cache: MISS`, then `HIT`. Administrators see the state of the server lock on `/admin/access`.

## 3. How the pieces work

- **Routing.** `src/routes/index.tsx` (`/`) and `src/routes/$.tsx` (everything else) render `VaniHost`, which shows a
  splash on the server and mounts the react-router app in the browser (`<ClientOnly>` + lazy import guarded by
  `import.meta.env.SSR`, so no app code is in the Worker bundle). `<div id="root">` is kept because `Layout.tsx`
  observes it.
- **No fighting between the two routers** (`src/vani/router-options.ts`, used by `src/router.tsx`):
  TanStack Router gets an in-memory history in the browser, so after hydration it never sees a URL change, never
  re-matches (which would remount the app), never resets scroll and never rewrites the address bar. Query strings are
  passed through byte for byte — otherwise TanStack **redirects** requests whose query string is not in its own
  JSON-ish canonical form. `scrollRestoration` is off. Consequence: a page added later as a native TanStack route must
  be reached with a full page load (`<a href>`), not client-side navigation.
- **Data proxy** (`src/vani/server/data-proxy.ts`): GET/HEAD only (others 405); path validated segment by segment (no
  `..`, no hidden files, no encoded separators); `/corpus/stage4/x` → `data/stage4/x`, everything else →
  `public/<prefix>/x`; Content-Type by extension (`.json`, `.js`, `.css`, `.txt`, `.wasm`; Pagefind's `.pf_*` /
  `.pagefind` and unknown → `application/octet-stream`); edge lifetime one day for a moving ref and thirty days for a
  pinned commit (the normal case, see §4), `Cache-Control: private, max-age=300` towards the reader while the lock is
  on; Workers Cache API when present (key includes repo + ref); every answer names its snapshot in `X-Data-Ref`; 404s
  passed through and
  remembered for 60 s; after three refusals in a row (401/403/429) from GitHub it stops asking for 30 s and answers
  503 with `Retry-After: 30`. Secrets are read with
  `process.env["…"]` inside the handler (plus the Cloudflare env binding as a fallback). The token is only ever sent
  to `raw.githubusercontent.com`. Response header `x-data-cache: HIT | MISS | NEGATIVE` helps debugging.
- **`DATA_ORIGIN`** (optional) replaces GitHub with any base URL that serves the site layout, e.g. a CDN — or for a
  local test: `python3 -m http.server 9123 -d public` → `DATA_ORIGIN=http://127.0.0.1:9123`
  (`DATA_ORIGIN_STAGE4=http://127.0.0.1:9124` for a server over `data/stage4`).
- **Styles.** `src/styles.css` is the one Tailwind entry: Tailwind + `tw-animate-css` + `./index.css` (ours) + a small
  bridge that maps shadcn's tokens onto our theme. Where both systems use a name, ours wins: `muted` (a text colour
  here, a background in shadcn), `accent`, `ring`, `chart-1…5`. The radius scale stays at Tailwind's defaults.

## 4. Changing things later

- **Normal flow:** edit in `kcke_corpus` → `lovable/apply_overlay.sh ../v-atlas` → build → commit → push.
- **That flow as one tested command, with the tests of the lock:** `npm run release` — see `docs/RELEASING.md`.
- **Edited in Lovable instead?** Port the change back here (same relative path under `src/`), otherwise the next sync
  overwrites it. `src/index.css` in the Lovable repo differs from ours by one line (the Tailwind import).
- **Lovable changed its template files / package.json?** `git pull --ff-only` in the clone first, then run the script;
  it merges `package.json` again and stops if one of the five replaced files changed upstream.
- **New data release:** push the data to `kcke_corpus` FIRST, then run the sync, build, commit, push and publish.
  The sync records the newest pushed commit that changed a data folder (`src/vani/data-ref.ts`; the script prints it
  and warns when data is uncommitted or unpushed), so the published app and its data always change together: the
  cache key contains the commit, every file is fresh at once, and files of a commit are kept at the edge for 30 days
  because they can never change. A sync that changes only the app keeps the same commit, so the cache stays warm.
  Every data answer carries `X-Data-Ref` (first 12 characters of the commit) — the quickest way to see which data a
  deployment serves. Browsers keep a data file for 5 minutes, and the offline cache shows the previous copy once
  before it updates, so a returning reader may need one reload to see new data.
  `--no-pin` syncs without recording a commit; `--data-ref <40-hex commit>` records a chosen one.

## 5. What the overlay adds to Lovable's configuration

- **Dependencies added** (floor at the major on purpose: Lovable's `bunfig.toml` refuses versions published in the last
  24 h, so `^15.0.1` failed while `^15.0.0` installs; `bun.lock` pins the exact versions):
  `@fontsource-variable/fraunces ^5`, `@fontsource-variable/inter ^5`, `@fontsource-variable/source-serif-4 ^5`,
  `@fontsource/noto-serif-bengali ^5`, `@fontsource/noto-serif-devanagari ^5`, `@tanstack/react-virtual ^3`, `d3 ^7`, `d3-sankey ^0.12.3`,
  `framer-motion ^15`, `globe.gl ^2`, `html-to-image ^1`, `react-router-dom ^7`, `three ^0.187.0`,
  `topojson-client ^3`, `world-atlas ^2`, `zustand ^5`; dev: `@types/d3 ^7`, `@types/d3-sankey ^0.12.5`,
  `@types/three ^0.187.0`, `@types/topojson-client ^3`.
- **Changed:** `lucide-react ^0.575.0 → ^1` (the icons used by Lovable's shadcn components exist in both majors; the
  script re-checks them against our version on every run and prints any that is missing).
- **Kept from Lovable:** `react`, `react-dom`, `@tanstack/*`, `@supabase/supabase-js`, `clsx`, `cmdk`, `date-fns`,
  `tailwind-merge`, `tailwindcss`, `vite`, `typescript` (5.9 — our code type-checks under it without source edits).
- **tsconfig:** `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`,
  `noImplicitReturns`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `noUncheckedSideEffectImports` → `false`
  (the app is written for plain `strict`), `lib` → ES2023. Lovable's build does not run `tsc`; this keeps
  `tsc --noEmit` meaningful for whoever edits there.

## 6. Limits, risks, not verified locally

- **Verified locally** (clean checkout of commit `2ccb679` of the Lovable repository): `bun install --frozen-lockfile`,
  `vite build`, `tsc --noEmit`; then the built Worker bundle, driven from Node with a Cloudflare-style
  `fetch(request, env, ctx)`, and the dev server (`vite dev`, which is what Lovable's preview runs) — both reading
  the real data from GitHub with no settings at all (public repository, default branch, no token): pages, a verse,
  search, a stage 4 file, in-app navigation without remount.
- **Not verified:** Lovable's own build pipeline and edge; that `caches.default` is available there (a stand-in was
  used; if it is missing, GitHub is asked once per file per browser cache window — watch the rate limit below); the
  token path against real GitHub (the `Authorization` header was checked against a stub only).
- **GitHub rate limits:** raw.githubusercontent.com allows roughly 5,000 authenticated requests per hour per token.
  Without a token the anonymous limit applies — lower, unpublished, and counted per outgoing address of the hosting.
  A cold cache plus a crawler can use that up; the proxy then answers 503 for 30 s at a time. If this bites, move
  the data to a bucket / CDN and set `DATA_ORIGIN`.
- **Service worker (`public/sw.js`)** keeps working, but its offline fallback serves the last HTML shell for every
  route; with server-rendered heads this is untested offline.
- **Root-mounted server routes:** the proxy answers at `/index`, `/corpus`, `/kg`, `/pagefind` (the app and Pagefind
  ask for these paths). Lovable's own convention is `src/routes/api/`; if its edge ever stopped routing root paths
  to the Worker, mount the same handlers under `/api/data/…` and set `VITE_INDEX_BASE`, `VITE_CORPUS_BASE`,
  `VITE_KG_BASE`, `VITE_STAGE4_BASE` and `VITE_PAGEFIND_BASE` (build-time variables read by the app).
- **`index.html`, `src/main.tsx` and `vite.config.ts` of this repository are not used on Lovable.** The entry is
  `src/vani/VaniApp.tsx` (the same providers as `main.tsx` — add a provider there too when one is added to
  `main.tsx`), and the document head comes from `src/routes/__root.tsx` and `src/routes/index.tsx` in the overlay.
  Mirrored there: the plain title and description ("A private library, by invitation."), the `robots`
  (`noindex, nofollow`) and `color-scheme` metas, and the theme boot script (`THEME_BOOT`: it puts the saved theme on
  `<html>` before the stylesheet paints, so a light / sepia reader sees no dark flash on a hard load, keeps
  `theme-color` in step and makes embed frames transparent); on top, every page the server renders carries the header
  `X-Robots-Tag: noindex, nofollow`. All of this is on the published page (checked from outside, 6 Dec 2026).
  Not mirrored: the part of `index.html`'s boot script that keeps the canonical link and `og:url` on the current route,
  the `<noscript>` text, and the pages written by the prerender plugin (a locked build has none anyway). The overlay
  sets no `og:image` on purpose (`__root.tsx` explains why); on `/` Lovable's hosting adds the project's own preview
  picture by itself. Port head changes into `lovable/overlay/src/routes/__root.tsx` by hand.
- **A head per page** (title / description / og tags for `/verse/:id`, `/letters/:id`, … rendered on the server)
  is not built, and must not be while the library is private: anyone can read a page's head without signing in, and
  link previews show it, so it would tell a visitor who is not let in what the page holds (owner's decision of
  6 Dec 2026, `CLAUDE.md` rule 3). Every page is served with the site-wide plain head; inside, the app sets
  `document.title` in the browser. Only if the library is ever opened (`HANDOFF.md` §8, decision 7) would the hook be
  a `loader` + `head()` on `src/routes/$.tsx` that reads through `proxyData`.
- `vite preview` does not work with this template (it looks for `dist/server/server.js`, which is never produced).
  `vite dev` needs file watchers; on a machine that has run out of them, start it with
  `CHOKIDAR_USEPOLLING=1 bunx vite dev`.
