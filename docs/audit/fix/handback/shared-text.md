# Hand-back — package `shared-text` (final, 6 Dec 2026)

Owner of: `src/components/{RichText,VerseDrawer,AuthorityBadge,BookmarkButton}.tsx`, `src/lib/{store,refs,data,cn}.ts`.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/shared-text` (copies of my files as they were at the start in
`orig/`; program checks `check_wiki.mjs`, `a1a11/compare.mjs`, `fmt_check.mjs`, `routes_check.mjs` with the bundles in
`harness/`; browser checks `pw_*.mjs`, `a9c09/pw_motion.mjs`, `a9c09/pw_phone.mjs`). Ports 5362 / 5363.
First builder of this package (started 06 Dec 2026, about 06:00 UTC; finished about 08:20 UTC).

**All 16 findings marked: fixed 9 · upstream 2 · needs-owner 1 · deferred 4.**

Behaviour test: `scripts/qa/flows/audit-shared-text.mjs` — flows `audit-A12-02-verse`, `audit-A12-02-prose`,
`audit-A9b-01-drawer-focus`, `audit-A1a-10-drawer-missing`, `audit-A12-10-letter-signs`, `audit-A9b-12-A6a-26-names`,
`audit-A1a-11-named-forms`, `audit-A2b-30-plain-names`, `audit-A3a-21-damaged-lens`, `audit-A3a-12-two-tabs` — 10/10 pass
on the final scratch build (also 8.4-bookmark, 15.4-notes, 2.3-drawer-purport, 2.3-drawer-elsewhere). Type check
(`npx tsc --noEmit -p .`) clean after the last change.

## Fixed (9)
- **A12-02** (high). Link code `[[path|label]]` shows as its label and links the verse its path names
  (`refs.ts` `readLinks`/`unwiki`/`wikiTarget`/`hasWiki`; `Inline` in `RichText.tsx`; one-line `unwiki` uses in
  `sem/engine.ts`, `embed/{lib.ts,frame.tsx}`, `reader/{Chapter,VersePage,ShareCard}.tsx`). 3,221 links in 1,638
  files shown as labels, none lost.
- **A9b-01**. The verse drawer uses the shared `useModal` and is drawn into `<body>`.
- **A9b-12**. Names begin with the visible words: bookmark, authority chip, header and home search, chapter rows, talk
  rail and copy-link; the header reading-time link done by me-data on request.
- **A6a-26**. Authority profile written out in words, shown with the site's Tooltip on hover and keyboard focus.
- **A2b-30**. `plainName` (`data.ts`): a name from the address enters a file address only when it is one plain name;
  otherwise 404 at once. Could also serve `useSong` (songs/lib.ts) and the `qa/<year>` query of `QaPage.tsx`.
- **A3a-21**. Stored lens and settings read with care (persist `merge`); timeplace-days' "every year is no lens" rule
  kept (`everyYear`).
- **A3a-12**. `shareAcrossTabs` (`store.ts`): the `storage` event rehydrates lens and settings in other tabs.
- **A1a-11**. RichText also links "Gītā (18.66)", "[Īśo mantra 1]", "Upadeśāmṛta (9)", "Caitanya caritāmṛta (Ādi
  5.142)", "Madhya-līlā 8.227" (not after "Caitanya-bhāgavata"); 70 new links, all to held verses, no word changed.
- **A10a-08**. Builders `to.meaning(q?)`, `to.meaningMap()`, `to.exploreView(view)`; every hand-written address the
  finding names now comes from a builder (14 files, listed in the status line).

## Upstream (2) — source text, mirror unchanged
- **A1a-10**. The drawer says why a reference opens nothing; label slips of the source listed in the status line.
- **A12-10**. (a) letter asterisks are note signs (RichText `notes`, LetterPage, fidelity check); (b) done by
  letters-people on request; 78 source files with the letter filed in `postscript` listed in the status line.

## Needs the owner (1)
- **A9a-04**. First-visit theme: follow the device, or stay dark (BUILD_BRIEF: "default dark")? The three changes
  for "follow the device" (store.ts; index.html boot script — shared-build; lovable THEME_BOOT — coordinator) are in
  the status line; they go together or not at all.

## Deferred (4), each with a plan in its status line
- **A9c-02** — starts in the generator (no-touch): request `requests/index-a--shared-text--A9c-02.md` (xref tuples
  with the row's fields; year shards of lectures and letters); then data.ts hooks and the three pages.
- **A10a-19** — route registry; its first test exists (`routes_check.mjs` in scratch: 50 builders × 76 route
  patterns, 0 misses) for qa-smoke to take in.
- **A3a-19** — lens in the address (`?lens=`), mostly TimeLens.tsx (shell-features).
- **A6a-33** — one shared "Where this text comes from" panel across five reading pages.

## Not mine, done on request
- **songs A9a-06**: drawer script, verse and translation follow the reading size (answered in the request).
- **letters-people A9c-06**: `fmtDate` keeps one formatter per option set (56,048 calls, 0 differences).
- **shell-header A9c-09**: framer-motion removed from `VerseDrawer.tsx` (CSS `starting:` + 320 ms
  `data-state="closed"` way out, inert while leaving) and `BookmarkButton.tsx` (CSS press, Web Animations pop,
  `starting:` note button and panel). Answered in the request with the checks.

## Edits in other packages' files (small, exact; named in --files)
`features/letters/LetterPage.tsx`, `scripts/qa/fidelity/{_lib,letters}.mjs`, `scripts/qa/flows/me.mjs`,
`components/Layout.tsx`, `features/reader/{Chapter,VersePage,ShareCard}.tsx`, `features/lectures/{LecturePage,
Transcript}.tsx`, `features/home/Home.tsx`, `features/sem/{engine.ts,CloseInMeaning,MapPage,SemPage}.tsx`,
`features/embed/{lib.ts,frame.tsx}`, `components/shell/nav.ts`, `components/CommandPalette.tsx`,
`features/search/SearchPage.tsx`, `features/me/{MePage,Tracker}.tsx`, `features/kg/time/TimePage.tsx`,
`features/explore/{viz,ExploreHub}.tsx`, `features/provenance/WhatsNew.tsx`.

## Foreign edits seen in my files
- `data.ts`: `useBooks(on = true)` and the `once404` retry rule (other builders); I changed only `once404`'s
  parameter type (`e: Error`) — it broke the type check of the whole tree.
- `store.ts`: timeplace-days' `setLens` rule (A3a-01) — kept, as `everyYear`.

## For the coordinator
- A9a-04: the owner's decision (above).
- `src/features/me/AdminAccessPage.tsx:69` crumb `'/me'` → `to.me()` (gate file, one word; A10a-08).
- A9c-02: the generator request to index-a / index-b (`requests/index-a--shared-text--A9c-02.md`).
- Upstream lists for the source: A1a-10, A12-10 (78 letters), A1a-11 (SB_3_29_038 "Ādi 5.14" for Ādi 5.142).
- Tracker row 2.3: link code now 3,221 links in 1,638 files shown as labels (the row says 1,687 in 1,127); A1a-11
  adds 70 links.
- A10a-19: take `routes_check.mjs` (scratch) into `scripts/qa/` and the release checks (qa-smoke / coordinator).
- axe chart-bar name order on /lectures (12), /qa (12), /people (11) — for their owners (A9b-12 status line).
- framer-motion still in the frame after A9c-09: `Layout.tsx` (MotionConfig) and `highlights/SelectionToolbar.tsx`.

## Requests
Written: `search--shared-text--A12-02` (done), `letters-people--shared-text--A12-10` (done), `fidelity--shared-text--
A12-10` (notice), `me-data--shared-text--A9b-12` (done), `index-a--shared-text--A9c-02` (open).
Received, all answered: `shared-text--songs--A9a-06`, `shared-text--letters-people--A9c-06`,
`shared-text--coordinator--store-lens` (rule kept), `shared-text--shell-header--A9c-09`.
