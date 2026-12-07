# Hand-back — work package `search` (search page and the full-text index)

**Hand-back of 6 Dec 2026, 08:25 UTC.** Builder 1 worked until 05:36 UTC (stopped by a usage limit); builder 2 took
over at 05:50 UTC and hands back here. The running record of the day is kept at the end ("Log of the day").

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026) — all five closed

Scratch `/tmp/claude-0/s/341990495187/scratchpad/b6/` (scratch copies `pf/` of public/pagefind with a TABLE_ONLY run, `dist/` QA build, `chk/*.mjs`
Playwright checks, `flows/` reports; ports 4961/4962, server stopped). Totals now: **27 fixed, 2 deferred** (U4, A9c-05).
- **A4a-36 fixed** — "letters to this person": `scripts/build_search.mjs` writes `public/pagefind/vani-to.json`
  (every recipient of each letter, people slugs from `public/index/letters.json` toSlugs, in the table's letter order,
  with the table's stamp; 71 kB / 25 kB gzip) — a file of its own, fetched only for `?to=`, so the table the first search
  needs is byte-identical. `table.ts`: facet `to` (several recipients like a song's several songbooks, `loadRecipients`);
  `SearchPage.tsx`: `?to=<slug>` filter, chip "Letters to <name>", the list waits for the file, a notice when the index
  has none yet; the meaning list is left out under it as under place. `PersonPage.tsx` (letters-people, small edit):
  "Search their letters". Checked: Gurudāsa 132 = their page; q=krishna 86, every hit one of their letters.
- **A10b-39 fixed** — journeys on the search page when the words ask for them ("journey london", "journeys 1976": the
  palette's rule; their 590 kB of indexes only then). A Sanskrit word without diacritics keeps the dictionary link
  (cannot be told from English: "hi", "te", "api" are head-words) — a stated limit.
- **A10c-07 fixed** — the defects named are fixed; the runner proof waits for the owner: the scheduled sync is skipped
  (repository variable SYNC_SCHEDULE not "on"; `gh run list` 7 Dec: runs of 6 Dec 07:43 and 20:38 skipped).
- **U4 deferred** — all built but sem's "first meaning answer under 1 MB" (plan in `requests/sem--search--U4.md`).
- **A9c-05 deferred** — measured on Slow 4G + CPU×4 at load 12–15 (15.2 s / 13.9 s, uncompressed QA server): not
  comparable with the review's 12.8 s; to be measured on a quiet machine behind compression (coordinator's list item 3).
- HANDOFF §6 items 6/7 for search: A11-10 and `lang` (A9b-19) were already answered (08:16, 09:30 of 6 Dec, see below);
  `phoneKnown` "search" is not in `scripts/qa/design_routes.cjs` (checked 06:05 UTC).
- New flows in `scripts/qa/flows/audit-search.mjs`: `audit-search-journeys`, `audit-search-letters-to` — both pass 2×
  desktop, 2× phone on the scratch build with the scratch `vani-to.json` (the second skips until the published index
  has the file). Also passing there: audit-search-browse-kind, audit-search-same-address, 6.1-search (2× each way).
- **For the coordinator's data run:** `scripts/build_search.mjs` changed → `search` is STALE. No re-indexing is needed:
  `LOCK_DIR=… bash scripts/ops/with_data_lock.sh env TABLE_ONLY=1 node scripts/build_search.mjs` (34 s; writes
  vani-to.json, keeps vani-table.json byte for byte), then `python3 scripts/build_all.py --mark search`. Run it after the
  index step (it reads `public/index/letters.json`). Foreign files touched: `src/features/letters/PersonPage.tsx`
  (letters-people; one action link), `docs/SEARCH_NOTES.md` (the new file).

## Follow-up run (6 Dec 2026, 08:57–09:39 UTC)

Scratch `/tmp/claude-0/s/494554464780/scratchpad/b/search/` (builds of the tree 09:03, 09:20, 09:33; ports 5540/5541,
both stopped). Totals unchanged: **24 fixed, 5 partly** (A4a-37 re-marked fixed, A10b-39 re-marked partly with less left).
- **A11-10 / flow 6.1 (asked again):** the coordinator's list predates the 08:16 fix. On the tree the page has no race
  between the address and the index: it waits for the record table (it holds the chunk list) before the first word
  search; filters and counts come from the table; a count is shown only for the search it belongs to. 6.1-search with
  `--retries 0`: 2 × desktop, `--cpu 6`, 2 × phone, all pass; fresh tab = typed tab = reload for seven queries (×1 and
  ×6 processor; `probe/same.cjs`). **Found and fixed:** the preload skipped words under three letters, but Pagefind
  extends those too ("us": 5,585 fresh, 8,086 after "use/useful/usual"; Pagefind level 9,907 / 16,083 records). Now only
  the span (8 chunks) decides — `pagefind.ts` `extensionProbes`. New flow `audit-search-same-address` (fails on a copy
  of the build patched back to the old rule; passes 2 × desktop, 2 × phone). Left: stems over 8 chunks ("the", "be",
  "go", "in", "an", "a", "i"; 0.3–1.1 MB more each, measured) — alone they can still count differently.
- **`lang` on excerpts (A9b-19):** was done at 07:53; checked again (0 Devanagari/Bengali letters without `lang` in four
  searches). Asked talks-text in the request file to take "search snippets" out of their mark's "Left".
- **`phoneKnown` "search":** already gone from `scripts/qa/design_routes.cjs` (someone took it out); `phone_overflow.cjs`
  for search in three themes: nothing past the edge or its box. No change made.
- **A10b-39:** a word typed as Sanskrit (diacritics or Devanagari) now shows its dictionary entry itself above the text
  hits ("In the dictionary": head-word, verses, three renderings, link to `/dictionary/<word>`); its letter file is
  fetched only for such a word. New flow `audit-search-dict-word` (2 × desktop, 2 × phone).
- **Requests of this run** (answered in each file): `search--palette--A11-24-badge.md` — all kind badges `/10` tint
  (axe 4.14.1 `color-contrast`: 0 nodes, 18 page × theme runs); `search--qa-flows--A11-24.md` — the chosen tab's count
  `text-muted`; `search--palette--A1b-28-author.md` — `siteExcerpt()`: a song excerpt writes the source's spelling of the
  author as "Śrīla Prabhupāda" (page side; the palette can use the same export).
- **U4:** nothing more without sem's generator (the meaning data split is sem's, deferred with a plan).
- Checks at the end: `audit-search` + `6.1-search` 16/16 desktop, 15/15 phone (`--retries 0`); smoke `/search` 6/6
  (three themes) and 4/4 phone; type check clean. Files: `src/features/search/pagefind.ts`,
  `src/features/search/SearchPage.tsx`, `scripts/qa/flows/audit-search.mjs`, the five request files named above.

## In short

29 items (28 findings and roadmap U4): **24 fixed, 5 partly**, none open. The search page was rewritten around
a record table that the generator writes beside the bundle (`public/pagefind/vani-table.json`): every count, tab and
filter comes from it, a talk is one result, the time lens and a place filter work, words and meaning share one box,
everyday spellings are searched both ways, a result opens at the sentence, and the page works on a phone. The
generator (`scripts/build_search.mjs`) changed after the bundle on the tree was built, so **the coordinator's
`build_all.py` run must rebuild `search`** (settings at the end; the generator is final — said to the coordinator at
08:0x, for the data run of release 15). No request of search is open. What is left: sem's deferred part of U4, a
person field in the index (a later release), My Atlas (not built), and an owner's choice (journeys on the page).

## What was checked, and how

- **Builds.** Production builds of the working tree into scratch (`vite build --outDir …/scratch/w5/search/dist
  --bypass-lock`; last at 08:20 UTC), served by `scripts/qa/serve.mjs` on port 5318 with the bundle now in
  `public/pagefind`. Type check of the tree (shared, `scripts/ops/tsc_status.sh`): no error in `src/features/search`.
  `scripts/qa/design_rules.mjs`: SearchPage.tsx under its baseline (rule c 3 → 0); the failures it lists are other
  packages' files.
- **In a browser** (Playwright; scripts `scratch/w5/search/chk1.cjs`–`chk18.cjs`, results in `out/`): desktop 1360–1440
  px and phone 375 × 812 / 375 × 450, each finding as the review found it; the numbers stand in each mark's `verified`.
- **Behaviour flows** (`scripts/qa/flows/audit-search.mjs`): on the build of 08:13: desktop 13 of 13
  pass (the phone flow skipped there), phone 12 of 12 (two keyboard flows skipped); qa-flows' `6.1-search` passes with
  `--retries 0` on desktop, with `--cpu 6` and on the phone. On the 07:40 build two flows had failed by faults of the
  flows themselves (a count read before the page drew it; a "both" row looked for among rows found by meaning only),
  corrected in the flow file.
- **Smoke** of `/search`: 2 of 2 pass (08:17) · **qa-smoke's phone check** (`phone_overflow.cjs … search`): nothing past the
  screen's edge, nothing past its box.
- **Stemmer** (`src/features/search/stem.ts`, for A4a-37 / A11-10): equal to Snowball 3.0.1 (Python
  `snowballstemmer`) on all 93,369 words of the index's text and 268 edge words; that Pagefind 1.6 uses this version
  and not the older one was told by the chunks it fetches for "evening" and "university" (`chk15`).
- **Generator**, on a scratch copy: sample builds (`LIMIT`), table-only runs, a kill test of the Pagefind program, two
  full builds earlier in the day (peak 7.0 GB), and for A1b-28 a run that reads every source without indexing and
  writes the song rows (1,566 rows; first lines equal to the songs index for all 1,566). The bundle on the tree was
  verified record by record by an independent program at 05:55 (52,624 records = the sources).

## Fixed

- **A4a-01** counts and lists from the record table: a tab or filter with nothing typed lists what it holds, every tab its own number.
- **A4a-02** sorted by date: only dated talks and letters counted and listed, the undated said; empty state "None of the N results carries a date" + "Sort by best match".
- **A4a-04** a history entry per deliberate step (tab, filter, sort, switch, Enter, a 1.5 s pause), not per keystroke.
- **A4a-07** everyday spellings searched with the texts' (Krishna ↔ krsna, Vrindavan, Chaitanya…), both ways, "Also searched as …"; the palette counts the same.
- **A4a-09** no build command on the published site; plain message and Try again (page and palette).
- **A4a-10** every result link carries the words found (`?hl=`, sem's arrival marker); the text opens at the sentence.
- **A4a-11** phone: 44 px controls, filters in a bottom sheet ending "Show N results", sort inside it, year grid.
- **A4a-12** results a few Tab stops after the box, a skip link, tabs = a tab list over a tab panel.
- **A4a-21** several values per filter (years, books, collections, occasions, places), each with its number.
- **A4a-22** a talk is one result however many passages hold the words; its other passages unfold.
- **A4a-23** the typing timer never writes the address after leaving the page; Enter on a reference stays on the verse.
- **A4a-31** no source markup in the index (builder 1) and none on the talk page (talks-text, on request).
- **A4a-33** a place filter (counted from the table, every spelling as found); "Search here" on the place page.
- **A4a-34** one row per talk on the page and in the palette; the palette's "See all N" = the page's count.
- **A4a-35** the switch "Exact words · Both · Close in meaning" on the page, "Search by meaning" in the palette, and a short or empty list offers the passages close in meaning.
- **A4a-37** one number for one query on one index: before a word search the page loads every index chunk that holds
  words beginning with the word or its English stem (`stem.ts`, the stemmer of Pagefind 1.6) — also qa-flows' A11-10.
- **A3a-05** the time lens limits talks and letters, says so, offers "Show all years".
- **A3a-28** "Searching…" until this very search's count is in.
- **A10b-12** "Search by meaning" beside the count and when nothing is found.
- **A10b-26** a name offers its page (person, place, concept, book, song; a word → the dictionary); the palette finds concepts, offers the dictionary, lists journeys when asked.
- **A11-02** the box is never overwritten by the page's own writes to the address.
- **A13-13** with the keyboard up the results are in sight while typing: on `/search` (only the box sticks, a tap lifts it), on `/meaning` (sem, on request) and the tab bar steps aside while a field has focus (shell-header, on request).
- **A1b-19** one forgiving input (`looseKey()`): Krishna, kṛṣṇa and कृष्ण meet on the search page, in the dictionary and the śloka index (language, on request).
- **A13-05** Back from a result: the results loaded by scrolling are there again, at the same place.

## Not fixed, or not all of it — and why

- **A9c-05** (partly) — done: one Pagefind instance per need (a word search loads the meta file and the wasm once; a
  kind link starts the typing instance only after its first rows), kinds and counts from the record table, a kind link
  fetches the fragments of its first page only, no meaning file for a word search; the service worker caches
  `/pagefind/**` (pwa). Left: the record table (252 kB compressed) and the sources of "Pages that match" load beside the
  first search; the slow-phone time was not measured again (load average 80–120 on this machine all morning).
- **A10b-39** (partly) — names first on the page and in the palette; left: a journey on the search page (an owner's
  choice: the journeys cost about 590 kB of indexes) and a dictionary head-word shown as the thing itself (it is a link
  to the dictionary's search).
- **A10c-07** (partly) — the generator says plainly when memory runs out; sync added an 8 GB swap to the runner; left:
  proof in the next scheduled sync run (not runnable from here).
- **A4a-36** (partly) — recent searches on the empty page; "Search in this book" (reader-books, 08:00), "Search here"
  (places), "Search the words of these talks" (talks-ui), "Search this year" (timeplace-days); left: letters to one
  person (needs a person field in the index — a generator change for a later release), saved searches and My Atlas
  (not built).
- **U4** (partly) — the merged page is built; left: the first meaning answer under 1 MB — sem deferred it to a later
  stage with a plan (07:41: the meaning data split into small files fetched per question; ≈ 0.85 MB gzip from 3.01).
## Foreign files touched (small exact edits)

- `src/features/timeplace/PlacePage.tsx` (timeplace-places) — one line: "Search here" → `/search?place=<slug>`.
- `docs/SEARCH_NOTES.md` (docs-guides) — the generator's notes: `writeKept`, everyday spellings both ways, song
  subtitles and first lines (A10c-04, A4a-07, A1b-28), the stem and the chunks (A4a-37, A11-10); by builder 1: memory
  and markup (A10c-07, A4a-31).
- `scripts/qa/flows/audit-search.mjs` — the search flows, written for this package (14 flows).
- The request files addressed to search — an answer appended to each.

## Requests written, and their state at hand-back

- `index-a--search--A4a-33.md` — spellings as found (`as`) in `places.json`: **done** by index-a (07:05).
- `sync--search--A10c-07.md` — memory of the sync runner: **done** by sync (8 GB swap, `free -g` printed); proof at its next scheduled run.
- `talks-text--search--A4a-31.md` — `<br>` and the marker on the talk page: **done** (06:56, 07:30).
- `palette--search--A4a-07.md` — the palette's count, spellings, npm message, names: **done** (07:16).
- `language--search--A1b-19.md` — `looseKey` in the dictionary and the śloka index: **done** (07:25, `language-x5`).
- `talks-ui--search--A4a-36.md` — "Search the words of these talks": **done** (07:28).
- `timeplace-days--search--A4a-36.md` — "Search this year": **done** (07:18).
- `reader-books--search--A4a-36.md` — "Search in this book": **done** (08:00; checked here at 08:20).
- `shell-header--search--A13-13.md` — hide the tab bar while a text field has focus: **done** (`away.ts`; checked 08:20).
- `sem--search--A13-13.md` — the keyboard case on `/meaning`: **done** (07:38; checked 08:20).
- `sem--search--U4.md` — split the meaning data (first answer under 1 MB): **deferred by sem with a plan** (07:41).

## Requests to search — all answered

`search--index-a--A10c-04.md`, `search--index-a--stale.md`, `search--palette--A1b-28.md` (generator: song first lines
and subtitles), `search--qa-smoke--A11-15.md` (phone overflow), `search--sem--A4b-31.md`, `search--shared-text--A12-02.md`,
`search--songs--A9a-06.md` (reading size), `search--talks-text--A9b-19.md` (`lang` on excerpts: a span for each run
of Devanagari or Bengali, `sa-Latn` on transliteration), `search--qa-flows--A11-10.md` (the same address, two counts:
Pagefind extends a word's stem only over the chunks it has loaded — fixed with `stem.ts`, 08:16).

## Not checked

- A9c-05 on a slow line (Slow 4G + CPU × 4): not repeated — the machine's load average was 80–120 all morning, so timings mean little; requests and bytes were counted instead.
- The new song rows (A1b-28) in a real bundle: checked by reading every source without indexing (the rows are the same code path); the bundle on the tree still has the old rows until the coordinator's build.
- The scheduled sync with sync's swap (A10c-07): a GitHub runner cannot be run from here.
- Real phones (iOS Safari, Android Chrome) with a real on-screen keyboard: only emulated (375 × 450 viewport, touch).
- A screen reader: the `lang` attributes, roles and the skip link were checked in the DOM, not heard.

## What next

- Coordinator: one `build_all.py` run with `search` in it (after `songs`; about 7 GB free) — the song rows, the table and the bundle (release 15's data run, as said at 08:0x); (`phoneKnown` of "search" is already out of `scripts/qa/design_routes.cjs`, seen 09:30).
- No request of search is open; U4's last part (the meaning data split) is sem's, deferred with a plan.
- When Pagefind is upgraded: compare `src/features/search/stem.ts` with its stemmer again (the comparison program is
  `scratch/w5/search/stem/cmp.mjs`, against Python's `snowballstemmer`; and which chunks Pagefind fetches for
  "evening" tells the stemmer's version) — a different stemmer brings back counts that change with what was searched.
- Left of A4a-37 / A11-10: "the" (10 chunks) and two-letter stems ("being" → "be", "going" → "go") are not preloaded;
  a query with them can still count differently after other searches. Preloading "the" would cost about 9 chunks.
- Owner's choice: journeys on the search page (A10b-39) — they cost about 590 kB of indexes per visit.
- A9c-05: the record table (624 kB, 252 kB compressed) comes before the first rows; if slow lines matter, split it (the counts of a word search need all of it, a kind link only its kind).
- `build_all.py`: the key of `search` does not include the songs index; if the songs' first-line rule alone changes, re-run `search` by hand (`--only search`).

## build_all — the search step

- **build_all may run the search step as it is.** `search` is STALE on purpose (the generator changed at 06:37, 06:55
  and 07:28; final since 07:28, sha256 2bcaca51…; the A11-10 fix after it is client code only and changes no
  generated file). It runs after `songs` (the list order does this), whose `public/index/songs/index.json` gives the
  songs' first lines.
- No particular settings: FOLD off, IN_FLIGHT 48, WORKERS 3 (the defaults). It needs about **7 GB free** (the Pagefind
  program peaks at 7.0 GB while writing; the script prints what the machine has when it starts). With less it stops
  with a plain message and changes nothing — then run it alone, when memory is free. Search and sem in one
  `build_all.py` run is fine (the steps run one after the other); two processes side by side need 7 GB plus sem's
  peak free.
- The bundle is not byte-stable between runs (records go to Pagefind 48 at a time): a run rewrites most of
  `public/pagefind`; `vani-refs.json` and `vani-songs.json` are kept byte for byte when their data has not changed.
- To rewrite only the record table over an unchanged bundle: `TABLE_ONLY=1 node scripts/build_search.mjs` under the
  data lock (`scripts/ops/with_data_lock.sh`; 75 s; nothing changes when the table is the same).

## Log of the day (the running record)

- **The bundle in `public/pagefind` is sound** (checked 05:55 UTC by builder 2 with an independent program,
  `scratch/w5/search/verify_bundle.mjs`, that does not reuse the generator's code): 52,624 records = the sources
  exactly (20,301 verses, 6,582 letters, 402 book chapters, 23,773 talk passages of 3,854 talks, 1,566 songs; no record
  missing, none extra, none twice, every record filed under its kind); `pagefind-entry.json` page_count 52,624; the
  record table `vani-table.json` names every record once, in source order, with the bundle's stamp and the right
  passage count for every talk. The generator now in the tree (sha256 783b25a4…) is byte for byte the one that built
  the bundle (scratch copy last changed 05:19:12, build started 05:19:55); the mirror is unchanged since 218e415.
  Searches on a served build (port 5318): a verse line, a talk phrase, a letter phrase and a song title each find
  their text (letter: 1 result, the right one; talk: the passage at rank 2 after the verse it quotes; song: first).
- A4a-31 `partly` and A10c-07 `partly` were marked by builder 1 (index text without markup; the Pagefind program
  watched, memory measured at 7.0 GB). What is left of both belongs to other packages (requests below).

- 06:30 — **the search page is rewritten around the record table** (`src/features/search/SearchPage.tsx`, new;
  `table.ts` finished — `datedIn`, `everyUnit`; `pagefind.ts` rewritten — one "fast" instance for every word search,
  a "browse" instance only for a list without words, `searchWords` (everyday spellings), `recordsOfKind`, chunk probes;
  `deva.ts` — `spellingsOf`, `looseKey`; `routes.tsx` warm-up). Kept: the `PAGE_KEYS` list that shell-features added
  to the page at 06:25. The tree type-checks (the one error left at 06:33 is in `src/lib/data.ts`, not ours).
- 06:37 — **generator change installed** (`scripts/build_search.mjs`, sha256 cd87c12c…: the record table also lists
  the first word of each of the 984 index chunks, read from Pagefind's meta file, for A4a-37) and the table of the
  bundle on the tree rewritten with `TABLE_ONLY=1` through `with_data_lock.sh` (75 s; 638,749 bytes; same stamp
  en_ab3686bc61; every other field identical to the scratch run). The bundle itself was not rebuilt.
- 06:40 — the times written in the first three requests were later than the files themselves; corrected to the
  times the files were written (05:02, 05:29, 05:30).

- 06:46 — **desktop checks passed** on a scratch build (port 5318, `scratch/w5/search/chk1.cjs`, out/chk1.json):
  A4a-01 (Songs 1,566, every tab its own number), A4a-02 (date sort: 1,501 = Talks 1,364 + Letters 137, 951 undated
  left out and said so), A4a-22 (talk cards "8/12/5 more passages", unfold to "Part 3 of 12"), A4a-07 (Krishna →
  "also searched as krsna"), A10b-12 (meaning link beside the count and twice when nothing is found), A4a-12 (results
  in 12 Tab stops, was 63; one tablist + tabpanel), A3a-28 ("Searching…" until this search's count), A4a-23, A4a-04,
  A11-02 (CPU ×8), A13-05 (48 results and scroll 5,979 restored on Back), A10b-39 (persons/places/concepts with
  KgNotice), A4a-33 + A4a-21 (place facet; 1976 → 207, + 1975 → 423), A3a-05 (lens 1970–71: 16,273 → 9,484 with
  the note), A4a-09 (plain message, Try again works, no npm), U4 ("985 with the words, and 55 close in meaning").
- 06:50 — phone checks (375 px, `chk2.cjs`): every control 44 px, sheet "Show N results", year grid 44 px; the keyboard
  case (375 × 450) showed the box did not rise when it already had focus → fixed (06:58, below).
- 06:55 — **requests to search answered**: index-a A10c-04/A10c-23 (generator keeps unchanged files byte for byte:
  `writeKept()`, installed, sha256 05b36fce…; checked on a scratch TABLE_ONLY run) and shared-text A12-02 (`unwiki` on
  the verse card).
- 06:58 — phone layout: only the box sticks on a phone (count and tabs scroll), a tap lifts the box to the header even
  when it had focus already, the sort moves into the filter sheet on a phone, the count's extras hidden there, the kind
  badge and year counts 12 px, a shorter hint in the box; "few texts hold these words — add the passages close in
  meaning" at the end of a short list (A4a-35); spellings both ways ("krsna" also searched as an everyday spelling).

- 07:02 — the reverse spellings measured in the browser (for each texts' spelling, how many records each everyday
  spelling adds: krishna +2,887 to krsna, vrindaban +1,416 to vrndavana, swami +7,070 to svami; 52 kept, those adding
  fewer than ten left out) → `COMMON` in `deva.ts`, `everydayOf()`; the page says "Also searched as krishna — the
  everyday spelling, which some letters use".
- 07:06 — the router put the page back at the top at every change of the address (undoing the lift of the box on a
  phone): every write now uses `preventScrollReset`, and a new list brings its top back under the box only when the
  reader was down in the old one. Measured at 375 × 450: box 62 px, count 137 px, first result 303 px (was 172 / 247 /
  413 with the page back at the top).
- 07:07 — "Search here" on the place page (`src/features/timeplace/PlacePage.tsx`, one line; owner timeplace-places).
  The place filter now matches by every spelling as found (index-a added `as` to places.json at 06:58).
- 07:10 — sorted by date with nothing dated left: the empty state names the reason and offers "Sort by best match"
  (A4a-02). Requests written: sem (A13-13 on /meaning), reader-books, talks-ui, timeplace-days (A4a-36 scoped links).
- 07:12 — marked fixed: A4a-01, A4a-22, A3a-28, A4a-23, A4a-04, A11-02, A4a-21, A3a-05, A10b-12, A4a-10, A4a-33;
  partly: A1b-19, A4a-36.

- 07:21 — checked on the scratch build (`chk6.cjs`, `chk4.cjs`): the undated empty state and its button (A4a-02), the
  palette without the index says no "npm" (A4a-09), brindaban → 4,070 and nabadwip → 391 with "also searched as
  vrndavana / navadvipa", recent searches listed and cleared (A4a-36); a cold `/search?q=surrender` loads Pagefind
  once (22 Pagefind requests before the first result, nothing fetched twice but the 26 kB places index); palette
  "See all N" = page for surrender (2,452) and Krishna (16,273).
- 07:23–07:28 — requests to search done: qa-smoke A11-15 (Names grid `grid-cols-1`, the passages toggle wraps,
  two hand-made small caps → `.label`), songs A9a-06 (excerpts and the verse card's translation follow the reading
  size), talks-text A9b-19 (`lang` on excerpts mostly in Devanagari or Bengali: `scriptLang()`), design rule c (the four
  empty-state cards `p-6`, was `p-6 sm:p-8`: 4 → 0 hits); palette A1b-28 in the generator (song first lines from the
  songs index, "Song_" subtitles cleaned; tested on a scratch copy, installed, sha256 2bcaca51…; reaches
  `public/pagefind` at the coordinator's build_all run). index-a's stale note answered.
- 07:31 — marked fixed: A4a-02, A4a-09, A4a-34.
- 07:32–07:47 — checked on scratch builds (07:29, 07:40): chk7 (A4a-31 excerpts and talk page; spellings 16,273 ×
  3), chk8 (phone edge, reading size, lang), qa-smoke's phone check, chk9 (A4a-35 short list → "Both"), chk4b
  (A9c-05 requests), chk10 (Devanagari excerpts). A kind link now starts the typing instance only after its first rows
  (A9c-05). Excerpts: each run of Devanagari or Bengali in a `<span lang>` (English around it stays English), and
  `sa-Latn` on an excerpt in transliteration (talks-text's rule; the coordinator's note of 07:4x). Flows: 13 of 14 pass
  on the 07:40 build; audit-search-filters read the count before the page had drawn it (the router renders in a
  transition) — the flow now waits for the count to change.
- 07:31–07:48 — marked fixed: A4a-02, A4a-09, A4a-34, A4a-07, A4a-31, A4a-35, A4a-12, A4a-37, A13-05, A10b-26;
  partly: A4a-36, A10c-07 (re-marked), A13-13, A10b-39, U4, A9c-05.

- 08:03–08:20 — the coordinator asked whether the generator is final (release 15's data run): yes, answered at 08:0x
  (no change planned to `build_search.mjs` or its inputs; run it after `songs`; about 7 GB free).
- 08:05–08:16 — **qa-flows A11-10 (the same address, two counts) fixed.** Pagefind 1.6 searches a word by its stem
  ("devotional" → "devot") and extends the stem over the chunks it has loaded, loading only the chunks of the word and
  of the stem; "devote"/"devoted" lie between them and only typing loaded them (`chk13`–`chk15`). New
  `src/features/search/stem.ts` — Snowball 3.0 English, which Pagefind 1.6 uses (one chunk fetched for "evening" and
  "university", not two as the older version would; `chk15`), equal to Snowball 3.0.1 on all 93,369 corpus words;
  `extensionProbes` preloads the chunks of the word and of its stem (0.25 extra chunks a word on average). Scratch
  build 08:13: fresh = typed for "devotional service" 6,709, "devotional" 12,670, "krishna consciousness" 7,527 (was
  5,379 / 6,709 and 6,426 / 12,670); qa-flows' addresses 871 and 176 both ways (`chk16`); flow 6.1-search with
  `--retries 0` passes on desktop, `--cpu 6` and the phone. Answered in the request file; A4a-37 re-marked (fixed,
  with the stem). `docs/SEARCH_NOTES.md` says how, and what is left ("the", two-letter stems).
- 08:20 — rebuilt (scratch, 08:20) and checked the answers that came in: shell-header's tab bar (`away.ts`) and sem's
  `/meaning` at 375 × 450 (`chk17`: /search box 62 px, count 137, first result 303, bar hidden while typing and back
  after; /meaning box 66, first passage 365, bar hidden), reader-books' "Search in this book" (`/read/bg` →
  `/search?book=BG` 653 texts, with "surrender" 67). Marked A13-13 fixed; A4a-36 and U4 re-marked (partly, what is left
  said). Totals: 24 fixed, 5 partly.
- 08:25 — hand-back written; the scratch server on port 5318 stopped.
- 08:57 — follow-up run started (A11-10 again, `lang`, `phoneKnown`, partly findings).
- 09:03 — two-letter words preloaded too (`extensionProbes`); flow `audit-search-same-address`.
- 09:20 — dictionary entry for a word typed as Sanskrit (A10b-39); flow `audit-search-dict-word`.
- 09:33 — badges /10, chosen tab count `text-muted`, `siteExcerpt` (requests of palette and qa-flows).
- 09:39 — follow-up run handed back; servers stopped.
