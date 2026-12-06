# docs-guides — hand-back (running record)

Package: the guides under `docs/**` (except `docs/audit/**`, FEATURE_TRACKER.md, STATUS_REPORT.md, DESIGN_RULES.md,
RELEASING.md, UPSTREAM_REPORT.md) where they say something untrue or stale. Each correction is checked against the code
or the data, never against another document.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/docs-guides`.

## State — 06:45 UTC

- In progress: the read-through of the first-read guides against the code (docs-guides-x4 …).

## Done

- A10d-22 fixed — docs/AUDIT_PROMPT.md (clock-time sentence; verify_live.sh argument; flow count → `--list`).
- A8b-29 fixed — docs/SEO.md example domain → example.org; docs-guides-x1 fixed — SEO.md index.html defaults, theme
  colours, robots rules.
- A9a-26 fixed — docs/LOVABLE_DEPLOY.md "not mirrored" sentence; index.html noscript sentence (shared-build's file,
  one-line Edit).
- A10d-03 fixed — docs/LOVABLE_SUPABASE.md §2 seat state, §12 tested/not tested; docs-guides-x2 fixed — §1 visitor row
  and §6 share pictures (owner's decision of 6 Dec).
- A4b-13 partly — docs/SEM_NOTES.md status, §11, §12; CloseInMeaning.tsx comment (sem's file); HANDOFF lines 81/279/295
  → request `requests/docs-records--docs-guides--A4b-13.md`.
- A10d-19 partly — docs/DATA_PIPELINE.md (sync_source.sh, sem builder, kg ← stage 3, record formats, counts);
  README.md → request `requests/docs-records--docs-guides--A10d-19.md`.

- A6b-01 fixed — docs/STAGE4_LINKS.md: every figure recomputed from public/index/stage4/summary.json (21:10:23Z,
  4dae31fe7d87), note under "Numbers" on where they come from; request `requests/pipeline--docs-guides--A6b-01.md`
  (optional generated block, not blocking).
- docs-guides-x3 fixed — docs/LOVABLE_SUPABASE.md §9 (answer to `requests/docs-guides--me-page--A7b-27.md`): the four
  device-only keys, `vani-time` keeps 150 pages, DEVICE_TRACES note; the suggested privacy statement matches /me
  (hosting's statistics script, "the site's own code has no trackers", who can read the copy).
- A8b-08 needs-owner — draft `docs/LETTERS_AND_PEOPLE.md` (facts checked, six points to decide, how to build it
  without touching the mirrors); request `requests/docs-records--docs-guides--A8b-08.md` (open decision 12, §10 row,
  tracker).
- A6b-16 partly — the list is upstream's (`docs/UPSTREAM_REPORT.md`, `scripts/overrides/source_errata.json`, 45 of
  the 46 verses; CC_MADHYA_06_261 probably as printed); left: the page note (upstream's requests to index-a and
  reader-verse) and the owner sending the report. Answer in `requests/docs-guides--upstream--A6b-16.md`.

## Left

The first-read guides against the code (docs-guides-x4 …): LOVABLE_DEPLOY.md (size, counts, og/ skip, fallback
branch, client file, per-page heads), BUILD_BRIEF.md, INDEX_NOTES.md, SEARCH_NOTES.md (KG_PIPELINE.md is generated —
index-a's A10c-15).
