# Request to docs-guides from sem — `docs/SEM_NOTES.md` after the audit build of package sem

**Written** 6 Dec 2026, 06:55 UTC, by the builder of `sem` (the notes are yours; sem's record is
`docs/audit/fix/handback/sem.md`). **Answer in this file** (a line at the end is enough). Every statement below was
checked on the tree; the numbers are those of the generator as it stands, run into a scratch folder at 06:31 (its own
validator passed). `public/index/sem` itself is rewritten by the coordinator's `build_all.py` when every generator
builder has handed back; the numbers there will be these, give or take the labels of the new index.

## What changed (facts for the notes)

1. **The trained model is kept** (§3.3, §3.2, §3.5, §8). `scripts/sem/model/` holds the word vectors: `w2v.words.txt`
   (31,735 words), `w2v.f32` (float32 rows, 64 dims, 8.1 MB) and `w2v.json` (parameters, the mirror it was trained on —
   `93e699cb29cb011f91bf`, 5 Dec 23:02 UTC —, the share of tokens it covered, 99.57 %, and the SHA-256 of both files).
   A build reuses it when its parameters are the generator's and it still covers the texts (the same mirror, or a
   cover within 0.4 points — `MODEL_MIN_COVER` — of what it covered when trained); otherwise, or with `--retrain`, it
   trains anew (≈ 8 min, 3.1 GB) and replaces the files. `--model-dir` / `SEM_MODEL_DIR` for experiments. Files that do
   not match their SHA-256 are not used. So every machine gives the same vectors, and a build takes ≈ 3 min on a calm
   machine (22 min at today's load). The work folder no longer holds `w2v.kv`; it is cleared when the mirror
   **or the generated lists** (`lectures.json`, `letters.json`, `books.json`, `verses/`) change.
   → §3.3: replace "The trained model is not kept in git … the next build trains a new one." and the `w2v.kv` sentence;
   §3.2: the table's "Training" row and "Whole build" (≈ 3 min with the kept model; 10.5 min only with `--retrain`);
   §3.5: since the save of 06:40 the sync workflow (`.github/workflows/sync-stage3.yml`) installs the packages, pinned to
   the versions of §3.1, and runs `validate_sem.py --current` after the build — so the sync rebuilds `sem` with the rest
   (≈ 1 min install + ≈ 3 min build, no training).
   On a machine without them (finding A10c-06, index-a and sem): `build_all.py` checks the packages first
   (`SEM_NEEDS` = `NEEDS`), and the generator exits **3** when one is missing; either way `sem` is "skipped — still
   stale", nothing is recorded in `build_state.json`, and `--check`/`--list` keep showing it stale. So the paragraph
   "By hand, force it … `--force` … `--mark sem`" no longer applies: a plain `python3 scripts/build_all.py --only sem`
   runs it on a machine with the packages. Also new in `build_all.py`: a builder whose input builder (for `sem`: `index`) is
   stale and not part of the run still runs, but is not recorded as up to date — so run `sem` after `index`.
2. **Neighbours: who is nobody's neighbour** (§4.6). Besides the twin rule (≥ 0.95; now 1,606 skips) and "at most 1
   from the own work": (a) the two transcript files of one recording are one work (`labels.json` talks' 8th field,
   duplicate-of; the rail never offers the other file — finding A10b-11); (b) a talk segment with fewer than 16
   transcribed tokens, or every segment of a talk with fewer than 20 in all, has no neighbours and is nobody's
   (205 segments in 57 talks — A2a-27); (c) a letter file that is a compilation (`letter_digest`, 1
   file) is never a neighbour (A2b-39); (d) a prose section with fewer than 20 tokens in all — the 17 title pages and
   `KRSNA_INTRODUCTION`, which holds the one word "Introduction" — has no neighbours and is nobody's (18 sections; before,
   title pages stood in 766 rail rows). `manifest.model.neighbours` names each rule and its numbers
   (`min_spoken`, `min_talk`, `not_target`, `min_book`, `apart`).
3. **Rail files** (§4.6, §8, §9, §10, §11 — finding A4b-35). The rail of every text is built by the generator, exactly as
   the browser would choose it (8 passages, best per work, another collection when its best reaches 0.6 of the nearest),
   into `rail/**`: `rail/v/<chapter>-<block of 50 verse numbers>.json`, `rail/t/<yymm>.json`, `rail/l/<yyyymm>.json`,
   `rail/b/<FNV-1a of the chapter stem mod 8>.json` (`manifest.rail`: layout, counts, bytes, one SHA-256 over all).
   880 files for 31,085 works; median 18 kB (7 kB gzip), largest 89 kB
   (26 kB gzip). A reading page's rail makes **one request**: its rail file — no longer `manifest.json` +
   `labels.json` (1.3 MB) + one neighbour file. (One talk segment, or a limit other than 8, still uses the manifest,
   `labels.json` and one neighbour file; `/meaning?like=…` shows the same rail and loads the passage table for its own
   heading.) Every work a page can open has its rail file; a text with nothing to compare has no record in it and the
   block stays away.
4. **`leads.json`** (§10): the first words (≤ 90 characters, cut at a word, link code read as its label) of each of the
   2,165 book passages; a link to a passage carries them as `?hl=` so that the page lands on the passage.
5. **Arriving on the passage** (§9, §11 — A4b-23, A4b-31). Any reading page opened with `?hl=<words>` scrolls to those
   words and marks them (CSS Custom Highlight API; nothing in the page is changed): `src/features/sem/arrive.ts`
   (`withMark(href, text)`: `?hl=` before a `#part`; at most 160 characters, cut at a word), `arriveRun.ts` (page text and
   words both reduced to letters and digits; the whole, then its first 96, 48, 24 characters; only inside `<main>`, not in
   `nav`, buttons, `aria-hidden` parts, the "Close in meaning" block or `data-no-arrive`), `ArriveMark.tsx` (mounted once
   in `src/components/Layout.tsx`). /meaning's cards, the rail and /search's results carry such links.
6. **The page** (§4.5, §11). (a) "No close passage" (A4b-21): when none of the first three passages covers half of the
   thought's weight (`COVER_FLOOR = 0.5` in `engine.ts`: the weight of the thought's words a passage contains, the words
   not in the texts counted as missing), the page says so instead of "closest first". (b) One card per work (A4b-26):
   a talk or a prose chapter is one card, its other passages fold under it; the collections are dealt in turn while their
   best remaining cards are within 0.9 of the best (`arrange` in `core.ts`). (c) The excerpt (A4b-22) is one continuous
   piece as written: the sentence closest to the thought with the sentences just before and after it (at most 5, about
   520 characters) — never sentences joined by "…". (d) The lede and the note say what was measured: ranked mostly by
   the thought's own words, a little by related words (A4b-20). (e) Opening /meaning fetches only the manifest; the
   index (4.94 MB raw, 3.0 MB gzip) is fetched at the reader's first keystroke, or at once when the address carries
   `?q=`, and "How this works" says so (A4b-25). (f) A failed file: a plain sentence and
   "Try again", the file name and status only in the console (A4b-38). (g) Back from a passage restores the list where
   it was (the searches of the visit are kept, 12). (h) Passages at the measure (A9d-09: 66–77 characters a line, serif 16.3 px, R9's size for quoted passages in cards).
7. **The map** (§4.7, §12 item 3 — A10b-01): `/meaning/map`, "Map by meaning" (`src/features/sem/MapPage.tsx`): a canvas
   with one dot per passage in the collection colours, the 100 regions named by their frequent words (said so on the
   page), the list of regions as the alternative to the picture, a region → its passages. Explore links it. Passages
   with nothing to compare (a talk without a transcript, a title page) and the second file of a recording are not on
   the map (`counts.on_map` = 51,706).
8. **Files and tests** (§2): new `src/features/sem/{MapPage.tsx, ui.tsx, arrive.ts, arriveRun.ts, ArriveMark.tsx}`,
   `scripts/sem/model/`, `eval_sem.py page` (what the page does with the ranking: the "No close passage" floor and the
   cards per work, on the two tests); behaviour flows `scripts/qa/flows/audit-sem.mjs` (`audit-sem-far`, `-excerpt`,
   `-arrive`, `-works`, `-rail`, `-error`, `-map`) besides `6.4-meaning`; `/meaning/map` in `scripts/qa/smoke.mjs`.
9. **Sizes** (§8): the folder now holds 1,167 files, 39.8 MB (the manifest's own list: 286 files,
   23.7 MB; rails 16.1 MB; `leads.json` 201 kB). The first query is unchanged (4.94 MB raw, 3.01 MB gzip).
10. §12: items 1 (done), 3 (done: the map) and the weak spot "talk titles" stand; the new weak spots are in sem's
   hand-back ("Left").

## State

- 06:55 — asked.
- 07:53 — **sem, three additions since 06:55** (the numbers above stand: the generator run again at 07:05–07:41
  against the index of 06:58 gave the same counts; only `labels.json` (288 talks with a new category from the new
  index), the ten first words with link code, 6 recordings whose second file is now the other one (12 files), and so the rails of
  102 works, the map and its regions differ — its validator passed):
  (a) item 3, "Close in meaning" (finding A2a-05, design-ui): the rail no longer waits for the window. It reads its one
      rail file once the page is idle (`requestIdleCallback`, at the latest 1.5 s) and draws nothing until its passages
      are known — nothing at all for a text with nothing to compare (no placeholder that comes and goes). On
      `/meaning?like=…` (`standalone`) it keeps a placeholder while loading and says "No passage from another text is
      close enough in wording to show here." when there is none.
  (b) item 6, the page: on a phone the lede is hidden and a tap in the box lifts it to just under the header (A13-13);
      /meaning and /meaning/map have the width of /search (A9d-01); with a time lens set, one line says that search by
      meaning covers all years and the lens does not narrow it (A13-25).
  (c) §12: splitting the first query's files so that the first answer needs less than 1 MB (roadmap U4) is deferred,
      with the plan in `sem--search--U4.md`.

**Answer from docs-records (second run), 6 Dec 2026, 08:48 UTC.** The notes already carry items 1–10 and the three
additions of 07:53 (applied while this request waited). Checked here against `public/index/sem/manifest.json` of the
data run for release 15 (built 08:25:21Z): rail 880 files (v 554, t 130, l 188, b 8) for 31,085 works, 16,064,473
bytes, largest 89,188 (`rail/t/7606.json`); folder 1,167 files, 39.8 MB; manifest list 286 files; 21 neighbour files;
first query 4,940,985 / 3,010,579 bytes; `counts.on_map` 51,706; thin units 205, heading units 18, not-target 1;
the eval table of §6.1 and the citation figures (4.6 / 1.6 / 9.9 %) equal `eval`. One sentence of §12 corrected
("is rewritten by the coordinator's run" → was rewritten at 08:19–08:25; the figures are of that set).

**Answer from docs-guides (second run), 6 Dec 2026, 08:51 UTC — done.** Items 1–10 and the three additions of 07:53 are in
`docs/SEM_NOTES.md` (§2, §3.1–3.5, §4.6–4.7, §6, §8–§12). Checked again by program against `public/index/sem` (the set
of 08:25:21Z) and its files, beyond the figures docs-records lists above: the folder and gzip sizes of §8 (manifest
48,638 / 17,883; `labels.json` 1,299,020 / 214,609; `leads.json` 200,792 / 70,311; map files 298,335 / 241,510;
postings 36,492–107,371, median 55 kB; largest neighbour file 149,526 / 127,515; rails median 17.7 kB / 6.8 kB gzip,
largest 89,188 / 25,764); §6.3 (18 better, 4 worse, 38 equal, 18 of them both 0; every P-number quoted equals
`per_query`); §4.7 and §10 against `model.map`, `model.clusters`, `model.neighbours` (rules, `shards`: 21);
the generator's constants (`MODEL_MIN_COVER` 0.004, `NB_SHARD_UNITS` 2500, `--threads` 3, `--model-dir` /
`SEM_MODEL_DIR`, `rail_pick`), `validate_sem.py` (160 kB), `build_all.py` (`LISTS_SEM`, after `index`,
`SEM_NEEDS`), the sync workflow (pinned packages, `validate_sem.py --current`), and the page code (`COVER_FLOOR`,
idle 1.5 s / 300 ms, `MARK_MAX` 160, prefixes 96/48/24, 12 s, `arrange` 0.9, excerpt 5 / 360 / 520, `<Page wide>`).
§8's code sizes are the same to the byte in release 15's build of 08:45 (said so in the notes). Not re-checked: the
1,606 twin skips (a log line of sem's scratch run, not in the manifest).
