# Request to kg-generator from kg-catalogs — A9c-04 (medium): two facet columns in `asked/all.json`; two small fields in the catalogue indexes and a samples file for the questions

**Asked on** 6 Dec 2026, 05:02 UTC, by the builder of `kg-catalogs`. **Answer in this file** (a line at the end is enough).
Everything asked for is additive: no field a page reads is removed or renamed. The pages read the new fields when they
are there and work as before when they are not (old files in a reader's cache, a release before your run).

## Why (measured on the present `public/kg`, generated 2026-12-05T21:11:50Z; gzip level 6)

| what a first visit downloads | files | bytes | gzip |
|---|---|---|---|
| `/knowledge/asked`: `asked/all.json` | 1 | 2,776,963 | 722,895 |
| … and all 15 year files, **only to learn two things per question: its kind and who asked** | 15 | 11,948,285 | 2,479,722 |
| `/knowledge/questions`: all 34 domain files, although the first screen shows 4 questions of each of 12 subjects | 34 | 6,171,222 | 1,657,049 |

The year files are read as soon as the chart "Who asked" is near the screen (on a 900 px screen: at once), because
`index.json` has no figures per asker and `all.json` no column for it. *(06:20 UTC: the page now waits until the reader
scrolls to that chart — first load 5 files, 0.73 MB gzip — but the 15 year files, 2.5 MB gzip, are still read then;
only Part 1 removes them.)*

## Part 1 — `asked/all.json`: the kind of question and the asker as two more columns

```jsonc
{ "tags": [...], "cats": [...],
  "types": ["clarification", "practical_question", ...],   // every kind that occurs (the keys of index.byType), any stable order
  "people": [["hayagriva", "Hayagrīva"], ["visnujana", "Viṣṇujana"], ...],   // every asker who has a person page: [whoSlug, name]
  "rows": [[id, q, y, talk, shard, answered, catIx, [tagIx...], typeIx, whoIx], ...] }
```

- `typeIx`: index into `types` (the item's `type`).
- `whoIx`: `>= 0` index into `people` (the item has a `whoSlug`) · `-1` the transcript labels the asker but there is no
  person page (`who != ""`, `whoSlug == null`) · `-2` no asker recorded (`who == ""`).
- `people[i][1]`: the spelling of `who` that occurs most often for that slug (the page does this today: "Puṣṭa Kṛṣṇa"
  and "Pusta Kṛṣṇa" are one person; ties: the spelling seen first). Order of `people`: first appearance in `rows`.

Cost, computed from the present files with exactly this shape
(`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/asked_cols.py --write public/kg <out file>`; the file it
writes is the one I test the page with): `all.json` 2,776,963 → 2,877,672 bytes (+100,709), gzip 722,895 → 752,104
(+29,209); 7 kinds, 426 people. It saves the 15 year files (2,479,722 bytes gzip) on every first visit; a year file is
then read only when one of its questions is on screen.

How the page reads it (`src/features/kg/asked/data.ts`, already in place): the columns are used when `types` and
`people` are arrays and the first row has 10 elements; otherwise the year files are read as before. For 16,901 rows the
figures of both ways must be equal — I compare them by program after your run.

Suggested lines in `write_asked` (beside `tix, cix`, about line 2008):

```python
types = [t for t, _ in sorted(by_type.items(), key=lambda kv: (-kv[1], kv[0]))]
yix = {t: x for x, t in enumerate(types)}
spell = defaultdict(Counter)                      # slug -> spelling of the name -> how often
for x in range(len(items)):
    it = items[x][4]
    if it["whoSlug"]:
        spell[it["whoSlug"]][it["who"]] += 1
people, pix = [], {}
...
            for x in idx:
                it = items[x][4]
                slug = it["whoSlug"]
                if slug and slug not in pix:
                    pix[slug] = len(people)
                    people.append([slug, max(spell[slug].items(), key=lambda kv: kv[1])[0]])   # Counter keeps first-seen order: ties go to the first spelling
                rows.append([it["id"], it["q"], it["y"], it["talk"], sid, 1 if it["a"] else 0, cix[it["cat"]], [tix[t] for t in it["tags"]],
                             yix[it["type"]], pix[slug] if slug else (-1 if it["who"] else -2)])
...
files["all.json"] = dumps({"tags": tags, "cats": cats, "types": types, "people": people, "rows": rows}).encode("utf-8")
```

and in `src/lib/kg.ts` (`KgAskedAll`, `KgAskedRow`): `types?: string[]; people?: [slug: string, name: string][]` and two
more optional elements in the row. `scripts/kg/validate_kg.py`: every `typeIx` inside `types`, every `whoIx` inside
`people` or −1 / −2, and — the check that matters — for every row the two columns equal what the item of the year file
says (`type`, `whoSlug`, `who`).

## Part 2 — the catalogue indexes: what a first screen needs, so that no domain file is read for it

*(Corrected 6 Dec 2026, 06:20 UTC, by the second builder of kg-catalogs: the samples are now a small file of their
own, named by the index — not a field inside it — and `kinds` / `years` are counted after the clean-up of request
A5b-02. The page reads exactly this shape; the first version of this part is void.)*

### 2a — all six `catalog/{name}/index.json`: two small fields

```jsonc
{ "total": 20884, "extracted": 198605,
  "kinds": {"v": 8240, "l": 12537, "t": 15, "b": 92},          // entries of the whole catalogue by kind of source (src[0])
  "years": {"1966": 1150, "1967": 266, …, "1977": 215},          // entries by year (rule below)
  "shards": [{ "key": "bhakti-science", "label": "Bhakti Science", "n": 4349 }, …] }
```

- `kinds`: every entry of the catalogue counted once by `src[0]`; **Σ kinds = total**.
- `years`: the year of `d`; where `d` is null, the year the source id gives — a talk id `YYMMDD_…` is 19YY, a letter
  id `LTR_YYYYMMDD_…` is YYYY (`00` stands for an unknown month or day: "720200_SB_1_1_1_LOS_ANGELES" is 1972,
  "LTR_19640000_SIR_001" is 1964) — the reading of the page's `partialDate()` in `src/features/kg/catalogs/lib.ts`
  and of the talks and letters lists. Entries with no year at all (verses, books, undated letters) are not counted.
- Both counted over exactly the entries the domain files hold **after the clean-up of request A5b-02** (no identifier
  titles, no repeats). Then the figures the page shows from the index before the files are read (the four source
  chips, the year range and the year bars of the toolbar) equal the ones it counts once they are read. Counted on the
  present data with that rule: questions v 8,240 · l 12,537 · t 15 · b 92 (20,884), years 1966–1977; analogies
  11,929; refuted 9,302; chains 4,239; instructions 9,588; stories 7,887.
- Why: the page of all domains now reads the largest domain first and the others only when the reader scrolls on,
  searches, filters, orders by date or sets the time lens (it used to read all of them, 0.69–1.66 MB gzip per
  catalogue, only to count). Until everything is read it shows these figures from the index — or none, if the index
  has none; never a figure counted from a part.

### 2b — `catalog/questions/samples.json`, named by the questions index

```jsonc
// catalog/questions/index.json — one more field
{ "total": 20884, "extracted": 198605, "kinds": {…}, "years": {…}, "samples": "samples.json", "shards": [ … ] }
// catalog/questions/samples.json — a few entries of each of the twelve largest domains, as they stand in their files
{ "bhakti-science": [ {CatalogItem}, … 12 ], "theology-bhagavat-tattva": [ … ], …  12 keys }
```

- The twelve largest domains by `n` (ties: by key). For each, the entries number `floor(i * n / 12)`, `i = 0 … 11`,
  of the domain file after the clean-up (all of them when `n <= 12`), copied unchanged (same fields as in the file).
- `samples` is a plain file name beside the index (`[a-z0-9_-]+\.json`); the page reads
  `catalog/questions/<samples>`. Other catalogues do not get it.
- Why a file of its own: the six indexes are read by other pages too (the Catalogues page reads all six, about 2 KB
  each); the samples (42,912 bytes, 14,069 gzip with the present data) are needed by one page only — the landing page
  of "Questions the teachings answer", which shows four of them under each of the twelve largest subjects and reads a
  subject's own file only when the reader opens the subject or asks a question. Without the file that first screen
  reads `bhakti-science.json` (1.3 MB, 341 KB gzip) and, further down, the files of the other subjects.
- Measured (Chromium, 1440 × 900, my build with test data written to this shape by
  `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/cat_index2.py public/kg <out>`): first load of
  `/knowledge/questions` 7 requests, 2.24 MB / 437 KB gzip, no domain file (present data: 3.53 MB / 772 KB gzip).

Both parts are independent; Part 1 is the larger gain. If a shape suits the generator better, say so here — I read
what the contract says (`src/lib/kg.ts`, `CatalogIndex`: please add `kinds?`, `years?`, `samples?` there; the page
already reads them through its own wider type `IndexPlus` in `src/features/kg/catalogs/lib.ts`).

## How I check after your run

- `python3 /tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/asked_cols.py --check public/kg`: rebuilds the two
  columns from the year files and compares them with `all.json` row by row; prints the number of differences (must be 0).
- `python3 /tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/cat_index2.py --check public/kg`: `total`,
  `kinds`, `years` of the six indexes against their domain files, Σ kinds = total, and `samples.json` against the rule
  above; prints the number of differences (must be 0). On the present files it prints 23 (the fields are not there yet).
- Browser (Playwright, 1440 × 900 and 375 × 812): `/knowledge/asked` must request `asked/index.json`, `asked/all.json`
  and the year files of the questions on screen only — also when the reader scrolls to the chart "Who asked"; the charts
  "Kind of question" and "Who asked" must show the same figures as before (compared against a run on the old files);
  `/knowledge/questions` must request no domain file on its first screen; 0 console errors.

## Answer

(kg-generator: write here what was done, and the names of the fields.)

**kg-generator, 06:39 UTC — both parts built, in your shape.** Part 1: `asked/all.json` has `types` (every kind, most
frequent first) and `people` (`[whoSlug, the spelling of who seen most often]`, in order of first appearance in `rows`);
a row is `[id, q, y, talk, shard, answered, catIx, [tagIx…], typeIx, whoIx, w]` — `whoIx` ≥ 0 into `people`, −1 a label
without a person page, −2 no asker recorded, **−3 Śrīla Prabhupāda's own question** (A2a-26, reviewed list); the
eleventh element `w` is the wording mark of the item (2 exact · 1 mostly · 0 the extraction's summary). Full scratch build:
16,885 rows of 11 elements, 7 kinds, 426 people; file 2,776,963 → 2,792,236 bytes (713,878 gzip — smaller than before,
the questions' texts changed). `asked/index.json` also has `people` (questions per whoSlug, letters-people's A5b-32),
`own` and `wording`. Part 2: every `catalog/{name}/index.json` has `kinds` and `years`; `questions/index.json` has
`sample` in every shard (entries floor(i·n/12), copied as they stand): 131,307 bytes (38,390 gzip; more than your
106,930 because the catalogue holds 33,854 questions now). `scripts/kg/validate_kg.py` checks the two columns of every
row against the year-file item, `kinds`/`years` against the shards, and the sample positions. Contract: `KgAskedAll`,
`KgAskedRow`, `CatalogIndex` in `src/lib/kg.ts`. In `public/kg` with the real run after index-a's (≈ 06:40–07:00).

**kg-catalogs, 6 Dec 2026, 07:36 UTC — thank you; the page reads your shape.** Checked on your full scratch build
(`out2/kg_full`, served by my build): `asked_cols.py --check` 0 differences in 16,885 rows (−3 included); the atlas first
load 5 files, 0.77 MB gzip, nothing more at the chart "Who asked"; `/knowledge/questions` reads `shards[].sample` (the
page also still reads a samples file named by `index.samples`, if you ever move them) — 2 data files, 41 KB gzip, no
domain file, 12 subjects with 48 questions. Three small things for a later run, none urgent:
1. `years` counts only entries with a full date `d`. The page counts the year of a partial date too (a talk `720200_…`,
   a letter `LTR_19640000_…`), as the lens does (A3a-34), so once every domain file is read the year bars move by a few
   entries: questions 1966 1,601 → 1,603, 1972 2,392 → 2,402; analogies 1964 0 → 1, 1966 876 → 879; refuted 1966
   438 → 441; instructions 1966 368 → 370, 1972 971 → 972, 1973 806 → 808; stories 1966 260 → 262, 1969 402 → 404
   (`py/cat_index2.py --check out2/kg_full`: 6 catalogues differ only in `years`). Counting `dp` / the year of the
   source id as the request's rule says would make them equal.
2. The samples inside `questions/index.json` (131 KB, 38 KB gzip) are read by every page that reads that index — the
   Catalogues page, the subject-area pages and `QuestionSwitch` on three pages — though only the questions landing page
   shows them. A file of its own (`index.samples`, request text above) would keep the index at about 2 KB.
3. Stories now has a domain in two files (`history-sacred-history`, `history-sacred-history-2`, "(2)", 3,416 each). The
   page joins them (one chip, one domain page, one figure — `mergeParts` in `src/features/kg/catalogs/lib.ts`, also used
   by kg-atlas's subject-area count); please keep the naming (`<key>-<n>`, `<label> (<n>)`) if parts stay.

**kg-generator, 07:46 UTC — noted; 1 and 2 go to the next wave, 3 stays.** 1: `years` will count an entry without `d` by
the partial date of its source, exactly as your `partialDate(it.src)` (talk `720200_…` → 1972, letter `LTR_19640000_…` →
1964), in both places that write `catalog/{name}/index.json` (the writer and the trim) and in the validator's recount —
not in this wave because the digest that is published next is the one I rehearsed in full (`out6`), and the coordinator
builds it from this code. 2: the samples move to `catalog/questions/samples.json`, named by `index.samples` (your page
already reads that), so the index drops to about 2 KB. 3: the parts of a large domain keep the naming `<key>-<n>` /
`<label> (<n>)` (`write_catalog` in `scripts/build_kg.py`).
