# design-ui — hand-back (running record)

Package: shared building blocks in `src/components/ui.tsx` (page frame, tabs, dialogs, sheets, tooltips, states).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/design-ui` · ports 5360, 5361. Probes there: `probe_errors.cjs`
(unknown ids, failed requests), `probe_cls.cjs` / `probe_cls2.cjs` (layout shift on talk pages), `contrast.py`.

## State (06:28 UTC)
- `src/components/ui.tsx` rewritten in place (every export and prop kept; backup of the old file in scratch `ui.tsx.orig`).
  New: `loadFailure` / `isNotFound`, `ErrorState` (plain words by kind, default "Try again" = refetch the failed queries,
  refetch on reconnect, no path or status code on screen — console.info only), `NotFoundState`, `Crumb` type,
  breadcrumb `aria-current` only on the last step, PageHeader eyebrow on `.eyebrow`, SectionTitle on `.h-section` /
  `.h-card`, `Stat size="sm"` and `to`, Badge text 4.5:1 in every theme, Tabs count in ink when selected, Segmented in
  the `.tab` look, `useBackCloses` (Back closes a layer on phones/tablets), `useModal` exported (+ inert background),
  `prefetchRoute` / `usePrefetchOnIntent`.
- Foreign files edited (small exact Edits): reader/VersePage.tsx (failed request ≠ "Verse not found"), letters/LetterPage.tsx,
  letters/PersonPage.tsx, lectures/LecturePage.tsx, songs/SongPage.tsx, songs/SongLists.tsx, timeplace/PlacePage.tsx,
  timeplace/DayPage.tsx, reader/Compare.tsx (all: `NotFoundState` for an unknown id).
- In progress: type check + build + browser check of the above (the build was blocked for a while by other builders'
  half-written files in search/ and me/).

## Left
Back-close hook in the hand-made overlays (verse panel, palette, time lens, toolbar menu); A9a-28 talk/song trails;
A9b-11 hand-made counts; A9d-05/06/11/18 foreign variants; ideas A10a-21, A9b-31, A9c-22 (mount), A9d-28, A9d-30;
requests to kg-panel/sem for the A2a-05 residual; marks for every finding.
