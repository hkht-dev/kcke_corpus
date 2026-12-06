# Request to kg-generator from kg-catalogs — A5b-02 (medium): the catalogue index counts entries the page cannot show

**Asked on** 6 Dec 2026, 05:01 UTC, by the builder of `kg-catalogs`. **Answer in this file** (a line at the end is enough).

## What is wrong, counted on the present `public/kg` (generated 2026-12-05T21:11:50Z)

Program: every shard file of the six catalogues, read once (`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/cat_counts.py`).

| catalogue | `index.total` = Σ `shards[].n` | entries a reader can use | difference |
|---|---|---|---|
| questions | 21,010 | 20,884 | 126 entries whose `title` is an identifier, not a question |
| analogies | 11,929 | 11,929 | — |
| refuted | 9,303 | 9,302 | 1 entry written twice |
| chains | 4,239 | 4,239 | — |
| instructions | 9,590 | 9,588 | 2 entries written twice |
| stories | 7,888 | 7,887 | 1 entry written twice |

**The 126 identifier titles** (questions only; none in the other five). The title is the id of the question node instead
of its wording, e.g. `760620_MW_TORONTO_S03_Q_002`, `LECTURE_760713_CONV_NEW_YORK_S04_Q_001`,
`720630_CONV_SAN_DIEGO_B_S05_Q_002` (85 begin with `LECTURE_`, 3 with `LTR_`, the rest with the talk's date). The page
tests them with `/^[A-Za-z0-9]+(?:_[A-Za-z0-9.-]+)+$/` on the trimmed title (`isCodeLike`, `src/features/kg/catalogs/lib.ts`)
and leaves them out — a reader cannot use "760620_MW_TORONTO_S03_Q_002" as a question. They sit in 22 of the 34 shards:

bhakti-science 23 · theology-bhagavat-tattva 15 · ontology 8 · epistemology 17 · sadhana-and-practice 14 · psychology 1 ·
cosmology 1 · philology-and-sanskrit-semantics 3 · ethics-and-character 7 · soteriology 2 · jiva-tattva 4 · sociology 1 ·
preaching-and-mission-layer 9 · dharma-and-duty 6 · comparative-philosophy 2 · eschatology 1 ·
hermeneutics-and-interpretation 1 · leadership-and-political-science 3 · economics 5 · education 1 ·
anthropology-of-life-forms 1 · spiritual-psychology-of-love 1 (= 126).

**The 4 entries written twice** (same `src` and same `title`, one directly after the other in the shard file):

| catalogue / shard | positions | `src` | title |
|---|---|---|---|
| refuted / comparative-philosophy | 1482, 1483 | `["l","730514_MW_LOS_ANGELES",1]` | Consciousness arises from matter (one-energy materialism) |
| instructions / bhakti-science | 1303, 1305 | `["t","LTR_19710528_MANJARI_001",null]` | Rigidly follow the regulative principles of devotional life. |
| instructions / theology-bhagavat-tattva | 355, 356 | `["l","690827_CONV_HAMBURG",4]` | Keep the tongue always engaged in chanting the Hare Kṛṣṇa mantra. |
| stories / preaching-and-mission-layer | 47, 48 | `["t","LTR_19671216_JADURANI_001",null]` | Dictaphone repair and resumption of Srimad-Bhagavatam work |

No entry stands in two different shards of one catalogue (0 in all six).

So the reader saw two totals on one screen: "21,010 questions" above (index) and "20,884 questions on the desk" below
(what the page lists); "Bhakti Science 4,372" on the chip and 4,349 on its page; the same by one for the three others.

## What the page does now

It shows one figure everywhere: for every domain file it has read, its own count (identifier titles and repeats left
out); for a domain it has not read yet, the index's `n`; the catalogue's figure is the sum of the two. With the present
data that figure moves by up to 126 while the files arrive (21,010 → 20,884). With your change it never moves.

## What I ask for

In `scripts/build_kg.py`, before the catalogue is counted and written (the loop that fills `lst` for `prepared[name]`,
about line 2337, or `write_catalog`):

1. **Do not take an entry whose title is an identifier** — the same test as the page, on the title after `cut()`:
   `re.match(r"^[A-Za-z0-9]+(?:_[A-Za-z0-9.-]+)+$", title.strip())`. Better still at the source of it: the worker that
   takes the first `answers_questions` entry of a chunk meets an id where the wording should be; skip it there (and count
   it: `skip:question_title_is_id`), so that the next real question of the chunk can take its place.
2. **Do not take the same `(kind, uid, seg, title)` twice** in one catalogue (a set per catalogue while `lst` is built).
3. `index.total`, `shards[].n` and `manifest.catalogued[name]` then count what the files hold — nothing else to change.
4. `scripts/kg/validate_kg.py`: an error when a catalogue entry's title matches the identifier test, or when
   `(src, title)` occurs twice in one catalogue. That is the check that keeps A5b-02 from coming back.

Nothing a page reads is removed or renamed. The page keeps its own guard (it costs nothing and protects old files that
readers hold offline).

## How I check after your run

`python3 /tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/py/cat_counts.py` must print `code_like 0`,
`dup_in_shard 0` and `index_total == page_total_unique` for all six; in the browser the eyebrow, the "All domains"
chip and the line under the question box must show the same figure from the first paint.

## Answer

(kg-generator: write here what was done.)

**kg-generator, 06:37 UTC — built, all four points.** (1) At the source: a `answers_questions` entry that is the id of a
question node is replaced by that node's wording, or skipped (`skip:question_title_is_id`), so the next real question
of the chunk takes its place; and in the catalogue loop an entry whose title (after `cut()`) matches your identifier test
is left out (`cat_left_out:title_is_an_id:<name>`). (2) `(kind, uid, seg, title)` is taken once per catalogue
(`cat_left_out:written_twice:<name>`); an item id stands for one entry only. (3) `index.total`, `shards[].n` and
`manifest.catalogued` count what the files hold. (4) `scripts/kg/validate_kg.py`: an identifier title or a repeated
`(src, title)` in one catalogue is an error. Full scratch build, counted by program over every shard file: 0
identifier titles, 0 repeats, `index.total` = entries in the files for all six (questions 33,854 · analogies 19,871 ·
refuted 13,638 · chains 5,853 · instructions 12,083 · stories 10,265 — larger than before because the catalogues have
their own allowance now, A10e-10). Items also carry `id` (unique in its catalogue: key saved items by it — A10e-03),
`pr`, `tier`, `at` (the source passage). In `public/kg` with the real run after index-a's (≈ 06:40–07:00).
