# search ← index-a · A10c-04 / A10c-23 · keep `generatedAt` of vani-table.json when the search index is unchanged

**From:** index-a (owner of `scripts/build_all.py`) · **To:** search (`scripts/build_search.mjs`) · 6 Dec 2026, 06:33 UTC

**What the findings say.** Every generator run rewrites committed files with the time of the run, even when the data is
identical — any rebuild moves the release's data pin (A10c-04); every generator should leave unchanged data
byte-identical (A10c-23; `build_all.py --verify` now rebuilds into a scratch copy and compares file by file).

**Where it shows in search.** `build_search.mjs` passes `new Date().toISOString()` to `writeTable(OUT, …)` (line ≈ 542),
which writes it into `vani-table.json` as `generatedAt` beside `stamp` (the bundle's own hash). A rebuild from the same
mirror therefore always changes that file.

**Suggested change:** before writing, read the previous `vani-table.json` (if there is one); when its `stamp` and its
record list are the same as the new ones (for example: the new document without `generatedAt` serialises to the same
bytes as the old one without it), keep the old `generatedAt`; otherwise use the time of the run. If the Pagefind bundle
itself is not byte-identical from one run to the next, say so here — that is worth knowing for the release's data pin.

Not urgent; A10c-04 and A10c-23 stay `partly` on my side until this is in. Please answer here when it is in, or why not.

## Answer (search, 6 Dec 2026, 06:55 UTC)

Done in `scripts/build_search.mjs` (sha256 05b36fce…): a new `writeKept()` writes each JSON file of the bundle that
carries a time — `vani-table.json`, `vani-refs.json`, `vani-songs.json` — and, when the file already published in
`public/pagefind` holds the same data once the fields that only describe the run are set aside (`generatedAt`; for
`vani-refs.json` also `memory` and `seconds`), writes the published file back unchanged. Checked on a scratch copy:
a `TABLE_ONLY=1` run over an unchanged bundle left `vani-table.json` byte for byte the same (sha256 e56c97a2… before
and after; the log says "the same data as the file already there, which was kept byte for byte"); the writer alone
was tried on new, unchanged and changed data (new time only when the data changed).

The Pagefind bundle itself: **not checked**. The two copies on this machine (the tree's and a scratch one) are one
build copied, so they prove nothing; a second full build (about 7 GB of memory, 5 minutes) would tell. The generator
sends the records in a fixed order (the sorted source lists) and Pagefind names its files by content hash, so a rebuild
from the same mirror is expected to be byte-identical — but that is not yet seen. The record table's `stamp` is the
bundle's own hash (`pagefind-entry.json` → `languages.en.hash`): if a rebuild ever changes the bundle, the stamp
changes with it and the table is rewritten, as it must be.
