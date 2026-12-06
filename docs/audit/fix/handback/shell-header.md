# Hand-back — shell-header (header, menus, mobile navigation, footer, layout frame)

Owns `src/components/shell/**`, `src/components/{Layout,Site}.tsx`. 24 findings.

## State (running record — kept current while working)

- 6 Dec 2026: all findings read; code written for most of them (see below); now building into the scratch folder and
  checking in the browser. Nothing marked yet.

## Written so far (not yet checked in a browser)

- `nav.ts`: labels = h1 ("Highlights & notes", "Data files"), Embed out of the menu, `tabOf()` gives every menu page a tab.
- `MobileNav.tsx`: tab bar without framer-motion (CSS-sliding mark), 12 px labels, every page lit; sheet: Close 44 px,
  catalogue chips 44 px, Back closes the sheet (`shell/history.ts`), links replace the sheet's entry.
- `MegaNav.tsx`: no framer-motion (`starting:` CSS), Tab past a panel closes it, Esc from anywhere closes a hover panel.
- `DisplayMenu.tsx`: no framer-motion; shown on phones too, panel spans the width under the header.
- `Progress.tsx`: no framer-motion (passive scroll listener).
- `Footer.tsx`: phones fold the site map into five 44 px groups; 44 px bottom row; no Embed; Top respects reduced
  motion; platform key; 12 px note; `overflow-anchor: none`.
- `keys.tsx` (⌘K / Ctrl K), `place.ts` (scroll restore after reload), `focus.ts` (focus h1 / announce), `away.ts`
  (header and tab bar make way on reading pages, phones).
- `Layout.tsx`: MotionConfig reducedMotion="user", `#content` min height, Display on phones, the hooks above.
- `Site.tsx`: shortened addresses go one level up (PARENTS).
- Foreign one-line edits: LecturePage, Chapter, Prose (sticky/fixed bars follow `--header-h`); NotFound, Home
  (ShortcutKey); TimelinePage, ExploreHub, About, kg/catalogs/lib.ts (h1 = menu name); TrendsPage ("Data files");
  docs/DESIGN_RULES.md (names settled, one exception).

## Left

- Browser checks of all of the above; marking; requests (A9c-09 framer-motion elsewhere; A10a-22 NotFound "did you mean").
- A9a-31 (Auto theme), A9b-32 (reading panel): plan / deferred.
