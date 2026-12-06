# Search by meaning — notes (tracker row 6.4)

Everything needed to rebuild, check and continue the meaning search lives in the repository: the generator and the
tests in `scripts/sem/`, the browser code in `src/features/sem/`, the generated files in `public/index/sem/` (made only
by the generator), and this file. Scratch folders are not needed for anything.

**Status (6 December 2026, 08:08 UTC).** Done and checked in a real browser: generator, validator, tests, tokenizer
twin test, the data in `public/index/sem/` (written by the generator through `build_all.py`), the browser engine, the
`/meaning` page (route registered in `src/components/Site.tsx`; in the menu under **Explore** —
`src/components/shell/nav.ts` — and on phones under the Search tab), the `<CloseInMeaning/>` rail at the end of verse
pages, prose chapters, talks and letters, and the behaviour flow `6.4-meaning`. Live since release 11 (6 Dec, 00:14
UTC; the rail on talks and letters since release 13).

The audit build of 6 Dec (package `sem`, handed back 07:58 UTC, 14 findings fixed; record
`docs/audit/fix/handback/sem.md`) changed the feature in the tree — **not yet in a release**; its data was written by the
coordinator's data run for release 15 (6 Dec, 08:19–08:25 UTC; `validate_sem.py --current` passed): the trained model
is kept in the repository (§3.3); talks without a transcript, title
pages and the compiled letter digest are nobody's neighbour, and the two files of one recording are one work (§4.6);
every reading page gets its "Close in meaning" from one small rail file, read once the page is idle (§4.6, §8, §11);
links carry the passage's words and the reading page opens at them, marked (`?hl=`, §11); `/meaning` shows one card
per work, says "No close passage" when nothing holds half of the thought, and shows one continuous excerpt (§11); the
map page `/meaning/map` (§4.7, §11); the behaviour flows `audit-sem-*` (§9). What is left: §12.

---------------------------------------------------------------------------------------------------------------------

## 1. What it is

A reader types a thought ("pleasure and pain come and go like summer and winter") and gets passages from the verses (translation
and purport), the talks, the letters and the prose books, ranked by closeness of meaning, even when the passages use
other words. Everything runs in the reader's browser from static files; there is no server compute and no outside
service. The model is trained offline, on the corpus itself, by a repository script; no pretrained weights are used
(model hubs are not reachable and must not be used).

The ranking is a statistical one, made from the texts; it is not an interpretation. It complements the word search
(`/search`), it does not replace it.

What the measurements say, in one line: **it helps most with paraphrased questions (+2.8 points P@10 over word search,
95% interval +1.0 to +4.7, 18 thoughts better, 4 worse) and is level with word search otherwise (+1.0 points R@10 on
the question test, interval −0.1 to +2.1; MRR level).** It is weaker than word search on letters (§6.2). (Set of
6 Dec 08:25; the set of releases 11–14 measured +1.8, interval +0.7 to +2.9, on the question sample of 5 Dec — §6.)

## 2. Where everything is

| Path | What |
|---|---|
| `scripts/sem/build_sem.py` | The generator: stage 3 mirror → `public/index/sem/`. Reads only the mirror, the generated lists in `public/index`, the question lists in `public/kg` and the kept model in `scripts/sem/model/`. Runs the evaluation and the validator before it swaps the new files into place. |
| `scripts/sem/model/` | The kept word vectors (§3.3): `w2v.words.txt` (31,735 words), `w2v.f32` (their float32 rows, 64 dims, 8.1 MB), `w2v.json` (how and on what they were trained, SHA-256 of both files). Rewritten only when the generator trains anew. |
| `scripts/sem/eval_sem.py` | The tests. Scores the shipped files exactly the way the browser does (numpy twin of `core.ts`). Modes: `shipped`, `candidates`, `read`, `twin`, `testset`, `page` (what the page does with the ranking: the "No close passage" floor and one card per work, on the two tests). |
| `scripts/sem/validate_sem.py` | Structural check of a built set (standard library only); builds every rail file again from the other files and compares. `--current` also checks that the set belongs to the mirror on disk. |
| `scripts/sem/paraphrase_test.json` | The paraphrase test: 60 thoughts, their rules and their 14,535 resolved relevant passages. |
| `scripts/sem/twin_test.mjs` | Checks that the browser tokenizer (`src/features/sem/tokenize.ts`) gives exactly the Python tokens. |
| `src/features/sem/tokenize.ts` | Browser twin of the rule set (§4.2). Change both or neither. |
| `src/features/sem/core.ts` | Pure functions: parse the files, score, rank, one card per work (`arrange`), neighbours, the excerpt (`closestSentences`). No fetching. |
| `src/features/sem/engine.ts` | Lazy loading (`indexUrl("sem/…")`), caching, `search`, `embed`, `neighbours` (from a rail file, else a neighbour file), `loadLeads`, `loadMap`, `loadClusters`, `describe`, `textOf`. |
| `src/features/sem/SemPage.tsx`, `MapPage.tsx`, `CloseInMeaning.tsx`, `ui.tsx`, `routes.tsx`, `index.ts` | The `/meaning` page, the map page `/meaning/map`, the rail, the pieces they share (collection colours, the second line of a passage, the list of passages), the two routes, the public exports (§11). |
| `src/features/sem/arrive.ts`, `arriveRun.ts`, `ArriveMark.tsx` | Arriving on a passage (§11): a link carries the passage's words (`?hl=`); the reading page scrolls to them and marks them. `<ArriveMark/>` is mounted once in `src/components/Layout.tsx`. |
| `scripts/qa/flows/audit-sem.mjs` | The behaviour flows of the audit build (§9); `6.4-meaning` is in `scripts/qa/flows/discover.mjs`. |
| `public/index/sem/` | The generated files (§10). Never edit by hand; rebuild. |

## 3. How to rebuild

### 3.1 Packages (once per machine)

    pip install --user numpy scipy gensim scikit-learn umap-learn snowballstemmer

Versions used for the shipped set: numpy 2.5.3, scipy 1.18.1, gensim 4.4.0, scikit-learn 1.9.1, umap-learn 0.6.0
(numba 0.68.1, pynndescent 0.8.0), snowballstemmer 3.0.1, Python 3.13 (the sync workflow installs exactly these, §3.5).
The manifest records the versions of snowballstemmer, umap-learn and scikit-learn it was built with, and the gensim
version the kept model was trained with. When a package is missing the generator says which, writes nothing and exits
**3** ("skipped"): `build_all.py` then records nothing and keeps `sem` stale (§3.5).

### 3.2 Build

    python3 scripts/sem/build_sem.py                              # → public/index/sem  (the generator owns this folder)
    python3 scripts/sem/build_sem.py --out /scratch/sem           # anywhere else, e.g. to look before replacing
    python3 scripts/sem/build_sem.py --work /scratch/semwork      # keep the intermediate files between runs (§3.3)
    python3 scripts/sem/build_sem.py --threads 3 --no-eval        # thread cap (default 3); skip the tests
    python3 scripts/sem/build_sem.py --retrain                    # train the word vectors anew, replace the kept model (§3.3)
    python3 scripts/sem/build_sem.py --model-dir /scratch/m       # read and write the model elsewhere (or SEM_MODEL_DIR)
    python3 scripts/build_all.py --only sem                       # the same through build_all (records its state; §3.5)
    SEM_WORK=/scratch/semwork python3 scripts/build_all.py --only sem   # … keeping the intermediate files

The generator writes into `<out>.tmp`, runs the tests and the validator there, and only then swaps the folder into
place; a failed run leaves the old files untouched. **While it runs, `public/index/sem.tmp/` exists: do not commit it**
(a save of the tree during the build of 5 Dec 2026 caught it once; since then `.gitignore` lists `public/index/sem.tmp/`;
the next build clears a leftover one before it writes). It re-runs itself with `PYTHONHASHSEED=0` and caps the numeric
libraries at `--threads`. Peak memory 3.1 GB (measured on 5 Dec, on a build that trained the model).

Times on this machine (4 cores, 3 threads used, 15 GB), measured on a build from nothing (empty `--work`, 5 Dec 2026):

| Step | Time |
|---|---|
| Reading the mirror into units | 7 s (cached in `--work`) |
| Tokens | 10 s (cached) |
| **Training the word vectors** (word2vec, 18.2 M tokens, 8 epochs) | Only with `--retrain`, or when the kept model no longer fits the texts (§3.3): **468 s ≈ 8 min** (earlier runs: 384–838 s, depending on the load of the machine). Otherwise the kept model is read and checked in well under a second. |
| Stems, BM25, meaning vectors | 5 s |
| Neighbours (exact tf-idf, 52,821 units) | 65–95 s |
| Postings files | 3 s |
| Map (UMAP) + 100 regions | 40–46 s |
| Rail files, `leads.json` (6 Dec) | 3 s |
| Tests (question + paraphrase + citation) | 11–14 s |
| **Whole build** | **629 s ≈ 10.5 min with training (`--retrain`); with the kept model about 3–5 min** — measured on 6 Dec: 4.2 min (05:04) and 5.0 min (05:09); 22 min (06:09) and 35 min (07:05) under the load of the audit build; 6.6 min (08:19–08:25, the data run for release 15, `build_all.log`) |

### 3.3 The intermediate files and the model

`--work DIR` keeps `units.pkl` (118 MB, the passage texts), `tokens.pkl` (75 MB), `tests.pkl` (the question test),
`xref.pkl` (the citation test) and `stage3.txt` (the mirror and the state of the generated lists they belong to: when
the mirror **or the generated lists** — `lectures.json`, `letters.json`, `books.json`, `verses/` — change, the folder
is cleared and everything is read again). Without `--work` a temporary folder is used and deleted. The work folder
holds no model any more (until 6 Dec it held `w2v.kv`).

**The trained model is kept in the repository**, in `scripts/sem/model/`:

| File | What |
|---|---|
| `w2v.words.txt` | the 31,735 words that have a vector, one per line, in the model's order |
| `w2v.f32` | their rows: little-endian float32, 31,735 × 64 (8.1 MB) |
| `w2v.json` | the parameters, the gensim version (4.4.0), the threads, the mirror it was trained on (`93e699cb29cb011f91bf`, trained 5 Dec 2026, 23:02 UTC), the number of tokens (18,249,880), the share of the corpus tokens it covered (99.57 %) and the SHA-256 of both files |

A build reuses it when its parameters are the generator's (`W2V` in `build_sem.py`) and it still fits the texts: the
same mirror, or a share of covered tokens at most 0.4 points (`MODEL_MIN_COVER`) below what it covered when it was
trained. Otherwise — or with `--retrain` — the build trains anew (≈ 8 min, peak 3.1 GB) and replaces the three files
(not in a sample build with `--limit`). Files that do not match their SHA-256, or do not belong together, are not used:
the build then trains anew. `--model-dir DIR` (or `SEM_MODEL_DIR`) reads and writes the model elsewhere, for
experiments. So every machine starts from the same word vectors, and a build takes minutes instead of a quarter of an
hour. The manifest names the model a set was built with (`model.dense.word2vec`: `trained`, `trained_on`,
`token_cover`, the SHA-256 of `w2v.f32`).

The shipped set of release 11 and every build since use this model: `words.txt`, `wvec.bin` and `uvec.bin` are byte
for byte the same in the sets of 5 Dec 23:57 and 6 Dec 05:23, 07:30 and 08:25 (compared by the SHA-256 in their
manifests).

The browser does not need the model: `wvec.bin` carries the 16,000 most frequent of its words, quantised, and
`uvec.bin` the passage vectors. Training uses 3 worker threads; gensim is then not bit-for-bit repeatable (thread
scheduling), so a retrained model gives slightly different vectors. Measured on 5 Dec, on that day's question
sample (§5): the build from nothing above (a second, independent training) gave question R@10 38.5 (shipped 38.6),
paraphrase P@10 21.0 (21.3); against word search +1.7 [+0.6, +2.8] (won 225 / lost 165) and +2.5 [+0.8, +4.3] P@10
(won 17 / lost 4) — the same conclusions. Every build
measures itself again and writes the numbers into `manifest.json` (`eval`). gensim documents that only a single worker
thread makes training repeatable (`--threads 1`; slower, not tried here).

### 3.4 Checks

    python3 scripts/sem/validate_sem.py                          # public/index/sem: every file, size, checksum, rule
    python3 scripts/sem/validate_sem.py --dir /scratch/sem       # another folder
    python3 scripts/sem/validate_sem.py --current                # … and that it belongs to the mirror on disk

    python3 scripts/sem/eval_sem.py --work DIR shipped --dir public/index/sem   # the three tests on a built set
    python3 scripts/sem/eval_sem.py --work DIR candidates                       # §7: the method comparison again
    python3 scripts/sem/eval_sem.py --work DIR read --dir public/index/sem      # print the top 10 of each thought
    python3 scripts/sem/eval_sem.py --work DIR page --dir public/index/sem      # the page: "No close passage" floor, cards per work
    python3 scripts/sem/eval_sem.py --work DIR twin --out /scratch/twin.json    # 500 random passages + hard strings
    node scripts/sem/twin_test.mjs /scratch/twin.json                           # browser tokenizer = Python tokenizer

(`--work` points at the same kind of folder as the generator's; the modes build what they need into it.)

### 3.5 In `scripts/build_all.py` and in the scheduled sync

`build_all.py` has a `sem` entry (inputs: the stage 3 id and the reviewed lists that `build_sem.py` and
`build_index.py` read; after `index`; output `public/index/sem`). It checks the six packages before it starts the
generator (`SEM_NEEDS` in `build_all.py` = `NEEDS` in `build_sem.py`), and the generator itself exits **3** when one is
missing (finding A10c-06). Either way `sem` is "skipped — still stale": nothing is recorded in `build_state.json`, and
`--check` / `--list` keep showing it stale ("cannot be built here"). So nothing has to be forced: a plain
`python3 scripts/build_all.py --only sem` runs it on a machine with the packages. A builder whose input builder is stale
and not part of the run (for `sem`: `index`) still runs, but is not recorded as up to date — so run `sem` after
`index`; a plain `python3 scripts/build_all.py` does, in dependency order. (Until 6 Dec the generator exited 0 without
the packages and `build_state.json` then counted `sem` as built; the advice to force it with `--force` or `--mark sem`
no longer applies.)

**The scheduled sync** (`.github/workflows/sync-stage3.yml`) installs the packages, pinned to the versions of §3.1
(Python 3.13), since the save of 6 Dec 06:40 UTC, and runs `validate_sem.py --current` after the build: a sync
rebuilds `sem` with the rest (about a minute of installing, then a build with the kept model, no training). It has not
run with these steps yet (on GitHub so far: the scheduled run of 00:12 on 6 Dec failed at "Has the source changed?"
for want of `SOURCE_REPO_TOKEN`, the one of 07:43 was skipped because the schedule is off). Where `sem` cannot be built
(a machine without the packages), the old meaning files stay while the mirror moves on: the site keeps working (every
file it fetches is checked by length), `validate_sem.py --current` fails, and a passage whose stage 3 file was renamed
or removed shows "This passage could not be loaded." on its card.

## 4. Method

### 4.1 Units (what gets one vector)

| Collection | Unit | Count | Link |
|---|---|---|---|
| verse | one verse file: translation + purport (no word-for-word, no verse text) | 20,301 | `/verse/{id}` |
| talk | one segment of the search index (non-empty normalized text) | 23,773 | `/lectures/{id}#S{NN}` |
| letter | one letter: body + postscript | 6,582 | `/letters/{id}` |
| book | prose chapters cut on paragraph boundaries into chunks of ≤ 600 words (hard limit 900) | 2,165 | `/books/{code}/{stem}` (+ offsets) |

52,821 units, 18,249,880 tokens, 78,648 distinct words. 890 talk units belong to talks that duplicate another talk
(same recording under two ids — the second file, `dupOf` in `lectures.json`); they are never ranked and never shown as
neighbours, and the two files of one recording count as one work (§4.6). 157 units have fewer than 4 words with a
vector and get no meaning vector (title pages etc.); they are never ranked either.

**Songs are not included**: their lyrics are Bengali and Sanskrit in transliteration and the translations are short; the
word search finds a song by its title and first line much better. (Adding them later: a fifth kind in `KINDS`, units
from `public/corpus/stage3/songs`, a colour, and the tests re-run.)

### 4.2 Tokenizer (the rule set; Python `words()` = `src/features/sem/tokenize.ts`)

- T1 fold: Unicode NFD, delete the combining marks U+0300–U+036F ("Kṛṣṇa" → "Krsna").
- T2 words: maximal runs of A–Z a–z in the folded text, lower-cased; everything else separates.
- T3 drop words of one letter. No phrases, no stop list at this stage.

The browser needs no stemmer: `words.txt` maps every corpus word to its stem line. A query word that is not in the
table is **unknown** and the page shows it to the reader ("not in the texts: …").

### 4.3 The word half (lexical)

BM25 over Snowball English stems, k1 = 1.2, b = 0.9. The 21 stems that occur in more than 60% of the units are dropped
(the is of and to that you in are this he so it not be there have but all for by). Each (stem, unit) weight is stored
as a uint8 impact with one float32 scale per stem, in 256 postings files (stem id mod 256); the unit indices are
varint (LEB128) gaps. A query loads one postings file per distinct stem (36–107 kB, median 55 kB).

### 4.4 The meaning half (dense)

Skip-gram word2vec trained on the corpus tokens (gensim; d 64, window 8, negative 10, min count 5, sample 1e-4,
8 epochs, seed 1, 3 workers): 31,735 words with a vector. A passage vector is the SIF-weighted mean of its word vectors
(weight a / (a + p(w)), a = 1e-3), with the first principal component of all passage vectors removed (the "common
direction"); the removal is folded into the word rows, so the browser's query vector is computed the same way.
Shipped: the 16,000 most frequent word rows as int8 (one float32 scale per row), the passage vectors as 4-bit values
(two per byte, value + 8, high nibble first).

### 4.5 The ranking

    score = 0.8 × (word score / best word score of the query)  +  0.2 × cosine(query vector, passage vector)

(1 instead of the best word score when no query stem has postings; then the order is the cosine alone.) Units without a
vector (flag 1 unset) and units of duplicate talks (flag 2) are never ranked. The browser keeps the top k with a heap.

### 4.6 Neighbours ("Close in meaning")

Exact tf-idf cosine over stems (1 + ln tf, smooth idf, dropped stems weigh 0); products split into a dense part (stems
in more than 1,000 units) and a sparse part; 64 candidates per unit, then the rules:

- a candidate with cosine ≥ 0.95 is the same text elsewhere (a repeated verse, a duplicate file): skipped (1,606 skips
  in sem's build of 6 Dec 07:05–07:41, whose neighbour files the set of 08:25 repeats byte for byte; 1,821 in the
  build of 5 Dec, before the rules below);
- at most 1 neighbour from the unit's own work (a talk — **the two transcript files of one recording are one work**,
  `labels.json` talks' 8th field, duplicate-of, so the rail never offers the other file (finding A10b-11) —, a letter,
  a prose chapter; for a verse, its chapter);
- 12 nearest, then the best 2 of each **other** collection when their cosine is ≥ 0.10 (so a rail can show other
  collections; before this, letters had 96% letter neighbours and talks 91% talk neighbours).

**Who is nobody's neighbour** (since 6 Dec; besides the passages without a meaning vector and the second file of a
recording):

- a talk segment with fewer than 16 transcribed tokens (`min_spoken`; counted outside [notes], (notes), tags and
  speaker marks), and every segment of a talk with fewer than 20 in all (`min_talk`), has no neighbours and is nobody's
  neighbour: 205 segments in 57 talks — "[Audio only …]", "[Transcript pending.]", announcements of a recording,
  transcripts in Devanagari (finding A2a-27);
- a prose section with fewer than 20 tokens in all (`min_book`) holds only a heading: the 17 title pages and
  `KRSNA_INTRODUCTION` (the one word "Introduction") — 18 sections with no neighbours, nobody's neighbour. In the set
  of 6 Dec 05:23 they stood in 766 rail rows, `KRSNA_TITLE` alone in 331;
- a letter file that is a compilation (`source_subtype` `letter_digest`, `not_target`; 1 file) is never a neighbour; it
  keeps neighbours of its own (finding A2b-39).

`manifest.json → model.neighbours` names each rule and its numbers (`min_spoken`, `min_talk`, `not_target`,
`min_book`, `apart`). Width 18 per unit. The neighbour files cut the units into ranges of about 2,500 units, never
inside a work (21 files, each ≤ 160 kB, checked by the validator).

**Rail files** (finding A4b-35). The generator also writes the rail of every text — what "Close in meaning" shows for
it, exactly as the browser would choose it from the neighbours (`rail_pick` in `build_sem.py`, twin of
`neighboursOfUnits` in `engine.ts`): the best passage of each other work; the nearest 5 (the limit 8 less 3) of them;
then one of each collection not yet among them whose best reaches 0.6 of the nearest; filled up to 8; nearest first.
The rails are grouped into files, named from the text's kind and id alone:

| Files | Group |
|---|---|
| `rail/v/<chapter>-<n>.json` | verses: one file per chapter and block of 50 verse numbers (n = (verse number − 1) div 50) |
| `rail/t/<yymm>.json` | talks: the first four characters of the talk id |
| `rail/l/<yyyymm>.json` | letters: the first six characters of the second part of the id (`LTR_19680612_…` → `196806`) |
| `rail/b/<n>.json` | prose chapters: FNV-1a (32 bit) of the chapter stem, modulo 8 |

Characters other than A–Z a–z 0–9 _ become _. In the set of 6 Dec 08:25: 880 files (verses 554, talks 130, letters
188, books 8) for 31,085 works, 16.1 MB; median 18 kB (7 kB gzip), largest 89 kB (26 kB gzip; `rail/t/7606.json`). `manifest.json → rail`
holds the layout, the numbers, the bytes and one SHA-256 over all rail files (they are not listed one by one under
`files`). Every work a page can open has its rail file; a text with nothing to compare has no record in it, and the
page then shows no block (§11).

### 4.7 Map and regions (shown on `/meaning/map`, §11)

UMAP (umap-learn 0.6.0) on the precomputed 15-nearest tf-idf graph, random_state 42, n_jobs 1, compatibility layout.
Coordinates scaled to 0…65534 on both axes by one factor (65535 = not on the map). On the map is every passage that
may be a neighbour (flag 4 of `umeta.bin`): not the passages without a meaning vector, the second file of a recording,
a talk segment without a transcript, a heading-only section or the compiled letter digest (§4.6) — `counts.on_map` =
51,706 of 52,821 in the set of 6 Dec 08:25. Regions: k-means, k = 100, seed 0, on the map coordinates; each
region is named by its three most distinctive word forms (score p·ln(p/p0) over stems in ≥ 5% of the region's units,
p0 = the share expected from the region's mix of collections; transcript notes, fillers and initials skipped; at most
one Sanskrit word), in their original spelling from the texts. The labels are statistical and some read oddly; they
are AI-free but still not curated, so the map page presents them as names made by a program from frequent words, not
as headings of the texts.

## 5. The tests

- **Question test** (known-item search; seed 7): one AI-extracted question in `public/kg` from each of 1,500 random
  verses and 1,500 random talk segments, and every question of the letters and the book chunks that have one; the one
  passage it was extracted from is the answer (`build_testset` in `eval_sem.py`). R@k = share of queries whose source
  passage is in the top k; MRR = mean reciprocal rank. The questions were written from the passages, so they share
  their words: **this test favours word matching**; it guards against losing ground. **The sample follows the
  knowledge digest**: with the digest of 6 Dec 08:12 it is 3,738 queries (1,500 verse, 1,500 talk, 291 letter, 447
  book); with that of 5 Dec it was 3,464 (253 letter, 211 book, and other verses and segments). Figures of different
  digests are not comparable.
- **Paraphrase test** (`scripts/sem/paraphrase_test.json`, 60 thoughts written in plain modern English that avoid the
  key words of the passages they are about; checked after folding and stemming). A passage is relevant when its text
  satisfies the thought's rule (groups of alternatives, regexes with minimum counts) or it is listed in `ids`; 14,535
  relevant passages in all. P@10 = share of the top 10 that are relevant; S@10 = share of thoughts with at least one
  relevant passage in the top 10. Statistics are over 60 thoughts: treat differences under ±2 points as noise.
- **Citation test** (for neighbours; seed 11): pairs from `public/index/xref` (so a new index can change the sample) —
  a talk segment and the verse it cites (L, 3,000), a letter and the verse it cites (T, 248), a purport and the verse
  it cites (V, 1,500). hit@12 = the cited
  verse is among the unit's 12 neighbours (chance 0.023%). In the method comparison: rank of the cited verse among all
  20,301 verses (top-10 share).
- **Word search baseline** ("words"): BM25 over unstemmed words, k1 1.2, b 0.75, over the same units — a stand-in for
  the site's word search (Pagefind ranks pages, not these units, so it cannot be scored on the same tests directly).

Differences are paired: 95% interval from 2,000 bootstrap resamples of the queries, and the counts of queries won and
lost.

## 6. Results (the set in `public/index/sem`)

The set built on 6 Dec at 08:25 UTC by the data run for release 15 (its `manifest.json → eval`; `validate_sem.py
--current` passed). Its question sample is that of the knowledge digest of 08:12 (§5). The set shipped in releases
11–14 was measured on the sample of 5 Dec: question R@10 38.6 against 36.8 for word search (+1.8, interval +0.7 …
+2.9), the paraphrase figures as below.

### 6.1 All queries

| Ranker | Q R@1 | Q R@10 | Q R@50 | Q MRR | P@10 | S@10 |
|---|---|---|---|---|---|---|
| **meaning (shipped: 0.8 word + 0.2 meaning)** | 20.2 | **40.2** | **56.5** | .270 | **21.3** | **66.7** |
| lexical half alone (stems, BM25) | 20.1 | 40.6 | 55.6 | .271 | 18.0 | 60.0 |
| meaning half alone (SIF d64) | 4.9 | 14.4 | 25.7 | .083 | 19.8 | 61.7 |
| word search baseline | 19.7 | 39.1 | 55.0 | .264 | 18.5 | 63.3 |

| Paired difference | Δ | 95% interval | won / lost |
|---|---|---|---|
| meaning − words, question R@10 | +1.0 | −0.1 … +2.1 | 231 / 192 |
| meaning − words, question MRR | +0.006 | −0.001 … +0.013 | 1,562 / 1,448 |
| meaning − lexical, question R@10 | −0.4 | −1.0 … +0.2 | 61 / 76 |
| meaning − words, paraphrase P@10 | **+2.8** | **+1.0 … +4.7** | **18 / 4** |
| meaning − lexical, paraphrase P@10 | +3.3 | +1.7 … +5.2 | 19 / 4 |

On the question test the meaning ranking is level with word search (the interval includes 0); on the paraphrase test
it is better. Neighbours, citation test hit@12: talk segment → cited verse 4.6% (n 3,000), letter → cited verse 1.6%
(n 248), purport → cited verse 9.9% (n 1,500); chance 0.023%. The neighbour files of this set are byte for byte those
of sem's scratch build of 07:30, which scored 5.0%, 1.6% and 10.4% on the sample of the index of 06:58: the difference
comes from the sample (drawn from `public/index/xref`, rewritten at 08:05), not from the neighbours. The set of 5 Dec,
with the neighbour rules of that day (§4.6), scored 5.9%, 1.6% and 10.4%.

### 6.2 By collection (question test, R@10)

| Collection (n) | meaning | lexical | words |
|---|---|---|---|
| verse (1,500) | **49.9** | 48.9 | 43.1 |
| talk (1,500) | 26.6 | 27.8 | 28.5 |
| letter (291) | 59.1 | 62.5 | **67.0** |
| book (447) | 40.9 | 41.2 | 43.6 |

The gain comes from the verses (+6.8 over words). **Letters lose 7.9 points** (stemming and the length setting b 0.9
cost 4.5; the meaning half costs 3.4 more): letter questions are full of names and particulars that exact words find
best. Talks (−1.9) and books (−2.7) are a little below word search on this test (no interval is computed per
collection). A reader looking for a particular letter should use the word search; the page says that word search
finds exact words and names better.

### 6.3 Paraphrase test, per thought

Meaning better than words on 18 thoughts, worse on 4, equal on 38 — of which 18 have P@10 = 0 for both (both miss).

- Worse: P07 "a man who used to leave animals half dead, reformed by a travelling sage" (0.3 against 0.4), P09 "a
  five-year-old prince who went to the forest after his stepmother insulted him" (0.8 / 0.9), P17 "a soldier who lost
  his nerve because the opposing side was made up of his own uncles and cousins" (0.0 / 0.2), P38 "what single
  spiritual practice works for people of our times" (0.0 / 0.1).
- Both miss, for example: P02 "how can I stop my thoughts from wandering all the time", P27 "why do we first present
  our meals to the Lord before eating them", P33 "what is our true identity, what are we by our very nature", P42 "do
  cats and dogs have a spirit inside them like we do", P54 "do your work but don't count on getting what you want out
  of it". The passages answer these in their own terms (mind, prasādam, eternal servant, soul, fruitive results), and a
  64-dimension average of word vectors trained on 18 M tokens does not bridge everyday words to those terms reliably.
- Better, for example: P53 "pleasure and pain come and go like summer and winter; just put up with them" (0.9 / 0.7),
  P13 "two drunken brothers who attacked a holy man and were then forgiven and changed" (0.5 / 0.3), P26 "how many
  times a day should one go around the prayer beads repeating the names of God" (0.5 / 0.3), P51 "a realm that needs
  no sunlight or electricity, from which no one comes back" (0.4 / 0.2).

`eval_sem.py read` prints the top 10 of each thought.

## 7. What was tried (method selection, measured on the same tests)

Question test R@10 / paraphrase P@10 (S@10). "a" = weight of the word half in the fusion. Measured on 5 Dec with the
question sample of that day (3,464 queries, §5): the rows compare with each other, not with §6.

| Candidate | Q R@10 | P@10 | Note |
|---|---|---|---|
| BM25 words (k1 1.2, b 0.75) | 36.7 | 18.2 (63.3) | = word search baseline |
| BM25 stems (b 0.9) | 38.5 | 18.8 (61.7) | stemming helps the questions |
| … stems in > 25% of units dropped | 36.7 | 16.8 (56.7) | too many dropped: rejected |
| … stems in > 50% dropped | 38.5 | 17.8 (60.0) | |
| … stems in > 60% dropped | 38.6 | 17.8 (60.0) | shipped lexical half (smaller postings) |
| LSA (tf-idf SVD) d64 / d128 / d256 alone | 4.5 / 6.0 / 9.4 | — | far too weak: rejected |
| SIF over word2vec d64 alone | 14.4 | 19.3 (60.0) | |
| SIF d128 alone | 17.2 | 22.3 (61.7) | |
| ICT dual encoder (inverse cloze task, trained here) d64 alone | 20.1 | 14.8 (48.3) | learns the question test, not paraphrases |
| BM25 stems + SIF d64, a 0.5 / 0.6 / 0.7 / 0.8 | 34.8 / 36.9 / 37.7 / 38.5 | 23.5 / 22.8 / 22.2 / 20.8 | |
| BM25 stems + SIF d128, a 0.5 / 0.6 / 0.7 / 0.8 | 35.7 / 37.4 / 37.8 / 38.5 | 24.7 / 23.7 / 22.3 / 21.2 | d128 = d64 at a 0.8 within noise |
| BM25 stems + ICT d64, a 0.6 / 0.8 | 38.6 / 39.1 | 21.5 / 19.3 | best question test, weaker paraphrases |
| query expansion (3–5 nearest words per query word) + SIF, a 0.5 | 29.8–34.2 | 25.7–28.5 | paraphrases up, questions below word search: rejected |
| BM25 stems (60% dropped) + SIF d64 int8 rows / 4-bit units, a 0.8 | 38.6 | 21.3 (66.7) | **shipped** |

Decisions:

- **Fusion weight 0.8**: the brief says not to ship anything worse than word search. Below 0.75 the question test falls
  to the word-search level (a 0.6: 36.9) while the paraphrase test gains; 0.8 keeps the questions at the level of the
  stemmed BM25 and still adds +3.3 P@10 over it. Query expansion and lower weights were rejected for the same reason.
- **d64, not d128**: equal at a 0.8 within noise, half the download (unit vectors 1.7 MB instead of 3.4 MB raw).
- **SIF, not the ICT encoder**: ICT wins 0.5 points on the question test but loses 1.5 on paraphrases, which are the
  point of the page.
- **Quantisation** (int8 word rows, 4-bit passage vectors, uint8 impacts): no measurable loss.
- **Neighbours on tf-idf, not on the meaning vectors**: citation test (cited verse in the top 10 of all verses) tf-idf
  L 19.5 / T 14.9 / V 14.7 against SIF d64 9.5 / 5.2 / 11.8. Removing each collection's common direction made it worse
  (L 15.9): rejected.

## 8. Sizes

Figures of the set in `public/index/sem` (built 6 Dec 08:25 by the data run; measured from its files and its
`manifest.json`, which has the exact numbers: `first_query`, `rail`, `files`). Gzip at level 6, the level the builder
measures with; the first-query figures leave out `manifest.json`, which the page already has.

| What | Raw | gzip |
|---|---|---|
| Opening `/meaning`: `manifest.json` only | 49 kB | 18 kB |
| First query (from the first keystroke, or at once with `?q=`): `words.txt` 758 kB, `wvec.bin` 1,088 kB, `uvec.bin` 1,690 kB, `umeta.bin` 106 kB, `labels.json` 1,299 kB | **4.94 MB** | **3.01 MB** |
| + per distinct query stem, one postings file | 36–107 kB (median 55 kB) | |
| Rail of a whole work (every reading page): one `rail/…json` file, nothing else | median 18 kB, at most 89 kB | median 7 kB, at most 26 kB |
| Rail of one talk part, or of another number of passages: `manifest.json` + `labels.json` + one neighbour file (+ `leads.json` when a book passage is among them) | 49 kB + 1.3 MB + ≤ 150 kB (+ 201 kB) | ≈ 18 + 215 + ≤ 128 kB (+ 70 kB) |
| Map (`/meaning/map`): `map.bin` 211 kB, `cluster.bin` 53 kB, `clusters.json` 34 kB; `labels.json` only when a region is opened | 0.30 MB | 0.24 MB |
| `leads.json`: the first words of the 2,165 book passages (§10) | 201 kB | 70 kB |
| Whole folder: 1,167 files, **39.8 MB** — the manifest's own list (`files`: 256 postings files 15.4 MB, 21 neighbour files 2.9 MB, nine more) 286 files, 23.7 MB; `manifest.json` 49 kB; 880 rail files 16.1 MB | 39.8 MB | |

**The first query downloads about 3 MB (gzip).** Opening `/meaning` fetches only the manifest; the index is fetched
from the reader's first keystroke in the box, or at once when the address carries a thought (`?q=`: the page's code and
the index then load together), and "How this works" says so (finding A4b-25). While it arrives the page shows "Loading
the meaning index — about 3.0 MB, once per visit." Later queries fetch only the postings files of new stems. Browsers
cache the files (`?v=` + checksum in the URL; the manifest is fetched with `no-cache`; a rail file is fetched without
`?v=` and with `no-cache`, so it is revalidated once per visit). `.bin` files hardly compress (int8 / 4-bit data); JSON
and text do.

Code (a production build of the tree, 6 Dec 08:08): `SemPage` 21.9 kB (7.9 kB gzip), `MapPage` 10.9 kB (4.6 kB),
`engine` 9.3 kB (4.0 kB), `core` 9.2 kB (4.2 kB), `ui` 3.7 kB (1.6 kB), `CloseInMeaning` 2.0 kB (1.0 kB), `arriveRun`
3.5 kB (1.7 kB). Each arrives only where it is needed: the rail's code (`CloseInMeaning`, `ui`, `engine`, `core`: 24 kB,
11 kB gzip) where `<CloseInMeaning/>` is mounted, `SemPage` on `/meaning`, `MapPage` on `/meaning/map`, `arriveRun`
only when an address carries `?hl=`.

## 9. Browser contract (the engine)

- `loadManifest()` (no-cache) → every other file by its manifest name with `?v=<sha256 first 12>`; the byte length is
  checked against the manifest (a stale cache or a cut-off download is an error, not a wrong answer). The rail files
  are the exception: a reading page fetches its rail file by name (`railFile(kind, id)`, twin of `rail_file` in the
  generator), with `no-cache`, without the manifest.
- All fetches go through the app's `fetch` (which carries the access pass) on the main thread; no worker.
- `search(text, {kinds, years, k})` → hits `{i, score, lex, cos}` + the parsed query (known / unknown words) + time;
  also which of the thought's words each hit contains (`terms`, `found`), how much of the thought it covers (`cover`)
  and `close` — false when none of the first three passages covers half of the thought's weight (`COVER_FLOOR` = 0.5
  in `engine.ts`; the words that occur nowhere in the texts count as missing).
- `neighbours(kind, id, {seg, limit})` → the rail's passages. For a whole work and 8 passages: the work's record in its
  rail file (§4.6), one request. Otherwise (one talk segment, another limit, an index without rail files, a rail file that could not be read):
  `neighboursOfUnits` over the manifest, `labels.json` and one neighbour file — the best passage of each other work,
  the nearest limit − 3 of them, one of each collection not yet among them whose best reaches 0.6 of the nearest, then
  filled up to the limit, nearest first. A book passage's link carries its first words (`?hl=`, from `leads.json` or
  the rail file).
- `describe(table, i)` → title, sub-line, date, place, link, stage 3 file and the text span to show.
- `arrange(hits, …)` (core) → one card per work: a talk or a prose chapter is one card (its closest passage), its other
  passages fold under it; the collections are dealt in turn while their best remaining cards are within 0.9 of the
  best remaining one, otherwise simply closest first.
- `closestSentences(...)` (core) → one continuous piece of the passage, exactly as written: the sentence closest to the
  query with the sentences just before and after it, added in turn while the piece stays within 5 sentences and about
  520 characters (only the closest sentence itself is ever cut, at 360); never sentences from different places joined
  by "…". For talks it also names the speaker mark the piece stands under.
- A missing index (manifest 404, or a host that answers with the app's HTML page) raises `SemMissing`: the page shows
  "Search by meaning is being prepared." with a link to word search, the rail hides itself, and the manifest is never
  asked for again in that visit (one request; Chrome itself logs that one 404 line, the page logs nothing).
- A file that cannot be fetched raises `SemLoadError`: the reader sees a plain sentence and "Try again"; which file and
  which answer of the server go to the console only (finding A4b-38).

Measured in Chrome (Playwright, local QA server, this machine, 5 Dec 2026):

| What | Time |
|---|---|
| Scoring a query (all 52,821 units, both halves, top 50), as shown on the page | 5–28 ms over about 30 queries (the first ones of a visit are the slower) |
| Enter → results on screen, index already loaded (incl. fetching new postings files locally) | 70–190 ms |
| A link with `?q=` on a fresh profile → results on screen (download of 5.4 MB from a local server, decoding, first search) | 0.5–1.0 s; first excerpt 20–50 ms later |
| Opening `/meaning` → all first-query files in | 0.8–1.3 s (local server; on a real network add ≈ 3 MB of transfer) |
| The rail alone (`?like=`), measured before the rail files existed | requested exactly `manifest.json`, `labels.json` and one `nb/NN.bin` |
| The rail of a reading page, with rail files (flow `audit-sem-rail`, 6 Dec) | exactly one request under `/index/sem/`: the page's rail file (on `?like=` also `manifest.json` and `labels.json`, for the heading) |

The behaviour flow `6.4-meaning` (`scripts/qa/flows/discover.mjs`; `node scripts/qa/flows.mjs --only 6.4 [--mobile]`)
checks the main path on desktop and phone: a thought that never names Jagāi and Mādhāi finds them among the first five
passages, the ranking time, ten passages with one marked sentence, the Letters chip, "More like this", back; on desktop
also ↓ from the box. The flows of the audit build (`scripts/qa/flows/audit-sem.mjs`, `--only audit-sem-far,…`) check
what a reader would notice coming back:

| Flow | Checks |
|---|---|
| `audit-sem-far` | a thought the texts do not hold: "No close passage", not "closest first"; the unknown word named; the first card names the reader's words it has; a thought the texts hold: "closest first · n ms" (A4b-21) |
| `audit-sem-excerpt` | one marked sentence in each of the first five cards, no "…" between the sentences of an excerpt (A4b-22) |
| `audit-sem-arrive` | a book passage and a purport open at the passage, marked, not at the top of the page; Back returns to the list (A4b-23, A4b-31) |
| `audit-sem-works` | every talk once among the first ten cards, at least two collections, "n more parts of this talk" linked to the parts (A4b-26) |
| `audit-sem-rail` | 6–8 passages under a verse from one request (its rail file, under 120 kB); the second file of a recording never offers the first; a talk without a transcript: no block, never drawn and taken away, no failed request; "Undated" for a letter without a date (A4b-35, A10b-11, A2a-27, A2a-05, A2b-39) |
| `audit-sem-error` | a postings file answered with 500: a plain sentence without file name or status, then "Try again" works (A4b-38) |
| `audit-sem-map` | the map drawn with dots, the 100 regions listed as text, the largest region opened (its name, "Named by a program", its passages, `?region=` in the address), back to all regions (A10b-01) |

All of them skip themselves when `public/index/sem/manifest.json` is missing. The full browser check of 5 Dec 2026 (a
scratch script) passed: heading;
focus in the box; six example thoughts; the honest line; "How this works" with the manifest's numbers; `?q=` in the
address; 10 cards, then "Show 10 more"; closest sentences with exactly one marked; ↓ from the box to the first card,
↓/↑ between cards, Esc back; back/forward restore the thought and its results; the Letters chip keeps letters only;
"More like this" lists 6 passages; unknown words shown; the "no known words" and "too common" states; the loading
state on a slow network; the error state and its "Try again"; 375 px in dark, light and sepia without sideways scroll
and with every control at least 44 px tall; the rail (`?like=`) for a verse, a talk, a talk part, a letter and a prose
chapter (6–8 passages, other works only); zero console errors, zero page errors, zero failed requests. Tokenizer twin
test: 508 passages (500 random + 8 hard strings), 175,073 tokens, identical.

## 10. File formats (`public/index/sem/`, little-endian)

| File | Format |
|---|---|
| `manifest.json` | format, built, stage3 id, dims, kinds, unit ranges per kind, counts (also `thin_units`, `heading_units`, `not_target_units`, `rail_works`, `rail_files`, `on_map`), model parameters (`model.dense.word2vec`: the kept model used; `model.neighbours`: the rules of §4.6), chunking, eval (the numbers above), files `{name: {bytes, sha256}}` (every file but the manifest and the rail files), first_query sizes, `rail` (layout, limit, share, verse block, book shards, works, files, bytes, largest, one SHA-256 over the lines `<path> <sha256>` of all rail files in path order). |
| `words.txt` | one line per stem, in stem-id order: the words with a vector, then `|`, then the words without one. Dense row order = the order of the vector words in the file. |
| `wvec.bin` | float32 scale × DV, then int8 × DV × 64 (DV = 16,000). |
| `uvec.bin` | N × 32 bytes: 64 4-bit values, two per byte, value + 8, high nibble first. |
| `umeta.bin` | uint8 year − 1900 × N (0 = unknown), then uint8 flags × N: 1 = has a vector, 2 = duplicate talk, 4 = may be a neighbour and is on the map (§4.6, §4.7; the manifest counts these as `neighbour_sources`). |
| `labels.json` | verse ids (+ end of a joined verse), talks `[id, collection, title, date, place, category, segments, duplicate-of]` (segments: a count n for segments 1…n, else the list), letters `[id, to, date, place]`, books `{titles, rows: [stem, code, chapter title, chapter number, [start, end, start, end, …] of the chunks in UTF-16]}` — the unit order is verses, talks (segments), letters, book chunks. |
| `leads.json` | `{format, first, lead}`: `lead[j]` = the first words of book unit `first + j` — on one line, at most 90 characters, cut at a word, link code read as its label; what a link to the passage carries (`?hl=`, §11). |
| `post/NNN.bin` | uint32 n; n × (uint32 stem, uint32 offset, uint32 count, float32 scale); then per stem the varint gaps, then the uint8 impacts. |
| `nb/NN.bin` | per unit of the file's range: width × uint16 unit index (65535 = none), then width × uint8 score (cosine × 255). Slots 0–11 nearest; then 2 per other collection in the order verse, talk, letter, book, skipping the unit's own. The rows of a talk segment without a transcript and of a heading-only section are empty. |
| `rail/<v\|t\|l\|b>/<group>.json` | `{format, u, bt?, r}`: `u` = each passage once per file — `[0, unit, verse id (, last verse of a range)]`, `[1, unit, talk id, collection, segment, segments of the talk, title, date, place, category]`, `[2, unit, letter id, recipient, date, place]`, `[3, unit, chapter stem, book code, chapter title, passage number from 0, passages of the chapter, first words]`; `bt` = `{book code: book title}` when a book passage is in the file; `r` = `{work id: [n, score, n, score, …]}` (n = index into `u`, score = cosine × 255, nearest first). A work without neighbours has no entry; the file of every group is written, so a page never asks for one that is not there. |
| `map.bin` | uint16 x, y × N (65535 = not on the map). |
| `cluster.bin` | uint8 × N (255 = none). |
| `clusters.json` | `{k, width, height, clusters: [{id, label, terms, size, x, y, kinds, dominant, share}]}`. |

## 11. The page and the rail

- `/meaning` (`SemPage.tsx`; `<Page wide>`, the width of `/search` — finding A9d-01): heading "Search by meaning"; the
  lede says how the ranking is made — passages "ranked mostly by the words of your thought that they use, and a little
  by related words" (A4b-20); on a phone the lede is hidden and a tap in the box lifts the box to just under the
  header, so that the count and the first passages show above the keyboard (A13-13). One input (autofocus); a search
  runs on Enter (or the Search button, or an example) — not while typing, because every half-typed word would fetch a
  postings file. `?q=` and `?kind=verse,talk,letter,book` in the address; each new thought is a history step
  (back/forward work), the collection chips replace the current step. The note under the box: "Four fifths of the
  ranking is how many of your words a passage uses (or words of the same root), one fifth is related words learnt from
  these texts — a statistical ranking computed on this device, not an interpretation. For exact words, names and
  phrases, and for letters, word search is better." With a time lens set, one more line says that search by meaning
  covers all years and the lens does not narrow it (A13-25). Before a search: six example thoughts (each checked: its
  first passages are on it), "How this works" (the method, the manifest's measured numbers, what is downloaded when)
  and a link to the map.
- The results (from the top 50 passages): **one card per work** — a talk or a prose chapter is one card, its closest
  passage; its other passages are listed under it ("2 more parts of this talk: part 3 · part 7") — and the collections
  take turns while their best remaining cards are within 0.9 of the best (`arrange`, A4b-26); 10 cards at a time.
  "n passages from n texts, closest first · n ms" — or, when none of the first three passages covers half of the
  thought's weight, **"No close passage"**: "No passage holds even half of this thought. …" (A4b-21). Every card names
  the reader's words it has ("Has 3 of your 5 words: …"). A card loads its stage 3 file when it comes within 300 px of
  the window (the first one at once; React Query key `["raw", path]`, shared with the reading pages) and shows **one
  continuous excerpt** (§9 `closestSentences`; A4b-22), the closest sentence in a `<mark>`, set at the measure in
  serif 16.3 px (R9 of `docs/DESIGN_RULES.md`; 66–77 characters a line, A9d-09) — talks: `normalized_text` with the
  speaker mark the excerpt stands under; `**bold**`/`*italic*` of purports and books rendered as on the reading pages.
  The card's link carries the closest sentence (`?hl=`): the text opens at it, marked. "More like this" under each card
  (6 passages close to that passage). Back from a passage restores the list where it was: the searches of the visit (at
  most 12) are kept and drawn in the first render. States: loading the index ("Loading the meaning index — about 3.0
  MB, once per visit."), searching, an error (a plain sentence and "Try again", A4b-38), unknown words listed ("Not in
  the texts, so not used: …"), no known words, only common words, nothing in the chosen collections, index missing.
  Keys: ↓ from the box, ↑/↓ between cards, Esc back to the box, Enter (links), "/" focuses the box.
- `/meaning?like=verse:BG_2_13` (also `talk:<id>`, `talk:<id>#3`, `letter:<id>`, `book:<chapter stem>`): the rail on the
  page, for one text, with a link to it (`standalone`: it loads at once, shows a placeholder while it loads, and says
  "No passage from another text is close enough in wording to show here." when there is none). It loads what the rail
  loads, and `labels.json` for its own heading.
- `<CloseInMeaning kind id [seg] [limit] />` (exported from `src/features/sem/index.ts`, lazily loaded): 6–8 passages
  from other works, nearest first, at least one other collection when one is close enough; titles with the collection
  dot, second line (book / kind of talk and part / date / place; "Undated" for a talk or letter without a date, A2b-39).
  **Decided first, drawn once** (finding A2a-05): it reads its data once the page has drawn and the browser is idle
  (`requestIdleCallback`, at the latest after 1.5 s; after 300 ms where the browser has none) — no longer when it comes
  near the window — and draws nothing until its passages are known: a text with nothing to compare (a talk without a
  transcript, a heading-only section) gets no block at all, never a placeholder that comes and goes; a failure or a
  missing index likewise. For a whole work and the default 8 passages (as on every reading page) it reads one small
  rail file `rail/<v|t|l|b>/<group>.json` that holds those passages with their names (§4.6; revalidated once per
  visit). For one talk part or another number of passages it uses the manifest, `labels.json` and one neighbour file
  (`neighbours()` in `engine.ts`). **Mounted** (by the coordinator, 6 Dec) at the end of four reading pages, each with
  the whole text: `src/features/reader/VersePage.tsx` (`kind="verse" id={id}`), `src/features/reader/Prose.tsx`
  (`kind="book" id={stem}`), `src/features/lectures/LecturePage.tsx` (`kind="talk" id={id}`, the whole talk) and
  `src/features/letters/LetterPage.tsx` (`kind="letter" id={id}`).
- **Arriving on a passage** (`arrive.ts`, `arriveRun.ts`, `ArriveMark.tsx`; findings A4b-23, A4b-31). `withMark(href,
  text)` adds a passage's words to a link as `?hl=` — before a `#part`, on one line, without the stars of the markup,
  at most 160 characters, cut at a word. `<ArriveMark/>`, mounted once in `src/components/Layout.tsx`, loads
  `arriveRun.ts` only when the address carries `?hl=`: it looks for the words in the text drawn inside `<main>` — not in
  `nav`, buttons, form fields, `aria-hidden` parts, the "Close in meaning" block or anything marked `data-no-arrive` —,
  page text and words both reduced to letters and digits (case, diacritics, spaces and punctuation do not count); when
  the whole is not there, its first 96, 48, then 24 characters. It marks what it finds with the CSS Custom Highlight API
  (nothing in the page is changed) and scrolls there once when the reader arrived by a link (not on Back or a reload);
  it keeps looking while the page draws, up to 12 s; nothing found, nothing happens. Links that carry words:
  `/meaning`'s cards and their "more parts" lines, the book passages of the rail and of the map's regions (their first
  words, `leads.json`), and `/search`'s results.
- `/meaning/map` (`MapPage.tsx`, "Map by meaning"; finding A10b-01): a canvas with one dot per passage on the map (§4.7)
  in the collection colours (chips hide a collection); the 100 regions named on the map by their frequent words, and
  the page says that these names are made by a program, not headings of the texts; beside the picture the list of the
  regions, largest first, which does everything the picture does; a region (chosen on the map or in the list;
  `?region=N` in the address) lists its passages, those in its middle first, 24 at a time. It loads the manifest,
  `map.bin`, `cluster.bin` and `clusters.json` (0.30 MB), and `labels.json` only when a region is opened. Under the
  map: passages with nothing to compare (a talk without a transcript, the title page of a book) and the second file of a
  recording are not on it. Linked from the Explore hub (`src/features/explore/`) and from `/meaning`.
- `/search` (package `search`) uses the engine as it is: its switch "Exact words · Both · Close in meaning"
  (`?mode=both|meaning`) loads it only when asked (`loadSearch`, `search(text, {k: 60})`, `describe`, `textOf`, and
  `arrange`, `cardKey`, `closestSentences` from `core.ts`); "Both" merges the two lists by reciprocal rank (k = 60, the
  first 30 of each).

## 12. Status, weak spots, next

Done (5–6 December 2026): everything in §2, the data in `public/index/sem/` (generated through
`SEM_WORK=… build_all.py --only sem` at 23:57 UTC, validated with `validate_sem.py --current`; `build_state.json` records
it), the route, the browser checks of §9, smoke (`/meaning`, three themes, desktop and phone: 6/6) and the flow
`6.4-meaning` (desktop and phone: pass). Outside `src/features/sem` and `scripts/sem`: one import + spread in
`src/components/Site.tsx` (where the app lists its pages), one `sem` entry (and its line in the docstring table) in
`scripts/build_all.py`, `/meaning` in the route list of `scripts/qa/smoke.mjs` (the coordinator made it conditional on
`public/index/sem/manifest.json`), the flow `6.4-meaning` in `scripts/qa/flows/discover.mjs`. The data was saved in
`f35218a` (6 Dec, 00:03 UTC; the next release pins it). Re-checked on that tree (6 Dec, 00:05 UTC, production build,
local QA server): type-check clean, `validate_sem.py --current` ok, flow `6.4-meaning` pass on desktop and phone, smoke
`/meaning` 6/6, the full browser check of §9 42/42, the missing-index check (404 and HTML answers) 4/4.

Done in the audit build (6 Dec, 05:00–07:58 UTC; in the tree, not yet released; checks as recorded in
`docs/audit/fix/handback/sem.md`): the kept model (§3.3); exit 3 without the packages (§3.5); the neighbour rules and
the rail files (§4.6); `leads.json` and arriving on the passage; the page's changes and the map page (§11); the flows
`audit-sem-*` (§9), `/meaning/map` in the route list of `scripts/qa/smoke.mjs`. The generator ran at 07:05–07:41 into a
scratch folder (the set stamped 07:30; its validator passed). The coordinator's data run for release 15 then wrote
`public/index/sem` itself (6 Dec, 08:19–08:25 UTC; `validate_sem.py --current` passed): the same counts, and every
file but `manifest.json` byte for byte that of the scratch set. The figures of §4.6, §4.7, §6 and §8 are from this
set; it is in the tree and goes out with release 15.

Weak spots known now:

- letters (§6.2) and the 18 thoughts both rankers miss (§6.3);
- the scoring cannot tell a story from its paraphrase when the names are avoided (64-dimension averages);
- talk titles are what `lectures.json` says ("Lecture", "Room Conversation"): the sub-line carries kind, part, date
  and place;
- region labels are frequent words, some odd (names and fillers from transcripts, e.g. "Ware · Khān · Mensa");
- the first query still downloads about 3 MB (gzip) — splitting it so that the first answer needs less than 1 MB
  (roadmap U4) is deferred, with the plan in `docs/audit/fix/requests/sem--search--U4.md` (next, item 6);
- the ranking took 425 ms once in the flow `6.4-meaning` at a machine load of about 100 (aim: under 50 ms; not seen at
  a load of 40);
- the sync workflow can rebuild these files since 6 Dec (§3.5), but has not yet run with the packages.

Next, in order of value:

1. ~~Mount `<CloseInMeaning/>` on the reading pages and add `/meaning` to the menus~~ — done by the coordinator on
   6 Dec: the rail on verse pages and prose chapters (release 11) and on talks and letters (release 13), with the props
   of §11; `/meaning` in the "Explore" group of `src/components/shell/nav.ts` (not "Knowledge": its "AI-extracted" note
   does not apply, the results are the texts themselves), and the phone tab bar's Search tab also lights up on
   `/meaning` (`match: /^\/(search|meaning)(\/|$)/`).
2. Widen the flows to the rest of §9's list — partly done in the audit build (`audit-sem-*`: "No close passage",
   unknown words, the excerpt, arriving, one card per work, the rail, the error state, the map); left: ↑ between cards,
   the "no known words", "too common" and "nothing in the chosen collections" states.
3. ~~A map page from `map.bin` / `cluster.bin` / `clusters.json`~~ — done in the audit build: `/meaning/map` (§11).
4. Letters: let the page lean on the word half when the query holds a name or a date, or fuse per collection.
5. ~~Decide the sync caveat (§3.5)~~ — the workflow installs the packages and validates the set since 6 Dec; left: the
   first real sync run (it needs the owner's `SOURCE_REPO_TOKEN`, HANDOFF §8 item 4).
6. The first answer under 1 MB (roadmap U4, deferred): `words.txt` + `wvec.bin` split by a hash of the word,
   `labels.json` by block of units, `uvec.bin` by collection (verses and books first) — estimated ≈ 0.85 MB gzip for
   the first answer, to be measured against the question test before it ships (plan in
   `docs/audit/fix/requests/sem--search--U4.md`).
7. Larger gains need a better meaning half: e.g. a small dual encoder trained here on (question, passage) pairs from
   `public/kg` and on paraphrase pairs, evaluated on the same two tests (the ICT encoder of §7 was the start).
