# Knowledge layer pipeline — stage 4 → `public/kg/`

> **Everything under `public/kg/` is machine-extracted and pending review by senior devotees.** It is a study aid derived
> from the stage-4 knowledge-graph extractions; it is never a quotation of Śrīla Prabhupāda. Every screen that shows it
> carries `<KgNotice/>` and links back to the source text. Standing notice (also in `manifest.json`): *Machine-extracted study aid, pending review by senior devotees. Always consult the original text.*

Generated 2026-12-05T18:54:43Z by `scripts/build_kg.py` from `zelarhq/kkce-kg-poc@1bca1210a:data/stage4`. This document is regenerated from `public/kg/build_report.json` by
`python3 scripts/kg/pipeline_doc.py` — the numbers below are the numbers of the build that is on disk.

## Run

```bash
python3 scripts/build_kg.py                 # full build: data/stage4 -> public/kg (pure stdlib, 4 worker processes)
python3 scripts/build_kg.py --src data/stage4   # the same, explicit (what the scheduled pipeline runs)
python3 scripts/build_kg.py --limit 200     # quick test: 200 units per kind, evenly spread
python3 scripts/build_kg.py --src DIR --out DIR --jobs 4 --budget-mb 228 --budget-mode disk|bytes
python3 scripts/kg/validate_kg.py [--full]  # contract + link-integrity check, exit 1 on any error
python3 scripts/kg/pipeline_doc.py          # rewrite this file from the build report
```

Runtime of this build: **131.1 s wall-clock** in total (map phase 97.9 s, the rest is aggregation, layout and writing) with 4 worker
processes, at a 1-minute load average of 16.2 on the 4 shared cores. The build used **121.8 s of CPU in the workers and 53.0 s in the
parent**, which suggests about 1–2 minutes on an idle 4-core machine (estimate). Wall-clock time depends almost entirely on
how busy the machine is: an earlier full run of the same data while ~20 other builders kept the load average near 60 took
1,195 s (map phase 1,035 s).
Peak memory stays in the hundreds of MB: a worker holds one raw file at a time, reduces it to a compact part,
writes the unit file itself and returns only small tuples; the parent aggregates as results arrive (single-mention
concepts stay a compact tuple, catalogue candidates are pruned on the fly).

## What is read

`data/stage4/` of the POC repo (read-only, ~5.7 GB; mirrored in this repo at `data/stage4/`, which is the default `--src`; if that
folder is missing the script falls back to the scratch copy it was developed against). One task per **unit**:

| folder | file pattern | unit | units | 
|---|---|---|---:|
| `kg_extracted_v8` | `{VERSE_ID}_kg_v8_claude.json` | verse file (`v`) | 20,301 |
| `kg_extracted_v9_lectures` | `{LECTURE_ID}_S{NN}_kg_v9_claude.json` | lecture (`l`), parts = segments | 3,715 |
| `kg_extracted_v10_letters` | `{LETTER_ID}_kg_v10_claude.json` | letter (`t`) | 6,477 |
| `kg_extracted_v10_prose` | `{STEM}_IC_{NNN}_kg_v10_claude.json` | prose chapter (`b`), parts = chunks | 402 |

50,867 files in 30,895 units were queued; **50,867 parts** (files) were reduced. `_quarantine/` is ignored.
Also read: `public/index/lectures.json` (lecture ids, dates, collection), `letters.json` (dates), `books.json` (chapter stems → book
code), `verses/ch/*.json` (range labels) and the verse file names of the mirror `public/corpus/stage3/verses/**` (canonical ids).
When an index file is missing the script falls back to the mirror's file names.

## What is produced

Contract: `src/lib/kg.ts` (paths, field names, `conceptShard`). All JSON is compact UTF-8.

| family | files | size | on disk (4 KB blocks) | content |
|---|---:|---:|---:|---|
| `unit/v/` | 20,301 | 58.8 MiB | 79.3 MiB | one per verse file, 1 part, `seg: null` |
| `unit/l/` | 3,715 | 47.2 MiB | 55.4 MiB | one per lecture, parts = segments in order, `seg` = segment number |
| `unit/t/` | 6,477 | 20.8 MiB | 25.3 MiB | one per letter, 1 part, `seg: null` |
| `unit/b/` | 402 | 3.9 MiB | 4.4 MiB | one per prose chapter stem, parts = chunks in order, `seg` = chunk number |
| `concepts/shard/` | 272 | 31.2 MiB | 31.7 MiB | full `Concept` records (≥ 2 mentions), `{id: Concept}` per two-letter shard |
| `concepts/` | 3 | 2.6 MiB | 2.6 MiB | `search.json` (17,234 rows, ≥ 3 mentions), `top.json` (4,000 concepts with x/y layout), `links.json` (12,000 links) |
| `catalog/analogies/` | 31 | 5.2 MiB | 5.2 MiB | 12,105 items in 30 domain shards (+ `index.json`); 33,919 extracted in the corpus |
| `catalog/refuted/` | 33 | 5.2 MiB | 5.2 MiB | 9,440 items in 32 domain shards (+ `index.json`); 34,058 extracted in the corpus |
| `catalog/chains/` | 35 | 2.5 MiB | 2.6 MiB | 4,301 items in 34 domain shards (+ `index.json`); 39,700 extracted in the corpus |
| `catalog/instructions/` | 33 | 3.1 MiB | 3.1 MiB | 9,726 items in 32 domain shards (+ `index.json`); 106,377 extracted in the corpus |
| `catalog/stories/` | 35 | 3.9 MiB | 3.9 MiB | 8,002 items in 34 domain shards (+ `index.json`); 54,513 extracted in the corpus |
| `catalog/questions/` | 35 | 6.0 MiB | 6.0 MiB | 21,311 items in 34 domain shards (+ `index.json`); 198,585 extracted in the corpus |
| `domains/` | 34 | 0.1 MiB | 0.1 MiB | `DomainDetail` per normalised domain tag |
| `manifest.json`, `review.json`, `SOURCE.json`, `build_report.json` | 4 | small | small | totals, domains, review/pipeline health, provenance, this report's data |
| **total** | **31,410** | **190.4 MiB** (= 199.7 MB) | **226.6 MiB** | |

(1 MiB = 1,048,576 bytes — the unit of `du -sh` and `ls -lh`; “on disk” is what `du -sh public/kg` reports.)

Largest files: `catalog/stories/history-sacred-history.json` 2.8 MB, `catalog/refuted/comparative-philosophy.json` 2.0 MB, `concepts/shard/ma.json` 1.7 MB, `catalog/analogies/theology-bhagavat-tattva.json` 1.6 MB, `catalog/questions/bhakti-science.json` 1.4 MB, `concepts/search.json` 1.2 MB. Files over 5 MB: **0**.

Totals extracted (`manifest.counts`): 102,021 distinct concepts in 539,177 mentions, 342,574 claims, 308,031 questions, 33,919 analogies, 34,058 refuted views,
39,700 process chains, 106,377 instructions, 54,513 stories/events, 84,081 scriptural citations.

## Size budget and how it is enforced

Hard budget: **228.0 MiB** for the whole folder, counted in mode `disk`. `disk` counts what `du -sh public/kg` shows: every file
occupies whole 4 KB blocks, and ~31,000 small unit files make that ~36.1 MiB more than the plain sum of bytes. `--budget-mode bytes`
counts the sum of file sizes instead (the deploy payload) and leaves that much more room for concept records and catalogues.
No file may exceed 5 MB (the largest is 2.8 MB).

1. **Unit files** are written first. A verse or letter file is fitted into one 4 KB block (≤ 4,000 bytes): the part is
   serialised at successive trimming levels (19 of them) and the richest level that fits wins. Level 0 = up to 8 summaries × 240
   chars, 14 concepts, 10 claims × 260 chars, 6 instructions, 4 chains, 4 analogies, 4 refuted views, 4 stories, 8 citations,
   8 questions, 6 flags; levels 1–11 shorten every list and text a little; levels 12–18 (small budgets) drop whole families
   instead of cutting texts down to fragments (first chains, then story texts, analogy texts, instructions, stories, refuted
   views), keep whole chain-step labels, and give a refuted view its label, holder and reply rather than a truncated summary.
   Lecture segments get 2,300 bytes per part, prose chunks 3,900.
   Inside a list the items are ordered by confidence (concepts: by centrality), so trimming drops the weakest first.
   Every field of `KgPart` is always present (empty array / string), so the UI needs no null checks.
2. **Concept records** get 60 % of what is left (clamped to 18–40 MiB). Caps on `claims` / `sources` / `related` / `desc` /
   `aliases` depend on how often a concept is mentioned. A global tightening level moves every tier linearly from its *rich* caps
   (level 0) to its *lean* caps (level 12; concepts with ≥ 200 mentions always keep the full contract maxima) and, only if that is still
   too much, on to a floor (level 18); the smallest level whose shards fit the budget is used (this build: **level 14**; budget 33.9 MB,
   used 32.7 MB). A shard above 4.6 MB would be tightened further on its own, so the two-letter `conceptShard()` of kg.ts stays
   valid (no three-letter shards).
3. **Catalogues** share exactly what remains (water-filling over fixed shares: questions 23 %, analogies 20 %, refuted 20 %,
   stories 15 %, instructions 12 %, chains 10 %): the best-scored items of every source kind are kept until the catalogue's
   byte allowance is used (see *Catalogues* under Aggregation rules).
   `index.json.total` is what is catalogued, the extra field `extracted` is how many exist in the corpus.
4. After everything is written the folder is measured; if the plan overshot, the catalogue tails are trimmed (they are stored
   best-first) until the budget holds.

Trimming level actually used (level: parts) —

- verses: 0: 11,808, 1: 73, 2: 76, 3: 144, 4: 286, 5: 903, 6: 499, 7: 2,285, 8: 1,094, 9: 2,154, 10: 843, 11: 136. At level 0 (nothing trimmed): 58 %.
- letters: 0: 2,573, 1: 77, 2: 111, 3: 220, 4: 319, 5: 1,045, 6: 228, 7: 1,380, 8: 226, 9: 288, 10: 10. At level 0 (nothing trimmed): 40 %.
- lecture segments: 0: 633, 1: 17, 2: 27, 3: 37, 4: 27, 5: 48, 6: 27, 7: 142, 8: 101, 9: 247, 10: 302, 11: 1,120, 12: 5,764, 13: 6,949, 14: 7,082, 15: 421. At level 0 (nothing trimmed): 3 %.
- prose chunks: 0: 53, 2: 3, 3: 7, 4: 5, 5: 27, 6: 16, 7: 201, 8: 103, 9: 497, 10: 196, 11: 37. At level 0 (nothing trimmed): 5 %.

Concept caps in this build (minimum mentions → claims, sources, related, description chars, aliases) and how many concepts fall in each tier:

| mentions ≥ | concepts | claims | sources | related | desc | aliases |
|---:|---:|---:|---:|---:|---:|---:|
| 200 | 339 | 12 | 60 | 24 | 400 | 8 |
| 50 | 1,037 | 5 | 19 | 13 | 267 | 5 |
| 15 | 2,553 | 3 | 8 | 8 | 210 | 3 |
| 6 | 4,746 | 2 | 4 | 5 | 160 | 2 |
| 4 | 4,134 | 1 | 3 | 4 | 130 | 1 |
| 3 | 4,425 | 1 | 3 | 3 | 120 | 1 |
| 2 | 10,804 | 0 | 2 | 3 | 127 | 0 |

## Ids

- **Verses**: the unit id is the real mirror file stem (`BG_2_13`, `SB_1_02_006`, `CC_MADHYA_08_128`, `ISO_00`, `NOI_05`). Stage-4 file
  stems are checked against `public/corpus/stage3/verses/{BOOK}/`; 20,301 of 20,301 matched directly.
- **Citations** (`cites[].id`) are resolved against the same file names: the candidates `canonical_passage_candidate_id`,
  `normalized_reference_candidate`, `source_reference`, `citation_marker_text` are parsed tolerantly (`BG_4_9`, `BG 4.9`, `Bg. 4.9`,
  `Bhagavad-gītā 4.9`, `CC_Madhya_8_128`, `SB 1.2.6` …) into (book, division, verse) and looked up; a verse inside a range file
  (gap before the next file, or the range label in `index/verses/ch`) resolves to that file. Unresolved → `id: null`.
- **Lectures**: stage-4 ids are matched to `index/lectures.json` ids (NFC, then diacritic-insensitive, then `source_record.lecture_id`,
  then a fuzzy key). Remapped: `660302_BG_02_07_NEWYOR` → `660302_BG_2_7_NEW_YORK`, `681219_BG_02_62_LOSANG` → `681219_BG_2_62_LOS_ANGELES`, `721009_BG_02_44_HONOLU` → `721009_BG_2_44_HONOLULU`, `730221_BG_02_09_AUCKLA` → `730221_BG_2_9_AUCKLAND`, `730226_BG_02_12_JAKART` → `730226_BG_2_12_JAKARTA`.
- **Prose**: the unit id is the chapter stem of the mirror (`POY_CH05`, `BG_INTRO_SP`, `LB_TEXT_22`). Chapters that stage 3 split into
  parts are written under their real part stems, each chunk going to the part whose `chunks[].chunk_id` lists it: `KRSNA_CH86` → `KRSNA_CH86_P1` (7 chunks), `KRSNA_CH86_P2` (7 chunks), `KRSNA_CH86_P3` (7 chunks), `KRSNA_CH86_P4` (7 chunks), `KRSNA_CH86_P5` (1 chunks); `SSR_CH01` → `SSR_CH01_P1` (7 chunks), `SSR_CH01_P2` (7 chunks), `SSR_CH01_P3` (3 chunks); `SSR_CH06` → `SSR_CH06_P1` (7 chunks), `SSR_CH06_P2` (7 chunks), `SSR_CH06_P3` (7 chunks), `SSR_CH06_P4` (1 chunks).
- Units whose id could not be matched to the stage-3 index: **none**.
- **Concept ids** are canonicalised per mention: `Prefix_Rest`, prefix ∈ Concept / Person / Place / Org / Work / … (case-insensitive,
  `CONCEPT_`, `CPT_`, `CON_` → `Concept_`), file-local prefixes are stripped (`LTR_19720121_UPENDRA_001_CONCEPT_DeityWorship`,
  `KRSNA_CH56_IC_001_CPT_Krishna`, `TLC_CH32_IC_001_CON_…` → `Concept_…`), letter suffixes dropped (`Person_Yamuna_LTR19690313` →
  `Person_Yamuna`), diacritics folded and separators removed (`Concept_Bhakti_Yoga` → `Concept_BhaktiYoga`); purely numeric local ids
  take a CamelCase id from the label. 30,981 raw ids were changed by this. Ids are then aggregated verbatim — spelling variants
  such as `Concept_Krishna` / `Concept_Krsna` / `Concept_KrishnaSupremePersonalityOfGodhead` are **not** merged (that is a review decision).
- `conceptShard(id)` is ported literally from kg.ts (`validate_kg.py` checks every record sits in the shard the function names).

## Aggregation rules

- **Concept**: `n` = parts (files) that mention it; `label`/`type` = most frequent; `desc` = the best description by (context-free
  wording, `canonical_definition` present, authority P0A > P0B > P0C > P0D, confidence, length), ≤ 400 chars; aliases / Sanskrit labels
  merged by frequency (case/diacritic/article variants collapsed), ≤ 8; `byYear` from lecture and letter dates; `byBook` = verse
  book, prose book code or lecture collection; `tags` = its own domain tags with counts.
- **related**: explicit `relationship_records` whose two ends are concepts (type names upper-cased, a few synonyms folded:
  IS_DEFINED_BY → DEFINED_BY, IS → IS_A, RESULTS_IN → LEADS_TO …; the most common type of a pair wins) plus co-occurrence among
  the six most central concepts of the same part (`rel: "CO"`). Weight `w = 3 × relationships + co-occurrences`; ranked by
  `w / n(other)^0.25` so that hubs do not fill every list; top 24. 746,510 relationship records, 16,543 distinct type names.
- **sources**: per kind the best occurrences (defined there +30, among the 3 most central concepts of the part +12, confidence,
  authority), one per unit, interleaved verse / book / lecture / letter, ≤ 60. **claims**: the concept's `defined_by_claim_ids`,
  best authority and confidence first, de-duplicated, one claim per source unit before a second one from the same unit, ≤ 12.
- **top.json**: the 4,000 most mentioned concepts; `dom` = slug of the concept's most frequent domain tag. Layout: domain clusters
  start on a circle (seeded jitter), then 110 rounds of barycentric attraction along links, weak gravity to the cluster centre
  and grid-based repulsion; scaled into [-0.98, 0.98]. Deterministic. **links.json**: each top concept keeps its 3 strongest links
  by `w / sqrt(n_s · n_t)`, then the list is filled by global strength up to 12,000.
- **Catalogues**: shard = slug of the item's first domain tag, else the part's first tag, else `general`; shards above 4 MB are
  split into `slug-2`, `slug-3` … (labels `"Bhakti Science (2)"`). Selection is **stratified by source kind**, because
  confidence is not comparable between verses, books, talks and letters (in a first build ranked by confidence alone 92 % of the
  instructions catalogue was person-specific directives from letters): each kind gets a quota of the catalogue's bytes in
  proportion to weight × items extracted from it (weights: verse 1, book 2, lecture 1, letter 0.7; a kind never gets more than it
  has), items compete only within their kind by confidence (ties broken by a stable hash, so the cut is spread over the corpus),
  and the kinds are interleaved best-first inside every shard. `instructions` rank general teachings (practice / understanding /
  avoidance / authority instructions) before applications and person-specific directives. `questions`: one question per semantic chunk (its first
  `answers_questions` entry, answered by that chunk's summary), de-duplicated case/diacritic/punctuation-insensitively; questions
  that only make sense inside their source (“this verse/lecture/letter …”) and recitation/story chunks are down-ranked.
  `d` = date of the talk / letter, else null. `concepts` = the item's concept ids that have a row in `concepts/search.json`
  (≥ 3 mentions), so every chip resolves to a label and a record. Field use per catalogue (as the catalogue pages read them):

  | catalogue | `title` | `text` | `extra` |
  |---|---|---|---|
  | analogies | analogy title | explanation | what the analogy illustrates (≤ 2) |
  | refuted | label of the refuted view | the reply / refutation (the view's summary when no reply was extracted) | who holds the view (≤ 80 chars), then the view in a sentence when that is longer than 90 chars |
  | chains | chain title | the process-type token (`spiritual_progression`, `causal_chain` …) or `""` | the steps, each `Label: description` (≤ 8 steps, ≤ 100 chars each) |
  | instructions | the instruction | the situation / condition it applies to, or `""` | application domains |
  | stories | story title | summary | the characters |
  | questions | the question | the answering chunk's summary | — (omitted) |

  Catalogued / extracted items by source kind in this build:

  | catalogue | verses | book chapters | lectures | letters |
  |---|---:|---:|---:|---:|
  | questions | 8,357 / 89,394 | 93 / 559 | 12,843 / 133,772 | 18 / 354 |
  | analogies | 2,002 / 5,971 | 1,413 / 1,993 | 8,386 / 24,649 | 304 / 1,306 |
  | refuted | 1,344 / 5,386 | 840 / 1,495 | 6,810 / 24,902 | 446 / 2,275 |
  | stories | 3,048 / 20,833 | 715 / 2,524 | 3,463 / 24,174 | 776 / 6,982 |
  | instructions | 2,470 / 25,897 | 570 / 2,923 | 4,649 / 49,484 | 2,037 / 28,073 |
  | chains | 1,760 / 16,438 | 332 / 1,508 | 1,844 / 16,994 | 365 / 4,760 |

  (For questions “extracted” counts the one-per-chunk candidates before de-duplication.)

- **review.json**: `status` = units by their most common part status; `confidence` = claims per confidence bucket;
  `flagsByTopic` = siddhānta-review topics (text before the first bracket/colon; spelling variants such as `jiva-tattva` /
  `Jīva-tattva` / `jīva-tattva` or `Krishna-tattva` / `Kṛṣṇa-tattva` counted as one topic); `byCollection` = units, claims, claims flagged
  `senior_review_required`, mean claim confidence; `warnings` = validation warning codes plus `PIPELINE:*` rows of this build.

## Data-quality observations

- **Skipped / malformed files**: none — every queued file parsed and was reduced. Unrecognised file names (not processed): `kg_extracted_v9_lectures`: `741007_SB_UNKNOWN_MĀYĀPUR_S01_rejected_empty.json`.
- **Parts with nothing extracted** (title pages, non-extractable sources): 15.
- 46 × claims without any text — dropped.
- 1,599 × domain tags given as objects (`primary_domain` / `secondary_domains`) — flattened.
- 3 × list fields holding something else — ignored.
- 15,587 × parts without `overall_status` (fallback: `postprocessing_status` → independent validation → validation report → `UNKNOWN`).
- 119 × stray top-level lists from resumed runs (`concept_nodes_supplement…`, `relationship_records_final`, …) folded into their family.
- **Citations**: 84,081 in total; **55,422 resolved** to a corpus verse file (65.9 %); 7,004 name one of the five books but no file matches
  (chapter-level or “general” references, and Śrīmad-Bhāgavatam from 10.14 onwards — cantos 10.14–90, 11 and 12 are not in the
  stage-3 mirror, which ends at 10.13); 21,655 are other
  scriptures (Upaniṣads, Brahma-saṁhitā, Purāṇas …) or carry no reference. Most frequent unresolved: `SB_10_84_13` ×293, `SB_11_5_32` ×129, `SB_12_13_1` ×113, `SB_11_3_21` ×111, `Bhagavad-gītā (general reference)` ×110, `SB_10_14_58` ×104, `SB_12_3_51` ×99, `SB_10_14_3` ×89, `SB_11_2_42` ×83, `SB_11_9_29` ×61, `SB_10_14_29` ×56, `SB_12_3_52` ×48, `SB_10_22_35` ×46, `Śrīmad-Bhāgavatam (general reference)` ×42.
- **Questions**: 308,031 extracted, 198,585 distinct after normalisation among those offered to the catalogue (one per chunk).
  They come almost only from verses and lectures: the v10 extractions (letters, prose) rarely fill `answers_questions`
  (354 letter chunks and 559 prose chunks have one; `question_nodes` is empty), so letters and book chapters have few questions.
- **Status values are not uniform** (units by most common part status): `PASS_WITH_WARNINGS` 14,253, `PASSED_SELF_VALIDATION` 12,029, `EXTRACTION_COMPLETE_STAGING_ONLY` 881, `EXTRACTED_PENDING_REVIEW` 871, `OK` 576, `EXTRACTED_STAGING_ONLY` 442, `AUTO_REPAIRS_APPLIED_NEEDS_REVIEW` 376, `PASS` 365, `READY_FOR_STAGING` 243, `SUCCESS` 168, `EXTRACTION_COMPLETE` 119, `FAIL` 98, `EXTRACTION_COMPLETE_PENDING_REVIEW` 83, `READY_FOR_STAGING_NEEDS_SENIOR_REVIEW` 54 ….
- **Concept ids are fragmented**: 102,021 distinct ids for 539,177 mentions; only 28,038 occur at least twice and 17,234 at least three times.
  Each extraction minted its own ids, so one idea often lives under several ids; `merge_candidates` in the raw files could drive a
  reviewed merge later.
  Among the 17,234 searchable ids, **187 groups differ only by letter case** (`Concept_HareKrishnaMahaMantra` 579 / `Concept_HareKrishnaMahamantra` 348; `Concept_RathaYatra` 206 / `Concept_Rathayatra` 105; `Concept_Falldown` 123 / `Concept_FallDown` 68; `Concept_Yogamaya` 147 / `Concept_YogaMaya` 57; `Concept_BonaFideSpiritualMaster` 253 / `Concept_BonafideSpiritualMaster` 54; `Concept_Nondevotee` 152 / `Concept_NonDevotee` 51) and **869 names exist under more than one prefix**
  (`Concept_Krishna` 14,725 / `Person_Krishna` 527 / `Concept_KRISHNA` 10; `Concept_India` 723 / `Place_India` 525 / `Place_INDIA` 4; `Concept_CaitanyaMahaprabhu` 5,342 / `Person_CaitanyaMahaprabhu` 483; `Concept_SrilaPrabhupada` 669 / `Person_SrilaPrabhupada` 384; `Place_Bombay` 359 / `Concept_Bombay` 349 / `Place_BOMBAY` 4; `Concept_Vrndavana` 1,240 / `Place_Vrndavana` 339 / `Place_VRNDAVANA` 3). Besides these there are the transliteration variants (`Concept_Krishna` / `Concept_Krsna`, `Concept_CaitanyaMahaprabhu` /
  `Concept_SriCaitanyaMahaprabhu` / `Concept_LordCaitanya`). All of them are separate records here; nothing is merged by guesswork.
- **Review load**: <50 46, 50-59 52, 60-69 658, 70-79 5,261, 80-89 131,396, 90-94 153,157, 95-100 52,004 claims per confidence bucket.

### Domain-tag normalisation

Tags are folded (case, diacritics, punctuation, CamelCase / snake_case spelling) onto 34 canonical domains: the 29 standard ones
plus five that the extractions proposed often enough (Karma, Guru-tattva, Management, Avatāra-tattva, Sacred Geography). A fixed
alias table handles short forms (`Theology`, `Sacred History`, `Krishna-tattva` …); a free-form tag outside the table takes the
first known half of a compound (`Biography / Sacred History`), else a keyword rule (management / administration / logistics /
organisation → Management; biography → History / Sacred History; geography / pilgrimage → Sacred Geography; deity worship /
arcana → Sādhana and Practice; bhakti-tattva → Bhakti Science); anything else is dropped and counted below. `parts` = parts (files)
carrying the tag; the variant counts are occurrences wherever a tag is written (part, concept, claim or catalogue item), so they
can exceed the part count:

| canonical tag | parts | variants folded into it (occurrences) |
|---|---:|---|
| Bhakti Science | 31,870 | BhaktiScience (26), Bhakti`Science (1) |
| Theology / Bhagavat-tattva | 28,240 | Theology (1,336), Bhagavat-tattva (114), Kṛṣṇa-tattva (67), Theology / Bhakti-tattva (66), Krishna-tattva (29), Theology / Bhakti Science (12), Theology_Bhagavat_tattva (7), Krsna-tattva (6) |
| Epistemology | 21,095 | Epistemology / paramparā (3), Epistemology / Hermeneutics (1) |
| History / Sacred History | 20,329 | Sacred History (1,492), History (970), Biography (200), Biography / Sacred History (57), Biographical / Personal Health Context (7), History_Sacred_History (6), BiographyHealthCare (5), SacredHistory (4), Biography memory (3), Sacred History / Sacred History (2) |
| Sādhana and Practice | 19,028 | Sadhana and Practice (23,863), Deity Worship (70), Deity Worship / Arcana (24), SadhanaAndPractice (17), Sådhana and Practice (13), Deity Worship (arcana) (11), Deity Worship (Arcana) (6), Deity worship (3), Sadhana_and_Practice (3), Sadhana (1) |
| Ontology | 18,461 | — |
| Soteriology | 15,843 | — |
| Ethics and Character | 15,235 | EthicsAndCharacter (6), Ethics andCharacter (1) |
| Preaching and Mission Layer | 15,030 | PreachingAndMission (36), Preaching_and_Mission (16), Preaching_and_Mission_Layer (16), PreachingAndMissionLayer (12), Preaching and Mission (8), Preaching (4), Preaching and MissionLayer (1) |
| Philology and Sanskrit Semantics | 14,766 | Sanskrit Semantics (2) |
| Comparative Philosophy | 14,274 | ComparativePhilosophy (8), Comparative_Philosophy (2), Comparative`Philosophy (1), `Comparative Philosophy (1) |
| Psychology | 14,012 | Psychology / Bhagavat-tattva (1) |
| Consciousness Studies | 13,858 | ConsciousnessStudies (6) |
| Sociology | 12,304 | — |
| Jīva-tattva | 11,230 | Jiva-tattva (35,432) |
| Scriptural Citation Layer | 9,572 | ScripturalCitationLayer (2) |
| Cosmology | 9,523 | Cosmology / Yuga (1), Sankhya / Cosmology (1), Sāṅkhya / Cosmology (1) |
| Eschatology | 7,663 | — |
| Dharma and Duty | 7,578 | DharmaAndDuty (12) |
| Hermeneutics and Interpretation | 7,242 | Hermeneutics (20), HermeneuticsAndInterpretation (3) |
| Leadership and Political Science | 6,938 | Leadership_and_Political_Science (16), Management and Political Science (13), LeadershipAndPoliticalScience (12), Political Science (11) |
| Economics | 6,718 | — |
| Modern Commentary Layer | 6,147 | ModernCommentaryLayer (8) |
| Spiritual Psychology of Love | 6,119 | Spiritual Psychology (7), SpiritualPsychologyOfLove (6) |
| Aesthetics and Divine Art | 4,929 | AestheticsAndDivineArt (1) |
| Education | 3,184 | — |
| Anthropology of Life Forms | 3,160 | AnthropologyOfLifeForms (6) |
| Genealogy and Dynasties | 2,030 | — |
| Media and Communication | 1,866 | MediaAndCommunication (3) |
| Karma | 223 | — |
| Management | 142 | Leadership and Management (189), Management and Administration (69), Organisational Management (66), Management and Leadership (60), TEMPLE_ADMINISTRATION_AND_MANAGEMENT (33), MISSION_MANAGEMENT_AND_LOGISTICS (29), Mission Administration and Logistics (26), Temple Administration (24), DEVOTIONAL_INSTITUTIONAL_MANAGEMENT (23), Mission Administration (21) |
| Guru-tattva | 78 | — |
| Sacred Geography | 43 | Geography (164), Geography of Pilgrimage (13), Geography (proposed) (5), Geography of Holy Places (4), Geography of Sacred Places (4), geography (3), Geography_of_Dhama (2) |
| Avatāra-tattva | 34 | Avatara-tattva (179) |

Free-form tags outside the table are dropped from `tags` (counted here): 989 occurrences of 143 distinct tags. Most frequent: Publishing (74), Sankhya (58), Culture (39), Iconography (30), Cultural (23), Yoga (21), LegalAndPropertyAffairs (20), Publishing and BBT (16), Culture and Prasadam (15), NatureAndNaturalShelter (14), Pastoral Care (13), AgricultureAndFoodCulture (12), Culinary / Prasāda Preparation (12), Ecology (12), Jyotisa_VedicAstrology (12), Legal and Immigration (12), Personal Correspondence (12), Ayurveda_Health_Science (11), Cultural/Astrological context (11), Health (11), Health and Medicine (11), Health_And_Ayurvedic_Medicine (11), Medicine_Ayurveda_Health_Science (11), Sacred Architecture and Construction Ritual (11), Health Science / Medicine (10), HealthAndBodilyCare (10), Health_And_Ayurvedic_Medicine (proposed) (10), MEDICAL_AYURVEDIC_CARE (10), PracticalHealthcareDecision (10), Renunciation (10).

## Contract notes

- No field or path of `src/lib/kg.ts` is missing or renamed. Additions that the contract does not mention (harmless):
  `manifest.catalogued`, `manifest.parts`, `manifest.conceptsWithRecord`, `manifest.conceptsSearchable`, `index.json.extracted` in
  each catalogue, and the file `build_report.json`.
- Concepts mentioned only once have **no record** (by design: full records need ≥ 2 mentions). A unit part can therefore list a
  concept id for which `useConcept(id).data` is `undefined`; the part itself carries the label and type.
- Catalogues hold the best-scored subset that fits the budget, not every extracted item (see the tables above).
- The contract maxima of a concept record (`related` ≤ 24, `claims` ≤ 12, `sources` ≤ 60) are reached only by the most mentioned
  concepts; the rest carry the caps of their tier (table above). All arrays are always present, possibly empty.
- The size budget is counted the way `du -sh public/kg` counts (4 KB blocks). If the 230 MB limit is meant for the payload (sum of
  file sizes), `--budget-mode bytes` frees about 36.1 MiB for richer concept records and larger catalogues (the per-part byte
  budgets `UNIT_FILE_BUDGET` / `PART_BUDGET` at the top of the script could then be raised as well).
- `rel` in `links.json` and `Concept.related` is the extraction's own relationship vocabulary, upper-cased, with a few synonyms
  folded; it is free-form (16,543 distinct names in the raw data) — treat it as a label, not as an enum. `CO` = co-occurrence only.
- `KgSrc[2]` / `KgPart.seg`: lecture segment number as in stage 3 (`segment_index`, 1-based → `to.lecture(id, seg)`), prose chunk
  number (`…_IC_003` → 3); `null` for verses and letters.
- `Concept.byYear` and `DomainDetail.byYear` count dated units only (lectures and letters).
- `CatalogItem.extra` is omitted for questions (it is optional in the contract) and present, possibly empty, elsewhere.
- `Concept.byBook` mixes verse books and lecture collections under the same codes (`BG`, `SB`, `CC`), as specified; `CONV` and the
  prose book codes are separate keys. Letters contribute to `byKind` / `byYear` only.
- `tags` only ever contain the canonical domains of `manifest.domains`; every one has `domains/{slug}.json`, and the slug is
  `fold(tag)` with non-alphanumerics → `-`.
