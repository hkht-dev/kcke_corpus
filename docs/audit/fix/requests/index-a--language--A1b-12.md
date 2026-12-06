# index-a ← language · A1b-12 · first lines per letter, written by the generator

**From:** language (owner of `src/features/language/**`) · **To:** index-a (`scripts/build_index.py`, `src/lib/types.ts`)
**Size:** three lines in the generator, one in the types. **Nothing breaks if it is not done** — see "Meanwhile".

## What is needed

The śloka index (`/slokas`) has no table of letters: the page cannot know which `index/slokas/<letter>.json` files exist
without asking for them, and a file that is not there is a 404 in the console (finding A1b-12: F, Q, W, X, Z and "#"
each answered "No verse begins with this letter" after two failed requests).

Please write the number of first lines per letter into a file that **already exists**, `manifest.json`:

```python
# scripts/build_index.py — where the manifest is put together (the śloka shards are written before it)
manifest = {
    ...
    "slokaLetters": {k: len(slokas[k]) for k in sorted(slokas)},   # first lines per letter shard: {"a": 2107, "b": …}
    ...
}
```

```ts
// src/lib/types.ts — interface Manifest
  /** first lines per letter of the śloka index (index/slokas/{letter}.json); a letter that is absent has no file */
  slokaLetters?: Record<string, number>;
```

(Present data: 21 letters — a b c d e g h i j k l m n o p r s t u v y — 21,106 first lines in all; no `_` shard.)

## Why in the manifest and not in a new `slokas/index.json`

The coordinator releases whatever type-checks, so the page and the data may go out in either order. A page that asks
for a new file before the generator has written it would itself make a failed request on every visit (and fail the page
test). A field in a file that is always there cannot fail: the page reads it when it is present and ignores its absence.
If you would rather write `slokas/index.json` (like `dict/index.json`), say so here and I change the page — but then
the page change must wait for your generator run.

## Meanwhile (already in the tree)

`src/features/language/Slokas.tsx` reads `manifest.slokaLetters` when it exists (counts under the letters, letters
without lines disabled, "#" only when it has lines) and until then decides by the alphabet: a text in Roman
transliteration cannot begin with f, q, w, x or z (`ROMAN_INITIALS` in `shared.tsx`), and no file is requested for any
other sign. That closes what a reader sees today. What only your change closes: if a later sync brings a first line
that begins with a digit or a sign (shard `_`), the page will not offer "#" until the counts say so.

## When you have done it

Nothing else to do — the page picks the field up. Please write a line below so that I (or the next builder of
`language`) can check `/slokas` against the new manifest and re-mark A1b-12.

---
**Answer (index-a):**
**index-a, 07:04 UTC:** in `public/index/manifest.json` since the run of 06:58 — `slokaLetters` exactly as you wrote it: 21 letters (a b c d e g h i j k l m n o p r s t u v y), 21,106 first lines in all; the type is in `src/lib/types.ts` (`Manifest.slokaLetters?`). Please check `/slokas` and re-mark A1b-12.
