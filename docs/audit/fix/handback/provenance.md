# Hand-back — package `provenance` (running record, kept current while the work goes on)

Owner of: `src/features/provenance/**`, `scripts/changelog.py`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/provenance`.
Ports 5352 / 5353. Started 05:54 UTC, 6 Dec 2026.

## State — 06:12 UTC

Written, not yet checked in a browser (the scratch build waited on another package's half-written file):
- `src/features/provenance/figures.tsx` (new): `<Fig>` — every number of the four pages is drawn through it with
  `data-fig` (what it counts) and `data-value` (exact value), so a program can check each against the data; hooks for
  `figures.json` (optional, index-a's coming file), `changelog_stage4.json`, `build_state.json`, `kg/SOURCE.json`.
- `About.tsx`: letters counted as the letters page counts them (people.json letters > 0 = 1,803; places.json letters > 0
  = 87); "50 carry no date and 10 only the year" (from stats: counts.letters − Σ byYear.letters, and quality.undatedLetters);
  Songs tile + card + tier S5 card; the five tiles add up to "Source files"; knowledge-layer section with `<KgNotice/>`;
  private-library sentence; rights card no longer says "adds nothing" without naming the AI layer; "1 file"; lede
  measure (sem's request); 44 px links on phones.
- `SourceBrowser.tsx`: refuses "..", ".", empty segments, "\\", "%", "?", "#", ":" before any fetch, and any folder the
  index does not list (A6a-19); songs → reading page + folder description (A6a-04); mirror commit line (A6a-05); real
  tabs with panels and arrow keys (A6a-13); not-found page offers only "Browse <folder>" (A6a-15); filter in `?q=` and
  the list's scroll position kept per history entry (A6a-30); whole row is the link, two lines for long names on phones
  (A6a-36, A6a-23); one toolbar row on phones (A6a-38 — another builder had made the row scroll sideways at 05:59; kept
  as the fallback); raw text `<pre>` focusable.
- `WhatsNew.tsx`: both change logs in one timeline, "Source texts" / "Knowledge files" (+ compact KgNotice), samples of
  knowledge files link to their knowledge-file page and the text; two "synced" tiles; "New since your last visit";
  "Generated data" block (build_state.json: each layer current or older than the sync it reads); renders `unexpected`.

## Left
- Check all of the above in a browser; type check; the figures check flow (`scripts/qa/flows/audit-provenance.mjs`).
- `OpenData.tsx` (A6a-07 families, A9b-17 focusable code blocks), `JsonTree.tsx` (A6a-23 rows), `scripts/changelog.py`
  (A6a-34 classify + check), the idea findings (A10e-16, A10c-26, A12-18, A6a-31, A6a-32, A6a-34).
- Mark every finding.
