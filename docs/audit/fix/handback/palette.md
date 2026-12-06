# Hand-back — palette (Command palette, ⌘K)

**State: in progress** (second builder, from 05:50 UTC, 6 Dec 2026). The first builder was stopped at 05:36 UTC by a
usage limit; its edits are in the tree (save 22a5f58). This file is kept current as the work goes on.

Owned file: `src/components/CommandPalette.tsx`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/palette`
(probes `probe.cjs` — rows, selection and where Enter leads for a list of queries; `phone.cjs`; `loads.cjs` — which
data files a page and the palette download; `journeys.cjs`; `longtasks.cjs`). Port 5320 (QA server), 5321 spare.

## Where the first builder stopped
- It had rewritten the palette (menu pages from `shell/nav.ts`, the five Explore views, commands for surprise / zen /
  reading size / time lens, name matching across spellings ranked by match quality, close button and phone layout,
  excerpt clean-up, song author name) and added `runShortcut` to `src/features/shell/Shortcuts.tsx` (shell-features's
  file; notice `docs/audit/fix/requests/shell-features--palette--A4a-15.md`). No finding was marked yet.
- It was measuring, for the request `palette--timeplace-places--A3b-17.md` (single journeys by title in ⌘K), what the
  journeys list would cost the palette to download, and whether a cached list would need a new stored key (stored
  keys are listed in `src/features/me/store.ts` `DEVICE_TRACES`, me-data's file). No code for it was written yet.

## Findings
| id | status | note |
|---|---|---|
| A4a-14 | open | |
| A10a-12 | open | |
| A1b-28 | open | |
| A4a-15 | open | |
| A4a-26 | open | |
| A4a-27 | open | |

## Requests to palette
- `palette--timeplace-places--A3b-17.md` — open.

## Foreign files touched
- `src/features/shell/Shortcuts.tsx` (shell-features): `runShortcut` export + one effect, 8 lines (first builder).
