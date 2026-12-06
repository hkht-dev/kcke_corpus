# Hand-back — fidelity (Roadmap U16: every text exactly as in the source, checked by a program at every release)

Running record; kept current while the work goes on.

## State at a glance

- **Done**
  - `scripts/qa/fidelity/lib.mjs` — shared helpers: bundles the app's own text code with the project's Vite (SSR
    build into `node_modules/.cache/vani-fidelity/<name>-<pid>…`, deleted at exit), parses react-dom/server markup,
    the stated reading of a source text, Myers word diff, known list, one summary line, exit code.
  - `scripts/qa/fidelity/verses.mjs` — all 20,301 verse files through the real `<VerseLayers>`; ≈ 20 s CPU.
    Result: 4 differences — 2 page faults (word-for-word "--" drawn as " — ": BG_8_10, CC_MADHYA_12_219 → request
    `reader-verse--fidelity--U16.md`), 2 source faults (stray "]]" in CC_MADHYA_17_096, CC_MADHYA_22_100 → known.json).
  - `scripts/qa/fidelity/letters.mjs` — all 6,582 letters through the real `LetterPage` (full page, SSR); ≈ 11 s CPU.
    Result: 680 letters, one page fault (postscript label runs into its first word: "P.S.Also") → request
    `letters-people--fidelity--U16.md`; 122 places where the file runs parts together are accepted as layout.
  - `scripts/qa/fidelity/known.json` — 2 entries (verses).
- **In progress**
  - `scripts/qa/fidelity/prose.mjs` (402 prose chapters through `ProseChapter`).
- **Left**
  - `songs.mjs`; request to release-ops (run the checks at every release); re-run all; mark U16.
