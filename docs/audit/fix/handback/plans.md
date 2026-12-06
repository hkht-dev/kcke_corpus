# Hand-back — package `plans` (roadmap U9, parts 2 and 3) — IN PROGRESS

Started 6 Dec 2026, 08:18 UTC. Owner of `src/features/plans/**` and `scripts/qa/flows/audit-plans.mjs`.
Scratch `/tmp/claude-0/s/770239987828/scratchpad/w5/plans` (ports 5346 / 5347).

## Done
- (nothing yet) Read: ROADMAP §U9, BUILDER_BRIEF, BUILD_BRIEF, DESIGN_RULES, hand-backs of me-data, me-page,
  highlights; `src/features/me/{store,sync,supabase,mydata,Tracker,stats,paths}.ts`, the mock login backend.

## In progress
- Design: the place a reader stopped travels in the account's existing `saved_items` table (one row per device of a
  reserved kind, payload in `note`; no database change); plans are plain data over the progress the site already keeps.

## Left
- Everything below the design. The flow file is developed in the scratch folder and moved into
  `scripts/qa/flows/audit-plans.mjs` only when it passes against a build of the current tree (coordinator, 08:18);
  the links (menu, palette, /me, smoke) go in only when the pages work.
