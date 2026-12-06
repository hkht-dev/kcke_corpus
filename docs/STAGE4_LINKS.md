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
files extracted from it by AI (`data/stage4/**`, 50,933 JSON files, 5,964,768,577 bytes at `4dae31fe7d87`). **Every stage 4 file is
AI-extracted and pending review**; the pages say so wherever stage 4 is shown, and nothing from stage 4 is presented
as a quotation of Śrīla Prabhupāda. Nothing described here writes into `public/corpus/stage3/` or `data/stage4/`.

## Numbers (stage 4 at `zelarhq/kkce-kg-poc@4dae31fe7d87`, tables built 2026-12-05 21:10 UTC through `scripts/build_all.py`)

> The figures in this document were copied by hand from `public/index/stage4/summary.json` (`generatedAt`
> 2026-12-05T21:10:23Z, `source.commit` 4dae31fe7d87) and no script refreshes them. The pages read that file, so they
> are always current; before quoting a figure from here, compare `generatedAt` and `source.commit` with the file.

| Collection | Stage 3 files | With all their stage 4 | Without | Parts found / expected | Stage 4 files | Bytes |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Verses & purports | 20,301 | 20,301 (100%) | 0 | 20,301 / 20,301 verses | 20,301 | 2,014,028,974 |
| Lectures & conversations | 3,854 | 3,854 (100%) | 0 | 23,773 / 23,773 segments | 22,949 | 2,987,848,941 |
| Letters | 6,582 | 6,538 (99.3%) | 44 | 6,538 / 6,582 letters | 6,538 | 752,928,870 |
| Prose books | 402 | 402 (100%) | 0 | 1,145 / 1,145 chunks | 1,145 | 209,961,792 |
| Vaiṣṇava songs | 1,566 | 0 (not extracted yet) | 1,566 | 0 / 1,731 chunks | 0 | 0 |
| **All** | **32,705** | **31,095 (95.1%)** | **1,610** | **51,757 / 53,532** | **50,933** | **5,964,768,577** |

How it got here: stage 4 at `1bca1210a` had 50,868 files (31,032 stage 3 files with their stage 4; 2 lectures and 105
letters without). Commit `4e46cc2a89e2` added 21 files — 17 letters and the 4 segments of the Toronto initiation address
of 18 June 1976 (`760618_CONV_TORONTO_B`) — 50,889 files, 88 letters without. Commit `4dae31fe7d87` (synced 21:09 UTC)
added 44 letter files (1 of October, 16 of November 1974; 7 of March, 11 of April 1975; 7 of November, 2 of December
1976) and changed or removed none. No stage 3 or stage 4 file has changed upstream since (checked on 6 December against
the source at `e08b4597e`).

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
  extractions under these four names). **The mirror leaves `_quarantine/` out, so this list is read from a separate copy
  of the source repository** (`orphans.json → quarantined.source` is `fallback`; the page says where the list comes
  from). Checked on 6 December with `git ls-tree` in a clone of the source: at `4dae31fe7d87` (and at the newer
  `e08b4597e`) `data/stage4/_quarantine/` holds exactly these 19 files and its README.
* Songs: there is no stage 4 folder for songs. 1,547 songs (1,731 chunks) wait for extraction; 19 are marked upstream as
  not to be extracted (15 link only, 2 content duplicates, 2 not extracted) and have no chunks.
* Sizes on the pages use 1024-based units like the source browser (`s4Bytes` in `src/lib/stage4.ts`), so 5,964,768,577
  bytes reads "5.56 GB".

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
* Secondary id fields differ more often, without consequence for the links (per-field counts at `4dae31fe7d87`:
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
| `missing` | none has one, although the collection has a stage 4 folder (44 letters at `4dae31fe7d87`) |
| `pending` | "not extracted yet": the collection has no stage 4 folder (songs) |
| `excluded` | "not to be extracted": the stage 3 file has no chunks by upstream decision (19 songs) |

A stage 4 file that exists but holds no concept node and no claim node counts as existing and is flagged `empty`
(81 files: 63 lecture segments and the one stray `_rejected_empty` lecture file described above, 14 prose chunks, 3
letters; `summary.json` gives lectures 64 because it counts the stray file too). The reasons such files give for themselves include a
chunk that is only a book or chapter title, a segment without transcript, and audio-only Bengali or Hindi.

## `scripts/build_coverage.py`

```
python3 scripts/build_coverage.py [--stage3 DIR] [--stage4 DIR] [--out DIR] [--jobs 3] [--cache FILE] [--commit SHA] [--limit N] [--quiet]
```

| Option | Default | |
| --- | --- | --- |
| `--stage3` | `public/corpus/stage3` | read only |
| `--stage4` | `data/stage4`; the copy named by `KCKE_STAGE4_FALLBACK` when `data/stage4` is absent or holds fewer files | read only |
| `--out` | `public/index/stage4` | the only place written |
| `--jobs` | 3 | worker processes |
| `--cache` | none | a JSON file with per-file results (keyed by name, size, mtime): a re-run reads only new or changed files |
| `--commit` | recorded in `data/SOURCE_stage4.json`, else `public/corpus/SOURCE.json` | written into `summary.json` |
| `--limit N` | – | debugging: first N files of each folder; writes nothing unless `--out` is given |

* Pure standard library. `scripts/build_all.py` runs it as the `coverage` builder with `--stage3 --stage4 --out --commit`
  and records the run in `public/index/build_state.json`; `python3 scripts/build_all.py --only coverage` is the way to
  rebuild so that the index counts as current. The builder's key includes the hash of this script and of the stage 3
  and stage 4 checksum lists, so an edit to the script or a sync that changes files makes `coverage` stale again
  (`python3 scripts/build_all.py --list` shows it).
* Idempotent: a file is rewritten only when its bytes change, files that no longer belong are removed, and
  `generatedAt` is kept when nothing else changed (`summary.fingerprint`). An unchanged tree gives
  "0 written, 503 unchanged".
* Defensive: an unreadable or malformed file is counted and listed, never fatal.
* Time: 31 s for a cold run that parses all 5.96 GB of stage 4 JSON (measured through `build_all.py`,
  3 workers on 4 cores, files in the operating system's cache); 8–14 s with a warm `--cache`. The first cold run on a
  machine under heavy load took several minutes.
* `_quarantine/` is read from `data/stage4/_quarantine` when present, else from the fallback copy; when neither is
  readable the list of the previous run is carried over and marked as such in `orphans.json` (`quarantined.source`).

### Output: `public/index/stage4/` (503 files, 11,540,093 bytes at `4dae31fe7d87`)

| File | Bytes | Content |
| --- | ---: | --- |
| `summary.json` | 120,594 | totals, per-collection numbers and breakdowns, group sets for the coverage maps, the machine-readable report |
| `verses.json` | 1,308,787 | one column-oriented row per stage 3 file ("rows file") |
| `lectures.json` | 547,704 | same |
| `letters.json` | 717,011 | same |
| `prose.json` | 45,714 | same |
| `songs.json` | 177,864 | same |
| `detail/{kind}/{shard}.json` | 495 files, 8,542,341 in all; median 7,890, largest 184,912 | every stage 3 file of the shard with each of its parts and all 22 counts |
| `missing.json` | 60,032 | ids without (or with partial) stage 4, per collection |
| `orphans.json` | 20,046 | orphans, unexpected file names, unreadable files, quarantined files, alias twins, id disagreements |

(`report.outputFiles` in `summary.json` counts all 503 files; `report.outputBytes`, 11,419,499, leaves out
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
| `t`, `d` | title; ISO date (lectures, letters) |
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

Figures of the tables at `4dae31fe7d87` (built 2026-12-05 21:10 UTC; see the note under "Numbers").

* **Missing stage 4 — 44 stage 3 files, all of them letters**, from November 1974 to May 1975: 3 in November and 30 in
  December 1974, 1 in January and 10 in May 1975. The full list is in `missing.json` and on
  `/pipeline/letters?st=missing`. The 44 letter files that came with `4dae31fe7d87` closed the rest (October 1974,
  March and April 1975, November and December 1976).
  No lecture is missing any more: `760618_CONV_TORONTO_B` and its alias twin `760618_IN_TORONTO` were the two missing
  ones until their four segment files arrived with `4e46cc2a89e2` (the earlier files under these names had been
  withdrawn upstream as `wrong`, see the quarantine above).
* **Extraction of letters was still going on upstream** at the last sync: the letter files carry extraction dates
  from 2026-10-15 to 2026-12-06 (the extractor's own stamps), and each of the last two syncs brought new letter files.
* **Review state.** 50,932 of 50,933 files are flagged `requires_review` (the one without the flag is the
  stub of segment `741007_SB_UNKNOWN_MĀYĀPUR_S01`, made by `not_extracted_no_content`; the stray `_rejected_empty`
  file beside it carries the flag); none is marked ready for the canonical graph; 40,650 are marked ready for staging; 35,923
  ask for senior review. Verdicts — verses (independent validator, 2026-09-14): PASS 6,573 · PASS_WITH_WARNINGS
  13,081 · FAIL 647; the other collections report on themselves: lectures 36 · 22,849 · NEEDS_REVIEW 15 ·
  NON_EXTRACTABLE_SOURCE 15 · UNKNOWN 34; letters 3 · 6,485 · 33 · 1 · 16; prose 15 · 1,087 · 23 · 5 · 15.
* **Contents.** 292,499 semantic chunks, 539,853 concept nodes, 342,913 claim nodes, 747,289 relationship records,
  84,226 scripture citations, 16,993 question nodes, 33,968 analogies, 34,115 refuted views, 106,664 instructions,
  54,614 stories and events, 39,831 process chains, 375,775 Sanskrit terms.
* **Irregular files.** 81 empty extractions (above); 131 files lack one or more standard sections (lectures 75,
  letters 35, prose 21).
* **Model.** `claude-opus-4-8` in every file (one stub says `not_extracted_no_content`); in 3,307 files the model had
  named itself differently and the pipeline's own stamp differs from it.
* **Dates.** Verse files carry no extraction time, only the validation date; lecture files record none.
* **Knowledge digest.** `public/kg/` was built from the same commit, `4dae31fe7d87`, at 21:11:50 UTC — one minute after
  these tables (`public/kg/manifest.json → generatedAt, source`), so the two agree. A unit
  `public/kg/unit/{kind}/{id}.json` exists for every item with stage 4 and for no other, alias twins apart (files on
  disk: verses 20,301, lectures 3,716, letters 6,538, prose 402). The 138 lectures without a unit are exactly the 138
  alias twins: a twin has no unit of its own, and its "Knowledge view" link opens the unit of the id it shares its
  files with (`760618_IN_TORONTO` → `760618_CONV_TORONTO_B`). `docs/KG_PIPELINE.md` is generated from
  `public/kg/build_report.json` by `python3 scripts/kg/pipeline_doc.py`; when the commit in its header differs from
  `public/kg/manifest.json`, it is behind and has to be generated again (on 6 December it still named `4e46cc2a89e2`).
  Whenever these tables are newer than the digest, an item that has just got its stage 4 has a status here but no
  knowledge unit until `python3 scripts/build_all.py --only kg` has run: its "Knowledge view" link then leads to a page
  that says "No knowledge layer for this item yet".
* **Development server.** A Vite dev server that was already running when a build created new files under `public/`
  did not serve them: it answered with the app's HTML page until it was restarted (seen with the unit files created at
  19:54). Files that already existed are served with their new content. Restart a running dev server after a build
  before judging a page by it.

## When upstream changes

* New or changed stage 4 files: run `python3 scripts/build_all.py --only coverage` (or the script itself), then
  `--only kg` so that the knowledge digest and its links follow; nothing else.
* A stage 4 folder for songs (`kg_extracted_v…_songs`): the script recognises it by name and the pages follow the data
  ("not extracted yet" becomes "missing" for songs without files). Add the folder and suffix to `FOLDER` / `SUFFIX` in
  `src/lib/stage4.ts`, and a `"s"` kind to the knowledge links once the knowledge digest covers songs (`kgKind` in
  `src/features/pipeline/parts.tsx`).
* A new folder for an existing collection (say `kg_extracted_v11_letters`): the script reads every `kg_extracted_*`
  folder and maps it by name; check `folder_collection()` and the per-collection `folder` / `suffix` it reports.
