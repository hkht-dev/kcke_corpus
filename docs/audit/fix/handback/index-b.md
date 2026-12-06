# index-b — hand-back

Package: index generator — talks, Q&A, letters, people, graph (`scripts/build_index.py` those parts; `scripts/build_graph.py`).
Builder 2 (took over at 05:49 UTC from builder 1, stopped 05:36 UTC by a usage limit; its edits are in commit 22a5f58).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/index-b` — private copy `build_index.py`; outputs `out0` (before
the build), `out3` (talk rules), `out4` (all of index-b's changes), `out5` (the real file of 06:26 merged with them:
its `lectures.json`, `letters.json`, `people*`, `qa/`, `xref/` byte-identical to `out4`), `g5` (`build_graph.py` on
`out5`); checks in `b2/`: `qa_vs_page.mjs` (every Q&A row against the talk page's own `parseTalk`, bundled from
`src/features/lectures/lib.ts`), `qa_isq.mjs` (rows the Q&A page would leave out), `verify_qa.py` (the findings'
examples), `post_run.py` (per year, citations, kinds, letters, people, graph), `check_toslugs.py` (letters-people's
check of A2b-04), `cmp_shares.py` + `page_shares.mjs` (words under each speaker, index against page), `slugmap.py`
(published people addresses kept or moved), `moved.py` (gone addresses and the same person's page now),
`marks_after.py` (the status lines of the checked findings).

## State — 07:03 UTC: done

- All 30 findings marked: **fixed 10, partly 6, deferred 10, upstream 2, needs-owner 2**.
- `public/index` holds index-b's changes since index-a's real run (index 06:51–06:58, graph 06:58; "run done" 07:00).
  Every check below was run again on `public/index` and gives the scratch figures; the only difference from the
  scratch build is intended (the 10 "Professor X" addresses kept, 06:31). `kg`, `sem`, `kgcensus`, `kgdoc` are rebuilt
  by their builders after it; `search` stays stale for its builder (index-a stopped it: 7 GB on a shared machine).
- **Do not edit `scripts/build_index.py` while kg or sem runs** (their keys include its code; index-a, 07:00).

## What was done

- Builder 1's last change (talk turns read from `segments[].text` by the transcript's own marks; text references
  `seg_cites`; old helpers removed) was complete and sound; kept.
- Ported into the real `scripts/build_index.py` 06:27–06:31 as complete Edits (compiles after each; index-a's parts
  untouched): the talk page's remaining speaker rules in the talk reader; kinds for conversation files with the
  default kind; postscripts in letter word counts; recipients split by known names and cut lists completed from the
  address; talks per person counted as recordings; role words are no person; speaker addresses kept as published;
  one alias (Kīrtanānanda Mahārāja).
- Real run: made by index-a at 06:44 (`requests/index-a--index-b--real-run.md`), index then graph; kg-generator and sem
  rebuild `kg`/`sem` after it. `scripts/build_graph.py` needed no change (run on the new index: related verses
  613 → 1,045, network 494 → 523 people, 2,145 → 2,459 links).
- No change was made to the real file after 06:31; nothing of index-b waits in a private copy.

## Checks (on `public/index` after the real run of 06:58; the same figures as the scratch build)

- Q&A: 15,661 rows (before 14,551); **all 15,661 stand on the talk page exactly as in the index** (question in a turn
  of the named speaker, answer in his next turn), checked with `parseTalk` of `lib.ts` as of 06:48 — talks-text took
  over the one damaged mark the page had missed (`De**votees: **`, 710802_SB_6_1_16_NEW_YORK). The Q&A page's own test
  leaves out 0 rows (before 2): `manifest.counts.qa` = the page's count. `qa/index.json → people` = rows per `whoSlug`
  (440 people).
- Words under Śrīla Prabhupāda over all 3,854 talks: index 9,827,936, page 9,827,740; others 2,452,272 / 2,452,442;
  without a mark 87,376 / 87,378 — 11 talks differ, by at most 12 words (before the build 115 talks differed).
- The findings' examples: Jagadīśa "jaya jagadīśa hare" as a question 1 → 0; Brahmānanda's "pinch" lecture 1 → 0;
  purport ends 2 → 0; answers holding a "Ś…:" speaker mark 176 → 0; askers beginning with Ś 0 → 388; answers ending
  in a stray "Dr."/"Mr." 1,019 → 0; asker "Dr. Patel" 434 ("Patel" 476 → 0); questions opening with
  Translation/Purport 16 → 8, all 8 real questions ("Translation?" — "Yes.").
- Q&A per year 1966 2 → 72, 1967 1 → 128, 1968 91 → 780, 1969 30 → 554, 1970 17 → 197 (670405_CONV_SAN_FRANCISCO 1 → 65).
- Citations from talk texts: xref entries 23,120 → 51,323; talk–Gītā pairs 970 → 19,094; Bg. 2.13 in 24 → 585 talks,
  Bg. 18.66 24 → 927; `stats.json` most cited Bg. 18.66 (1,409), flows class → BG 3,950 → 17,387.
- Kinds: 276 conversation-collection files with the default "regular_class" get the kind of their twin, title or file
  code (`build_report.json → lectures.categoryRepaired`); every kind used has a label in `CAT_LABEL` (`src/lib/refs.ts`).
- Letters: 1,270 count their postscript (LTR_19690314_SWAMI_BHAKTIVEDANTA_001 19 → 1,468 words); 315 carry `toSlugs`;
  for every person the letters naming them equal `people/<slug>.json → letterIds` (0 of 2,308 differ).
- People: 2,308 pages (before 2,316). Published addresses: 2,225 of 2,316 kept. Of the 91 gone, 65 were no person
  (roles such as "Banker", "Caller", "Passer-by"; misspellings "Prahupada"; recipient lists now split into their
  people) and 26 are the same person under another address — 12 lists or joint lines, now under the people they name; 14
  single people whose name the transcript now gives with a title or initial (`ghosh` → `dr-ghosh`, `puja` → `g-puja`,
  `saher` → `p-j-saher`, `deshimaru` → `m-deshimaru`, `lallier`, `mesman`, `morrel`, `roche-dieu`, `roost` → `m-…`,
  `peritier` → `mlle-peritier`, `hennis` → `c-hennis`, `kunja-behari` → `kunjabehari`, `dr-copeland` → `copeland`,
  `dr-kapoor` → `kapoor`). A speaker page keeps the address published before the text reading where the title is
  abbreviated (30 kept: `wolfe`, `gopal`, `olivier` …); "Professor X" keeps `professor-x` (10).

## Findings

| ID | status | what |
|---|---|---|
| A2a-26 | fixed | Q&A from the text's own speaker marks by the talk page's rules; his words are no one's question |
| A4b-10 | fixed | references written in the transcripts merged into xref/stats: Bg. 2.13 24 → 585 talks |
| A2a-13 | fixed | every bold mark is a change of speaker; "Ś…" speakers 0 → 388 askers |
| A2a-14 | fixed | readings (Translation/Purport/Synonyms) never a question |
| A2a-15 | fixed | titles stay with the name ("Dr. Patel"); no stray "Dr." |
| A2a-16 | fixed | early years: 1966 2 → 72, 1967 1 → 128 questions |
| A10c-14 | fixed | index holds only questions: home tile = /qa (15,661) |
| A2b-24 | fixed | postscripts counted (1,270 letters) |
| A2a-21 | fixed | idea built: Q&A from the page's own turn reading |
| A2a-25 | fixed | idea built: kind from twin, title or file code (276 files) |
| A2a-08 | partly | 276 of 687 repaired; 45 non-lecture titles left (below) |
| A10b-34 | partly | lists of known people split (joint entries 72 → 47); couples and unknown names left |
| A2b-14 | partly | joint addresses split; no kind (person/group/office/unknown) yet |
| A2b-33 | partly | `toSlugs` built; filter and "written to together" tie not built |
| A10c-13 | partly | people count recordings; figures.json has both; home and About asked |
| A12-12 | partly | index keeps normalised place; talk header built by talks-ui (06:54); letter header asked of letters-people |
| A2b-25 | upstream | 242-character cut; on 8 of the 9 cut lists the known names are read on from the address |
| A10c-21 | upstream | exact lists in the status line (UPSTREAM_REPORT 6.6 points there) |
| A10b-24 | needs-owner | may a letter page show where it was sent (town and country only)? |
| A2b-37 | needs-owner | same decision |
| A10b-10, A10b-23 | deferred | paragraph of the citing passage for book/letter/purport entries + page anchors |
| A2a-09 | deferred | 35 raw titles (15 + 20 Hindi placeholders); rules below |
| A2b-13, A2b-32 | deferred | reviewed alias table (`scripts/overrides/people_aliases.json`) |
| A1b-20, A10b-13, A2b-34, A2b-35, A9c-20 | deferred | ideas, plans in the status lines |

## Requests

Answered (built; checked on the index): `index-b--letters-people--A2b-04` (`letters.json → toSlugs`; their check: 0 of
2,308 people differ), `index-b--letters-people--A10b-07` (`qa/index.json → people`), `index-b--home-journeys-network--A3b-03`
(an UNKNOWN file is never the first of a recording; 6 → 0). Sent: `talks-ui--index-b--A12-12` (answered 06:54: built),
`letters-people--index-b--A12-12` (print the file's place in the header; open), `home-journeys-network--index-b--A10c-13`,
`provenance--index-b--A10c-13` (show `figures.talks`, recordings, under "Talks"; open), `talks-text--index-b--speaker-marks`
(the index follows `parseTalk`; answered 06:56: the damaged mark taken over, three more `clean()` changes — item 6 below).

## Left — for the coordinator

1. **Not made today on purpose** (a second index run would make `kg` and `sem` stale again): generator changes in
   index-b's parts for the next index run that is due anyway —
   - A2a-09 titles: restore "Lecture BG 02.07-11 - New York", "Lecture CC Adi 03.87-88", "Lecture SB 05.05.01 (Hindi)",
     "Arrival Lecture BG 02.44 - Honolulu" like the other 5,272; the first file of a recording takes its twin's restored
     title (660302_BG_2_7_NEW_YORK, 710319_CONV_BOMBAY, 721009_BG_2_44_HONOLULU); the placeholder "Lecture --
     [Hindi--final proofreading pending]" (20) shown as "Lecture in Hindi (not yet transcribed)".
   - A2a-08, the 45 files left: walk → morning walk (750801_CONV_NEW_ORLEANS, 760804_CONV_NEW_MĀYĀPUR); car ride, tour,
     visit, inspection, procession, parikramā, vigil, "Talk", "… Speak", "GBC Meets" → conversation (751013_CONV_DURBAN,
     760720_CONV_NEW_YORK, 721006_CONV_BERKELEY_B, 711128_CONV_VRINDAVAN, 711129_CONV_VRINDAVAN_B,
     760622_CONV_NEW_VRINDAVAN_B, 760624_CONV_NEW_VRINDAVAN, 760626_CONV_NEW_VRINDAVAN_B, 770626_CONV_VṚNDĀVANA,
     771010_CONV_VṚNDĀVANA, 771115_CONV_VṚNDĀVANA, 770527_CONV_VṚNDĀVANA, 770528_CONV_VṚNDĀVANA_B, 680313_CONV_SAN_FRANCISCO,
     690120_CONV_LOS_ANGELES, 720926_CONV_LOS_ANGELES_B, 720929_CONV_LOS_ANGELES, 690409_CONV_NEW_YORK,
     770528_CONV_VṚNDĀVANA); dictation → conversation (720622_CONV_LOS_ANGELES, 760913_CONV_VṚNDĀVANA,
     681222_CONV_LOS_ANGELES, 681226_CONV_LOS_ANGELES_B); "Answers to a Questionnaire" → interview
     (760629/760630/760701_CONV_NEW_VRINDAVAN); "Engagement" → public lecture (710213_CONV_GORAKPHUR,
     710808_CONV_LONDON, 710918_CONV_NAIROBI, 760619_CONV_TORONTO); "Temple Opening" → ceremony (690509_CONV_COLOMBUS);
     "Nṛsiṁha-caturdaśī" → festival (740505_CONV_BOMBAY); songs and chanting (700704_CONV_SAN_FRANCISCO,
     720402_CONV_SYDNEY_B, 720923_CONV_LOS_ANGELES, 720925_CONV_LOS_ANGELES, 731209/731214/731217_CONV_LOS_ANGELES),
     the Caitanya plays (670405_CONV_SAN_FRANCISCO, 690804_CONV_LOS_ANGELES), a reading (710702_CONV_LOS_ANGELES) and
     730723_CONV_LONDON ("Presentation Excerpt") need a kind the source does not have — a reviewed decision.
   - A10b-34/A2b-25: lists of "Title Name, Title Name" ("Mr. Kimmel, Mrs. Kimmel"); in a list cut by "..." drop the cut
     last name ("Dhru...", "Yoga...") so that the rest is read as a plain list — today only names known elsewhere are
     linked there (LTR_19710612_MUKUNDA_NARA_NARAYANA_JE_001: 14 of 23; JANAKI 19 of 22; PRESS 23 of 25), and
     LTR_19760324_NALINIKANTA_ROY_PANCHU_G_001 stays whole; in a cut list continued in the address as "Name (legal
     name), …" take the names before the brackets (LTR_19710428_RAMESVARA_ROBERT_GRANT_B_001: Santanandi, Vikramini,
     Riktananda).
   - One `who` per `whoSlug` in the Q&A rows (the person's page name; 33 people stand under two or three spellings —
     letters-people, A10b-07).
2. `docs/FEATURE_TRACKER.md` 4.2 says "19 answers may still contain a speaker label the parser does not know": no
   longer true (0); the tracker is not index-b's file.
3. The owner: A10b-24 / A2b-37 — may a letter page say where the letter was sent (town and country only)?
4. `scripts/build_kg.py` imports `label_kind` and `clean_label` from `scripts/build_index.py` (kg-generator, 06:25):
   whoever edits the talk reader keeps those two names.
5. Speaker rules live in two places (`parseTalk` in `lib.ts`, `talk_turns` in `build_index.py`); `b2/qa_vs_page.mjs`
   and `b2/cmp_shares.py` in the scratch folder are the checks that they agree (bundle the page parser again first:
   `node b2/bundle.mjs`).
6. For `_MARK_REPAIR` at the next index run, talks-text's `clean()` changes of 06:56: `<br>` with the line break after it
   is one line break (`<br\s*/?>[ \t]*\n?` → `\n`; today `<br>\n` makes a new paragraph — 20 passages of Hindi talks);
   colour tags dropped, words kept (`</?(span|font|p|div|i|b|u|em|strong|sup|sub|small)\b[^<>\n]{0,200}>` → "");
   the wiki's switches (`__[A-Z]{3,}__` → ""). Who speaks is the same either way today (none of the 11 talks where
   index and page differ, by at most 12 words each, holds such markup); it keeps the paragraphs alike.
7. Addresses of 14 speakers moved because the transcript now gives a title or initial (list under "Checks"). At the next
   index run: for a speaker with no letters, also leave initials and French titles ("M.", "Mlle", "C.", "G.", "P. J.")
   out of the address, as abbreviated titles already are — or name them in `PERSON_SLUG`.
8. `search` (`public/pagefind`) is stale since the new index; index-a stopped its rebuild (7 GB on a shared machine) —
   for the search builder.
