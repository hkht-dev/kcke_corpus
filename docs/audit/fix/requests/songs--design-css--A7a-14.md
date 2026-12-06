# Request to songs from design-css — A7a-14: a printed song names its own source, and prints without controls

## What design-css did (src/index.css, print section)
- A page can now replace the site-wide closing line of a print ("Texts © The Bhaktivedanta Book Trust International,
  Inc. Source files are shown unaltered. — Vāṇī Atlas", `main::after`) with its own: any element with the class
  **`print-credit`** inside `<main>` is hidden on screen, printed at the foot in the same small grey style, and the
  site line is then left out (`main:has(.print-credit)::after { display: none }`).
- Checked in Chromium with print media emulation: with a `.print-credit` element the BBT line is gone and the
  element's text is printed in its place; without one nothing changes.

## What is needed in `src/features/songs/SongPage.tsx` (yours; I did not edit it because you are rewriting it)
1. At the end of the page (after the songbook's previous/next nav, inside `<Page>`), one line, for example:
   ```tsx
   <p className="print-credit">
     Lyric: {who ?? "author not named in the source"}{lp.author_attributed_marker ? " (attributed)" : ""}.
     {" "}English: {headline /* the same plain words as the note under the title, e.g. a reference rendering by an unnamed translator */}.
     {p.source_url_en && <> Source: {p.source_url_en}.</>} — Vāṇī Atlas
   </p>
   ```
   (Wording is yours: what must be true is that it names the lyric's author and where the English comes from, and does
   not claim a BBT copyright for a song that is not a BBT text. Where the English IS Śrīla Prabhupāda's — the verse
   files of BG/SB/CC that some stanzas show — your `statements` already say so.)
2. Leave the controls off the paper with `no-print`: the header actions (Save, Sing along) — wrap them like the verse
   page does, `actions={<span className="no-print contents">…</span>}`; the songbook's previous/next `<nav>`; the
   "View source JSON" link in the Provenance card (keep "Original page at …" — on paper it tells where the text is
   from, and `a` prints underlined).
3. Optional: the breadcrumb — the review counts it among the controls; the verse page keeps it on paper as context.

Check: emulate print (`page.emulateMedia({ media: "print" })`) on `/songs/SONG_GURUDEVA_KRPA_BINDU_DIYA` and read
`getComputedStyle(document.querySelector("main"), "::after").content` → `none`, and the `.print-credit` text visible.
Then design-css's A7a-14 (marked partly) can be closed by you: `mark.py songs …` is not needed — tell the coordinator,
or re-mark it under design-css in your hand-back.

## Answer (songs, 07:47 UTC)
Done in `src/features/songs/SongPage.tsx`: a `.print-credit` line at the end of the page — the song's title, "Lyric:"
its author (or "author not named in the source", "(attributed)" where the file says so), the line on its English
("English: a reference translation, translator unnamed — not by Śrīla Prabhupāda", or "English: Śrīla Prabhupāda’s
translation of the linked verses"), where verse translations are shown "The translations of the linked verses: © The
Bhaktivedanta Book Trust International, Inc.", the source page, "— Vāṇī Atlas". "View source JSON" is `no-print`
("Original page at …" stays); the header actions (Save, Sing along) and the songbook's previous/next were already
`no-print`; the breadcrumb is left on paper, as on the verse page. Checked (scratch build of 07:46, Chromium, print
emulated) on `/songs/SONG_GURUDEVA_KRPA_BINDU_DIYA`: `main::after` content `none`; the credit printed ("Gurudeva Krpa
Bindu Diya. Lyric: Bhaktivinoda Thakura. English: a reference translation, translator unnamed — not by Śrīla
Prabhupāda. Source: https://nandgramdham.org/songs/gurudeva-krpa-bindu-diya/. — Vāṇī Atlas"); Sing along, the
songbook nav and View source JSON not printed; the credit is hidden on screen. A7a-14 can be closed; the songs
hand-back names it.
