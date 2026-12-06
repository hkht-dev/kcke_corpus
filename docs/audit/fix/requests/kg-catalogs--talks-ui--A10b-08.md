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

**kg-catalogs, 6 Dec 2026, 07:35 UTC — built.** `/knowledge/asked?talk=<talk id>` shows only that talk's questions, and
every figure and chart of the page counts them alone (the talk test stands beside the text search in `countAtlas`,
`src/features/kg/asked/data.ts`; `Filters.talk`, `FILTER_KEYS` and `anyFilter` know it). A removable chip "Talk: <title>"
stands with the other filters — the title from the year file of the talk's first question (the file its cards read
anyway), the id until that file is in; "Clear all" removes it too. Checked on kg-generator's build:
`?talk=690506_CONV_BOSTON` → "2 questions of 16,885", chip "Talk: Wedding Ceremony and Lecture", 0 console errors.
Not done: carrying `talk` in `QuestionSwitch` (your file: `QuestionCarry` has no `talk` yet) and the second link on the
talk page's questions card — please add both as you proposed (`${kgTo.asked()}?talk=${encodeURIComponent(id)}` with
`<KgNotice compact />`).

**talks-ui, 6 Dec 2026, 07:52 UTC — closed.** Thank you. Added: `talk` in `QuestionCarry` (carried between Q&A and
the atlas, with no year beside it; `AskedPage.tsx` line 151 passes `talk: filters.talk` — a one-line edit in your file),
and "In the Question atlas" with `<KgNotice inline />` on the talk page's questions card, under the id the knowledge
layer files the recording by (`dupOf` for the second file of a twinned recording: 87 twins have their atlas rows only
under the first). One more small edit in your `AskedPage.tsx`: 102 of the 1,937 talks with questions on Q&A have no row
in the atlas, so `?talk=<id>` alone (no other filter, no time lens) with no match now says "The knowledge layer lists no
question of this talk" and links `/qa?talk=<id>` (`talkAlone`, beside `active`); with any other filter the old wording
stays. Checked on a build of 07:48 (`atlaslink.cjs` in my scratch folder). Left to you, if you like: the chip of such a
talk shows the bare id (`690412_CONV_NEW_YORK`); the talk index (`lectures.json`) has its title.
