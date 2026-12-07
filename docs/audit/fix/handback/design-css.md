# design-css — hand-back

Package: design tokens and global styles (`src/index.css`, `src/components/fonts/**`, `docs/DESIGN_RULES.md`).
Two sessions: the first (another account, until about 08:25 UTC 6 Dec; scratch /tmp/claude-0/s/770239987828/scratchpad/w5/
design-css, ports 5358/5359) and this one (from 08:47 UTC; scratch /tmp/claude-0/s/494554464780/scratchpad/b/design-css/,
ports 5514/5515). Probes in this session's scratch folder: `probe_rm.cjs`, `probe_back.cjs`, `linktext.cjs`,
`home_tiles.cjs`, `wm_shot.cjs`, `latinext.cjs`, `preload_chk.cjs`, `forced_tl.cjs`, `vite.preload.config.mts`.

## State (09:10 UTC, 6 Dec 2026) — done
16 findings: **13 fixed, 3 partly** (A9c-03, A9c-19: preload left with shared-build and the sign-in watermark with the
coordinator; A9d-07: card paddings left with the page owners). All three requests to design-css answered.

## Fixed
- **A13-01, A13-02, A1a-21, A9a-01** — `html { scroll-behavior: auto }` (was smooth: the router's scroll reset, its Back
  restore and the lists' measurement corrections were animated) and `[data-shell="footer"] { overflow-anchor: none }`.
  The exact place after Back (A9a-01's remainder) was built by shell-header from this package's request
  (`src/components/shell/place.ts`). Checked this session (build of 08:50, default motion, fresh context each): row
  shift after Back 0 / −2 / −1 px on /lectures (desktop 60,000 px, phone 150,000), /letters (phone 120,000, desktop
  40,000), /people (phone), /knowledge/stories (desktop, phone), /knowledge/analogies.
- **A1a-19, A7a-14** — print (R15: `.print-sheet`, `.print-credit`); the song credit by songs on request.
- **A9b-04, A9b-05** — focus not obscured (scroll margins on `:focus-visible`, R14).
- **A9b-27, A9b-28** — control outlines and the selected-option ring (R7, R7a).
- **A9b-18** — forced colours (Highlight outline on the selected option, swatches kept, SVG labels CanvasText); the
  timeline canvas by timeplace-days. Checked: /timeline with the light theme under a dark contrast theme draws white on
  black; /explore/heat readable.
- **A9a-34** — R2 ruling (accent = verses amber = brand; non-collection things neutral); home tiles by
  home-journeys-network. Checked: only the Scriptures tile icon is amber at 1440 and 375 px; Q&A in the talks colour.
- **A9b-16** — links in sentences underlined (R7a); last nodes by explore and kg-atlas. axe-core is not installed here,
  so the rule was redone by hand (`linktext.cjs`; control with underlines removed finds the reviewer's 7 + 2 nodes):
  0 nodes on the six routes, dark and light.

## Partly
- **A9c-03 / A9c-19 fonts** — diacritic cut faces (−132 to −166 KB per cold page); this session: the home watermark is a
  drawing (`VaniWatermark.tsx` into `src/features/home/Home.tsx`; no Noto Serif Devanagari 600 file on /, box within
  1 px, screenshots identical), and the canvases that named Inter directly use the cut first (no Inter latin-ext on
  /timeline, /globe, /knowledge/atlas, /people/network). **Left:** preload of Inter latin + Fraunces latin — tested
  plugin in `requests/shared-build--design-css--A9c-03.md`; the sign-in page's watermark
  (`src/features/me/Landing.tsx`, gate file — coordinator, same two replacements as in Home.tsx, then the lock suites).
- **A9d-07** — Tailwind's shadow steps mapped onto the elevations; R5 now rules inset rings and indicator glows are not
  elevation. **Left:** 36 `.card` class strings with paddings outside p-4/5/6 (pages listed in the finding).

## Requests to design-css (answered)
- `design-css--reader-verse--reduced-motion.md` — **in (this session):** under reduced motion every transition and
  animation is 0 s with 0 s delay (`!important`), not 0.01 ms: a style change is in place at once (probe: new value read
  in the same moment; with the old rule the old value). Animations are not set to `none`, so a fill-forwards end state
  is still reached and `animationend` still fires; nothing in `src/` waits for `transitionend`. R14 says so. Flow
  `10.3-reduced-motion-still`.
- `design-css--qa-smoke--A9c-18.md` (R13 speed) and `design-css--shell-features--A9a-01.md` — answered in the first session.

## Tests
`scripts/qa/flows/audit-design-css.mjs`: 11.3-new-page-top, 11.3-verse-from-chapter, 1.4-read-in-chapter-lands,
11.5-back-to-list-place (now ±8 px), 11.5-verse-to-talk-segment, 10.3-selected-not-by-colour, 10.2-iast-without-latin-ext,
10.3-reduced-motion-still (new). 8/8 pass desktop, the 6 that apply pass `--mobile` (build of 08:50 UTC). shell-header's
menu rename ("Talks & Letters", line ~57–58) kept.

## Foreign files touched (exact one-line Edits unless said)
- `src/features/home/Home.tsx` (import + the watermark element; A9c-03).
- `src/features/timeplace/TimelinePage.tsx`, `src/features/timeplace/Globe3D.tsx` (3 lines), `src/features/kg/atlas/
  GalaxyCanvas.tsx`, `src/features/network/ForceGraph.tsx`, `src/features/explore/HeatPage.tsx` — canvas font stack
  starts with 'Vani Diacritics Sans' (A9c-03).
- `src/features/reader/Chapter.tsx`, `src/features/kg/catalogs/Explorer.tsx`, `src/features/highlights/SelectionToolbar.tsx`
  — their JS smooth scroll now jumps under reduced motion (CSS cannot reach a JS `behavior: "smooth"`).
- First session: `src/features/reader/skeleton.tsx` (font preload asks the cut).

## Requests written
`shell-header--design-css--A9a-01.md` (done), `shell-features--design-css--A9a-01.md`, `songs--design-css--A7a-14.md`
(done), `explore--` and `kg-atlas--design-css--A9b-16.md` (done), `home-journeys-network--design-css--A9a-34.md` (done),
`home-journeys-network--design-css--A9c-03.md` (done here), `timeplace-days--design-css--A9b-18.md` (done),
`shared-build--design-css--A9c-03.md` (new, open).

## Page test
`node scripts/qa/smoke.mjs --base http://127.0.0.1:5514 --only /,/verse/BG_2_13,/timeline,/people/network --themes dark`
on the build of 09:00 UTC: 132/132 passed (a first run over 8 routes × 2 themes was stopped by its 10-minute limit at
load 40; nothing had failed).

## Not checked
Real Windows High Contrast (only Chromium's emulation); Safari/Firefox; the reduced-motion change on every animated
component one by one (checked by probe and on the smoke routes, not each dialog/sheet); the preload plugin in a real
locked build.

## Next
Preload plugin (shared-build); the Landing watermark (coordinator); card paddings per R5 (page owners); a budgets
`--write` after this batch (fonts lighter).

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026, to 06:15 UTC)
- **A9d-07 fixed** — no card above `p-6` any more (Home, Library, Compare, VerseHub, kg Preparing, GalaxyPage, AskPage,
  SemPage: one-token edits); R5 in DESIGN_RULES.md names the two kinds that keep a smaller padding on purpose.
- **A9d-16's page part (shell-header's finding) — `src/index.css` (shared, flagged)**: one unlayered phone rule raises
  the hand-set sizes under 12 px inside `#content` to 12 px (`text-[11px]`, `[10px]`, `[10.5px]`, `[9px]`,
  `[0.6875rem]`, `[0.625rem]`, `[0.65rem]`); `.divider-ornament` 12 px on phones. The share and quote cards are drawn
  outside `#content` (portal) and keep their picture scale. New flow `11.3-phone-text-floor` (phone) in
  `scripts/qa/flows/audit-design-css.mjs`. Probe: 115 → 0 pieces of text under 12 px over 72 routes at 375 px.
- **A9c-03 / A9c-19 still partly** — only the preload of the two first-screen faces is left, and it belongs in the
  published head (`lovable/overlay/src/routes/__root.tsx`, lock-server's), not in this repository's `vite.config.ts`
  (which does not reach the published build): request `requests/lock-server--design-css--A9c-03.md` with the code; the
  `?url` import was checked to name the same emitted font file as fontsource's `url()`. The sign-in page's watermark is
  in (Landing.tsx uses VaniWatermark).
- The reduced-motion request (0.01 ms) was already answered (08:49 UTC, 6 Dec: 0 s durations and delays); nothing new.
