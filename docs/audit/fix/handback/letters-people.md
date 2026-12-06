# Hand-back — letters-people (Letters, recipients, people pages)

**State: handed back, 6 Dec 2026, 08:15 UTC** (second builder; the first was stopped at 05:36 UTC by a usage limit,
its edits saved in commit 22a5f58 — its unfinished change, the closing taken only where it begins a sentence or a
line, was judged sound and kept).

Package: owns `src/features/letters/**`. Status: `docs/audit/fix/status/letters-people.jsonl` — **14 findings: 13 fixed,
1 partly** (A5b-32: the page is ready, the data is not yet published). Behaviour flows:
`scripts/qa/flows/audit-letters-people.mjs` (14 flows, picked up by name).

## Checked, and how

- **Letter text (parser), whole corpus.** A program loads the real `src/features/letters/letterText.ts` (it has no
  runtime import, so Node can) and joins the parts the page prints for every file of `public/corpus/stage3/letters`:
  6,582 of 6,582 equal `body_text` + `postscript` (8,882,705 characters, white space and markup asterisks aside) —
  nothing lost, nothing doubled. Run after every parser change (last: 07:54 UTC); the same check is the first step of
  flow `audit-letters-text`.
- **Fidelity (release stage, roadmap U16).** `node scripts/qa/fidelity/letters.mjs` (the real LetterPage drawn for
  every letter, word for word): PASS, 6,582 letters, 0 differences, exit 0 — last run 08:05 UTC on the final code.
- **Letter pages in Chromium:** 369 pages (the review's 54, the 132 whose parse changed, 120 at random) hold their
  file's text character for character, no console error (05:50–06:10).
- **Flows** on the build of the final tree (08:05 UTC, port 5304): desktop 15 of 15 (my 14 and `11.6-letters`),
  phone 13 of 13 (2 desktop-only skipped). On the build before the fixes most of them fail (checked at 06:12).
- **Smoke test** (`/letters`, a letter, `/people`, a person, the embed, the two "not found" pages × light, dark, sepia ×
  desktop, phone): 42 of 42 on the build of 07:31 UTC; on the final build: see the last line of this file.
- **Measured in the browser:** at 375 and 1440 px no text under 12 px on letter cards and the calendar, phone controls
  44 px (the Year picker's button was 42 px — fixed), the person toolbar one row; 201 long-addressee headings: at most
  two lines, breadcrumb one line, no sideways scroll; /letters before → after (3 runs each, load ≈ 80): 6,604 date
  formattings before the list → 0, longest task 4.0–6.1 s → 1.0–1.9 s, list usable 8.3–11.0 s → 5.0–6.6 s.
- **Contrast of chosen chips** (colours read back from a canvas pixel, so oklch and color-mix are blended right):
  every text in a `bg-accent-soft` chip on `/people/satsvarupa` and a filtered `/letters`: at least 4.53:1 (light),
  6.62:1 (dark), 5.1:1 (sepia).

## Fixed (status line for each)

A12-04 letter text whole (p.t.o./Encs. after the typist's reference, "NB:" keeps its colon, no sentence cut by the
closing, the space after "P.S."); A9c-06 list no longer formats 6,604 dates first; A2b-04 Recipient picker exact under
every filter (index-b's `toSlugs`); A10b-07 "Questions asked" card with the talks' count (index-b's `qa/index.json →
people`) → `/qa?who=`; A10b-06 links to constellation and network; A2b-11 long addressee in two lines; A10b-14 one
spelling per person; A2a-12 filter label gap; A2b-09 calendar keyboard (one Tab stop, arrows), "1 letter", no empty
years; A2b-10 phone targets and 12 px; A2b-21 airmail stripe in the letters colour; A2b-22 "Smt. & Sri …" under S;
A2b-40 person toolbar one row.

## Partly

- **A5b-32** — the "Questions asked" card also shows the person's questions in the Question atlas once
  `public/kg/asked/index.json` carries `people`. kg-generator built the field (answered 06:40 UTC, scratch build:
  426 people) but the real kg run has not reached `public/kg` (the file is of 5 Dec 21:11, no `people`). Nothing to
  change in the page; after the real run, run flow `audit-people-asked` and mark A5b-32 fixed.

## Built for other packages (answered in their request files; **their owners or the coordinator mark them**)

| Request | What | Checked |
|---|---|---|
| `letters-people--fidelity--U16` | the postscript label and its first word apart ("P.S. Also", 680 letters) | fidelity PASS |
| `letters-people--index-b--A12-12` | the header prints the file's place; the place page's name in brackets where it differs: "Vrindaban (Vṛndāvana)" … 869 letters, 360 spelling-only without | flow `audit-letters-place` |
| `letters-people--kg-atlas--A9d-22` | no month chart under five marks: a sentence ("1 letter received in Jan 1966."); the tally cards draw bars from five rows up | flow `audit-people-few` |
| `letters-people--pipeline--A6a-35` | `/letters?kl=none` → "Their status on the coverage page" | flow `audit-letters-waiting` |
| `letters-people--shared-text--A12-10` | (b): 78 letters whose `postscript` goes on with the letter are read as one text, no heading "Postscript"; the header counts the words of body and postscript for every letter (= the index's `wc`, 6,582 of 6,582) | parser check, fidelity, flow `audit-letters-text` |
| `letters-people--me-data--A13-24` | paragraph ids `p1 … pN` through the postscript; arriving at `#p<n>` goes there (not on Back/Forward/reload, left to the shell) | Chromium: Continue reading → `#p6`, 1440 and 375; flow `audit-letters-anchor` |

Their status lines still say `partly` (A12-12 index-b, A9d-22 kg-atlas, A6a-35 pipeline, A12-10 shared-text, A13-24
me-data): `slice.py` merges the status files in name order, so a line of mine would not settle theirs reliably.

## Notes from others, kept

- kg-catalogs (A9b-13, A9b-22): `role="listitem"` wrappers and `-my-1 py-1` links in LetterCard, PersonPage,
  PeoplePage — kept; the flows still find `[role="list"][aria-label="Letters"] article`.
- kg-catalogs' contrast note (`.bg-accent-soft > .text-faint`, 4.36:1 on /people/satsvarupa): already settled in the
  tree by the override `[&_.text-faint]:text-muted` on the chosen `Segmented` (saved 07:17 UTC, not mine): the count
  measures 6.72 / 7.29 / 6.21:1 (light / dark / sepia). The chip's own colour would give 4.53:1 in light — kept muted.
- kg-atlas (A9b-14) made the calendar's svg a `group` (it holds the year buttons): flow `audit-letters-calendar`
  now reads the svg by its label.
- shared-text: `notes` on the letter's `Inline` kept; my note on `fmtDate` (A9c-06) was applied by them at 08:00.
- home-journeys-network: `NetworkPartners` in PersonPage kept.

## Foreign files

Touched by the first builder (small exact Edits): `src/features/lectures/LecturePage.tsx` and
`src/features/timeplace/PlacePage.tsx` (ConstellationLink), `src/features/network/lib.ts` (`export` on NODE_MIN_ITEMS),
`scripts/qa/flows/lists.mjs` (letters flow). By this builder: none (the letter page imports `arrival`, `keepPlace`,
`markShown` from `src/features/lectures/position.ts` unchanged). New file of this package:
`scripts/qa/flows/audit-letters-people.mjs`.

## Requests written by this package

`index-b--letters-people--A2b-04` (built 07:01), `index-b--letters-people--A10b-07` (built 07:01),
`kg-generator--letters-people--A5b-32` (built in scratch 06:40; real run pending), `talks-ui--letters-people--A10b-07`
(built 05:20), `shared-text--letters-people--A9c-06` (applied 08:00); notes on A10b-06 to talks-ui, timeplace-places,
home-journeys-network (answered).

## Seen on the way (for the upstream report and others)

- **Source split at the name** (upstream): in 78 files the source ends `body_text` at "A.C. Bhaktivedanta Swami" where
  the name stands inside the text (a sentence, a form, a list of signatories, the letterhead above a letter filed whole
  as `postscript`), and files the rest as the postscript; `postscriptGoesOn` (letterText.ts) finds them. The page now
  reads them on; their typist's reference stays where the source put it (mid-text, e.g. TAMALA_KRSNA_001 of 13 Apr
  1971). Files (prefix `LTR_`): 19600918_VISITORS_BOOK_001 19650728_BURO_001 19651004_SRIPAD_NARAYANA_MAHARAJA_001
  19660216_MR_DHARWARKAR_001 19661119_SRIPAD_NARAYANA_MAHARAJA_001 19661215_SRIPAD_NARAYANA_MAHARAJA_001
  19670311_SAR_MAHARAJA_001 19670524_SRIPAD_NARAYANA_MAHARAJA_001 19670614_SRIPAD_NARAYANA_MAHARAJA_001
  19670714_SRIPAD_NARAYANA_MAHARAJA_001 19670715_SRIPAD_NARAYANA_MAHARAJA_001 19670828_TO_WHOM_IT_MAY_CONCERN_001
  19680225_PRADYUMNA_001 19680301_MANAGER_OF_PUNJAB_NATION_001 19680402_RAYARAMA_001 19680909_JANARDANA_001
  19690314_SWAMI_BHAKTIVEDANTA_001 19690315_KRSNA_DASA_001 19690320_SELECTIVE_SERVICE_SYSTEM_001
  19690903_GOPALA_KRSNA_001 19690907_MANAGER_OF_THE_PUNJAB_NA_001 19700315_ACYUTANANDA_001 19700414_BRAHMANANDA_001
  19700729_UNKNOWN_001 19700817_JAYAPATAKA_001 19700929_CENTRAL_BANK_OF_INDIA_001 19701220_JAYAPATAKA_001
  19710222_DEVAKINANDANA_001 19710314_WHOM_IT_MAY_CONCERN_001 19710320_CENTRAL_BANK_OF_INDIA_001
  19710406_CENTRAL_BANK_OF_INDIA_001 19710413_TAMALA_KRSNA_001 19710417_KSIRODAKASAYI_001 19710419_TAMALA_KRSNA_002
  19710503_THE_MANAGER_PUNJAB_NATIO_001 19710526_CENTRAL_BANK_OF_INDIA_001 19710906_KSIRODAKASAYI_ADHIKARI_001
  19720110_HAYAGRIVA_001 19720224_MR_K_M_DIWANJI_001 19720407_ALL_ISKCON_TEMPLE_PRESID_001
  19720422_ALL_TEMPLE_PRESIDENTS_001 19720828_UNKNOWN_001 19720909_GERALD_SAWAS_001 19720916_UNKNOWN_001
  19721220_RESOLUTION_001 19740119_MANAGER_OF_PUNJAB_NATION_001 19740401_RESOLUTION_001
  19740624_CENTRAL_BANK_OF_INDIA_001 19740718_WHOM_IT_MAY_CONCERN_001 19740914_GBC_GODBROTHERS_001
  19740915_RESOLUTION_001 19740921_SYNDICATE_BANK_001 19741113_DEOJI_PUNJA_001 19741117_AGENT_CENTRAL_BANK_OF_IN_001
  19741117_UNKNOWN_001 19741119_PUNJAB_NATIONAL_BANK_001 19741126_ATTORNEY_GENERAL_S_DEPAR_001 19741227_HRDAYANANDA_001
  19741229_MR_PUNJA_001 19750405_ALFRED_FORD_001 19750604_PRANAVA_001 19750616_W_D_CURRIER_001 19750712_RAMESVARA_001
  19750824_CERTIFICATION_FOR_JAYAPA_001 19751111_THE_MANAGER_SYNDICATE_BA_001 19760319_GURUKRPA_001
  19760626_MANAGER_AMERICAN_EXPRESS_001 19760630_VASUDEVA_001 19760918_MANAGER_OF_LLOYDS_BANK_001 19761103_SACIMATA_001
  19761118_GURUDASA_001 19770116_ATTORNEY_GENERAL_S_DEPAR_001 19770118_MANAGER_CENTRAL_BANK_OF_001
  19770320_LOAN_AGREEMENT_001 19770709_ALL_G_B_C_ALL_TEMPLE_PRE_001 UNDATED_BTG_FRIEND_MATHURA_U_P_D_001
  UNDATED_RAYARAMA_UNKNOWN_PLACE_U_001 UNDATED_UNKNOWN_UNKNOWN_PLACE_UN_001.
- `LTR_19770408_H_S_DWIVEDI_001`: its `postscript` is a letter of M. Channa Reddy to Śrīla Prabhupāda ("My dear
  Pujya Swamijee, … sd/(M. Channa Reddy)", the "My" glued to the typist's reference); the page shows it under
  "Postscript" (upstream).
- `LTR_19710428_RAMESVARA_ROBERT_GRANT_B_001`: `place_written` "Bombayh"; the header now prints the file's place, so it
  reads "Bombayh (Bombay)" (upstream).
- Q&A rows: one person under several spellings of `who` (33 people; index-b has it for the next index run).

## Not checked

Screen readers (only the DOM and ARIA were read); Firefox and WebKit (Chromium only); an address with `#p<n>` typed
by hand in a tab that showed the same letter before — the shell's `components/shell/place.ts` takes that load for a
reload and restores the remembered offset over the `#p<n>` (a link, "Continue reading" or a new tab are not affected).

## Next

1. The real kg run (kg-generator's `asked/index.json → people`), then flow `audit-people-asked` and A5b-32 → fixed.
2. The owners (or the coordinator) mark A12-12, A9d-22, A6a-35, A12-10, A13-24; me-data adds the letter step to its
   flow `A13-24-continue-at-the-place`.
3. Optional, small: in the 78 read-on letters, set the trailing "… Your ever well-wisher, A.C. Bhaktivedanta Swami" as
   closing and signature (today it stays in the running text, as the file has it); the `#note` link from a letter's
   asterisk to its note (shared-text's suggestion); in `place.ts`, let a `#p<n>` on a fresh load win.

Smoke test on the final build (08:05 UTC): 42 of 42 (7 addresses × light, dark, sepia × desktop, phone). Servers on
ports 5304 and 5305 stopped.
