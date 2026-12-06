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
- `public/index/sem` regenerated 05:18–05:24 (907 files); `validate_sem.py --current` on the tree: ok (52,821 units,
  287 files, 880 rail files for 31,103 works).
- Every new file serves a finding: `MapPage.tsx` → A10b-01; `arrive.ts`/`arriveRun.ts`/`ArriveMark.tsx` → A4b-23,
  A4b-31; `rail/**` → A4b-35; `leads.json` → A4b-23. The kept model (`scripts/sem/model/`, 8 MB) serves no finding
  directly; kept because it removes the HANDOFF §9 trap (every build retrained ≈ 8 min, 3.1 GB, and moved every
  vector) and makes old/new output comparable — finished, checked (the real run used it), self-checking (SHA-256s).
- The "two coordination notices" of its last words exist: `explore--sem--A10b-01.md`, `search--sem--A4b-31.md`.
  Its last change (05:32: write a rail file for every group, also an empty one) is sound: on the present data every
  work a page can open has its rail file (counted: 20,301 verses, 3,854 talks, 6,582 letters, 402 sections, 0 missing).

## Done since

- Browser check of every finding (`/tmp/claude-0/s/770239987828/scratchpad/w5/sem/verify1.mjs`, served build of the
  tree at 05:54 and 06:00 on port 5322): A4b-20, -21, -22, -23, -25, -26, -35, -38, A9d-09 (sem part), A10b-01, A10b-11,
  A2a-27, A2b-39 and three themes all pass. Three checks of the script itself were wrong and are corrected there (the
  lede selector, "Four fifths" case, percentages that the page rounds).
- Found and fixed: Back from a talk or letter opened from /meaning landed at the wrong place (903 → 794, 2516 → 794
  px): the search ran again and the page was short when the browser restored the place. `SemPage.tsx` now keeps the
  searches of the visit (12) and draws one in the first render, with the number of passages shown. Checked: 903 → 903,
  2516 → 2516, book and verse unchanged.
- Found and being fixed: the title pages of the books ("This file of the source holds the title of the book and
  nothing more") stood 768 times in the "Close in meaning" rails (KRSNA_TITLE 331). Generator: `NB_MIN_BOOK = 20`,
  `heading_units()` — a prose section with fewer than 20 tokens in all has no neighbours and is nobody's neighbour
  (18 sections); validator re-counts it from the mirror and now really compares the first words in `leads.json`
  with the mirror (its docstring claimed it, the code did not).

- Marked (06:10–06:16): fixed A4b-20, -21, -22, -23, -25, -26, -31, -38, A10b-01; partly A9d-09. "Built" written into
  `search--sem--A4b-31.md` (with answers to search's two questions) and `explore--sem--A10b-01.md`; new request
  `songs--sem--A9d-09.md` (the stanza column at tablet width).
- A foreign edit in my file, accepted: shared-text (finding A4b-36) made `textOf` in `src/features/sem/engine.ts` read
  link code as its label (`unwiki`, 06:16) — the excerpts of /meaning and the words carried by `?hl=` now read as the
  page does.
- Found: 10 of the 2,165 first words in `leads.json` hold link code ("[[sb/7/5/23-24|[SB 7.5.23] ]]") or are cut inside
  it; their `?hl=` is then not found whole (the page shows the label) and only a shorter beginning is marked. Checked in
  scratch (`…/w5/sem/lead/`): reading the code as its label before cutting finds all 64 passages that have link code
  near their start whole on the page (before: 54). Goes into the generator before the real run.

- Scratch build with the title-page rule (`$S/out3`, S = the scratch folder above; 22 min at load 50–80, the kept model
  reused; the generator's own validator passed) compared by program with `public/index/sem` (`$S/compare.py`,
  `$S/why26.py`): 1,167 files on both sides; unchanged `labels.json`, `leads.json`, `words.txt`, `wvec.bin`, `uvec.bin`,
  `post/*`; changed `nb/*`, `rail/*`, `umeta.bin` (flags), the map (`map.bin`, `cluster.bin`, `clusters.json`) and the
  manifest — counts `neighbour_sources`/`on_map` 51,723 → 51,706, `rail_works` 31,103 → 31,085, new `heading_units` 18.
  Rails: 766 rows that named a title page → 0; 783 works' rails changed — 739 lost a title page, the 18 title
  pages lost their own rail, 26 swapped one passage for another of exactly the same score (repeated texts such as the
  opening verses of Caitanya-caritāmṛta chapters; the order of ties moved). Evaluation numbers unchanged.
- Generator: `lead_of` reads link code as its label (above); the CloseInMeaning comment gives the measured rail file sizes.

## In progress (06:35)

- The real run: agreed with index-a in `index-a--index-b--real-run.md` — index-a runs `build_all.py --skip kg,sem,…`
  when index-b's batch is in (≈ 06:45–06:55; new `build_index.py`), then sem runs `LOCK_DIR=… with_data_lock.sh
  python3 scripts/build_all.py --only sem` (sem reads `lectures.json`, `letters.json`, `books.json`, `verses/` of the new
  index), then `validate_sem.py --current`. A waiter (`$S/real_run.sh`) does exactly this when `build_state.json` shows
  the new index entry; logs `$S/real3.log`, `$S/validate_real3.log`.

## Left

- Mark A10b-11, A2a-27, A2b-39, A4b-35 after the real run (data findings); A9d-09: the three foreign parts are in the
  tree now (talks-ui: transcript column `measure`; provenance: About lede `max-w-2xl`; songs: stanza `max-w-[41rem]`
  below `lg`) — to be measured in a browser, then `fixed`.
- `docs/SEM_NOTES.md` (docs-guides' file) is stale in §3.2–3.5, §4.6, §4.7, §8–§12: a request with the exact
  corrections; run the flows `audit-sem-*` and `6.4-meaning` again; smoke `/meaning`, `/meaning/map`.
