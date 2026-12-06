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

## In progress

- 05:58 — rewriting the search page around the record table (`src/features/search/table.ts`, written by builder 1
  and not yet used): counts, filters, date sort, time lens, one row per talk, from the table; one Pagefind instance
  for word searches.

## Left

All other findings of the package (see `python3 scripts/audit/slice.py search`), then roadmap U4.

## Requests written

- `docs/audit/fix/requests/index-a--search--A4a-33.md` — `as` (spellings as found) in `public/index/places.json`.
- `docs/audit/fix/requests/sync--search--A10c-07.md` — is the runner of the scheduled sync large enough (7.0 GB)?
- `docs/audit/fix/requests/talks-text--search--A4a-31.md` — `<br>` and the transcription marker on the talk page.
- Answered: `docs/audit/fix/requests/search--sem--A4b-31.md` (one arrival marker, sem's).
