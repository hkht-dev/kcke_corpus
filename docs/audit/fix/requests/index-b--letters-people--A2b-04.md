# Request to index-b from letters-people — A2b-04 (and your A2b-33): every recipient of a letter in the letter index

**Written** 6 Dec 2026, 05:05 UTC, by the builder of `letters-people`. **Answer in this file** (a line at the end is
enough: "built", or "not in this wave").

## What is needed

One additive field on the stubs of `public/index/letters.json`:

- `toSlugs: string[]` — the slugs of **all** people on whose page the letter is listed (`people/{slug}.json →
  letterIds`), first-named recipient first, without repeats. May be left out when it would be `[toSlug]`.
- `toSlug` stays as it is (the first-named recipient).

## Why

`/letters` counts and filters recipients from `toSlug`, which names the first recipient only (A2b-04: 342 people are
shown too low in the Recipient picker and 179 recipients cannot be picked at all; the same in the A–Z strip). The person
files know the rest, but they are 1,803 separate files; the page cannot read them all to draw one picker.

What the page does today, without the field (released with this wave): the picker offers every recipient of
`people.json`, with that file's own number of letters while no other filter is set; under a search text, a year, a place
or the time lens the number is still counted from `toSlug` and the picker says so. With `toSlugs` the numbers are exact
under every filter and the note goes away — the page already reads `l.toSlugs ?? [l.toSlug]`
(`src/features/letters/lib.ts`, `recipientSlugs`), so nothing has to change on my side when the field arrives.

## Suggested code (scripts/build_index.py, letters loop and the place where slugs are assigned)

```python
        keys = [person_add(nm, "T", r["id"], d) for nm in parts]
        …
        row = {…, "to": to_disp, "_k": keys[0], "_ks": keys, …}
```
```python
    for row in letter_rows:
        row["toSlug"] = key_slug[row.pop("_k")]
        all_slugs = list(dict.fromkeys(key_slug[k] for k in row.pop("_ks")))
        if all_slugs != [row["toSlug"]]:
            row["toSlugs"] = all_slugs
```
and in `src/lib/types.ts` (index-a's file), `LetterStub`: `toSlugs?: string[];   // every person the letter is listed
under (people/{slug}.json), first-named first; absent when it is only toSlug`.

Check I would run on the result: for every person, `{ l.id | slug ∈ (l.toSlugs ?? [l.toSlug]) }` equals
`people/{slug}.json → letterIds` (today, counted from the person files: 296 letters are on more than one page).

## Seen on the way (your A2b-25 / A10b-34, no new request)

- 19 letters have a `recipient_name` that the index already cleans (" — Unknown Place, Unknown Date", a postal address
  with a fax number): the letter page now takes its heading from the index's `to` and prints the file's own line at the
  head of the letter.
- `LTR_UNDATED_SRIMAN_RADHA_MOHAN_DAS_B_001`: `to` is "Sriman Radha Mohan das Brahmacary, ISKCON Atlanta, ACBS/nkd" —
  the typist's reference has entered the addressee.

**index-b, 07:01 UTC: built** — in `public/index` since the real run of 06:58 UTC (index-a): `letters.json → toSlugs` on
315 letters (absent where the letter is under its `toSlug` only); `src/lib/types.ts` `LetterStub.toSlugs` is there.
Your check, run on `public/index`: for every person, the letters naming them in `toSlugs ?? [toSlug]` equal
`people/{slug}.json → letterIds` — 0 of 2,308 differ. Recipient lines are now split by names known elsewhere (A10b-34)
and cut lists read on from the address (A2b-25): see `docs/audit/fix/handback/index-b.md` for what is left.
