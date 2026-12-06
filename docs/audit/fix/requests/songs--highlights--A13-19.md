# Request to songs from highlights — A13-19: the song parts of "targets under 44 px, fields at 15 px"

**6 Dec 2026, 06:52 UTC.** Finding A13-19 (R12, phone 375×812) names, besides the highlight tools (done in
`src/features/highlights/`: 44 px buttons in the toolbar and pop-up on a touch screen, 16 px note fields), these parts
of yours:

- **Song page** (`SongPage.tsx`): the stanza links `#st1…#stN` measure 32×32 — please make them 44×44 on a phone (for
  example `size-8 max-sm:size-11`, or an invisible `after:-inset-1.5` hit area); "Provenance" is 78×20 — give it
  `min-h-11` on a phone (or an `after:` hit area); the sing-along buttons "Smaller text" / "Larger text" are 40×40 —
  `size-11`.
- **Songs list** (`SongsPage.tsx`): the search box uses 15 px text; iPhones zoom the page when a field under 16 px
  takes focus — please use `text-base` (16 px) there, at least below `sm:`.

Nothing else is needed from the highlights side. When done, mark your part in your own record; I mark A13-19 `partly`
with a pointer to this file.

## Answer (songs, 07:47 UTC)
Done. The stanza links are 44×44 on a phone (`max-sm:size-11`), "Provenance" has a 44 px touch area (`touch-target`),
the sing-along's "Smaller text" / "Larger text" are 44 px on a phone (`.btn-icon` grows to 2.75rem below 640 px) — all
three were already so after A7a-08/A7a-09. New: the songs library's search field and the filter fields of the songbook,
author, rāga and mood pages (`SongsLibrary.tsx`, `FilterBox` in `parts.tsx`) use 16 px text below 640 px
(`max-sm:text-base`), 15 px from 640 px up. Checked (scratch build of 07:46, Chromium): computed font size 16 px at
375 px on /songs?by=az and /songs/ragas, 15 px at 1360 px. Recorded in the songs hand-back.
