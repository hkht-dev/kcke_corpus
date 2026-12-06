# Hand-back — highlights (Highlights and notes)

Builder of work package **highlights** (owns `src/features/highlights/**`). Scratch
`/tmp/claude-0/s/770239987828/scratchpad/w5/highlights`, ports 5348/5349. **Finished 6 Dec 2026, 07:25 UTC.**

## Result
17 findings: **15 fixed, 2 partly** (A13-19, A9b-33: the parts left are other packages' files; requests written).
Every status line is in `docs/audit/fix/status/highlights.jsonl`. Type check of the whole tree clean (shared check
07:24:27 UTC, after my last save 07:21). **No database change.**

## What was done
- **A7b-01 (critical) — study notes are never a quotation.** Every highlight carries `kind`: `"text"` (a passage of the
  source) or `"kg"` (AI-extracted study notes). Decided at selection: the route (`/knowledge/**`, `/stage4/**`) or the
  selection touching `[data-kg-panel]` / `[data-kg]`. Older entries are marked when read back (knowledge pages) or when
  the page finds them inside the knowledge box. Study notes: toolbar labelled "AI study note" (aria: "Selected study
  notes — AI-extracted, pending review"), no share card, copied as `Study note on <source> (AI-extracted, pending
  review): <text> · <link>` (no quotation marks); on /me/highlights under "Study notes on …" with `<KgNotice compact/>`
  and no quotation styling; Markdown under `### Study notes on … — AI-extracted, pending review` as plain list items;
  JSON gives every entry its `kind` and explains the kinds. Quoting (highlight, copy with citation, share card) is
  offered only on reading pages (verse, chapter, prose chapter, compare, talk, letter, song); elsewhere the toolbar
  offers Search only. The site's own words are never captured: `[data-no-quote]`, `[role=note]`,
  `[data-close-in-meaning]`, `[data-s4-marker]`, `[data-nofind]`, `[data-name]`.
- **No database change.** `kind`, `section` (place on the page in words) and `cite` (full source line) travel inside
  the existing `anchor` column: `<element id>|k=kg&s=<section>&c=<cite>` (URLSearchParams after the first "|"; ids never
  contain "|"). `sanitize()` unpacks, `toRow()` packs; an old row is just the id.
- **A7b-11 (high) — highlights belong to one account.** `store.ts`: the working set belongs to `syncedUser`; when another
  account is (or may be) the reader, it is put aside in `parked[<that account>]` — lossless while the device does not
  yet know who is signed in; once someone else is known, only what had not reached its own account stays (the rest is
  safe there). Restored, and sent, only when the same account signs in here again. The store follows `onUserChange`
  (me/supabase.ts) at once; `syncHighlights` re-binds before every run and stops (`AccountChanged`) if the account
  changes mid-request. The me stores' half (owner claimed when the session starts) is me-data's `claimDevice`.
- **A7b-12** — a batch refused by row security is re-sent row by row; another account's id becomes the reader's own copy
  under a new id (`rekey`); the sync goes on.
- **A7b-42 / A7b-34** — `sitePath()` (one slash, then neither slash nor backslash; no backslash, space, control
  character, query, fragment; same origin) for imports, account rows and stored state; import counts what it left out,
  plain sentence for a wrong file; each list entry in its own error boundary; imported entries marked "not yet found"
  until their page shows them. (The finding's optional DB check constraint was not added: no DB change wanted, every
  row read is checked.)
- **A1b-26** — citations name speaker (Śrīla Prabhupāda for his turns via `data-voice`, others via `data-speaker`), book
  (breadcrumb), the day of a talk (from its id), the letter label once; whole-word snapping; pages may state
  `data-cite-source` (used first). **A7a-34** — share card credit by collection (Book Trust line only for its texts;
  songs: "Song text as given in the source file. The English is a reference rendering; the source does not name its
  translator."), song author on the card, "English: reference rendering, translator not named". **A1b-11** — no quote
  card for study notes.
- **List page** (`HighlightsPage.tsx`, rewritten): A7b-24 kind line ("Talk · 24 April 1969") and "Open in context ·
  purport" instead of paths/#anchors; A7b-25 filters in the address (`q`, `c`, `notes`, `k`, replace:true); A7b-30 every
  control ≥ 44 px at phone width, one action row; A15-04 sentence by sign-in state; A1b-22 study-sheet Markdown with
  full references, Print, Copy all per page; passages/study notes filter; "Not yet in your account" mark (me-page
  request); title link opens the single entry in context.
- **A7b-26** — "Open in context" says when the words are not there (notice + list mark, cleared when found); a passage
  in a switched-off verse layer gets "These words are in the purport, which is switched off." + "Show the purport".
- **A7b-33** — inks re-hued away from the collection colours and named: Yellow, Green, Blue, Magenta (stored numbers
  1–4 unchanged); no coloured edge on the list.
- **A13-19 (partly)** — toolbar and pop-up buttons 44×44 on touch, note fields 16 px. **A9b-33 (partly)** — "h" moves a
  selection into the toolbar, arrows/Home/End/Enter/Esc; new `api.ts` (`highlightElement`, `canHighlightHere`).
- **A15-02 (gate-client's finding, highlights part, asked by me-data)** — a page load no longer reads the highlights
  table each time: the last full read is kept as `{ uid, at }` in `localStorage["vani-hl-sync-at"]`, shared by windows
  and loads; pull only when it is for another account or older than 5 minutes ("Sync now" always pulls); the record is
  dropped when the device's highlights stop being that account's.
- Also found and fixed on the way: the store's version change would have **dropped every reader's stored highlights**
  (zustand discards state of another version when no `migrate` is given) — `migrate` now passes it through to the
  checking `merge`.

## How it was checked (exactly)
- App-alone build from a scratch copy of the tree (`overlay/`, stubs only while two other builders' exports were
  missing), served on 5348; Playwright scripts `t1.cjs`–`t5.cjs` in the scratch folder: study-note flow on
  /verse/BG_2_13 (toolbar, copy, list, Markdown, JSON), /knowledge/unit/v/BG_2_13, legacy self-heal, letter notice not
  selectable, citations (LCFL_CH02, 690424_RC1_BOSTON, LTR_19670119…), song card, bad import, filters + Back,
  not-found + purport-off, 375×812 touch sizes, keyboard path, ink hues in three themes, empty-state sentences.
- Locked build (`VITE_SUPABASE_URL=http://127.0.0.1:5349`, key `pk_test`) against `scripts/release/mock_login_backend.mjs`
  on 5349 (rows per made-up reader, row security): `t3.cjs` — two readers on one browser profile, offline unsent
  highlight with a note, session replaced, Sign out button while the account cannot be reached, A back, B's export
  imported by A. All checks pass; no page errors.
- Behaviour tests: new `scripts/qa/flows/audit-highlights.mjs` (audit-hl-A7b-01-study-notes, audit-hl-A7b-42-import,
  audit-hl-A7b-25-filters-kept) pass desktop and `--mobile` (the first skips on mobile); existing 8.5-highlight (desktop +
  mobile), 5.1-english-word and me-page's audit-me-A7b-22-highlights-card pass against my build. Smoke /me/highlights,
  /verse/BG_2_13 pass.

## Foreign files touched (small flagged edits)
- `src/features/me/MePage.tsx` (me-page): import of `isAiHighlight` and the body of `aiHighlight()` — asked for in
  `requests/highlights--me-page--A13-18.md`.
- `src/features/letters/LetterPage.tsx` (letters-people): `data-no-quote` on the "Personal correspondence" notice.
- `scripts/qa/flows/audit-highlights.mjs` — new file (the brief's convention).

## Requests
- Answered: `requests/highlights--me-page--A13-18.md` (all three points done), `requests/highlights--reader-verse--A1b-08.md`
  (done in my files), `requests/highlights--me-data--A15-02.md` (done; checked with `t6.cjs` on the locked copy).
- Written: `requests/reader-verse--highlights--A9b-33.md` ("Highlight this paragraph" via `api.ts`),
  `requests/songs--highlights--A13-19.md` (stanza links, Provenance, sing-along buttons 44 px; songs search 16 px),
  `requests/explore--highlights--A9b-33.md` (words bubble chart: one Tab stop + arrows).

## Not checked / for the coordinator
- A real phone long-press selection (touch simulated by Playwright taps + scripted selection).
- Live database: the anchor packing works with the 0002 table as it is (≤500-char path; anchor is `text`); not run
  against the real project.
- Owner: may want to confirm the song credit wording (A7a-34) and the new ink names.
- Release note: highlight colours look different (yellow/green/blue/magenta); "AI study note" kept apart everywhere.

## Next (suggested)
Paragraph highlight button once reader-verse adds it; `data-cite-source` on talk pages (talks-ui) would add the place
to talk citations.
