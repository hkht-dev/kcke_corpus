# Search notes

Static full-text search for Vāṇī Atlas: a [Pagefind](https://pagefind.app) 1.6.0 bundle built by
`scripts/build_search.mjs` (`npm run search-index`) from the untouched mirror in `public/corpus/stage3/`,
written to `public/pagefind/` (committed) and loaded by the browser at runtime — never bundled into the app.

## What is indexed

| Kind (`kind` filter) | Records | URL | Content | Filters | Meta |
|---|---:|---|---|---|---|
| Verse | 20,301 | `/verse/{file stem}` | IAST text + translation + purport | `kind`, `book` (BG, SB, CC, ISO, NOI) | `title` ("Bg. 2.13", "SB 1.2.28–29"), `kind`, `book`, `sub` (chapter title) |
| Letter | 6,582 | `/letters/{id}` | one header line ("To X, from Place, date.") + body + postscript | `kind`, `year` ("Undated" for 50 letters) | `title` ("Letter to X"), `kind`, `date`, `place` |
| Book | 402 | `/books/{folder}/{stem}` | full chapter text | `kind`, `book` (folder code, e.g. POY) | `title` (chapter title), `kind`, `book`, `sub` (book title) |
| Talk | 23,773 segments of 3,854 talks | `/lectures/{id}#S{NN}` | the segment's `normalized_text` | `kind`, `collection` (BG, SB, CC, CONV), `category`, `year` | `title`, `kind`, `collection`, `date`, `place`, `category`, `seg`, `segs` |

Total 51,058 records, 113.5 M characters. Dated letters and talks also carry a `date` sort key.
Markdown emphasis asterisks are stripped so excerpts read cleanly. `lectures/_archive` is not in the mirror;
folders starting with `_` are skipped anyway.

`public/pagefind/vani-refs.json` (20 kB) is written alongside: every verse file that exists, as runs per chapter
(so "bg 1.17" resolves to the `BG_1_16` file that covers 16–18), prose-book titles, and the build statistics below.

## Measured (full build, 4 cores)

| | Per segment, one fragment file per record | **Per segment, fragments bundled (`maxFragments: 12000`) — committed** |
|---|---:|---:|
| Build time | 105.5 s (46.5 s indexing + 59 s writing) | 105.1 s (47.1 s + 58 s) |
| Files | 52,013 | 11,167 (+ `vani-refs.json`) |
| Total bytes | 105.5 MiB | 92.3 MiB (96,743,541 bytes) |
| `du -sh public/pagefind` | 250M (4 kB blocks × 51 k tiny files) | **113M** |
| Largest file | 0.83 MiB (`index/*.pf_index`) | **0.83 MiB** |

Both are within the target (under ~250 MB, no file over 50 MB), so talks stay indexed per segment. Bundling fragments
(about four records per ~8 kB file) was chosen because it cuts the file count by 80 % and the on-disk size by half.
Breakdown of the committed bundle: `fragment/` 48 MiB, `index/` 44 MiB, `filter/` 0.3 MiB, `pf_meta` 0.4 MiB.

Build options: `LIMIT=200` (sample build), `LECTURES=lecture` (one record per talk), `MAX_FRAGMENTS=0` (one file per
record), `OUT=dir`. The bundle is written to `public/pagefind.tmp` and swapped in at the end.

## Diacritics

Pagefind 1.6.0 folds diacritics itself, at index and query time, so no folded copy of the text is added
(`FOLD=1` would append one, should a future version stop folding). Measured on the full index:

| Query | Results | Query | Results |
|---|---:|---|---:|
| `krsna` | 28,513 | `kṛṣṇa` | 28,513 |
| `bhagavad-gita` | 13,205 | `bhagavad-gītā` | 13,205 |
| `caitanya` | 14,794 | `Caitanya` | 14,794 |

Exact-diacritic matches rank a little higher; excerpts always show the original spelling.
`dehino smin yatha dehe` finds the Bg. 2.13 classes first; `"chant hare krsna and be happy"` works as a phrase.

## Runtime behaviour worth knowing

- **Facet counts are the slow part.** Once the filter index is loaded, Pagefind counts every filter value for every
  search, and that cost grows with the number of hits: `krsna` (28,513 hits) took 0.5 s without counts and about 9 s
  with them (Node, busy machine). The UI therefore uses two instances, each in its own worker: `fast` never loads
  filters and feeds the result list and the ⌘K palette; `facets` (imported as `pagefind.js?facets`) computes counts
  350 ms after typing pauses and runs filtered searches. Results appear immediately; counts follow.
  A filtered search for a very common word still takes a second or two.
- Cold start for a query downloads `pf_meta` (0.4 MiB), the wasm and one to four index chunks (≤ 0.83 MiB each);
  each page of 12 results then fetches up to 12 fragment bundles (~8 kB each).
- Sorting by date lists only records that have a `date` sort key (dated talks and letters).
- In `vite dev` the module is imported through `new Function("u", "return import(u)")`, because the dev server
  appends `?import` to dynamic imports and refuses files in `/public`. Production uses a plain
  `import(/* @vite-ignore */ url)`. Without the bundle the page and the palette say so and keep reference jumps working.
- Output is not byte-stable between runs (records are added concurrently), so a rebuild rewrites most files.
