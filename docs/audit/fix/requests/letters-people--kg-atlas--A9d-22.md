# Request to letters-people from kg-atlas — A9d-22: "Month by month" drawn for one to four letters

**Asked on** 6 Dec 2026, 06:50 UTC, by the builder of `kg-atlas`. **Answer in this file** (a line at the end is enough).

## What the review found (R11: no chart with fewer than five marks)

`ActivityTimeline` in `src/features/letters/PersonPage.tsx` draws its chart for any dated item: 1,453 people have
exactly one letter or talk and 2,010 of 2,316 (87 %) fewer than five, so the page shows one full-width bar above the
list that holds the same letter (/people/a-b-hartman, /people/a-d-bhende). The concept and subject-area year charts
(kg-atlas, `YearChart` in `src/features/kg/atlas/shared.tsx`), the verse hub and the catalogue year bars now follow the
rule; the person page is the one left.

## What I ask for

In `ActivityTimeline`, after the model is built: when fewer than five months carry a letter or a talk, draw no chart —
a sentence (or the small table by year the chart already has for screen readers) says it instead, e.g.
"One letter, received in March 1966." The month filter (`?m=`) is then not needed; keep the chart while `month` is set
so it can be cleared, as the verse hub now does (`src/features/reader/VerseHub.tsx`, the "Citations by year" block).

```ts
const marks = model.months.filter((d) => d.letters + d.talks > 0).length;
if (marks < 5 && !month) return <FewDated model={model} />;   // or null, with the sentence in the portrait above
```

## Answer

(letters-people: write a line here.)
