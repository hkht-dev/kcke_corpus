# design-ui — hand-back

Package: shared building blocks in `src/components/ui.tsx` (page frame, tabs, dialogs, sheets, tooltips, states).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/design-ui` (probes, private build of the current tree via
`mktree.sh`, its server on port 5360 is stopped). Probes: `probe_errors.cjs` (unknown ids, failed requests),
`probe_back.cjs` (Back closes layers), `probe_crumbs.cjs` / `probe_crumb_touch.cjs` (trails, 44 px taps, chevron),
`probe_contrast.cjs` / `probe_selected.cjs` (axe color-contrast, three themes, two widths; heading sizes),
`probe_prefetch.cjs`, `probe_overlay.cjs` / `probe_sheet_exit.cjs` (overlays without framer-motion),
`probe_cls.cjs` / `probe_cls2.cjs` (layout shift on talk pages).

## Result (6 Dec 2026, 08:05 UTC) — all 17 findings marked
- **fixed (6):** A9a-12 unknown address → one "not found" answer; A9a-15 failed request → plain words + Try again;
  A13-04 Back closes every layer on phones; A9a-28 breadcrumb trails; A9b-11 contrast of counts and badges;
  A9d-31 the shared pieces (SectionTitle, compact Stat, choice controls, LegendToggle).
- **partly (8):** A2a-05 (the header jump is gone; a block under a talk is drawn and removed again — kg-panel, sem),
  A9c-22 (prefetch on hover/touch/focus mounted; boot-time start belongs in App.tsx — shell-features), A9b-31
  (QuoteCard, SingAlong still hand-made — highlights, songs; Focus/Recitation is reader-verse's A9b-03), A9d-05 / 06 /
  11 / 18 (the shared side is done; hand-made variants in other packages — requests), A10a-11 (umbrella: 6 of 11
  sibling findings fixed in their packages).
- **deferred with a plan (3):** A10a-21 Connections block, A9d-28 ChartFrame, A9d-30 /design page.

## ui.tsx (every export and prop kept; the old file is in scratch `ui.tsx.orig`)
- `loadFailure` / `isNotFound`; `ErrorState` by kind (missing / offline / failed), Try again by default, refetch on
  reconnect, no path or status code on screen. `NotFoundState`.
- PageHeader: only the last step without a link is current (`aria-current`); the chevron sits on the first line of a
  wrapped step; eyebrow is `.eyebrow`. SectionTitle on `.h-section` / `.h-card`.
- `Stat size="sm"` and `to`; Badge text 4.5:1 in every theme; Tabs count in ink when selected; Segmented in the `.tab`
  look; new `LegendToggle`.
- `useBackCloses` and `useModal` (inert background, Back-close); `prefetchRoute` / `usePrefetchOnIntent`.
- **No framer-motion any more** (A9c-09, shell-header's request): Tooltip fades in with CSS; Tabs and Segmented show the
  selected look on the selected button (no sliding thumb); Dialog and Sheet come in with `@starting-style` and go out
  through a short presence state (`data-state="closed"`, 240 / 320 ms). Reduced motion: instant (index.css rule).
  Checked after this change: all 21 Back-close checks pass, and shell-header's flow `10.1-shell-sheet-back --mobile`
  passes against the private build; the whole-tree type check (07:58 UTC) has 0 errors.

## Foreign files edited (small exact Edits, all named in the status lines)
letters/LetterPage, letters/PersonPage, letters/parts, lectures/LecturePage, lectures/YearCategoryChart, songs/SongPage,
songs/SongLists, timeplace/PlacePage, timeplace/DayPage, timeplace/OnThisDay, timeplace/TimelinePage, reader/Compare,
reader/VersePage, reader/bits, reader/Library, reader/Prose, components/CommandPalette, components/Site (mounts the
prefetch), features/shell/TimeLens, features/shell/Shortcuts, network/ConstellationPage, kg/time/TimePage,
home/Home, pipeline/embeds, embed/EmbedPage, sem/SemPage, sem/ui (KindBadge colours), docs/DESIGN_RULES.md (R7, R10).

## Requests
- Written: `kg-panel--design-ui--A2a-05`, `sem--design-ui--A2a-05`, `shell-features--design-ui--A9c-22`,
  `highlights--design-ui--A9b-31`, `songs--design-ui--A9b-31`, and `--design-ui--A9d-11` to home-journeys-network,
  songs, kg-panel, reader-books, explore, timeplace-days (tiles on Stat, labels, legends, headings).
- Answered: `design-ui--coordinator--breadcrumbs` (44 px taps already via index.css; chevron fixed),
  `design-ui--shell-header--A9c-09` (framer-motion out of ui.tsx; every sheet and dialog closes on Back).

## For the coordinator
- MobileNav uses both `<Sheet>` (now closes on Back itself) and shell-header's own `shell/history.ts`; ui.tsx folds the
  second entry into the first, so the menu makes one history entry (checked). shell-header may drop `history.ts`.
- `Dialog` is also used by the gate file `me/AdminAccessPage.tsx` (not edited): on a phone, Back now closes its
  confirmation dialog; the release's lock suites cover the page.
- Timings in the browser were measured on a machine with load ~40 on 4 cores; layout-shift and exit-animation timings
  should be rechecked on the release copy.
- Seen, not mine: on /lectures, after a kind chip is chosen, the other chips are dimmed with `opacity-60` (4.04:1 text,
  2.74:1 count in dark) — talks-ui's YearCategoryChart.
