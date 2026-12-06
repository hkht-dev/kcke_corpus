# docs-guides — hand-back (running record)

Package: the guides under `docs/**` (except `docs/audit/**`, FEATURE_TRACKER.md, STATUS_REPORT.md, DESIGN_RULES.md,
RELEASING.md, UPSTREAM_REPORT.md) where they say something untrue or stale. Each correction is checked against the code
or the data, never against another document.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/docs-guides`.

## State — 06:22 UTC

- In progress: A6b-01 — docs/STAGE4_LINKS.md figures against public/index/stage4/summary.json.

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

## Left

A6b-01, A8b-08, A6b-16; then the first-read guides against the code (docs-guides-x3 …): LOVABLE_DEPLOY.md (counts,
og/ skip, per-page heads), BUILD_BRIEF.md, INDEX_NOTES.md, KG_PIPELINE.md, SEARCH_NOTES.md.
