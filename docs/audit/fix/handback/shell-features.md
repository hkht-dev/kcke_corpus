# Hand-back — package `shell-features` (running record)

Owner of: `src/features/shell/**`, `src/components/{RouteError,NotFound,Guarded}.tsx`, `src/App.tsx`, `src/main.tsx`.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/shell-features` (probes `probe_lens.cjs`, `probe_touch.cjs`,
`probe_keys.cjs`, `probe_focus.cjs`, `probe_stays.cjs`; `snapbuild.sh`). Ports 5356 / 5357.

## State
All 22 findings marked: **20 fixed, 1 partly (A13-25), 1 deferred (A9c-12)**. Behaviour tests written
(`scripts/qa/flows/audit-shell-features.mjs`, 9 flows). Requests answered and written (below).

## Done
- **Time lens** (`src/features/shell/TimeLens.tsx`), all fixed:
  - A3a-02: the panel keeps the stored period until the reader changes it; a lens exact to the day is named and counted
    to the day; Apply without a change writes nothing.
  - A3a-07: "3,705 talks, 6,582 letters in the whole archive" (undated letters counted).
  - A3a-09: on touch, a new span starts only after a sideways move of more than 6 px; a vertical swipe scrolls the
    panel; `pointercancel` puts the earlier choice back.
  - A3a-10 / A3a-22 / A13-16: 44 px controls on phones and touch screens (presets in one sideways row, year grid
    6 × 44 px, chip's × its own 44 px target, banner buttons); 12 px text, ticks 11 px.
  - A3a-11: From / To date fields (typed or picked); whole months stay months.
  - A13-16: two taps on two years make a span, with a hint after the first.
  - A3a-33: plurals ("no talks", "1 letter").
  - A9d-17: chosen year in the tab look (accent on accent-soft), not solid accent.
  - A3a-25 (idea, built): "Choose a stay: place and dates" — the 370 stays of `index/journey.json`, named from
    `places.json`, narrowed by place or year (no diacritics needed); choosing one sets the period to its days.
- **Shortcuts** (`src/features/shell/Shortcuts.tsx`, new `pageKeys.ts`), all fixed:
  - A9b-07: switch "Single-key shortcuts" (role=switch, `vani-shortcuts` in localStorage) in the ? list and in the
    header's Display menu. While off, no letter, figure or sign does anything outside a text field: global keys and
    every page's own (a document-level guard). Esc, the arrows and Ctrl K / ⌘K still work.
  - A4a-06: Go-to names come from the menu (NAV_GROUPS).
  - A4a-18: r draws from the whole library, weighted by the manifest's counts (verse, talk, letter, prose chapter,
    song); inside the time lens: talks and letters.
  - A4a-20: pages name their own keys (`usePageKeys`) → "On this page" in the ? list; g n Songs, g k Knowledge hub.
  - A4a-25: u never goes back in history; at home "Already at the top".
  - A4a-29: j / k compare with the line a block really rests on (its own scroll margin).
  - Also (no finding): 12 px headings, footer, "then" and "or" in the ? list on phones (R12); long page-key labels wrap.
- **Title and focus** (`src/features/shell/title.ts`), fixed:
  - O-02: in-site title "Vāṇī Atlas — The teachings of Śrīla Prabhupāda". The public head stays "Vāṇī Atlas" (owner,
    6 Dec).
  - A9b-08: after an in-app link, focus goes to the new page's `main h1` (`preventScroll`, no ring, tabindex only for
    that visit; again if the page redraws its heading within 8 s). If focus is kept (a header link that stays, a
    search box) the page is announced in a polite live region, as after Back / Forward. A human screen-reader pass is
    still worth doing.
- **Error screens** (`src/components/RouteError.tsx`), fixed:
  - A9a-17: an offline screen ("This page is not on this device yet", Go back, Try again) instead of "site updated";
    it loads by itself when the connection returns.
  - A9a-18: the heading takes focus; the technical words sit in a closed "Technical details" without the site's address.
- **A13-25 partly**: two taps and stays done here; `/search` already honours the lens (A3a-05, search). Left: the
  address (A3a-19, shared-text) and `/meaning` (request to sem).
- **A9c-12 deferred**: nothing in this package's files. Plan: fonts → A9c-03 (design-css); chunk group and a sign-in
  stylesheet → v-atlas's `vite.config.ts` (A15-01, owner's yes needed); the second router and the Supabase client are
  gate files (owner).

## Foreign files touched (small Edit-tool changes)
- Page-key lists (`import { usePageKeys, type PageKey }`, a module-level `PAGE_KEYS`, one hook call beside the
  page's own key handler): `src/features/reader/{VersePage,Chapter,Prose}.tsx`,
  `src/features/lectures/LecturePage.tsx`, `src/features/letters/LetterPage.tsx`,
  `src/features/timeplace/DayPage.tsx`, `src/features/search/SearchPage.tsx`, `src/features/sem/SemPage.tsx`.
- `src/components/shell/DisplayMenu.tsx`: "Keyboard" section with `<ShortcutsSwitch />`; button title
  "Theme, reading size and keyboard".
- `scripts/qa/flows/audit-shell-features.mjs` (new).

## Requests
- Answered: `shell-features--palette--A4a-15.md` (`runShortcut` kept); `shell-features--design-css--A9a-01.md`
  (`preventScroll`, nothing on POP, no smooth scroll) → reply `design-css--shell-features--A9a-01.md`: their flow
  11.3-verse-from-chapter fails "0 of 0 frames" on a slow machine because it waits for `main article`, which the
  chapter itself satisfies (the verse page came 2.25 s after the click); suggested wait included. The other four pass.
- Written: `sem--shell-features--A13-25.md` (/meaning and the time lens).
- Used by others already: `SelectionToolbar.tsx` (highlights) imports `usePageKeys` and `useShortcutPrefs`.

## Checks
- Shared type check: whole tree 0 errors (07:00 UTC, after the last edit to my files).
- Builds: the tree did not build for a while (others' half-written `me/sync.ts` claimDevice and `search/pagefind.ts`
  firstOfKind), so every check ran on a copy of the tree in the scratch folder with stubs only for missing exports
  (`snapbuild.sh`; nothing in the repository touched).
- Playwright probes on that build (desktop 1440×900; phone 375×812 touch): all results as in the marks.
- Behaviour tests: see the last line of "In progress / left".

## Not checked
- A real screen reader (A9b-08 announcements and focus); Safari / Firefox; the locked build (the sign-in page's
  title is untouched by design: `title.ts` writes nothing while no site layout is mounted).

## Ideas for later
- Carry the lens in the address once A3a-19 settles the store; a "Copy link with this period" in the lens banner.
- The design-css flow 11.3-verse-from-chapter wait (see the reply).

## In progress / left
- Running my behaviour tests and the smoke of the touched routes; then stop my server on 5356.
