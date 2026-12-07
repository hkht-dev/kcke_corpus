# Hand-back — package `shared-text` (final, 6 Dec 2026)

Owner of: `src/components/{RichText,VerseDrawer,AuthorityBadge,BookmarkButton}.tsx`, `src/lib/{store,refs,data,cn}.ts`.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/shared-text` (copies of my files as they were at the start in
`orig/`; program checks `check_wiki.mjs`, `a1a11/compare.mjs`, `fmt_check.mjs`, `routes_check.mjs` with the bundles in
`harness/`; browser checks `pw_*.mjs`, `a9c09/pw_motion.mjs`, `a9c09/pw_phone.mjs`). Ports 5362 / 5363.
First builder of this package (started 06 Dec 2026, about 06:00 UTC; finished about 08:20 UTC).

**All 16 findings marked: fixed 10 · partly 1 · upstream 2 · needs-owner 1 · deferred 2** (after the follow-up run below;
the first run ended at fixed 9 · upstream 2 · needs-owner 1 · deferred 4).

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


---

## Follow-up run (6 Dec 2026, about 09:00–09:30 UTC; scratch `/tmp/claude-0/s/494554464780/scratchpad/b/shared-text`, ports 5546 / 5547)

The first run's scratch folder is gone; nothing of it was needed. Items given by the coordinator:

1. **A3a-19 → fixed** (shell-features' note `requests/shared-text--shell-features--A3a-19.md`, answered there).
   The shared-link half was built by shell-features in `TimeLens.tsx`. The Back half is in `src/lib/store.ts`:
   every change of the lens made in this tab keeps the old period on the current history entry and pushes an entry
   with the same address, router key and router state holding the new one (raw `history.pushState`, so the router sees
   no page change: no scroll to the top, no new title, the place kept). A `popstate` between two entries of the same
   page (`stepBack`) puts that entry's period back; Forward brings it again; one more Back leaves the page. One line in
   `src/components/Layout.tsx`: `useLensSteps()` (tells the store the router's key of the page shown). No step for
   another tab's change, Back's own change, a change made as the address changes (the `?lens=` link — Back still leaves
   the page the link opened), or while a phone-layout layer still has its own entry (the step waits up to 3 s for it;
   a step back that closes a layer holds the same period on both entries, so it is never taken for a lens step —
   this matters because `stepBack` can hear the `popstate` before `components/ui.tsx` stops it).
   Two things learnt on the way: react-router memoises the location from its parts, so a Back between two entries with
   the same key reaches no `useLocation()` effect (hence the `popstate` listener); and react-router 7 writes a
   `navigate(…, { replace: true })` to the history at once, before the caller's next line (hence "the address changed
   under the router" as the sign of a link's period, not `?lens=` in the address).
   **Not built:** a tab-only lens (sessionStorage) that wins over the stored one — it would undo A3a-12 (one lens for
   every tab); shell-features came to the same view.
   Flow `audit-A3a-19-back-undoes-lens` (in `scripts/qa/flows/audit-shared-text.mjs`): passes desktop (2 runs) and
   phone (5 runs; one early phone failure was the flow's own evaluate during the cross-document Back, fixed with
   `page.goBack`). Lens flows passing on the same build, desktop and phone: 3.2-lens, audit-A3a-02/-12/-21, A13-16,
   A13-25, 1.3-palette-commands, 1.3-palette-phone, audit-search-lens, audit-explore-periods, 11.5-talks,
   4.3-network-address.
2. **A10a-19 → partly**: `scripts/qa/routes_check.mjs` (new, recreated — the scratch copy was gone). It loads the
   builders from the TypeScript source with jiti (already in node_modules through the build; no new dependency):
   `to`, `kgTo`, `songTo`, `s4To` — 69 builders, 115 addresses (every value of a fixed-value parameter, with and
   without optional ones) against 92 route patterns read as `smoke.mjs` reads them: 0 problems. It fails when an
   address leads to no page, when a builder has no samples (a new builder is noticed), or when samples name a builder
   that is gone; checked by a negative run on a scratch copy (2 problems, exit 1). `--list` shows the 12 patterns no
   builder reaches. Left: the release checks running it (coordinator; `scripts/release/` is no-touch) and step 2, the
   registry `src/lib/routes.ts` (plan in the status line).
3. **`src/features/me/AdminAccessPage.tsx:69`** crumb `'/me'` → `to.me()`: a gate file — not touched; still for the
   coordinator.
4. **A9c-02** stays deferred: `RELEASE15_CUT` is not in the lock folder; index-b is porting the generator change
   (their note at the end of `requests/index-a--shared-text--A9c-02.md`). The data hooks and the three pages follow
   once `public/index` has the year files and xref stubs.

Also answered: **index-b's `requests/shared-text--index-b--A2a-08.md`** — two talk kinds added to `CAT_LABEL`
(`src/lib/refs.ts`): `song` → "Song" (sung without a purport) and `kirtana` → "Kīrtana" (recorded without a spoken
transcript). They are drawn as "Other" on the talk pages like every kind outside the five main groups, and show nowhere
until the index gives the seven files these kinds.

Files changed in this run: `src/lib/store.ts`, `src/lib/refs.ts` (mine); `src/components/Layout.tsx` (shell-header,
2 lines by Edit: the import and `useLensSteps()`); `scripts/qa/flows/audit-shared-text.mjs` (mine);
`scripts/qa/routes_check.mjs` (new, A10a-19); the two request files. Type check (`npx tsc --noEmit -p .`) clean after
the last change. Server on 5546 stopped.

### For the coordinator (this run)
- Release note: Back undoes a change of the time lens's period (A3a-19).
- Add `node scripts/qa/routes_check.mjs` to the release checks (A10a-19).
- `AdminAccessPage.tsx:69` crumb (gate file), as before.
- Not checked: Firefox and WebKit (Chromium only, desktop and phone); the locked build with sign-in.

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026)
- **A10a-19 → deferred** (the registry), with the test part complete. `scripts/qa/routes_check.mjs` (already in
  scripts/qa/ from the follow-up run) now also checks the menus: every entry, sub-page link and tab of
  `src/components/shell/nav.ts` (44 — the header menu, phone sheet, footer and command palette are all drawn from
  NAV_GROUPS, so "every menu entry is a palette entry" holds by construction) must lead to a page, and every menu
  page must light a tab. Run: 69 builders, 115 addresses, 44 menu and tab entries, 92 patterns, 82 reached, exit 0,
  0.4 s. Negative test on a scratch copy (a menu entry pointed at `/no-such-page`): 1 problem, exit 1. "Every pattern
  has a smoke address" is smoke.mjs's own check.
- Request written: `docs/audit/fix/requests/release-ops--shared-text--A10a-19.md` — run it at every release (one case
  in `release.sh`'s `extra_check`, default list `doclint routes`).
- Deferred plan: the registry `src/lib/routes.ts` from which nav.ts, smoke.mjs's RAW_ROUTES, design_routes.cjs and the
  prerender list are derived one at a time, each move checked by routes_check.
