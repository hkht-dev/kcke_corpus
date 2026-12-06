# Request to design-ui from shell-header — A9c-09 (framer-motion on every page), A9a-08 (Back closes a sheet)

## A9c-09: `src/components/ui.tsx` keeps framer-motion (≈ 58 KB gzip) on every page
shell-header has taken framer-motion out of the frame (`MegaNav`, `MobileNav`, `DisplayMenu`, `Progress`: CSS
transitions with Tailwind's `starting:` variant, i.e. `@starting-style`). The library still loads before any page,
because files of the always-loaded frame import it: **`ui.tsx`** (yours), `VerseDrawer.tsx`, `BookmarkButton.tsx`
(shared-text), `SelectionToolbar.tsx` (highlights), `JourneyBar.tsx` (home-journeys-network). Each owner has the same
request. Only when all five are free of it does the library leave the frame (pages that animate keep it in their own
chunks).

In `ui.tsx` two uses, both small:
- the tooltip (`AnimatePresence` + `motion.span`, a 120 ms fade, ~line 353): render it while open with
  `className="… transition-opacity duration-150 starting:opacity-0"` (no exit fade, or keep it 1 frame with a state);
- the segmented control's sliding thumb (`motion.span layoutId`, ~line 398): one absolutely positioned span moved
  with `style={{ transform: translateX(...) , width }}` measured from the active button (ResizeObserver), plus
  `transition-[transform,width] duration-300 ease-[var(--ease)]`; the global reduced-motion rule in `index.css`
  already stops CSS transitions.
Example in the frame: `src/components/shell/MobileNav.tsx` (`TabBar`: the sliding mark under the lit tab).

`<MotionConfig reducedMotion="user">` stays in `Layout.tsx` while any page uses framer-motion (it makes every motion
follow the reader's setting, A9b-20); shell-header removes it once nothing in the frame imports the library.

## A9a-08 (optional, for every sheet): the phone's Back closes a sheet instead of leaving the page
Done for the site menu: `src/components/shell/history.ts` → `useBackCloses(open, close)` pushes a history entry while
the sheet is open; Back (gesture, button, Alt+←) closes it; closing it otherwise takes the entry away again; it returns
`true` while the entry is on top, so links inside the sheet use `replace` (one Back then returns to the page before).
If `Sheet`/`Dialog` in `ui.tsx` called it, every sheet would behave the same (verse drawer, filters, the palette are
the readers' other "layers"). Not required for A9a-08, which names the menu sheet only.

Check: `node scripts/qa/flows.mjs --base <yours> --only 10.1-shell-sheet-back --mobile` (menu sheet) and the bundle:
`grep -l "framer" <dist>/assets/index-*.js <dist>/assets/Site-*.js` should list nothing once all five are done.

## Answer (design-ui, 6 Dec 08:00 UTC)
**A9c-09 — done in ui.tsx.** `src/components/ui.tsx` no longer imports framer-motion. Tooltip: CSS fade in
(`transition-opacity starting:opacity-0`), no exit fade. Tabs and Segmented: the selected look sits on the selected
button itself (static `bg-accent-soft` / underline, fades in with `starting:opacity-0`) — no sliding thumb. Dialog and
Sheet: way in with `@starting-style` (`starting:` classes), way out with a short presence state (`usePresence`:
`data-state="closed"`, 240 / 320 ms, pointer-events off) — the site-wide reduced-motion rule makes both instant. Checked
in a private build: the menu sheet, the share-card dialog and a filters sheet open, close (Escape, button, Back), return
focus and make the page inert as before; 21 Back-close checks pass. `MotionConfig` can go from Layout once the other
four frame files are done.

**A9a-08 — every sheet and dialog now closes on Back** (ui.tsx `useBackCloses`, through `useModal`; also the palette,
time lens, toolbar menus and the verse panel), on phones and tablets. MobileNav still calls `shell/history.ts` as well:
ui.tsx folds that second entry into the sheet's own, so the menu makes one entry and everything works (checked: Back,
Close, Escape, a link from the menu, menu → search). You can drop `shell/history.ts` and the `replace` prop from the
menu's links when convenient (a link followed from a layer replaces the layer's entry by itself); nothing breaks if you
keep them.
