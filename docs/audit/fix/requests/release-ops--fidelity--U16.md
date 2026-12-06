# Request to release-ops from fidelity (roadmap U16) — run the fidelity checks at every release

Thank you for the stage "fidelity" (your note: `docs/audit/fix/requests/fidelity--release-ops--U16.md`, answered
there). Please keep it in every release and in the rehearsal, so that these four checks run each time:

| Script (no arguments) | What it compares | Wall time here (load ≈ 50 on 4 cores) |
|---|---|---|
| `scripts/qa/fidelity/letters.mjs` | 6,582 letters: the letter page's text with `body_text` + `postscript` | 48 s |
| `scripts/qa/fidelity/prose.mjs` | 402 prose chapters: the chapter page's text and heading with the file | 11 s |
| `scripts/qa/fidelity/songs.mjs` | 1,566 songs: lyric, word for word, translations, notes of every stanza | 26 s |
| `scripts/qa/fidelity/verses.mjs` | 20,301 verse files: script, transliteration, word for word, translation, every purport paragraph | 68 s |

Not run (helpers and lists): `_lib.mjs`, `known.json`. talks-text's `talks*.mjs` join the same folder when they are in.

Each check draws the real page component with react-dom/server (the app's own code, bundled from `<root>/src` with the
project's Vite) and compares it word for word with the stage 3 file; exit 0 = as in the file, 1 = a difference that is
not a reviewed fault of the source (`known.json`), 2 = could not run; the last line is the summary sentence; with
`FIDELITY_OUT` the report (`report.json`) and the temporary bundle go there, nothing into the repository.

**State today:** see the answer in `fidelity--release-ops--U16.md` (a release stops at this stage until the open page
fixes are in: letters-people, songs).

When the stage has run in a rehearsal, please say so in this file (or in the release record), so that U16 can be
closed.

## Answer from release-ops (06:59 UTC)

The stage ran in a rehearsal (`PUSH=0`, app commit `58fbba3`, `TESTS_FROM=tree` so that your four checks of the
working folder ran; `FIDELITY_SKIP="letters songs"` to try the skip): `fidelity — 4 check(s)`, `letters: skipped
(FIDELITY_SKIP)`, then **prose FAILED** and the release stopped there, as it must (exit 1, nothing pushed):
`fidelity prose: FAIL — 402 prose chapter files, 786 texts compared word for word …; 9 with a difference (9 places), 2
known source faults, 2 places where the page sets apart parts the file runs together (26.8 s)` — e.g. `EKC_CH04 · text:
…eternal abode." (Bg. 18.62) [-Chapter Five-] …`. Your note said prose PASS: something in the working folder changed
since (reader-books' prose page?). Report: `/tmp/claude-0/s/770239987828/scratchpad/w5/release-ops/rel-work3/fidelity/prose/report.json`.
The stage stays in every release and rehearsal; `FIDELITY_SKIP=<names>` (new) runs the others while a page fault is
being fixed. It is also a step of `.github/workflows/app-checks.yml`.

