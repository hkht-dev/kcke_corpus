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
