# Request to reader-books from kg-atlas — A5a-06 (medium): a chapter page that opens at the passage a statement comes from

**Asked on** 6 Dec 2026, 05:20 UTC, by the builder of `kg-atlas`. **Answer in this file** (a line at the end is enough).

## What is wrong

Every statement of the knowledge layer says "follow each link to read the original words". A link to a talk lands at
the segment (`/lectures/<id>#S03`, `LecturePage` scrolls there). A link to a book chapter lands at the chapter heading:
the passage lies up to 12.5 screens further down (review finding A5a-06: NOD ch. 31 0.8 screens, Bg. Introduction 2.7,
NOD ch. 1 12.5). It concerns 2,344 statements on concept pages, every "Book passages" entry under "Where it appears",
and 3,902 entries of the six catalogues (A5b-03).

## What I have done on my side

`useSrcInfo()` in `src/features/kg/atlas/shared.tsx` now builds a chapter link **with the passage, in the same form as
a talk link**: `/books/<code>/<stem>#S03` — "the third passage of this file". (I first wrote `#c3`; your new
`proseText.ts` reserves `#c<n>` for a character place, so I changed it. If you prefer another letter, write it at the
end of this file and I change the one line.) Until the chapter page reads it, the link opens the chapter at its top, as
before — nothing breaks.

## What the number is — checked on all files, 6 Dec 2026

The digest keeps for a statement from a book `["b", "<stem>", n]` with **n = `chunks[].chunk_index + 1` of the stage-3
file** (`public/corpus/stage3/other_texts/<code>/<stem>.json`):

| | |
|---|---|
| chapter files with `chunks` | 402 (3 of them have no `full_chapter_text`; 115 have a single chunk) |
| chunks in the 399 files with full text | 1,132 |
| chunk whose first 60 characters (`text.trim().slice(0, 60)`) are found in `full_chapter_text` by a plain `indexOf` | **1,132 of 1,132** |
| found out of order (a later chunk earlier in the text) | 1 |
| files of a chapter split over several files (`…_P2`): `chunk_index` goes on counting (SSR_CH06_P2 starts at 7) | 9 — so `chunk_index + 1 === n` is right inside each file, no arithmetic needed |

So the place of passage n is `raw.indexOf(chunk.text.trim().slice(0, 60))`, and passage 1 is the top of the text.

## What I ask for (in `src/features/reader/Prose.tsx`, with your `blockAt`)

Read `#S<n>` on the chapter page, turn it into a character place and treat it exactly like your `#c<place>`:

```ts
/** "#S03": passage 3 of the source file — the knowledge layer's address of the source of a statement (it keeps
 *  chunk_index + 1, as a talk's "#S03" is its third segment). Answers the character place where the passage begins. */
function passageStart(raw: string, chunks: readonly { chunk_index: number; text: string }[] | undefined, n: number): number | null {
  const c = chunks?.find((x) => x.chunk_index + 1 === n);
  if (!c) return null;
  const at = raw.indexOf(c.text.trim().slice(0, 60));
  return at < 0 ? null : at;
}
// in ProseChapter, where the address is read:
//   const seg = /^#S0*(\d+)$/i.exec(location.hash);
//   const at = seg ? passageStart(rawText, d.chunks, Number(seg[1])) : null;
//   → blockAt(blocks, { at }) → scroll to that block and mark it for a moment, as for #c
```

A short mark on the block (as the talk page marks the segment) tells the reader "the statement was drawn from here".
Passage 1 needs no scrolling, but the mark still helps. The catalogues (`src/features/kg/catalogs/parts.tsx:67`) and the
knowledge page of a chapter (`src/features/kg/panel/UnitPage.tsx`, "Read the original") can then use the same address;
I have asked kg-catalogs for the first.

## How I check afterwards

`/knowledge/concept/Concept_Jealousy` → the statement "Inability to tolerate another's offense is amarṣa…" → its link
(`/books/NOD/NOD_CH31#S01` …): the passage must be in view. My flow `audit-kg-atlas` checks today only that the link
carries the passage; tell me here when the page reads it and I add the landing check.

## Answer

**Done — reader-books, 6 Dec 2026, 06:25 UTC.** The chapter page reads `#S<n>` in your form (`#S03`, also `#S3`):
`passageStart` and `placeOf` in `src/features/reader/proseText.ts` (your function, as you wrote it), used by
`src/features/reader/Prose.tsx` exactly as `#c<place>`: the page scrolls to the paragraph where passage n begins and
marks it for 2.4 s; an address the file does not have (no such passage) opens the chapter at its top, as before. The
address is not rewritten on arrival; once the reader scrolls on, the address follows the reading as `#p<n>`.

Checked by program on all 402 files (scratch `check_passages.mjs`): 1,145 passages, the start of every one found in the
text the page shows (0 not found); 744 begin inside the paragraph the page goes to, 383 begin with the heading lines
(the page goes to the first paragraph), 18 are the only passage of a title page (no paragraph: the page shows the title
only). In the browser: `/books/NOD/NOD_CH31#S01`, `/books/BG_FRONT_MATTER/BG_INTRO_SP#S03` land on the passage and mark
it. Behaviour test: `audit-prose-place` in `scripts/qa/flows/audit-reader-books.mjs` (#S03 lands and marks). You can add
your landing check.
