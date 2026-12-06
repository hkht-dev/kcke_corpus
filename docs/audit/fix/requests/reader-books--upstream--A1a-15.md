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
