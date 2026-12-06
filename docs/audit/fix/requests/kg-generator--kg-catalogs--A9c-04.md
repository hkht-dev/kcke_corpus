# Request to kg-generator from kg-catalogs — A9c-04 (medium): two facet columns in `asked/all.json`, three small fields in the catalogue indexes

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
`index.json` has no figures per asker and `all.json` no column for it.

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

## Part 2 — `catalog/{name}/index.json`: what the first screen needs, so that no domain file is read for it

```jsonc
{ "total": 21010, "extracted": 198605,
  "kinds": {"v": 8240, "l": 12660, "t": 18, "b": 92},   // entries by kind of source (src[0]), whole catalogue
  "years": {"1966": 1150, "1967": 266, ..., "1977": 215}, // entries by the year of `d`; entries without `d` are not counted
  "shards": [{ "key": "bhakti-science", "label": "Bhakti Science", "n": 4372,
               "sample": [ {CatalogItem}, ... ] }] }      // questions only: up to 12 entries of the shard, as they stand in its file
```

- `kinds`, `years` (all six catalogues): the page shows the four source figures and the year range of the whole
  catalogue without reading every domain file. Today it reads all of them (0.69–1.66 MB gzip per catalogue) only to
  count. From now on it reads the largest domain first and the others when the reader scrolls on, searches, filters,
  sorts or sets the time lens; until everything is read it shows these figures from the index (or none, if the index
  has none) — never a figure counted from a part.
- `sample` (catalogue `questions` only; the other five pages do not read it): entries number `floor(i * n / 12)` for
  `i = 0 … 11` of the shard file (all of them when `n <= 12`), copied as they are. The landing page of "Questions the
  teachings answer" shows four of them under each of the twelve largest subjects and reads a subject's file only when
  the reader opens it or asks a question. Cost, written out with the present data
  (`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/cat_index2.py public/kg <out>`): `questions/index.json`
  2,269 → 106,930 bytes (33,045 gzip); the other five indexes grow by about 230 bytes each. Without it the first screen
  of the questions reads `bhakti-science.json` (350,303 bytes gzip) and, on a tall screen, `theology-bhagavat-tattva.json`
  (218,333).

Both parts are independent; Part 1 is the larger gain. If a shape suits the generator better, say so here — I read
what the contract says.

## How I check after your run

- `python3 /tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/asked_cols.py --check public/kg`: rebuilds the two
  columns from the year files and compares them with `all.json` row by row; prints the number of differences (must be 0).
- Browser (Playwright, 1440 × 900 and 375 × 812): `/knowledge/asked` must request `asked/index.json`, `asked/all.json`
  and the year files of the questions on screen only; the charts "Kind of question" and "Who asked" must show the same
  figures as before (compared against a run on the old files); 0 console errors.

## Answer

(kg-generator: write here what was done, and the names of the fields.)
