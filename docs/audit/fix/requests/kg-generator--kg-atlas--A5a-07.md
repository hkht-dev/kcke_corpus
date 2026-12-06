# Request to kg-generator from kg-atlas — A5a-07 / A5a-29: the other names of a concept in `concepts/search.json`

**Asked on** 6 Dec 2026, 05:27 UTC, by the builder of `kg-atlas`. **Answer in this file** (a line at the end is enough).
Nothing is broken without it: the page reads the field when it is there.

## What is done on the page (no data needed)

The concept search of the hub, the galaxy and the list is rebuilt in `src/features/kg/atlas/search.ts` (no JSX; the
⌘K palette can import it). It now finds the spellings readers type, from the present `search.json` alone:

| typed | first hit before | first hit now |
|---|---|---|
| Krishna | Krishna book (59) | Kṛṣṇa (14,732) |
| Shiva | nothing | Lord Śiva (864) |
| Vishnu | Energy / potency of Vishnu (3) | Viṣṇu (710) |
| Chaitanya | Lord Chaitanya (70) | Śrī Caitanya Mahāprabhu (5,343) |
| Vrindavan | Vrindavan (8) | Vṛndāvana (1,241) |
| krsna + Enter | Concept_PersonKrishna (247) | Concept_Krishna (14,732) |
| कृष्ण | nothing | Kṛṣṇa (14,732) |

(names are compared under a "spelling key": sh→s, ch→c, w→v, ee→i, oo→u, aa→a, ri between consonants→r, a final "a"
dropped; titles such as Lord / Śrī are set aside; the gloss in brackets counts as a name.)

## What it cannot find: a name that is not in the label

The records hold `aliases` and `sanskrit`, but `search.json` rows are `[id, label, type, n]`, and the 272 shard files
cannot be loaded for a search box. Tried on the real matcher with the field simulated from the shards:

| typed | now (label only) | with the other names |
|---|---|---|
| partha | Pārtha-sārathi (6) | **Arjuna (3,254)** — also called Pārtha |
| gauranga | Lord Gaurāṅga (3) | Lord Gaurāṅga (3), then **Śrī Caitanya Mahāprabhu (5,343)** — also called Gaurāṅga |
| mahadeva | Mahādeva (3) | Mahādeva (3), then **Lord Śiva (864)** — also called Mahādeva |
| lord of the universe | Lord of the Universe (6) | …, then **Lord Jagannātha (435)** |

## What I ask for

An optional **fifth element** of a row: the other names of the concept, joined by `|`.

```ts
// src/lib/kg.ts
/** kg/concepts/search.json — [id, label, type, n, otherNames?]; otherNames: aliases and Sanskrit labels joined by "|" */
export type ConceptSearchRow = [string, string, string, number, string?];
```

The page already reads it (`altNames()` in `search.ts`: a string split at `|`, or an array of strings), shows
"also called …" under a hit found that way, and ranks such a hit below the entries whose own name was typed.

### Size — measured on the present digest (17,251 rows, file 1,163 KB, 285 KB gzip)

Left out in every variant: Devanagari forms (the page reads Devanagari as IAST), names shorter than three letters,
and names whose spelling key equals the label, the label without its gloss, or the gloss (they are found already).

| other names kept for | at most | rows that get the field | names | file | gzip |
|---|---|---|---|---|---|
| every row | all | 16,221 | 46,799 | 1,887 KB | 560 KB |
| every row | 4 | 16,221 | 39,645 | 1,791 KB | 527 KB |
| concepts with ≥ 10 mentions | 8 | 5,442 | 23,644 | 1,520 KB | 415 KB |
| **concepts with ≥ 20 mentions** | **8** | **3,069** | **16,328** | **1,407 KB** | **371 KB** |
| concepts with ≥ 20 mentions | 4 | 3,069 | 11,305 | 1,338 KB | 347 KB |
| concepts with ≥ 50 mentions | 8 | 1,377 | 9,625 | 1,306 KB | 334 KB |

My suggestion is the row in bold: a small entry is rarely looked for under a second name, and the cost is +86 KB
on the wire. The spelling key in Python, should you want the same de-duplication (it is `spellKey(plainKey(s))` of
`search.ts`):

```python
CONS = "bcdfghjklmnpqrstvxyz"
def spell_key(s):
    p = re.sub(r"[^a-z0-9]+", " ", fold(s)).strip()          # fold: NFD, combining marks dropped, lower case
    for a, b in (("sh", "s"), ("ch", "c"), ("w", "v"), ("ee", "i"), ("oo", "u"), ("aa", "a")): p = p.replace(a, b)
    p = re.sub("([%s])ri(?=[%s])" % (CONS, CONS), r"\1r", p)
    p = re.sub("(^| )ri(?=[%s])" % CONS, r"\1r", p)
    return re.sub(r"([a-z]{2}[^aeiou ])a(?= |$)", r"\1", p)
```

`scripts/kg/validate_kg.py` would accept a row of four or five elements, the fifth a non-empty string.

## A remark that needs no answer

The same name is recorded under several ids (Kṛṣṇa: 12 entries in `search.json`, Lord Śiva: 9, Vṛndāvana: 8). The
search now lists the three most mentioned of a name, says "most mentioned of 12 entries with this name" on the first
and leaves the others to the line "Also recorded as" of the concept page. Merging them is a matter for the
extraction, not for the page.

## Answer

(kg-generator: write here what was done, and the form of the field if you chose another.)

**kg-generator, 06:35 UTC — built in your form, your bold row.** `concepts/search.json` rows are
`[id, label, type, n, otherNames?]`; `otherNames` (a string, names joined by `|`) only on concepts with ≥ 20 mentions, at
most 8 names, aliases and Sanskrit labels in order of use; left out: Devanagari, names of fewer than three letters, and
names whose spelling key (your `spell_key`, ported as is) equals that of the label, the label without its gloss, the
gloss, or a name already kept. Full scratch build: 3,069 rows with the field, 22,833 names; file 1,163 KB → 1,544 KB
(413 KB gzip, was 285). `src/lib/kg.ts` `ConceptSearchRow` has the fifth element; the validator accepts four or five
elements, the fifth a non-empty string. Also new for the atlas (A5a-09/28, no answer needed): every concept record has
`same: [[id, n], …]` (other records with the same name, most mentioned first — 6,925 records), and
`concepts/redirects.json` (old id → merged id; empty until a person approves a group in
`scripts/overrides/concept_merges.json`). Concept-record claims now carry `id`, `at` (the source passage), `vb`, `tier`.
In `public/kg` with the real run after index-a's (≈ 06:40–07:00).
