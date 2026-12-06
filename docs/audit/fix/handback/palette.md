# Hand-back — palette (Command palette, ⌘K)

**State: done** (second builder, 05:50–08:10 UTC, 6 Dec 2026). The first builder was stopped at 05:36 UTC by a usage
limit; its edits are in the tree (save 22a5f58) and were judged, finished or taken out as below.

Owned file: `src/components/CommandPalette.tsx`. Behaviour tests: `scripts/qa/flows/audit-palette.mjs` (new, 7 flows).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/palette` — `probe.cjs` (rows, selected row, where Enter leads, for
a list of queries), `phone.cjs` (375 px: close control, placeholder, small text, targets), `cmds.cjs` (what each
command does), `back.cjs` (Back on a phone), `count.cjs` / `count2.cjs` (the palette's count against the search page's,
without and with a time lens), `empty.cjs` / `noidx.cjs` (empty states; text search refused), `tab.cjs` (canto tab),
`flake.cjs`, `shots.cjs`, `typing.cjs` / `prof.cjs` (long tasks and CPU profile while typing, CPU ×4), `loads.cjs`,
`concepts.cjs` (which lists a fresh visit fetches for a reference, a date, a word), `enter-now.cjs` (Enter pressed the
moment a row shows selected, CPU ×4), `excerpts2.cjs`, `bench/bench2.mjs` (name ranking timed in Node on the real
data; proof that the pre-test drops no match). All browser checks on a QA build of the tree (`vite build
--bypass-lock`, served on port 5320 by `scripts/qa/serve.mjs`), Chromium; port 5321 held the build-start palette for
comparison. Both servers stopped 08:05.

## Counts
Package findings: **5 fixed, 1 partly** (A1b-28 — its last part is done in the search generator and reaches the site
at the next search build). Own findings from the reader pass: **palette-x1 … palette-x7, all fixed**.

## Where the first builder stopped, and what was done with it
- It had rewritten the palette: pages from the menu itself (`shell/nav.ts`), the five Explore views, commands, name
  matching across spellings ranked by how well the text names each thing, a close button and a phone layout, the song
  author name, and an excerpt clean-up; and it had added `runShortcut` to `src/features/shell/Shortcuts.tsx`.
- It stopped while measuring what single journeys would cost the palette (request A3b-17) and whether a cached list
  would need a new stored key in `src/features/me/store.ts`. No code had been written for it. Nothing new is stored
  (the palette's only key `vani-palette-recent` is already listed in DEVICE_TRACES), so store.ts needs no change.
- Judged sound after review and measurement, except the excerpt clean-up (taken out: palette-x5). Not a regression:
  opening and typing cost about the same as the build-start palette on a CPU slowed ×4 (both dominated by the dialog's
  layout and style work), and name matching was made cheaper (palette-x4).

## Findings of the package
| id | status | what | how checked |
|---|---|---|---|
| A4a-14 | fixed | pages = the site menu (NAV_GROUPS) plus everyday words; "search by meaning", "question atlas", "themes over time" lead first | browser 07:36–07:39; flow `1.3-palette-menu` |
| A10a-12 | fixed | the five Explore views by heading and keywords (trends, heat, flows, corpus atlas, words) | browser 07:39; flow `1.3-palette-menu` |
| A4a-15 | fixed | commands: Surprise me, Time lens / Clear the time lens, Zen mode, Larger / Smaller / Normal reading text, themes, Keyboard shortcuts | `cmds.cjs` 07:40; flow `1.3-palette-commands` |
| A4a-26 | fixed | name groups ranked by match quality, then size; everyday place names | browser 07:30 (mayapur, vrndavana, vrindavan, bombay, mumbai, la …); flow `1.3-palette-place-first` |
| A4a-27 | fixed | phone: 44 px Close, short placeholder + "Try:" line, no keyboard foot, Back closes (A13-04's hook) | `phone.cjs` 07:42 light + sepia, `back.cjs` 06:48; flow `1.3-palette-phone` |
| A1b-28 | partly | author shown "Śrīla Prabhupāda"; titles as the song page (764 plain titles are the source's, none has a transliterated title); excerpt markup gone at the generator (search A4a-31). Left: the song's first line ("ei", "hari he" ×27) and "Song_" in song excerpts — done by search in `scripts/build_search.mjs` (request answered 07:29), live after the next search build | browser 07:30; flow `13.5-palette-author` |

## Own findings (reader pass and requests)
| id | status | what |
|---|---|---|
| palette-x1 | fixed | single journeys by title, loaded on request ("journey london", "journeys 1976"), then listed for any text in the visit |
| palette-x2 | fixed | "In the texts" searched and counted as the search page (searchWords, one per talk, time lens), no number before the record table; could-not-load note (A4a-09); words found nowhere / only outside the lens handled ("Clear the time lens" row) |
| palette-x3 | fixed | references the parser leaves out: canto / līlā as a whole, "SB 1/2/6", "19.4.1975", "4/19/1975", "19th of April 1975" |
| palette-x4 | fixed | name matching 2–5× cheaper (key cache + substring pre-test, no match lost); concepts not fetched for a reference |
| palette-x5 | fixed | excerpts shown as indexed: the first builder's clean-up removed (it also stripped "[indistinct]" from transcripts) |
| palette-x6 | fixed | "notes" → Highlights & notes; admin row by `to.admin()`; "normal size" answers at 100 % ("already the normal size") instead of opening a search |
| palette-x7 | fixed | Enter answered from the rows' own record before cmdk (cmdk attaches a row's listener in an effect; once, under load 62–113, Enter on a selected row was not taken for 80 s) |

## Requests to palette, answered
- `palette--timeplace-places--A3b-17.md` — A3b-17 done (palette-x1); A3b-13 settled: index-a made `lectures` in
  `places.json` count recordings, the palette reads it (London 196 talks, as the place page).
- `palette--search--A4a-07.md` — A4a-07/A4a-22 and A4a-09 done (palette-x2; counts equal to the page on 6 words, and on
  3 under a lens); A10b-26/A10b-39: the dictionary row exists already ("Sanskrit dictionary: words like …"); journeys
  as above (`public/index/journey.json` is the list of stays, not the journeys). Also pointed out the "Song_" subtitle in
  their index (done by them since).

## Requests written
- `search--palette--A1b-28.md` — first line of a song from the songs index; "Song_" dropped from indexed subtitles.
  Answered by search 07:29: done in `scripts/build_search.mjs`, tested on a scratch copy; **reaches `public/pagefind`
  only at the coordinator's next search build** (`build_all.py`). Check then: ⌘K "dharmaksetre" → "Śrīla Prabhupāda ·
  ei / sthāne vartamān bahu yoddhāgaṇ".

## Foreign files touched
- `src/features/shell/Shortcuts.tsx` (shell-features): `runShortcut` export and one effect, 8 lines (first builder;
  notice `requests/shell-features--palette--A4a-15.md`).
- `scripts/qa/flows/audit-palette.mjs` — new, mine.
- Edits made in my file by others, reviewed and kept: `useBackCloses(open, …)` (A13-04, Back closes the palette on
  phones; checked: Back closes it, a chosen row is one history step, a command leaves none); concept rows also match
  their other names from a fifth field of `concepts/search.json` (kg-atlas, A5a-29; the field is not in the data yet,
  harmless until it is). The review page's description (A5a-12) comes from `nav.ts`; nothing in the palette overrides it.
- A slip of mine, mended: from 06:40 to 06:53 `src/features/search/SearchPage.tsx` did not type-check because I had
  added "journey" to the exported `NameGroup` kind; the export keeps its five kinds now (journeys are the palette's own).

## Behaviour tests (`scripts/qa/flows/audit-palette.mjs`)
`1.3-palette-menu`, `1.3-palette-commands`, `1.3-palette-place-first`, `1.3-palette-phone` (phone only),
`13.5-palette-author`, `1.3-palette-count` (also under a time lens), `1.3-palette-refs`. Run on the QA build:
desktop 07:55 — 9/9 pass with the older `1.3-jump`, `1.3-command`, `13.5-palette-song` (an earlier run at 07:47 had
`1.3-palette-menu` flaky once: the lost Enter of palette-x7); phone 07:57 — 10/10 pass (the same and
`1.3-palette-phone`). After the last save (07:55): whole-tree type check 08:03, 0 errors; `concepts.cjs` 08:01 and
`enter-now.cjs` 08:03 as above (palette-x4, palette-x7).

## Not checked
- Safari and Firefox; a real phone (the on-screen keyboard and `visualViewport` only emulated); a screen reader.
- Single journeys on a slow phone (twelve indexes are loaded and worked through when asked for).
- On a first visit, the very first text hits are shown before the record table arrives: under a time lens those rows
  are not yet limited to the period (the count is, when it comes).
- The canto jump uses the contents page's own `?g=SB_10` tab parameter (reader's `BookToc.tsx`); if that changes, the
  jump lands on the first tab (flow `1.3-palette-refs` would say so).

## Next
1. Coordinator: the search build, so that A1b-28's song rows take the songs' first lines and lose "Song_".
2. `parseRef` (search, `refparse.ts`) could take over the palette's extra spellings (palette-x3), so that the search
   page's own jump reads them too.
3. Rows for a filtered list: "letters to Rūpānuga" → `/letters?to=rupanuga`, "talks in Bombay" → `/lectures?place=bombay`,
   "morning walks in Los Angeles" → `/lectures?cat=morning_walk&place=los-angeles` (today such text gives the full-text
   search; the person or place row only when the name stands alone).
4. A small generated list of the journeys (slug, title, blurb) beside the indexes (home-journeys-network) would let the
   palette list them always instead of on request.
5. Small, for search: once text is typed, `index/places.json` (26 KB) is fetched twice — by the palette (the query
   cache `usePlaces()` shares) and by the record table, which fetches it itself (`features/search/table.ts`). Harmless;
   the table could read the shared cache.
