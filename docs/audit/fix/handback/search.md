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

## In progress

- 07:32 — checks on the 07:29 scratch build: the requests (`chk8.cjs`), qa-smoke's phone check for /search, A4a-31
  and spellings (`chk7.cjs`), then the flows (desktop and --mobile), then the remaining marks and this hand-back.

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
