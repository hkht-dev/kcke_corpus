# design-css — hand-back (running record)

Package: design tokens and global styles (`src/index.css`, `src/components/fonts/**`, `docs/DESIGN_RULES.md`).
Scratch: /tmp/claude-0/s/770239987828/scratchpad/w5/design-css · ports 5358 (old build `dist0`), 5359 (new `dist1`).
Probes in the scratch folder: `probe_scroll.cjs`, `probe_back*.cjs`, `probe_end.cjs`, `keepplace_proto.js`.

## State
- Scroll findings done (A13-01, A13-02, A1a-21 fixed; A9a-01 partly + request). Next: print (A1a-19, A7a-14), then
  focus not obscured (A9b-04/05), forced colours / selected state / control outlines (A9b-18/28/27), fonts (A9c-03/19),
  then the low ones.

## Done
- **A13-01, A13-02, A1a-21 fixed; A9a-01 partly** — `src/index.css`: `html { scroll-behavior: auto }` (was smooth; the
  router's scroll reset, its Back restore and the lists' measurement corrections were all animated) and
  `[data-shell="footer"] { overflow-anchor: none }`. Behaviour tests `scripts/qa/flows/audit-design-css.mjs`:
  `11.3-new-page-top`, `11.3-verse-from-chapter`, `1.4-read-in-chapter-lands`, `11.5-back-to-list-place`,
  `11.5-verse-to-talk-segment` — 5/5 pass on the new build (desktop and `--mobile`), 0/5 on the old build.
  Left of A9a-01: exact row after Back on /lectures, /letters (phone) and the catalogues (drift 140–600 px from the
  virtualizer re-measuring) → request `requests/shell-header--design-css--A9a-01.md` (tested code). Caveat for the
  focus move after navigation → `requests/shell-features--design-css--A9a-01.md`.

## In progress
- A1a-19 (print from focus / recitation mode).

## Left
A1a-19, A7a-14, A9b-04, A9b-05, A9b-18, A9b-27, A9b-28, A9c-03, A9a-34, A9b-16, A9d-07, A9c-19.

## Foreign files touched
(none yet)

## Notes
- `docs/DESIGN_RULES.md` was extended by shell-header (menu names settled, A9a-02) — kept.
