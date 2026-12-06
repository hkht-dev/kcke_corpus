# Hand-back — package sem (search by meaning, "Close in meaning", scripts/sem)

**State: done, handed back 6 Dec 2026, 07:58 UTC** (second builder; the first was stopped at 05:36 UTC by a usage
limit). S below = `/tmp/claude-0/s/770239987828/scratchpad/w5/sem` (this builder's scratch folder).

## Findings (14): 14 fixed

| ID | Status | What was done |
|---|---|---|
| A4b-20 | fixed | The lede and the note say what was measured: ranked mostly by the thought's own words (four fifths). |
| A4b-21 | fixed | "No close passage" when none of the first three covers half of the thought (`COVER_FLOOR` 0.5). |
| A4b-22 | fixed | The excerpt is one continuous piece: the closest sentence with those just before and after it. |
| A4b-23 | fixed | A book or purport result lands on the passage and marks it (`?hl=` + `ArriveMark`; `leads.json`). |
| A4b-25 | fixed | Opening /meaning fetches only the manifest; the index loads at the first keystroke (or with `?q=`). |
| A4b-26 | fixed | One card per work; collections dealt in turn while close (`arrange`, core.ts). |
| A4b-31 | fixed | One shared arrival marker (`arrive.ts`, `arriveRun.ts`, `ArriveMark.tsx`); search uses it. |
| A4b-38 | fixed | A failed file: a plain sentence and "Try again"; file name and status only in the console. |
| A10b-01 | fixed | `/meaning/map`, "Map by meaning" (`MapPage.tsx`); Explore links it. |
| A9d-09 | fixed | Measure on /meaning (sem), /search, talks (talks-ui), About (provenance), songs (songs) — measured. |
| A10b-11 | fixed | Two files of one recording = one work in the rails (generator); checked on a scratch build. |
| A2a-27 | fixed | Talks without a transcript, and the 18 heading-only book sections, out of the neighbours; no block. |
| A2b-39 | fixed | "Undated" second line (ui.tsx); the compiled letter digest is nobody's neighbour. |
| A4b-35 | fixed | One small rail file per page (`rail/**`, median 18 kB / 7 kB gzip) instead of labels.json + a neighbour file. |

The last four are generator findings: marked from a scratch build of the generator as it stands against the index of
06:58 (`S/out4`), served in place of `/index/sem`; `public/index/sem` itself is rewritten by the coordinator's run.

## For the coordinator

1. **`build_all.py` may run `sem` as it stands** (`scripts/sem/build_sem.py` of 06:46). It needs numpy, scipy, gensim,
   scikit-learn, umap-learn, snowballstemmer (without them: exit 3, "skipped — still stale", nothing written). It took
   35 min at the load of 07:05–07:41 (≈ 3 min on a calm machine; the kept model is reused, no training). Then
   `python3 scripts/sem/validate_sem.py --current`. Expected: the same counts as `S/out4` (52,821 units, 880 rail files
   for 31,085 works, 18 heading-only sections, 205 thin talk segments in 57 talks) unless the index changes again —
   `build_all.py --list` showed `index` stale again at 07:42, so run `sem` after `index` (it is ordered so).
2. `public/index/sem.tmp/` (3.4 MB, git-ignored, read by nothing) is left from my real run stopped at 07:03 on your
   note of 07:02; the next `sem` build clears it before it writes.
3. After the run: flows `audit-sem-far,-excerpt,-arrive,-works,-rail,-error,-map` and `6.4-meaning` (8/8 on the tree's
   present set at 07:54; with `S/out4` served, `audit-sem-map` fails only because it reads the tree's `clusters.json` —
   its steps pass against the new set's own regions).
4. Page owners may update a comment at their mount of `<CloseInMeaning>` ("loads only near the window" → "once the page
   is idle"): reader (`VersePage.tsx`, `Prose.tsx`), talks-ui (`LecturePage.tsx`), letters (`LetterPage.tsx`).

## What I checked, and how

- **Every finding in a real browser** (`S/verify1.mjs`, one browser, a production build of the tree served on port
  5322): on the tree's set at 05:54, 06:00 and 06:35 — the findings (A4b-31 by the flow `audit-sem-arrive`) and three
  themes pass. **On the scratch set `S/out4`** (07:43–07:47, build of 07:33): A10b-11 (three talks kept in two files:
  neither file offered), A2a-27 (two talks without a transcript: no block, no failed request; no rail lists a talk of
  fewer than 20 words), A2b-39 (no digest, no empty second line, "Undated" at 375 px), A4b-35 (two verses, a talk, a
  letter, two chapters: one request, the rail file, 6–8 passages) and the title pages (no rail lists one; KRSNA_TITLE
  has no block; four former hosts no longer offer one) — all pass. (The script's sample chapter was the first of the
  first book, `BBD_TITLE`, now a heading-only section; it takes the first section that is more than a heading.)
- **Data**: `S/out4` (07:05–07:41, the generator's own validator passed) and `validate_sem.py --dir S/out4`: ok.
  Compared with `S/out3` (06:31, the index before 06:58) by program (`S/compare.py`): the same counts; changed
  `labels.json` (288 talks with a new category from the new index), `leads.json` (the 10 first words with link code — 0
  left), `umeta.bin` (6 recordings whose second file is now the other one: 12 files, 52 passages), so the rails of 102
  works, the map and its regions; `post/`, `uvec.bin`, `words.txt`, `wvec.bin` unchanged. Question test: no figure
  moved more than 0.2 points (talk passages, where the second files swapped). The neighbour test "talk segment → cited
  verse" reads 5.9 → 5.0 % only because its sample of 3,000 is drawn from `public/index/xref`, which the new index
  changed (15 files): on the same 4,748 pairs both builds score the same (talk 5.00, letter 1.61, purport 10.40 %).
- **Behaviour flows**: 8/8 on the 07:33 build with the tree's set (`S/flows7.log`). **Smoke** `/meaning?q=…`,
  `/meaning`, `/meaning/map`, a verse, talk, letter and chapter at desktop and phone sizes with `S/out4` served: 14/14
  (`S/smoke5.log`).
- **A9d-09 measure** (`S/probe/measure_pages.mjs`, `measure_meaning.mjs`: characters per line counted from the rendered
  text): /meaning 66–77 a line (was 134); talk transcripts mean 74, at most 85; About lede 74, at most 78 (was 87–93);
  a song at 768 px 73, at most 81.
- **First words with link code** (`S/lead/`, `S/probe/lead_probe.mjs`): the ten that change are marked whole on
  arrival (before: only their first 24 or 48 characters); all ten are in `S/out4/leads.json`.
- **Exit code of a skipped build** (A10c-06): with `gensim` made to look missing: "[sem] skipped (exit 3) …", nothing
  written, exit 3.
- **Pages asked for by other packages** (`S/probe/page_requests.mjs`, `rail_cls.mjs`, `like.mjs`, `map_out4.mjs`): see
  below; all pass, no console error.

## Found on the way and fixed

- Back from a talk or letter opened from /meaning landed at the wrong place (903 → 794 px): `SemPage.tsx` keeps the
  searches of the visit (12) and draws one in the first render. Checked: 903 → 903, 2516 → 2516.
- The title pages of the books (17 "…_TITLE" files and `KRSNA_INTRODUCTION`, one word) stood in 766 rail rows
  (KRSNA_TITLE alone 331): `NB_MIN_BOOK = 20`, `heading_units()` — 18 sections with no neighbours, nobody's neighbour,
  off the map; the validator re-counts it from the mirror.
- The validator now compares the first words in `leads.json` with the mirror (its docstring said so; the code did
  not) and checks every book chunk lies inside its chapter by UTF-16 offsets.
- 10 of the 2,165 first words in `leads.json` held link code: `lead_of` reads the code as its label first.
- `build_sem.py` exits 3 ("skipped") when its packages are missing (asked by index-a, A10c-06).
- `/meaning?like=` for a text without neighbours said nothing under its heading: it now says "No passage from another
  text is close enough in wording to show here." (`standalone` rail).

## Requests

- **To sem, all answered in their files**: `sem--index-a--A10c-06.md` (in, 06:46); `sem--design-ui--A2a-05.md` (done:
  "Close in meaning" is decided first and drawn once — it reads its rail file once the page is idle and draws nothing
  until its passages are known, nothing at all without; on 740419_MW_HYDERABAD before drawn at 4.4 s and removed at
  5.1 s, now never drawn; the 0.0063 shifts left there are the knowledge panel's, `nav#talk-neighbours` above the rail;
  the flow `audit-sem-rail` checks it); `sem--search--A13-13.md` (done: phone lede hidden, `lift` on tap,
  `preventScrollReset`, chips wrap; at 375 × 450 the first passage at 365 px, was 641); `sem--songs--A9d-01.md` (done:
  `<Page wide>` on /meaning and every state of /meaning/map; all 1400 px at 1440, heading at 44 px like /search);
  `sem--shell-features--A13-25.md` (declined and said: one line while a lens is set); `sem--search--U4.md` (**deferred**,
  with the plan: word files by hash, labels by block, unit vectors by collection — first answer ≈ 0.85 MB gzip).
- **From sem**: `explore--sem--A10b-01.md`, `search--sem--A4b-31.md`, `talks-ui--sem--A9d-09.md`,
  `provenance--sem--A9d-09.md`, `songs--sem--A9d-09.md`, `docs-records--sem--handoff.md` — all done and answered;
  `docs-guides--sem--SEM_NOTES.md` (06:55, three additions at 07:53) — not answered yet; `index-a--index-b--real-run.md`
  (sem's run withdrawn, 07:07).

## Files

- Mine: `scripts/sem/build_sem.py`, `scripts/sem/validate_sem.py`, `scripts/sem/model/` (kept by the first builder),
  `src/features/sem/{SemPage,MapPage,CloseInMeaning,ArriveMark}.tsx`, `{core,engine,ui,arrive,arriveRun,routes,index}.ts(x)`,
  `scripts/qa/flows/audit-sem.mjs`, `public/index/sem/**` (by the generator only — not written by this builder).
- Foreign files touched (small edits, by the first builder): `src/components/Layout.tsx` (mounts `<ArriveMark/>`),
  `src/features/search/SearchPage.tsx` (two `measure` class names), `scripts/qa/smoke.mjs` (`/meaning/map`).
- Foreign edits in my files, accepted: shared-text (A4b-36) `unwiki` in `engine.ts` `textOf` (06:16); the badge colours
  in `ui.tsx` (A9b-11, 07:41); `to.meaning()` / `to.meaningMap()` from `src/lib/refs.ts` in `CloseInMeaning.tsx`,
  `MapPage.tsx`, `SemPage.tsx` (07:53; the same addresses). Type check of the whole tree 07:53:43: 0 errors.

## Left

- U4's meaning part (first answer under 1 MB): deferred, plan in `sem--search--U4.md` (effort M–L; to be measured
  against the question test).
- The ranking took 425 ms in `6.4-meaning` once at load ≈ 100 (a note, aim 50 ms); not seen at load 40.
- `docs/SEM_NOTES.md` (docs-guides) is stale until they take the request.
