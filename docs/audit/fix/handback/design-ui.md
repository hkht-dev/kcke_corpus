# design-ui — hand-back (running record)

Package: shared building blocks in `src/components/ui.tsx` (page frame, tabs, dialogs, sheets, tooltips, states).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/design-ui` · ports 5360, 5361. Probes there (Playwright, against a
private build of the current tree, `mktree.sh`): `probe_errors.cjs` (unknown ids, failed requests), `probe_back.cjs`
(Back closes layers, 21 checks), `probe_crumbs.cjs` (breadcrumb trails), `probe_contrast.cjs` (axe color-contrast, three
themes, two widths), `probe_prefetch.cjs`, `probe_cls.cjs` / `probe_cls2.cjs` (layout shift on talk pages), `contrast.py`.

## State (07:30 UTC)

Marked: A9a-12, A9a-15, A13-04, A9a-28, A9b-11 **fixed**; A2a-05, A9c-22, A9b-31 **partly** (requests written).
Still to mark: A9d-05, A9d-06, A9d-11, A9d-18, A9d-31, A10a-11, A10a-21, A9d-28, A9d-30.

### ui.tsx (every export and prop kept; the old file is in scratch `ui.tsx.orig`)
- `loadFailure` / `isNotFound`; `ErrorState` says in plain words whether the file is missing, the connection is lost or
  the server failed; "Try again" by default (refetches the failed queries), refetch when the connection returns; the
  technical line goes to the console only.
- `NotFoundState` — one answer for an unknown address (eyebrow "Not in the corpus", "<Kind> not found", trail, back to
  the list, "Search the corpus").
- PageHeader: only the last step without a link is the current page (`aria-current`); eyebrow on `.eyebrow`.
- SectionTitle on `.h-section` / `.h-card`; `Stat size="sm"` and `to`; Badge text 4.5:1 in every theme; Tabs count in
  ink when selected; Segmented in the `.tab` look, a faint count inside the selected option takes `--muted`.
- `useBackCloses` (Back closes a layer on phones and tablets; see the comment block) and `useModal` exported (inert
  background, Back-close). A second hook marking the same layer in the same moment (shell-header's `shell/history.ts`
  in MobileNav) is folded into the layer's one entry.
- `prefetchRoute` / `usePrefetchOnIntent` (page code fetched on hover, touch, focus).

### Foreign files edited (small exact Edits)
- Unknown id → `NotFoundState`: letters/LetterPage, letters/PersonPage, lectures/LecturePage, songs/SongPage,
  songs/SongLists, timeplace/PlacePage, timeplace/DayPage, reader/Compare; reader/VersePage (a failed request is no
  longer "Verse not found").
- Back-close: components/CommandPalette (palette), features/shell/TimeLens (lens), reader/bits (toolbar menus).
- Trails: lectures/LecturePage (talk title as last step), network/ConstellationPage (Explore › Constellation › centre),
  reader/Library and reader/Prose (no "Home ›" first step).
- Contrast: letters/parts (Segmented), kg/time/TimePage (radio), timeplace/DayPage (weekday of the chosen day).
- Headings: home/Home (four section h2 → `.h-section`, area h3 → `.h-card`), reader/Library (book card h2).
- `components/Site.tsx` (shell-header): mounts `usePrefetchOnIntent(pages)`.

### Requests written
- `kg-panel--design-ui--A2a-05.md`, `sem--design-ui--A2a-05.md` — a block drawn and removed again under a talk.
- `shell-features--design-ui--A9c-22.md` — start a deep link's page chunk at boot, inside the access condition.
- `highlights--design-ui--A9b-31.md`, `songs--design-ui--A9b-31.md` — QuoteCard and SingAlong on `useModal`.

## For the coordinator
- shell-header's MobileNav uses both `<Sheet>` (which now closes on Back by itself) and its own `shell/history.ts`; ui.tsx
  folds the second entry into the first, so the menu works (checked: one entry, Back, Close, Escape, links, search).
  shell-header may drop `shell/history.ts` later; nothing breaks either way.
- `Dialog` is also used by the gate file `me/AdminAccessPage.tsx` (not edited): on a phone, Back now closes its
  confirmation dialog instead of leaving the page. The release's lock suites cover the page.

## Left
A9d-05/06/11/18/31 (hand-made variants in other packages: requests or partly), A10a-11 (umbrella), A10a-21, A9d-28,
A9d-30 (ideas: plan or build).
