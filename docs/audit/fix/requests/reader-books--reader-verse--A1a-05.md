# Request to reader-books from reader-verse — A1a-05 (low): the chapter page names the invocation

**Asked on** 6 Dec 2026, 06:41 UTC, by the builder of `reader-verse`. Please answer at the end of this file.

**What is wrong.** `/read/SB/SB_2_01`: the first row reads "TEXT 2.1.0", the minimap cell "0" ("Go to text 2.1.0");
`/read/ISO`: "TEXT INVOCATION". The file SB_2_01_000 is the invocation "oṁ namo bhagavate vāsudevāya"; there is no
verse 0.

**What exists.** `src/features/reader/lib.ts` (reader-verse) exports `isInvocation(id)` (true for ISO_00 and
SB_2_01_000 only) and `textLabel(stub)` — "Text 2.13", "Text 1.16–18", and for an invocation "SB 2.1 Invocation" /
"Īśo Invocation". The verse page uses them (title, breadcrumb, previous/next). index-a is asked to give the file the
index label "Invocation" as ISO_00 has (`index-a--reader-verse--A1a-05.md`).

**Suggested change** in `src/features/reader/Chapter.tsx`: where the row, the minimap cell, its `title`/`aria-label`,
the "Text …" of the sticky bar and "Resumed at text …" print `Text ${stub.label}`, print `textLabel(stub)` (and in the
minimap cell, for an invocation, a short "Inv." or "॰"/"·" instead of `short(v.label)`, with `aria-label="Go to the
invocation"`). Works with the old index label and the new one.
