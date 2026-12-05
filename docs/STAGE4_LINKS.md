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
files extracted from it by AI (`data/stage4/**`, 50,868 JSON files, 5,958,145,407 bytes). **Every stage 4 file is
AI-extracted and pending review**; the pages say so wherever stage 4 is shown, and nothing from stage 4 is presented
as a quotation of Śrīla Prabhupāda. Nothing described here writes into `public/corpus/stage3/` or `data/stage4/`.

## Numbers (stage 4 at `zelarhq/kkce-kg-poc@1bca1210a`, built 2026-12-05)

| Collection | Stage 3 files | With all their stage 4 | Without | Parts found / expected | Stage 4 files | Bytes |
| --- | ---: | ---: | ---: | --- | ---: | ---: |
| Verses & purports | 20,301 | 20,301 (100%) | 0 | 20,301 / 20,301 verses | 20,301 | 2,014,028,974 |
| Lectures & conversations | 3,854 | 3,852 (99.9%) | 2 | 23,765 / 23,773 segments | 22,945 | 2,987,100,335 |
| Letters | 6,582 | 6,477 (98.4%) | 105 | 6,477 / 6,582 letters | 6,477 | 747,054,306 |
| Prose books | 402 | 402 (100%) | 0 | 1,145 / 1,145 chunks | 1,145 | 209,961,792 |
| Vaiṣṇava songs | 1,566 | 0 (not extracted yet) | 1,566 | 0 / 1,731 chunks | 0 | 0 |
| **All** | **32,705** | **31,032 (94.9%)** | **1,673** | **51,688 / 53,532** | **50,868** | **5,958,145,407** |

* No stage 3 file has only part of its stage 4 files (partial: 0).
* Orphans (a stage 4 file whose source id no stage 3 file declares): **0**. Unreadable stage 4 files: 0.
* One file does not follow the naming rule: `kg_extracted_v9_lectures/741007_SB_UNKNOWN_MĀYĀPUR_S01_rejected_empty.json`
  (a rejected, empty extraction kept beside the regular file of the same segment). It is listed, not counted as coverage.
* Quarantined upstream (`data/stage4/_quarantine/`, not mirrored, not counted): **19** lecture files of batch
  `conv_id_repair_20261205_202324`. Its README calls them "outputs superseded by the CONV_v2 alias-id repair":
  15 marked `orphan` ("id no longer declared by any manifest — duplicate content, kept under the twin id":
  `691224_CONV_BOSTON_S02`…`S12` and `760618_CONV_TORONTO_B_S05`…`S08`) and 4 marked `wrong` ("id held another
  recording's text after a segment_id collision": `760618_CONV_TORONTO_B_S01`…`S04`).
* Songs: there is no stage 4 folder for songs. 1,547 songs (1,731 chunks) wait for extraction; 19 are marked upstream as
  not to be extracted (15 link only, 2 content duplicates, 2 not extracted) and have no chunks.
* Sizes on the pages use 1024-based units like the source browser, so 5,958,145,407 bytes reads "5.55 GB".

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
* Matching by file name alone would report 144 lectures as having no stage 4 (the truth is 2), 12 prose chapter parts as
  missing (the truth is 0) and 72 lecture files + 68 prose files as orphans (the truth is 0).

Every stage 4 file is also opened and the source it states in its own JSON is compared with its file name
(`report.statedIds`, `report.disagreements` in `summary.json`; examples in `orphans.json`):

* The id field that decides the link agrees with the file name in all files except **2 lecture files**, which state
  their segment id without diacritics: `740212_BG_4_4_VṚNDĀVANA_S08` (states `740212_BG_4_4_VRNDAVANA_S08`) and
  `740810_SB_1_5_29_VṚNDĀVANA_S01`. No stage 3 file has the stated id, so the file name was followed.
* Secondary id fields differ more often, without consequence for the links: 201 verse files give a verse *range* as
  `source_hierarchy.verse_id` (`BG_10_04` → `BG_10_04_05`; 2 of them, `BG_1_16` and `BG_1_32`, also as `source_id`);
  `source_record.source_id` names the lecture instead of the segment in 797 lecture files and the chapter or book instead
  of the chunk in 389 prose files; about 45 lecture files write ids without diacritics in `extraction_id` /
  `canonical_source_id`; letter `LTR_19670130_JADURANI_001` has `source_hierarchy.letter_id` = `LTR_19670130_JADURANII_001`
  and letter `LTR_19750714_JAYAPATAKA_001` has `source_record.source_id` = `…_001_SRC`.

Status of one stage 3 file (`S4Status`):

| Status | Meaning |
| --- | --- |
| `complete` | every part has a stage 4 file |
| `partial` | some parts have one (none today) |
| `missing` | none has one, although the collection has a stage 4 folder |
| `pending` | "not extracted yet": the collection has no stage 4 folder (songs) |
| `excluded` | "not to be extracted": the stage 3 file has no chunks by upstream decision (19 songs) |

A stage 4 file that exists but holds no concept node and no claim node counts as existing and is flagged `empty`
(81 files: 64 lecture segments, 14 prose chunks, 3 letters). The reasons such files give for themselves include a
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

* Pure standard library. `scripts/build_all.py` runs it as the `coverage` builder with `--stage3 --stage4 --out --commit`.
* Idempotent: a file is rewritten only when its bytes change, files that no longer belong are removed, and
  `generatedAt` is kept when nothing else changed (`summary.fingerprint`). An unchanged tree gives
  "0 written, 503 unchanged".
* Defensive: an unreadable or malformed file is counted and listed, never fatal.
* Time: about 11–14 s with a warm `--cache`; a cold run parses all 5.96 GB of stage 4 JSON (see the measured figure in
  the hand-over notes at the end of this file).
* `_quarantine/` is read from `data/stage4/_quarantine` when present, else from the fallback copy; when neither is
  readable the list of the previous run is carried over and marked as such in `orphans.json` (`quarantined.source`).

### Output: `public/index/stage4/` (503 files, 11,416,424 bytes)

| File | Bytes | Content |
| --- | ---: | --- |
| `summary.json` | 120,582 | totals, per-collection numbers and breakdowns, group sets for the coverage maps, the machine-readable report |
| `verses.json` | 1,308,787 | one column-oriented row per stage 3 file ("rows file") |
| `lectures.json` | 547,518 | same |
| `letters.json` | 716,725 | same |
| `prose.json` | 45,714 | same |
| `songs.json` | 177,864 | same |
| `detail/{kind}/{shard}.json` | 495 files, 8,537,769 in all; median 7,890, largest 183,334 | every stage 3 file of the shard with each of its parts and all 22 counts |
| `missing.json` | 62,001 | ids without (or with partial) stage 4, per collection |
| `orphans.json` | 20,046 | orphans, unexpected file names, unreadable files, quarantined files, alias twins, id disagreements |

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
mounted in `src/App.tsx` (`import { routes as pipeline } from "./features/pipeline/routes"` … `...pipeline`).

* **`/pipeline`** — headline numbers; coverage by collection; a coverage map (one cell per chapter / month / book
  chapter / songbook, with a table view, grouping and metric selects, arrow-key navigation; selecting a cell lists its
  items); a virtualised table of every stage 3 file with status filter, search, flag filter and sorting, each row
  linking to its stage 3 page and to its stage 4 page; "Inside stage 4" (what the files contain, review status,
  extraction timeline, extractor versions and models); "Loose ends" (orphans, quarantined, unexpected names, id
  disagreements, alias twins, empty files, files lacking standard sections); the naming rules.
  State lives in the URL: `c` collection, `by` grouping, `g` group, `m` metric, `view`, `st` status, `q` search, `fl`
  flag, `sort`.
* **`/pipeline/:collection`** — the same for one collection (`verses`, `lectures`, `letters`, `prose`, `songs`).
* **`/stage4/:kind/:id`** — one stage 3 file beside its stage 4 file(s): both paths, whether each part exists, the
  summary statistics of the item (12 main counts and 10 further ones), every part with its counts and verdict, a raw
  JSON viewer per file (fetched on demand; copy, download, expand levels), links to the stage 3 page, the stage 3
  source JSON and the knowledge view. Kinds: `v` verse, `l` lecture or conversation, `t` letter, `b` book chapter,
  `s` song.

Charts follow the site's chart tokens: state is drawn with the status colours **and** a shape (solid = complete,
hatched = partial, empty track = none, dashed outline = not extracted yet), collections use `--chart-1` … `--chart-5`
in a fixed order, magnitude uses one hue. Each chart has a legend, a table view and hover/focus tooltips.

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

Mounted today (through the lazy, error-bounded wrappers in `src/components/Guarded.tsx` and
`src/features/home/embeds.tsx`): `Stage4Card` on the verse, lecture, letter, prose chapter and song pages;
`Stage4Pair` in the source browser (`/source/…`); `PipelineTeaser` on the home page. `Stage4Dot` is not mounted in any
list yet.

## What the data shows

* **Missing stage 4 — 107 stage 3 files.** Lectures: `760618_CONV_TORONTO_B` and its alias twin `760618_IN_TORONTO`;
  the 4 stage 4 files of their segments were withdrawn upstream as `wrong` (see the quarantine above), so this
  recording waits for a new extraction. Letters: 105, in two stretches — October 1974 to May 1975 (1, 25, 30, 1, 3, 10,
  11 and 10 letters per month) and November to December 1976 (12 and 2). The full lists are in `missing.json` and on
  `/pipeline/letters?st=missing`.
* **Extraction of letters looks unfinished upstream**: the letter files carry extraction dates from 2026-10-15 to
  2026-12-05, the day of this build.
* **Review state.** 50,867 of 50,868 files are flagged `requires_review`; none is marked ready for the canonical graph;
  40,585 are marked ready for staging; 35,858 ask for senior review. Verdicts — verses (independent validator,
  2026-09-14): PASS 6,573 · PASS_WITH_WARNINGS 13,081 · FAIL 647; the other collections report on themselves: lectures
  36 · 22,845 · NEEDS_REVIEW 15 · NON_EXTRACTABLE_SOURCE 15 · UNKNOWN 34; letters 3 · 6,424 · 33 · 1 · 16; prose 15 ·
  1,087 · 23 · 5 · 15.
* **Contents.** 292,158 semantic chunks, 539,196 concept nodes, 342,604 claim nodes, 746,438 relationship records,
  84,189 scripture citations, 16,993 question nodes, 33,957 analogies, 34,089 refuted views, 106,452 instructions,
  54,570 stories and events, 39,785 process chains, 375,598 Sanskrit terms.
* **Irregular files.** 81 empty extractions; 131 files lack one or more standard sections (lectures 75, letters 35,
  prose 21).
* **Model.** `claude-opus-4-8` in every file (one stub says `not_extracted_no_content`); in 3,294 files the model had
  named itself differently and the pipeline's own stamp differs from it.
* **Dates.** Verse files carry no extraction time, only the validation date; lecture files record none.
* **Knowledge digest.** `public/kg/unit/{kind}/{id}.json` exists for every item that has stage 4 (checked: verses
  20,301, lectures 3,715, letters 6,477, prose 402). The lecture figure is 3,852 − 137: an alias twin has no unit of
  its own, which is why `docs/KG_PIPELINE.md` counts 139 lectures "without" where this page counts 2.

## When upstream changes

* New or changed stage 4 files: run the script (or `scripts/build_all.py`); nothing else.
* A stage 4 folder for songs (`kg_extracted_v…_songs`): the script recognises it by name and the pages follow the data
  ("not extracted yet" becomes "missing" for songs without files). Add the folder and suffix to `FOLDER` / `SUFFIX` in
  `src/lib/stage4.ts`, and a `"s"` kind to the knowledge links once the knowledge digest covers songs (`kgKind` in
  `src/features/pipeline/parts.tsx`).
* A new folder for an existing collection (say `kg_extracted_v11_letters`): the script reads every `kg_extracted_*`
  folder and maps it by name; check `folder_collection()` and the per-collection `folder` / `suffix` it reports.
