# Hand-back — package `shared-text` (running record, kept current while the work goes on)

Owner of: `src/components/{RichText,VerseDrawer,AuthorityBadge,BookmarkButton}.tsx`, `src/lib/{store,refs,data,cn}.ts`.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/shared-text` (copies of my files as they were at the start in
`orig/`; the program checks `check_wiki.mjs` + `harness/`). Ports 5362 / 5363. First builder of this package (started
06 Dec 2026, about 06:00 UTC).

## Done (marked)
(none marked yet)

## In progress
- A12-02 (high): code done and checked by program over the whole collection (see below); browser check and
  behaviour test next, then mark.
  - `src/lib/refs.ts`: new pure functions `readLinks`, `unwiki`, `wikiTarget`, `hasWiki` (the link code of the source,
    read as the search index reads it; a "]" that closes a bracket the text opened is kept).
  - `src/components/RichText.tsx`: `Inline` shows each `[[path|label]]` as its label, linked to the verse its PATH
    names (19 labels carry a slip of the source: "[Bg. 9.59]" = Bg. 2.59, "Cc. Antya 20.29" = Antya 20.32, "Bg. 6.28" =
    6.27 — the path is right each time); a link inside an italic run stays inside it; `VerseRef` carries
    `data-verse` (its target) for checks; RichText measures a line as it reads (no change in the data).
  - Small edits in other packages' files (each a one-line use of `unwiki`): `src/features/sem/engine.ts` (textOf —
    the excerpts of /meaning, merged finding A4b-36), `src/features/embed/{lib.ts,frame.tsx}` (embed excerpts),
    `src/features/reader/{Chapter,VersePage,ShareCard}.tsx` (translation shown plain: chapter page, previous/next card,
    copy text, bookmark title, share card — SB 10.3.46 and 10.6.3 carry link code in the translation).
  - Request written: `requests/search--shared-text--A12-02.md` (SearchPage verse card prints a translation plain).
  - Whole-collection check (`check_wiki.mjs`, run 4): before 1,234 places in 813 verse files (SB 1,215, NoI 13, Cc 6;
    two in translations) and 295 in 77 prose chapters; after 0 and 0; words shown = words of the file without link
    paths in all 40,915 verse texts and 402 chapters; all 3,221 links go to the verse their path names, all in the
    library; 38,752 texts without link code render exactly as before; 148 strings with "[[" or "]]" in talks/letters/
    songs render exactly as before.

## Left
- A12-10, A9b-01, A9b-12, A9c-02, A10a-08, A1a-10, A1a-11, A2b-30, A3a-12, A3a-21, A6a-26, A9a-04, A10a-19, A3a-19,
  A6a-33.

## Foreign edits seen in my files
- `src/lib/data.ts`: `useBooks(on = true)` added by another builder (additive; callers unchanged). Kept.
