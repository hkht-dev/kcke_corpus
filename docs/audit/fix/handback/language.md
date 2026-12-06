# Hand-back — language (Sanskrit dictionary, word pages, śloka index)

**Running record — in progress (second builder, started 06 Dec 2026 ~05:55 UTC).** The first builder was stopped at
05:36 UTC by a usage limit; its edits are in commit 22a5f58 (shared.tsx, Dictionary.tsx, Slokas.tsx, WordPage.tsx,
scripts/qa/flows/audit-language.mjs, one line each in scripts/qa/flows/language.mjs and
src/features/provenance/OpenData.tsx). This file is kept current: if this builder is stopped too, continue from
"In progress" below.

Owns: `src/features/language/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/language` (check scripts
check.cjs, check_manifest.cjs, check_books.cjs, measure.cjs, targets.cjs, cls.cjs …). Ports 5310 / 5311.

## Findings (5)
| id | status | what |
|---|---|---|
| A1b-04 | fixed (1st builder) | Devanagari in both boxes and on /dictionary/:word read as IAST (readQuery → devanagariToIast) |
| A1b-10 | fixed (1st builder) | letter row is one tab list (roving tabindex, ← → Home End), focus ring on the filter box |
| A1b-12 | partly (1st builder) | letters without entries cannot be opened, no failed request; LEFT: manifest.slokaLetters from index-a |
| A1b-15 | fixed (1st builder) | word page says what each figure counts ("Verses", shares of all verses) |
| A1b-23 | fixed (1st builder) | dictionary button on an English word ends on the lookup by meaning |

## Done by this (second) builder
- **Judged the first builder's unfinished change: sound, kept.** Letter tabs `px-1` (a count of five signs fits the
  44 px tile, the row does not re-flow when counts arrive) and the one-row count/book filter of /slokas with its height
  reserved (R12: toolbars take one row). Measured with cls.cjs (file held back 1.3 s): no shift from either row at
  1360 or 375 px; what moves is only the site footer (shell, finding A4b-01, not mine).
- **Word page ready for index-a's new dictionary (A1b-03, page side)** — WordPage.tsx reads the contract that
  types.ts declares (DictEntry b/u/mn/f, DictWordFile): tiles and chart from `b`; meanings counted in uses when `u`
  ("also 1,470 52%" of 2,829 uses, bar "1,470 of 2,829 uses"; caption "2,829 times in its 2,175 verses"); Meanings
  tile = `mn` ("30 — the 12 most frequent are listed"), last row "Other meanings (18), not listed here"; "60 of 2,175,
  chosen across the books"; button "Show all 2,175 verses" loads `dict/w/<f>.json` on request → all verses book by
  book, 120 per book then "Show the other N verses of <book>" (focus kept: caption, then first verse added). Old data
  (public/index today) unchanged: "Books 1 or more — counted in the 60 verses listed", no button.
  Dictionary.tsx: "+N more" uses `mn`; reverse lookup says "· 1,470 times" for a word counted in uses (else "in N verses").
  Checked: check_new.cjs, 57/57, on port 5311 (my build + index-a's sample output out5b laid over public/index) and
  5310 (data as it is): ca, dharma, kṛṣṇa, dharma-kṣetre, reverse "also", /slokas counts; 0 console errors, 0 failed requests.
- Dictionary: the word cloud is drawn only once the list above it is there (it was pushed down by 0.03 CLS at 1360).
- /slokas passes `counting` while the manifest is on its way (ready for manifest.slokaLetters).

- scripts/qa/flows/audit-language.mjs: 5.1-word-figures follows `u`/`mn`/`b` when present; new flow 5.1-word-all
  (skips while no entry has `f`). Both pass on index-a's sample output (flow runner copy in w5/language/fakeroot,
  whose public/index links dict/ and manifest.json to out5b) and on today's data, desktop and phone.
- Marked: language-x1 (phone targets, 1st builder's work verified), language-x2 (layout shifts), language-x3 (page
  side of A1b-03). Note to index-a: requests/index-a--language--A1b-03.md.
- Flow 5.3-forgiving failed once at /search?q=krsna (search page, not mine): the search answered after 24 s with the
  machine at load 66 on 4 cores; the flow waits 20 s. To be re-run when the load is lower.

## In progress
- Demanding-reader tour of the word pages (keyboard only, 375 px, three themes, every diacritic) → language-x4 …
  - tour.cjs: a word page for every IAST sign (ṝ ḷ ñ ṅ ḍ ṭ ṁ ḥ ṇ ś ṣ ṛ ū ī), apostrophes, spaces, comma, full stop,
    a capital, the '#' words that begin with a quotation mark, asterisks: all open as themselves, 0 errors.
  - language-x4 FIXED and marked: typed exactly, a word did not come first when another headword folds to the same
    letters (nṝṇām → nṛṇām first; dekhi' → dekhi; Viṣṇudāsa → viṣṇudāsa) — 5,197 headwords share their key; and
    /dictionary/<Capitalised> (a name selected in a translation) went to the most frequent look-alike instead of the
    word itself for 3,621 headwords (Ābhāṣata → abhāṣata); an NFD address could open the twin. Dictionary.tsx orders
    the exact-key group by nearness; WordPage.tsx tries the word in small letters first and reads the address as NFC.
    New flow 5.1-word-exact.
  - Keyboard walk of /dictionary/dharma (keys.cjs): 164 stops in <main>, every one with a visible ring (the Save
    button draws its ring on its wrapper); Enter on a verse reference opens the side panel with the focus inside,
    Escape returns it to the reference. Tab walks the virtual lists of /dictionary and /slokas row after row (vlist.cjs).
  - Phone, three themes (shots6, shots5): word page tiles, meanings, verses, not-found card, Devanagari line — no
    overflow, no console error.

  - Longest headwords on a phone (kusumbha-… 130 signs, āgnīdhra-… 83): heading breaks at the hyphens, no overflow.
  - Page test (scripts/qa/smoke.mjs --only /dictionary,/slokas, three themes, desktop and phone): 18/18 on port 5310,
    12/12 on 5311 (new dictionary data).
  - NEXT: request A1b-19 from search (forgiving spellings "Krishna", "shastra" in the dictionary and śloka index boxes,
    with search's `looseKey`) — being built; then the hand-back is finished.

## Requests
- Out: `requests/index-a--language--A1b-12.md` (manifest.slokaLetters) — no answer yet; index-a's private copy
  already has the line (build_index.py:2413 there).
- Out: `requests/index-a--language--A1b-03.md` (page side ready; one line when the run lands) — no answer yet.
- In: `requests/language--reader-verse--A1b-08.md` — answered: both places already done (language-x1), measured again
  (verse reference ≥ 62×44, arrow 44×44, cloud words ≥ 44×44 at 375 px); breadcrumbs are ui.tsx (shell).
- In: `requests/language--search--A1b-19.md` — in progress.
