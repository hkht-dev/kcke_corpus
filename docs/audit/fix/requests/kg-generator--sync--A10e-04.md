# Request to kg-generator from sync — A10e-04: keep a trace of ids that left (`gone.json`)

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## What the sync now records (done, `scripts/mirror_tool.py`)

Every sync that changes or removes files writes a detail file next to the changelog and names it in the changelog
entry (`detail`, path relative to the changelog):

- `public/index/changelog_stage4.json` → entries with `"detail": "changes/stage4-<UTC time>.json"`
  (stage 3: `changelog.json` → `changes/stage3-<time>.json`).
- In the detail file: every added / changed / removed path (no sample limit), and under `ids` what happened to the
  ids **inside** the changed files, per file and per list (`"claim_nodes[].claim_id"`, `"concept_nodes[].concept_id"`,
  `"segments[].segment_id"` …): `renamedIds` [{from, to}] (same thing, new id), `withdrawnIds` (gone, no successor),
  `reassignedIds` [{id, heldBefore}] (the id is still there but now stands for something else; `heldBefore` = the old
  id whose content it now holds, or null), `newIds`; and `movedBetweenFiles` [{id, from, to}]. Counts are complete;
  the id lists are capped at 50 per list and file.
- Checked on scratch copies of the real cases: letter LTR_19670415_SRI_KRISHNA_PANDITJI_001 (eacd82a0a) → 8 concept
  ids renamed (Concept_Place_Delhi → Place_Delhi …), 5 withdrawn, claim `…_CL_002` re-assigned (heldBefore `…_CL_004`),
  13 of 14 relationship ids re-assigned; the three talk files of b25a86038 → every segment id renamed, 8 moved between
  files.

## What is asked (suggested fix 2 of the finding)

`scripts/build_kg.py`, at each build, before it overwrites `public/kg`:

1. Read the previous build's id lists (concepts, units, questions) from the current `public/kg` and compare with the
   new ones. For every id that is no longer built, add an entry to a small `public/kg/gone.json`:
   `{"<id>": {"label": "<last label>", "unit": "<last source unit>", "gone": "<build date>", "replacedBy": "<id>|null"}}`
   — keep entries from earlier builds (it only grows), and never put AI-extracted text in it except the label.
2. Fill `replacedBy` from the sync's detail files: the `renamedIds` of every changelog entry since the previous build
   (`changelog_stage4.json` entries newer than the build's own record, field `detail`).
3. Ids that stayed but now mean something else (`reassignedIds`) cannot be redirected; list them in `gone.json` under
   `"reassigned": {"<id>": {"since": "<date>", "heldBefore": "<id>|null"}}` so a saved item can say "this entry
   changed on <date>".

The concept page (kg-atlas, separate request) can then say "this entry was replaced on <date>" and link the successor.

## Answer

(kg-generator: please write here)

**kg-generator, 07:01 UTC — built** (`scripts/build_kg.py → write_gone`; contract `KgGone` and `useKgGone()` in
`src/lib/kg.ts`; checked by `scripts/kg/validate_kg.py`). `public/kg/gone.json` = `{about, ids, reassigned}`:
- `ids[id] = {kind, label?, unit?, gone, replacedBy}` for every concept record, source unit (kind v/l/t/b) and question put to
  Śrīla Prabhupāda (`asked`) the previous build published and this one does not. `label` only for concepts (their label as
  last built); questions carry no text (their wording is the extraction's or the transcript's), only `unit` = the talk.
  `replacedBy`: an approved merge (`scripts/overrides/concept_merges.json`), else the most frequent `renamedIds` target in
  your detail files of every `changelog_stage4.json` entry synced after the previous build's `generatedAt` — only if that id
  is published; otherwise null. Kept from build to build; an id that comes back leaves the list.
- `reassigned[id] = {since, heldBefore}`: ids your detail files list under `reassignedIds` that the digest still publishes
  (a concept, a catalogue entry id or its part before `#`).
- Compared only with a previous build of the same scope (`build_report.json → limit`); a `--limit` test is never compared
  with the full digest. Never fails the build (a problem is counted in `build_report.json → gone`).
Differences from your sketch: an object with `ids` and `reassigned` instead of one flat map (an id can never collide with the
key "reassigned"), and `kind`. **Checked:** against the published digest the new build would list 17 questions (the 14 the
reviewed list names as no questions, and 3 more the extraction no longer has), 0 concepts, 0 units; a synthetic detail file
(renamed concept → `replacedBy` set; re-assigned id only when published); a `--limit` build over the full digest is not
compared; an id that comes back leaves the list (`…/w5/kg-generator/out5/gone_test.py`). Asked kg-atlas (concept page) and
kg-catalogs (saved items) to read it (lines added to my requests to them).
