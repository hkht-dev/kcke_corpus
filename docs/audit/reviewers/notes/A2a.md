# A2a — Talks and Q&A (`/lectures`, `/lectures/:id`, `/qa`) — notes

Reviewed commit `4274632bd` (my server, port 4903). Every finding was tried again on the newest commit `c2ee82182`
(port 4931) and carries a `recheck` field. Evidence root: `S/agents/A2a/`. Folders whose name ends in `-new`
(`cls-new`, `list-new`, `talk-new`, `qa-new`, `final-new`) and `cim/` were measured on the new build.
Release 14 (`1814c1f3c`) changed only the sign-in page and documents: tracker rows 11.5, 4.2 and 2.3 are word for
word the same in `S/docs-r14/`; the one finding it touches (A2a-10, the figure "3,854 Talks" on the sign-in page) is
marked "changed at 1814c1f3c".
Result files: `S/findings/A2a.jsonl` (32 lines: 27 findings, 5 ideas), `S/matrix/A2a.jsonl` (9 lines: my rows 11.5
and 4.2, and seven lines marked "PARTIAL LINE" for rows of other reviewers of which I checked the talk-page or Q&A
part: 2.3, 9.3, 14.8, 15.5, 6.4, 3.2, 6.2), `S/connections/A2a.jsonl` (3 routes). They are written by
`S/agents/A2a/scripts/write_results.py`.

## (a) What I checked

| What | How | Where |
|---|---|---|
| 11 addresses × 1440 / 768 / 375 px × dark / light / sepia = 99 loads (list, filtered list, six talks, unknown talk, Q&A, Q&A of 1973) | shared helper `S/tools/pw.cjs` (`matrix`): console, failed requests, sideways scroll, h1 count, unnamed controls, layout shift, small targets, small text | `matrix/*.png`, `matrix/matrix.json` |
| `/lectures`: totals, year, occasion, collection, place, "Class on", "With questions", duplicates switch, five sort orders, text search (diacritics, two words, Devanagari, 600 characters, a `<script>` string), 12 deep links, reload, Back, virtual list — 53 checks per width | `scripts/list_checks.cjs` — old build 1440; new build 1440 and 375 | `list/desktop/list_checks.json`, `list-new/{desktop,phone}/list_checks.json` |
| End key, Back from a talk opened deep in the list, "In verse order", time lens, keyboard walk, focus on a chart bar | `scripts/list_more.cjs`, `scripts/list_repeat.cjs` (both builds; again when the machine was idle) | `list/desktop/list_more.json`, `list/repeat/`, `list-new/repeat/` |
| Talk page: `#S04`, drawer by mouse / Enter / Space, focus trap and return, j / k, copy link, "Śrīla Prabhupāda only", find (key f), text size, bookmark → My Atlas, embed, neighbours, links to day / place / kind / person; Back and Forward between talks; duplicate pair, month-only and year-only dates, Kotovsky talk; an 82-character compound at 375 px; sticky bar on a phone; the longest talk | `scripts/talk_checks.cjs` (both builds) | `talk/`, `talk-new/` |
| Knowledge bar and stage 4 line on talk pages (also on second files) | `scripts/talk_kg.cjs`, `scripts/final_checks.cjs b` | `talk/KG_*.png`, `final-new/` |
| Stored reading position against a segment link | `scripts/resume.cjs`, `resume2.cjs`, `resume3.cjs` (both builds) | `final-new/resume2.json`, `resume3.json` |
| "Close in meaning" (new build): label, note, 8 items, where 8 links land, layout shift, phone, focus, talks without a transcript | `scripts/cim.cjs` | `cim/cim.json`, `cim/*.png` |
| `/qa`: totals and bars against the index, filters, search, empty state, sort, paging, More / Less, random, lens, deep links, reload, 5 cards followed into their talk and compared with the stage 3 file, keyboard | `scripts/qa_checks.cjs` (new build; 1440 px: 29 pass, 6 fail; 375 px: 30 pass, 5 fail; every failure is a finding) | `qa-new/desktop/`, `qa-new/phone/` |
| Layout shift with the moving elements named, fresh context per run | `scripts/cls.cjs`, `scripts/short_trace.cjs` | `cls/*.json` (old), `cls-new/*.json` (new) |
| The whole Q&A index (14,551 items) against the stage 3 transcripts | `scripts/qa_fidelity.py`, `qa_fidelity2.py` and later python passes | `qa_fidelity*.json`, `qa_readings_ids.json`, `qa_long_turn_ends.json`, `qa_missed_estimate.json`, `stage3_inner_marks.json` |
| Scripture references in all 3,854 transcripts with the page's own patterns | `scripts/cite_count.cjs` | `cite_count.json` |

About 30 screenshots were looked at by eye (list, filtered list, lens, verse order, chart focus, talk pages in the
three themes at three widths, duplicate and partly dated talks, knowledge bar, drawer, Q&A in three widths, the cards
that show the data faults, phone pages, the new block).

## (b) Design rules

| Rule | Result | Evidence |
|---|---|---|
| R1 width | pass | `<Page wide>` on list, talk and Q&A; the new build's loading states are wide too. Only "Talk not found" is a narrow `<Page>`. |
| R2 colour | pass | Chart fills are exactly the six variables of `TALK_KIND_COLOR` (`list_checks.json`); the same dots on occasion chips, rows, Q&A card stripes and kind chips. People chips are grey, Śrīla Prabhupāda's the accent. |
| R3 / R4 headings and labels | pass | One h1 on each of the 99 loads; h1 "Talks" = menu label; "Lectures" only in the eyebrow. `/qa`: menu "Q&A" ≠ h1 (finding A2a-18). |
| R5 cards | pass | Q&A cards `.card p-5`, featured `p-6`; side cards `RailCard`. |
| R6 buttons | pass | One primary per view ("Random question"; "Continue from there" only in the resume banner). |
| R7 selected state | pass | Chips `CHIP_ON`, year bar and "All years" in the tab look, `aria-pressed` everywhere, switch with `role="switch"`. |
| R8 AI notice | partly | The opened knowledge panel carries "AI-extracted, pending review"; the closed bar under the transcript does not (A2a-31). "Close in meaning" is a statistical ranking and says so. |
| R9 measure | pass | Transcript in a 44 rem column, serif; Q&A questions in the reading face at 17 px. |
| R10 stat tiles | n.a. | No stat tiles; the count line is `Tally`. |
| R11 charts | pass | "When he spoke": title, unit, legend, linear scale, table alternative, bars as buttons. "Questions per year": title, numbers on the bars; no word that the early years are incomplete (A2a-16). |
| R12 phones | partly | Filter chips, selects, sticky bar, More / Less, "Read in context" are 44 px; `/qa` year bars 22 px wide, legend chips 23 px, breadcrumbs 20 px; chart ticks 9–10 px (A2a-32). |

## (c) Accessibility

- Good: one h1; the list has `role="list"` with a name; the chart has a table alternative and its bars are buttons
  with full labels, a visible focus frame, Enter and Space; chips carry `aria-pressed`; the count line is a polite
  live region; references are `role="button"` and open the verse drawer with Enter and Space; the drawer is a
  dialog that keeps the focus inside and returns it on Esc; find-in-talk announces "2 of 41"; no unnamed control
  and no unlabelled field on 99 loads; no sideways scroll at 375 px, also with an 82-character compound.
- Faults: the sort menus (and the place menu) show no keyboard focus, the Save button only a faint tint (A2a-30);
  74 Tab presses before the first talk on the new build, 63 after "Skip to content" (A2a-11); small targets and small chart text on phones (A2a-32).
- Not tested: a screen reader, forced colours, 200 % zoom.

## (d) Figures measured

- Index: 3,854 files, 149 second files of a recording, 3,705 recordings. The Talks page counts recordings; all its
  figures agree with the index (kinds: Class 2,202 · Room conversation 727 · Morning walk 515 · Initiation 95 ·
  Arrival address 58 · Interview 51 · Festival 33 · University talk 23 · Ceremony 1; years 120 / 47 / 156 / 146 / 86 /
  232 / 409 / 412 / 442 / 564 / 703 / 388; 12,230,662 words; 89 places; 1,735 with questions; 1,488 with a verse).
  The brief's "3,854 talks" is the file count, which the home page and the sign-in page show.
- Partly dated talks: 4 files, shown as "July 1974 · day not recorded", "February 1972 · day not recorded",
  "1966 · month and day not recorded" — never "undated". Duplicates: marked on both pages of a pair and behind the
  switch "Show duplicate recordings (149)".
- Layout shift (CLS), old → new build: talk 660219 at 375 px 0.003 → 0.000 (HANDOFF's 0.59 is repaired); at 768 px
  0.47 → 0.000; short talk at 375 px 0.24 → 0.000, at 1440 px 0.21 → 0.129; unknown talk 0.21–0.39 → the same;
  `/lectures` 0.59–1.25 → 0.000; `/qa` 1.06 (375), 1.6 (768), 0.29–0.88 (1440) → 0.001, 0.36, 0.27.
  "Close in meaning" arriving: 0.000 on 7 loads.
- Back from a talk opened deep in the list: 0 of 9 right on the old build, 0 of 4 on the new; right with reduced motion.
- Segment link with a stored reading position, full page load: wrong on 7 of 9 loads (old), 9 of 9 (new).
- Transcript references: 40,002 links (7,166 chips + 32,836 in text) in 3,854 talks; 46 in the Surat talk (as the tracker says).
- Q&A: 14,551 index items = 14,549 shown + 2 named as left out; from 1,735 recordings. Questions: 13,768 equal their
  turn, the rest are a beginning, an end or a piece of it. Answers: 13,381 equal the following turn, 1,088 cut at
  700 characters. 178 answers hold another speaker's label; 1,019 end with a stray title; 43 readings of the
  translation; about 2,129 exchanges of 313 early files are missing; search "soul" 446 = index; "krsna" = "Kṛṣṇa" = 4,659.
- Longest talk (20,848 words): ready in 2.2 s on an idle machine, 6,862 nodes, 36 segments.

## (e) Not checked, and why

- The live site (not needed for this area), signed-in states, other browsers than Chromium, real touch devices,
  screen readers, offline reading.
- Every interactive state in light and sepia by eye (the three themes were seen on first paint only).
- Whether each of the 687 "Class" conversations is a class or not (judged by title only).
- The person pages, day and place pages beyond "the link opens the right page" (other agents' areas).
- The meaning index behind "Close in meaning" and the page `/meaning` (only what the block shows on 6 talks, 7 loads).
- Audio: the data has none.
- The release 14 copy behind the lock (port 4874): not opened; release 14 changed nothing on talk or Q&A pages.
- Speed as time: I measured layout shift, not loading times (one figure for the longest talk, taken on an idle
  machine); for times use `S/shared/perf/quiet_new.json`.
- Tablet width (768 px) was covered by the 99 first-paint loads and the layout-shift runs, not by the behaviour
  scripts (those ran at 1440 and 375 px).

## (f) Five upgrade ideas (also in the findings file as `idea`)

1. One parser for talk page and Q&A generator: about 2,100 early exchanges gained, Ś-names recognised, stray titles
   and readings gone (A2a-21).
2. "Questions in this talk" in the side column of a talk, linking to the segments and back to `/qa` (A2a-22).
3. Verse order as a study index with headings per book and chapter; one history step per filter (A2a-23).
4. One doorway for the three question pages with a line on each and the reason for the two totals (A2a-24).
5. Kind of talk from the title where the source gives only its default: about 220 recordings leave "Class" (A2a-25).

## For the orchestrator

- Under the brief's rule "attributed wrongly", A2a-13 (178 answers that contain another speaker's words under the
  label "Śrīla Prabhupāda") and A2a-26 (his own words shown as a devotee's question, about 30 cards) could be rated
  critical; I rated them high because the words are exact and the share of cards is small. Please decide.
- A2a-01 and A2a-29 contradict statements of the new tracker row 11.5 ("Back from a talk returns to the same place
  in the list", "#S12 lands on part 12"); both need normal motion settings, the second a stored position and a
  cold code cache. They are worth one independent run.
