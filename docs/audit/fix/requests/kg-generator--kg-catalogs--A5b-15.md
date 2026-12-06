# Request to kg-generator from kg-catalogs — A5b-15 (low): the cast of the stories catalogue — ids where names should be, names cut in the middle, one person under several names

**Asked on** 6 Dec 2026, 05:04 UTC, by the builder of `kg-catalogs`. **Answer in this file** (a line at the end is enough).

## Counted on the present `public/kg/catalog/stories` (generated 2026-12-05T21:11:50Z)

7,887 stories (after the one repeat of A5b-02), 20,259 cast mentions (`extra`), 4,942 different names after folding
case and diacritics (`py/cast.py`, `py/cast_merge.py`, list in `cast_tally.json`, all in
`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/`).

1. **Machine ids instead of names: 119 different (102 `Concept_…`, 17 `Person_…`), 176 mentions** — e.g.
   `Concept_Vyasadeva` (13 stories), `Concept_Narada` (6), `Concept_Krishna` (5), `Concept_CaitanyaMahaprabhu` (5).
   The reader sees "Concept_Vyasadeva" on the card and in the list of names.
2. **Names cut in the middle: 123 different spellings, 174 mentions** end in "…" — the cut at 40 characters
   (`strs(x.get("characters_or_persons"), 40, 6)`, `scripts/build_kg.py` line 761) falls inside a name or a
   description: "Bhaktisiddhānta Sarasvatī (Guru…" (14 stories), "Bhaktisiddhānta Sarasvatī Gosvāmī…" (11),
   "Supreme Personality of Godhead (Lord…" (4).
3. **One person under several names.** Folding only a leading honorific (Śrī, Śrīla, Śrīmatī, Śrīman, Lord) and the
   order of "Mahārāja" joins 118 names into 97 groups (4,942 → 4,824), among them
   Caitanya Mahāprabhu 1,357 stories (Śrī Caitanya Mahāprabhu 1,030 + Caitanya Mahāprabhu 185 + Lord Caitanya
   Mahāprabhu 101 + Lord Śrī Caitanya Mahāprabhu 41), Kṛṣṇa 1,404, Brahmā 216, Rūpa Gosvāmī 156.

## What the page does now (`xkey`, `xlabel`, `tallyExtra` in `src/features/kg/catalogs/lib.ts`)

*(Brought up to date 6 Dec 2026, 06:25 UTC, by the second builder of kg-catalogs: the folding was widened after this
request was first written. Counted with a port of the page's rules, `py/cast_fold.py stories` in the scratch folder
named above.)*

- point 3: the page groups names under one key when they differ only by a leading title of respect (Śrī, Śrīla,
  Śrīmatī, Śrīmān, Lord), by the place of "Mahārāja" ("Mahārāja Parīkṣit" = "Parīkṣit Mahārāja"), by the older
  spellings "Krishna", "Chaitanya", "Goswami", or by diacritics; "Lord Caitanya" is Caitanya Mahāprabhu; the spellings
  of Śrīla Prabhupāda are one. Each group shows the spelling used most often. Result on the stories: 4,942 names →
  4,717; Caitanya Mahāprabhu 1,435 stories (11 spellings: Śrī Caitanya Mahāprabhu 1,030, Caitanya Mahāprabhu 185,
  Lord Caitanya Mahāprabhu 101, Lord Caitanya 52, …), Kṛṣṇa 1,422, Mahārāja Parīkṣit 253, Rūpa Gosvāmī 163.
  It cannot do more from the spelling alone, and two cases remain wrong in the way the review describes:
  - **one person, two names**: "Nārada Muni" (136 stories) and "Nārada" (81) are two chips; so are
    "Nṛsiṁhadeva" / "Nṛsiṁha-deva" and others of that kind;
  - **two persons, one name**: "Vasudeva" (Kṛṣṇa's father, about 100 stories) and "Vāsudeva" / "Lord Vāsudeva" (Kṛṣṇa,
    7) fold to one key, since diacritics are folded; likewise the several persons called Bharata, Hayagrīva the
    disciple and Lord Hayagrīva, Mukunda Datta and Mukunda the disciple.
- point 1: a node id is shown as the name it stands for — the concept's label from `concepts/search.json` on the card
  when the concept is there, otherwise its words ("Concept_Vyasadeva" → "Vyasadeva", without diacritics) — and it joins
  the group of that name (Vyāsadeva: 90 + 13 ids + …).
- point 2: shown as it is.

## What I ask for

In the worker that fills `extra` of a story (the cast):

1. **Write the label, not the id**: when a cast member is a node id (`Concept_…`, `Person_…`, any `^[A-Z][a-z]+_`),
   take the node's label; if there is none, leave the member out and count it (`skip:cast_id_without_label`).
2. **Never cut a name**: if a cast member is longer than the cap of 40, keep it whole when it is a name (no sentence
   punctuation, up to about 90 characters), otherwise leave it out — a description is not a cast member.
3. If the extraction links a cast member to a concept node, **write that id beside the name** (a parallel list
   `extraIds`, same length as `extra`, `null` where there is no link): the page then joins people on the id instead
   of on the spelling, which is the only safe join (Vāsudeva / Vasudeva, the several Bharatas). If the stage 4 files
   do not carry such a link, say so here — the page keeps the honorific fold and nothing more.

`scripts/kg/validate_kg.py`: an error when a cast member matches `^[A-Z][A-Za-z]+_[A-Za-z0-9_]+$` or ends in "…".

## Answer

(kg-generator: write here what was done.)
