# Hand-back — talks-ui (talk list, talk page, Q&A page)

**Status: done — follow-up run done 6 Dec 2026, 09:39 UTC (see below); first hand-back 08:02 UTC (second builder, from 05:47 UTC; the first was stopped at 05:36 by a usage
limit).** 19 findings: **18 fixed, 1 deferred** (A9c-13, with a plan). Each is recorded in
`docs/audit/fix/status/talks-ui.jsonl` (the last line of an id counts), with what was done and how it was checked.

Owns `src/features/lectures/**` except `lib.ts` and `Transcript.tsx` (talks-text). Scratch (checks, screenshots, PDFs):
`/tmp/claude-0/s/770239987828/scratchpad/w5/talks-ui` — `build.sh` (build of the tree into `dist`), `shadow.sh` (a
copy of the tree with stand-ins, used while others' half-written exports broke the real build; not needed since the
real build works again at 07:48), checks `atlaslink.cjs`, `qascale2.cjs`, `trunc.cjs`, `reflow.cjs`, `qcard.cjs`, `qatalk.cjs`,
`printcheck.cjs`, `placecheck.cjs`, `cvcheck.cjs`, `longtask.cjs`, `targets.cjs`, …; images and PDFs in `after/`.
Ports 5302 (build of the tree) and 5303 (build of the tree at the start, for before/after) — both stopped.

## Follow-up run — 6 Dec 2026, 08:57–09:39 UTC (scratch `/tmp/claude-0/s/494554464780/scratchpad/b/talks-ui/`)

Asked by the coordinator: (1) the layout shift left on talk pages (kg-panel's note) under 0.01 at 1440 and 375 px;
(2) after A10b-02's decision ("Talks & Letters"), no "Listen" left where nothing plays; (3) A9c-13 if there is time.

**(1) Done.** Measured with `qa/cls.cjs` (Chromium, layout-shift observer, session windows, CDP "fast 4G" 150 ms /
9 Mbit/s and unthrottled; QA server, which sends the indexes uncompressed). Three causes, not one:
- the side column's cards came in one by one — "Same day" (days.json) above "Earlier / later" (lectures.json), and a
  same-day letter's summary when letters.json came (740419_MW_HYDERABAD 0.0136, 760218_MW_MĀYĀPUR 0.0089);
- the transcript was drawn in the fallback faces and re-flowed when the italic serif and the ṁ face arrived — those are
  fetched only once a letter on screen needs them (680521_CONV_BOSTON 0.067 of 0.099);
- the page was drawn 1.5 s after the transcript without the talk index (which on fast 4G comes about 3 s after it), so
  the twin note, the class's verses and the cards came later (680521_CONV_BOSTON 0.030), and the song line
  (`TalkSongs`, purports.json) came after the text on the 46 song-purport talks (690108_CONV_LOS_ANGELES 0.032–0.038).

Fixed in `LecturePage.tsx`: the transcript's faces are asked for (`document.fonts.load`) as the page opens and the text is
drawn once they are in (at most 1.2 s); the page waits for the talk index up to 4 s after the transcript (was 1.5 s) and
for the song table; the side column's cards that need the days or the talks index, with the questions card and the
stage 4 marker under them, come in together once both indexes are in (`sideIn`); a same-day letter holds its summary's two
lines while letters.json loads (6,576 of 6,582 letters have a summary of about 150 letters: always two lines there).
**After (final build), 11 talks × 2 widths, fast 4G and unthrottled: 1440 px 0.0000–0.0001, 375 px 0.0000–0.0004
(all 44 runs under 0.001).** Before (start build kept as `dist0`), the same set: up to 0.099 at 1440 px and 0.038 at 375 px
(the grace path depends on timing, so a second run of the old build gave 0.0323 / 0.0378 at most).
Cost: on a first visit over a slow link the text can come up to ~2 s later (it waits for the index it used to skip);
on a fast link no difference (1.47 vs 1.59 s to the transcript), and every later talk has the index already.
New flow `audit-talk-shift` (in `scripts/qa/flows/audit-talks-ui.mjs`): talks, days, letters and song table held back
1.5 / 2.5 / 4 / 2 s, sum of shifts < 0.01 on a talk with another talk and two letters on its day and on a song-purport
talk — passes desktop (0.0001) and phone (0); fails on the start build (0.0131). Rechecked: audit-talk-questions,
-more, -bar, -unknown, -print-talk-letter, 11.5-talks (7/7 desktop, 5/5 phone); smoke talks, talk, qa, missing-talk
4/4 desktop dark, 16/16 phone light and dark; whole-tree type check 0 errors (09:38).

**(2) Nothing to change.** No page of mine says "Listen", "play" or "hear" (grep over `src/features/lectures`); the talk
page and the sheet name the recording's file in the archive and say the sound is not on this site. A10b-02 re-marked
`fixed` with this note.

**(3) A9c-13 stays deferred** (plan unchanged, below): it needs talks-text's `Transcript.tsx`, and `content-visibility`
changes the very heights this run made steady — it should be built and measured with `audit-talk-shift` beside it.

## Where the first builder stopped (05:36 UTC) and what became of it

It had marked A2a-02, A2a-23, A2a-29, A2a-04, A2a-11 and left in the tree, unmarked: the focus outline of the pill
menus (`controls.ts`, six foreign one-class Edits), the question switch (`QuestionSwitch.tsx`) on /qa and the two
knowledge pages, `/qa?talk=` and `/qa?who=`, the /qa year chips on a phone and `questions.ts`. All of it was sound:
it was finished, checked and marked (A9b-06, A10b-16, A10b-38, A2a-22, A10b-08, A2a-32).

## Findings — what was done, how it was checked

All checks: Playwright (Chromium) on a production build of the tree served by `scripts/qa/serve.mjs`, at 375/768/1440 px
where it matters, often against the build of the start (port 5303) for before/after.

- **A2a-29** fixed — a full load of `/lectures/<id>#S04` with a stored position opens on S04 (was S06, 6 of 6 runs):
  the history entry is marked from an effect (`markShown()`), not during render.
- **A2a-02** fixed — "In verse order" begins Bg. 1.1 and keeps scripture order; talks on no verse come after.
- **A2a-23** fixed — chapter headings in verse order ("Bg. chapter 2 · 92 classes", "Only these").
- **A2a-04** fixed — nothing above the /qa list moves while the year files arrive (CLS 0.0004–0.008, was up to 0.30).
- **A2a-11** fixed — "Skip to the list of talks" first stop of the body; chart, legend and places one Tab stop each.
- **A9b-06** fixed — keyboard focus visible on every pill select menu named (pixel difference, old vs new, 3 themes).
- **A10b-16** fixed — the three question pages tell themselves apart (shared switch; one name for /qa in menu,
  shortcuts, home tile, My Atlas, the atlas button).
- **A2a-06** fixed — an unknown talk: its file is asked for once (`src/lib/data.ts`: no retry on 404); CLS ≈0.
- **A13-11** fixed — the sticky bar stands flush under the header (shown or away), every button inside it to 320 px.
- **A2a-22** fixed — "Questions asked in this talk" card; lazy on a phone, read with the page beside the text.
- **A10b-08** fixed — the card leads to `/qa?talk=<id>` and (since 07:48) to `/knowledge/asked?talk=<id>` "In the
  Question atlas" with the AI notice, under the id the knowledge layer files the recording by (`dupOf`); the switch
  carries the talk between Q&A and the atlas (no year beside it; a recording's second file goes across under the
  first's id); for the 102 of 1,937 talks with Q&A questions that the atlas has none of, the atlas now says "The
  knowledge layer lists no question of this talk" and links Q&A.
- **A13-09, A13-23** fixed — "More about this talk" sheet from anywhere in a long talk (Save, Find, when and where,
  one step to each block; the focus lands on the block under the bar).
- **A12-13** fixed — talk, letter and song pages print their text, not their tools (print media + PDFs).
- **A10b-02** fixed — the recording's file name on the talk page and in the sheet ("the sound itself is not on this
  site"). Left to the owner: the menu group name "Listen & Letters" (see below).
- **A2a-32** fixed — 44 px targets on phones (/qa year chips, the talk page's last small links).
- **A10b-38** fixed — one doorway to the questions: switch + talk card + the person page's link (`/qa?who=`), counts
  agree (Tamāla Kṛṣṇa 1,501 on both after index-b's regeneration of 06:58).
- **A9b-23** fixed (07:52) — with the WCAG text-spacing overrides nothing is cut: the talk page (sticky bar's part
  menu gives way; 0 controls cut at 375 and 320 px), and home-journeys-network's pages on my request (`trunc.cjs`:
  /journeys, /people/network, /constellation, / all 0 → 0).
- **A9c-13** deferred — measured: `content-visibility:auto` on the parts cuts the longest task of a 36-part talk from
  1.9–3.2 s to 1.1–2.0 s, but alone it breaks the part menu's smooth jumps (part 10 landed 2,115 px off). Plan in the
  status line: talks-text gives each section an estimated intrinsic size from its word count; talks-ui makes `jump()`
  and `restore()` re-apply after the parts render, as the arrival already does; then Ctrl+F and print must be checked.

Behaviour tests: `scripts/qa/flows/audit-talks-ui.mjs`, 8 flows, 9 since the follow-up run with audit-talk-shift (audit-talk-questions, audit-talk-atlas,
audit-qa-place-person, audit-talk-more, audit-talk-bar, audit-talk-unknown, audit-talks-list-ways,
audit-print-talk-letter) — 8/8 pass on the build of 07:48 and again on the final build of 07:59 (with 4.2-qa and
14.10-asked: 10/10). The existing flows of my rows and of the pages I touched — 11.5-talks, 3.2-lens, 3.4-place, 4.2-qa,
11.5-back-to-list-place, 11.5-verse-to-talk-segment, 11.5-shell-back-after-reload-verse/-list, 14.10-asked,
14.9-notice, audit-people-asked, audit-lectures-facet-label — 12/12 pass (build of 07:48). Smoke
(`scripts/qa/smoke.mjs --only talks,talk,qa,missing-talk,kg-asked,place,person`): 7/7 desktop dark and 14/14 phone
light and dark. Type check of the whole tree: 0 errors (07:59). /qa reading size rechecked in the browser at 08:00:
question 17 → 25.5 px, answer 16 → 24 px with `--reading-scale` 1 → 1.5.

## Built for other builders' requests (in my files)

- `/qa?place=<slug>` (place chip, "Open the place", search placeholder and tally name the place) and the place page's
  "Questions asked here" — timeplace-places A3b-18.
- The talks list narrowed to one occasion offers its guided journey ("…, a guided journey →", or the journeys in parts
  of whole years for morning walks and room conversations) — timeplace-places A3b-17 (home-journeys-network made
  `/journeys#occasion` scroll to the gallery).
- "Search the words of these talks" → `/search?kind=Talk&collection=…&category=…&place=…` — search A4a-36.
- /qa question and answer follow the reading size (`calc(… * var(--reading-scale, 1))`) — songs A9a-06.
- The talk header and the sheet show the place as the talk's file gives it, with the index's name in brackets where it
  is another name ("Hawaii (Honolulu)": 154 talks; 14 that differ only by diacritics keep the index's spelling) —
  index-b A12-12 (`placeLabel` in `LecturePage.tsx`; lists and filters unchanged).
- The transcript column is the shared `.measure` (41rem): about 66 characters a line, was 71–74 — sem A9d-09.

## Foreign files touched (small exact Edits only)

- `src/lib/data.ts` (shared) — `once404`: a 404 is not retried (A2a-06).
- `src/features/kg/asked/AskedPage.tsx` (kg-catalogs) — the question switch under the head (A10b-16), `talk:
  filters.talk` in its carry, and the empty state for `?talk=` alone (`talkAlone`, A10b-08); one-class focus Edit
  (A9b-06).
- `src/features/kg/catalogs/QuestionsPage.tsx` (kg-catalogs) — the question switch in the hero (A10b-16).
- `src/features/letters/LetterPage.tsx` (letters-people), `src/features/songs/SongPage.tsx` (songs) — `no-print` on
  tools, rail and navigation (A12-13).
- `src/features/timeplace/PlacePage.tsx` (timeplace-places) — "Questions asked here" → `/qa?place=` (A3b-18).
- `src/features/journeys/definitions.ts` (home-journeys-network) — `export const OCCASIONS` (A3b-17; they kept it).
- One-class focus Edits (A9b-06): `src/components/BookmarkButton.tsx`, `src/features/kg/atlas/GalaxyPage.tsx`,
  `src/features/letters/LettersExplorer.tsx`, `src/features/letters/PersonPage.tsx`, `src/features/pipeline/embeds.tsx`,
  `src/features/songs/SongsLibrary.tsx`.
- The name of /qa (A10b-16): `src/components/shell/nav.ts`, `src/features/shell/Shortcuts.tsx`,
  `src/features/home/Home.tsx`, `src/features/me/store.ts` (not a gate file).

Others' edits in my files, kept: talks-text's word shares and the rail's segment labels (`LecturePage.tsx`), songs'
`<TalkSongs>` under the twin note (A7a-18), the sticky bar's `top-[var(--header-h,3.5rem)]`, the /qa placeholder.

## Requests written (all answered)

- `requests/kg-catalogs--talks-ui--A10b-08.md` — `/knowledge/asked?talk=`: built 07:35; I added the carry, the link and
  the empty state (07:48). Left to them if they like: the chip of a talk without atlas rows shows the bare id.
- `requests/home-journeys-network--talks-ui--A3b-17.md` — `/journeys#occasion` scrolls to the gallery: built 07:18.
- `requests/home-journeys-network--talks-ui--A9b-23.md` — texts cut with text spacing: done 07:38, rechecked 07:50.
- `requests/talks-text--talks-ui--A12-13.md` — the segment copy button plain on paper: done 07:32.

## Requests answered

(Follow-up run, 09:39 UTC: no new request to talks-ui; all eight in `requests/talks-ui--*` answered.)

index-b A12-12 (06:54), sem A9d-09 (06:58), timeplace-places A3b-17 (06:57) and A3b-18 (07:28), songs A9a-06 (07:28,
rechecked 07:55), search A4a-36 (07:28), letters-people A10b-06 (a note, nothing asked) and A10b-07 (built by the first
builder: `/qa?who=<slug>`).

## For the coordinator / the owner

- A10b-02: decided and applied ("Talks & Letters", shell-header); nothing left in talks-ui.
- Release note: talk pages no longer move while they load (side column, faces, index, song line); on a slow first visit
  the transcript may appear up to ~2 s later than before.
- A9c-13 needs talks-text and talks-ui together (plan above); it is a performance upgrade, not a fault.

## Not checked

- Safari and Firefox; real phones and screen readers (keyboard and accessibility-tree checks only, in Chromium).
- Ctrl+F through a long talk (relevant once A9c-13 is built).
- The 102 talks with Q&A questions but no atlas row: checked on one (`690412_CONV_NEW_YORK`) and by the data, not each.
- The locked site (`--signin`): all checks ran on QA builds served without the lock.

## What should be built next

1. A9c-13 as planned (estimated part heights from word counts + jumps that re-apply after rendering).
2. The atlas chip of a talk with no atlas row could show the talk's title from `lectures.json` (kg-catalogs).
3. A lookup of a morning walk's or room conversation's journey part by year, so the talks list can link the exact part
   rather than the gallery (option 2 of A3b-17, not built).
4. /qa "Asked by" still groups the askers by spelling: 33 people stand under two or three spellings with one `whoSlug`
   ("Puṣṭa Kṛṣṇa" 562, "Pusta Kṛṣṇa" 15 …; index-b's note in `requests/index-b--letters-people--A10b-07.md`).
   `?who=<slug>` already takes every spelling; the chips could be keyed by the slug where there is one — or index-b's
   generator writes one `who` per `whoSlug` (listed by index-b for its next run), which settles it at the root.

## Partly-done pass (third account, from 2026-12-07T05:57Z)

Requests of kg-generator `talks-ui--kg-generator--A10b-36.md` and `kg-catalogs--kg-generator--A10e-03.md` (parts 1 and 3),
done in one pass for talks-ui, reader-books and kg-catalogs; both findings (kg-generator's) marked **fixed**. Answers in the
request files.

- **A10b-36 — open at the sentence:** `?mark=<words>` with `#S07` (talk) / `#S03` (prose chapter): the words are looked for
  inside the segment / from the passage on (`findPassage` in `src/features/lectures/find.ts`, the find's folding), painted
  with the find's soft tint and brought into view; not found → as before. Files: `src/features/lectures/find.ts`,
  `src/features/lectures/LecturePage.tsx` (talks-ui), `src/features/reader/Prose.tsx` (reader-books, `usePlace` / `goTo`).
  Foreign, small: `src/features/kg/panel/kgview.ts` (`passageHref` gains `words`; new `passageOn`, `withMark`),
  `src/features/kg/panel/sections.tsx` (one argument), `src/features/kg/atlas/shared.tsx` (`passageLink` → `passageOn`).
- **A10e-03 — catalogue ids:** `src/features/kg/catalogs/lib.ts` (`Row.hid`, `isPicked`, `unitOfId`, encoded `itemHref`),
  `Explorer.tsx` (pick by either key; "This entry is no longer in the catalogue"), `parts.tsx` (`Save` reads the old key;
  `RestsOn` — the words of the source, `SpotlightOpen`), `InstructionsPage.tsx` (`RestsOn` in the rows).
- **Tests:** new `scripts/qa/flows/audit-kg-passage.mjs` — `audit-talk-mark`, `audit-chapter-mark`, `audit-catalog-pick`:
  pass twice at desktop and twice `--mobile` (scratch build, port 4991). Also pass: audit-kg-source-words, audit-prose-place,
  14.5-catalogue, 14.5-catalogues, 14.4-concept, 14.7-review, audit-talk-questions, audit-talk-bar, audit-talk-shift.
  Probes: 40 random talk passages 39 → (after the speaker-label fix) the miss is handled; 40 random chapter passages 40/40;
  screenshots of the cards and the notice at 1280 and 375 px, no overflow, no console errors. `npx tsc --noEmit -p .`: 0.
- **Not checked:** browsers without the Highlight API (the selection stands in; not run); Safari; a talk with "his words
  only" on at arrival (off by default on a fresh page). The mark stays painted until find is opened or the page is left (it
  is not cleared when the reader scrolls on). `gone.json` (A10e-04) not used; `pr`/`tier`/`more` on entries not shown.
- **Data runs:** none needed (the digest already carries ids and passages).
