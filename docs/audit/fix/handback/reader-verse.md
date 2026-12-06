# Hand-back — reader-verse (running record; kept current while the work goes on)

Package: verse page, verse hub, layers, compare, share card, word-for-word parser —
`src/features/reader/{VersePage,VerseHub,VerseLayers,Compare,ShareCard,bits,lib,Guarded,skeleton,wordforword}.ts*`.

**State: in progress.** First builder stopped at 05:36 UTC (usage limit); second builder took over at about 05:50 UTC.
The first builder's last change (VerseLayers: the verse-line word as a control with an inner span for its highlight)
was judged sound and kept: the word is a `role="button"` span (Enter/Space open its card, ← → walk the words), the
highlight is drawn on the inner span so the 44 px hit area on phones does not colour the line.

## Done (marked)
- A12-03 fixed (high) — first pair of SB 2.5.5; parser moved to `src/features/reader/wordforword.ts`, checked over all
  20,301 verse files (request to index-a for 5 headwords with asterisks: `requests/index-a--reader-verse--A12-03.md`).
- A12-07 fixed (high) — final stop, run-in pairs, stray asterisks; since 06:35 also the file's own "--" (BG_8_10,
  CC_MADHYA_12_219), at the request of the fidelity check (U16, answered in `requests/reader-verse--fidelity--U16.md`;
  `node scripts/qa/fidelity/verses.mjs` → PASS over 20,301 files). Source faults: `requests/upstream--reader-verse--A12-07.md`.
- A1b-07 fixed — verse-line words are controls with a meaning card.
- A1b-27 fixed — the card opened with Enter keeps the focus inside the page.
- A9b-21 fixed — the card meets WCAG 1.4.13.

## Built, being checked in the browser (marks follow)
- A1b-02 (high), A9b-02, A1b-25 — `ShareCard.tsx` rewritten: shared Dialog (focus in, Tab trapped, Esc, focus back);
  the text is fitted to the card (size, then the script, then the transliteration, then the translation cut at a
  sentence with "The translation continues — <reference>"); palettes named Light / Sepia / Dark. 8 verses checked in
  all three shapes (06:06); a 24-verse sample of the longest texts is running.
- A9b-03 — focus / recitation sheet: focus to "Leave this mode", Tab kept inside, focus back to the opener; the page
  keys (← → f Esc) work inside the sheet.
- A1a-04 — `/verse/BG`, `/verse/SB`, `/verse/BG_2`: "Verse not found" with a link to the book; no "NaN".
- A1a-05 — "SB 2.1 Invocation" (title, breadcrumb, tab, previous / next); `verseLabel` never prints NaN.
  Requests: `index-a--reader-verse--A1a-05.md` (index label), `reader-books--reader-verse--A1a-05.md` (chapter rows).
- A1b-17 — "Copy with citation" adds no second pair of quotation marks to a translation that has its own.
- A1a-12 — foot row and hub use one count with names: "Cited in 75 places (163 passages)"; "Often quoted together"
  says what its bar shows (`src/features/network/RelatedVerses.tsx`, small edit).
- A1a-23 — hub tabs are the shared `<Tabs>`; request `reader-books--reader-verse--A1a-23.md` (book contents tabs).
- A1a-08 — hub tab and year in the address (`?in=letters&y=1972`).
- A10b-29 — hub folds the second file of a recording; request `index-a--reader-verse--A10b-29.md` (citecounts, xref).
- A1a-18, A1a-20, A1a-03 (a, c) — compare page: ids resolved as on the verse page, not-found answer, nothing jumps,
  no controls on paper; requests `reader-books--reader-verse--A1a-03.md` for /read and the book pages.
- A1a-26 — tick two or three talks in the hub → "Compare these".
- A1a-25 — the reading mode is remembered on the device (chapter recitation: plan, reader-books' page).
- A7a-28 — "Sung in" is on the verse page (songs' `VerseInSongs`, A10b-05).
- A1b-08 — verse page parts; requests `language--reader-verse--A1b-08.md`, `highlights--reader-verse--A1b-08.md`.
- Request answers: A1a-22 (reader-books, verse-page targets on phones), A3b-17 (journey link in the hub).

## Left (open)
A1a-27, A9b-34 (ideas: plans to write); A6b-08 request from upstream waits for `public/index/source_notes.json`.

## Notes for whoever continues
- `VersePage.tsx` is edited by several packages at once (songs, shell-features, errors, print): make small edits.
- `VersePage.tsx` chapter-title change (index title over the file's) was made by another package, not by this one.
- Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/reader-verse` (whole-corpus checks: `check_wfw.mjs`,
  `render_check.mjs`, `dict_check.mjs`, `labels_check.mjs`; browser probes `pw2/share.cjs`, `pw2/verse.cjs`). Ports 5306, 5307.
