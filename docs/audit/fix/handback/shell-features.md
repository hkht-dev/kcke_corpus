# Hand-back — package `shell-features` (running record)

Owner of: `src/features/shell/**`, `src/components/{RouteError,NotFound,Guarded}.tsx`, `src/App.tsx`, `src/main.tsx`.
Scratch (first session, ended ~08:25 UTC): `/tmp/claude-0/s/770239987828/scratchpad/w5/shell-features` (probes
`probe_lens.cjs`, `probe_touch.cjs`, `probe_keys.cjs`, `probe_focus.cjs`, `probe_stays.cjs`, `shots_nf*.cjs`;
`snapbuild.sh`), ports 5356 / 5357. Second session (from 08:47 UTC): `/tmp/claude-0/s/494554464780/scratchpad/b/shell-features`
(`shots.cjs`), ports 5512 / 5513.

## State (08:54 UTC, finished)
All 22 findings marked: **21 fixed, 1 deferred (A9c-12)**. A13-25 went from partly to fixed in the second session
(the lens in a link, below). Behaviour tests: `scripts/qa/flows/audit-shell-features.mjs`, 12 flows, all pass. Six
requests to this package answered; three written to others. My test server is stopped.

## Second session (08:47–08:54 UTC)
- Took up from the record above: nothing was in progress; the only open finding was A13-25 (partly). Requests to
  this package: no new ones; sem has answered `sem--shell-features--A13-25.md` (/meaning declines the lens in one
  plain line); the palette still has no setter for its words (A10a-22 point 2 waits).
- Coordinator follow-up "Reset settings" (A7b-08): already in `RouteError.tsx` since 07:41; re-checked on today's tree
  (flow `audit-A7b-08-reset-settings` passes). me-data can close A7b-08.
- **A13-25 → fixed**: the lens travels in a link (`TimeLens.tsx`). `<LensBanner/>` has "Copy link with this period"
  ("Copy link" on phones; the page's address with `?lens=1968..1969`, months `1968-03..1969-08`, days, open ends
  `1970..` / `..1969`, one year `1968`). Opening such an address sets the lens, takes the parameter out of the address
  (replace), and a note under the header says "The link set the time lens to 1968 – 1969." with Undo (earlier lens or
  all years) and ×; an unreadable value is said and changes nothing. Pages' own addresses are not rewritten. Back
  undoing a change of period and a tab-only lens stay with A3a-19 (shared-text) — note
  `requests/shared-text--shell-features--A3a-19.md`.
- Checked: production build in the scratch folder on :5512; flow `audit-A13-25-lens-in-link` (desktop and
  `--mobile`), all 12 flows of the file pass (08:51 UTC); screenshots at 1440, 375 and 320 px (note and banner
  controls 44 px on phones); `npx tsc --noEmit -p .` 0 errors (08:51 UTC).

## Done
- **Time lens** (`src/features/shell/TimeLens.tsx`), all fixed:
  - A3a-02: the panel keeps the stored period until the reader changes it; a lens exact to the day is named and counted
    to the day; Apply without a change writes nothing.
  - A3a-07: "3,705 talks, 6,582 letters in the whole archive" (undated letters counted).
  - A3a-09: on touch, a new span starts only after a sideways move of more than 6 px; a vertical swipe scrolls the
    panel; `pointercancel` puts the earlier choice back.
  - A3a-10 / A3a-22 / A13-16: 44 px controls on phones and touch screens (presets in one sideways row, year grid
    6 × 44 px, chip's × its own 44 px target, banner buttons); 12 px text, ticks 11 px. The header chip fits at 320 and
    375 px with every kind of label (its calendar icon is hidden on phones while a lens is on).
  - A3a-11: From / To date fields (typed or picked); whole months stay months.
  - A13-16: two taps on two years make a span, with a hint after the first.
  - A3a-33: plurals ("no talks", "1 letter").
  - A9d-17: chosen year in the tab look (accent on accent-soft), not solid accent.
  - A3a-25 (idea, built): "Choose a stay: place and dates" — the 370 stays of `index/journey.json`, named from
    `places.json`, narrowed by place or year (no diacritics needed); choosing one sets the period to its days.
- **Shortcuts** (`src/features/shell/Shortcuts.tsx`, new `pageKeys.ts`), all fixed:
  - A9b-07: switch "Single-key shortcuts" (role=switch, `vani-shortcuts` in localStorage, read back with care) in the
    ? list and in the header's Display menu. While off, no letter, figure or sign does anything outside a text field:
    global keys and every page's own (a document-level guard). Esc, the arrows and Ctrl K / ⌘K still work.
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
  - For me-data's A7b-08: "Reset settings" (quiet, "Unexpected error" screen only) → confirm → `resetSiteStorage()` →
    reload. The standalone screen's question names nothing inside (it can stand in front of the gate).
  - For songs' A9d-04: the h1 has PageHeader's classes written out (the screen stays without components/ui.tsx).
- **Not-found page** (`src/components/NotFound.tsx`), for A9d-04 and A10a-22: h1 through `PageHeader` (NotFoundState's
  eyebrow and heading), "Did you mean Bg. 2.13?" for an address that reads as a reference (search's `parseRef` /
  `resolveRef` against `vani-refs.json`), Go home, Search the corpus (⌘K hint kept), four ways to start from. The
  unused `ComingUp` is gone.
- **A13-25 fixed** (second session): two taps and stays; the lens in a link (Copy link / opening sets it, Undo);
  `/search` honours the lens (A3a-05, search); `/meaning` declines it in one line (sem).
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
- To this package, all answered in their files:
  - `shell-features--palette--A4a-15.md` (`runShortcut` kept).
  - `shell-features--design-css--A9a-01.md` (`preventScroll`, nothing on POP, no smooth scroll) → reply
    `design-css--shell-features--A9a-01.md`: their flow 11.3-verse-from-chapter fails "0 of 0 frames" on a slow machine
    because it waits for `main article`, which the chapter itself satisfies; a better wait is suggested there.
  - `shell-features--me-data--A7b-08.md`: in (Reset settings).
  - `shell-features--songs--A9d-04.md`: done (see above).
  - `shell-features--shell-header--A10a-22.md`: point 1 in ("Did you mean"); point 2 (the palette opening with the
    address's words) waits for a setter in the palette package.
  - `shell-features--design-ui--A9c-22.md`: **measured, not taken.** Starting VersePage / Chapter / LecturePage /
    LetterPage from `App.tsx` grows the chunk list 221 → 242 (21 shared chunks split off `Site.js`, 625 → 390 KB; all
    JS +15 KB), which fails the request's own check. `App.tsx` is unchanged. It can go in as written with A15-01's chunk
    groups (owner's yes), or start the page from the top of `src/components/Site.tsx` without a chunk change.
- Written: `sem--shell-features--A13-25.md` (/meaning and the time lens; answered: declined and said);
  `shared-text--shell-features--A3a-19.md` (the lens in a link is in; Back-undo and a tab-only lens left to them).
- Used by others already: `SelectionToolbar.tsx` (highlights) imports `usePageKeys` and `useShortcutPrefs`.

## Checks
- Shared type check: whole tree 0 errors (07:43 UTC, after the last edit to my files).
- Builds: others' half-written files (`me/sync.ts` claimDevice, `search/pagefind.ts` firstOfKind) stopped the tree from
  building for a while, so every check ran on a copy of the tree in the scratch folder with stubs only for missing
  exports (`snapbuild.sh`; nothing in the repository touched). By 07:48 both were resolved in the tree (`claimDevice` exported, `firstOfKind` no longer imported).
- Behaviour tests on that build: the 11 flows of `audit-shell-features.mjs` pass (9 at 07:25, the reset, error-details
  and offline flows again at 07:33, the reset and not-found flows at 07:45).
- Smoke: 12/12 desktop on the touched routes, 4/4 mobile; the not-found page 4/4 (light, dark × desktop, mobile) at 07:45.
- Playwright probes (desktop 1440×900; phone 375×812 touch): results as in the marks.

## Not checked
- A real screen reader (A9b-08 announcements and focus); Safari / Firefox; the locked build (the sign-in page's
  title is untouched by design: `title.ts` writes nothing while no site layout is mounted). The lock suites were not
  run: `App.tsx` and the gate are unchanged; `RouteError.tsx` (error element next to the gate) gained one button whose
  question names nothing inside on the standalone screen.

## Ideas for later
- Back undoing a change of period (Apply pushing a history entry) with A3a-19 (store.ts).
- The palette opening with words (A10a-22 point 2), and the same "Did you mean" on the verse page's own not-found.
- A9c-22 together with A15-01's chunk groups.
