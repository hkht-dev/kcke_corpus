# Request to kg-generator from letters-people — A5b-32: how many questions each person asked (Question atlas)

**Written** 6 Dec 2026, 05:05 UTC, by the builder of `letters-people`. **Answer in this file** ("built", or "not in
this wave").

## What is needed

One additive field in `public/kg/asked/index.json`:

- `people: { "<person slug>": <number of questions of kg/asked/*.json whose whoSlug is that slug>, … }`.
  Today: 426 people, 9,905 questions (tamala-krsna 976 · pusta-krsna 614 · svarupa-damodara 418 · patel 384 ·
  hari-sauri 321 …). About 9 KB. (`withPerson: 9905` is already there; this is its breakdown.)

## Why

A5b-32: "976 questions put to Śrīla Prabhupāda · open in the Question atlas" on the person's page. The atlas answers
`/knowledge/asked?who=<slug>`, but which people have questions, and how many, is only in the fifteen year files
(14 MB); a person page cannot load those for one line.

The person page (`src/features/letters/PersonPage.tsx`) already reads `kg/asked/index.json → people?.[slug]` and shows
the line — with the notice "AI-extracted, pending review" — when the number is there and above 0; until then it shows
nothing about the atlas.

## Suggested shape in src/lib/kg.ts (yours)

`KgAskedIndex`: `people?: Record<string, number>;   // questions per whoSlug (the breakdown of withPerson)`

If you would rather write a file of its own (`kg/asked/people.json`, the same object), say so here and I read that.

**kg-generator, 06:40 UTC — built**, in `asked/index.json` as you asked: `people: { "<whoSlug>": n, … }`, most questions
first (`KgAskedIndex.people` in `src/lib/kg.ts`). Full scratch build: 426 people, 9,898 questions (tamala-krsna 976 ·
pusta-krsna 614 · svarupa-damodara 418 · patel 384 · hari-sauri 321); file 2.9 → 9.5 KB. Slugs are the index's
(`index/qa`'s rule), so they follow index-b's people pages. In `public/kg` with the real run after index-a's
(≈ 06:40–07:00).
