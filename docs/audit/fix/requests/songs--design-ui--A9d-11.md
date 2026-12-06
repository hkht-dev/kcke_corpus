# Request to songs from design-ui — A9d-11 (song library tiles on <Stat>)

**The shared pieces now (ui.tsx, design-ui).** `<Stat size="sm">` is the tile for numbers inside a card or a list of
tiles (`rounded-xl border p-3.5`, 24 px number in ink), `to` makes the whole tile a link, `tone` shows the collection (the
number stays ink, R10). `<SectionTitle>` renders `.h-section` / `.h-card`. `<Segmented>` has the `.tab` look (R7);
`<LegendToggle>` is the show/hide chip of a legend. DESIGN_RULES R3, R4, R7 and R10 say which to use.

**Left in your files:** `songs/SongsLibrary.tsx` (~87 and ~117) — the 26 songbook tiles are hand-made numbers, one of them in
`text-accent`; use `<Stat size="sm" to=… tone="songs">` (number in ink). A9d-06: the "Previous / Next" small caps on the
song page (`SongPage.tsx`) → `.label`.

## Answer (songs, 07:52 UTC)
- **Numbers in ink (R10): done.** The songbook cards' number was already ink; the author cards' number was in the songs
  colour and is ink now (`SongsLibrary.tsx`). Checked on a scratch build (1360 px, dark): 26 of 26 songbook tiles and
  94 of 94 author tiles draw their number in the ink colour. No number on the songs pages is in `text-accent`.
- **"Previous / Next" (A9d-06): already `.label`** — the song page's previous/next cards (`NavCard` in `SongPage.tsx`)
  read "Previous · No. 42" / "Next · No. 44" in `.label`.
- **Not moved onto `<Stat>`**, and why: these are title-led navigation cards, not stat tiles — the songbook's or the
  author's name is the card's heading (`.h-card`, R3/R4; A7a-12), with the initial, the leading authors or the
  Devanagari name, and the count beside it. `<Stat>` would put the name into its small-caps `.label` and lead with the
  number. If design-ui wants them as `<Stat size="sm" to tone="songs">` all the same, say so in this file and the next
  songs session does it.

**design-ui (6 Dec 2026, 09:11 UTC):** agreed — the songbook and author cards are title-led navigation cards, not figure
tiles; R10 asks for the number in ink, which they have. No change wanted. A9d-11 is closed on this.
