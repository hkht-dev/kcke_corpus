# Search notes

Static full-text search for Vāṇī Atlas: a [Pagefind](https://pagefind.app) 1.6.0 bundle built by
`scripts/build_search.mjs` (`npm run search-index`) from the untouched mirror in `public/corpus/stage3/`,
written to `public/pagefind/` (committed) and loaded by the browser at runtime — never bundled into the app.
The browser fetches it from `/pagefind/` unless `VITE_PAGEFIND_BASE` names another location (see below).

## What is indexed

| Kind (`kind` filter) | Records | URL | Content | Filters | Meta |
|---|---:|---|---|---|---|
| Verse | 20,301 | `/verse/{file stem}` | IAST text + translation + purport | `kind`, `book` (BG, SB, CC, ISO, NOI) | `title` ("Bg. 2.13", "SB 1.2.28–29"), `kind`, `book`, `sub` (chapter title) |
| Letter | 6,582 | `/letters/{id}` | one header line ("To X, from Place, date.") + body + postscript | `kind`, `year` ("Undated" for 50 letters) | `title` ("Letter to X"), `kind`, `date`, `place` |
| Book | 402 | `/books/{folder}/{stem}` | full chapter text | `kind`, `book` (folder code, e.g. POY) | `title` (chapter title), `kind`, `book`, `sub` (book title) |
| Talk | 23,773 segments of 3,854 talks | `/lectures/{id}#S{NN}` | the segment's `normalized_text` | `kind`, `collection` (BG, SB, CC, CONV), `category`, `year` | `title`, `kind`, `collection`, `date`, `place`, `category`, `seg`, `segs` |
| Song | 1,566 | `/songs/{id}` | title, other names, author, songbooks, every stanza's lyrics (IAST) and translation | `kind`, `book` (songbook id, `SONGBK_…`; 26 songbooks), `author` (95) | `title`, `kind`, `author`, `sub` (songbook titles), `first` (first line) |

Total 52,624 records, 118.0 M characters. Dated letters and talks also carry a `date` sort key.
The source's markup is taken out (`plain()` in the script), so an excerpt reads as the page does: emphasis asterisks,
`[[path|label]]` links (the label stays), `> ` before quoted lines, `## ` before headings, rule lines, table bars,
`\\` line breaks, `<br>` and `<span>`, the `===` around a transcription marker, characters without width. Checked over
all 117,454 texts of the mirror: 1,724 change, 10,869 words go and every one is a markup word; no word of the text is
dropped, added or moved. `lectures/_archive` is not in the mirror; folders starting with `_` are skipped anyway.

### Songs

One record per song, added as HTML (`addHTMLFile`) so that Pagefind's element weights and anchors apply:

| Part of the record | Weight |
|---|---:|
| Title | 5 |
| Other names (`also_known_as`), subtitle (without the file-name prefix "Song_"; left out when it only repeats the title, as on the song page), Devanagari title | 3 |
| Author (not indexed when "Unknown") | 2 |
| Lyrics, one paragraph per stanza with `id="st{n}"` | 2 |
| Songbook titles | 1.5 |
| Translation and extended translation | 1 |

Word-for-word glosses and notes are left out: they repeat every lyric word. The stanza anchors come back with each
hit, so a result opens at `/songs/{id}#st{n}` when a later stanza holds more matches than the title block; a search
for the song itself opens it at the top.

### Companion files (written next to the bundle)

- `vani-refs.json` (27 kB, 6 kB gzipped): every verse file that exists, as runs per chapter (so "bg 1.17" resolves to
  the `BG_1_16` file that covers 16–18), prose-book and songbook titles, and the build statistics below.
- `vani-songs.json` (230 kB, 79 kB gzipped): `[id, title, first line, author, …other names]` for each song. The ⌘K
  palette loads it when it opens and uses it to jump to a song by title, other name or first line. The first line is
  the one the songs pages show (`first` in `public/index/songs/index.json`, made by `build_songs.py`, which
  `build_all.py` runs before this step: "hari he / agre eka nibedana…"); without that file, the first lyric line.
- `vani-to.json` (71 kB, 25 kB gzipped; since 7 Dec 2026): every recipient of each letter — the people slugs of
  `public/index/letters.json` (`toSlugs`, or `toSlug`), in the order of the table's letters, with the table's `stamp`.
  Fetched by the search page only for `?to=<slug>` ("letters to this person": the person pages link to it); written
  only when the letters index names exactly the table's letters, and again by `TABLE_ONLY=1`.
- `vani-table.json` (639 kB, 252 kB gzipped): the record table. The id Pagefind gave every record, in a fixed order
  (verses, letters, book chapters, talk passages talk after talk, songs), with kind, book or songbook, author,
  collection, category, date, the place as the source writes it, how many passages each talk has, and (`chunks`, since
  6 Dec 2026) the first word of each of the bundle's index chunks, read from Pagefind's meta file. The search page
  counts, filters, sorts, applies the time lens and groups with it (`src/features/search/table.ts`). It carries the
  bundle's hash (`stamp`) and is only valid for that bundle; `TABLE_ONLY=1 node scripts/build_search.mjs` writes it
  again for the bundle in place (about 80 s, run it through `scripts/ops/with_data_lock.sh`), and stops when bundle and
  sources do not agree.
- The three files keep the time of the run that made them when nothing else in them changed (`writeKept()`, review
  findings A10c-04/A10c-23): a `TABLE_ONLY=1` run over an unchanged bundle leaves them byte for byte as they were
  (`vani-refs.json` also keeps its `memory` and `seconds`). The bundle itself is not byte-stable (last line below).

## Measured

Committed bundle (per segment, fragments bundled with `maxFragments: 12000`, songs included):

| | |
|---|---:|
| Records | 52,624 |
| Files | 11,531 (11,528 of Pagefind + the three JSON files) |
| Total bytes | 96.9 MiB (101,576,834 bytes, the record table included) |
| `du -sh public/pagefind` | 119M |
| Largest file | 0.85 MiB (`index/*.pf_index`) |
| Breakdown | `fragment/` 49.5 MiB in 10,525 files, `index/` 45.3 MiB in 984 files, `filter/` 0.3 MiB, `pf_meta` 0.5 MiB |
| Build time | 196 s and 282 s in two runs on 6 Dec 2026 (indexing 112 s and 155 s, the rest writing), machine shared, Pagefind binary held to 3 threads |
| **Memory** | **the Pagefind program reaches 7.0 GB** (7,490,961,408 bytes; 6.9 GB in the other run) while it writes the bundle; the script itself 0.25 GB. A machine or runner with less cannot build the index. |

When the system stops the Pagefind program for lack of memory, the script says so in plain words, exits with code 1 and
leaves the old bundle in place. Every build writes the figure it measured into `vani-refs.json` (`memory`).

The build time is dominated by the load on the machine: the same build without the songs took 105 s on four idle
cores (table below), so expect about two minutes when nothing else is running.

Earlier comparison, before songs (51,058 records, 4 idle cores), which decided the layout:

| | Per segment, one fragment file per record | Per segment, fragments bundled (`maxFragments: 12000`) |
|---|---:|---:|
| Build time | 105.5 s (46.5 s indexing + 59 s writing) | 105.1 s (47.1 s + 58 s) |
| Files | 52,013 | 11,167 |
| Total bytes | 105.5 MiB | 92.3 MiB |
| `du -sh public/pagefind` | 250M (4 kB blocks × 51 k tiny files) | 113M |
| Largest file | 0.83 MiB | 0.83 MiB |

Both are within the target (under ~250 MB, no file over 50 MB), so talks stay indexed per segment. Bundling fragments
(about four records per ~8 kB file) was chosen because it cuts the file count by 80 % and the on-disk size by half.

Build options (environment variables): `LIMIT=200` (sample build), `LECTURES=lecture` (one record per talk),
`MAX_FRAGMENTS=0` (one file per record), `OUT=dir`, `WORKERS=3` (threads for the Pagefind binary; default 3),
`IN_FLIGHT=48` (records queued to the binary at once; a short queue is about 50 times slower on a busy machine),
`FOLD=1` (append a diacritic-free copy of the text), `TABLE_ONLY=1` (index nothing, write `vani-table.json` again for
the bundle in `OUT`). The bundle is written to `public/pagefind.tmp` and swapped in at
the end, so an interrupted build leaves the previous index in place.

## Diacritics and Devanagari

Pagefind 1.6.0 folds diacritics itself, at index and query time, so no folded copy of the text is added
(`FOLD=1` would append one, should a future version stop folding). Measured on the committed index:

| Query | Results | Query | Results |
|---|---:|---|---:|
| `krsna` | 29,330 | `kṛṣṇa` | 29,330 |
| `bhagavad-gita` | 13,217 | `bhagavad-gītā` | 13,217 |
| `caitanya` | 15,000 | `Caitanya` | 15,000 |
| `dharmaksetre` | 112 | `dharma-kṣetre` | 112 |

Exact-diacritic matches rank a little higher; excerpts always show the original spelling. Hyphenated compounds are
also indexed joined. `dehino smin yatha dehe` finds the Bg. 2.13 classes first; `"chant hare krsna and be happy"`
works as a phrase.

A query that contains Devanagari is transliterated to IAST by `src/features/search/deva.ts` (no dependencies; the
corpus's conventions: anusvāra as ṁ or the class nasal before a stop, visarga ḥ, avagraha as a separate apostrophe)
and searched in that form; the text as typed is the second attempt, which finds the few Hindi passages transcribed
in Devanagari. `धर्मक्षेत्रे कुरुक्षेत्रे` is searched as `dharmakṣetre kurukṣetre`: 106 results, against 1 as typed. The page
says "Searched as … — transliterated from Devanagari"; the palette does the same.

## Where the bundle is served from

`PAGEFIND_BASE` in `src/features/search/pagefind.ts` is `import.meta.env.VITE_PAGEFIND_BASE`, or `/pagefind/` when
that is unset. It is the only place that knows the location: `pagefind.js`, Pagefind's `basePath` (index chunks,
fragments, wasm) and the two JSON files are all fetched from it. Result links are app routes (`baseUrl: "/"`), so
they do not depend on it. A base on another origin works (checked with a sample bundle served from another port) if
that origin sends CORS headers; Pagefind then runs without its web worker, on the main thread.

## Ranking

- **Exact titles lead.** A record whose title is exactly what was typed (diacritics and punctuation ignored) is moved
  to the top of the first page and of the palette's hits. Pagefind alone put "Jaya Radha Madhava Radha Madhava Radhe"
  (103.1) just above "Jaya Radha Madhava" (102.6), because the longer title repeats the words.
- **Lyric lines typed without diacritics.** For 35 sampled songs, one line from a later stanza each: the song came
  first for 30 and second or third for 5 (another version of the same song, or a song sharing the line, came first);
  never lower. A talk in which a song is sung and explained can rank just above the song
  (`yasoda nandana braja jana ranjana`: talk 64.2, song 62.0).
- **Every word must match.** A lyric typed in another transliteration (`dana` for `dān`, `yei` for `jei`) finds nothing.
- **One-word searches for names the songs are full of** (`radha`, `caitanya`, `guru`) open with songs on the "All"
  tab: short, term-dense records reach the top of BM25 for such words, and the title weight adds to it. The kind tabs
  narrow the list in one click. Lowering the song weights (and rebuilding) would soften this only slightly.

## Runtime behaviour worth knowing

- **Pagefind finds, the table counts.** Once an instance has a filter loaded, Pagefind counts every filter value for
  every search, and a search for a common word then takes ten times as long (`krsna` 1.1 s against 10.1 s, `love`
  0.11 s against 1.6 s; measured 6 Dec 2026 on a busy machine). The page therefore never asks Pagefind for counts or
  filtered searches: one instance, `fast`, which never loads a filter, does every word search (the page's and the ⌘K
  palette's, shared: `pagefindSearch` keeps the last twelve); the kinds, counts beside the tabs and filters, filters,
  date sort, time lens and the grouping of a talk's passages into one result come from the record table, at once and
  exactly. A second instance, `browse` (`pagefind.js?browse`), is started only to list a type of text without words
  (`?kind=song`): one filter-only search per kind (`recordsOfKind`).
- **The same word, the same count** (review findings A4a-37, A11-10). Pagefind searches a word by its English stem
  ("devotional" → "devot") and extends the stem to every word that begins with it, but only within the index chunks it
  has loaded, and for a word it loads only the chunk of the word and the chunk of the stem: "Krishna" counted 3,711 on
  a fresh page and 3,759 once "krsna" had loaded the next chunk; "devotional service" in letters 492 after a reload and
  871 once the words typed on the way had loaded the chunk of "devoted". Before a word search the page preloads every
  chunk the word's and its stem's longer forms lie in (at most 8 each; three letters or more; not inside quotes), found
  with the table's `chunks` and `stem.ts` — Snowball 3.0 English, the stemmer of Pagefind 1.6, checked word for word
  on 93,369 words of the corpus (compare again when Pagefind is upgraded). Left open: "the" and two-letter stems
  ("being" → "be", "going" → "go") fill too many chunks, so their count can still change with what was searched before.
- **Everyday spellings, both ways.** "Krishna", "Chaitanya", "Vrindavan", "shastra" … are searched together with the
  texts' spelling (`spellingsOf` in `deva.ts`; the two lists merged by score, each record once), and the texts'
  spelling together with the everyday one that adds most (`everydayOf`: krsna → krishna, which adds 2,887 records,
  mostly letters; vrndavana → vrindaban 1,416; svami → swami 7,070 — the list `COMMON` was measured on the bundle of
  6 Dec 2026 and holds only spellings that add ten records or more). "Krishna", "krsna" and "kṛṣṇa" therefore give
  the same count (16,273 results). `looseKey()` makes a typed word and a head-word meet for the dictionary and the
  śloka index (offered to the language package).
- Cold start for a query downloads `pf_meta` (0.5 MiB), the wasm, the record table (252 kB, in parallel) and one to
  four index chunks (≤ 0.85 MiB each), more for a short word whose longer forms fill several chunks; each page of 12
  results then fetches up to 12 fragment bundles (~8 kB each). The meaning index is fetched only when the switch asks
  for it ("Both" or "Close in meaning").
- Sorting by date lists only the dated texts (talks and letters); the tabs and filters then count only those, and the
  page says how many results without a date it leaves out.
- `?kind=song`, `?kind=Song` and `?kind=Songs` all select the Songs tab; the filter value stored in the index is `Song`.
- In `vite dev` the module is imported through `new Function("u", "return import(u)")`, because the dev server
  appends `?import` to dynamic imports and refuses files in `/public`. Production uses a plain
  `import(/* @vite-ignore */ url)`. Without the bundle the page and the palette say so and keep reference jumps working.
- Output is not byte-stable between runs (records are added concurrently), so a rebuild rewrites most files.
