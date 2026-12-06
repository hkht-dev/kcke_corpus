# Index notes — measured on the current mirror

Source: `zelarhq/kkce-kg-poc`, `data/stage3` last touched by commit `b25a86038f61` (2026-12-05). Numbers below come
from `public/index/build_report.json`, which is rewritten by every build.

## Sizes

* Mirror: 32,705 files, 675 MB (verses 20,301 · lectures 3,854 · letters 6,582 · prose chapters 402 · songs 1,566;
  the songs are indexed by `build_songs.py`, `build_index.py` only lists and checksums them).
* `build_index.py` writes 2,736 files, **35.3 MB**. Largest: `SHA256SUMS.txt` 3.3 MB, `letters.json` 2.1 MB,
  `qa/1976.json` 1.7 MB, `qa/1975.json` 1.5 MB, `dict/s.json` 1.3 MB, `dict/a.json` 1.2 MB, `lectures.json` 1.0 MB.
  By group: dict 9.1 MB · verses 8.5 MB · qa 6.4 MB · slokas 1.3 MB · files 1.1 MB · people 1.0 MB · xref 0.8 MB.
  (`public/index` as a whole is 88 MB with the folders of the other builders — `sem/` 39.8 MB and `stage4/` 11.5 MB
  the largest; measured 6 Dec 2026.)
* Build time: about 16 s on 4 cores. Words: 19.34 M (lectures 12.70 M, verses 3.75 M, letters 1.83 M, books 1.05 M).

## Contract additions (optional fields, absent when not applicable)

| Where | Field | Meaning |
| --- | --- | --- |
| `LectureStub`, `LetterStub` | `dp?: string` | partial date, `"YYYY"` or `"YYYY-MM"`, only when `d` is `null` and the source gives a year (and month): `1949-00-00` → `"1949"`, `1972-02-00` → `"1972-02"`. 4 talks, 10 letters. |
| `LectureStub` | `tv?: string[]` | topic verses: the upstream `lecture_topic_refs` resolved to verse ids, in source order; always a subset of `refs`. 1,496 talks. |
| `LectureStub` | `dupOf?: string` | this file is another transcription or a second filing of the recording `dupOf` (a lecture id that itself has no `dupOf`). 149 talks. |
| `Stay` | `days: number` | number of days of the stay that have at least one record (`n` stays the number of records). |
| `Stats.quality` | `partialDates`, `duplicateRecordings` | 14 and 149. |

Changed meaning: `LectureStub.qa` is now `true` only when at least one Q&A item was extracted from the file
(1,818 talks; the upstream flag `has_audience_qa` was true for 3,510). `stats.byYear`, `places[].byYear`, the year
nodes of `stats.atlas` and the year shards of `qa/` count items with a partial date under their year; `days.json`,
`journey.json`, `places[].first/last` use full dates only. `lectures.json` and `letters.json` are sorted by
`d ?? dp ?? "9999"`, then id — a partial date sorts at the start of its year or month.

## Contract deviations and clarifications

* **Verse ids are the real file stems**, which are not uniformly zero-padded: `BG_2_13` (not `BG_02_13`),
  `SB_1_02_006`, `CC_MADHYA_20_108`, `ISO_02`, `NOI_05`. Consequently division keys are `BG_2`, `SB_1_02`,
  `CC_ADI_01` and xref shards are `BG, ISO, NOI, SB_1 … SB_10, CC_ADI, CC_MADHYA, CC_ANTYA` (exactly what
  `divisionKey()` / `xrefShard()` return for real ids). Only cantos 1–10 (up to 10.13) exist in stage 3.
* `stats.flows[].to` uses the same names (`SB`, `SB_1` … `SB_10`, `CC`, `CC_ADI` …): both the book-level and the
  canto/līlā-level flows are present, so filter by whether `to` contains `_`. `from` has one extra value, `purport`
  (verse purports citing other verses), besides lecture categories, `letter` and `book`.
* `QaItem.id` is the turn id (unique). Turn ids are named after the recording's internal id, which can differ from the
  file stem in `lec`; always open the lecture through `lec` + `seg`. For a talk with a partial date `QaItem.d` is
  `null` and the item is in the shard of its year.
* `LetterStub.to` is the recipient string as written; `toSlug` is the first person when a letter has several
  recipients (each of them gets the letter on their own page, so 163 people are referenced by no `toSlug`).
* `xref` kind `B` uses the chapter file stem; look up its book `code` in `books.json` (the stem prefix is not
  always the folder: `BG_INTRO_SP` lives in `BG_FRONT_MATTER`).
* No talk has `cat: "unknown"` any more: the 5 talks without `lecture_category_type` get the category of their
  duplicate recording when there is one, otherwise one derived from the title ("Arrival Lecture …" →
  `arrival_address`, "Lecture BG …" → `regular_class`); the list is in `build_report.json → lectures.categoryInferred`.
  Titles that are raw file names lose the date prefix and `.txt` ("730221b - Lecture BG 02.09-13 - Auckland.txt").
* Extra files outside the contract: `build_report.json`, `files.json`, `files/*.json`, `SHA256SUMS.txt`,
  `changelog_stage4.json` (written by the sync), `build_state.json` (written by `build_all.py`).

## References

Structured lecture references (`verse_refs` ∪ `segment_discussed_refs` per segment, plus `lecture_topic_refs` ∪
`detected_cited_refs`, recorded with segment `null` only when no segment of that lecture carries the verse):

| | occurrences |
| --- | --- |
| resolved to a verse file | 26,517 |
| unresolved (94 distinct ids) | 3,083 — verses that stage 3 does not contain: SB 10.14 onwards and cantos 11–12 (e.g. `SB_10_84_13` ×497, `SB_12_13_1` ×226, `SB_11_3_21` ×201) |
| malformed | 8 (`SB_6_30`, `SB_1_2`, `SB_2_1`, `CC_17_186`) |
| other scriptures, ignored | 2,554 (`VEDĀNTA_SŪTRA` 583, `BRAHMA_SAṀHITĀ` 426, `KAṬHA_UPANIṢAD` 391, `MAHĀBHĀRATA` 322, `VIṢṆU_PURĀṆA` 236, …, `BRS_*`, `NOD_*`) |

Citations detected in running text (wiki links such as `[[bg/2/13|…]]`, `Bg. 2.13`, `Bhagavad-gītā (2.13)`, `SB 1.2.6`,
`Bhāg. 1.2.6`, `Śrīmad-Bhāgavatam 1.2.6`, `Cc. Madhya 20.108`, `Īśo mantra 1`, and spelled-out forms like
"Tenth Canto, 33rd Chapter, 20th verse"; ranges up to 30 verses are expanded):

| kind | resolved | unresolved |
| --- | --- | --- |
| letters (T) | 248 | 9 |
| prose chapters (B) | 829 | 58 |
| verse purports (V) | 4,072 | 471 |

Unresolved text citations are again almost all SB 10.14+/11/12, plus a few typos in the source (`Bg. 9.59`).
Result: **23,120 xref entries on 1,687 verses** (L 17,752 · V 4,279 · B 841 · T 248). A purport citing its own verse
is not counted. `cites` everywhere = number of xref entries of that verse. Both files of a duplicate recording keep
their xref entries.

## Dates

* Partial dates: 4 talks (`1966-00-00`, `1972-02-00`, `1974-07-00` ×2) and 10 letters (`1949-00-00` …): `d` is
  `null`, `dp` holds the known part. A date with an impossible day would get `dp: "YYYY-MM"` the same way.
* Undated letters: 60 (50 without any date + those 10). Year range of fully dated material: 1947–1977.

## Places and journey

* About 290 raw strings (111 distinct in lectures, 183 in letters) → **112 places, all geocoded** from the table in
  `build_index.py`; all 10,099 placed items are on the map. "Shanti Kutir" (one 1956 letter whose heading continues
  ", Vrindaban") is Vṛndāvana; "Arlington" (one conversation on 1972-09-13, between two Dallas days) is Arlington, Texas.
* 337 items have no usable place (2 lectures, 335 letters: empty, "Unknown Place", letterhead noise).
* Normalisation removes parser residue glued to the place (`Los AngelesMy Dear`, `BombayLT`, `Londonhn`) and merges
  spellings and sub-localities: Vrindaban/Vrindavan/Vrndavana/Krishna Balaram Mandir → Vṛndāvana; Mayapur/Sridhama
  Mayapur → Māyāpur; Juhu/Hare Krsna Land → Bombay; New Delhi → Delhi; Hawaii → Honolulu; Allston → Boston;
  Brooklyn → New York; Evanston → Chicago; Moundsville/West Virginia → New Vrindaban; Prayaga/Kumbha Mela →
  Allahabad; Indre/Valencay → New Māyāpur; Letchmore Heath/Herts → Bhaktivedanta Manor; Ascot → Tittenhurst.
  Country-level strings (India, Germany, England, Japan, France, …) stay as their own places at the country centroid.
* **Journey: 383 stays.** A stay is a run of days with records at one place; it ends when the next record is somewhere
  else, or when nothing is recorded for more than 45 days (`STAY_GAP_DAYS`; 15 splits — Calcutta 1947–1950 is now five
  short stays instead of one of three years). `n` = records, `days` = days with records. Longest: New York
  1966-01-14 → 1967-01-16 (166 records on 137 days), Los Angeles 1970-01-02 → 1970-07-04 (432 on 152 days).
  A single-item stay sandwiched within 4 days between two stays at the same place more than 1,000 km away is treated
  as a mis-dated item and absorbed (11 cases).

## Duplicate recordings

149 talk files are a second copy of a recording that has another file: transcribed from two sources
(`660302_BG_2_7_NEW_YORK` from Vanisource, `660302_BG_2_7_UNKNOWN` from the Vedabase repository) or filed under two
codes (`750305_CONV_NEW_YORK` / `750305_IV_NEW_YORK`, `…_CONV_…` / `…_RC_…`): CONV 140, SB 7, BG 2; 473,000 words.
Detection: talks of the same day are compared by a sketch of their text (the 64 smallest hashes of the folded 5-word
shingles); an overlap of 0.30 or more means the same recording. The measured overlaps are all 0.77–1.00 — there is
nothing between 0.30 and 0.77. The canonical file of a group is the one with a place, then a full date, then more
words; the others get `dupOf`. Nothing is dropped: both files keep their page, their xref entries and their place in
the lists and statistics. Only Q&A items are de-duplicated across a group. Pairs: `build_report.json →
lectures.duplicatePairs`.

## People and Q&A

* 2,778 distinct speaker labels. 415 are generic ("Devotee (2)", "Indian man", "Reporter"): kept as `who` in Q&A with
  `whoSlug: null`. 1,492 labels (1,933 turns) are sentence fragments that the upstream parser took for speaker
  labels ("It is just like this: …", "So he said: …", "Tasmād guruṁ prapadyeta: …") or uncorroborated one-off labels:
  they are in no `sp`, have no person page and no Q&A. A label becomes a person when it looks like a name and speaks
  in a conversation-type recording, in 2+ recordings, 3+ times in one, or is also a letter recipient.
* **2,316 people**: 1,803 letter recipients, 758 speakers, 245 both. Identity = diacritic-folded name without
  `Mr./Mrs./Sriman/Srimati` and without a trailing `dasa/das/adhikari/brahmacari/prabhu` when the bare name also
  exists; `Hansadutta` = `Haṁsadūta`. Display name = most frequent spelling, preferring IAST. Recipient lists
  ("Gurudasa, Yamuna") are split; institutions ("Manager, Central Bank of India") are kept as they are.
* **14,551 Q&A items** in 1,818 talks (10,480 linked to a person); ids are unique. A question is a non-Prabhupāda turn
  of at least 12 characters that asks something and is directly followed by Prabhupāda's answer.
  * 647 upstream turns hold several speakers' lines ("…assembled devotees. Devotees: All glories! Prabhupāda: Yes.").
    They are split at the inner speaker labels: the question is the text before the first label, the answer is what
    Prabhupāda says right after it (474 usable). Answers are cut at the next speaker label too.
  * 2,083 turns that contain "?" but do not ask are dropped: echoes ("The building? It's stone, brownstone."),
    statements quoting a question, editorial "[?]" marks, a short question followed by a long statement. A real
    question followed by a long remark keeps only the question.
  * 13,093 questions (90 %) end with "?"; the rest end with a short remark after the question ("… Do you want to see
    them? On the walls.").
  * Across duplicate recordings one item per question is kept (1,037 dropped), the canonical file's first.
  Markdown asterisks are stripped, question ≤ 500 and answer ≤ 700 characters.

## Dictionary and ślokas

* 73,896 distinct words from the `synonyms` of all verses (top: `ca` 2,175, `na` 1,518, `prabhu` 1,053). `n` counts
  verses, because each verse's `synonyms` object holds a word once.
* 21,106 first lines for 20,301 verse files: range files contribute the first line of each stanza.

## Quality counters (`stats.json → quality`)

undatedLetters 60 · unresolvedReplies 4,691 (`is_reply_to = UNRESOLVED_REPLY`) · segmentsWithoutTimestamps 23,773
(all) · unknownLocations 337 · ungeocodedPlaces 0 · partialDates 14 · duplicateRecordings 149.
