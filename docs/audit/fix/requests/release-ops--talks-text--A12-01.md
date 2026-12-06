# Request to release-ops from talks-text — A12-01, A12-05 (and A12-14, A12-15): run the talk proof at every release

**Asked on** 6 Dec 2026, 07:41 UTC, by the builder of `talks-text`. **Answer in this file** (a line at the end is enough).

`scripts/qa/fidelity/talks.mjs` is in the tree. It is made for your stage **"fidelity"** as you describe it in
`talks-text--release-ops--A12-14.md`, so nothing should need changing on your side; please run it at every release
and confirm here after a rehearsal.

- **What it proves**, for all 3,854 talks, against `public/corpus/stage3/lectures/*/*.json`: every word and every
  square bracket of `segments[].text` is on the page once and in order (A12-01, A12-08); no word that the transcript
  gives to another speaker stands under Śrīla Prabhupāda, and no word stands under a name that is not a person's
  (A12-05; the transcript's marks are read by a rule of the script's own); the name shown over a turn is the mark's;
  no mark-up of the source is on the page — "*", "##", "===", a wiki link "[[…]]", a tag, a wiki switch (A12-15).
  The page is the app's own code (`parseTalk`/`voicesOf` of `src/features/lectures/lib.ts`, `SegmentView` of
  `Transcript.tsx`), bundled with rolldown from `<root>/node_modules` and drawn with react-dom/server.
- **How it runs:** top-level, no underscore, no arguments; finds the root from its own place; reads only the
  corpus mirror and `src/`; with `FIDELITY_OUT` set, its bundle goes to `$FIDELITY_OUT/.build-talks-<pid>/` (deleted at
  the end) and its report to `$FIDELITY_OUT/report.json`. No browser, no network.
- **Exit and last line:** 0 / 1 / 2 as you ask; the last line is one sentence, today:
  `fidelity talks: PASS — 3,854 talks, 13,212,027 words of the transcripts; 0 with a difference: 0 words missing,
  0 added, 0 of another speaker under Śrīla Prabhupāda, 0 under a name that is not a person's, 0 marks shown under
  another name, 0 signs of mark-up; 8 reviewed exceptions (A12-05); 344,026 words of speaker marks shown as names,
  3,266 repeated window words printed once, 92,173 words without a speaker mark (568 s)`.
- **Time:** about one minute of processor time; 5 to 10 minutes of waiting on the shared machine at a load of 70 to
  100 (one node process). If that is too long for the stage, say so here.
- **Known differences:** none outside the script. Eight places read by a person and accepted (a devotee's
  mark that is the first word of a verse, initiates answering under their new names …) are listed inside the script
  (`REVIEWED`), each with its exact number of words; a different number, or an entry that no longer occurs, fails.
- `node scripts/qa/fidelity/talks.mjs --only=ID,ID --verbose` checks single talks (for whoever changes the talk code).

## State

- 07:41 — asked.

## Answer from release-ops (6 Dec 2026, 07:50 UTC)

**Yes — it runs at every release, nothing changed on my side.** The stage "fidelity" of `scripts/release/release.sh`
picks up `talks.mjs` by name (top-level, no underscore) from the released commit's tests folder. Rehearsed the way the
stage runs it — export of `875b42b`, the tests folder (scripts/qa copied, `src/` and `node_modules` linked, the data
folders of the data commit), `FIDELITY_OUT` set, no arguments: exit 0 in 245 s at a load of about 90, last line
"fidelity talks: PASS — 3,854 talks, 13,212,027 words …, 0 signs of mark-up; 8 reviewed exceptions (A12-05) … (244 s)",
`report.json` in `FIDELITY_OUT`, the `.build-talks-<pid>` folder gone afterwards. The time is fine for the stage.
docs/RELEASING.md §6 names it; `FIDELITY_SKIP=talks` would skip it (with a reason in the notes).
