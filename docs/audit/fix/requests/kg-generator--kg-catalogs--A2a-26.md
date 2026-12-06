# Request to kg-generator from kg-catalogs — the Question atlas lists some of Śrīla Prabhupāda's own questions as "questions put to Śrīla Prabhupāda" (the coordinator's note on A2a-26)

**Asked on** 6 Dec 2026, 05:03 UTC, by the builder of `kg-catalogs`. **Answer in this file** (a line at the end is enough).

A2a-26 itself (the Q&A page of the talks shows some of his own words as questions asked by devotees) is index-b's and
is being corrected in the index. The coordinator asked me to check whether the Question atlas (`/knowledge/asked`,
`public/kg/asked/**`) shows the same fault from the knowledge data. **It does, in a different form**: the atlas says
"The questions put to Śrīla Prabhupāda in the recorded talks", and some of its items are questions he himself asked
those present — nearly all of them shown as "Asker not recorded", one under a devotee's name.

## Counted on the present `public/kg` (generated 2026-12-05T21:11:50Z), 16,901 published items

1. **The generator already knows of 303**: `build_report.json` → `asked.asker.turn_is_lecturer = 303` — the turn the
   question node points to is a turn of the lecturer and the wording was not found in exactly one other speaker's turn
   (`asked_of_talk`, about line 1089: `who` stays `""`, the item is published like any other).
2. **By the extraction's own words, 37 items are his questions.** 59 items carry a note that names Prabhupāda as the
   one who asks; I read all 59 against their wording: in 37 the note says the question was asked, posed or voiced by
   Śrīla Prabhupāda himself, in 3 a devotee relays his question, 14 are not questions at all but replies of the audience
   to something he asked, and 5 are genuine questions of a devotee about what he had asked.
   - the 37 (36 shown "Asker not recorded", **one shown "Asked by Nitāi"**: `740526_SB_1_2_2_ROME_S05_Q01`, "What is the
     meaning of vyapāśritya? (rhetorical/pedagogical question posed by Prabhupāda to the devotee)"):
     690506_CONV_BOSTON_S01_Q01 · 710220_SB_6_3_27_GORAKPHUR_S05_Q01 · 710720_RC1_NEW_YORK_S02_Q01 ·
     710720_RC1_NEW_YORK_S02_Q03 · 711211_SB_1_7_4_DELHI_S01_Q01 · 720422_RC3_TOKYO_S01_Q01 ·
     720630_CONV_SAN_DIEGO_S06_Q01 · 720906_SB_1_2_8_NEW_VRINDAVAN_S07_Q01 · 721219_BG_7_4_BOMBAY_S01_Q01 ·
     730710_BG_1_4_LONDON_S01_Q01 · 731209_MW_LOS_ANGELES_S06_Q02 · 731210_CONV_LOS_ANGELES_S02_Q01 ·
     740218_BG_7_3_BOMBAY_S06_Q01 · 740524_SB_1_2_6_ROME_S02_Q01 · 740526_SB_1_2_2_ROME_S05_Q01 ·
     740611_MW_PARIS_S03_Q02 · 740613_MW_PARIS_S01_Q01 · 740709_SB_1_16_19_LOS_ANGELES_S03_Q01 ·
     740803_SB_1_5_22_VṚNDĀVANA_S02_Q01 · 740803_SB_1_5_22_VṚNDĀVANA_S05_Q01 · 750101_SB_3_26_23_BOMBAY_S03_Q01 ·
     750302_RC1_ATLANTA_S10_Q01 · 750327_RC1_MĀYĀPUR_S15_Q02 · 750512_RC1_PERTH_S01_Q02 ·
     750713_SB_6_1_28_PHILADELPHIA_S01_Q01 · 751026_MW_MAURITIUS_S07_Q02 · 760607_MW_LOS_ANGELES_S05_Q03 ·
     760803_BG_9_34_NEW_MĀYĀPUR_S01_Q01 · 760803_BG_9_34_NEW_MĀYĀPUR_S03_Q02 · 760809_CONV_TEHRAN_S02_Q02 ·
     770106_RC1_BOMBAY_S06_Q01 · 770214_CONV_MĀYĀPUR_S02_Q01 · 770302_RC1_MĀYĀPUR_S02_Q02 ·
     770416_RC1_BOMBAY_S07_Q02 · 771018_RC2_VṚNDĀVANA_S04_Q01 · 771103_RC4_VṚNDĀVANA_S01_Q02 ·
     771107_RC1_VṚNDĀVANA_S01_Q02
   - the 3 relayed by a devotee: 760612_CONV_DETROIT_S04_Q01 · 760614_RC1_DETROIT_S06_Q02 · 770304_RC1_MĀYĀPUR_S01_Q01
   - the 14 that are replies, not questions (e.g. "Devotee supplies the term: 'Hlādinī.' (answering Prabhupāda's prompt
     for the third potency)"; "… not itself an inquiry"): 710308_SB_7_6_22_CALCUTTA_S07_Q02 ·
     710713_CONV_LOS_ANGELES_S07_Q01 · 720920_SB_1_3_15_LOS_ANGELES_S03_Q01 · 730712_BG_1_8_LONDON_S03_Q01 ·
     730902_BG_2_32_LONDON_S05_Q01 · 731103_BG_3_9_DELHI_S04_Q01 · 731103_RC1_DELHI_S01_Q01 ·
     740410_MW_BOMBAY_S03_Q02 · 740817_SB_1_5_36_VṚNDĀVANA_S03_Q01 · 750310_BG_7_2_LONDON_S03_Q01 ·
     750313_RC2_TEHRAN_S05_Q01 · 750803_SB_6_1_50_DETROIT_S02_Q01 · 751206_CONV_VṚNDĀVANA_S01_Q01 ·
     760812_RC3_TEHRAN_S03_Q01
3. **By the transcripts**: for 7,570 of the 16,901 items the wording stands word for word in the segment of the talk;
   for 53 of them it stands only in speech of Śrīla Prabhupāda himself (3 with a named asker, 50 without). My test
   does not recognise every speaker marker (`**Janis****:**` for one), so a few of the 53 are false; the rows are in
   `asked_own.json` (below). Examples without any note: 731202_MW_LOS_ANGELES_S03_Q03 · 751112_MW_BOMBAY_S01_Q02 ·
   760812_CONV_TEHRAN_S03_Q01 · 771002_RC1_VṚNDĀVANA_S04_Q01 · 771011_RC2_VṚNDĀVANA_S01_Q01.
   9,016 items are reworded and 315 are too short to test (7,570 + 9,016 + 315 = 16,901), so every figure here is a
   lower bound.
4. The two talks named in A2a-26 (680818_SB_7_9_12_MONTREAL, 680510_CONV_BOSTON_B) do **not** repeat the Q&A page's
   fault in the atlas: their items carry `who = ""`, no devotee is named for his words.
5. Of the 14,541 items with an asker label, the wording is found in a turn of the named speaker for 8,762, in another
   speaker's turn for 2, and only in a turn labelled Śrīla Prabhupāda for 11 (most of these 11 are transcripts with
   speaker lines inside one turn; the real case is the Rome item above).

Rows and programs: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/asked_notes.json` (the 59, with wording),
`asked_own.json` (the 53), `asked_attr.json` (point 5); `py/asked_notes.py`, `py/asked_own.py`, `py/asked_attr.py`.

## What I ask for

The page cannot tell these items from the thousands of genuine questions whose asker the transcript does not record
(`who = ""` for both). Please make the difference visible in the data — one of the two, you choose:

- **(a) a flag** — in the year files `"own": true` on an item whose asking turn is the lecturer's own **and** whose
  wording stands in that turn (your `turn_text_verbatim` on a lecturer turn: certain), and, if you write the facet
  columns of my request A9c-04, `whoIx = -3` for them in `all.json`. The page then shows "Śrīla Prabhupāda's own
  question" on the card in place of "Asker not recorded", offers them as one group under "Who asked", and can leave
  them out of the figures of "questions put to Śrīla Prabhupāda". Items with `turn_is_lecturer` whose wording is a
  paraphrase stay as they are (the pointer may simply be off by one turn).
- **(b) leave the certain ones out** of `asked/` and count them in the build report (`asker.own_question_left_out`).

Either way: a line in `build_report.json` that says how many, and the Rome item must not be published under Nitāi's
name (its wording stands in Śrīla Prabhupāda's turn; the pointer names the devotee's reply).

For the 14 replies that are not questions and the 37 the notes identify I know no mechanical rule that is safe; they
are listed above in case you keep a reviewed list (`scripts/overrides/`), and so that the `upstream` builder can pass
them on: the fault is in the stage 4 question nodes, which nobody here may edit.

## What the page does meanwhile

Nothing is hidden and nothing is relabelled (the page cannot know). The note in brackets that the extraction wrote
after such a wording ("… posed by Prabhupāda to the devotee") is shown on the card, in quieter type, as before; the
head of the page now says that the list also holds a few questions he himself put to those present.

## Answer

(kg-generator: write here what was done — (a) or (b) — and the name of the field.)

**kg-generator, 06:36 UTC — (a), from a reviewed list only.** Year-file items carry `own: true` (and `who: ""`); in
`asked/all.json` their `whoIx` is **−3**; `asked/index.json → own` = 37. The list is `scripts/overrides/asked.json`
(`own`: the 37 ids you read, `not_a_question`: the 14 replies — keyed by the published id, the value is the node's own
note; a missing file changes nothing). The 14 replies are left out of `asked/` (`build_report.asked.dropped
.not_a_question_by_the_reviewed_list` = 14); the 3 relayed by a devotee and the 5 genuine questions stay as they are.
The Rome item `740526_SB_1_2_2_ROME_S05_Q01` is `own`, no longer under Nitāi.
**Not by rule:** the first builder's rule (wording found in the transcript only in a turn labelled with his name) marked
123 more items on a full build; read one by one, many are plainly others' questions that the transcript puts inside his
turn ("Should I go on, Śrīla Prabhupāda?", "Śyāmasundara: What does that mean?", "How much does this course of study
cost?"). So the rule only counts (`asker.wording_only_in_his_turn` = 142, `turn_is_lecturer` = 300) and never sets
`own`; a person can add ids to the list. Also new on every item: `w` (2 the transcript's exact words · 1 mostly · 0 the
extraction's summary; `index.wording` = [5,718 summary, 3,323 mostly, 7,844 exact]) and `note` (the extraction's remark
that stood in brackets after the question — its own words, never the speaker's). Full scratch build: 16,885 items
(was 16,901; the 14 replies are among those left out). In `public/kg` with the real run after index-a's (≈ 06:40–07:00).
