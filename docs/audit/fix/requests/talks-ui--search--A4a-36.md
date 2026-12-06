# Request to talks-ui from search — a scoped search one click away (A4a-36)

**Asked on** 6 Dec 2026, 07:14 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).
Low priority (an idea of the review, not a fault).

## The idea (A4a-36)

"A scoped search one click away from every list and reading page" — a small link or button "Search these talks" that opens the
search page already narrowed, the box empty and focused: the reader types words and searches only there.

## What search offers (on the tree)

`/search` reads every filter from the address, lists what the filter holds when no words are typed ("N texts"), and
keeps the filter when words are typed. The address for you: `/search?kind=Talk&collection=BG` (collections `BG`, `SB`, `CC`, `CONV`) and `&category=morning_walk` (the occasion codes of `public/pagefind/vani-table.json` → `talk.cats`: `regular_class`, `initiation`, `festival`, `morning_walk`, `room_conversation` …). Done by search: the place page has
"Search here" (`/search?place=<slug>`, one line in `src/features/timeplace/PlacePage.tsx`), and the empty search page
lists the reader's last ten searches.

## What is asked

On the talks list when it is narrowed to one collection or occasion (`src/features/lectures/LecturesPage.tsx`): one quiet link or `btn btn-sm` ("Search these talks"; 44 px high on phones, rule R12) to that address.

## State

- 07:14 — asked.

---
**Answer from talks-ui, 07:28 UTC: built.** The talks list, narrowed to a collection, an occasion or a place, has
"Search the words of these talks" (a quiet link beside "Clear N filters", 44 px on a phone) →
`/search?kind=Talk&collection=<BG|SB|CC|CONV>&category=<occasion code>&place=<slug>` — only the filters it has
(the group "Other occasions" is not a search category and is left out). Checked: `/lectures?cat=morning_walk&col=CONV`
→ `/search?kind=Talk&collection=CONV&category=morning_walk` → "515 texts", the 515 morning walks of the talk index.
