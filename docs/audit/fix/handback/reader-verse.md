# Hand-back — reader-verse (verse page, verse hub, layers, compare, share card, word-for-word parser)

Owns `src/features/reader/{VersePage,VerseHub,VerseLayers,Compare,ShareCard,bits,lib,Guarded,skeleton,wordforword}.ts*`.

**Status: complete — 6 Dec 2026, 08:30 UTC.** First builder stopped at 05:36 UTC (usage limit); the second builder
continued from about 05:50 (its first change, the verse-line word as a control with the highlight on an inner span,
was judged sound and kept). Every finding of the package is marked in `docs/audit/fix/status/reader-verse.jsonl`:
**25 findings — 21 fixed, 4 partly.** Every request addressed to reader-verse is answered in its file. **No generator
change** from this package is waiting (nothing for release 16's data run). The own QA server (port 5307) is stopped.

## Findings — the mark of each holds what was done and how it was checked

**Fixed (21)**
- **A12-03** (high) — the first pair of SB 2.5.5 is shown; the parser moved to `wordforword.ts` and was checked over
  all 20,301 verse files (every piece joins back to `synonyms_text`).
- **A12-07** (high) — closing stop as the file has it, run-in pairs, stray asterisks, the file's own "--"; source
  faults reported (`requests/upstream--reader-verse--A12-07.md`).
- **A1b-02** (high), **A9b-02**, **A1b-25** — the share card is fitted after layout (size, then script, then
  transliteration, then the translation cut at a sentence with "The translation continues — <reference>"); the dialog
  is the shared Dialog (focus in, Tab kept, Esc, focus back); shared tokens; palettes named as the Display menu names them.
- **A1b-07**, **A1b-27**, **A9b-21** — the words of the verse line are controls with a meaning card (keyboard, focus
  kept in the page, WCAG 1.4.13).
- **A9b-03** — focus and recitation sheets are modal: focus in, Tab kept inside, focus back to the opener.
- **A1a-04** — an address cut short (`/verse/BG`, `/verse/BG_2`) answers "Verse not found" with a link to the book; no NaN.
- **A1a-05** — every file numbered 0 is an "Invocation" everywhere (verse, compare, chapter page by reader-books,
  index label by index-a — in `public/index` since the data run of 08:05 — and so the śloka index).
- **A1b-17** — "Copy with citation" adds no second pair of quotation marks.
- **A1a-12** — one count with names ("Cited in 621 places (858 passages)"); "Often quoted together" says what its bar
  shows (`src/features/network/RelatedVerses.tsx`, small edit).
- **A1a-08** — the hub's tab and year are in the address (`?in=letters&y=1972`).
- **A10b-29** — a recording with two transcript files is counted once, in the hub and (index-a, since 08:05) in the
  index: `citecounts.json` now gives the hub's figure (BG 2.13: 858).
- **A1a-23** — the hub's tabs are the shared `<Tabs>`; the canto / līlā tabs of `/read/SB`, `/read/CC` too (reader-books).
- **A1a-18**, **A1a-20**, **A1a-26** — compare finds its verse as the verse page does; prints without controls; tick two
  or three talks in the hub → "Compare these".
- **A7a-28** — "Sung in" on the verse page (songs' `VerseInSongs`).
- **A1a-27** — "Copy with citation" from any reading page with the paragraph in the address (highlights, reader-books).

**Partly (4) — what is left, and whose**
- **A1a-03** — everything of this package is done (verse and compare pages ≤ 0.001 at 1440 / 768 / 375; compare's
  "not found" now keeps the page's width: 0.077 → 0). Left, `/read` only: **0.04 at 768, 0.088 at 375** — the figure
  tiles of a card (`Stat size="sm"`, A9d-11) wrap to a second line only once the figures arrive. Cause and a suggested
  fix: follow-up at the end of `requests/reader-books--reader-verse--A1a-03.md`. reader-books has handed back.
- **A1b-08** — this package's targets, the dictionary (language), the highlight tools (highlights) and the breadcrumbs
  (design-ui) are done. Left: where a breadcrumb trail wraps to two rows on a phone, the rows share the 44 px band
  (32 px / 36 px; design-ui's deliberate layering). Accept it, or design-ui gives wrapped rows more space.
- **A1a-25** — the reading mode is remembered; left, a plan: "Recite the chapter" on reader-books' chapter page.
- **A9b-34** — languages, list semantics and real section headings are in; left, a plan: a screen-reader preference
  (transliteration / script / both), decided after sessions with an NVDA and a VoiceOver user.

## Requests addressed to reader-verse — all answered
- **U16** (fidelity) — the word-for-word draws the file's own dash; verified by fidelity.
- **A12-06** (shared-build) — the stray "## Chapter N" closing 17 Bhagavad-gītā purports is left out and said under the
  purport (`VerseLayers.tsx`, `STRAY_HEADING`); 17 entries in `scripts/qa/fidelity/known.json` (source faults).
- **A6b-08** (upstream) — a quiet note from `public/index/source_notes.json` under the translation or the purport
  (`lib.ts` `useSourceNote`, `VerseLayers.tsx`); flow `audit-verse-source-notes`.
- **A9b-33** (highlights) — "Highlight paragraph n" beside "Copy link to paragraph" (desktop gutter, phone row).
- **A3b-17** (timeplace-places) — "<verse> through the years" in the hub, by `verseJourneySlug` of the journeys.
- **A1a-22** (reader-books' finding) — the verse page's own phone targets, measured: only inline verse words (width)
  and checkbox inputs inside 44 px labels are smaller. For reader-books / the coordinator to close.

## Requests made by reader-verse — all answered
index-a (A12-03 headwords, A1a-05 label, A10b-29 folding — in `public/index` since 08:05); reader-books (A1a-03,
A1a-05, A1a-23 — done 08:00; the A1a-03 follow-up above is new); language and highlights (A1b-08); upstream (A12-07).

## Files
- Own files as above (`Guarded.tsx` unchanged). Small edits in others' files: `src/lib/refs.ts` (A1a-04, A1a-05),
  `src/features/network/RelatedVerses.tsx` (A1a-12), `scripts/qa/fidelity/known.json` (17 entries, A12-06).
- Added: `scripts/qa/flows/audit-reader-verse.mjs` — 6 flows (verse not found, focus sheet, hub tabs, share fit, source
  notes, compare addresses), picked up by name by `scripts/qa/flows.mjs`.
- Other packages' edits in these files were kept: songs, kg-catalogs, kg-atlas, errors, print, shell-features,
  shared-text, design-css.

## Checks at hand-back (build of 08:18, index of 08:05)
- Type check of the whole tree: 0 errors (08:17).
- Flows: 6/6 pass at 1440; 4/4 on a phone (the two keyboard flows skip there by design).
- Fidelity, `node scripts/qa/fidelity/verses.mjs` (run of 08:28): PASS — 20,301 verse files, 0 differences, 19 known
  source faults.
- Layout shift ≤ 0.001 on 11 verse and compare pages at 1440, 768 and 375 (touch); journey links and figures as above.

## For the coordinator
1. A1a-03: give the `/read` tile layout to reader-books or design-ui (follow-up in the request file).
2. A1b-08: accept the 32 / 36 px bands of a wrapped breadcrumb, or ask design-ui for more space between its rows.
3. A1a-22 (reader-books'): the verse-page part is answered — it can be closed.
4. For design-css: under reduced motion `src/index.css` still runs every transition (0.01 ms), so code that changes a
   style and measures in the same frame reads the old value (the share card overflowed this way); ShareCard opts out
   with `[&_*]:transition-none`. `transition: none` under `prefers-reduced-motion: reduce` would remove the hazard.

## Notes for whoever continues
- `VersePage.tsx` is edited by several packages at once: make small edits.
- Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/reader-verse` — whole-corpus checks `check_wfw.mjs`,
  `render_check.mjs`, `dict_check.mjs`, `labels_check.mjs`; browser probes in `pw2/` (`share*.cjs`, `cls2.cjs`,
  `req.cjs`, `tiles.cjs`, `hit.cjs`, `phone.cjs`); marks scripts in `marks/`. Ports 5306, 5307.

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026)
Scratch `/tmp/claude-0/s/341990495187/scratchpad/b8/`, port 4981, scratch build of the tree of 06:02 UTC. (A1a-03 is
the design builder's in this round — not touched.)

- **A1a-25 → fixed.** "Recite this chapter" (icon link in the chapter page's header actions — one line in reader-books'
  `Chapter.tsx`, flagged in a comment) opens the first verse with `?mode=recite`; `VersePage` takes the mode from the
  address and drops it. In Recitation the sheet offers "Next verse: by hand (→) / after 20 s / 40 s / 1 min": the
  verses advance by themselves at that pace, the pace is kept from verse to verse, the run stops at the chapter's last
  verse and ends on leaving the mode; the arrow keys are left to the select while it has the focus. Flow
  `audit-verse-recite-chapter` (new).
- **A9b-34 → fixed.** Layers menu: switch "Screen readers: skip the Devanāgarī script, read the transliteration"
  (Bengali for CC), `useSkipScript` in `lib.ts` (persisted as `vani-sr-skip-script`, off by default); `VerseLayers`
  puts `aria-hidden` on the script layer when it is on and the transliteration is shown (verse page and chapter page).
  "Script only" is not offered (the transliteration holds the focusable word-for-word buttons). A session with real
  NVDA / VoiceOver users is still worth having (not possible here). Flow `audit-verse-skip-script` (new).

Files: `src/features/reader/VersePage.tsx`, `src/features/reader/lib.ts`, `src/features/reader/VerseLayers.tsx`,
`src/features/reader/Chapter.tsx` (reader-books', one link), `scripts/qa/flows/audit-reader-verse.mjs` (+2 flows).
Checked: both new flows 2× desktop and 2× `--mobile`; regression audit-verse-sheet-focus, audit-verse-hub-tabs pass;
no sideways scroll on the chapter page or the sheet at 375 / 1440 px (screenshots); tsc 0 errors.
