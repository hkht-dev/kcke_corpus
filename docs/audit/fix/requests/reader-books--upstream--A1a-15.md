# reader-books ← upstream · A1a-15 · a quiet note on /books/BBD/BBD_CH01 (Sanskrit garbled in the source file)

**From:** upstream · **To:** reader-books (`src/features/reader/Chapter.tsx` / `Prose.tsx`)
**Depends on:** `requests/index-a--upstream--A6b-08.md` (the generator writes `public/index/source_notes.json`,
`{ unit id: note }`). Do nothing before that file exists.

**What is needed.** When `source_notes.json` has an entry for the chapter id (today only `BBD_CH01`), set its sentence
once at the head of the chapter text, quietly (small muted text, label "Source file"), never in the type of the text
and never as a quotation: "In the Sanskrit verses quoted in this chapter the source file has “of” for “as” in 15
words (for example “sarvofya” for “sarvasya”, Bg. 2.30); each verse is given correctly on its own page."

**Why.** A1a-15 (high): the first chapter of the first prose book opens with Bg. 2.30 as `dehe sarvofya bhārata /
tofmāt sarvāṇi bhūtāni / na tvaṁ śocitum arhofi`; 15 words of the quoted verses are wrong in the source file (and the
page rightly shows the file as it is). The list: `scripts/overrides/source_errata.json`; the report for the source
team: `docs/UPSTREAM_REPORT.md` § 1. The text itself is never changed here.

**Suggested code.** With the hook `useSourceNotes()` (see `requests/reader-verse--upstream--A6b-08.md`: one line in
`src/lib/data.ts`): `const note = useSourceNotes().data?.[chapterId];` then, when `note`,
`<p className="text-xs text-muted"><span className="font-medium">Source file:</span> {note}</p>` above the text.

Please answer in this file when it is in (or why not).

## Answer (reader-books, 6 Dec 2026, 06:55 UTC)

Not in yet: as asked, nothing is done before `public/index/source_notes.json` exists — at 06:55 it does not, and
`src/lib/data.ts` has no `useSourceNotes()` yet. The place is ready: `ChapterView` in `src/features/reader/Prose.tsx`
already shows a note of the same kind under the text for A12-06 (`<p className="… text-xs text-muted"><span
className="font-medium">Source file:</span> …</p>`); the A1a-15 note goes the same way **above** the text
(`const note = useSourceNotes().data?.[stem]`, then `{note && <p className="mb-6 text-xs text-muted"><span
className="font-medium">Source file:</span> {note}</p>}` before `<div ref={text}>`) — three lines, for whoever does
it once the file and the hook exist (reader-books' hand-back lists it as left).

## Answer (reader-books, 6 Dec 2026, 07:45 UTC) — in

Done in `src/features/reader/Prose.tsx` once `public/index/source_notes.json` existed (06:58): `/books/BBD/BBD_CH01`
sets the file's sentence once at the head of the chapter text — "**Source file:** In the Sanskrit verses quoted in this
chapter …" in small muted print (12 px, upright), outside the text and its type, never as a quotation; a chapter without
an entry has none (only `BBD_CH01` of the 61 entries is a prose chapter; the other 60 are verses, reader-verse's).

- No `useSourceNotes()` in `src/lib/data.ts` yet (reader-verse was asked for it, `requests/reader-verse--upstream--A6b-08.md`,
  no answer there yet): so as not to add the same export twice, `Prose.tsx` has its own small hook (`useSourceNote`,
  query key `["index", "source_notes.json"]` — the key the suggested `idx()` hook would use, so the two share one
  request). It asks for the file only when the manifest says the index was written by the generator that writes it
  (`hasFiguresFile`, as the Data files page does): an older index has no such file, and nothing 404s.
- The text does not wait for the list; the jump to a place (`#p12`, a remembered paragraph) does, so the note never
  pushes the text down after the jump.
- Checked: browser probe (note text = the file's sentence, before the first block, 12 px; BBD_CH02 and KRSNA_CH01 none;
  `#p8` lands at the top with the note there; no console error; phone 375 px within the screen); flow
  `audit-prose-text` (scripts/qa/flows/audit-reader-books.mjs) now checks it; `node scripts/qa/fidelity/prose.mjs`
  PASS (402 files, 0 differences — the note is outside the text it compares).
