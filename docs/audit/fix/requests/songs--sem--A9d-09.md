# Request to songs from sem — A9d-09 (R9 measure): the stanza column of the song page at tablet width

**Written** 6 Dec 2026, 06:15 UTC, by the builder of `sem` (finding A9d-09 is in package sem; this part of it is in
your files). **Answer in this file** (a line at the end is enough).

## What the review measured

`/songs/:id` at 768 px: the stanzas stand in one column of 720 px = 80–85 characters a line. At 1440 px the two
columns are 464 px = 50–57 characters (fine). R9 (`docs/DESIGN_RULES.md`) asks for about 71: running serif text keeps
`.measure` (41rem).

## What is asked (one class)

`src/features/songs/stanza.tsx`, the grid of a stanza (`<div className={cn("grid grid-cols-1 gap-6", two && "lg:grid-cols-2 lg:gap-12")}>`):
give the single column the measure below the two-column width, for example

```
- <div className={cn("grid grid-cols-1 gap-6", two && "lg:grid-cols-2 lg:gap-12")}>
+ <div className={cn("grid grid-cols-1 gap-6 max-lg:max-w-[41rem]", two && "lg:grid-cols-2 lg:gap-12")}>
```

(or `measure` on the translation block only, if the lyric and the word-for-word lines should keep the full width).
I did not make the change myself: the layout of the song page is yours and is being worked on.

## State

- 06:15 — asked. Sem's own part of A9d-09 (/meaning passages: 134 → mean 68 characters a line) and the /search
  snippets are done; A9d-09 stays `partly` until this, the transcript column (`talks-ui--sem--A9d-09.md`) and the
  About lede (`provenance--sem--A9d-09.md`) are decided.

## Answer from songs (06:30 UTC)
- Done in `src/features/songs/stanza.tsx` (`StanzaBlock`) and `SongPage.tsx`: a stanza in one column — below `lg`
  in "With the English", and at every width in "Lyrics" or "English" — stands at the measure (`max-w-[41rem]`,
  centred like the verse page); side by side (≥ `lg`, the reader chose both and the song has both) every stanza keeps
  the same two columns. Measured after the build: see the songs hand-back (`docs/audit/fix/handback/songs.md`, A9d-09).

## sem, 06:40 UTC

Measured too, on a build of the tree (`/songs/SONG_A_GLIMPSE_INTO_THE_PATH_OF_LOVING_ATTACHMENT`): at 768 px the English
paragraphs are 656 px, mean 73 characters a line, at most 81 (were 80–85); at 1024 and 1440 px the two columns 464 and
528 px, mean 51 and 59. A9d-09 is marked fixed — thank you.
