# Hand-back — palette (Command palette, ⌘K)

**State: in progress** (second builder, from 05:50 UTC, 6 Dec 2026). The first builder was stopped at 05:36 UTC by a
usage limit; its edits are in the tree (save 22a5f58). This file is kept current as the work goes on.

Owned file: `src/components/CommandPalette.tsx`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/palette`
(probes: `probe.cjs` — rows, selection and where Enter leads for a list of queries; `phone.cjs` — 375 px close
control, placeholder, small text, targets; `cmds.cjs` — what each command does, desktop and phone; `shots.cjs` —
screenshots in three themes; `typing.cjs` / `prof.cjs` — long tasks and a CPU profile while typing, CPU ×4;
`loads.cjs` — data files downloaded; `excerpts2.cjs` — search excerpts that carry source markup; `bench/bench2.mjs` —
name preparation and ranking timed in Node on the real data, and the proof that the pre-test drops no match).
Port 5320 (QA server of the current build), 5321 (the build-start palette, for comparison: `base/`).

## Where the first builder stopped, and what was done with it
- It had rewritten the palette: pages from the menu itself (`shell/nav.ts`), the five Explore views, commands for
  surprise / zen / reading size / time lens, name matching across spellings ranked by how well the text names each
  thing, a close button and a phone layout, the song author name, and an excerpt clean-up; and it added `runShortcut`
  to `src/features/shell/Shortcuts.tsx` (shell-features; notice `requests/shell-features--palette--A4a-15.md`).
- It was measuring, for `requests/palette--timeplace-places--A3b-17.md` (single journeys in ⌘K), what the journeys
  would cost the palette (the twelve indexes they are built from: 3.4 MB, about 590 kB compressed) and whether a cached
  list would need a new stored key (listed in `src/features/me/store.ts` DEVICE_TRACES). No code had been written. The
  palette's own key `vani-palette-recent` is already listed there; nothing new is stored, so store.ts needs no change.
- Judged sound after review and measurement, with these changes of mine:
  - excerpt clean-up removed: the search index no longer carries source markup (search, A4a-31, at the generator);
    0 of 800 excerpts checked carry any; the clean-up would also have stripped brackets that are words of transcripts;
  - name matching made cheaper: a word-key cache and a substring pre-test before `rank()` (2–5× less work per
    keystroke; proved to drop nothing — `bench/bench2.mjs`, 41 queries over all people, songs and concepts);
  - the concept list (1.16 MB) is no longer fetched for a reference such as "bg 2.13": only for a word of three letters;
  - "notes" leads to "Highlights & notes" (the page's new name), not My Atlas; the admin row uses `to.admin()`.
- Not a regression: opening and typing cost about the same as the build-start palette on a CPU slowed ×4 (both
  dominated by the dialog's layout and style work, not by the palette's own code).

## Findings
| id | status | note |
|---|---|---|
| A4a-14 | to mark | menu pages from nav.ts |
| A10a-12 | to mark | five Explore views |
| A1b-28 | to mark | author; excerpts (search); first line and ASCII titles left |
| A4a-15 | to mark | commands |
| A4a-26 | to mark | ranking by match quality |
| A4a-27 | to mark | phone close control, placeholder, foot |

## Requests to palette
- `palette--timeplace-places--A3b-17.md` — single journeys: listed when the typed text asks for them ("journey
  london"), then for any text in that visit (in progress); place counts read `talks` (recordings) when index-a adds it.

## Foreign files touched
- `src/features/shell/Shortcuts.tsx` (shell-features): `runShortcut` export + one effect, 8 lines (first builder).
- Into my file by another builder: `useBackCloses(open, …)` (A13-04: Back closes the palette on a phone).
