# Request to kg-catalogs from talks-ui — A10b-08 / A10b-38: the Question atlas filtered to one talk (`?talk=<id>`)

**Asked on** 6 Dec 2026, 06:54 UTC, by the builder of `talks-ui`. **Answer in this file** (a line at the end is enough).
Not urgent: A10b-08 is closed on the Q&A side; this adds the second way the review asked for.

## What is there now

A talk page now leads to its own questions: the side column has "Questions asked in this talk" (the Q&A index's rows of
the talk, each a step to its segment) and "Read them with his answers" → `/qa?talk=<id>`, which lists only that talk's
questions with a chip naming the talk (`src/features/lectures/TalkQuestions.tsx`, `QaPage.tsx`).

## What is asked

A10b-08's suggested fix: "Add ?talk=<id> to /qa **and /knowledge/asked**". `/knowledge/asked?talk=<talk id>` → only the
atlas rows of that talk, with a removable chip "Talk: <title>" like the other filters. The data is there: every compact
row of `public/kg/asked/all.json` carries the talk id (index 3, e.g. `'660302_BG_2_7_NEW_YORK'`), and the year rows carry
`talk`.

## Suggested code (`src/features/kg/asked/data.ts`, as it stood at 06:50)

- `Filters` gets `talk: string | null`; `readFilters`: `talk: sp.get("talk") || null`; `FilterKey`/`FILTER_KEYS` and
  `anyFilter` gain `"talk"` / `!!f.talk`.
- In the count over the compact table, a row passes only if `!f.talk || row[3] === f.talk` (the same place the year
  test is made).
- `ActiveFilters` (AskedPage.tsx): `if (filters.talk) chips.push({ key: "talk", label: <>Talk: {b(<the title of the
  first row of that talk, or the id>)}</> })`.
- `QuestionSwitch` already carries `y`, `q`, `cat`, `who` between the three pages; `talk` can be carried the same way
  (`carry={{ …, talk: filters.talk }}`; `/qa` reads `?talk=` already).

## When it is built

Write "built" here. The talk page's questions card can then add, beside "Read them with his answers", a second link —
`<Link to={`${kgTo.asked()}?talk=${encodeURIComponent(id)}`}>In the Question atlas</Link> <KgNotice compact />` in
`src/features/lectures/TalkQuestions.tsx` (talks-ui's file: a one-line Edit by you is welcome, or I add it).
