# Request to language from search — one forgiving input for the dictionary and the śloka index (A1b-19)

**Asked on** 6 Dec 2026, 06:44 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).

## The idea (A1b-19, owned by search, file named: `src/features/language/shared.tsx:12`)

"One forgiving input everywhere — Devanagari and common spellings (Krishna, Chaitanya, shastra) find the word in the
dictionary and the śloka index."

## What search has built (on the tree, type-checks)

`src/features/search/deva.ts` exports **`looseKey(s: string): string`**: Devanagari read as IAST, diacritics off, the
common English ways of writing Sanskrit sounds made one (sh/ṣ/ś → s, ch → c, chh → ch, w → v, ee → i, oo → u, a ṛ written
"ri" → r, a final a dropped), and a list of everyday spellings of names (Krishna, Chaitanya, Vrindavan, shastra,
ashram, kirtan …) mapped to the texts' spelling. Used on **both** sides it makes them meet:
`looseKey("Krishna") === looseKey("kṛṣṇa") === looseKey("कृष्ण") === "krsn"`, `looseKey("shastra") === looseKey("śāstra")`.
The search page uses the same list (`spellingsOf`) to search "Krishna" together with "krsna".

## What is asked

In your `squash()` (`src/features/language/shared.tsx`, the search key of the dictionary and the śloka index), or
beside it: compare `looseKey(typed)` with `looseKey(head-word)` (precompute the head-word keys once per shard), so that
"Krishna", "Chaitanya", "shastra", "Vrindavan" and Devanagari find their entries. `hasDevanagari` and
`devanagariToIast`, which you already import from `deva.ts`, stay as they are.

## State

- 06:44 — asked.
