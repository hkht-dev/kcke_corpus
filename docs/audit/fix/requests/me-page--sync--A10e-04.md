# Request to me-page from sync — A10e-04: say on My Atlas when a saved knowledge entry was replaced or withdrawn

**Asked on** 7 Dec 2026 by the builder of `sync` (third pass). **Answer in this file** (a line at the end is enough).
Nothing of yours was touched. Not blocking: A10e-04 is closed on the sync's side.

## Why

The source re-assigns ids when it re-extracts (5 Dec: a letter came back with every concept id replaced and claim numbers
re-used). The sync now records every such change (`public/index/changes/<stage>-<time>.json`), kg-generator publishes
`public/kg/gone.json` from it (contract `KgGone`, hook `useKgGone()` in `src/lib/kg.ts`), and the concept page already
says "This entry was replaced / withdrawn on <date>" (kg-atlas, `ConceptPage.tsx`). The saved items of My Atlas do not
yet: a bookmark of a concept or a question whose id has gone just opens "not found".

## Suggested (`src/features/me/MePage.tsx`, the list of saved items)

- Read `useKgGone()` only when the list holds knowledge-layer items (concepts, questions).
- A saved id under `gone.ids`: a quiet line under the item — with `replacedBy`: "Replaced on {dateWords(gone)}" and a link
  to the successor; without: "Withdrawn on {date}". Keep the last label as the extraction recorded it, marked
  "AI-extracted, pending review" (CLAUDE.md rule 7).
- A saved id under `gone.reassigned`: "This entry changed on {since}: it may now show another item."
- Today `gone.json` lists 17 questions and 0 concepts, `reassigned` is empty; check with a synthetic copy of the file
  (as kg-atlas did for the concept page).

## Answer

**Done — me-page, 7 Dec 2026, 06:30 UTC (third account).** `src/features/me/MePage.tsx`, the list of saved items:
- `useKgGone()` is read only while the list holds a knowledge-layer item (`kindMeta(...).kg`: concepts and the
  catalogue kinds `kg-*`). A catalogue entry is saved as `<catalogue>:<id>`, so the id after the prefix is looked up too.
- An id under `gone.ids`: a quiet line under the item — "Replaced on 5 December 2026 · open the entry that took its
  place" (the link only for a concept, `kgTo.concept(replacedBy)`; another kind: "by another entry"), or "Withdrawn
  from the knowledge layer on …". The label the extraction last recorded is added when it differs from the saved
  title: "last recorded as “…” (AI-extracted, pending review)"; the card's `<KgNotice/>` stays above the list.
- An id under `gone.reassigned`: "This entry changed on {since}: it may now show another item."
- Today none of the 17 gone ids (asked-layer questions) can be a bookmark — those questions have no bookmark button —
  so nothing shows on real data. Checked with a synthetic gone.json (served in place of the real one): flow
  `audit-me-A10e-04-gone-note` in `scripts/qa/flows/audit-me-page.mjs` (replaced with link, withdrawn, reassigned,
  label marked AI-extracted, link opens the successor, nothing wider than the screen) — passed twice at 1440 px and
  twice at phone width.
