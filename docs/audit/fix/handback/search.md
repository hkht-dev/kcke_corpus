# Hand-back — work package `search` (search page and the full-text index)

**Running record** — kept current while the work goes on. If this builder is stopped, the next one starts here.
Builder 1 worked until 05:36 UTC (stopped by a usage limit); builder 2 took over at 05:50 UTC.

## Done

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

## In progress

- 06:45 — checking every finding in a browser on a scratch build (port 5318), then marking each.

## Left

The findings not yet marked (all but A4a-31 and A10c-07), then roadmap U4 (built into the page: the switch "Exact
words · Both · Close in meaning"; to be checked and marked).

## Requests written

- `docs/audit/fix/requests/index-a--search--A4a-33.md` — `as` (spellings as found) in `public/index/places.json`.
- `docs/audit/fix/requests/sync--search--A10c-07.md` — is the runner of the scheduled sync large enough (7.0 GB)?
- `docs/audit/fix/requests/talks-text--search--A4a-31.md` — `<br>` and the transcription marker on the talk page.
- Answered: `docs/audit/fix/requests/search--sem--A4b-31.md` (one arrival marker, sem's).
- `docs/audit/fix/requests/palette--search--A4a-07.md` — the palette's "See all N results" row: `searchWords` and
  `resultCount` (one per talk, everyday spellings), the npm message (A4a-09), dictionary words and journeys (A10b-26).
- `docs/audit/fix/requests/shell-header--search--A13-13.md` — hide the tab bar while a text field has focus (phones).
- `docs/audit/fix/requests/language--search--A1b-19.md` — use `looseKey()` in the dictionary and the śloka index.
- (06:40) the times written in the first three requests were later than the files themselves; corrected to the
  times the files were written (05:02, 05:29, 05:30).
