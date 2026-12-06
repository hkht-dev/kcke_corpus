# shared-build — hand-back (running record)

Package: embeds, service worker, install manifest, robots, build settings.
Owns `src/features/embed/**`, `public/sw.js`, `public/embed.js`, `public/manifest.webmanifest`, `public/robots.txt`,
`vite.config.ts`, `index.html`.

## State
- **In progress (06:20):** code changes written (not yet checked in a browser): embeds paused while locked
  (`src/features/embed/paused.ts`, EmbedButton, EmbedPage), Bengali face in the verse card, talk tone, embed.js keeps
  the quote until the card shows the item, sw.js (knowledge layer, stage 4, search kept; code kept after one visit;
  ASSETS_MAX 400), Tracker.tsx posts its loaded files to the worker, vite.config.ts (locked by default, stop on an
  unlocked deployable build), index.html noindex by default, manifest (colours, no categories/shortcuts), robots.txt
  `Disallow: /`. Next: chunk groups in vite.config.ts (A9c-17), then build the plain and a locked variant, check in
  the browser, mark.
- **Done (marked):** —
- **Left:** all 16 findings to be marked.

## Foreign files touched (small Edits)
- `src/components/NotFound.tsx` (shell-features): tile "Explore" `text-convo` → `text-muted` (A9d-02).
- `src/features/home/Constellation.tsx` (home-journeys-network): `--c-convo` → `--c-songs` (A9d-02).
- `src/features/home/Home.tsx` (home-journeys-network): verse of the day — Bengali face and `lang="bn"` for Bengali script (A9d-24).
- `src/features/me/Tracker.tsx` (me-data): after registering the worker, posts the files the page loaded (A9a-27).

## Log
- start: scratch folder /tmp/claude-0/s/770239987828/scratchpad/w5/shared-build created; ports 5364, 5365.
- 06:05 type check clean for my files; plain build OK (Vite's build lock: retry while another builder builds).
