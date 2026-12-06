# Stage 3 ↔ stage 4 links and coverage

The site owner's requirement:

> "We need to ensure for every stage 3 file, the corresponding stage 4 file is also linked. And we need to show whether,
> for the stage 3 file, the corresponding stage 4 file exists. And even we may have to show the summary statistics of
> that also."

What answers it:

| Part of the requirement | Where |
| --- | --- |
| every stage 3 file linked to its stage 4 file(s) | `scripts/build_coverage.py` → `public/index/stage4/**`; the page `/stage4/:kind/:id`; `<Stage4Card>` on every item page; `<Stage4Pair>` in the source browser |
| does the stage 4 file exist | status on each of those (complete / partial / missing / not extracted yet / not to be extracted), per part (segment, chunk) on `/stage4/:kind/:id`; `<Stage4Dot>` for lists |
| summary statistics | `/pipeline` (all collections) and `/pipeline/:collection`; `<PipelineTeaser>` on the home page |

Stage 3 is the source corpus (`public/corpus/stage3/**`, 32,705 JSON files). Stage 4 is the set of knowledge-graph
files extracted from it by AI (`data/stage4/**`, 50,977 JSON files, 5,969,366,183 bytes at `3026e50e40f0`). **Every stage 4 file is
AI-extracted and pending review**; the pages say so wherever stage 4 is shown, and nothing from stage 4 is presented
as a quotation of Śrīla Prabhupāda. Nothing described here writes into `public/corpus/stage3/` or `data/stage4/`.

## Numbers (stage 4 at `zelarhq/kkce-kg-poc@3026e50e40f0`, tables built 2026-12-06 08:07 UTC through `scripts/build_all.py`)

> The figures in this document were copied by program from `public/index/stage4/summary.json` (`generatedAt`
> 2026-12-06T08:07:15Z, `source.commit` 3026e50e40f0) and no script refreshes them. The pages read that file, so they
> are always current; before quoting a figure from here, compare `generatedAt` and `source.commit` with the file.

| Collection | Stage 3 files | With all their stage 4 | Without | Parts found / expected | Stage 4 files | Bytes |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Verses & purports | 20,301 | 20,301 (100%) | 0 | 20,301 / 20,301 verses | 20,301 | 2,014,028,974 |
| Lectures & conversations | 3,854 | 3,854 (100%) | 0 | 23,773 / 23,773 segments | 22,949 | 2,987,848,941 |
| Letters | 6,582 | 6,582 (100%) | 0 | 6,582 / 6,582 letters | 6,582 | 757,526,476 |
| Prose books | 402 | 402 (100%) | 0 | 1,145 / 1,145 chunks | 1,145 | 209,961,792 |
| Vaiṣṇava songs | 1,566 | 0 (not extracted yet) | 1,566 | 0 / 1,731 chunks | 0 | 0 |
| **All** | **32,705** | **31,139 (95.2%)** | **1,566** | **51,801 / 53,532** | **50,977** | **5,969,366,183** |

How it got here: stage 4 at `1bca1210a` had 50,868 files (31,032 stage 3 files with their stage 4; 2 lectures and 105
letters without). Commit `4e46cc2a89e2` added 21 files — 17 letters and the 4 segments of the Toronto initiation address
of 18 June 1976 (`760618_CONV_TORONTO_B`) — 50,889 files, 88 letters without. Commit `4dae31fe7d87` (synced 21:09 UTC
on 5 Dec) added 44 letter files (1 of October, 16 of November 1974; 7 of March, 11 of April 1975; 7 of November, 2 of
December 1976). Commit `3026e50e40f0` (04:43 UTC on 6 Dec, synced 08:03) added the last 44 (3 of November and 30 of
December 1974, 1 of January and 10 of May 1975): since then every letter has its stage 4 file. Neither commit changed
or removed a file (`public/index/changelog_stage4.json`). Stage 3 has not changed upstream since commit `b25a86038f61`
(5 Dec, 17:15 UTC; the sync of 6 Dec 07:52 found the branch at `3026e50e40f0`).

* No stage 3 file has only part of its stage 4 files (partial: 0).
* Lectures: segments are counted once per stage 3 file. The 138 alias twins share their 825 segments with the file
  they duplicate, so 23,773 segments are 22,948 distinct segment ids, each with its file; the one extra
  `_rejected_empty` file (below) makes 22,949 files in the folder.
* Orphans (a stage 4 file whose source id no stage 3 file declares): **0**. Unreadable stage 4 files: 0.
* One file does not follow the naming rule: `kg_extracted_v9_lectures/741007_SB_UNKNOWN_MĀYĀPUR_S01_rejected_empty.json`
  (a rejected, empty extraction kept beside the regular file of the same segment). It is listed, not counted as coverage.
* Quarantined upstream (`data/stage4/_quarantine/`, not counted): **19** lecture files of batch
  `conv_id_repair_20261205_202324`. Its README calls them "outputs superseded by the CONV_v2 alias-id repair":
  15 marked `orphan` ("id no longer declared by any manifest — duplicate content, kept under the twin id":
  `691224_CONV_BOSTON_S02`…`S12` and `760618_CONV_TORONTO_B_S05`…`S08`) and 4 marked `wrong` ("id held another
  recording's text after a segment_id collision": `760618_CONV_TORONTO_B_S01`…`S04`; the mirror now holds new
  extractions under these four names). **The mirror leaves `_quarantine/` out; the sync records its names, sizes and
  reasons in `data/stage4_quarantine.json`, and the list is read from that record** (`orphans.json →
  quarantined.source` is `record`, with the record's `commit`, `3026e50e40f0` today; the page says where the list comes
  from). Until a sync has written the record, the previous run's list is carried over unchanged (`source` `folder`,
  `carried: true`). The record of 08:03 on 6 Dec holds exactly these 19 files and the README.
* Songs: there is no stage 4 folder for songs. 1,547 songs (1,731 chunks) wait for extraction; 19 are marked upstream as
  not to be extracted (15 link only, 2 content duplicates, 2 not extracted) and have no chunks.
* Sizes on the pages use decimal units (kB, MB, GB = 1,000ⁿ bytes; `s4Bytes` in `src/lib/stage4.ts`), so 5,969,366,183
  bytes reads "5.97 GB".

The numbers are never typed into the pages: they are read from `public/index/stage4/summary.json`.

## How a stage 3 file is linked to stage 4

File pattern: `data/stage4/{folder}/{partId}{suffix}`, served to the site at `{STAGE4_BASE}/{folder}/{file}`
(`STAGE4_BASE` = `import.meta.env.VITE_STAGE4_BASE ?? "/corpus/stage4"`; the Vite dev server and the deployment's data
proxy both map `/corpus/stage4/x` to `data/stage4/x`).

| Collection | kind | Stage 3 folder | Stage 4 folder | Suffix | A stage 3 file has one stage 4 file per … |
| --- | --- | --- | --- | --- | --- |
| verses | `v` | `verses/{BOOK}/` | `kg_extracted_v8` | `_kg_v8_claude.json` | file: partId = file stem (`BG_2_13`) |
| lectures | `l` | `lectures/{BG,SB,CC,CONV}_v2/` | `kg_extracted_v9_lectures` | `_kg_v9_claude.json` | segment: partId = `segments[].segment_id`, by default `{lectureId}_S{nn}` |
| letters | `t` | `letters/` | `kg_extracted_v10_letters` | `_kg_v10_claude.json` | file: partId = file stem |
| prose | `b` | `other_texts/{BOOK}/` | `kg_extracted_v10_prose` | `_kg_v10_claude.json` | chunk: partId = `chunks[].chunk_id`, by default `{chapterStem}_IC_{nnn}` |
| songs | `s` | `songs/` | none yet | – | chunk: partId would be `chunks[].chunk_id` (`{songId}_IC_{nnn}`) |

The link is made through the **ids the stage 3 file declares itself**, not through its file name. File names alone give
wrong answers here:

* **Alias twins — 138 lecture files.** Two stage 3 files hold the same recording with identical `segments`
  (`660330_PU_NEW_YORK` ≡ `660330_CONV_NEW_YORK`). The segment ids carry the other file's id, so the alias shares that
  file's stage 4 files. Rows: flag `alias`, `sameAs`; detail: `same`. The knowledge digest has one unit per recording,
  under the owner's id, so the knowledge link of an alias goes to the owner (`S4Item.kgId`).
* **Older segment ids — 5 Bhagavad-gītā lectures, 71 files.** `660302_BG_2_7_NEW_YORK` has segments named
  `660302_BG_02_07_NEWYOR_S01`… (also `681219_BG_02_62_LOSANG`, `721009_BG_02_44_HONOLU`, `730221_BG_02_09_AUCKLA`,
  `730226_BG_02_12_JAKART`).
* **Split prose chapters — 12 part files of 3 chapters** (`KRSNA_CH86_P1`…`P5`, `SSR_CH01_P1`…`P3`, `SSR_CH06_P1`…`P4`).
  The chunk numbering runs on across the parts and the chunk ids carry no `_P{n}`: `KRSNA_CH86_P2` owns
  `KRSNA_CH86_IC_008`…`014`.
* Matching by file name alone would report 143 lectures as having no stage 4 (the truth is 0), 12 prose chapter parts as
  missing (the truth is 0) and 72 lecture files + 68 prose files as orphans (the truth is 0).

Every stage 4 file is also opened and the source it states in its own JSON is compared with its file name
(`report.statedIds`, `report.disagreements` in `summary.json`; examples in `orphans.json`):

* The id field that decides the link agrees with the file name in all files except **2 lecture files**, which state
  their segment id without diacritics: `740212_BG_4_4_VṚNDĀVANA_S08` (states `740212_BG_4_4_VRNDAVANA_S08`) and
  `740810_SB_1_5_29_VṚNDĀVANA_S01`. No stage 3 file has the stated id, so the file name was followed.
* Secondary id fields differ more often, without consequence for the links (per-field counts at `3026e50e40f0`, the
  same as at `4dae31fe7d87`:
  `summary.json → report.statedIds`): 201 verse files give a verse *range* as `source_hierarchy.verse_id`
  (`BG_10_04` → `BG_10_04_05`; 2 of them, `BG_1_16` and `BG_1_32`, also as `source_id`); `source_record.source_id`
  differs in 862 lecture files — it names the lecture instead of the segment in 797, the id of another recording of
  the same day (an alias twin) in 22, and the segment without diacritics in 43 (counted from the files themselves, the
  `LECTURE_` prefix set aside as the script does) — and names the chapter or book instead of the chunk in 389 prose
  files; 46 lecture files differ in `extraction_id` (45 of them write the same id without diacritics)
  and 40 in `canonical_source_id`; letter `LTR_19670130_JADURANI_001` has `source_hierarchy.letter_id` = `LTR_19670130_JADURANII_001`
  and letter `LTR_19750714_JAYAPATAKA_001` has `source_record.source_id` = `…_001_SRC`.

Status of one stage 3 file (`S4Status`):

| Status | Meaning |
| --- | --- |
| `complete` | every part has a stage 4 file |
| `partial` | some parts have one (none today) |
| `missing` | none has one, although the collection has a stage 4 folder (none at `3026e50e40f0`; 44 letters at `4dae31fe7d87`) |
| `pending` | "not extracted yet": the collection has no stage 4 folder (songs) |
| `excluded` | "not to be extracted": the stage 3 file has no chunks by upstream decision (19 songs) |

A stage 4 file that exists but holds no concept node and no claim node counts as existing and is flagged `empty`.
`summary.json` gives both bases: `empty` counts stage 4 files — 81: 64 in the talks (63 talk segments and the one stray
`_rejected_empty` file described above), 14 prose chunks, 3 letters — and `emptyParts` counts parts — 80 (talks 63
segments). `flagged` gives, per collection and flag, how many texts carry it: talks with an empty segment 63, talks
whose files lack a standard section 79 (for 75 files: alias twins share their files), prose chapters 20 (for 21
files), letters 35. The reasons empty files give for themselves include a chunk that is only a book or chapter title,
a segment without transcript, and audio-only Bengali or Hindi.

## `scripts/build_coverage.py`

```
python3 scripts/build_coverage.py [--stage3 DIR] [--stage4 DIR] [--out DIR] [--jobs 3] [--cache FILE] [--commit SHA]
                                  [--quarantine FILE] [--limit N] [--quiet]
```

| Option | Default | |
| --- | --- | --- |
| `--stage3` | `public/corpus/stage3` | read only |
| `--stage4` | `data/stage4` (a clone named by `KCKE_STAGE4_FALLBACK` only when that variable is set and `data/stage4` is missing or holds fewer files; it has no default) | read only |
| `--out` | `public/index/stage4` | the only place written |
| `--jobs` | 3 | worker processes |
| `--cache` | none | a JSON file with per-file results (keyed by name, size, mtime): a re-run reads only new or changed files |
| `--commit` | recorded in `data/SOURCE_stage4.json`, else `public/corpus/SOURCE.json` | written into `summary.json` |
| `--quarantine` | `data/stage4_quarantine.json` | the sync's record of upstream's `_quarantine/` (read only) |
| `--limit N` | – | debugging: first N files of each folder; writes nothing unless `--out` is given |

* Pure standard library. `scripts/build_all.py` runs it as the `coverage` builder with `--stage3 --stage4 --out --commit`
  and records the run in `public/index/build_state.json` only when `scripts/validate_coverage.py` (read only: checks
  the index against itself and against both mirrors, every figure derived a second way; exit 1 on any difference)
  passes; `python3 scripts/build_all.py --only
  coverage` is the way to rebuild so that the index counts as current. The builder's key includes the hash of this
  script, of the stage 3 and stage 4 checksum lists, the stage 4 commit and the quarantine record, so an edit to the
  script or a sync that changes files makes `coverage` stale again (`python3 scripts/build_all.py --list` shows it).
* Idempotent: a file is rewritten only when its bytes change, files that no longer belong are removed, and
  `generatedAt` is kept when nothing else changed (`summary.fingerprint`). An unchanged tree gives
  "0 written, 503 unchanged".
* Defensive: an unreadable or malformed file is counted and listed, never fatal.
* Time: 31 s for a cold run that parses all of stage 4 (5.96 GB then; measured through `build_all.py`, 3 workers on 4
  cores, files in the operating system's cache); 8–14 s with a warm `--cache`. On a machine under heavy load a cold run
  takes minutes: the data run of 6 Dec 08:07 took 94 s (`summary.json → report.seconds`).
* `_quarantine/` is read, in this order, from the folder itself when the stage 4 tree given holds it (a clone), from
  the sync's record `data/stage4_quarantine.json` (`--quarantine`), from the clone `KCKE_STAGE4_FALLBACK` names (if
  set); else the list of the previous run is carried over unchanged and marked `carried` in `orphans.json`
  (`quarantined.source` says `folder` or `record`).

### Output: `public/index/stage4/` (503 files, 11,546,627 bytes at `3026e50e40f0`)

| File | Bytes | Content |
| --- | ---: | --- |
| `summary.json` | 120,892 | totals, per-collection numbers and breakdowns, group sets for the coverage maps, the machine-readable report |
| `verses.json` | 1,308,787 | one column-oriented row per stage 3 file ("rows file") |
| `lectures.json` | 547,704 | same |
| `letters.json` | 717,235 | same |
| `prose.json` | 45,741 | same |
| `songs.json` | 177,864 | same |
| `detail/{kind}/{shard}.json` | 495 files, 8,549,680 in all; median 7,910, largest 185,622 | every stage 3 file of the shard with each of its parts and all 22 counts |
| `missing.json` | 58,628 | ids without (or with partial) stage 4, per collection |
| `orphans.json` | 20,096 | orphans, unexpected file names, unreadable files, quarantined files, alias twins, id disagreements |

(`report.outputFiles` in `summary.json` counts all 503 files; `report.outputBytes`, 11,425,735, leaves out
`summary.json` itself.)

The TypeScript types in `src/lib/stage4.ts` are the contract (`S4Summary`, `S4Rows`, `S4DetailShard`, `S4Missing`,
`S4Orphans`).

**`summary.json`** — `schema`, `generatedAt`, `source {repo, commit, path}`, `notice`, `naming {pattern, rules}`,
`countKeys` (22), `mainKeys` (12), `countLabels`, `verdicts`, `states`, `flags`, `totals`, `order`, `collections`,
`report`, `fingerprint`. Per collection: `key`, `kind`, `label`, `part`, `partPlural`, `folder`, `suffix`,
`stage3Files`, `complete`, `partial`, `none`, `excluded`, `parts {expected, found, distinctExpected, distinctFound}`,
`stage4Files`, `stage4Bytes`, `orphans`, `unexpected`, `unreadable`, `quarantined`, `empty`, `aliases`,
`explicitNames`, `structureIssues`, `counts` (22 sums), `versions`, `prompts`, `models`, `efforts`, `modelSelfReports`,
`review {requiresReview, readyForStaging, readyForCanonical, seniorReview, verdictSource, verdicts, nodes, …}`,
`dates {field, kind, first, last, known, byDay}`, `groups[]`, `notes[]`, `rowsFile`, `rowsBytes`.
A group set is `{by, label, cols, items, cell?, sections?}` with one tuple per group in `items` (columns named by
`cols`: key, label, section, files, complete, partial, none, expected, found, bytes and the 12 main counts). Sets:
verses by chapter (296) and book; lectures by month (130), year, collection folder and category; letters by month
(188) and year; prose by chapter (402) and book; songs by songbook (26) and extraction plan.

**Rows file** — `collection`, `kind`, `n`, `folder`, `suffix`, `countKeys`, `verdicts`, and parallel arrays of length `n`:

| Key | |
| --- | --- |
| `cols.id` | stage 3 file stem, in corpus order |
| `cols.st` | 0 none · 1 partial · 2 complete |
| `cols.found`, `cols.exp` | parts with a stage 4 file / parts expected |
| `cols.bytes` | bytes of the stage 4 files |
| `cols.fl` | flag bits: 1 alias · 2 empty · 4 explicit · 8 excluded · 16 quarantined · 32 unreadable · 64 extra · 128 irregular |
| `cols.v` | index into `verdicts` of the worst verdict among the parts, −1 when there is none |
| `counts.{12 main keys}` | chunks, concepts, claims, rels, cites, questions, analogies, refuted, instructions, stories, chains, terms |
| `gi.{set}` | index of the item's group in the set of that name in `summary.json` |
| `label`, `date` | title and ISO date where the collection has them |
| `missing[id]` | 1-based numbers of the parts without a file (partial items only) |
| `files[id]` | the stage 4 file names, when they do not follow the default rule (alias twins, older ids, split chapters) |
| `sameAs[id]` | owner id of an alias twin (lectures) |

File names of an item without a `files` entry follow the rule: `{id}{suffix}` (verses, letters), `{id}_S{nn}{suffix}`
(lectures), `{id}_IC_{nnn}{suffix}` (prose). `s4RowFiles(rows, id)` does this.

**Detail shard** — `detail/{kind}/{shard}.json`, shard by `s4Shard(kind, id)` (the mirror of `shard_of()` in the
script): verse chapter (`BG_2`, `SB_1_02`, `CC_ADI_01`, `ISO`, `NOI`), lecture month (`7406` = YYMM), letter year
(`1974`, `undated`), prose book (`KRSNA`), first character of a song id (`A`). Keys: `kind`, `shard`, `folder`,
`suffix`, `partCols`, `verdicts`, `versions`, `models`, `dates`, `items`. An item:

| Key | |
| --- | --- |
| `p` | one tuple per part, columns named by `partCols`: part, state (index into `summary.states`: missing, present, empty, unreadable), bytes, words, verdict, version, model, date (the last four are indexes into the shard's lists, −1 = none), file (only when the name is not `part + suffix`), lack (number of standard sections the file lacks), then the 22 counts. A missing part is the short tuple `[part, 0, 0, words]`, with a trailing `1` when its file sits in the upstream quarantine. |
| `rel` | path of the stage 3 file below `public/corpus/stage3/` |
| `t`, `d` | title — a prose chapter without a chapter title is labelled by its section ("Foreword": `BG_FOREWORD_DIMOCK`, `LCFL_FOREWORD`, `SSR_FOREWORD`); ISO date (lectures, letters) |
| `e` | verses: the last verse of a file that holds several (628 files; the title reads "SB 5.16.13–14") |
| `same` | owner id of an alias twin |
| `x` | other stage 4 files of the item that are not counted (`{file, bytes, part, note}`) |
| `folder` / `book` | lecture collection folder / prose book |
| `split` | `[part number, parts]` of a split chapter |
| `plan`, `dup` | songs: upstream extraction plan; id of the song this one duplicates |

`s4DecodeItem(shard, id)` turns an item into an `S4Item` with named fields, file names, repository paths and URLs.

**`missing.json`** — `collections.{key} = {none: [ids], partial: {id: [part ids]}, excluded: [ids]}` and `totals`.

**`orphans.json`** — `orphans[]`, `unexpected[]`, `unreadable[]`, `quarantined {source, path, files[{file, batch,
bytes, part, collection, reason, stage3}]}`, `aliases[{collection, alias, sameAs, parts}]`,
`disagreements {counts, examples}`.

## `src/lib/stage4.ts`

| | |
| --- | --- |
| hooks (TanStack Query, `staleTime: Infinity`) | `useStage4Summary()`, `useStage4Rows(collection)`, `useStage4Shard(kind, id)`, `useStage4Missing()`, `useStage4Orphans()` |
| one item, full | `useStage4For(kind, id)` → `{ data: S4Item \| null \| undefined, isLoading, isError }` (`null` = no stage 3 file with this id); one detail shard |
| one item, light | `useStage4Status(kind, id)` → `S4RowStatus \| null \| undefined`; the item's shard, or the rows file once it is loaded or more than six shards of a kind were asked for; waits until the browser is idle |
| a whole list | `useStage4Lookup(kind)` → `{ ready, get(id) }`; one rows file |
| routes | `s4To.dashboard()` `/pipeline`, `s4To.collection(key)` `/pipeline/{key}`, `s4To.item(kind, id)` `/stage4/{kind}/{id}` |
| paths | `s4RawUrl(folder, file)` (percent-encodes the file name: many contain diacritics), `s4RepoPath(folder, file)`, `s4FromPath(stage3Path)` → `{kind, id, rel}` |
| helpers | `s4Shard`, `s4RowStatus`, `s4RowFiles`, `s4DecodeItem`, `s4StatusOf`, `s4FlagNames`, `s4Groups`, `s4Bytes`, `s4Pct` (never rounds a gap away: 99.96% reads "99.9%") |

## Pages — `src/features/pipeline/`

Routes are exported as `pipelineRoutes` (and `routes`) from `src/features/pipeline/routes.tsx`, lazy-loaded, and are
mounted with the other features' routes in `src/components/Site.tsx` (`import { routes as pipeline } from
"@/features/pipeline/routes"` … `...pipeline`).

The pages speak to readers in plain words — a text "has its knowledge file", is "waiting", or none is "planned"; the
terms of the people who run the extraction (stage 3, stage 4, orphans, quarantine, alias twins …) are kept for a closed
**Technical details** section at the foot, each explained there (`src/features/pipeline/PipelinePage.tsx`,
`Maintainers.tsx`). Every number is read from `summary.json` (and a collection's rows file for its list).

* **`/pipeline`** ("Extraction coverage") — the headline figures; **By collection**: one line for each complete
  collection and, for each collection with texts still waiting, a figure of where they are (every mark leads to the
  list of its texts); **Technical details** (closed): the figures of the run, the exceptions in full (orphans,
  quarantined, unexpected names, id disagreements, alias twins, empty files, files lacking sections — fetched only when
  opened), what the files contain, their verdicts, when they were extracted and with which extractor, the coverage map
  of every group, and the naming rule.
* **`/pipeline/:collection`** (`verses`, `lectures`, `letters`, `prose`, `songs`) — the same for one collection, plus
  **Every …** (`#list`): a table of every text with status filter, search, flag filter, grouping and sorting; each title
  opens the text's knowledge file and status, "Read" opens the text.
  Page state lives in the URL: `st`, `q`, `fl`, `sort`, `by` + `g` (the list) · `c`, `m`, `mby`, `view` (technical
  details).
* **`/stage4/:kind/:id`** — one stage 3 file beside its stage 4 file(s): both paths, whether each part exists, the
  summary statistics of the item (12 main counts and 10 further ones), every part with its counts and verdict, a raw
  JSON viewer per file (fetched on demand; copy, download, expand levels), links to the stage 3 page, the stage 3
  source JSON and the knowledge view. Kinds: `v` verse, `l` lecture or conversation, `t` letter, `b` book chapter,
  `s` song.

Charts follow the site's chart tokens: state is drawn with the status colours **and** a shape (solid = complete,
hatched = partial, empty track = none, dashed outline = not extracted yet), each collection has its own collection
colour (`SERIES` in `src/features/pipeline/parts.tsx`: `--c-verses`, `--c-lectures`, `--c-letters`, `--c-books` for
the prose books, `--c-songs`), magnitude uses one hue. Each chart has a legend, a table view and hover/focus tooltips.

## Components for other features

```tsx
import { Stage4Card, Stage4Dot, Stage4Pair, PipelineTeaser, useStage4Lookup } from "@/features/pipeline";
```

| Mount | Where it belongs | Cost |
| --- | --- | --- |
| `<Stage4Card kind="v" id={verseId} />` | an item page (`kind`: `v`, `l`, `t`, `b`, `s`) | one detail shard |
| `<Stage4Dot kind="l" id={lectureId} />` | a list row; add `link` to make it open the stage 4 page, `showLabel` for words | the item's shard, or the rows file in a long list, when idle |
| `const s4 = useStage4Lookup("l");` … `<Stage4Dot kind="l" id={id} status={s4.get(id)} />` | a long list, one request for the whole collection | one rows file |
| `<Stage4Pair path={relPath} />` | beside a stage 3 source file; `path` relative to the stage 3 root (`verses/BG/BG_2_13.json`); renders nothing for other paths | one detail shard |
| `<PipelineTeaser />` | the home page | `summary.json` |

All of them render nothing for an id that is not a stage 3 file or when the index cannot be loaded.

Mounted today (6 December; `Stage4Card`, `Stage4Pair` and `PipelineTeaser` through the lazy, error-bounded wrappers in
`src/components/Guarded.tsx` and `src/features/home/embeds.tsx`): `Stage4Card` on the verse, lecture, letter, prose
chapter and song pages; `Stage4Pair` in the source browser (`/source/…`); `PipelineTeaser` on the home page;
`Stage4Dot` in the letter lists, beside a letter that has no knowledge file yet (`src/features/letters/layer.tsx`,
`NoLayerMark`), and on day pages, in each text's "Knowledge file" link (`src/features/timeplace/DayPage.tsx`).

## What the data shows

Figures of the tables at `3026e50e40f0` (built 2026-12-06 08:07 UTC; see the note under "Numbers").

* **Missing stage 4 — none.** Every verse, talk, letter and prose chapter has all its stage 4 files; only the songs wait
  (no stage 4 folder yet). The last 44 letters without (3 of November and 30 of December 1974, 1 of January and 10 of
  May 1975) came with `3026e50e40f0`; the 44 of `4dae31fe7d87` had closed October 1974, March and April 1975,
  November and December 1976. `missing.json` and `/pipeline/letters?st=missing` list nothing now.
  No lecture is missing either: `760618_CONV_TORONTO_B` and its alias twin `760618_IN_TORONTO` were the two missing
  ones until their four segment files arrived with `4e46cc2a89e2` (the earlier files under these names had been
  withdrawn upstream as `wrong`, see the quarantine above).
* **Extraction of letters** went on upstream until the last sync: the letter files carry extraction dates from
  2026-10-15 to 2026-12-06 (the extractor's own stamps), and each of the last three syncs brought new letter files.
* **Review state.** 50,976 of 50,977 files are flagged `requires_review` (the one without the flag is the
  stub of segment `741007_SB_UNKNOWN_MĀYĀPUR_S01`, made by `not_extracted_no_content`; the stray `_rejected_empty`
  file beside it carries the flag); none is marked ready for the canonical graph; 40,694 are marked ready for staging;
  35,967 ask for senior review. Verdicts — verses (independent validator, 2026-09-14): PASS 6,573 · PASS_WITH_WARNINGS
  13,081 · FAIL 647; the other collections report on themselves: lectures 36 · 22,849 · NEEDS_REVIEW 15 ·
  NON_EXTRACTABLE_SOURCE 15 · UNKNOWN 34; letters 3 · 6,528 · 34 · 1 · 16; prose 15 · 1,087 · 23 · 5 · 15.
* **Contents.** 292,750 semantic chunks, 540,324 concept nodes, 343,101 claim nodes, 747,886 relationship records,
  84,242 scripture citations, 16,993 question nodes, 33,973 analogies, 34,127 refuted views, 106,833 instructions,
  54,649 stories and events, 39,855 process chains, 375,890 Sanskrit terms.
* **Irregular files.** 81 empty extractions (above); 131 files lack one or more standard sections (lectures 75,
  letters 35, prose 21).
* **Model.** `claude-opus-4-8` in every file (one stub says `not_extracted_no_content`); in 3,318 files the model had
  named itself differently and the pipeline's own stamp differs from it.
* **Dates.** Verse files carry no extraction time, only the validation date; lecture files record none.
* **Knowledge digest.** `public/kg/` was built from the same commit, `3026e50e40f0`, at 08:11:53 UTC — under five
  minutes after these tables (`public/kg/manifest.json → generatedAt, source`), so the two agree. A unit
  `public/kg/unit/{kind}/{id}.json` exists for every item with stage 4 and for no other, alias twins apart (files on
  disk: verses 20,301, lectures 3,716, letters 6,582, prose 402). The 138 lectures without a unit are exactly the 138
  alias twins: a twin has no unit of its own, and its "Knowledge view" link opens the unit of the id it shares its
  files with (`760618_IN_TORONTO` → `760618_CONV_TORONTO_B`). `docs/KG_PIPELINE.md` is generated from
  `public/kg/build_report.json` by `scripts/kg/pipeline_doc.py`, the `kgdoc` step that `build_all.py` runs after every
  digest build in a session (not on GitHub); it was last written at 08:12 for `3026e50e40f0`. Whenever these tables
  are newer than the digest, an item that has just got its stage 4 has a status here but no knowledge unit until
  `python3 scripts/build_all.py --only kg` has run: its "Knowledge view" link then leads to a page that says "No
  knowledge layer for this item yet".
* **Development server.** A Vite dev server that was already running when a build created new files under `public/`
  did not serve them: it answered with the app's HTML page until it was restarted (seen with the unit files created at
  19:54). Files that already existed are served with their new content. Restart a running dev server after a build
  before judging a page by it.

## When upstream changes

* New or changed stage 4 files come in through `scripts/ops/sync_source.sh` (`docs/DATA_PIPELINE.md`), whose
  `build_all.py` run re-makes `coverage`, then `kg`, `kgcensus` and `kgdoc` — nothing else is needed. By hand, after
  a sync made with `SKIP_BUILD=1`: `python3 scripts/build_all.py --only coverage,kg`.
* **A new top-level folder in stage 4 stops the sync** (exit 2, nothing copied) until it is listed in `KNOWN_FOLDERS`
  in `scripts/mirror_tool.py` — the owner's decision. That holds for both cases below.
* A stage 4 folder for songs (`kg_extracted_v…_songs`): once mirrored, the script recognises it by name and the pages
  follow the data ("not extracted yet" becomes "missing" for songs without files). Add the folder and suffix to
  `FOLDER` / `SUFFIX` in `src/lib/stage4.ts`, and a `"s"` kind to the knowledge links once the knowledge digest covers
  songs (`kgKind` in `src/features/pipeline/parts.tsx`).
* A new folder for an existing collection (say `kg_extracted_v11_letters`): once mirrored, the script reads every
  `kg_extracted_*` folder and maps it by name; check `folder_collection()` and the per-collection `folder` / `suffix`
  it reports.
