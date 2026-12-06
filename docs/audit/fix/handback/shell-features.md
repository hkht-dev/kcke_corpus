# Hand-back — package `shell-features` (running record, kept current while the work goes on)

Owner of: `src/features/shell/**`, `src/components/{RouteError,NotFound,Guarded}.tsx`, `src/App.tsx`, `src/main.tsx`.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/shell-features`. Ports 5356 / 5357.

## State at start (6 Dec 2026)
- 22 findings open (7 medium, 15 low; 2 of them ideas).
- Request to this package: `shell-features--palette--A4a-15.md` (the palette builder added `runShortcut` to
  `Shortcuts.tsx`; keep it).

## Done (marked)
- Time lens (`TimeLens.tsx`), all `fixed`, checked on a snapshot build with Playwright (desktop 1440×900 and a 375×812
  touch phone): A3a-02, A3a-07, A3a-09, A3a-10, A3a-11, A3a-22, A3a-33, A9d-17, A13-16.

## Plan (file → findings)
- `src/features/shell/Shortcuts.tsx` — A9b-07 (off switch, persisted `vani-shortcuts`; a document-level guard keeps
  character keys from every window-level page handler while off), A4a-06 (Go-to names from NAV_GROUPS), A4a-18 (r draws
  from the whole library), A4a-20 (`usePageKeys` + "On this page" group; g n Songs, g k Knowledge), A4a-25 (u never goes
  back in history), A4a-29 (j/k compare with the line a block really lands on).
- `src/features/shell/TimeLens.tsx` — A3a-02 (untouched panel keeps the stored days), A3a-11 + A13-16 (From/To date
  fields; second year tap makes a span), A3a-10 + A13-16 + A3a-22 (44 px on phones/touch), A3a-09 (touch: no new span
  until the finger moves sideways; cancel restores), A3a-07 (whole archive = 6,582 letters), A3a-33 (plurals), A9d-17
  (selected year = accent-soft look), ideas A13-25 / A3a-25.
- `src/features/shell/title.ts` — O-02 (title with "Śrīla Prabhupāda"), A9b-08 (focus to the new page's h1).
- `src/components/RouteError.tsx` — A9a-17 (offline screen, retries on `online`), A9a-18 (details disclosure, h1 focused).
- A9c-12 — perf of the sign-in page: parts belong to A9c-03 (design-css), A15-01 (shared-build), gate files.

## In progress
- Written (not yet built or checked in a browser): `Shortcuts.tsx` (A9b-07, A4a-06, A4a-18, A4a-20, A4a-25, A4a-29),
  new `pageKeys.ts`, `title.ts` (O-02, A9b-08), `RouteError.tsx` (A9a-17, A9a-18), `TimeLens.tsx` (A3a-02, A3a-07,
  A3a-09, A3a-10, A3a-11, A3a-22, A3a-33, A9d-17, A13-16).
- Foreign file edited: `src/features/reader/VersePage.tsx` (page keys listed for "?"; 2 small edits).
- Page keys added (small edits) in Chapter, LecturePage, LetterPage, DayPage, Prose, SearchPage, SemPage; the switch
  in `components/shell/DisplayMenu.tsx` ("Keyboard").
- Builds: the tree did not build (others' half-written `me/sync.ts` claimDevice, `search/pagefind.ts` firstOfKind), so
  checks run on a copy in the scratch folder with stubs for those two exports (scratch `snapbuild.sh`).
- Now: shortcuts probe (A9b-07, A4a-06/18/20/25/29), focus probe (A9b-08), offline/error probe (A9a-17/18).

## Left
- All 22 findings.
