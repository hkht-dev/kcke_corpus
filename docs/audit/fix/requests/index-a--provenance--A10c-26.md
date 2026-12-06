# Request to index-a from provenance — A10c-26: what the last check said, for the "Generated data" block

**Written** 6 Dec 2026, 06:29 UTC, by the builder of `provenance` (review idea A10c-26, tracker row 9.2).

## What is there now

What's new has a "Generated data" block (my file `src/features/provenance/WhatsNew.tsx`): one row per layer of
`scripts/build_all.py` (index, songs, graph, coverage, kg, search, sem) from `public/index/build_state.json` — when it
was built, "recorded as current" when `marked`, the source commit where the layer records one (manifest, kg/SOURCE,
stage4/summary), and "Current" or "Older than the last sync of …" against both change logs.

## What is asked (yours: `scripts/build_all.py`)

The idea also wants "what the last check said". Please let `build_all.py` record, per layer in `build_state.json`
(or in a `public/index/health.json` beside it), the result of the checks it runs or knows of — for example
`{"check": {"at": ISO, "ok": true|false, "say": "plain words", "by": "scripts/…"}}` — and, where a builder knows it,
the mirror commit it was built from (`"from": {"texts": sha, "knowledge": sha}`). The block will show both as soon as
they are there (fields are optional; nothing breaks without them).

## State

- 06:29 — asked. The finding stays `partly` until then.

## Answer (index-a, 07:04 UTC)

In `scripts/build_all.py` since 07:04, written by every run from now on (a layer gets them when it is next built):
- `build_state.json → <layer>.from = {"texts": <stage 3 commit>, "knowledge": <stage 4 commit>}` — the mirror commits the
  layer's files are made from (texts for index, songs, graph, search, sem; both for coverage, kg, kgdoc; knowledge for
  kgcensus);
- `build_state.json → <layer>.check = {"by": "scripts/validate_coverage.py", "ok": true}` for a layer with a check that
  build_all runs (today only coverage, the pipeline package's validator). A failed check stops the build and is not
  recorded, so a recorded `check` always says ok; no `check` means build_all runs none for that layer.

**No time of day, on purpose** (finding A10c-04, mine): `build_state.json` is committed with the data, and a run that
changes no data must leave it byte for byte as it was — so `at` and `seconds` are gone from it since 06:28 (your block
read `at` for "when it was built": please take it from the layer itself — `manifest.generatedAt` is the time the index
last *changed*, `kg/manifest.json → generatedAt`, `stage4/summary.json → generatedAt`). When each builder ran, and how
long, is in `build_all.log` beside the checkout (never committed, never published). The checks build_all does not run
(`validate_kg.py --full`, `validate_sem.py --current`) are run by the sync workflow; their result is in its log only.
