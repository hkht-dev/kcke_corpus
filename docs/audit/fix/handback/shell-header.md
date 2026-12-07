# Hand-back — shell-header (header, menus, phone navigation, footer, layout frame)

Owns `src/components/shell/**` and `src/components/{Layout,Site}.tsx`. 24 findings: **19 fixed, 3 partly, 2 deferred**
(each recorded in `docs/audit/fix/status/shell-header.jsonl`). Builder's last word: 6 Dec 2026, 08:55 UTC (second
session, after the first ended at about 08:25 UTC; its work is below, the second session's under "Second session").

## How it was checked

- **Builds**: a private copy of the tree in the scratch folder (the shared checkout was mid-edit by other builders),
  built with `BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build`, served by `scripts/qa/serve.mjs`. Last build 08:32 UTC
  from a fresh copy of the whole `src/` (so it includes the other builders' work of that moment). Type check of the
  whole tree: 0 errors (`scripts/ops/tsc_status.sh`, 08:13 UTC).
- **Behaviour tests**: `scripts/qa/flows/audit-shell-header.mjs`, 16 flows, on desktop (1360 px) and phone (375 px,
  touch). Final run on the 08:32 build: desktop 11/11 pass (the phone-only ones skip), phone 14/14 pass, with
  design-css's `11.5-back-to-list-place` (rowShift 0). Earlier runs also passed design-css's
  `11.5-verse-to-talk-segment`, `11.3-verse-from-chapter`, `1.4-read-in-chapter-lands` and shell-features'
  `audit-A9a-17-offline-screen`.
- **Probes** (Playwright, in the scratch folder): the header row at 320–1440 px online and offline (no overflow, every
  control 44 px below lg); layout shift on 14 main routes and on a list, reading pages and the dictionary at 1440 and at
  375 with the processor slowed ×4 (0–0.044); Back after reload on a verse page and the talks list (0 px off); focus
  after a frame link; the reading mode on a talk, a scripture chapter, a letter and a book chapter; the offline sign
  looked at in dark, light and sepia.
- **Page test**: `scripts/qa/smoke.mjs` on 57 addresses (/, /read…, /lectures…, /letters…, /dictionary, /search, /me,
  /about, /knowledge…, /today, /places, /globe) in dark, light and sepia, desktop and phone: 312/342 on the 08:04 build;
  all 30 failures were outside the shell and already mended in the source by their owners (`/knowledge/unit/*`
  "Stat is not defined" in UnitPage; `/today` asking for day files the data did not yet have) — on the 08:32 build
  those pages pass (10/10).

## Second session (6 Dec 2026, 08:47–08:55 UTC)

- **Coordinator item 1 — framer-motion out of the shell (A9c-09, still `partly`).** `Layout.tsx` no longer imports
  framer-motion: the `MotionConfig reducedMotion="user"` wrapper is gone. In its place `shell/motion.ts`
  (`followReducedMotion()`, called once as the site starts) fetches framer-motion only for a reader who asked for less
  motion — the same copy the pages use — and sets `MotionGlobalConfig.skipAnimations`, so the 33 pages that still
  animate with it keep following the setting (instant, as index.css makes CSS transitions); a change of the setting
  while reading is followed both ways. Checked on a scratch build: `/read` with reduced motion — the cards at opacity 1,
  no transform, 120 ms after first paint; without — 0.00–0.18 and `translateY(14px)` (the animation plays); switching
  the media setting mid-session; 0 console errors. Still in `Site-*.js` (≈ 58 KB gzip): highlights' `SelectionToolbar`
  and home-journeys-network's `Home.tsx`/`FrontDoor.tsx` (the landing page is in the entry chunk through
  `features/home/routes.tsx`; found by a static-import graph from `Site.tsx` and confirmed by a scratch build without
  `SelectionToolbar`). Follow-ups appended to both request files.
- **Coordinator item 2 — A10b-02 (talks-ui's finding), coordinator's decision:** the menu group "Listen & Letters" is now
  **"Talks & Letters"** (short "Talks", between lg and xl) in `shell/nav.ts` (id `listen` kept; header, menu sheet,
  footer and tab bar all read it from there), and design-css's flow `audit-design-css.mjs` matches the button by
  `/^Talks( & Letters)?\b/` (the name carries "(current section)" on a talks page). Header checked at 1024, 1180, 1280,
  1360 px: "Talks" / "Talks & Letters", no overflow. Flow `11.3-new-page-top` passes with reduced motion and with
  `--motion`. A10b-02 itself is talks-ui's to mark.
- **Own flow mended:** `10.1-shell-sheet-back` checked the sheet the instant the Talks page arrived; design-ui's `ui.tsx`
  (08:38) now keeps a sheet drawn 320 ms for its way out, so the flow waits for it to leave (up to 2 s).
- **Runs on the 08:55 build:** shell flows desktop 11/11 (phone-only ones skip), phone 14/14 (after the mend above);
  shared type check 0 errors (08:54 UTC).

## Fixed (19)

| Finding | What changed |
|---|---|
| A13-03 | Back/Forward return to the row or paragraph left, also after a reload: `shell/place.ts` (`useKeepPlace`) notes per history entry the link clicked (else the first on screen) and its distance from the top, kept in sessionStorage at `pagehide`; on Back it puts that link back while the page settles, and stops at the reader's first scroll, tap or key. Also design-css's A9a-01 (virtualised list drift). |
| A13-07 | Display (theme, reading size) in the phone header from 360 px; the panel opens under the header, the page stays in view. |
| A13-10 | `nav.ts` `tabOf()`: every page of the menu lights exactly one tab, by the menu's own groups. |
| A13-20, A13-22 | Reading pages on phones (talks, letters, chapters, book chapters): header and tab bar slide away while scrolling down and come back on scrolling up (`shell/away.ts`); sticky bars follow `--header-h`; in landscape the tab bar stays away. |
| A6a-06 | Menu, palette, footer: "Data files", described as for approved readers. |
| A9a-02 | Menu name = page h1 everywhere (renamed menu or shortened slogan h1s; DESIGN_RULES "Names" settles the four ruled pairs); "Scriptures"/"Books" and "why Kṛṣṇa" in the merged wording parts. |
| A9a-03 | Embed out of the menus and footer while on hold (page and address stay). |
| A9a-05, A9a-29, A9d-29 | Phone frame at 44 px: menu Close, catalogue chips, home link, tab bar, header; the footer's site map folds into five 44 px groups; 12 px labels. |
| A9c-01 | No footer jump while a page loads: `#content` is at least a screen tall below the header (also the coordinator's footer-jump request). |
| A9a-07, A9b-25 | Desktop menu: Tab past a panel closes it; Escape closes a hover panel from anywhere (WCAG 1.4.13). |
| A9a-25 | `shell/keys.tsx` `ShortcutKey`: ⌘K on Apple devices, "Ctrl K" elsewhere (header, menu, footer, home, 404). |
| A9b-20 | Footer "Top" jumps under reduced motion; `MotionConfig reducedMotion="user"` for the pages that still animate. |
| A9a-08 | Back closes the phone menu sheet; now through design-ui's `ui.tsx` for every sheet, so the shell's own `history.ts` was retired. |
| A9a-32 | A frame link that stays on screen lets go of focus as it opens a page (`shell/handover.ts`, capture phase), so shell-features' `title.ts` moves focus to the new h1; the shell's duplicate `focus.ts` was removed. |
| A10a-22 | A shortened address goes one level up (`Site.tsx` PARENTS); the not-found page's "did you mean" is shell-features' (answered in their request file). |

## Not fixed, and why

- **A9b-29 (partly)** and **A9d-16 (partly)**: the shell's own controls are 44 px and its text 12 px; what is left is
  inside the pages (452 small controls in 22 page types; date stamps and chart labels down to 8 px) — those pages'
  packages. For the coordinator to route.
- **A9c-09 (partly)**: framer-motion is out of every file of the frame (shell, `Layout.tsx`, `ui.tsx`, `JourneyBar`,
  `VerseDrawer`, `BookmarkButton`); still loaded on every page through highlights' `SelectionToolbar` and
  home-journeys-network's `Home.tsx`/`FrontDoor.tsx` (see "Second session").
- **A9a-31 (deferred)**: an "Auto" theme — plan in the mark; the owner decides whether it becomes the default.
- **A9b-32 (deferred)**: a "Reading and accessibility" panel across four packages — plan in the mark.

## Done for other packages (their findings, the shell's files)

- **search, A13-13**: on touch screens below lg the tab bar steps aside while a text field of the page has focus
  (`shell/away.ts`), back 200 ms after it lets go. Flow `13-shell-tabbar-typing`. Answered in
  `requests/shell-header--search--A13-13.md` (note there: `/meaning` focuses its box on arrival).
- **shared-build, A9a-19**: an "Offline" sign in the header (icon alone below 375 px) and one status line "Offline —
  showing what is kept on this device" (`shell/online.ts`, `Layout.tsx`); nothing about the contents; not on the sign-in
  page. Flow `11.3-shell-offline-sign`. Answered in `requests/shell-header--shared-build--A9a-19.md`.
- **design-css, A9a-01** and **coordinator, footer jump**: answered in their files with the measurements.

## Foreign files touched (one-line exact edits, each re-read first)

`src/features/lectures/LecturePage.tsx`, `src/features/reader/Chapter.tsx`, `src/features/reader/Prose.tsx` (sticky bar
`top-[var(--header-h,3.5rem)]`, A13-20); `src/components/NotFound.tsx`, `src/features/home/Home.tsx` (`ShortcutKey`,
A9a-25; Home's composition bar "Scriptures"/"Books", A9a-02); `src/features/timeplace/TimelinePage.tsx`,
`src/features/explore/ExploreHub.tsx`, `src/features/provenance/About.tsx`, `src/features/kg/catalogs/lib.ts`,
`src/features/lectures/QaPage.tsx` (names and "why Kṛṣṇa", A9a-02); `src/features/explore/TrendsPage.tsx` ("Data files",
A6a-06); `scripts/qa/flows/audit-design-css.mjs` (the /Listen/ match → Talks & Letters, coordinator's A10b-02 decision); `docs/DESIGN_RULES.md` ("Names" ruling, A9a-02/A9a-03). No gate file, `lovable/**`, `supabase/**`, generator or
data file was touched; no git command that writes was run.

## Requests written by shell-header

- `design-ui--shell-header--A9c-09.md` — answered, done (ui.tsx; every sheet closes on Back).
- `home-journeys-network--shell-header--A9c-09.md` — answered, done for JourneyBar (Home/FrontDoor optional, not done).
- `shared-text--shell-header--A9c-09.md` — answered, done.
- `highlights--shell-header--A9c-09.md` — **no answer yet** (follow-up appended in the second session).
- `home-journeys-network--shell-header--A9c-09.md` — follow-up appended: Home/FrontDoor are now the last chain besides
  SelectionToolbar.
- `shell-features--shell-header--A10a-22.md` — answered, done.

## Not checked

- Real phones (iOS Safari, Android Chrome): the keyboard/tab-bar behaviour and the reading mode were checked in
  Chromium's phone emulation only. Firefox and WebKit were not run.
- The locked build (`--signin`): the frame was checked in an unlocked private build; the release's lock suites were not
  run by me (not mine to run).

## What next

1. When highlights (`SelectionToolbar`) and home-journeys-network (`Home`, `FrontDoor`) are done: check
   `grep -l framer <dist>/assets/Site-*.js <dist>/assets/index-*.js` (should list nothing) and mark A9c-09 fixed.
   `shell/motion.ts` stays as long as any page animates with framer-motion.
2. Route the page parts of A9b-29 and A9d-16 to the page packages.
3. Owner: A9a-31 (should "Auto" be the default theme?).
4. `src/components/ui.tsx` (design-ui), line ~515, has a comment that still names the retired `shell/history.ts`.

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026, to 06:15 UTC)
- **A9c-09 fixed** — highlights (SelectionToolbar) and home-journeys-network (Home, FrontDoor) took framer-motion out;
  on a build of the tree `Site-*.js` / `index-*.js` import no framer chunk, and `/`, `/letters`, `/search` (desktop and
  phone) fetch none. With reduced motion only `shell/motion.ts` fetches it, as designed.
- **A9d-16 fixed** — the page part done site-wide in `src/index.css` (see design-css's hand-back), plus one-token edits in
  Transcript.tsx (talks-ui: bracket notes and verse chips at least 12 px) and kg/time/charts.tsx (small-multiple ticks
  10 → 11 px). Probe at 375: 115 → 0 (text), 112 → 0 (svg under 11).
- **A9b-29 still partly** — content failures of WCAG 2.5.8 at 375: 452 → 221; all exempt or false except the MiniMap
  markers on `/globe` (54) and `/places/:id` (43), which have no list of the same places on the page. Request
  `requests/timeplace-places--shell-header--A9b-29.md` (nearest-marker taps on coarse pointers, or a list).
- A1a-03 (reader-verse) was already fixed by reader-books (09:25 UTC, 6 Dec); nothing to do.
