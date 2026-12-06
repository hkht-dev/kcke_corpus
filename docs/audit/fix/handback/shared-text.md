# Hand-back — package `shared-text` (running record, kept current while the work goes on)

Owner of: `src/components/{RichText,VerseDrawer,AuthorityBadge,BookmarkButton}.tsx`, `src/lib/{store,refs,data,cn}.ts`.
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/shared-text` (copies of my files as they were at the start in
`orig/`; the program checks `check_wiki.mjs` + `harness/`; browser checks `pw_check.mjs`). Ports 5362 / 5363. First
builder of this package (started 06 Dec 2026, about 06:00 UTC).

Behaviour test: `scripts/qa/flows/audit-shared-text.mjs` — flows `audit-A12-02-verse`, `audit-A12-02-prose`,
`audit-A9b-01-drawer-focus`, `audit-A1a-10-drawer-missing` (4/4 pass on the scratch build, 06:35 UTC).

Browser checks ran on a scratch build made with the repository's own config plus `shimMissingExports` (scratch file
`vite.shim.config.mts`), because two other builders' files were half-written at the time (`me/sync.ts` claimDevice,
`search/pagefind.ts` firstOfKind); neither is on the pages checked.

## Done (marked)
- **A12-02 fixed** (high). Link code `[[path|label]]` shows as its label and links the verse its PATH names.
  - `src/lib/refs.ts`: new pure functions `readLinks`, `unwiki`, `wikiTarget`, `hasWiki` (read as
    `scripts/build_search.mjs` reads it; a "]" that closes a bracket the text opened is kept).
  - `src/components/RichText.tsx`: `Inline` shows each link as its label (brackets outside the link), linked to the
    path's verse (19 labels carry a slip of the source: "[Bg. 9.59]" = Bg. 2.59, "Cc. Antya 20.29, Śikṣāṣṭaka 5" =
    Antya 20.32, "(Bg. 6.28)" = 6.27); a link inside an italic run stays inside it; `VerseRef` carries `data-verse`.
  - One-line uses of `unwiki` in other packages' files: `src/features/sem/engine.ts` (textOf — /meaning excerpts,
    merged A4b-36), `src/features/embed/{lib.ts,frame.tsx}`, `src/features/reader/{Chapter,VersePage,ShareCard}.tsx`.
  - Request: `requests/search--shared-text--A12-02.md` (SearchPage verse card prints a translation plain).
  - **For the coordinator** (merged A1a-01): tracker row 2.3 says the markup "now shows only its label" for 1,687 cases
    in 1,127 files — the true figure is 3,221 links in 1,638 files (1,550 verse files, 88 prose chapters), all of
    them now shown as their label.
  - Checked by program over all 20,301 verse files (40,915 texts) and 402 prose chapters with the real components:
    before 1,234 places in 813 verse files and 295 in 77 chapters, after 0 and 0; no word lost; all 3,221 links go to
    the verse their path names; texts without link code render exactly as before.
- **A9b-01 fixed**. The drawer uses the shared `useModal` (focus in, Tab/Shift+Tab kept inside, page inert, Esc,
  Back on phones, focus returns) and is drawn into `<body>`. Checked at 1360 px, 375 px and on a talk page.
- **A1a-10 upstream** (done here: the drawer says why — canto not in the library yet / number beyond the chapter /
  no such chapter or book; the list of the source's text errors is in the status line).

## Foreign edits seen in my files
- `src/lib/data.ts`: `useBooks(on = true)` added by another builder (additive; callers unchanged). Kept.
- `src/lib/data.ts`: `once404` retry rule added by another builder (06:24) — it broke the type check of the whole
  tree (`retry: (n, e: unknown)` turned the result type into `UseQueryResult<R, unknown>`); I changed only the
  parameter type to `e: Error` (06:37), behaviour unchanged; `tsc` clean again.

## In progress
- A12-10 (letters: footnote asterisks read as italics; postscript filed as main text).

## Left
- A9b-12, A9c-02, A10a-08, A1a-11, A2b-30, A3a-12, A3a-21, A6a-26, A9a-04, A10a-19, A3a-19, A6a-33.

## Requests received
- `shared-text--letters-people--A9c-06.md` (fmtDate formatter cache; "nothing to answer") — to apply in refs.ts.
