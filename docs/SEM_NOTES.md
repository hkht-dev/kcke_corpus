# Search by meaning — notes (tracker row 6.4)

Everything needed to rebuild, check and continue the meaning search lives in the repository: the generator and the
tests in `scripts/sem/`, the browser code in `src/features/sem/`, the generated files in `public/index/sem/` (made only
by the generator), and this file. Scratch folders are not needed for anything.

**Status (6 December 2026).** Done and checked in a real browser: generator, validator, tests, tokenizer twin test,
the data in `public/index/sem/` (written by the generator through `build_all.py`), the browser engine, the `/meaning`
page (route registered in `src/components/Site.tsx`; in the menu under **Explore** — `src/components/shell/nav.ts` —
and on phones under the Search tab), the `<CloseInMeaning/>` rail at the end of verse pages, prose chapters, talks and
letters, and the behaviour flow `6.4-meaning`. Live since release 11 (6 Dec, 00:14 UTC; the rail on talks and letters
since release 13). The audit build (from 6 Dec, 05:00 UTC) is changing this feature — a map page at `/meaning/map`
among other things; its record is `docs/audit/fix/handback/sem.md` until it hands back. What is left: §12.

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
95% interval +1.0 to +4.7, 18 thoughts better, 4 worse) and is about level with word search otherwise (+1.8 points R@10
on the question test, interval +0.7 to +2.9; MRR level).** It is weaker than word search on letters (§6.2).

## 2. Where everything is

| Path | What |
|---|---|
| `scripts/sem/build_sem.py` | The generator: stage 3 mirror → `public/index/sem/`. Reads only the mirror, the generated lists in `public/index` and the question lists in `public/kg`. Runs the evaluation and the validator before it swaps the new files into place. |
| `scripts/sem/eval_sem.py` | The tests. Scores the shipped files exactly the way the browser does (numpy twin of `core.ts`). Modes: `shipped`, `candidates`, `read`, `twin`, `testset`. |
| `scripts/sem/validate_sem.py` | Structural check of a built set (standard library only). `--current` also checks that the set belongs to the mirror on disk. |
| `scripts/sem/paraphrase_test.json` | The paraphrase test: 60 thoughts, their rules and their 14,535 resolved relevant passages. |
| `scripts/sem/twin_test.mjs` | Checks that the browser tokenizer (`src/features/sem/tokenize.ts`) gives exactly the Python tokens. |
| `src/features/sem/tokenize.ts` | Browser twin of the rule set (§4.2). Change both or neither. |
| `src/features/sem/core.ts` | Pure functions: parse the files, score, rank, neighbours, closest sentences. No fetching. |
| `src/features/sem/engine.ts` | Lazy loading (`indexUrl("sem/…")`), caching, `search`, `embed`, `neighbours`, `loadMap`, `loadClusters`, `describe`. |
| `src/features/sem/SemPage.tsx`, `CloseInMeaning.tsx`, `routes.tsx`, `index.ts` | The `/meaning` page, the rail, the route, the public exports (§11). |
| `public/index/sem/` | The generated files (§10). Never edit by hand; rebuild. |

## 3. How to rebuild

### 3.1 Packages (once per machine)

    pip install --user numpy scipy gensim scikit-learn umap-learn snowballstemmer

Versions used for the shipped set: numpy 2.5.3, scipy 1.18.1, gensim 4.4.0, scikit-learn 1.9.1, umap-learn 0.6.0
(numba 0.68.1, pynndescent 0.8.0), snowballstemmer 3.0.1, Python 3.13. The manifest records the versions it was built
with. When a package is missing the generator says which, writes nothing and exits 0 (so a machine without them, such
as the scheduled sync, is not blocked; see §3.5).

### 3.2 Build

    python3 scripts/sem/build_sem.py                              # → public/index/sem  (the generator owns this folder)
    python3 scripts/sem/build_sem.py --out /scratch/sem           # anywhere else, e.g. to look before replacing
    python3 scripts/sem/build_sem.py --work /scratch/semwork      # keep the intermediate files between runs (§3.3)
    python3 scripts/sem/build_sem.py --threads 3 --no-eval        # thread cap (default 3); skip the tests
    SEM_WORK=/scratch/semwork python3 scripts/build_all.py --only sem   # the same through build_all (records its state)

The generator writes into `<out>.tmp`, runs the tests and the validator there, and only then swaps the folder into
place; a failed run leaves the old files untouched. **While it runs, `public/index/sem.tmp/` exists: do not commit it**
(a save of the tree during the build of 5 Dec 2026 caught it once; `public/index/sem.tmp/` belongs in `.gitignore`). It re-runs itself with `PYTHONHASHSEED=0` and caps the numeric
libraries at `--threads`. Peak memory 3.1 GB (measured).

Times on this machine (4 cores, 3 threads used, 15 GB), measured on a build from nothing (empty `--work`, 5 Dec 2026):

| Step | Time |
|---|---|
| Reading the mirror into units | 7 s (cached in `--work`) |
| Tokens | 10 s (cached) |
| **Training the word vectors** (word2vec, 18.2 M tokens, 8 epochs) | **468 s ≈ 8 min** (earlier runs: 384–838 s, depending on the load of the machine). Cached in `--work` as `w2v.kv` (8.7 MB). |
| Stems, BM25, meaning vectors | 5 s |
| Neighbours (exact tf-idf, 52,821 units) | 65–95 s |
| Postings files | 3 s |
| Map (UMAP) + 100 regions | 40–46 s |
| Tests (question + paraphrase + citation) | 11–14 s |
| **Whole build** | **629 s ≈ 10.5 min from nothing; ≈ 3 min with a cached model** |

### 3.3 The intermediate files and the model

`--work DIR` keeps `units.pkl` (113 MB, the passage texts), `tokens.pkl` (72 MB), `w2v.kv` (8.7 MB, the word vectors:
31,735 words × 64), `tests.pkl` (the question test), `xref.pkl` (the citation test) and `stage3.txt` (the mirror id they
belong to; when the mirror changes, the folder is cleared and everything is rebuilt). Without `--work` a temporary
folder is used and deleted.

**The trained model is not kept in git** (it is rebuilt from the corpus in the time above). The browser does not need
it: `wvec.bin` carries the 16,000 most frequent of its words, quantised, and `uvec.bin` the passage vectors. To retrain,
delete `w2v.kv` from the work folder (or use a new folder) and run the build. Training uses 3 worker threads; gensim is
then not bit-for-bit repeatable (thread scheduling), so a retrained model gives slightly different vectors. Measured: the
build from nothing above (a second, independent training) gave question R@10 38.5 (shipped 38.6), paraphrase P@10 21.0
(21.3); against word search +1.7 [+0.6, +2.8] (won 225 / lost 165) and +2.5 [+0.8, +4.3] P@10 (won 17 / lost 4) — the
same conclusions. Every build measures itself again and writes the numbers into `manifest.json` (`eval`). gensim
documents that only a single worker thread makes training repeatable (`--threads 1`; slower, not tried here).

The shipped set was built with the model trained on 5 December 2026 (kept in a scratch work folder, which does not
outlive the session): the next build trains a new one.

### 3.4 Checks

    python3 scripts/sem/validate_sem.py                          # public/index/sem: every file, size, checksum, rule
    python3 scripts/sem/validate_sem.py --dir /scratch/sem       # another folder
    python3 scripts/sem/validate_sem.py --current                # … and that it belongs to the mirror on disk

    python3 scripts/sem/eval_sem.py --work DIR shipped --dir public/index/sem   # the three tests on a built set
    python3 scripts/sem/eval_sem.py --work DIR candidates                       # §7: the method comparison again
    python3 scripts/sem/eval_sem.py --work DIR read --dir public/index/sem      # print the top 10 of each thought
    python3 scripts/sem/eval_sem.py --work DIR twin --out /scratch/twin.json    # 500 random passages + hard strings
    node scripts/sem/twin_test.mjs /scratch/twin.json                           # browser tokenizer = Python tokenizer

(`--work` points at the same kind of folder as the generator's; the modes build what they need into it.)

### 3.5 In `scripts/build_all.py` and in the scheduled sync

`build_all.py` has a `sem` entry (input: the stage 3 id; after `index`; output `public/index/sem`). **Caveat for the
coordinator:** the scheduled sync workflow installs no Python packages, so there the generator prints "missing …",
writes nothing and exits 0 — the old meaning files stay while the mirror moves on. The site keeps working (every file
it fetches is checked by length), but the meaning search then lags behind new texts until someone runs the build by hand
(`validate_sem.py --current` fails when that is needed). The old files keep pointing at the passages they were built
from; a passage whose stage 3 file was renamed or removed shows "could not load" on its card. Options: add the `pip install` line to the workflow (adds
≈ 1 min install + 10–17 min training per sync), or rebuild by hand after each sync. **By hand, force it**: the no-op run
exits 0, so `build_state.json` already counts `sem` as built for the new mirror and a plain `build_all.py --only sem`
answers "up to date"; use `python3 scripts/build_all.py --only sem --force` (or run `scripts/sem/build_sem.py` and then
`python3 scripts/build_all.py --mark sem`).

## 4. Method

### 4.1 Units (what gets one vector)

| Collection | Unit | Count | Link |
|---|---|---|---|
| verse | one verse file: translation + purport (no word-for-word, no verse text) | 20,301 | `/verse/{id}` |
| talk | one segment of the search index (non-empty normalized text) | 23,773 | `/lectures/{id}#S{NN}` |
| letter | one letter: body + postscript | 6,582 | `/letters/{id}` |
| book | prose chapters cut on paragraph boundaries into chunks of ≤ 600 words (hard limit 900) | 2,165 | `/books/{code}/{stem}` (+ offsets) |

52,821 units, 18,249,880 tokens, 78,648 distinct words. 890 talk units belong to talks that duplicate another talk
(same recording under two ids); they are never ranked and never shown as neighbours. 157 units have fewer than 4 words
with a vector and get no meaning vector (title pages etc.); they are never ranked either.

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

- a candidate with cosine ≥ 0.95 is the same text elsewhere (a repeated verse, a duplicate file): skipped (1,821 skips);
- at most 1 neighbour from the unit's own work (talk, letter, prose chapter; for a verse, its chapter);
- 12 nearest, then the best 2 of each **other** collection when their cosine is ≥ 0.10 (so a rail can show other
  collections; before this, letters had 96% letter neighbours and talks 91% talk neighbours).

Width 18 per unit. The neighbour files cut the units into ranges of about 2,500 units, never inside a work, so the rail
loads exactly one file (≤ 160 kB, checked by the validator).

### 4.7 Map and regions (data for a corpus map; no page yet)

UMAP (umap-learn 0.6.0) on the precomputed 15-nearest tf-idf graph, random_state 42, n_jobs 1, compatibility layout.
Coordinates scaled to 0…65534 on both axes by one factor (65535 = not on the map: units without neighbours, duplicates).
Regions: k-means, k = 100, seed 0, on the map coordinates; each region is named by its three most distinctive word
forms (score p·ln(p/p0) over stems in ≥ 5% of the region's units, p0 = the share expected from the region's mix of
collections; transcript notes, fillers and initials skipped; at most one Sanskrit word), in their original spelling
from the texts. The labels are statistical and some read oddly; they are AI-free but still not curated, so a map page
should present them as "frequent words", not as titles.

## 5. The tests

- **Question test** (known-item search, 3,464 queries: 1,500 verse, 1,500 talk, 253 letter, 211 book; seed 7). Each
  query is one of the AI-extracted questions in `public/kg`, and the one passage it was extracted from is the answer.
  R@k = share of queries whose source passage is in the top k; MRR = mean reciprocal rank. The questions were written
  from the passages, so they share their words: **this test favours word matching**; it guards against losing ground.
- **Paraphrase test** (`scripts/sem/paraphrase_test.json`, 60 thoughts written in plain modern English that avoid the
  key words of the passages they are about; checked after folding and stemming). A passage is relevant when its text
  satisfies the thought's rule (groups of alternatives, regexes with minimum counts) or it is listed in `ids`; 14,535
  relevant passages in all. P@10 = share of the top 10 that are relevant; S@10 = share of thoughts with at least one
  relevant passage in the top 10. Statistics are over 60 thoughts: treat differences under ±2 points as noise.
- **Citation test** (for neighbours; seed 11): pairs from `public/index/xref` — a talk segment and the verse it cites
  (L, 3,000), a letter and the verse it cites (T, 248), a purport and the verse it cites (V, 1,500). hit@12 = the cited
  verse is among the unit's 12 neighbours (chance 0.023%). In the method comparison: rank of the cited verse among all
  20,301 verses (top-10 share).
- **Word search baseline** ("words"): BM25 over unstemmed words, k1 1.2, b 0.75, over the same units — a stand-in for
  the site's word search (Pagefind ranks pages, not these units, so it cannot be scored on the same tests directly).

Differences are paired: 95% interval from 2,000 bootstrap resamples of the queries, and the counts of queries won and
lost.

## 6. Results (the shipped set)

### 6.1 All queries

| Ranker | Q R@1 | Q R@10 | Q R@50 | Q MRR | P@10 | S@10 |
|---|---|---|---|---|---|---|
| **meaning (shipped: 0.8 word + 0.2 meaning)** | 18.0 | **38.6** | 54.4 | .250 | **21.3** | **66.7** |
| lexical half alone (stems, BM25) | 18.6 | 38.6 | 54.4 | .254 | 18.0 | 60.0 |
| meaning half alone (SIF d64) | 4.7 | 13.7 | 25.6 | .078 | 19.8 | 61.7 |
| word search baseline | 18.4 | 36.8 | 53.1 | .248 | 18.5 | 63.3 |

| Paired difference | Δ | 95% interval | won / lost |
|---|---|---|---|
| meaning − words, question R@10 | +1.8 | +0.7 … +2.9 | 226 / 162 |
| meaning − words, question MRR | +0.002 | −0.005 … +0.009 | 1,488 / 1,355 |
| meaning − lexical, question R@10 | +0.1 | −0.5 … +0.7 | 58 / 55 |
| meaning − words, paraphrase P@10 | **+2.8** | **+1.0 … +4.7** | **18 / 4** |
| meaning − lexical, paraphrase P@10 | +3.3 | +1.7 … +5.2 | 19 / 4 |

Neighbours, citation test hit@12: talk segment → cited verse 5.9% (n 3,000), letter → cited verse 1.6% (n 248),
purport → cited verse 10.4% (n 1,500); chance 0.023%.

### 6.2 By collection (question test, R@10)

| Collection (n) | meaning | lexical | words |
|---|---|---|---|
| verse (1,500) | **48.8** | 47.5 | 42.7 |
| talk (1,500) | 24.6 | 24.9 | 25.3 |
| letter (253) | 61.7 | 65.6 | **68.0** |
| book (211) | 38.9 | 39.8 | 39.3 |

The gain comes from the verses (+6.1 over words). **Letters lose 6.3 points** (stemming and the length setting b 0.9
cost 2.4; the meaning half costs 3.9 more): letter questions are full of names and particulars that exact words find
best. Talks and books are level within noise. A reader looking for a particular letter should use the word search; the
page says that word search finds exact words and names better.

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

Question test R@10 / paraphrase P@10 (S@10). "a" = weight of the word half in the fusion.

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

| What | Raw | gzip |
|---|---|---|
| First query: `words.txt` 758 kB, `wvec.bin` 1,088 kB, `uvec.bin` 1,690 kB, `umeta.bin` 106 kB, `labels.json` 1,298 kB, `manifest.json` 47 kB | **4.94 MB** | **3.01 MB** |
| + per distinct query stem, one postings file | 36–107 kB (median 55 kB) | |
| Rail for a whole work (reading pages): one `rail/…json` file — count and sizes in `manifest.json → rail` | | |
| Rail for one talk part or another number of passages: `manifest.json` + `labels.json` + one neighbour file | 1.3 MB + ≤ 150 kB | ≈ 17 + 218 + ≤ 128 kB |
| Map data: `map.bin` 211 kB, `cluster.bin` 53 kB, `clusters.json` 34 kB | | |
| Whole folder: 256 postings files (15.4 MB), 21 neighbour files (2.9 MB), the rest | 23.5 MB, 286 files | |

**The first query downloads about 3 MB (gzip)**; the page starts the download when it opens (usually done before a
thought is typed) and shows a short loading state ("Loading the meaning index — about 3.0 MB, once per visit") while it
arrives. Later queries fetch only the postings files of new stems. Browsers cache the files (`?v=` + checksum in the
URL; the manifest is fetched with `no-cache`). `.bin` files hardly compress (int8 / 4-bit data); JSON and text do.
Code: `engine` chunk 12.5 kB (5.5 kB gzip), `SemPage` chunk 20.5 kB (7.3 kB gzip; it holds the rail too), loaded only
on `/meaning` (and the rail's code only where `<CloseInMeaning/>` is mounted).

## 9. Browser contract (the engine)

- `loadManifest()` (no-cache) → every other file by its manifest name with `?v=<sha256 first 12>`; the byte length is
  checked against the manifest (a stale cache or a cut-off download is an error, not a wrong answer).
- All fetches go through the app's `fetch` (which carries the access pass) on the main thread; no worker.
- `search(text, {kinds, years, k})` → hits `{i, score, lex, cos}` + the parsed query (known / unknown words) + time.
- `neighbours(kind, id, {seg, limit})` → the rail's passages: best passage per work, own work excluded, the nearest
  first and at least one other collection when one scores ≥ 0.6 × the nearest.
- `describe(table, i)` → title, sub-line, date, place, link, stage 3 file and the text span to show.
- `closestSentences(...)` (core) → the 2–3 sentences of a passage closest to the query, exactly as written.
- A missing index (manifest 404, or a host that answers with the app's HTML page) raises `SemMissing`: the page shows
  "Search by meaning is being prepared." with a link to word search, the rail hides itself, and the manifest is never
  asked for again in that visit (one request; Chrome itself logs that one 404 line, the page logs nothing).

Measured in Chrome (Playwright, local QA server, this machine, 5 Dec 2026):

| What | Time |
|---|---|
| Scoring a query (all 52,821 units, both halves, top 50), as shown on the page | 5–28 ms over about 30 queries (the first ones of a visit are the slower) |
| Enter → results on screen, index already loaded (incl. fetching new postings files locally) | 70–190 ms |
| A link with `?q=` on a fresh profile → results on screen (download of 5.4 MB from a local server, decoding, first search) | 0.5–1.0 s; first excerpt 20–50 ms later |
| Opening `/meaning` → all first-query files in | 0.8–1.3 s (local server; on a real network add ≈ 3 MB of transfer) |
| The rail alone (`?like=`), measured before the rail files existed | requested exactly `manifest.json`, `labels.json` and one `nb/NN.bin`; a whole work now needs one `rail/…json` instead (§11) |

The behaviour flow `6.4-meaning` (`scripts/qa/flows/discover.mjs`; `node scripts/qa/flows.mjs --only 6.4 [--mobile]`)
checks the main path on desktop and phone: a thought that never names Jagāi and Mādhāi finds them among the first five
passages, the ranking time, ten passages with one marked sentence, the Letters chip, "More like this", back. It skips
itself when `public/index/sem/manifest.json` is missing. The full browser check of 5 Dec 2026 (a scratch script)
passed: heading;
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
| `manifest.json` | format, built, stage3 id, dims, kinds, unit ranges per kind, counts, model parameters, chunking, eval (the numbers above), files `{name: {bytes, sha256}}`, first_query sizes. |
| `words.txt` | one line per stem, in stem-id order: the words with a vector, then `|`, then the words without one. Dense row order = the order of the vector words in the file. |
| `wvec.bin` | float32 scale × DV, then int8 × DV × 64 (DV = 16,000). |
| `uvec.bin` | N × 32 bytes: 64 4-bit values, two per byte, value + 8, high nibble first. |
| `umeta.bin` | uint8 year − 1900 × N (0 = unknown), then uint8 flags × N: 1 = has a vector, 2 = duplicate talk, 4 = neighbour source / on the map. |
| `labels.json` | verse ids (+ end of a joined verse), talks `[id, collection, title, date, place, category, segments, duplicate-of]`, letters `[id, to, date, place]`, books `{titles, rows: [stem, code, chapter title, chunks, offsets…]}` — the unit order is verses, talks (segments), letters, book chunks. |
| `post/NNN.bin` | uint32 n; n × (uint32 stem, uint32 offset, uint32 count, float32 scale); then per stem the varint gaps, then the uint8 impacts. |
| `nb/NN.bin` | per unit of the file's range: width × uint16 unit index (65535 = none), then width × uint8 score (cosine × 255). Slots 0–11 nearest; then 2 per other collection in the order verse, talk, letter, book, skipping the unit's own. |
| `map.bin` | uint16 x, y × N (65535 = not on the map). |
| `cluster.bin` | uint8 × N (255 = none). |
| `clusters.json` | `{k, width, height, clusters: [{id, label, terms, size, x, y, kinds, dominant, share}]}`. |

## 11. The page and the rail

- `/meaning` (`SemPage.tsx`): heading "Search by meaning", one input (autofocus), a search runs on Enter (or the
  Search button, or an example) — not while typing, because every half-typed word would fetch a postings file. `?q=`
  and `?kind=verse,talk,letter,book` in the address; each new thought is a history step (back/forward work), the
  collection chips replace the current step. Six example thoughts (each checked: its first passages are on it); "How
  this works" with the method and the manifest's measured numbers; cards (top 50, 10 at a time) that load their stage 3
  file when they come near the window (React Query key `["raw", path]`, shared with the reading pages) and show the
  2–3 closest sentences exactly as written (talks: `normalized_text`, the words without markup; `**bold**`/`*italic*`
  of purports and books rendered as on the reading pages), the closest in a `<mark>`; "More like this" under each card
  (6 passages close to that passage). States: loading index, searching, error (+ Try again), unknown words listed, no
  known words, only common words, nothing in the chosen collections, index missing. Keys: ↓ from the box, ↑/↓, Esc,
  Enter (links), "/" focuses the box. The honest line under the box: ranked by closeness of meaning, computed on this
  device from the texts themselves — a statistical ranking, not an interpretation; complements word search (link to
  `/search?q=…`), which is better for exact words, names and phrases.
- `/meaning?like=verse:BG_2_13` (also `talk:<id>`, `talk:<id>#3`, `letter:<id>`, `book:<chapter stem>`): the rail on the
  page, for one text, with a link to it — it was the way to see the rail in a real browser before the rail was mounted
  on the reading pages, and it loads only what the rail loads.
- `<CloseInMeaning kind id [seg] [limit] />` (exported from `src/features/sem/index.ts`, lazily loaded): 6–8 passages
  from other works, nearest first, at least one other collection when one is close enough; titles with the collection
  dot, sub-line (book / kind of talk and part / date / place). Loads nothing until it is within 600 px of the window;
  then, for a whole work and the default 8 passages (as on every reading page), one small rail file
  `rail/<v|t|l|b>/<group>.json` that holds those passages with their names (revalidated once per visit; its layout,
  count and sizes are in `manifest.json → rail`, written by `rails()` in `scripts/sem/build_sem.py`). For one talk part,
  another number of passages, or an index built without rail files, it falls back to the manifest, `labels.json` and
  one neighbour file (`neighbours()` in `engine.ts`). Hides itself when the text is not in the index or the index is
  missing. **Mounted** (by the coordinator, 6 Dec) at the end of four reading pages, each with the whole text:
  `src/features/reader/VersePage.tsx` (`kind="verse" id={id}`), `src/features/reader/Prose.tsx` (`kind="book"
  id={stem}`), `src/features/lectures/LecturePage.tsx` (`kind="talk" id={id}`, the whole talk) and
  `src/features/letters/LetterPage.tsx` (`kind="letter" id={id}`).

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

Weak spots known now:

- letters (§6.2) and the 18 thoughts both rankers miss (§6.3);
- the scoring cannot tell a story from its paraphrase when the names are avoided (64-dimension averages);
- talk titles are what `lectures.json` says ("Lecture", "Room Conversation"): the sub-line carries kind, part, date
  and place;
- region labels are frequent words, some odd (names and fillers from transcripts, e.g. "Ware · Khān · Mensa");
- the scheduled sync cannot rebuild these files (§3.5).

Next, in order of value:

1. ~~Mount `<CloseInMeaning/>` on the reading pages and add `/meaning` to the menus~~ — done by the coordinator on
   6 Dec: the rail on verse pages and prose chapters (release 11) and on talks and letters (release 13), with the props
   of §11; `/meaning` in the "Explore" group of `src/components/shell/nav.ts` (not "Knowledge": its "AI-extracted" note
   does not apply, the results are the texts themselves), and the phone tab bar's Search tab also lights up on
   `/meaning` (`match: /^\/(search|meaning)(\/|$)/`).
2. Widen the flow `6.4-meaning` to the rest of §9's list (keyboard ↑/↓, unknown words, empty states, the rail).
3. A map page from `map.bin` / `cluster.bin` / `clusters.json` (data ready; labels to be shown as "frequent words").
4. Letters: let the page lean on the word half when the query holds a name or a date, or fuse per collection.
5. Decide the sync caveat (§3.5).
6. Larger gains need a better meaning half: e.g. a small dual encoder trained here on (question, passage) pairs from
   `public/kg` and on paraphrase pairs, evaluated on the same two tests (the ICT encoder of §7 was the start).
