# Hand-back — package sem (search by meaning, "Close in meaning", scripts/sem)

**State: in progress — checking the generator on a scratch build against the new index** (second builder; the first was stopped at 05:36 UTC by a usage
limit). S below = `/tmp/claude-0/s/770239987828/scratchpad/w5/sem` (this builder's scratch folder).

## Findings (14)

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
| A10b-11 | open → after the real run | Two files of one recording = one work in the rails (generator). |
| A2a-27 | open → after the real run | Talks without a transcript (and now title pages) out of the neighbours (generator). |
| A2b-39 | open → after the real run | "Undated" second line (ui.tsx); the compiled letter digest is nobody's neighbour. |
| A4b-35 | open → after the real run | One small rail file per page (`rail/**`) instead of labels.json + a neighbour file. |

The four "after the real run" findings are built and pass on the data now on the tree (05:18 build); they are marked
once the new set (with the title-page rule and the corrected first words) is written and validated.

## What I checked, and how

- **Every finding in a real browser** (`S/verify1.mjs`, one browser, served production build of the tree on port 5322;
  05:54, 06:00 and 06:35 builds): A4b-20, -21, -22, -23, -25, -26, -35, -38, A9d-09, A10b-01, A10b-11, A2a-27, A2b-39
  and three themes — all pass (three checks of the script itself were wrong and were corrected: the lede selector,
  "Four fifths" case, percentages that the page rounds).
- **Behaviour flows** on the 06:35 build: `audit-sem-far, -excerpt, -arrive, -works, -rail, -error, -map` and
  `6.4-meaning`, 8/8 pass (`S/flows4.log`). **Smoke** `/meaning?q=…`, `/meaning`, `/meaning/map`: 3/3 (`S/smoke4.log`).
- **A9d-09 measure** (`S/probe/measure_pages.mjs`, `measure_meaning.mjs`: characters per line counted from the rendered
  text, one Range per character): /meaning 66–77 a line on three thoughts (was 134); talk transcripts mean 74, at most
  85 (was 77–81, up to 90); About lede 74, at most 78 (was 87–93); a song at 768 px 73, at most 81 (was 80–85).
- **Data, scratch build** with the title-page rule (`S/out3`, 22 min at load 50–80, kept model reused, the generator's
  own validator passed), compared by program with `public/index/sem` (`S/compare.py`, `S/why26.py`): 1,167 files on both
  sides; unchanged `labels.json`, `leads.json`, `words.txt`, `wvec.bin`, `uvec.bin`, `post/*`; changed `nb/*`,
  `rail/*`, `umeta.bin` (flags), the map and the manifest — `neighbour_sources`/`on_map` 51,723 → 51,706, `rail_works`
  31,103 → 31,085, new `heading_units` 18. Rails: the 766 rows that named a title page → 0; 783 works' rails changed —
  739 lost a title page, the 18 title pages lost their own rail, 26 swapped one passage for another of exactly the same
  score (repeated texts such as the opening verses of Caitanya-caritāmṛta chapters). Evaluation numbers unchanged.
- **First words with link code** (`S/lead/`, `S/probe/lead_probe.mjs`): of the 64 book passages with link code near
  their start, the page found 54 first words whole before and 64 with the new `lead_of`; in the browser the ten that
  change are now marked whole (58–71 of 58–71 reduced characters), before only their first 24 or 48.
- **The exit code of a skipped build** (request `sem--index-a--A10c-06.md`): with `gensim` made to look missing the
  generator prints "[sem] skipped (exit 3) …", writes nothing and exits 3.

## Found on the way and fixed

- Back from a talk or letter opened from /meaning landed at the wrong place (903 → 794, 2516 → 794 px: the search ran
  again and the page was short when the browser restored the place). `SemPage.tsx` keeps the searches of the visit (12)
  and draws one in the first render, with the number of passages shown. Checked: 903 → 903, 2516 → 2516.
- The title pages of the books (17 "…_TITLE" files, and `KRSNA_INTRODUCTION`, which holds the one word "Introduction")
  stood in 766 rail rows (KRSNA_TITLE alone 331). Generator: `NB_MIN_BOOK = 20`, `heading_units()` — a prose section
  with fewer than 20 tokens in all has no neighbours and is nobody's neighbour (18 sections); the validator re-counts it
  from the mirror.
- The validator's docstring said it compared the first words in `leads.json` with the mirror; the code did not. It does
  now (and checks every book chunk lies inside its chapter, by UTF-16 offsets as the browser slices).
- 10 of the 2,165 first words in `leads.json` held link code ("[[sb/7/5/23-24|[SB 7.5.23] ]]"), so the page did not find
  them whole. `lead_of` reads the code as its label first (the WIKI rule of `src/lib/refs.ts`).
- `build_sem.py` exits 3 ("skipped") when its packages are missing (asked by index-a, A10c-06).

## Files

- Mine: `scripts/sem/build_sem.py`, `scripts/sem/validate_sem.py`, `scripts/sem/model/` (kept by the first builder),
  `src/features/sem/{SemPage,MapPage,CloseInMeaning,ArriveMark}.tsx`, `{core,engine,ui,arrive,arriveRun,routes}.ts(x)`,
  `public/index/sem/**` (by the generator only).
- Foreign files touched (small edits, by the first builder): `src/components/Layout.tsx` (mounts `<ArriveMark/>`),
  `src/features/search/SearchPage.tsx` (two `measure` class names), `scripts/qa/smoke.mjs` (`/meaning/map`); new
  `scripts/qa/flows/audit-sem.mjs`.
- A foreign edit in my file, accepted: shared-text (A4b-36) made `textOf` in `engine.ts` read link code as its label
  (`unwiki`, 06:16).
- Requests written: `explore--sem--A10b-01.md` (built; explore links the map), `search--sem--A4b-31.md` (built; search's
  two questions answered), `talks-ui--sem--A9d-09.md`, `provenance--sem--A9d-09.md`, `songs--sem--A9d-09.md` (all three
  done by their owners, measured, answered), `docs-guides--sem--SEM_NOTES.md` (06:55: the corrections of
  `docs/SEM_NOTES.md`, docs-guides' file — stale in §2, §3.2–3.5, §4.5–4.7, §8–§12), `docs-records--sem--handoff.md`
  (06:58: HANDOFF.md §9's paragraph on rebuilding the meaning data — kept model, exit 3). Answered:
  `sem--index-a--A10c-06.md` (in), and the real-run plan in `index-a--index-b--real-run.md`.

## In progress (07:06)

- **No real run by sem** (coordinator's note of 07:02: the coordinator runs `build_all.py` once, under the data lock,
  when all generator builders have handed back, and then `validate_sem.py`). My real run had started at 06:59:33 under
  the lock, right after index-a's index run; I stopped it at 07:03, in its first neighbours: nothing was written to
  `public/index/sem` and nothing recorded; the generator's temporary folder `public/index/sem.tmp/` (3.4 MB,
  git-ignored, read by nothing) is left — the next `sem` build clears it before it writes.
- Instead: a scratch build against the current index (`S/out4`, `S/build4.log`, started 07:05; the work folder already
  holds the units of the new lists), then `validate_sem.py --dir S/out4`, a comparison with `S/out3`, and the browser
  checks of the data findings with `S/out4` served in place of `/index/sem` (copied into the served build's own
  `index/sem`, which `serve.mjs` reads before `public/`).
- **`build_all.py` may run `sem` as it stands** (`scripts/sem/build_sem.py` of 06:46: title-page rule, first words read
  as the page shows them, exit 3 when packages are missing).

## Left

- After the real run: validate, browser checks of the four data findings and of the title pages, mark them; refresh
  the numbers in `docs-guides--sem--SEM_NOTES.md`.
