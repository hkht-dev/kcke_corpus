# Hand-back — palette (Command palette, ⌘K)

**State: done** (second builder, 05:50–08:10 UTC, 6 Dec 2026; follow-up run 08:56–09:06 UTC; third run, A11-24 axe faults, ended 09:32 UTC — see the last two sections). The first builder was stopped at 05:36 UTC by a usage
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
Package findings: **6 fixed** (A1b-28 closed in the follow-up run, with release 15's search data). Own findings:
**palette-x1 … palette-x9, all fixed** (x8: `openPalette(words)` for the not-found page, follow-up run; x9: the three axe-core faults of A11-24, third run).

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

## Follow-up run (08:56–09:06 UTC, 6 Dec 2026)

Scratch `/tmp/claude-0/s/494554464780/scratchpad/b/palette` (`probe.cjs`: not-found → palette with words, desktop and
phone; "dharmaksetre" rows). QA build of the tree on port 5534; port 5535 served a scratch copy of the tree
(`proj/`, `src` copied, the rest linked) in which `NotFound.tsx` calls `openPalette` exactly as suggested to
shell-features. Both servers stopped at the end.

1. **A10a-22 point 2 (shell-features waits on palette) — palette-x8.** `CommandPalette.tsx` exports
   `openPalette(words?: string)`: opens the palette with the words in its field, selected (typing replaces them, Enter
   searches or takes the reference they make); blank or none → empty, as ⌘K; an already open palette's field takes
   them. A small zustand store of the palette's own holds the words until the open dialog takes them (no change to
   `src/lib/store.ts`); closing still empties the field. How to call it, with the suggested NotFound code (address parts
   decoded, "-"/"_" as spaces, dots kept so "/bg2.13" stays a reference): appended to
   `requests/shell-features--shell-header--A10a-22.md` (09:05). Checked on the scratch build, 1280 px and 375 px:
   "/this-route-does-not-exist", "/krishna_consciousness/surrender" (See all 1,302 results), "/bg2.13" (Bg. 2.13 first,
   Jump) — words in the field, all selected, focused; "x" typed replaced them; Esc, Ctrl+K → empty; no console errors.
   `NotFound.tsx` itself not touched (shell-features' file).
2. **The coordinator's check — passes.** With release 15's `public/pagefind/vani-songs.json` (generated 08:19 UTC;
   0 rows "hari he" alone, 2 empty first lines as in the songs index): ⌘K "dharmaksetre" → first row "Dharmaksetre
   Kuruksetre Haiya Ekatra · Śrīla Prabhupāda · ei / sthāne vartamān bahu yoddhāgaṇ", desktop and phone, no console
   error.
3. **A1b-28 → fixed.** Flow `13.5-palette-author` now also checks the songs' own first line beside the song (from the
   songs index's `first`). Follow-up asked of search, not part of the finding's rows:
   `requests/search--palette--A1b-28-author.md` — the full-text hit's excerpt of a song can quote the record's author
   paragraph in the source spelling ("A.C. Bhaktivedanta Swami Prabh…"), on the search page as in the palette; best
   mended at the index so the two stay alike (the palette shows excerpts as indexed, palette-x5).

Flows on the real-tree build: desktop 09:01–09:04 — `13.5-palette-author`, `1.3-palette-menu`, `1.3-palette-refs`,
`1.3-palette-commands`, `1.3-palette-place-first`, `1.3-palette-count`, `1.3-jump`, `1.3-command`, `13.5-palette-song`:
9/9 pass; phone — `13.5-palette-author`, `1.3-palette-phone`: 2/2 pass. Whole-tree type check 09:03:53 UTC: 0 errors.
No behaviour test for the not-found → palette words yet: it belongs with NotFound's change (shell-features' flow
`audit-A10a-22-*`), e.g. visit "/krishna-consciousness", press "Search the corpus", expect the field to read
"krishna consciousness".

## Third run (A11-24, axe-core in the open palette; to 09:32 UTC, 6 Dec 2026)

Request `requests/palette--qa-flows--A11-24.md` (answered there): qa-flows' flow `10.3-axe` (`scripts/qa/flows/shell.mjs`)
found three serious/critical axe-core 4.14.1 faults in the open palette. Own finding **palette-x9, fixed**:
1. `aria-required-children` (critical): the "Nothing found" live region (`role=status`) sat inside `Command.List`
   (`role=listbox`); moved out, just before the list.
2. `color-contrast`: `text-faint` on the chosen row's `bg-accent-soft` (dark 4.36:1, light under too) — `ITEM` now
   turns faint lines muted on the chosen row. A second light-theme cause: the hit's kind badge (search's token
   `bg-verses/15 text-verses`, 4.4:1) — the palette's badge stands on a `bg-surface` backing (a chosen row's tint cannot
   darken it) with a local /10 tint (`HIT_TINT`). The search page has the same badge → request written:
   `requests/search--palette--A11-24-badge.md` (pagefind.ts tint /15 → /10; then `HIT_TINT` can go).
3. `label-content-name-mismatch` (wide screens): Close showed "Esc" but was named "Close". axe 4.14.1 drops a bracketed
   part of a name, so "Close (Esc)" still failed; named **"Close, Esc"** on a wide screen (title "Close (Esc)"),
   **"Close"** on a phone (cross only; same 640 px query as `sm`, so `1.3-palette-phone`'s exact "Close" holds).

Foreign file: `scripts/qa/flows/shell.mjs` (qa-flows, handed back) — `AXE_KNOWN` emptied (one edit, a comment says
why), so the flow now fails if any of the three comes back. Not touched: `package.json` (axe-core installed only in
scratch `/tmp/claude-0/s/494554464780/scratchpad/b/palette3/axe`; the coordinator adds axe-core@4.14.1 as a dev dependency).

Checked (QA build of the tree, 09:21 UTC, port 5560, stopped at the end; scratch `.../b/palette3`):
`AXE_PATH=<scratch>/axe/node_modules/axe-core/axe.min.js node scripts/qa/flows.mjs --only 10.3-axe [--mobile]` —
desktop, phone, desktop, phone 09:29–09:31: 4/4 pass, `axeKnown: []`, no warnings. Probes (`probe.cjs`, `probe2.cjs`,
`nothing.cjs`): "bg 2.13" (jump row chosen), "devotional service" with a hit row chosen by arrow keys, the empty
field, and "§" (nothing found: status outside the list, 0 rows) — three themes, 1280 and 375 px: 0 axe faults, no
console errors. `searchpage.cjs`: the search page's light-theme badge fault (3 nodes) — for search. Palette flows:
desktop 9/9 (`13.5-palette-author`, `1.3-palette-menu`, `-refs`, `-commands`, `-place-first`, `-count`, `1.3-jump`,
`1.3-command`, `13.5-palette-song`), phone 2/2 (`13.5-palette-author`, `1.3-palette-phone`) 09:31. Whole-tree type
check 09:26:45 UTC (after the last save of CommandPalette.tsx, 09:21:58): 0 errors.
Not checked: a real screen reader (whether the moved live region is announced the same — it is the same element and
text, now beside the list); Safari/Firefox.
