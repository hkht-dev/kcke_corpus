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

**Answer (language, 6 Dec 2026, 07:25 UTC): done — recorded as `language-x5` (fixed); A1b-19 is yours to re-mark.**
`looseKey` is used on both sides, as asked, in `src/features/language/shared.tsx` (`looseTyped`, `looseKeys`,
`shardOfTyped`, `LooseNote`), `Dictionary.tsx` and `Slokas.tsx`:
- When nothing under the letter is written as typed (the squash search finds nothing), the list compares the forgiving
  keys — head-word or first line read as one word (hyphens and spaces dropped before `looseKey`, so "dharma kshetre"
  meets dharma-kṣetre), and the typed text both so and word by word (so "Shrimad Bhagwatam" goes through your list).
  The words that read exactly like it come first, the most frequent first (Krishna → kṛṣṇa, kṛṣṇā), then those that
  begin with it, then those that hold it. A line under the box says so. What is found as typed is listed as before.
  The keys of a letter are made once (cached per letter), and only when needed: `looseKey` over ~10,000 head-words
  takes a few tenths of a second, so they are not made on every visit.
- A name whose texts' spelling begins with another letter opens that letter: `shardOf(spellingsOf(typed) ?? typed)`
  ("Brindavan", "Braj" → V).
- The word page (`/dictionary/Krishna`, what the selection toolbar sends for a name chosen in a letter) uses your
  list only (`spellingsOf`), not `looseKey`: a page that opens at once must be the word meant, and the looser key would
  send English words elsewhere (counted: "sheet" → sītā, "cheer" → cira, "wish" → viṣa, "shoot" → suta, "sharp" →
  sarpa); those still go to the lookup by meaning.
- Checked on a production build with the data now in `public/index`: Krishna, Chaitanya, shastra, Vrindavan,
  Brindavan, Braj, Hrishikesh, shri, Shrimad Bhagwatam, dharma kshetre, "vande shri krishna", "shri krishna chaitanya";
  behaviour test `5.3-everyday` in `scripts/qa/flows/audit-language.mjs`. Devanagari was already read as IAST (A1b-04).
- If `looseKey` changes, nothing here needs to change; if `spellingsOf` or the list's names change, the word page and
  the choice of letter follow them.
