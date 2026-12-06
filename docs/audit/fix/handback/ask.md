# Hand-back — package ask (roadmap U3: the Ask page)

**State: done, handed back 6 Dec 2026, 09:06 UTC** (second builder, from 08:49 UTC; the first, 08:06–08:25 UTC in
another account's session, wrote `src/features/ask/{answer,question,similar,handoff}.ts` and no page). The package has
no findings; it builds roadmap item U3. S below = `/tmp/claude-0/s/494554464780/scratchpad/b/ask` (scratch folder).

## What is built

`/ask` — "Ask" (menu Explore, after "Search by meaning"; h1 = menu label). A question in the reader's own words; the
answer is only Śrīla Prabhupāda's own words, never a written, generated or summed-up answer, and nothing from the
AI-extracted knowledge layer (so no `<KgNotice/>` is needed on the page):

- **From his books / From his talks / From his letters** — three groups, up to 3 passages each at first, "Show more"
  adds 3 (at most 9). Each passage is an excerpt of the text exactly as written (the closest sentence marked, the
  sentences around it), with its title, place and date; the link opens the text at that sentence (`?hl=`, sem's
  arrival marker). "Has 2 of your 3 words: …" under each.
- **Questions people asked him** — up to 3 questions from the Q&A index of the talks (`public/index/qa/*`, the files of
  the `/qa` page: the transcript's words), "Asked by Hari-śauri in Bhubaneswar on 31 January 1977", the start of his
  reply, "His answer in the talk →" opening the talk at the reply. `public/kg/asked/` is **not** used on purpose: its
  answers are AI-extracted claims and some of its questions are the extraction's summary (`w: 0`), so they must not
  be shown as his words or as the asker's.
- Matching: the meaning engine of `/meaning` (src/features/sem/engine.ts, four fifths words and roots, one fifth
  related words), searched per group; a passage is shown only when **the excerpt shown** holds at least half of the
  question's weight (COVER_FLOOR 0.5) — not merely the text it is cut from. A question is matched in both spellings of
  a name (krishna / kṛṣṇa), Devanagari is read as IAST. His names and "say" are set aside and the page says so.
- States: "Ask about something" for a question that only names him or only has question words ("What does Śrīla
  Prabhupāda say?"); "These words are too common / not in the texts"; "Nothing close was found" (with links to word
  search and search by meaning) when no passage and no question holds half; a failed file is said per group.
- **Privacy:** the question is held in page memory only: not in the address (so not in the history nor in the
  "continue reading" note, which keeps addresses), not in storage, not sent. Requests are the shared index files
  (postings shards chosen by number), the Q&A year files and the texts shown. Checked by the flow: no request carries
  the question, the address stays `/ask`. Pagefind is not called: the engine's lexical half already ranks by the
  words, and Pagefind's excerpts are not speaker-aware (they would show other speakers' words from talks and books).

### Only his words — rules added in `src/features/ask/his.ts` (counted over the whole collection)

The source files carry his code (P0…) on every letter and on whole books, also where the text shows another writer:

- **Letters** (6,582 checked by program, `S/tools/guard_check.mts`): 32 left out whole — 31 written by his
  secretaries or other disciples and approved or seen by him ("Your servant, Brahmānanda Swami, Personal Secretary ·
  Approved: ACBS", "Seen: ACBS", "Secretary to Srila Prabhupada", memos to all centres), 1 written to him
  (LTR_19770313_SRILA_PRABHUPADA_001); 11 have a
  paragraph or postscript left out (a secretary's PS such as Kīrtanānanda's "assisting His Divine Grace personally",
  "Srila Prabhupada has become very disturbed …", "[PAGE MISSING]"). The rule errs on the safe side: 4–5 letters lose a
  paragraph of his own where he speaks of his spiritual master as "Srila Prabhupada … wants/said". List: run the
  script. **Upstream:** these 32 letters carry P0D; the `upstream` builder may add them to docs/UPSTREAM_REPORT.md.
- **Prose books** (402 chapters): in the three books that are conversations (SSR 9 chapters, PQPA 8, LCFL 16 —
  found by ≥ 2 paragraphs under his mark), only what stands under "Śrīla Prabhupāda:" (Bob, Dr. Singh, reporters,
  Śyāmasundara [secretary] … left out; checked that no other speaker's mark remains); in every book, a paragraph that
  speaks of him in the third person (editors' introductions, "Śrīla Prabhupāda is accompanied by …") and headings are
  left out. His share kept: SSR 60 %, PQPA 73 %, LCFL 77 %, every other book 95–100 %. The 18 pieces by others of
  `books.json` `by` (A10e-01) stay out as the first builder made them.
- Talks: only his turns (`hisTurns`, parseTalk — the first builder's work, unchanged). Verses: only P0 files.

## How it was checked

- Production build in S/dist, served on 5520, Chromium:
  - `S/tools/probe.cjs` — 8 questions (suffering, mind, death, meat, holy name, householder, moon, …): every group
    filled, each passage his, links carry `hl=`, 0 console errors, ~1 s per question after the index loads.
  - `S/tools/more.cjs` — two questions in quick succession (only the second answered), "Show more" in each group
    (3 → 6), Clear (focus back in the box), an example question, a Devanagari question (कृष्ण भक्ति → kṛṣṇa, bhakti).
  - `S/tools/shots.cjs` — 1440 and 375 px, dark / light / sepia, before and after a question: nothing sticks out,
    0 console errors (screenshots in S/shots).
- Flow `scripts/qa/flows/audit-ask.mjs` (`audit-ask-answer`, `audit-ask-empty`, row 6.4): passed twice at desktop and
  twice with `--mobile`, 0 flaky (S/flows-d1, -d2, -m1, -m2).
- Smoke: `/ask` and `/meaning` 12/12 desktop in three themes; `/ask` 6/6 phone in three themes.
- `npx tsc --noEmit -p .`: 0 errors at 09:06.

## Files

- New (mine): `src/features/ask/AskPage.tsx`, `routes.tsx`, `his.ts`, `scripts/qa/flows/audit-ask.mjs`.
- Changed (mine): `answer.ts` (his-words rules for letters and books, excerpt-level floor, "asking" empty state),
  `question.ts` (typed spelling of each word, ASKING_WORDS), `similar.ts` (questions of fewer than 5 words left out —
  echoes such as "Jumping on the moon?"; a wrong comment).
- **Foreign files, one-line flagged edits:** `src/components/Site.tsx` (the import of `ask` routes, and `...ask` in the
  page list — the routes live there, not in `src/App.tsx`); `src/components/shell/nav.ts` (the menu entry);
  `scripts/qa/smoke.mjs` (`semData && ["/ask", "ask"]`).
- No generator, generated data, mirror or `package.json` touched. No request written; none addressed to `ask`.

## Not checked

- A locked build with a signed-in reader (the page makes only the usual data requests, all behind the pass).
- Firefox / WebKit; a screen reader (the summary is announced through an `aria-live` line).
- Speed budget: `/ask` has no row in `scripts/qa/budgets.json`; opening it fetches only the page code; the first
  question fetches the meaning index (~3 MB gzip, once per visit) and all Q&A year files (~1.8 MB gzip).

## For the coordinator / next

- Release note: "Ask (`/ask`): a question answered only with Śrīla Prabhupāda's own passages — from his books, talks
  and letters — and with questions people put to him; nothing is written for you; the question is not stored."
- Tracker: a row for Ask (U3) under section 6 (the flow uses row 6.4 meanwhile); add `/ask` to budgets.json.
- `src/features/ask/handoff.ts` (`passQuestion`) is ready for the ⌘K palette (shell): pass the typed text and
  navigate to `/ask` — the page asks it at once, without putting it in the address. Not wired (palette not mine).
- A reviewed list of the 32 letters (and any further secretary letters) in `scripts/overrides/` read by the
  generators would make the rule exact; the upstream report should name them.
