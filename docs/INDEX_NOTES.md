# Index notes — measured on the current mirror

Source: `zelarhq/kkce-kg-poc`, `data/stage3` last touched by commit `bf7745592428` (2026-08-26); identical at branch
head `9ad65737b4cf`. Numbers below come from `public/index/build_report.json`, which is rewritten by every build.

## Sizes

* Mirror: 31,139 files, 652 MB (verses 20,301 · lectures 3,854 · letters 6,582 · prose chapters 402).
* `public/index`: 2,736 generated files, **36.1 MB** in total. Largest: `SHA256SUMS.txt` 3.1 MB, `letters.json` 2.1 MB,
  `qa/1976.json` 2.0 MB, `qa/1975.json` 1.7 MB, `dict/s.json` 1.3 MB, `lectures.json` 1.0 MB.
  By group: dict 9.1 MB · verses 8.5 MB · qa 7.5 MB · slokas 1.3 MB · files 1.0 MB · people 1.0 MB · xref 0.8 MB.
* Build time: 10–15 s on 4 cores. Words: 19.34 M (lectures 12.70 M, verses 3.75 M, letters 1.83 M, books 1.05 M).

## Contract deviations and clarifications

* **Verse ids are the real file stems**, which are not uniformly zero-padded: `BG_2_13` (not `BG_02_13`),
  `SB_1_02_006`, `CC_MADHYA_20_108`, `ISO_02`, `NOI_05`. Consequently division keys are `BG_2`, `SB_1_02`,
  `CC_ADI_01` and xref shards are `BG, ISO, NOI, SB_1 … SB_10, CC_ADI, CC_MADHYA, CC_ANTYA` (exactly what
  `divisionKey()` / `xrefShard()` return for real ids). Only cantos 1–10 (up to 10.13) exist in stage 3.
* `stats.flows[].to` uses the same names (`SB`, `SB_1` … `SB_10`, `CC`, `CC_ADI` …): both the book-level and the
  canto/līlā-level flows are present, so filter by whether `to` contains `_`. `from` has one extra value, `purport`
  (verse purports citing other verses), besides lecture categories, `letter` and `book`.
* `QaItem.id` is the turn id. Turn ids are named after the recording's internal id, which can differ from the file
  stem in `lec`; always open the lecture through `lec` + `seg`.
* `LetterStub.to` is the recipient string as written; `toSlug` is the first person when a letter has several
  recipients (each of them gets the letter on their own page).
* `xref` kind `B` uses the chapter file stem; look up its book `code` in `books.json` (the stem prefix is not
  always the folder: `BG_INTRO_SP` lives in `BG_FRONT_MATTER`).
* Lectures with no `lecture_category_type` (5) get `cat: "unknown"`.
* Extra files outside the contract: `build_report.json`, `files.json`, `files/*.json`, `SHA256SUMS.txt`.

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
is not counted. `cites` everywhere = number of xref entries of that verse.

## Dates

* 4 lectures have partial dates (`1966-00-00`) and 10 letters have impossible dates: `d` is `null` for them.
* Undated letters: 60 (50 without any date + those 10). Year range of dated material: 1947–1977.

## Places

* About 290 raw strings (111 distinct in lectures, 183 in letters) → **113 places**; 111 geocoded from the table in `build_index.py`. All 93 places with two or more
  items are geocoded; 10,097 of 10,099 placed items are on the map. Not geocoded: Arlington (1), Shanti Kutir (1).
* 337 items have no usable place (2 lectures, 335 letters: empty, "Unknown Place", letterhead noise).
* Normalisation removes parser residue glued to the place (`Los AngelesMy Dear`, `BombayLT`, `Londonhn`) and merges
  spellings and sub-localities: Vrindaban/Vrindavan/Vrndavana/Krishna Balaram Mandir → Vṛndāvana; Mayapur/Sridhama
  Mayapur → Māyāpur; Juhu/Hare Krsna Land → Bombay; New Delhi → Delhi; Hawaii → Honolulu; Allston → Boston;
  Brooklyn → New York; Evanston → Chicago; Moundsville/West Virginia → New Vrindaban; Prayaga/Kumbha Mela →
  Allahabad; Indre/Valencay → New Māyāpur; Letchmore Heath/Herts → Bhaktivedanta Manor; Ascot → Tittenhurst.
  Country-level strings (India, Germany, England, Japan, France, …) stay as their own places at the country centroid.
* Journey: 368 stays. A single-item stay sandwiched within 4 days between two stays at the same place more than
  1,000 km away is treated as a mis-dated item and absorbed (11 cases).

## People and Q&A

* 2,778 distinct speaker labels. 415 are generic ("Devotee (2)", "Indian man", "Reporter"): kept as `who` in Q&A with
  `whoSlug: null`. 1,492 labels (1,933 turns) are sentence fragments that the upstream parser took for speaker
  labels ("Just like this body: …") or uncorroborated one-off labels: no person page, no Q&A. A label becomes a
  person when it looks like a name and speaks in a conversation-type recording, in 2+ recordings, 3+ times in one,
  or is also a letter recipient.
* **2,316 people**: 1,803 letter recipients, 758 speakers, 245 both. Identity = diacritic-folded name without
  `Mr./Mrs./Sriman/Srimati` and without a trailing `dasa/das/adhikari/brahmacari/prabhu` when the bare name also
  exists; `Hansadutta` = `Haṁsadūta`. Display name = most frequent spelling, preferring IAST. Recipient lists
  ("Gurudasa, Yamuna") are split; institutions ("Manager, Central Bank of India") are kept as they are.
* **16,390 Q&A items** (12,001 linked to a person). A question is a non-Prabhupāda turn of at least 12 characters
  containing "?" directly followed by a Prabhupāda turn. Markdown asterisks are stripped, question ≤ 500 and answer
  ≤ 700 characters. 276 lecture files are the same recording stored under two names (e.g. `750305_CONV_NEW_YORK` /
  `750305_IV_NEW_YORK`); their 1,088 duplicate Q&A items are dropped, the lecture rows are both kept.

## Dictionary and ślokas

* 73,896 distinct words from the `synonyms` of all verses (top: `ca` 2,175, `na` 1,518, `prabhu` 1,053). `n` counts
  verses, because each verse's `synonyms` object holds a word once.
* 21,106 first lines for 20,301 verse files: range files contribute the first line of each stanza.

## Quality counters (`stats.json → quality`)

undatedLetters 60 · unresolvedReplies 4,691 (`is_reply_to = UNRESOLVED_REPLY`) · segmentsWithoutTimestamps 23,773
(all) · unknownLocations 337 · ungeocodedPlaces 2.
