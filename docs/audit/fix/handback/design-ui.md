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

## Follow-up run (6 Dec 2026, from 08:58 to 09:15 UTC)
Scratch `/tmp/claude-0/s/494554464780/scratchpad/b/design-ui/` (`mktree.sh` copies the tree for private builds;
probes `probe_crumbs.cjs`, `probe_cls.cjs`, `probe_sing.cjs`, `probe_look.cjs`); server on port 5536.
**Now (17): fixed 10 (A2a-05 among them, closed 08:30 with kg-panel's and sem's work), partly 4 (A9d-05, A9d-06, A9c-22, A10a-11), deferred 3.**
- **A9b-31 → fixed.** `useModal(open, onClose, panel, { back: false })`: the hook adds no history entry (for a layer
  with its own step, like `?sing=1`). The sing-along (`songs/SingAlong.tsx`, small exact edits) is on it: portal on
  body, page behind inert; its keys, wake lock and `?sing=1` step unchanged. Flows 13.3-singalong and
  audit-songs-singalong-keys pass on desktop and phone; probe: Tab stays inside (40 presses), Esc closes and gives
  focus back, phone Back closes, a second Back leaves the song. QuoteCard was moved by highlights. Own traps left by their
  owners' choice: the shortcuts help (shell-features) and the verse focus/recitation sheets (reader-verse A9b-03).
- **A9d-11 → fixed.** Every figure tile the finding named is on `<Stat>` or was judged a title-led navigation card
  with the number in ink (songs, home tiles; design-ui agrees, answered in the songs request). Home figures 21/21 ink.
- **A9d-18 → fixed.** Every option among peers has the .tab look; show/hide legends are R7's second pattern.
- **A9d-06 partly:** 17 hand-written uppercase strings in 14 files (was 56 in 31, 47 in 28 at the last run). This run:
  12 one-line edits onto .label / .eyebrow (Shortcuts, TimeLens, pipeline/embeds, WhatsNew, Configurator, EmbedPage,
  Transcript, SemPage). What is left is listed by kind in the status line (images, badges, date stamps, embeds, the gate file).
- **A9d-05 partly:** 15 hand-made headings (was 41, then 35). Listed with reasons in the status line.
- **A9c-22 partly:** the boot-time start waits on A15-01's chunk groups (owner's yes), as shell-features measured.
- **A10a-11 partly:** every sibling in the record is fixed; left: /compare/:id offered by talks (talks-ui) and A10a-21.
- **A1b-08 (reader-verse's), the breadcrumb part:** `PageHeader`'s trail has `max-sm:gap-y-6` — on a phone, rows that
  wrap are 44 px apart, so every link keeps a whole 44 px band (two-row trails /verse/SB_2_01_000 and
  /verse/CC_MADHYA_20_108 measured 44 px per link; was 32 / 36). Desktop unchanged. Written in
  `requests/design-ui--coordinator--breadcrumbs.md`; reader-verse's finding can close.
- **A1a-03 (reader-verse's), /read:** reader-books fixed the tile layout in `Library.tsx` (08:58, container-query
  grid). A shared `Stat fit` option was started for it and taken out again (not needed). Measured /read: 0.0012 at
  1440, 0.0026 at 768, 0.008 at 375 (was 0.002 / 0.04 / 0.088). Note in `requests/reader-books--reader-verse--A1a-03.md`.
- **Foreign files edited this run:** songs/SingAlong, shell/Shortcuts, shell/TimeLens, pipeline/embeds,
  provenance/WhatsNew, embed/Configurator, embed/EmbedPage, lectures/Transcript, sem/SemPage.
- **Requests answered:** songs--design-ui--A9b-31 (done), songs--design-ui--A9d-11 (agreed), explore--design-ui--A9d-11 (closed).
- **Page test:** `smoke.mjs --only` /embed, a song (+ ?sing=1), /verse/SB_2_01_000, a talk, /meaning (with their sub-addresses), dark, phone: 22/22 (load ~44 on the machine). Server on 5536 stopped.
- **Not checked:** WebKit/Firefox; the locked build (no gate file touched; useModal's change is opt-in); Windows forced colours.

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026, to 06:15 UTC)
- **A9d-05 fixed** — the two search result titles are `.h-card` (SearchPage, exact replacement ×2). The 23 headings
  left with a hand-made class are list-item headings (sans semibold, as the heading note in index.css prescribes),
  knowledge rail headings with a dot and a count, the network panel's name row, embeds (on hold) and gate files.
- **A9d-06 fixed** — /ask's speaker name → `.label` (AskPage). The 16 strings left are pills, badges, pictures, a
  calendar stamp, chart heads, inherited sort buttons, embeds and the sign-in page — none of them a label.
- **A10a-11 fixed** — a talk's "Other talks on this verse" card links to `/compare/<verse>?a=<this talk>` (LecturePage,
  talks-ui's file, one line). New flow file `scripts/qa/flows/audit-design-ui.mjs` (`audit-talk-to-compare`), passes
  twice on desktop and phone with the talk flows.
- **A9c-22 deferred** — boot prefetch of a deep link's page chunk waits for A15-01 (owner's yes on v-atlas
  `vite.config.ts`); plan in the status line.
- **Card paddings (A9d-07, design-css's finding)** — feature and empty cards capped at `p-6` in Home, Library, Compare,
  VerseHub, kg catalogs' Preparing, GalaxyPage, AskPage, SemPage (one-token edits).
- Checked: build of the tree on port 4971/4972; screenshots /, /read, /search at 1440 and 375; flows listed in the status
  lines (twice desktop, twice phone). Shared files: none of design-ui's (ui.tsx untouched in this pass).
