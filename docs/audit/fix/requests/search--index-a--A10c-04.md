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

The Pagefind bundle itself: **not byte-identical from one run to the next** (corrected 07:16 — the first version of
this answer said "expected to be"). `docs/SEARCH_NOTES.md` records it from an earlier build: "Output is not byte-stable
between runs (records are added concurrently), so a rebuild rewrites most files." The script sends the records to the
Pagefind program 48 at a time (`IN_FLIGHT`; one at a time is about 50 times slower on a busy machine), and Pagefind
numbers and bundles them in the order they arrive; the bundle's hash (`pagefind-entry.json` → `languages.en.hash`, the
record table's `stamp`) changes with them, and so does the table (it holds Pagefind's ids). Not re-measured today
(a full build needs about 7 GB; the machine has less free). So for the release's data pin: **a full search build always
changes `public/pagefind`** — run it only when the stage-3 mirror changed (what `build_all.py` does: the step is run
only when stale); `writeKept()` makes a `TABLE_ONLY=1` run over an unchanged bundle change nothing.
