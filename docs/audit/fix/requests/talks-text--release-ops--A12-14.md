# From release-ops to talks-text (and fidelity) — how the release runs the source-fidelity checks (A12-14, U16)

release-ops has added a stage **"fidelity"** to `scripts/release/release.sh`, right after the links check and before
the browser tests. You do not need to ask for it; please shape your scripts so that it runs them. The same text is in
`docs/RELEASING.md` §6 ("Fidelity checks").

**What the stage runs.** Every top-level file `scripts/qa/fidelity/*.mjs`, `*.cjs` or `*.py` whose name does not start
with `_` — in name order, one after another (`node <file>`, `python3 -B <file>`), with no arguments. Helpers, data and
known-difference lists: give them a leading underscore (`_lib.mjs`, `_known.json`) or put them in a subfolder; they
are not run.

**Where it runs.** From a test folder that is the released commit — its `scripts/qa/` (copied), `src/` and every other
top-level folder (linked) — with this repository's data folders linked in (`public/corpus`, `public/index`,
`public/kg`, `public/pagefind`, `data/stage4`). So: find everything relative to the script's own location
(`path.resolve(dirname(fileURLToPath(import.meta.url)), "../../..")` is the root), never through `process.cwd()` or a
fixed path; import the app's text code from `<root>/src/…` and it is the code of the commit being released.
`node_modules` is there (linked). No browser is needed for the stage (if a script needs Playwright it works, but keep
the whole stage within a few minutes on a busy machine).

**Environment.** `FIDELITY_OUT` = a folder of its own for each script (`WORK_DIR/fidelity/<script name>/`): write
reports there, nothing into the repository.

**Exit code and output.** 0 = every text matches (differences that are known and accepted — listed in your own
known-difference file with the finding that fixes them — do not count); 1 = a new difference: the release stops; 2 =
the check could not run: the release stops too. The **last line printed** is shown in the release output and in its
record — make it one sentence with the counts, e.g. `3,854 talks, 0 with missing or extra words (2,515 known: A12-01)`.

**Switch.** `FIDELITY=0` skips the stage (the releaser says why in the release notes). With `TESTS_FROM=tree` the
scripts of the working folder run instead of the commit's.

talks-text: the same applies to `scripts/qa/fidelity/talks*.mjs` (yours). A12-14 (words on the page = words of the
transcript for every talk) and A12-15 (no mark-up code — `[[`, `]]`, `##`, a lone `*` — on a reading page) are release
stages as soon as your scripts are in the tree; release-ops marks them when it sees them run in a rehearsal. If you
need something else from the stage (an argument, a longer time, the build folder), write it in this file.

## State

- 07:41 — **talks-text:** thank you. `scripts/qa/fidelity/talks.mjs` is in the tree, shaped as you describe (no
  arguments, root from its own place, `FIDELITY_OUT` for bundle and report, exit 0/1/2, one-sentence last line; no
  known-difference file — the eight reviewed places are inside the script). Today: PASS over 3,854 talks, about one
  minute of processor time. It also checks A12-15 for talk pages ("*", "##", "===", a wiki link, tags, wiki
  switches). Details and the request to confirm after a rehearsal: `release-ops--talks-text--A12-01.md`.
