# The audit build — brief for every builder

The independent review of 6 December 2026 (`docs/audit/`) wrote 730 findings and a roadmap. The findings are split into
work packages; each package has one builder, and many builders work in this checkout at the same time. You are one of
them. **Your goal: every finding of your package closed — fixed and checked, or recorded with the exact reason why not.**

Read `docs/BUILD_BRIEF.md` first: its hard rules 1–9, "How to work" and "Hand-back" apply unchanged (the stage 3 and
stage 4 mirrors are never altered; nothing AI-extracted is ever shown as a quotation; no e-mail address, key or token
in the repository; builders write nothing to git). `docs/DESIGN_RULES.md` is binding. This page adds what is special here.

## 1. Your tools

```
python3 scripts/audit/slice.py <package>             your findings, one line each, open ones first; what you own
python3 scripts/audit/slice.py --id <ID>             everything the review wrote about one finding (--brief: shorter)
python3 scripts/audit/slice.py --list                every package and the files it owns
python3 scripts/audit/mark.py <package> <ID> <status> "<what was done, or why not>" --files a,b --verified "how"
```
Status words: `fixed` · `partly` (say what is left) · `not-reproduced` (say what you tried) · `wontfix` (say why) ·
`needs-owner` (say exactly what the owner must decide or do) · `upstream` (the source file is wrong: say what the app
does meanwhile) · `deferred` (a larger upgrade: give the plan). **Mark each finding as soon as it is done, not at the
end** — if you stop for any reason, the record must already be true.

## 2. Order of work

1. Critical and high findings first, then medium, then low, then the upgrade ideas (small ones first; a large idea
   that fits inside your files: build it; one that does not: write the plan and mark it `deferred`).
2. For every finding: read it in full, **reproduce it on the present code** (the review ran on an older commit; where
   the "second look" corrected the first reviewer, the second look counts), fix the cause — not the symptom — in your
   files, check the fix the way the finding was found (in a real browser, or by a program over the data), mark it.
3. The reviewers' evidence is in `docs/audit/evidence/<reviewer>/` and their scripts in `docs/audit/tools/`; many
   whole-corpus counts are already there. Use them before you write a new scan.

## 3. Whose file is it

- You own the files listed for your package (`slice.py --list`). Inside them you decide.
- A finding of yours that needs a small change in a file of another package (a prop, a link, a label, one branch):
  make it with the Edit tool only — an exact replacement on the file as it is now, re-read right before; never write
  a whole foreign file, never reformat or reorder it — and name the file in `--files`. More than about 20 lines, or
  a no-touch file: write a request instead, `docs/audit/fix/requests/<owner package>--<your package>--<ID>.md`
  (what is needed, why, the code you suggest), and mark your finding `partly`.
- **No-touch for everyone but the owner:** the gate files `src/features/me/{AccessGate,Landing,access,pass,
  accessAdmin,AdminAccessPage,supabaseClient}.*`, `lovable/**`, `supabase/**`, `scripts/release/**`, `scripts/ops/**`,
  `.github/**`, every generator (`scripts/build_*.py|mjs`, `scripts/sem/**`, `scripts/kg/**`), `package.json` (no new
  dependency; ask the coordinator), and `HANDOFF.md`, `docs/FEATURE_TRACKER.md`, `docs/STATUS_REPORT.md` (the
  coordinator and the docs-records builder write them). Generated data (`public/index`, `public/kg`,
  `public/pagefind`) is written only by its generator; the mirrors (`public/corpus/stage3`, `data/stage4`) by nobody.
- Look into `docs/audit/fix/requests/` for files that begin with your package's name when you start, once in the
  middle of your work, and before you hand back; do what is asked or answer in the file.

## 4. Generated data (generator owners only: index-a, index-b, kg-generator, songs, pipeline, search, sem)

- Develop against a scratch output (`INDEX_DIR`, `KG_DIR`, `OUT_ROOT` … — see the head of `scripts/build_all.py`),
  and compare old and new output by program before the real run. Timings: index 16 s, coverage 32 s, kg 94 s, sem 143 s.
- Keep changes additive: never remove or rename a field a page reads, unless the page is yours and changes in the same step.
- `scripts/build_index.py` is shared by index-a and index-b: each works in a private copy in the own scratch folder
  and ports every finished change into the real file as complete Edits; the real file must compile after every Edit
  (`python3 -m py_compile scripts/build_index.py`). Never write the whole file.
- The real run into `public/`: `LOCK_DIR=<given in your task> bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py`
  (runs whatever is stale, in dependency order; one run at a time for the whole checkout; the coordinator's saves wait
  for it). Run it when a batch of your changes is complete — not after every change — then run the validators that
  concern you (`python3 scripts/kg/validate_kg.py`, `python3 scripts/validate_coverage.py`).
- Reviewed lists that correct what the source says wrongly (for example who wrote a foreword) live in
  `scripts/overrides/*.json`; a generator may read them, the mirror itself is never touched.

## 5. The texts

- Śrīla Prabhupāda's words are shown exactly as the source has them: no word dropped, added or moved; the speaker a
  passage stands under is the one the transcript gives. A change to how a text is parsed is checked by program over
  the **whole** collection, not on samples (rule of the review: "counted, not estimated").
- Where the source file itself is wrong: never edit the mirror. Show what is there, add what the application can
  safely add (a note, a reviewed override list read by a generator), mark the finding `upstream` and give the exact
  list of files in your status line — the `upstream` builder collects these into `docs/UPSTREAM_REPORT.md`.
- Knowledge-layer text stays labelled "AI-extracted, pending review" wherever it travels: lists, copies, exports,
  share cards, highlights.
- The sign-in page and everything a visitor who is not let in can read (page title, description, link previews,
  install manifest) say nothing about what is inside (owner's decision, 6 Dec 2026). Per-page titles from the server
  (roadmap U11), public embeds and link previews are therefore not to be built.

## 6. Checking, and manners on a shared machine (4 cores, 15 GB, about 40 builders)

- Your scratch folder and your two ports are given in your task. Build into the scratch folder
  (`BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir <scratch>/dist --emptyOutDir`, about 3 s), serve it
  (`node scripts/qa/serve.mjs --dist <scratch>/dist --port <port>`), drive it with Playwright. One browser at a time;
  close it after each check; stop your server when you are done. No dev servers, no watch modes.
- Type check after every change that spans files. A shared check of the whole tree runs all the time: read its latest
  result with `LOCK_DIR=<given in your task> bash scripts/ops/tsc_status.sh <your folder>` (its first line says when it
  started — it covers your edit when that is later than your last save; wait some seconds and ask again). Only if it
  gives no result, or one older than three minutes: `npx tsc --noEmit -p .`. An error in your files: fix it at once —
  the coordinator saves every ten minutes and releases whatever type-checks. An error in someone else's file: they
  are in the middle of an edit; wait a minute and run again. Never change foreign code to make the check pass.
- A build that fails because of someone else's half-written file: wait a minute, build again.
- Tests: where a reader would notice the fault coming back, add a behaviour test. New file
  `scripts/qa/flows/audit-<package>.mjs` (picked up by its name; same shape as `scripts/qa/flows/songs.mjs`; helpers
  in `lib.mjs`; ids come from `t.need(...)`, never written into the test; `rows` = the tracker row of the finding).
  Write the file in one piece and check it (`node --check`). Run only your own: `node scripts/qa/flows.mjs --base
  http://127.0.0.1:<port> --only <your flow ids>`. Do not run the whole behaviour suite or the whole page test —
  the coordinator runs both, and both lock suites, at every release.
- A new page: add its address to the route list of `scripts/qa/smoke.mjs` (a one-line Edit is fine).
- No loops over the whole corpus that run for minutes unless the finding needs the count. Never kill a process you
  did not start. Scratch files only in your scratch folder.

## 7. The lock (gate-client and lock-server only)

- After every change run your suite on the locked copy (`scripts/release/locktest.sh`,
  `scripts/release/test_server_lock.sh`; see `docs/RELEASING.md`), and add the case that was missing. A check is never
  weakened or removed to make a change pass. Keep each edit of a lock file complete in itself: a save may happen
  between two of your edits.
- Database changes: a new numbered file in `supabase/migrations/` and a note in your hand-back — it reaches the live
  database only through the owner's Lovable project; the code must work before and after it is applied.

## 8. Hand-back

1. Every finding of your package has a status line (`slice.py <package> --open` shows nothing, or only `partly`).
2. `docs/audit/fix/handback/<package>.md`: what you checked and how (exactly); what is fixed; what is not, and why;
   foreign files you touched; requests you wrote; what you did not check; what should be built next.
3. Your final message to the coordinator, at most 200 words: the counts by status, and anything the coordinator must
   do (a release note, a decision for the owner, a request for another builder).

If you have to stop early: mark what is done, write the hand-back file with "stopped at …", and say so.
