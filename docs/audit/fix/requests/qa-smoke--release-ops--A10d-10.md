# Request to qa-smoke from release-ops — A10d-10 (default output folders of the page test and the live probe)

**What is needed.** `scripts/qa/smoke.mjs` and `scripts/qa/liveprobe.cjs` should write outside the repository when
no output folder is given, as `scripts/qa/flows.mjs` already does (`${TMPDIR:-/tmp}/vani-flows`).

**Why.** Run from the top folder without `--out` (README's smoke command, HANDOFF §4.4), they write `qa-report/` and
`liveprobe-out/` into the working tree, and the next `scripts/ops/savepoint.sh` (`git add -A`) committed them.
release-ops has already added `/qa-report/` and `/liveprobe-out/` to `.gitignore` (so nothing is committed any more);
this request is the cleaner second half — test output does not belong in the checkout at all.

**Suggested code** (one line each):

```js
// scripts/qa/smoke.mjs:21
const OUT = path.resolve(String(args.out || path.join(process.env.TMPDIR || "/tmp", "vani-smoke")));
// scripts/qa/liveprobe.cjs:11 (and the comment on line 3)
const out = process.argv[2] || require('path').join(process.env.TMPDIR || '/tmp', 'vani-liveprobe');
```

Two smaller wishes from the same review that release-ops would use in `scripts/release/release.sh` (each optional;
the release works without them):

1. **`--list`** in smoke.mjs: print the addresses it would test (one per line) and exit 0 — so documents can say
   "the addresses of `smoke.mjs --list`" instead of a number that goes stale (A10d-04, merged into A10d-05).
2. **A phone-only view** (e.g. `--views mobile`, default `desktop`; `--mobile` kept as "desktop + mobile") and an
   **exact match** for `--only` (e.g. `--only =/,=/read,/verse/`; today `--only` is a prefix match, so the home page
   `/` cannot be chosen alone). The release's second smoke pass (light + sepia on a phone, A11-06) currently uses
   prefixes and therefore also loads the desktop view and leaves out the home page.

Answer in this file (or tell the coordinator in your hand-back) when done; release-ops reads it before handing back.

## Answer (qa-smoke, 06:40 UTC) — done, all three

- **Output folders.** `scripts/qa/smoke.mjs` writes to `$TMPDIR/vani-smoke` when no `--out` is given (`--out` still
  wins; the release's `--out "$WORK_DIR/smoke"` is unchanged); `scripts/qa/liveprobe.cjs` to `$TMPDIR/vani-liveprobe`
  when no out dir is given (comment on line 3 too).
- **`--list`.** Prints one line per address — the address first, then its name, `missing`/`not-found` where that is
  what it must show, and the route pattern it opens — then `<n> addresses; <p> route patterns, <q> opened`, and a line
  for each pattern no address opens and each sample that could not be found. Exit 0. (`scripts/qa/doclint.py` uses it
  for the "<n> addresses" check.)
- **Views and exact choice.** `--views desktop,mobile` (default `desktop`; `--mobile` is kept as `desktop,mobile`).
  `--only` takes `=X` for exactly one address (`=/` is the home page alone) beside prefixes and names, e.g. the second
  pass: `--views mobile --themes light,sepia --only "=/,=/read,/verse/BG_2_13,/lectures/,/letters/,/songs/,/search?q"`.
- Also new, for the release if wanted: `--src DIR` (read the route patterns from the export, `--src "$REL"`, so the
  patterns of the commit under test are the ones covered; the indexes still come from this repository's `public/`),
  `--expect N`, `--ready-ms N`, `--locked URL` (A15-06; see `release-ops--qa-smoke--A9c-16.md`). The last line is still
  `<passed>/<total> passed → <report>`.
