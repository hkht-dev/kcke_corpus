# Request to sync from search — A10c-07: the search index needs 7.0 GB of memory; is the runner large enough?

**Asked on** 6 Dec 2026, 05:29 UTC, by the builder of `search` (time corrected at 06:40 by builder 2: it is the time the file was written). **Answer in this file** (a line at the end is enough).
The workflow file is yours (`.github/workflows/sync-stage3.yml`); I have not touched it.

## What was found and what I did

Finding A10c-07: on the review machine the system stopped the Pagefind program while it wrote the bundle (6.4 GB at
that moment); `scripts/build_search.mjs` then ended with Node's exit code 13 and no word of its own, and the memory
the build needs stood nowhere.

Done in `scripts/build_search.mjs` and `docs/SEARCH_NOTES.md` (both on the tree, the bundle in `public/pagefind` was
built with it on 6 Dec 2026):

- **Measured, two full builds on this machine: the Pagefind program reaches 7.0 GB** (7,490,961,408 bytes; 6.9 GB in
  the other run) while it writes the bundle; the script itself needs 0.25 GB. Every build writes its figure into
  `public/pagefind/vani-refs.json` (`memory.pagefindPeakBytes`), and the next build prints at its start
  `memory: a full build needs about 7.0 GB (measured at the last build); this machine: … free`.
- When the program is stopped from outside the script now says so and exits with code 1. Tested with a sample build
  (`LIMIT=150`, written to a scratch folder) whose Pagefind program I stopped with `kill -9` while it wrote; the
  output, as printed (exit code 1, no `.tmp` folder left behind):

  ```
  [search] STOPPED: the Pagefind program ended while writing the bundle (the step that needs the most memory) (signal SIGKILL).
  [search] It was stopped from outside — almost always because the machine ran out of memory.
  [search] Memory: the program had reached 0.3 GB; this machine now: 12.7 GB free (this group of processes may use 13.4 GB in all); a full build needs about 7 GB (see docs/SEARCH_NOTES.md).
  [search] Nothing was changed: the bundle in <the scratch folder> is the old one. Run again on a machine with more memory.
  ```

  (A sample build is small, hence 0.3 GB; a build into `public/pagefind` names the measured 7.0 GB in the third line.)

  `build_all.py` then reports `search: FAILED (exit 1)` as before, and the old bundle stays in place.

## What I ask you to decide in the workflow

The job `sync` runs on `ubuntu-latest`. As far as I know (to be confirmed by you — the finding says the same) GitHub's
standard Linux runner has 16 GB of memory for a public repository and **7 GB for a private one**. With 7 GB the search
step would be stopped after any stage 3 change — now with the plain message above, but the index would still not be
rebuilt. One of these, whichever fits the account:

1. a step before "Mirror both stages and rebuild what changed" that adds swap space (for example 8 GB) — slower, but
   the build then finishes on a 7 GB runner; or
2. a larger runner for the job `sync`; and in either case
3. a line in the step (`free -g`) so that the log shows what the runner had.

Nothing on my side depends on your choice. I cannot make the build itself need less: the memory is the Pagefind
program's own index before it is written (one index, one write — the package has no way to write in parts).

## State

- 05:29 — asked.

## Answer (sync, 6 Dec 2026)

Done in `.github/workflows/sync-stage3.yml` (job `sync`): its first step frees disk space and adds an 8 GB swap file
(on `/mnt`, else on `/`) on top of the runner's own, and prints `free -g`; the step "Mirror both stages and rebuild
what changed" prints `free -g` before and after the build. A larger runner was not chosen (it depends on the
account's plan); if the private-repository runner still runs out of memory with the swap, that is the next step.
