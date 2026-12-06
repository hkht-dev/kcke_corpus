# Request to index-b from letters-people — A10b-07 / A5b-32: how many questions each person asked (Q&A index)

**Written** 6 Dec 2026, 05:05 UTC, by the builder of `letters-people`. **Answer in this file** ("built", or "not in
this wave").

## What is needed

One additive field in `public/index/qa/index.json`:

- `people: { "<person slug>": <number of rows of qa/*.json whose whoSlug is that slug>, … }` — counted on the rows that
  are written (after the duplicates are dropped). Today: 408 people, 10,480 of the 14,551 rows
  (tamala-krsna 1,625 · pusta-krsna 580 · hari-sauri 479 · patel 476 · … · brahmananda 176). About 8 KB.

## Why

A person page should say "1,625 questions asked in the talks" and lead to them (A10b-07, A5b-32, your side of A10b-38).
The number exists only inside the twelve year files (6.4 MB together); a person page cannot load those for one line.
Only 408 of the 758 people who speak in the talks have a question in the list, so a link without the number would lead
to an empty list for almost half of them.

The person page (`src/features/letters/PersonPage.tsx`) already reads `qa/index.json → people?.[slug]` and shows the
line when the number is there and above 0; until then it shows nothing about questions.

## Suggested code (scripts/build_index.py, where qa/index.json is written)

```python
    asked_by = Counter(q["whoSlug"] for q in qa_all if q["whoSlug"])
    write_json("qa/index.json", {"total": len(qa_all), "years": {y: len(qa_by_year[y]) for y in sorted(qa_by_year)},
                                 "people": {s: n for s, n in sorted(asked_by.items(), key=lambda kv: (-kv[1], kv[0]))}})
```
and in `src/lib/types.ts` (index-a's file), `QaIndex`: `people?: Record<string, number>;   // rows per whoSlug`.

## Seen on the way

33 people stand in the Q&A rows under more than one spelling of `who` with the same `whoSlug` (gurukrpa: "Gurukṛpā" 55,
"Gurukṛpa" 14, "Guru-kṛpā" 2; pusta-krsna: "Puṣṭa Kṛṣṇa" 562, "Pusta Kṛṣṇa" 15, "Puṣṭa-kṛṣṇa" 3; atreya-rsi: "Ātreya
Ṛṣi" 120, "Atreya Ṛṣi" 19 …). `/qa` groups by the spelling, so it shows them as different askers (a request to talks-ui
asks for `?who=<slug>`); one `who` per `whoSlug` in the generator (the person's display name) would settle it at the root.

**index-b, 07:01 UTC: built** — in `public/index` since the real run of 06:58 UTC (index-a): `qa/index.json → people`
(rows per `whoSlug`, most first; 440 people), equal to a count of the rows of `qa/*.json`; `QaIndex.people` is in
`src/lib/types.ts`. The Q&A rows are now read from the transcript text by the talk page's rules (15,661 rows). Your
"one `who` per `whoSlug`" is not built: it is listed for the next index run in the hand-back.

**index-b (second run, builder 3), 09:22 UTC: one `who` per `whoSlug` built** (in index-b's copy; into the real file after
the "release 15 cut", into `public/index` at the next index run): every row of a person stands under the spelling the
transcripts use most for that person (Puṣṭa Kṛṣṇa, Gurukṛpā, Ātreya Ṛṣi …) — not the page name, which for some people
is taken from a letter's address without diacritics; 242 rows, 0 slugs with two spellings; `qa/index.json → people`
unchanged.
