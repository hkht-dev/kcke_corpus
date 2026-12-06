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
