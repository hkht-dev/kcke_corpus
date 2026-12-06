# Knowledge layer pipeline — stage 4 → `public/kg/`

> **Everything under `public/kg/` is machine-extracted and pending review by senior devotees.** It is a study aid derived
> from the stage-4 knowledge-graph extractions; it is never a quotation of Śrīla Prabhupāda. Every screen that shows it
> carries `<KgNotice/>` and links back to the source text. Standing notice (also in `manifest.json`): *Machine-extracted study aid, pending review by senior devotees. Always consult the original text.*

Generated 2026-12-05T21:11:50Z by `scripts/build_kg.py` from `zelarhq/kkce-kg-poc@4dae31fe7d874768d8aca2052ef33b03bb550791:data/stage4`. This document is regenerated from `public/kg/build_report.json` by
`python3 scripts/kg/pipeline_doc.py` — the numbers below are the numbers of the build that is on disk.

## Run

```bash
python3 scripts/build_all.py --only kg      # what the pipeline runs: the builder below with the repository's paths; the run is recorded in public/index/build_state.json
python3 scripts/build_kg.py                 # the same build by hand: data/stage4 -> public/kg (pure stdlib, 4 worker processes)
python3 scripts/build_kg.py --limit 200     # quick test: 200 units per kind, evenly spread
python3 scripts/build_kg.py --src DIR --out DIR --index DIR --corpus DIR --jobs 4 --budget-mb 228 --extra-mb 32 --budget-mode disk|bytes
python3 scripts/kg/validate_kg.py [--full]  # contract + link-integrity check, exit 1 on any error
python3 scripts/kg/raw_census.py            # optional, ~1 min: what the raw files hold that the digest leaves out -> scripts/kg/raw_census.json
python3 scripts/kg/pipeline_doc.py          # rewrite this file from the build report
```

Runtime of this build: **93.0 s wall-clock** in total (map phase 71.3 s, the rest is aggregation, layout and writing) with 4 worker
processes, at a 1-minute load average of 7.2 on the 4 shared cores. The build used **113.8 s of CPU in the workers and 51.1 s in the
parent**. Wall-clock time depends almost entirely on how busy the machine is. Earlier full runs of the same data, for
reference (measured before the asked family was added, which costs a few seconds more): about one minute on a quiet machine
(61 s at load ≈ 3), 131 s at load ≈ 16, and 1,195 s (map phase 1,035 s) while ~20 other builders kept the load average near 60.
Peak memory of this build: **976 MiB** resident in the aggregating parent (concept mentions, co-occurrence pairs, catalogue
candidates) and 74 MiB in the largest worker. A worker holds one raw file at a time, reduces it to a compact
part, writes the unit file itself and returns only small tuples; the parent absorbs the results in task order (single-mention
concepts stay a compact tuple, catalogue candidates are pruned on the fly). For a talk with audience questions the worker also
reads the talk's stage-3 transcript once, to name who asked.

The build rewrites the output folder in place (it empties `unit/`, `concepts/`, `catalog/`, `domains/`, `asked/` and the five
top-level files first). To keep the previous copy servable until the new one is complete, build with `--out` into another
folder and swap the two.

**The build is reproducible.** Two runs on the same input write byte-identical files; only the time stamps differ (`generatedAt`
in `manifest.json` and `SOURCE.json`, plus the runtime block of `build_report.json`). `asked/**` and `timeline.json` carry no time
stamp at all. Three things make it so: units are
processed in a fixed total order and their results absorbed in that order (`Pool.imap`, not `imap_unordered`), so every tie
in a ranking falls the same way; the result does not vary with Python's string-hash seed (random in every run that was
compared); and the size accounting models
directory blocks instead of measuring them (a directory's real size depends on the order in which the parallel workers
happened to create its files, and it used to shift the catalogue budget by a few KB). A scheduled re-run on unchanged data
therefore changes nothing but those time stamps. Checked by building twice — once into a fresh folder, once over an existing
build — and comparing every file.

## What is read

`data/stage4/` of the POC repo (read-only, 5.96 GB in 50,933 files at this commit; mirrored in this repo at `data/stage4/`, which is the default `--src`; if that
folder is missing the script falls back to the scratch copy it was developed against). One task per **unit**:

| folder | file pattern | unit | units | 
|---|---|---|---:|
| `kg_extracted_v8` | `{VERSE_ID}_kg_v8_claude.json` | verse file (`v`) | 20,301 |
| `kg_extracted_v9_lectures` | `{LECTURE_ID}_S{NN}_kg_v9_claude.json` | lecture (`l`), parts = segments | 3,716 |
| `kg_extracted_v10_letters` | `{LETTER_ID}_kg_v10_claude.json` | letter (`t`) | 6,538 |
| `kg_extracted_v10_prose` | `{STEM}_IC_{NNN}_kg_v10_claude.json` | prose chapter (`b`), parts = chunks | 402 |

50,932 files in 30,957 units were queued; **50,932 parts** (files) were reduced. `_quarantine/` is ignored.
Also read: `public/index/lectures.json` (lecture ids, dates and partial dates, collection; for the asked family also title,
location, place, category, `dupOf` and the speakers `sp`), `letters.json` (dates), `books.json` (chapter stems → book code),
`verses/ch/*.json` (range labels) and the verse file names of the mirror `public/corpus/stage3/verses/**` (canonical ids). When
an index file is missing the script falls back to the mirror's file names. The asked family reads three more things:
`people.json` + `people/{slug}.json` (names and aliases of the people who speak in talks), `qa/*.json` (only for the words that
make up unnamed-speaker labels) and, for each talk that has audience questions, the talk's stage-3 transcript
`public/corpus/stage3/lectures/{COL}_v2/{id}.json` (the `speaker_turns` of its segments).
**The digest therefore depends on the stage-3 index as well as on stage 4**: after `build_index.py` changes titles, places,
people or speakers, the asked items carry the old ones until this builder runs again (`scripts/build_all.py` keys the kg
builder on the stage-4 mirror only).

**Coverage**: stage 4 holds extractions for all 20,301 verse files and all 402 prose chapters, and for 3,716 of the 3,854 stage-3 lectures (138 without, e.g. `660330_PU_NEW_YORK`) and 6,538 of the 6,582 stage-3 letters (44 without, e.g. `LTR_19741126_ATTORNEY_GENERAL_S_DEPAR_001`).
A unit without stage-4 files has no `unit/{kind}/{id}.json` — `useKgUnit` gets a 404 there, which the UI has to treat as “no
digest for this text”, not as an error. No stage-4 unit is missing from the stage-3 index.

## What is produced

Contract: `src/lib/kg.ts` (paths, field names, `conceptShard`). All JSON is compact UTF-8.

| family | files | size | on disk (4 KB blocks) | content |
|---|---:|---:|---:|---|
| `unit/v/` | 20,301 | 58.8 MiB | 79.3 MiB | one per verse file, 1 part, `seg: null` |
| `unit/l/` | 3,716 | 47.2 MiB | 55.4 MiB | one per lecture, parts = segments in order, `seg` = segment number |
| `unit/t/` | 6,538 | 21.0 MiB | 25.5 MiB | one per letter, 1 part, `seg: null` |
| `unit/b/` | 402 | 3.9 MiB | 4.4 MiB | one per prose chapter stem, parts = chunks in order, `seg` = chunk number |
| `concepts/shard/` | 272 | 31.2 MiB | 31.8 MiB | full `Concept` records (≥ 2 mentions), `{id: Concept}` per two-letter shard |
| `concepts/` | 3 | 2.6 MiB | 2.6 MiB | `search.json` (17,251 rows, ≥ 3 mentions), `top.json` (4,000 concepts with x/y layout), `links.json` (12,000 links) |
| `catalog/analogies/` | 31 | 5.1 MiB | 5.2 MiB | 11,929 items in 30 domain shards (+ `index.json`); 33,929 extracted in the corpus |
| `catalog/refuted/` | 33 | 5.1 MiB | 5.2 MiB | 9,303 items in 32 domain shards (+ `index.json`); 34,084 extracted in the corpus |
| `catalog/chains/` | 35 | 2.5 MiB | 2.6 MiB | 4,239 items in 34 domain shards (+ `index.json`); 39,746 extracted in the corpus |
| `catalog/instructions/` | 33 | 3.0 MiB | 3.1 MiB | 9,590 items in 32 domain shards (+ `index.json`); 106,589 extracted in the corpus |
| `catalog/stories/` | 35 | 3.8 MiB | 3.9 MiB | 7,888 items in 34 domain shards (+ `index.json`); 54,557 extracted in the corpus |
| `catalog/questions/` | 35 | 5.9 MiB | 6.0 MiB | 21,010 items in 34 domain shards (+ `index.json`); 198,605 extracted in the corpus |
| `domains/` | 34 | 0.1 MiB | 0.1 MiB | `DomainDetail` per normalised domain tag |
| `asked/` | 17 | 14.0 MiB | 14.1 MiB | the audience's questions in the talks: `index.json`, 15 shards by year, `all.json` (16,901 questions) — see below |
| `timeline.json` | 1 | 0.1 MiB | 0.1 MiB | mentions per year for 400 concepts and 34 domains, talks / letters — see below |
| `manifest.json`, `review.json`, `SOURCE.json`, `build_report.json` | 4 | small | small | totals, domains, review/pipeline health, provenance, this report's data |
| **total** | **31,490** | **204.4 MiB** (= 214.4 MB) | **240.7 MiB** | |

(1 MiB = 1,048,576 bytes — the unit of `du -sh` and `ls -lh`; “on disk” is what `du -sh public/kg` reports.)

Largest files: `asked/all.json` 2.8 MB, `catalog/stories/history-sacred-history.json` 2.7 MB, `catalog/refuted/comparative-philosophy.json` 2.0 MB, `concepts/shard/ma.json` 1.7 MB, `catalog/analogies/theology-bhagavat-tattva.json` 1.6 MB, `catalog/questions/bhakti-science.json` 1.3 MB. Files over 5 MB: **0**.

Totals extracted (`manifest.counts`): 102,170 distinct concepts in 539,856 mentions, 342,883 claims, 308,060 questions, 33,929 analogies, 34,084 refuted views,
39,746 process chains, 106,589 instructions, 54,557 stories/events, 84,125 scriptural citations.

## Size budget and how it is enforced

The folder may take **260.0 MiB** as `du -sh public/kg` prints it. That is two budgets: **228.0 MiB for the core families** (`--budget-mb`:
units, concepts, catalogues, domains and the small top-level files — everything described in steps 1–4) and an **allowance of
32.0 MiB** (`--extra-mb`) for the two families added later, `asked/` and `timeline.json`. They are kept apart on purpose: the core
is fitted to its own budget exactly as before, so adding or growing the new families cannot push an item out of a catalogue.
This build uses 226.6 MiB of the core budget and 14.2 MiB of the allowance: **240.7 MiB in all, 19.3 MiB below the limit.**
(Raising `--budget-mb` would hand that room to the catalogues.)

The budget is counted in mode `disk`. `disk` counts what `du -sh public/kg` shows: every file
occupies whole 4 KB blocks, and ~31,000 small unit files make that ~36.3 MiB more than the plain sum of bytes. `--budget-mode bytes`
counts the sum of file sizes instead (the deploy payload) and leaves that much more room for concept records and catalogues.
(In `disk` mode directories are counted by a model, about 0.1 MiB above what `du` really reports — on the safe side.)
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
   too much, on to a floor (level 18); the smallest level whose shards fit the budget is used (this build: **level 14**; budget 33.8 MB,
   used 32.7 MB). A shard above 4.6 MB would be tightened further on its own, so the two-letter `conceptShard()` of kg.ts stays
   valid (no three-letter shards).
3. **Catalogues** share exactly what remains (water-filling over fixed shares: questions 23 %, analogies 20 %, refuted 20 %,
   stories 15 %, instructions 12 %, chains 10 %): the best-scored items of every source kind are kept until the catalogue's
   byte allowance is used (see *Catalogues* under Aggregation rules).
   `index.json.total` is what is catalogued, the extra field `extracted` is how many exist in the corpus.
4. After everything is written the core is measured; if the plan overshot, the catalogue tails are trimmed (they are stored
   best-first) until the budget holds.
5. **`timeline.json` and `asked/`** are written last, out of their own allowance. The timeline is small and fixed in size;
   `asked/` is written at the richest of five cap levels that fits what is left (see *The questions people asked*).

Trimming level actually used (level: parts) —

- verses: 0: 11,808, 1: 73, 2: 76, 3: 144, 4: 286, 5: 903, 6: 499, 7: 2,285, 8: 1,094, 9: 2,154, 10: 843, 11: 136. At level 0 (nothing trimmed): 58 %.
- letters: 0: 2,607, 1: 78, 2: 111, 3: 225, 4: 321, 5: 1,051, 6: 229, 7: 1,388, 8: 228, 9: 290, 10: 10. At level 0 (nothing trimmed): 40 %.
- lecture segments: 0: 633, 1: 17, 2: 27, 3: 37, 4: 27, 5: 48, 6: 27, 7: 142, 8: 101, 9: 247, 10: 302, 11: 1,120, 12: 5,767, 13: 6,950, 14: 7,082, 15: 421. At level 0 (nothing trimmed): 3 %.
- prose chunks: 0: 53, 2: 3, 3: 7, 4: 5, 5: 27, 6: 16, 7: 201, 8: 103, 9: 497, 10: 196, 11: 37. At level 0 (nothing trimmed): 5 %.

Concept caps in this build (minimum mentions → claims, sources, related, description chars, aliases) and how many concepts fall in each tier:

| mentions ≥ | concepts | claims | sources | related | desc | aliases |
|---:|---:|---:|---:|---:|---:|---:|
| 200 | 339 | 12 | 60 | 24 | 400 | 8 |
| 50 | 1,038 | 5 | 19 | 13 | 267 | 5 |
| 15 | 2,555 | 3 | 8 | 8 | 210 | 3 |
| 6 | 4,757 | 2 | 4 | 5 | 160 | 2 |
| 4 | 4,137 | 1 | 3 | 4 | 130 | 1 |
| 3 | 4,425 | 1 | 3 | 3 | 120 | 1 |
| 2 | 10,817 | 0 | 2 | 3 | 127 | 0 |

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
  take a CamelCase id from the label. 31,103 raw ids were changed by this. Ids are then aggregated verbatim — spelling variants
  such as `Concept_Krishna` / `Concept_Krsna` / `Concept_KrishnaSupremePersonalityOfGodhead` are **not** merged (that is a review decision).
- `conceptShard(id)` is ported literally from kg.ts (`validate_kg.py` checks every record sits in the shard the function names).

## Aggregation rules

- **Concept**: `n` = parts (files) that mention it; `label`/`type` = most frequent; `desc` = the best description by (context-free
  wording, `canonical_definition` present, authority P0A > P0B > P0C > P0D, confidence, length), ≤ 400 chars; aliases / Sanskrit labels
  merged by frequency (case/diacritic/article variants collapsed), ≤ 8; `byYear` from lecture and letter dates (the year of the
  date, else of a partial date `dp`; the same year feeds `DomainDetail.byYear`, `timeline.json` and the asked shards); `byBook` = verse
  book, prose book code or lecture collection; `tags` = its own domain tags with counts.
- **related**: explicit `relationship_records` whose two ends are concepts (type names upper-cased, a few synonyms folded:
  IS_DEFINED_BY → DEFINED_BY, IS → IS_A, RESULTS_IN → LEADS_TO …; the most common type of a pair wins) plus co-occurrence among
  the six most central concepts of the same part (`rel: "CO"`). Weight `w = 3 × relationships + co-occurrences`; ranked by
  `w / n(other)^0.25` so that hubs do not fill every list; top 24. 747,386 relationship records, 16,568 distinct type names.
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
  | questions | 8,240 / 89,394 | 92 / 559 | 12,660 / 133,801 | 18 / 354 |
  | analogies | 1,972 / 5,971 | 1,394 / 1,993 | 8,262 / 24,652 | 301 / 1,313 |
  | refuted | 1,324 / 5,386 | 826 / 1,495 | 6,711 / 24,908 | 442 / 2,295 |
  | stories | 3,003 / 20,833 | 704 / 2,524 | 3,411 / 24,176 | 770 / 7,024 |
  | instructions | 2,432 / 25,897 | 561 / 2,923 | 4,578 / 49,495 | 2,019 / 28,274 |
  | chains | 1,733 / 16,438 | 325 / 1,508 | 1,818 / 16,999 | 363 / 4,801 |

  (For questions “extracted” counts the one-per-chunk candidates before de-duplication.)

- **review.json**: `status` = units by their most common part status; `confidence` = claims per confidence bucket;
  `flagsByTopic` = siddhānta-review topics (text before the first bracket/colon; spelling variants such as `jiva-tattva` /
  `Jīva-tattva` / `jīva-tattva` or `Krishna-tattva` / `Kṛṣṇa-tattva` counted as one topic); `byCollection` = units, claims, claims flagged
  `senior_review_required`, mean claim confidence; `warnings` = validation warning codes plus `PIPELINE:*` rows of this build.

## The questions people asked — `asked/`

`asked/` holds the questions the audience put to Śrīla Prabhupāda in his talks and conversations: the raw family
`question_nodes`, which exists in the lecture files only (letters, verses and books have none), each question with the claims
its `answer_nodes` point to. It is not the *questions* catalogue: `catalog/questions` and `KgPart.questions` hold the questions
a passage *answers*, phrased by the extraction (`answers_questions`); `asked/` holds what somebody in the room actually asked.

> Nothing in it is a quotation. `q` is the question **as the extraction worded it**: the speaker's own words in about half the
> cases, otherwise a tidied paraphrase, now and then with an editorial note in brackets (“(full text in turn T007)”). `a` holds
> machine-written claims about what was replied, not Śrīla Prabhupāda's words. A page shows both as study notes under
> `<KgNotice/>`, never in quotation marks, and links to the talk (`to.lecture(talk, seg)`), where the real exchange can be read.

| file | content | size |
|---|---|---:|
| `asked/index.json` | `KgAskedIndex`: totals, counts per year / talk category / question type / domain tag, the shard list, the caps applied | 2,931 bytes |
| `asked/{shard}.json` | `KgAskedItem[]`: the full items, 15 files — one per year, a year above 1.4 MB cut at talk boundaries into equal parts (`1975-1`, `1975-2` …) | 11.9 MB in all; largest `1975-2.json` 1.3 MB |
| `asked/all.json` | `KgAskedAll`: one row per question for filtering in the browser — `[id, q, year, talk, shard, answered, cat, tags]` plus the two lookup lists the last two columns index into | 2.8 MB |

**16,901 questions** from 2,021 talks are published; 14,514 have an answer (85.9 %), 2,387 have none. No file carries a time stamp.

### How an item is made

1. **Question.** Every `question_nodes` entry with a text becomes an item: 16,994 nodes read, 37 without text dropped, 56 exact
   repeats dropped (rule 4). `q` is `question_text_or_pointer` with white space squeezed, cut at a word boundary beyond 400
   characters (0 were that long). It is never rewritten. `type` is the node's `question_type` (`clarification` 5,502, `practical_question` 4,393, `philosophical_question` 4,053, `objection` 2,376, `doubt` 464, `other` 112, `procedural_question` 1).
2. **Answer.** `answered_by_answer_ids` → `answer_nodes` → their `basis_claim_ids` → the claims' texts, in the extraction's order,
   repeated claims dropped. A claim text is prepared as everywhere in the digest: white space squeezed, cut at a word boundary
   beyond 260 characters (the richest form `KgPart.claims[].t` can take). At most 6
   claims are kept; `more` says how many were left out (60 items have it). An answer that names the question in
   `answers_question_ids` counts too when the forward pointer is missing (40 questions are answered only that way). Node ids are
   compared without the `LECTURE_` prefix that some files put on some of their ids, and a pointer is followed inside its own
   segment file first. Pointers that lead nowhere: 28 answer ids, 3 claim ids.
   **No resolvable answer: 2,387 (14.1 %)** — 1,258 have no answer pointer at all, 24 point to an answer node that is not in the talk's
   files, 1,105 have an answer node without a usable claim (typically a one-word reply). 490 of them name a *cross-segment
   candidate*, a later segment where the answer may continue; that is a segment, not a claim, and is not followed.
3. **Who asked.** The node's `asked_by_turn_id` is looked up in the stage-3 transcript of the talk (`speaker_turns` of that
   segment). The node's own `narrator_or_speaker` is not used: where present it is a back-filled “Prabhupāda”. `who` is the
   speaker label of that turn when the turn is spoken by someone other than Śrīla Prabhupāda and the label is either a person who
   speaks in that talk (`LectureStub.sp` → `whoSlug`; this rule reproduces `whoSlug` of `index/qa` exactly) or an unnamed-speaker
   label such as “Devotee”, “Guest (2)”, “Indian man” (a label made only of the words `index/qa` uses for unnamed speakers).
   Result: **14,541 questions carry a label (86.0 %), 9,905 of them a person page.** In 8,054 the pointed turn holds the question
   word for word; in 6,753 it does not (the extraction paraphrased); in 112 the wording stood in exactly one *other* turn of
   another speaker in that segment and that turn was taken instead. `who` is empty when the turn is not in the transcript (1,835:
   the transcript is not split by speaker there and the extraction numbered the exchange itself), when
   the id cannot be read (146, e.g. `…_S09_QT001`; 1 without any id), when the turn is one of Śrīla Prabhupāda's (303: unsplit
   dialogue inside his turn, and a few questions he himself put to his listeners, which the extraction filed here as well), or
   when the label is not usable (75: a sentence opening that the transcript parser took for a speaker, “Just like the cat”).
   The gaps are concentrated in the early talks: in 1966, 1967, 1968, 1969, 1970, 1971 more than half of the questions have no label (1,949 of the 2,360
   without one); in the other years 2.8 % have none.
4. **Repeats.** Only exact repeats inside one talk are removed: the same wording on the same asking turn is one node written
   twice, and the copy with more answering claims is kept (56 dropped). The same question asked again later in the talk, or in
   another talk, stays. 21 questions sit in talks that are a second recording of the same event (`dupOf`); they exist twice.
5. **Concepts** (≤ 5): the concepts the answering claims define (`defined_by_claim_ids`), then those found in the passages the
   claims rest on (`basis_chunk_ids` ↔ `source_occurrence_refs`), then the concepts of that part of the talk whose label occurs
   in the question or the answer. Only ids with a row in `concepts/search.json` are kept, so every chip resolves. Nothing looser
   is added: 4,207 questions (24.9 %) have no concept.
   **Tags** (≤ 4): the normalised domain tags of the answering claims, most frequent first; when there is no answer, or its
   claims carry no known tag, the first two tags of that part of the talk (2,419 questions); 29 have none.
6. **Talk.** `talk` is the stage-3 lecture id, `seg` the segment number; `title`, `d` / `dp`, `y`, `loc`, `place`, `cat` and `dupOf`
   are copied from `index/lectures.json`. Without a date: 0; with a partial date only: 2; talk not in the index: 0.
7. **`review`** is true when the extraction set `senior_review_required` on the question or on one of its answering claims (6,153
   questions, 36.4 %).
8. **`id`** = `{talk}_S{seg}_Q{n}`, segment and `n` padded to two digits, `n` being the position of the node in that segment
   file's question list (dropped nodes keep their number, so ids do not shift).

Items are ordered by date, talk, segment and position, and `all.json` lists them in the same order. The family lives on its own
allowance (see the size budget): if it ever outgrew it, the answers would be cut to fewer and shorter claims level by level
(6 × 260 → 4 × 260 → 3 × 200 → 2 × 160 → 1 × 120 claims × characters; this build: level 0) — `index.json.caps` always states what was applied.

### What a page has to expect

Measured on the published items:

- **`q`** is 74 characters long at the median, 333 at most. 6,003 (35.5 %) do not end with a question mark: the extraction often
  describes the question (“Objection that …”, “Confusion about …”) instead of repeating it. 2,693 (15.9 %) end with an editorial
  note in round brackets (“(topic inferred: …)”, “(objection)”), 660 hold a note in square brackets (“[Hindi]”,
  “[indistinct]”). 30 are in Devanagari (Hindi questions; a few Indian talks hold an exchange twice, once in Hindi and once
  in the translated part of the transcript, both kept). 173 are 15 characters or shorter (“What?”, “Mukti?”).
- **`a`**: claims per item — 0: 2,387, 1: 7,519, 2: 3,867, 3: 1,888, 4: 784, 5: 301, 6: 155. A claim is 127 characters at the median; 92 of 26,488
  end with “…” because they were cut.
- **`who`**: 744 distinct labels, 426 distinct people with a page. The commonest labels without a page: “Devotee” (422), “Guest” (343), “Indian man” (264), “Guest (2)” (253), “Reporter” (212), “Devotee (1)” (208).
  Numbered labels (“Guest (2)”) are numbered per talk, as in the transcript.
- **`title`**: 898 distinct titles, and the commonest are generic — “Morning Walk” (4,223), “Room Conversation” (2,435), “Evening Darśana” (381) —
  so a title needs the date and the place beside it. `loc` / `place` are null for 3 / 3 questions.
- **ids**: 431 of the 2,021 talks have an id with diacritics and 26 one with dots (`760706_RC1_WASHINGTON_D.C.`); `id` inherits both, so
  encode it in a URL. The talk with the most questions is `710922_RC1_NAIROBI` (79).
- Partial date only (`d` null, `dp` set, `y` known): `740700_CONV_NEW_VRINDABAN_USA`.
- Second recordings (`dupOf` set, their questions exist twice): `660302_BG_2_7_UNKNOWN`, `680510_CONV_BOSTON_B`, `681216_BG_2_46_LOS_ANGELES`, `740531_SB_1_7_6_GENEVA`.
- A cut inside a year falls between two talks, and two talks of one day can end up on either side of it: `shards[].to` of
  one file can equal `shards[].from` of the next.

| year | questions | with an answer | files |
|---|---:|---:|---|
| 1966 | 95 | 79 | `1966.json` (95, 0.1 MB) |
| 1967 | 79 | 73 | `1967.json` (79, 0.1 MB) |
| 1968 | 752 | 664 | `1968.json` (752, 0.6 MB) |
| 1969 | 481 | 410 | `1969.json` (481, 0.4 MB) |
| 1970 | 188 | 167 | `1970.json` (188, 0.1 MB) |
| 1971 | 741 | 634 | `1971.json` (741, 0.5 MB) |
| 1972 | 1,262 | 1,089 | `1972.json` (1,262, 0.9 MB) |
| 1973 | 1,812 | 1,582 | `1973.json` (1,812, 1.3 MB) |
| 1974 | 1,789 | 1,558 | `1974.json` (1,789, 1.3 MB) |
| 1975 | 3,664 | 3,316 | `1975-1.json` (1,821, 1.3 MB), `1975-2.json` (1,843, 1.3 MB) |
| 1976 | 3,987 | 3,470 | `1976-1.json` (1,381, 1.0 MB), `1976-2.json` (1,249, 0.9 MB), `1976-3.json` (1,357, 0.9 MB) |
| 1977 | 2,051 | 1,472 | `1977.json` (2,051, 1.3 MB) |

By talk category: room_conversation 5,937, regular_class 4,971, morning_walk 4,583, interview 1,057, university_talk 132, arrival_address 110, initiation 94, festival 17.

## Knowledge over time — `timeline.json`

One file (`KgTimeline`, 0.1 MB) with mentions per year in the **dated** sources — talks (`l`) and letters (`t`) — for the 400
concepts most mentioned there and for all 34 domains. Verses and book chapters carry no date and are not on the time axis; the
file says so itself (`note`, `leftOut`). It carries no time stamp.

- `years`: every year from 1947 to 1977 without gaps (31 entries); all series are arrays aligned with it. Talks begin in 1966; before
  that the axis holds a few early letters. Year = the year of the date in `index/lectures.json` / `letters.json`, else the year
  of a partial date (`dp`). The same definition now feeds `Concept.byYear` and `DomainDetail.byYear`, so for every concept and
  domain `l[i] + t[i]` equals its `byYear` entry (`validate_kg.py` checks it).
- `units`, `parts`, `mentions` (each `{l, t}`): dated talks / letters per year, their parts (talk segments; a letter is one part)
  and the concept mentions in them, all concepts — the denominators for normalising. A concept counts once per part, so
  `concept.l[i] / parts.l[i]` is the share of that year's talk segments that mention it.
  Dated: 3,716 talks (22,948 segments, 239,939 mentions) and 6,488 letters (80,747 mentions).
- `concepts`: the 400 concepts with the most mentions in dated sources, most first (the last one has 103), each with `id`, `label`,
  `type`, `n` (dated mentions = the sum of its two series), `all` (mentions everywhere, as in `concepts/top.json`) and the series
  `l` and `t`. Label and type are the ones of `concepts/top.json`, so the page needs no second request.
- `domains`: the 34 domains in `manifest.domains` order; the series count the parts tagged with the domain; `n` = dated parts,
  `all` = `manifest.domains[].n`.
- `leftOut`: what is not on the axis — 20,301 verses (196,105 mentions) and 402 book chapters (1,145 parts, 22,537 mentions), which have no date
  by nature, and the units without a known year: 0 talks, 50 letters (528 mentions).

The table lists the years that have a dated unit; 1948, 1954, 1959 have none and are zeros in every series.

| year | talks | segments | letters | concept mentions (talks) | concept mentions (letters) |
|---|---:|---:|---:|---:|---:|
| 1947 | 0 | 0 | 3 | 0 | 59 |
| 1949 | 0 | 0 | 6 | 0 | 121 |
| 1950 | 0 | 0 | 1 | 0 | 7 |
| 1951 | 0 | 0 | 3 | 0 | 78 |
| 1952 | 0 | 0 | 2 | 0 | 22 |
| 1953 | 0 | 0 | 1 | 0 | 30 |
| 1955 | 0 | 0 | 9 | 0 | 129 |
| 1956 | 0 | 0 | 2 | 0 | 27 |
| 1957 | 0 | 0 | 4 | 0 | 69 |
| 1958 | 0 | 0 | 11 | 0 | 186 |
| 1960 | 0 | 0 | 2 | 0 | 36 |
| 1961 | 0 | 0 | 10 | 0 | 131 |
| 1962 | 0 | 0 | 1 | 0 | 10 |
| 1963 | 0 | 0 | 1 | 0 | 12 |
| 1964 | 0 | 0 | 6 | 0 | 62 |
| 1965 | 0 | 0 | 10 | 0 | 162 |
| 1966 | 121 | 1,078 | 37 | 9,831 | 511 |
| 1967 | 47 | 333 | 265 | 3,135 | 3,433 |
| 1968 | 158 | 1,387 | 525 | 13,306 | 7,589 |
| 1969 | 146 | 1,205 | 760 | 12,642 | 10,298 |
| 1970 | 86 | 409 | 685 | 4,532 | 9,500 |
| 1971 | 233 | 1,401 | 624 | 15,706 | 8,300 |
| 1972 | 411 | 2,454 | 659 | 27,611 | 8,987 |
| 1973 | 412 | 2,849 | 444 | 30,503 | 5,543 |
| 1974 | 447 | 2,627 | 690 | 28,689 | 7,999 |
| 1975 | 564 | 3,261 | 779 | 34,916 | 7,927 |
| 1976 | 703 | 3,871 | 743 | 40,628 | 7,459 |
| 1977 | 388 | 2,073 | 205 | 18,440 | 2,060 |

Most mentioned in dated sources: Kṛṣṇa (10,653), Kṛṣṇa consciousness (5,387), Kṛṣṇa consciousness movement (2,910), Śrī Caitanya Mahāprabhu (2,643), Individual soul (jīva) (2,592), Arjuna (2,236), Devotional service (bhakti) (2,057), Māyā (illusory energy) (1,868), Transmigration of the soul (1,722), Material body (1,668), Spiritual master (guru) (1,288), Brāhmaṇa (1,172).

## Data-quality observations

- **Skipped / malformed files**: none — every queued file parsed and was reduced. Unrecognised file names (not processed): `kg_extracted_v9_lectures`: `741007_SB_UNKNOWN_MĀYĀPUR_S01_rejected_empty.json`.
- **Parts with nothing extracted** (title pages, non-extractable sources): 15.
- 46 × claims without any text — dropped.
- 1,604 × domain tags given as objects (`primary_domain` / `secondary_domains`) — flattened.
- 3 × list fields holding something else — ignored.
- 15,587 × parts without `overall_status` (fallback: `postprocessing_status` → independent validation → validation report → `UNKNOWN`).
- 130 × stray top-level lists and objects that resumed runs left under other names (`concept_nodes_supplement…`, `relationship_records_final`, `additional_concept_nodes`, `_resume_relationship_records` …) folded into their family.
- **Citations**: 84,125 in total; **55,440 resolved** to a corpus verse file (65.9 %); 7,021 name one of the five books but no file matches
  (chapter-level or “general” references, and Śrīmad-Bhāgavatam from 10.14 onwards — cantos 10.14–90, 11 and 12 are not in the
  stage-3 mirror, which ends at 10.13); 21,664 are other
  scriptures (Upaniṣads, Brahma-saṁhitā, Purāṇas …) or carry no reference. Most frequent unresolved: `SB_10_84_13` ×294, `SB_11_5_32` ×129, `SB_12_13_1` ×113, `SB_11_3_21` ×111, `Bhagavad-gītā (general reference)` ×110, `SB_10_14_58` ×104, `SB_12_3_51` ×99, `SB_10_14_3` ×89, `SB_11_2_42` ×83, `SB_11_9_29` ×61, `SB_10_14_29` ×56, `SB_12_3_52` ×48, `SB_10_22_35` ×46, `Śrīmad-Bhāgavatam (general reference)` ×42.
- **Questions**: 308,060 extracted, 198,605 distinct after normalisation among those offered to the catalogue (one per chunk).
  They come almost only from verses and lectures: the v10 extractions (letters, prose) rarely fill `answers_questions`
  (354 letter chunks and 559 prose chunks have one), so letters and book chapters have few questions. These are the questions a
  passage *answers*, phrased by the extraction; the questions the audience actually *asked* in a talk are a separate raw family
  (`question_nodes`, lectures only), published as `asked/` — see *The questions people asked* above.
- **Status values are not uniform** (units by most common part status): `PASS_WITH_WARNINGS` 14,315, `PASSED_SELF_VALIDATION` 12,029, `EXTRACTION_COMPLETE_STAGING_ONLY` 881, `EXTRACTED_PENDING_REVIEW` 871, `OK` 576, `EXTRACTED_STAGING_ONLY` 442, `AUTO_REPAIRS_APPLIED_NEEDS_REVIEW` 376, `PASS` 365, `READY_FOR_STAGING` 243, `SUCCESS` 168, `EXTRACTION_COMPLETE` 119, `FAIL` 98, `EXTRACTION_COMPLETE_PENDING_REVIEW` 83, `READY_FOR_STAGING_NEEDS_SENIOR_REVIEW` 54 ….
- **Concept ids are fragmented**: 102,170 distinct ids for 539,856 mentions; only 28,068 occur at least twice and 17,251 at least three times.
  Each extraction minted its own ids, so one idea often lives under several ids; `merge_candidates` in the raw files could drive a
  reviewed merge later.
  Among the 17,251 searchable ids, **188 groups differ only by letter case** (`Concept_HareKrishnaMahaMantra` 582 / `Concept_HareKrishnaMahamantra` 348; `Concept_RathaYatra` 206 / `Concept_Rathayatra` 105; `Concept_Falldown` 123 / `Concept_FallDown` 68; `Concept_Yogamaya` 147 / `Concept_YogaMaya` 57; `Concept_BonaFideSpiritualMaster` 253 / `Concept_BonafideSpiritualMaster` 54; `Concept_Nondevotee` 152 / `Concept_NonDevotee` 51) and **871 names exist under more than one prefix**
  (`Concept_Krishna` 14,732 / `Person_Krishna` 527 / `Concept_KRISHNA` 10; `Concept_India` 725 / `Place_India` 526 / `Place_INDIA` 4; `Concept_CaitanyaMahaprabhu` 5,343 / `Person_CaitanyaMahaprabhu` 485; `Concept_SrilaPrabhupada` 670 / `Person_SrilaPrabhupada` 384; `Place_Bombay` 361 / `Concept_Bombay` 351 / `Place_BOMBAY` 4; `Concept_Vrndavana` 1,241 / `Place_Vrndavana` 339 / `Place_VRNDAVANA` 3). Besides these there are the transliteration variants (`Concept_Krishna` / `Concept_Krsna`, `Concept_CaitanyaMahaprabhu` /
  `Concept_SriCaitanyaMahaprabhu` / `Concept_LordCaitanya`). All of them are separate records here; nothing is merged by guesswork.
- **Review load**: <50 47, 50-59 52, 60-69 658, 70-79 5,264, 80-89 131,547, 90-94 153,289, 95-100 52,026 claims per confidence bucket.

### Raw data the digest does not carry

The builder reads the families the contract has a field for (`semantic_chunks`, `concept_nodes`, `claim_nodes`, `relationship_records`, `scriptural_source_nodes`, `analogies`, `refuted_views`, `process_chains`, `instructions`, `stories_or_events`, `siddhanta_validation_flags`, `validation_warnings`, `question_nodes`, `answer_nodes`;
also `domain_tags`, `independent_validation`, `source_record`, `validation_report`, `overall_status`, `postprocessing_status`). The raw files hold more.
`python3 scripts/kg/raw_census.py` measured it on `data/stage4` (2026-12-05, 50,888 files): non-empty top-level lists that are **not** in the
digest, as items (files).

| raw list | verses | lectures | letters | prose | what it is |
|---|---:|---:|---:|---:|---|
| `sanskrit_terms` | 258,352 (20,301) | 90,953 (21,772) | 18,970 (5,737) | 7,392 (1,118) | glossary entries (`iast`, `english_gloss`, `related_concepts`; in verses mostly the word-for-word synonyms). `Concept.sanskrit` comes from the concept nodes' own `sanskrit_labels` instead |
| `source_structure_nodes` | 142,535 (20,301) | 92,323 (22,946) | 17,762 (6,494) | 2,119 (1,145) | work / chapter / verse / segment hierarchy nodes — already known from stage 3 |
| `evidence_records` | 46,781 (20,301) | 132,501 (22,898) | 40,457 (6,482) | 11,840 (1,120) | short evidence phrases with pointers into the source text; a claim keeps only its `evidence_type` (`ev`) |
| `source_gap_report` | 57,264 (20,301) | 73,617 (22,922) | 31,134 (6,477) | 2,806 (1,125) | what the source lacked (no legacy transliteration, indistinct audio …) |
| `cross_segment_link_candidates` | — | 48,941 (22,479) | — | — | proposed links from a lecture segment to another segment (`topic_continued_in` …) |
| `repair_log` | 678 (529) | 6,011 (4,568) | 11,829 (6,494) | 1,759 (1,145) | log of the post-processing repairs |
| `cross_letter_link_candidates` | — | — | 8,539 (5,835) | — | proposed links from a letter to other letters (`refers_back_to` …) |
| `cross_chunk_link_candidates` | — | — | — | 1,965 (1,019) | proposed links from a prose chunk to other chunks |

Besides these, 34 other stray list names hold 130 items in all: 9 continuations of the lists above that a resumed run wrote
under another name (`evidence_records_CONTINUED`, `cross_segment_link_candidates_resume`, `cross_segment_link_candidates_resumed`, `cross_letter_link_candidates_CONTINUED`, `cross_letter_link_candidates_RESUME` …) and 25 fields of a single node that ended up at the top level of a
resumed file (`aliases`, `merge_candidates`, `defined_by_claim_ids`, `source_occurrence_refs`, `supported_by_evidence_ids` …). Pieces of a family the digest *does* carry are folded into it whatever the
name puts first (`concept_nodes_supplement`, `additional_concept_nodes`, `_resume_relationship_records` …).

Per-file metadata and validation objects that are not read either: `extraction_metadata`, `source_hierarchy`, `emergent_discoveries`, `quality_report`, `postprocessing`, `id_validation`, `siddhanta_risk_validation`, `relationship_direction_validation`.
`emergent_discoveries` holds the extraction's own proposals for new domains, node types and relationship types.

The talks' `question_nodes` / `answer_nodes` (what the audience asked) are not in this table any more: they are carried as the
**asked** family, described above.

### Domain-tag normalisation

Tags are folded (case, diacritics, punctuation, CamelCase / snake_case spelling) onto 34 canonical domains: the 29 standard ones
plus five that the extractions proposed often enough (Karma, Guru-tattva, Management, Avatāra-tattva, Sacred Geography). A fixed
alias table handles short forms (`Theology`, `Sacred History`, `Krishna-tattva` …); a free-form tag outside the table takes the
first known half of a compound (`Biography / Sacred History`), else a keyword rule (management / administration / logistics /
organisation → Management; biography → History / Sacred History; geography / pilgrimage → Sacred Geography; deity worship /
arcana → Sādhana and Practice; bhakti-tattva → Bhakti Science); anything else is dropped and counted below. `parts` = parts (files)
carrying the tag; the variant counts are occurrences wherever a tag is read for the core families (part, semantic chunk, concept
or catalogue item), so they can exceed the part count. (The tags of the claims that answer an audience question are normalised
the same way for `asked/`, but are not counted here.)

| canonical tag | parts | variants folded into it (occurrences) |
|---|---:|---|
| Bhakti Science | 31,907 | BhaktiScience (26), Bhakti`Science (1) |
| Theology / Bhagavat-tattva | 28,257 | Theology (1,336), Bhagavat-tattva (114), Kṛṣṇa-tattva (67), Theology / Bhakti-tattva (66), Krishna-tattva (29), Theology / Bhakti Science (12), Theology_Bhagavat_tattva (7), Krsna-tattva (6) |
| Epistemology | 21,118 | Epistemology / paramparā (3), Epistemology / Hermeneutics (1) |
| History / Sacred History | 20,337 | Sacred History (1,493), History (970), Biography (200), Biography / Sacred History (57), Biographical / Personal Health Context (7), History_Sacred_History (6), BiographyHealthCare (5), SacredHistory (4), Biography memory (3), Sacred History / Sacred History (2) |
| Sādhana and Practice | 19,068 | Sadhana and Practice (23,940), Deity Worship (70), Deity Worship / Arcana (24), SadhanaAndPractice (17), Sådhana and Practice (13), Deity Worship (arcana) (11), Deity Worship (Arcana) (6), Deity worship (3), Sadhana_and_Practice (3), Sadhana (1) |
| Ontology | 18,468 | — |
| Soteriology | 15,853 | — |
| Ethics and Character | 15,263 | EthicsAndCharacter (6), Ethics andCharacter (1) |
| Preaching and Mission Layer | 15,084 | PreachingAndMission (36), Preaching_and_Mission (16), Preaching_and_Mission_Layer (16), PreachingAndMissionLayer (12), Preaching and Mission (8), Preaching (4), Preaching and MissionLayer (1) |
| Philology and Sanskrit Semantics | 14,768 | Sanskrit Semantics (2) |
| Comparative Philosophy | 14,283 | ComparativePhilosophy (8), Comparative_Philosophy (2), Comparative`Philosophy (1), `Comparative Philosophy (1) |
| Psychology | 14,019 | Psychology / Bhagavat-tattva (1) |
| Consciousness Studies | 13,870 | ConsciousnessStudies (6) |
| Sociology | 12,327 | — |
| Jīva-tattva | 11,234 | Jiva-tattva (35,440) |
| Scriptural Citation Layer | 9,579 | ScripturalCitationLayer (2) |
| Cosmology | 9,523 | Cosmology / Yuga (1), Sankhya / Cosmology (1), Sāṅkhya / Cosmology (1) |
| Eschatology | 7,667 | — |
| Dharma and Duty | 7,586 | DharmaAndDuty (12) |
| Hermeneutics and Interpretation | 7,250 | Hermeneutics (20), HermeneuticsAndInterpretation (3) |
| Leadership and Political Science | 6,962 | Leadership_and_Political_Science (16), Management and Political Science (13), LeadershipAndPoliticalScience (12), Political Science (11) |
| Economics | 6,739 | — |
| Modern Commentary Layer | 6,150 | ModernCommentaryLayer (8) |
| Spiritual Psychology of Love | 6,119 | Spiritual Psychology (7), SpiritualPsychologyOfLove (6) |
| Aesthetics and Divine Art | 4,930 | AestheticsAndDivineArt (1) |
| Education | 3,189 | — |
| Anthropology of Life Forms | 3,161 | AnthropologyOfLifeForms (6) |
| Genealogy and Dynasties | 2,030 | — |
| Media and Communication | 1,871 | MediaAndCommunication (3) |
| Karma | 223 | — |
| Management | 142 | Leadership and Management (189), Management and Administration (69), Organisational Management (66), Management and Leadership (60), TEMPLE_ADMINISTRATION_AND_MANAGEMENT (33), MISSION_MANAGEMENT_AND_LOGISTICS (29), Mission Administration and Logistics (26), Temple Administration (24), DEVOTIONAL_INSTITUTIONAL_MANAGEMENT (23), Mission Administration (21) |
| Guru-tattva | 78 | — |
| Sacred Geography | 43 | Geography (164), Geography of Pilgrimage (13), Geography (proposed) (5), Geography of Holy Places (4), Geography of Sacred Places (4), geography (3), Geography_of_Dhama (2) |
| Avatāra-tattva | 34 | Avatara-tattva (179) |

Free-form tags outside the table are dropped from `tags` (counted here): 992 occurrences of 143 distinct tags. Most frequent: Publishing (74), Sankhya (58), Culture (39), Iconography (30), Cultural (23), Yoga (21), LegalAndPropertyAffairs (20), Pastoral Care (16), Publishing and BBT (16), Culture and Prasadam (15), NatureAndNaturalShelter (14), AgricultureAndFoodCulture (12), Culinary / Prasāda Preparation (12), Ecology (12), Jyotisa_VedicAstrology (12), Legal and Immigration (12), Personal Correspondence (12), Ayurveda_Health_Science (11), Cultural/Astrological context (11), Health (11), Health and Medicine (11), Health_And_Ayurvedic_Medicine (11), Medicine_Ayurveda_Health_Science (11), Sacred Architecture and Construction Ritual (11), Health Science / Medicine (10), HealthAndBodilyCare (10), Health_And_Ayurvedic_Medicine (proposed) (10), MEDICAL_AYURVEDIC_CARE (10), PracticalHealthcareDecision (10), Renunciation (10).

## Contract notes

- No field or path of `src/lib/kg.ts` is missing or renamed. The file `build_report.json` is not part of the contract (it is
  this report's data). `asked/**` and `timeline.json` were added to the contract without touching an existing export: the types
  `KgAskedIndex`, `KgAskedItem`, `KgAskedAll`, `KgAskedRow`, `KgSeries`, `KgTimeline` and the hooks `useKgAskedIndex()`,
  `useKgAsked(shardId)`, `useKgAskedAll()`, `useKgTimeline()`. The manifest does not list them; each carries its own totals.
- Concepts mentioned only once have **no record** (by design: full records need ≥ 2 mentions). A unit part can therefore list a
  concept id for which `useConcept(id).data` is `undefined`; the part itself carries the label and type.
- Catalogues hold the best-scored subset that fits the budget, not every extracted item (see the tables above).
- The contract maxima of a concept record (`related` ≤ 24, `claims` ≤ 12, `sources` ≤ 60) are reached only by the most mentioned
  concepts; the rest carry the caps of their tier (table above). All arrays are always present, possibly empty.
- The size budget is counted the way `du -sh public/kg` counts (4 KB blocks). If the limit were meant for the payload (sum of
  file sizes), `--budget-mode bytes` would free about 36.3 MiB for richer concept records and larger catalogues (the per-part byte
  budgets `UNIT_FILE_BUDGET` / `PART_BUDGET` at the top of the script could then be raised as well).
- `rel` in `links.json` and `Concept.related` is the extraction's own relationship vocabulary, upper-cased, with a few synonyms
  folded; it is free-form (16,568 distinct names in the raw data) — treat it as a label, not as an enum. `CO` = co-occurrence only.
- `KgSrc[2]` / `KgPart.seg`: lecture segment number as in stage 3 (`segment_index`, 1-based → `to.lecture(id, seg)`), prose chunk
  number (`…_IC_003` → 3); `null` for verses and letters.
- `Concept.byYear` and `DomainDetail.byYear` count dated units only (lectures and letters); a unit with a partial date counts
  under its year. `timeline.json` gives the same numbers split into talks and letters.
- `CatalogItem.extra` is omitted for questions (it is optional in the contract) and present, possibly empty, elsewhere.
- `KgPart.questions` and the questions catalogue are the chunks' `answers_questions` (questions a passage answers). The lecture
  files' `question_nodes` / `answer_nodes` (what the audience asked, and which claims answered it) are the `asked/` family; a
  unit file does not repeat them. `manifest.counts.questions` counts the former only.
- An asked item's `a[i]` comes from the same claim node as the claims of `unit/l/{talk}.json` at that segment, but it cannot be
  looked up there: a talk segment's unit part keeps only its one or two highest-confidence claims within its byte budget and
  may show them cut shorter. Of the 26,488 answering claims shown in `asked/`, 5,324 (20.1 %) stand word for word in the unit file, 2,096
  (7.9 %) in a shorter cut and 19,068 (72.0 %) not at all. `asked/` is therefore the only place where most of them can be read.
- `Concept.byBook` mixes verse books and lecture collections under the same codes (`BG`, `SB`, `CC`), as specified; `CONV` and the
  prose book codes are separate keys. Letters contribute to `byKind` / `byYear` only.
- `tags` only ever contain the canonical domains of `manifest.domains`; every one has `domains/{slug}.json`, and the slug is
  `fold(tag)` with non-alphanumerics → `-`.
