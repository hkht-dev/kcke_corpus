# shared-build — hand-back

Package: embeds, service worker, install manifest, robots, build settings.
Owns `src/features/embed/**`, `public/sw.js`, `public/embed.js`, `public/manifest.webmanifest`, `public/robots.txt`,
`vite.config.ts`, `index.html`. Finished 6 Dec 2026, 06:40 UTC. Nothing released; nothing written to git.

## Result: 16 findings — 9 fixed, 4 partly, 2 upstream, 1 needs-owner
| ID | status | in one line |
|---|---|---|
| A8b-10 | fixed | locked site: no Embed button, /embed says "Embeds are paused…" (no frames, no snippet); embed.js keeps the quote unless the card shows the item (merged A15-14) |
| A15-03 | fixed | locked /embed starts no preview frames |
| A9d-24 | fixed | Bengali face and `lang="bn"` for Bengali script in the verse card and the home verse of the day |
| A9d-02 | fixed | no rendered use of `--c-convo` left (not-found tile, talk card, swatch, home canvas) |
| A8b-09 | fixed | robots.txt `Disallow: /` (no list of private pages) |
| A8b-20 | fixed | this repository's build is locked by default; an unlocked build that would carry the library stops |
| A9a-24 | fixed | manifest colours = dark theme `#0a0b14`; shortcuts gone (one splash colour for all is a manifest limit) |
| O-07 | fixed | manifest without categories and shortcuts; robots.txt says nothing |
| A9a-27 | fixed | after one visit the app starts offline (code kept on install and from the page's own list) |
| A9a-19 | partly | knowledge layer, stage 4, searches kept and open offline; header "Offline" sign asked of shell-header |
| A9c-21 | partly | built; on the locked site the search index is kept only where Pagefind runs on the page (lock rule) |
| A9c-11 | partly | worker side done (ASSETS_MAX 400, kg/stage4/search kept); owner's network-panel check left |
| A9c-17 | partly | chunk groups measured and rejected (more files per page); package.json asked of qa-smoke |
| A12-06 | upstream | 17 BG purports + 9 prose chapters end with the next heading; display asked of reader-verse, reader-books |
| A7a-16 | upstream | duplicate songs (pairs in the status line); `sameText` note asked of songs |
| A15-01 | needs-owner | the published bundle is cut by Lovable's own vite.config.ts (rule 5, PROTECTED) |

## What changed
- **Embeds** (`src/features/embed/`): `EmbedButton` renders nothing and `EmbedPage` shows only the pause notice while
  `accessRequired` (sign-in configured, `VITE_REQUIRE_ACCESS` not 0). Verse card: Bengali/Devanāgarī by script. Talk
  card tone `var(--c-lectures)`. Each card reports `shown` with its height; `public/embed.js` swaps the quote for the
  frame only on `shown: true`.
- **Service worker** (`public/sw.js`): new caches `vani-kg-v1` (400), `vani-stage4-v1` (50), `vani-search-v1` (400);
  `vani-index-v1` now capped at 400 (me-page's request, answered in its file); `ASSETS_MAX` 400. Search files named by
  content: cache-first; Pagefind's entry file (asked for with a new `?ts=`): network-first, one kept copy for no
  connection. Code is kept on install (what the kept shell names) and on the page's message `vani-keep-code` — only
  same-origin `/assets/**` and fonts, never a data address. The pass rules are unchanged and apply to every data cache.
- **Build** (`vite.config.ts`, `index.html`): noindex and no HTML comments in every build but an open one; prerender
  only in an open build; a build that copies `public/` with neither sign-in nor `VITE_REQUIRE_ACCESS=0` stops.
- **Manifest / robots**: name and description unchanged ("Vāṇī Atlas", "A private library, by invitation.").

## Foreign files touched (small Edits)
- `src/components/NotFound.tsx` (shell-features): Explore tile `text-convo` → `text-muted` (A9d-02).
- `src/features/home/Constellation.tsx` (home-journeys-network): `--c-convo` → `--c-songs` (A9d-02).
- `src/features/home/Home.tsx` (home-journeys-network): verse of the day, Bengali face and `lang="bn"` (A9d-24).
- `src/features/me/Tracker.tsx` (me-data): after registering the worker, posts the files the page loaded (A9a-27).
- `docs/audit/fix/requests/shared-build--me-page--A7b-05.md`: my answer appended (done).

## Requests written
`reader-verse--shared-build--A12-06.md` (with code), `reader-books--shared-build--A12-06.md`,
`songs--shared-build--A7a-16.md`, `qa-smoke--shared-build--A9c-17.md`, `shell-header--shared-build--A9a-19.md`,
`docs-records--shared-build--rows.md` (tracker rows 9.5, 10.1, 10.2, 10.5; row 10.5's robots text is out of date).

## How it was checked
The live tree did not build at 06:20–06:35 (another builder's half-written exports: `firstOfKind` in
`src/features/search/pagefind.ts`, `claimDevice` in `src/features/me/sync.ts`). My builds stubbed those two exports in
the scratch build only (`tools/expbuild.mjs` in my scratch folder); the repository was not changed for it.
- Plain build in Chromium: 9/9 embed checks; 7/7 worker checks (one visit → offline start; knowledge and search
  opened online open offline; code caches hold no data address).
- Locked build (mock sign-in values, `mock_login_backend.mjs`, approved reader): 3/3 (no Embed button, no menu link,
  /embed paused with 0 frames). Built head: `noindex, nofollow`, no comments, title and description only.
- Build kinds: no settings + public copied → stops with the message; open build → `index, follow` + descriptive
  noscript. Type check: no error in my files or the four foreign files (the tree has 6 errors in other packages).

## Not checked
The `INDEX_MAX` trim itself (needs 400+ index files; same `trim()` as the texts' cache). The published site (needs a
release). The iPhone status-bar style (owner check, A9a-24). The lock suites (coordinator, below).

## For the coordinator
1. Run both lock suites on the release that carries `public/sw.js` (scripts/release/), and check in the browser:
   after sign-out (and at a denied check) no `vani-index-v1`, `vani-corpus-v1`, `vani-kg-v1`, `vani-stage4-v1` or
   `vani-search-v1` remains (lockDevice empties every `vani-*` but shell and assets); a signed-out request to a kept
   `/kg/…` or `/pagefind/…` file while online gets the server's 401, not the kept copy; `vani-assets-v1` and
   `vani-shell-v1` hold no `/index`, `/corpus`, `/kg` or `/pagefind` address after a signed-in visit.
2. Owner decisions: A15-01 (may Lovable's vite.config.ts get build options?); open decision 7 (may any embed be
   public?); whether the worker may keep cookie-only search answers on the locked site (A9c-21, lock-server).
3. After the release: `scripts/ops/verify_live.sh` (robots `Disallow: /`, manifest name/description).
