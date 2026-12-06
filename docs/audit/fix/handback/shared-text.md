# Hand-back — package `shared-text` (running record, kept current while the work goes on)

Owner of: `src/components/{RichText,VerseDrawer,AuthorityBadge,BookmarkButton}.tsx`, `src/lib/{store,refs,data,cn}.ts`.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/shared-text` (copies of my files as they were at the start in
`orig/`; program checks `check_wiki.mjs`, `a1a11/compare.mjs`, `fmt_check.mjs` with the bundles in `harness/`; browser
checks `pw_check.mjs`, `pw_inert.mjs`, `pw_letters.mjs`, `pw_axe.mjs`, `pw_badge.mjs`, `pw_store.mjs`, `pw_drawer.mjs`).
Ports 5362 / 5363. First builder of this package (started 06 Dec 2026, about 06:00 UTC).

Behaviour test: `scripts/qa/flows/audit-shared-text.mjs` — flows `audit-A12-02-verse`, `audit-A12-02-prose`,
`audit-A9b-01-drawer-focus`, `audit-A1a-10-drawer-missing`, `audit-A12-10-letter-signs`, `audit-A9b-12-A6a-26-names`,
`audit-A1a-11-named-forms`, `audit-A2b-30-plain-names`, `audit-A3a-21-damaged-lens`, `audit-A3a-12-two-tabs` — all pass
on a fresh scratch build (the two-tabs flow once timed out opening /lectures at load average 120, then passed).
Type check (`npx tsc --noEmit -p .`) clean after every change.

## Done (marked)
- **A12-02 fixed** (high). Link code `[[path|label]]` shows as its label and links the verse its PATH names.
  `src/lib/refs.ts` `readLinks` / `unwiki` / `wikiTarget` / `hasWiki`; `Inline` in `RichText.tsx`; one-line `unwiki`
  uses in `sem/engine.ts`, `embed/{lib.ts,frame.tsx}`, `reader/{Chapter,VersePage,ShareCard}.tsx`. Request
  `requests/search--shared-text--A12-02.md`. Program: 3,221 links in 1,638 files all shown as labels, none lost.
- **A9b-01 fixed**. The verse drawer uses the shared `useModal` and is drawn into `<body>`.
- **A1a-10 upstream**. The drawer says why a reference opens nothing (canto not in the library / beyond the chapter /
  no such chapter); the source's text slips are listed in the status line.
- **A12-10 partly**. (a) done: a letter's asterisks are note signs (`Inline notes`, raised "*"), never italics;
  `LetterPage.tsx` passes `notes` (4 calls); the fidelity check reads letters the same way (`stars: "notes"` in
  `scripts/qa/fidelity/_lib.mjs` + `letters.mjs`). Left (b) to letters-people: 30 letters whose letter stands in
  `postscript` (request `letters-people--shared-text--A12-10.md`; list in the status line).
- **A9b-12 partly**. Names begin with the visible words: bookmark "Save: <title>" / "Saved: <title>", authority chip,
  header and home search, chapter rows, talk segment rail and copy-link. Left: the header reading-time link
  ("0m") — me-data's (request `me-data--shared-text--A9b-12.md`, with the `me.mjs` lines to change).
- **A6a-26 fixed**. Authority profile written out ("Śrīla Prabhupāda, primary · Weight: highest, primary · Status:
  verified …"), shown with the site's Tooltip on hover and keyboard focus, read as the chip's description.
- **A2b-30 fixed**. `plainName` in `data.ts`: a name from the address goes into a file address only when it is one
  plain name (letters with diacritics, digits, `_ - .`, not `.`/`..`); otherwise "404" at once → the page's not-found.
  Applied to every loader of data.ts. Other packages' loaders that could use it: `useSong` (songs/lib.ts), the
  `qa/<year>` query of `lectures/QaPage.tsx`.
- **A3a-21 fixed**. Stored lens and settings read with care (persist `merge`): not a day / backwards / every year →
  no lens; theme, reading size and layers only when valid. timeplace-days' "every year is no lens" rule kept
  (now `everyYear`, used by `setLens` and the merge).
- **A3a-12 fixed**. `shareAcrossTabs` (store.ts): the `storage` event rehydrates the lens and the settings in every
  other tab; nothing is written back.
- **A9a-04 needs-owner**. First-visit theme: follow the device, or keep dark (BUILD_BRIEF says "default dark")? The three
  changes for "follow the device" are written in the status line (store.ts, index.html boot script — shared-build,
  lovable THEME_BOOT — coordinator); they go together or not at all.
- **A1a-11 fixed**. RichText also links "Gītā (18.66)", "[Īśo mantra 1]" / "(Īśopaniṣad 7)", "Upadeśāmṛta (9)",
  "Caitanya caritāmṛta (Ādi 5.142)", "Madhya-līlā 8.227" (not after "Caitanya-bhāgavata"). Bare numbers and
  "(Ādi 85.34)" after the Mahābhārata deliberately left as text. Program over 87,720 texts: 70 new links, all to
  verses the library holds, no word changed, no link lost. Upstream slip: SB_3_29_038 "Ādi 5.14" for Ādi 5.142.

## Not mine, done on request
- **songs A9a-06** (request `shared-text--songs--A9a-06.md`, answered there): the verse drawer's script, verse and
  translation follow the reading size; its purport lead is 92 % of the reader's size. Measured ×1.5 and ×0.8.
- **letters-people A9c-06 note**: `fmtDate` (refs.ts) keeps one formatter per option set; 56,048 calls compared, 0
  differences; 18 ms instead of 715 ms for every date once.

## Edits in other packages' files (all small, exact replacements; named in --files)
`src/features/letters/LetterPage.tsx` (notes prop), `scripts/qa/fidelity/{_lib,letters}.mjs` (stars "notes"),
`scripts/qa/flows/me.mjs` (bookmark names), `src/components/Layout.tsx` (header search name),
`src/features/reader/Chapter.tsx` (row names; earlier `unwiki`), `src/features/lectures/{LecturePage,Transcript}.tsx`
(rail and copy-link names), `src/features/home/Home.tsx` (search name), `src/features/sem/engine.ts`,
`src/features/embed/{lib.ts,frame.tsx}`, `src/features/reader/{VersePage,ShareCard}.tsx` (`unwiki`).

## Foreign edits seen in my files
- `src/lib/data.ts`: `useBooks(on = true)` and the `once404` retry rule (other builders); I changed only `once404`'s
  parameter type to `e: Error` (it broke the type check of the whole tree).
- `src/lib/store.ts`: timeplace-days' `setLens` rule (A3a-01; coordinator's notice) — kept, as `everyYear`.

## For the coordinator
- Tracker row 2.3: link code — 3,221 links in 1,638 files now shown as labels (the row says 1,687 in 1,127); with
  A1a-11, 70 more references are links.
- A9a-04 is the owner's decision (above).
- Requests open with other packages: search (A12-02), letters-people (A12-10 b), me-data (A9b-12), fidelity (notice).

## Left
- A9c-02, A10a-08, A10a-19, A3a-19, A6a-33 (in this order).
