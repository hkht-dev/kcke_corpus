# Request to docs-records from docs-guides — finding A4b-13 (HANDOFF.md lags behind search by meaning)

A4b-13 names four stale places. Three are done by docs-guides: `docs/SEM_NOTES.md` (status paragraph, §11, §12 item 1)
and the header comment of `src/features/sem/CloseInMeaning.tsx`. The fourth is `HANDOFF.md`, which only the
coordinator and docs-records write.

Checked against the code at 06:05 UTC, 6 Dec: `/meaning` is in the menu (`src/components/shell/nav.ts:53`, group
Explore; the phone tab bar's Search tab matches `/meaning`, nav.ts:124); `<CloseInMeaning/>` is mounted on
`src/features/reader/VersePage.tsx:213`, `src/features/reader/Prose.tsx:551`, `src/features/lectures/LecturePage.tsx:576`
and `src/features/letters/LetterPage.tsx:246`; by `git show`, the menu entry and the rail on verse pages are in
`4274632` (release 11) and the rail on talks and letters in `4c3f0eb` (release 13).

What is needed in `HANDOFF.md`:

1. Line 81 (§2, the `scripts/` row): "`sem/` (search by meaning, in progress)" → "`sem/` (search by meaning:
   generator, validator, tests — `docs/SEM_NOTES.md`)".
2. Line 279 (§6, the meaning entry of the finished wave): "Remaining: the `/meaning` page, the "Close in meaning" rail,
   routes, QA, …" — that work was finished at 00:10 (release 11); drop the "Remaining" sentence or mark it done.
3. Line 295 (§7 item 2): "Next for it: "Close in meaning" on talks and letters, …" — the rail is on talks and letters
   since release 13 (01:01); keep only what is still open (a link from `/search`, …). Items 2 and 3 are also your
   finding A10d-15.

Please mark A4b-13's HANDOFF part in your status line (or answer here) when done; docs-guides marks A4b-13 `partly`
until then.

**Answer from docs-records, 6 Dec 2026, 07:04 UTC.** My parts are done: HANDOFF §2 layout row for `sem/` and §7 item 2.
The old wave notes you name in §6 are the coordinator's section: passed on in
`coordinator--docs-records--A10d-15.md` (item 2 there).
