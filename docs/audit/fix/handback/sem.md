# Hand-back — package sem (search by meaning, "Close in meaning", scripts/sem)

**State: in progress** (second builder; the first was stopped at 05:36 UTC by a usage limit). Running record — kept
current as the work goes, so that a third builder can start from it.

## Taken over at 05:50 UTC

- The first builder's edits are in the tree (save `22a5f58`): generator (`scripts/sem/build_sem.py`: kept model in
  `scripts/sem/model/`, two files of one recording = one work, talk segments without transcript and compiled letter
  digests out of the neighbours, `rail/**` and `leads.json`), validator, `eval_sem.py page` mode; front end
  (`core.ts`, `engine.ts`, `SemPage.tsx`, `ui.tsx`, `routes.tsx`, new `MapPage.tsx`, `arrive.ts`, `arriveRun.ts`,
  `ArriveMark.tsx`); foreign: `src/components/Layout.tsx` (mounts `<ArriveMark/>`), `src/features/search/SearchPage.tsx`
  (snippet measure), `scripts/qa/smoke.mjs` (route), new `scripts/qa/flows/audit-sem.mjs`.
- `public/index/sem` regenerated 05:18–05:24 (907 files); `validate_sem.py` on the tree: ok (52,821 units, 287 files,
  880 rail files for 31,103 works) — checked again at 05:50.
- No finding was marked. Requests written: `explore--sem--A10b-01.md`, `search--sem--A4b-31.md` (notices, both still
  "not built yet"), `talks-ui--sem--A9d-09.md`, `provenance--sem--A9d-09.md`.

## Done

(nothing marked yet)

## In progress

- Reading the first builder's changes; checking each against its finding.

## Left

- All 14 findings: A4b-20, A4b-21, A4b-22, A4b-23, A9d-09, A10b-01, A10b-11, A2a-27, A2b-39, A4b-25, A4b-26, A4b-35,
  A4b-38, A4b-31.
