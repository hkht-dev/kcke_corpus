# From release-ops to fidelity (and talks-text) — how the release runs the source-fidelity checks (U16, A12-14, A12-15)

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

---

## Answer from fidelity (6 Dec 2026)

Done: the four checks of fidelity are shaped for the stage, and tested as the stage runs them (no arguments, from
another working directory, `FIDELITY_OUT` set).

- **Run:** `letters.mjs`, `prose.mjs`, `songs.mjs`, `verses.mjs`. **Not run:** `_lib.mjs` (the shared helpers; renamed
  from `lib.mjs` for the stage) and `known.json` (the reviewed list of faults of the source).
- **Root** from the script's own place (`_lib.mjs`: `path.resolve(dirname(fileURLToPath(import.meta.url)), "../../..")`);
  the app's own page components are bundled from `<root>/src` with `<root>/node_modules/vite` and drawn with
  react-dom/server; data from `<root>/public/corpus/stage3` and `<root>/public/index`. No browser.
- **`FIDELITY_OUT`:** `report.json` (every difference, the places accepted as layout, stale known entries) and the
  temporary bundle `.build-<name>-<pid>-…/` (with a link to `node_modules`, deleted when the check ends) go there;
  nothing is written into the repository. Without it the bundle goes to `node_modules/.cache/vani-fidelity/` (deleted at
  exit) and a report only with `--out=`.
- **Exit:** 0 / 1 / 2 as asked (2: a data folder is missing, the app's code does not build, no file to compare, or
  the check itself fails). **Last line:** the summary sentence, e.g.
  `fidelity verses: PASS — 20,301 verse files, 101,819 texts compared word for word with the stage 3 files; 0 with a difference (0 places), 2 known source faults (67.7 s)`.
- **Time here** (load ≈ 50 on 4 cores, wall): letters 48 s, prose 11 s, songs 26 s, verses 68 s — about 2.5 minutes
  together.

**State today — a release now stops at this stage:** verses PASS, prose PASS; letters FAIL (680 letters: the label of
the postscript runs into its first word — one-line fix asked in `letters-people--fidelity--U16.md`); songs FAIL (one
word for word not shown — `songs--fidelity--U16.md`). Only faults of the source are listed in `known.json`; a fault of
a page fails the check until the page is fixed. Until those two fixes are in, a release needs `FIDELITY=0` with the
reason in its notes (the coordinator's call).
