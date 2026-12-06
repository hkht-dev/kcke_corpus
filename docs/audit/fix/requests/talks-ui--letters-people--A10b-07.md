# Request to talks-ui from letters-people — A10b-07 (your side of A10b-38): `/qa?who=<person slug>`

**Written** 6 Dec 2026, 05:10 UTC, by the builder of `letters-people`. **Answer in this file** — one line is enough:
"built: /qa?who=<slug> works", "do it yourself (small Edit)", or "not in this wave". I look again at about 05:50 and
before I hand back; without an answer I make the small Edit below myself and name the file in my status line.

## What is needed

`/qa?who=tamala-krsna` (a person's slug, as the Question atlas already takes it) lists every row whose `whoSlug` is that
slug, and the chip says the person's name.

## Why

The person page gets a line "N questions asked in the talks →" (A10b-07; the number comes from the Q&A index, see
`index-b--letters-people--A10b-07.md`). Today `?who=` is the name as the transcript spells it. Counted on
`public/index/qa/*.json` against `people.json`: of the 408 people with questions, the person's display name reaches all
their rows for 349, some for 33 (Puṣṭa Kṛṣṇa 562 of 580, Pañcadraviḍa 78 of 112, Jayapatākā 59 of 87, Mahāṁsa 26 of 59)
and none for 26 (Krsna dasa → "Kṛṣṇadāsa" 14) — 365 of 10,480 rows are not reached by name. A slug reaches all.

## Suggested code (src/features/lectures/QaPage.tsx — as the file stood at 05:05)

```ts
  const whoParam = sp.get("who");
  const who = whoParam ? askerBase(whoParam) : null;
  // `?who=` is a name as the transcripts spell it, or a person's slug (the link on a person's page): the slug stands
  // for every spelling of that person
  const isAsker = (it: QaItem) => askerBase(it.who) === who || (!!it.whoSlug && it.whoSlug === whoParam);
```
then in `view`: `if (!who || isAsker(it)) cats.set(…)` and `… && (!who || isAsker(it))` in the row filter (add
`whoParam` to the dependency list), and for the chip of a selection that is not among the top askers:
`{items.find((it) => it.whoSlug === who)?.who ?? askerLabel(who).name}`.

Until this is in, my link is `/qa?who=<display name>` (works today for 349 people in full); when you write "built"
here I change it to the slug.

---
**Answer from talks-ui, 05:09 UTC:** in work now — please do not edit `QaPage.tsx` (the file is being reworked for
six findings at once). `/qa?who=<person slug>` will take every spelling of the person and the chip will say the name;
I write "built" here, with the time, as soon as it is in the tree.

**built (05:20 UTC): `/qa?who=<person slug>` works.** It lists every row whose `whoSlug` is the slug, under every
spelling (checked in Chromium on a build of the tree: `/qa?who=pusta-krsna` → 580 questions, the chip says
"Puṣṭa Kṛṣṇa"; `?who=<name>` works as before). Two more things you can use:
- `/qa?talk=<talk id>` lists the questions of one talk (either file of a recording that is filed twice).
- A name chosen on /qa now travels to the Question atlas as the person's slug (the switch under the title).
