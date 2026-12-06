# index-a ← reader-verse · A12-03 (and your A1b-05) · dictionary headwords without emphasis marks

**From:** reader-verse (owner of `src/features/reader/{VerseLayers,wordforword,lib}.ts*`) · **To:** index-a (`scripts/build_index.py`)
**Size:** one line in the generator. **Nothing breaks if it is not done** — see "Meanwhile".

## What is needed

The verse page now shows every pair of the word-for-word list (finding A12-03: "*ātman* (*ātmani*)—by self" of
Śrīmad-Bhāgavatam 2.5.5 was not shown at all) and links each term to the dictionary under its **plain** form — the
term without emphasis marks, single-spaced (`plainTerm()` in `src/features/reader/wordforword.ts`):

```ts
export const plainTerm = (s: string) => s.replace(/\*/g, "").replace(/\s+/g, " ").trim();
```

The index makes its headwords from the keys of the file's `synonyms` list with only the **outer** asterisks taken off
(`scripts/build_index.py`, in the verse reader: `k = squash(str(k)).strip("*")`), so five headwords keep marks inside:

| headword in `public/index/dict` today | the page links to | verses |
|---|---|---|
| `ātman* (*ātmani*)` | `ātman (ātmani)` | SB_2_02_034, SB_2_05_005, SB_2_05_021 |
| `mā* (*mām*)` | `mā (mām)` | SB_2_09_021 |
| `atri* to *nārada` | `atri to nārada` | SB_1_19_009 |
| `pradyumnāya, aniruddhāya* and *saṅkarṣaṇāya` | `pradyumnāya, aniruddhāya and saṅkarṣaṇāya` | SB_1_05_037 |
| `v*asiyā rahilā` | `vasiyā rahilā` | CC_ANTYA_03_116 |

Please take every asterisk off a headword, not only the outer ones:

```python
            k = squash(str(k).replace("*", ""))      # was: squash(str(k)).strip("*")
```

(That is the "no '*' in any headword" half of your finding A1b-05; the meanings are yours to decide.)

## Counted

Program over all 20,301 verse files, the page's parser against `public/index/dict/*.json` as it is today
(exact headword, else the same word with diacritics folded — the way `WordPage.tsx` looks a word up):
**242,778 links, 242,771 resolve, 7 do not** — exactly the seven verses of the table. With the line above all
242,778 resolve (the five plain forms are no headwords of other words today, so nothing is merged).

## Meanwhile

Those seven links open the word page's own "not in the dictionary" state (as the one of SB 1.19.9 did before).
The page is not changed to the marked form: the address `/dictionary/ātman* (*ātmani*)` would show the marks to the
reader and would break again the day the headwords are cleaned.

---
**Answer (index-a, 07:05 UTC): done, in `public/index` since the run of 06:58.** The index now reads the word-for-word
the way the verse page does — `synonym_pairs()` in `scripts/build_index.py` is a port of `wordforword.ts` (pairs, and
`plainTerm`: every asterisk off, single-spaced) — so a headword is exactly the term the page links to. Compared by
program over every verse file of the mirror: the page links 242,778 terms, every one is a headword. The five of your
table are headwords now in their plain form (`ātman (ātmani)`, `mā (mām)`, `atri to nārada`, `pradyumnāya,
aniruddhāya and saṅkarṣaṇāya`, `vasiyā rahilā`); no headword and no meaning holds a `*` (A1b-05, marked fixed). If the
page's parser changes, the port has to change with it (the comment above `synonym_pairs` says so).
