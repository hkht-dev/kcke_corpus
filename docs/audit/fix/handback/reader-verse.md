# Hand-back — reader-verse (running record; kept current while the work goes on)

Package: verse page, verse hub, layers, compare, share card, word-for-word parser —
`src/features/reader/{VersePage,VerseHub,VerseLayers,Compare,ShareCard,bits,lib,Guarded,skeleton,wordforword}.ts*`.

**State: in progress.** First builder stopped at 05:36 UTC (usage limit); second builder took over at about 06:15 UTC.

## Done (marked)
- A12-03 fixed (high) — first pair of SB 2.5.5; parser moved to `src/features/reader/wordforword.ts`, checked over all
  20,301 verse files (request to index-a for 5 headwords with asterisks: `requests/index-a--reader-verse--A12-03.md`).
- A12-07 fixed — final stop, '--', run-in pairs, stray asterisks (request to upstream:
  `requests/upstream--reader-verse--A12-07.md`).
- A1b-07 fixed — verse-line words are controls with a meaning card.
- A1b-27 fixed — the card opened with Enter keeps the focus inside the page.
- A9b-21 fixed — the card meets WCAG 1.4.13.

## In progress
- Reviewing the first builder's last change (VerseLayers: inner span for the verse-word highlight) — then A1b-02.

## Left (open)
A1b-02 (high), A1a-03, A1a-23, A1b-08, A9b-02, A9b-03, A10b-29, A1a-04, A1a-05, A1a-08, A1a-12, A1a-18, A1a-20,
A1b-17, A1b-25, ideas A7a-28, A1a-25, A1a-26, A1a-27, A9b-34; request `reader-verse--timeplace-places--A3b-17.md`.

## Notes for whoever continues
- `skeleton.tsx` has an export `PAGE_FILL` (first builder, for A1a-03) that nothing uses yet.
- `VersePage.tsx` chapter-title change (index title over the file's) was made by another package, not by this one.
- Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/reader-verse` (whole-corpus checks: `check_wfw.mjs`,
  `render_check.mjs`, `dict_check.mjs`; verse cache in `data/verses.jsonl`). Ports 5306, 5307.
