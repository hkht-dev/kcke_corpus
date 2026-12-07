# Vāṇī Atlas — status report

**As of 7 December 2026, 05:39 UTC** (first written 22:45; updated at each release; what the audit build of 6 Dec has
changed since 04:34 is added with its own times). What is done, what is not, and what can be done next — measured against the
original ten-section feature list and everything added since. Details per feature: `docs/FEATURE_TRACKER.md`.
How to continue the work: `HANDOFF.md`. This report is rewritten at the end of every working session.

Marks: ✅ built and verified in a real browser on the real data · 🟡 built, verification incomplete (the tracker row
says what was and was not checked) · 🔨 being built now · ⏸ on hold (reason given) · ⏳ waiting for someone.

## 1. In one minute

- **Live and locked.** <https://vani-atlas.lovable.app>, sixteenth release, published 05:39 UTC. A visitor who is not
  approved sees only the sign-in page; the server refuses every data file without an access pass. Checked from
  outside after the publish, by plain requests and in a real browser at desktop and phone width.
- **The sign-in page shows nothing about the inside** (owner's decision, release 14): the name, "A private library ·
  by invitation", the sign-in card and "How you get in". The page title, link-preview text and install manifest say
  only "Vāṇī Atlas — A private library, by invitation."; the figures are shown to members on the home page.
- **The original list: 44 ideas, and 5 added beside them (1.7, 2.6, 7.4, 7.5, 8.5) — 49 rows in §2.** 46 are built
  (3 fully verified ✅, 43 built and partly verified 🟡) — the last one,
  search by meaning, since release 11 — and 3 are on hold because the site is locked (embeddable widgets, link previews,
  search-engine pages). Nothing on the list is untouched.
- **Beyond the list** (59 more tracker rows, sections 11–17): songs (1,566), the AI-extracted knowledge layer (hub, concept galaxy,
  concept and subject pages, six catalogues, Question atlas, the knowledge view of any text, the panel on reading
  pages), stage 3 ↔ stage 4 coverage for every file, the access lock with an administrators' page, a design system
  with written rules, and release tooling that tests the lock before anything is published.
- **The data is complete and verified**: 32,705 stage 3 files unchanged; 50,933 stage 4 files byte-identical to the
  source; 31,095 of 32,705 texts (95.1 %) have their stage 4 file — every verse, talk and book chapter; 6,538 of
  6,582 letters (the source added the last 44 at 04:43 on 6 Dec); songs have no
  stage 4 upstream yet (specified there: `HANDOFF.md` §7 item 5). **In the tree for release 15, not yet released**
  (the coordinator's data run, part 1, saved as `fa88b43`): the 44 letters are mirrored — 50,977 stage 4 files,
  31,139 of 32,705 texts (95.2 %) covered, every letter among them; the knowledge digest rebuilt (31,541 files,
  validator passed at 08:15); 1,405,238 references checked, none broken (08:22); the search index (52,624 records)
  and the meaning index rebuilt in part 2 (`71a4525`; every generated step fresh at 08:29); and the five fidelity checks pass —
  every verse, talk, letter, book section and song drawn by the site's own code says word for word what its source
  file says (tracker 17.7).
- **What "partly verified" means:** in every release each address of the smoke list loads without errors in a real
  browser, in dark at desktop width (82 addresses in releases 11–14; the review ran them in three themes at desktop and
  phone width: 491 of 492 loads passed), and since 23:31 a second suite **uses** the features the way a reader would:
  49 click-through tests over 48 tracker rows (🧪 in the tracker), all passing, and part of every release since release 9.
  The audit build widens both for the next release: 129 addresses over every route pattern, 281 flows over 77 rows
  (08:53),
  the reading pages and lists also in light and sepia at both widths, and the flows at phone width (tracker 17.1, 17.9).
  Still not covered by any automatic test: the 3D globe, constellation and concept galaxy (pictures), offline
  reading, Safari/Firefox and real phones, and the site as a signed-in reader sees it on the live service.
- **Finished since the first version of this report** (live in release 8): the reading pages (design review done:
  steadier fonts, about 1,090 more scripture references open the verse, print, phone targets) and **Themes over time**
  (`/knowledge/time`, new), with the Question atlas checked figure by figure against the data.
- **Being worked on now:** the audit build (since 04:34 UTC on 6 Dec): about forty builders correct the findings of
  the independent end-to-end review, one work package each (`docs/audit/fix/`, HANDOFF §6); what of it is live is in
  HANDOFF §5. By 08:53, 33 of 43 packages had handed back (the other ten, this record's among them, were still at work); what they built stands in the tracker rows as "in the tree, not yet
  released" (release 15, the first audit batch, is being prepared) — among it: songs that say which stanzas show Śrīla
  Prabhupāda's translation, talk pages drawn word for word from the transcript, with the speakers as the transcript marks them, eighteen
  pieces by other writers no longer shown as his words, a map by meaning, a stay-by-stay globe, and many fixes for
  phones and keyboards. Finished before it (all live by release 14, 01:58 UTC): **search by meaning** (`/meaning`, release 11; "Close in meaning" on every reading
  page since release 13); talk and letter pages that no longer move while they load (layout shift 0.59–0.93 → 0.000,
  release 12); the speed work — the first search (0.6–0.9 s instead of 3–5 s), a sign-in page without the application
  behind it, a lighter home page, and a time lens that counts like the lists (releases 8–12).
- **Needs the owner:** a true content lock (the repository is public), the first readers and further
  administrators, and the other decisions in §6 (what each one blocks and what follows on the day).

## 2. The original list, idea by idea

| # | Idea | State | What is missing or next |
|---|---|---|---|
| 1.1 | Layered verse page (Devanagari, IAST, word-for-word, translation, purport) | 🟡 | Bengali script font (21:19). Checked 23:05 on a production build in three themes and two widths: keys, focus mode, print, no reflow when fonts arrive. In the tree, not yet released (audit build, reader-verse): "Verse not found" for a cut address, "Invocation" for every verse 0, modal focus and recitation sheets, the word-for-word exactly as the file has it (all 20,301 files checked by program), quiet notes on 60 verses whose source file is faulty. Next: the same on the live site signed in; "Recite the chapter". |
| 1.2 | Living word-for-word (tap a word: meaning and every other verse) | 🟡 | Split sandhi for the last 1.4 % of words (3,404 of 242,778); page through all verses of a word. |
| 1.3 | Jump anywhere (⌘K: `bg 2.13`, a name, a date) | 🟡 | In the tree, not yet released: every menu section and Explore view, commands (Surprise me, time lens, zen mode, reading size, themes), holy places before people, a Close button on phones. Natural-language dates later. |
| 1.4 | Chapter as one scroll with a minimap, position remembered | 🟡 | Keep the position in the account across devices. |
| 1.5 | Shareable verse cards and "copy with citation" | 🟡 | Re-check on a phone. In the tree: the card fits the longest translation in every shape (cut at a sentence, with the reference), the shared dialog, no doubled quotation marks. Re-check on a phone. |
| 1.6 | Light, dark, sepia; font size; keyboard | 🟡 | One pass in Safari and Firefox. |
| 1.7 | Keyboard shortcuts with a help overlay (added) | 🟡 | In the tree, not yet released: a switch for single-key shortcuts (WCAG 2.1.4), the keys of each page under "On this page", the focus moved to the new heading after a link. Next: a link to the list on phones. |
| 2.1 | Verse hub: every talk, letter and chapter that quotes the verse | 🟡 | Show the quoting sentence inline; rank by how central the verse is. In the tree: one count with names ("Cited in 621 places (858 passages)" for Bg. 2.13; references written in the transcripts now counted: 50,365 citing entries), the tab and year kept in the address, "Sung in". |
| 2.2 | Side-by-side lectures on the same verse | 🟡 | Take "class on this verse" from the index instead of guessing. In the tree: compare finds its verse as the verse page does, prints without controls, and opens from ticked talks in the hub. |
| 2.3 | Context drawer for any quoted verse | 🟡 | About 1,090 more references open it since release 8 (5,404 in purports and prose); mouse, Enter, Space and Esc checked; talk transcripts open the verses they quote too (release 9). |
| 2.4 | Constellation view around a verse, person or place | 🟡 | One view since 22:13 on 5 Dec (the Explore address leads to it). Next: keyboard access to the nodes. |
| 2.5 | Citation flows | 🟡 | Filter by year or place; drill into the talks behind a flow. |
| 2.6 | Often quoted together (added) | 🟡 | Spot-check each book. |
| 3.1 | Master timeline 1947–1977 | 🟡 | Keyboard focus for the dots. In the tree, not yet released: one keyboard control (arrows, [ ], Enter), touch at 375 and 768 px, linear year bars, month- and year-dated records named and linked. Next: lighter data files for it (A9c-08). |
| 3.2 | Drag a period to filter the whole site (time lens) | 🟡 | Since releases 11–12 the lens counts like the lists (each recording once; month- or year-dated items in every period that touches them) and no longer wraps or jumps on phones. Next: a phone layout for its year buttons; lens presets for known tours. In the tree: the panel keeps the stored period, From / To dates, two taps make a span, "Choose a stay" (370 stays), a page per period (`/period/…`), and the lens in a link ("Copy link with this period", `?lens=`). Next: Back undoing a change of period. |
| 3.3 | 3D globe, travels month by month | 🟡 | In the tree, not yet released: speed, a camera that follows, and the journey stay by stay in true order with its address (`?stay=`); the globe's script 708 KB gzip instead of 967. Later: day-level scrubbing. |
| 3.4 | City pages | 🟡 | In the tree: the twelve entries that name only a country, state or district are listed without a point (100 of 112 on the map); filter, sort and grouping by country in the address; the twelve largest places lead to their guided journey. Photos and temple history if such data appears. |
| 3.5 | A day in the life | 🟡 | In the tree, not yet released: 14 Nov 1977 bounds every sentence; a recording without transcript is never "He spoke"; the stay decides the place; key dates, questions of the day, people of the day and a bookmark. Not built: a share card (owner rule), the morning note (owner). |
| 3.6 | On this day | 🟡 | In the tree: a year calendar and a short reading for the day. |
| 4.1 | Person pages (letters + conversations in one timeline) | 🟡 | Alias table for spiritual vs. legal names. In the tree: 2,308 person pages (role words and misspellings are no person; the letters naming each person equal the page — 0 of 2,308 differ); talks per person counted as recordings. Next: the alias table; the owner decides whether a letter page may say where it was sent. |
| 4.2 | Questions people asked Śrīla Prabhupāda | 🟡 | Now also the **Question atlas** (16,901 questions by year, kind and asker; live since 22:21; every figure checked against the data at 23:15; 16,885 in the digest rebuilt for release 15, each saying whose wording it is). In the tree: one switch over the three question lists; a talk page and a person page lead to their questions. Group similar questions. |
| 4.3 | Correspondence network | 🟡 | The network and the person pages count every recipient of a shared letter; the letters list and its recipient filter still know only the first in release 14 (row 11.6) — in the tree they know every recipient, and the network keeps its view in the address and lists all its people for the keyboard. Later: reply chains. |
| 5.1 | Sanskrit dictionary from all word-for-word pairs | 🟡 | English → Sanskrit reverse index; lemma grouping. |
| 5.2 | Śloka index by first line | 🟡 | Skip "uvāca" lines; search any pāda. |
| 5.3 | Forgiving search (`krsna` = `kṛṣṇa`, Devanagari input) | 🟡 | Re-test with the faster search (live since release 9). |
| 6.1 | Instant search with filters | 🟡 | First search fixed (live since release 9): first results in ≈ 0.6–0.9 s on a calm machine. In the tree, not yet released: the page counts from its own record table (a talk is one result), place and lens filters, "Exact words · Both · Close in meaning" in one box, a result opens at the sentence; the index rebuilt for release 15 (52,624 records, 08:19). Next: measure signed in on the live site. |
| 6.2 | Serendipity (verse of the day, surprise me) | 🟡 | "Because you read…" later. |
| 6.3 | Guided journeys (70 journeys) | 🟡 | Release 14 counts the second file of a recording as a separate talk (412 stops); in the tree every journey holds a recording once, and the place journeys are named "Śrīla Prabhupāda in …". Walk one end to end on a phone. |
| 6.4 | **Search by meaning** | 🟡 | **Built (release 11; on talks and letters since release 13).** Runs in the reader's browser with a model trained on the corpus (no outside service). Measured: the right passage in the top 10 for 38.6 % of 3,464 questions vs 36.8 % for word search; thoughts in other words 21.3 vs 18.5; letters are better served by word search (said on the page). "Close in meaning" on every reading page. In the tree, not yet released: "Map by meaning" (`/meaning/map`), "No close passage" when nothing holds half the thought, one continuous excerpt, a result that opens at its passage and marks it, the index loaded at the first keystroke. Next: meaning inside the main search. |
| 7.1 | Corpus atlas | ✅ | Add songs and the knowledge layer to the picture. |
| 7.2 | Verse heat grids | 🟡 | Keyboard access; split by who quoted. |
| 7.3 | Trends | ✅ | Topic trends, and since release 8 **Themes over time** (`/knowledge/time`): subjects and concepts that rose and fell, divided by what each year holds. |
| 7.4 | Sanskrit words picture (added) | 🟡 | Light and sepia by eye. |
| 7.5 | Explore hub and corpus pulse (added) | ✅ | — |
| 8.1 | Reading-time tracking (active time only) | 🟡 | The cut-offs are tested in every release (flow `8.1-time`). In the tree, not yet released: two windows count once, the day turns at midnight, a text counts after ten seconds of attention, songs and knowledge pages count (the account keeps them once the owner applies `docs/owner/0005_lock_rules.sql` section 3). |
| 8.2 | Private dashboard — **My Atlas** | 🟡 | Year calendar and time-by-section bars live (release 9). Not checked: signed-in sync. |
| 8.3 | Carry-over between device and account | 🟡 | One full test with one account on two devices. |
| 8.4 | Reading progress, bookmarks, notes, continue reading | 🟡 | Export to PDF; study groups later. |
| 8.5 | Highlights and notes (added) | 🟡 | Test on a phone; keyboard route for the toolbar. |
| 9.1 | Provenance (authority, original JSON, checksum, source commit) | 🟡 | "Report an issue with this text". In the tree: every figure on About, What's new, the source browser and Data files drawn from the data and tested; the source browser refuses unsafe addresses. Needs the owner: where "report a difference" goes. |
| 9.2 | Sync history ("What's new") | 🟡 | Needs the scheduled sync on GitHub (owner decision 4). In the tree: the sync guard (`scripts/changelog.py check`, a release stage) and one record of both mirrors; a record of every changed path per sync (`public/index/changes/`). Still needs the scheduled sync on GitHub (owner decision 4). |
| 9.3 | Permanent citation links | 🟡 | "Cite this" in academic formats. |
| 9.4 | Open data | 🟡 | Decide what open data means for a locked site. In the tree: every family of files on disk has its card (tested against the disk). |
| 9.5 | Embeddable widgets | ⏸ | Built, on hold: an embed would show text outside the lock (owner decision 7). |
| 10.1 | Phone-first, installable, offline reading | 🟡 | Offline reading under the lock fixed (21:05). Test on a real Android phone and iPhone. |
| 10.2 | Fast on slow connections | 🟡 | The sign-in page no longer downloads the application (since release 8; from outside: 40 scripts ≈ 250 KiB, 7 fonts ≈ 343 KiB). The home page fetches 29 KiB of data at first instead of 626 (release 11). Left: fonts, framer-motion in the main chunk, the full Supabase client on the sign-in page (≈ 57 KiB; a gate-file decision). In the tree: the IAST letters in one small file per face (builder: 166 KB less on a cold reading page). |
| 10.3 | Accessible | 🟡 | An automated audit on every address, a keyboard-only walk, a screen reader. In the tree: focus never hidden under the header or the tab bar, selected options marked by more than colour (also in forced colours), links in sentences underlined, an accessibility check (`scripts/qa/a11y.mjs`). Still: a screen reader. |
| 10.4 | Link previews | ⏸ | On hold: would reveal content of a locked site (owner decision 7). |
| 10.5 | Search-engine pages | ⏸ | Built (31,475 pre-rendered pages), on hold for the same reason. |

## 3. Added beyond the list

| Area | State | Notes |
|---|---|---|
| Songs (1,566; 93 authors; 26 songbooks; sing-along mode) | 🟡 | No knowledge layer yet (none upstream; the source has specified one for songs — HANDOFF §7); since the audit build also pages per rāga and mood. Translations are marked "translator unnamed, reference only" (owner decision 6). In release 14 some stanzas show Śrīla Prabhupāda's translation of the verse they render under that label; in the tree, not yet released, the page says so — 916 stanzas in 55 songs (counted with the page's own code) — and the song files' own English stays "translator unnamed" (tracker 13.4). |
| Knowledge layer: hub, concept galaxy (4,000 concepts), concept and subject pages, six catalogues, unit view, panel on reading pages | 🟡 | On the real digest (102,170 concepts, 342,883 claims, 308,060 questions answered …); always labelled "AI-extracted, pending review". Finished against the design review (23:41, release 9); the panel no longer pushes the page. Rebuilt in the tree for release 15 (08:11; 102,272 concepts, 343,071 claims): 96.1 % of statements carry the passage they rest on; quotation marks only around words that stand in the source; "Śrīla Prabhupāda" in the extraction's own texts; a concept search that knows everyday spellings; 31,541 files, 398.9 MiB on disk (240.7 in release 14) — tracker 14.1. |
| Question atlas (`/knowledge/asked`) | 🟡 | Live since 22:21; about 115 scripted checks and every figure matched against the data (23:15); phone targets, cut-off names and the Back position fixed (release 8). |
| Themes over time (`/knowledge/time`) | 🟡 | New in release 8: what each year holds, subject areas rising / steady / fading, concepts that rose and fell, compare up to five concepts. 34 scripted checks in three themes and two widths. |
| Stage 3 ↔ stage 4 coverage for every file ("Extraction coverage") | ✅ data · ✅ pages | The owner's request: every text shows whether its knowledge file exists and links to it, with summary statistics per collection. Since release 9 the marker is one quiet line from the real index ("Knowledge file: extracted · 21 concepts · File and status →"), and every number on the coverage pages was checked against the tables. |
| Talks, letters, books library, home page, About | 🟡 | Talks, letters, people, time and place, journeys, explore and My Atlas finished against the design review (23:37, release 9); talk transcripts open the verses they quote. The home page was lightened: 29 KiB of data at first load instead of 626 (speed builder, step 2; release 11). |
| Access lock: sign-in (Google, e-mail link), approval, administrators' page, server lock | ✅ lock · 🟡 flows | The lock is verified from outside after every release. Not yet tried live: a second person waiting/approved/blocked; e-mail sign-in. In the tree, not yet released (lock-server): the server check fails closed, takes the pass from header or cookie, limits refused sign-ins, and gives a data address opened by a person a short refusal page; the server suite has 188 checks (56 before). Prepared for the owner to apply: database rules `docs/owner/0005_lock_rules.sql` (tested: 119 checks; without it 61 faults). |
| Design system and written design rules | 🟡 | Rules adopted after a full review (`docs/DESIGN_RULES.md`); being applied page by page. In the tree: the shell (Back returns to the row left, one tab lit per page, menu name = heading, 44 px frame on phones, the reading mode that hides header and tab bar), global styles (no smooth window scroll, focus not hidden, a control colour of 3:1, underlined links in sentences, a smaller diacritics font), and design-rule, accessibility and speed checks with baselines that may only go down. |
| Release tooling, lock test suites, operations scripts | ✅ | In the repository; used for every release since release 7; since release 9 it also runs the behaviour tests. The audit build adds the release stages sync guard, data verify, links, fidelity and database rules; a shallow-clone guard; `release.json` per run; a stricter `verify_live.sh` and a live watch on GitHub every two hours (not yet run). |
| Hand-over records (`HANDOFF.md`, `CLAUDE.md`, this report) | 🟡 | Written so that a new session continues from the repository alone; not yet proven by any session but the one that wrote them (tracker 17.8 has the test that would prove it). |

## 4. The last wave of builders (22:20 – 00:45 UTC): all finished

| Builder | Delivers |
|---|---|
| Search by meaning | **Finished 00:10, live in release 11.** `/meaning`; "Close in meaning" on verse pages and prose chapters, and on talks and letters since release 13; data for a map of the corpus by meaning (no map page yet) |
| Themes over time | **Finished 23:15, live in release 8.** `/knowledge/time`; checks of the Question atlas |
| Speed | **Finished 00:20; step 2 live in releases 11–12** (a savepoint gave release 11 the lighter home page, the songs pages on the shared parts, the 44 px tabs and buttons and most of the time lens work; release 12 the rest of the time lens). **Step 1 handed back 23:50** (first search 0.6–0.9 s; a sign-in page without the application; ṁ/Ṁ/ṅ faces; 44 px touch areas on phones — live in progress since releases 8–9, confirmed in release 10) |
| Reading pages | **Finished 23:05, live in release 8.** The design review's reader findings; smooth long chapters; no reflow when fonts arrive |
| Knowledge and coverage | **Finished 23:41, live in release 9.** The one-line stage 4 marker; the names "Extraction coverage" and "Review status"; the review's knowledge findings |
| Talks, time and place, My Atlas | **Finished 23:37, live in release 9.** My Atlas, the globe and the constellation; the review's findings for talks, letters, people, time, place, explore. Resumed 23:43 for the layout shifts while talks and letters load: **finished 00:45, live in release 12** (0.59–0.93 → 0.000 on every talk and letter measured; `/qa` at 1440 px left) |
| Behaviour tests (started 22:45) | **Finished 23:31; a stage of every release since release 9.** 48 click-through tests over 47 tracker rows, all passing (49 over 48 since search by meaning, release 11) |

Each result was released and published as soon as it passed the release tests: releases 8–13, 23:17 – 01:01 UTC.
What each builder left open is listed in `HANDOFF.md` §7 (items 8–9) and in the tracker rows it names.

## 5. What can be done next (recommendations, in order)

1. ~~A click-through test of every feature, inside every release.~~ **Done 23:31**: 48 flows over 47 tracker rows (49 over 48 since release 11),
   all passing, a stage of every release (`scripts/qa/flows.mjs`; tracker 17.9). The flow for the knowledge panel
   (`14.8-panel`) and a phone run in every release are in the audit build.
2. ~~Finish what is in flight (§4) and publish it.~~ **Done 00:45–01:01** (releases 9–13). Next, the small open ends
   the builders left (`HANDOFF.md` §7 items 8–9): `/qa` still moves while it loads at desktop width; phone layouts
   for the time lens year grid and the song toolbar; 44 px chips (the song toolbar and the mood chips are 44 px in the
   audit build); a map of the corpus by meaning (its data exists). In the tree, not yet released: `/qa` no longer
   moves while it loads, and the map by meaning is built (`/meaning/map`).
3. **Prove the lock with real people** (with the owner): approve a second reader; try an e-mail sign-in link; block
   and restore someone; open the site on a real iPhone and Android phone and in Safari and Firefox.
4. **A reviewer's tool for the knowledge layer.** Everything from stage 4 is "pending review". A simple page where
   senior devotees approve, correct or reject extracted items (stored in the existing database) would let the layer
   graduate from "AI-extracted" to "reviewed", item by item — and answers owner decision 5 in practice.
5. **Questions → passages.** Combine the Question atlas, the "questions answered" catalogue and search by meaning
   into one "ask" box that returns the passages where Śrīla Prabhupāda answered something similar — always his own
   words, never generated text.
6. **Reading continuity.** Position, progress and notes follow the reader to every device; "continue reading" on
   the sign-in-complete screen; reading plans with a gentle daily reminder (for approved readers).
7. **Data quality:** show partly dated items with their year or month instead of "undated"; mark duplicate
   recordings; every recipient of shared letters in the letters list too (the network and person pages count them
   already); a manual alias table for names. Bring in the 44 letter extractions the source added at 04:43 on 6 Dec. (In the tree
   for release 15: every recipient in the letters list, and the 44 letter extractions mirrored.)
8. **Per-page titles on the hosting** (each address gets its own title in the first response, not only after the app
   starts).
9. **Operations:** the read token, the branch and the schedule switch for the scheduled sync (owner decision 4), so
   new source content arrives without a session running; later a GitHub workflow that runs the release tests on every push.
10. **Audio**, if recordings can be provided: the talks are transcripts today; synchronised audio would be the
    single biggest addition to the reading experience.

## 6. Decisions for the owner

The same numbers as `HANDOFF.md` §8 and the tracker's "Open decisions" (details there). For each: what it holds up
today, what stays in place until it is decided, and what happens on the day.

| # | Decision | Holds up today | Until decided | On the day | To undo |
|---|---|---|---|---|---|
| 1 | **True content lock**: repository private + read-only `GITHUB_DATA_TOKEN` | the texts are private only on the site: every file can be read on GitHub (tracker 16.5) | the repository stays public | the owner, in this order (`docs/LOVABLE_SUPABASE.md` §6): token with read access to this repository only → Lovable secret `GITHUB_DATA_TOKEN`, re-publish → `/admin/access` says "Server lock on" → make the repository private → check that raw GitHub addresses answer 404 and the site still reads. Never rehearsed | make the repository public again (the token may stay) |
| 2 | Further administrators; the first readers | the waiting, approval and blocking screens have never been seen working with a second real person (17.5) | the owner is the only reader and administrator | the person signs in, the owner approves at `/admin/access` | block at `/admin/access` |
| 3 | Google only, or e-mail links too | the e-mail link is untried with a real account | both are offered | Google only: a change to the sign-in page (gate files; both lock suites) and a release | release again |
| 4 | The scheduled sync: secret, branch, switch | new source content arrives only when a person syncs (the 44 letter extractions of 04:43 are waiting) | schedule off (`SYNC_SCHEDULE` unset); sync by hand (`scripts/ops/sync_source.sh` or Actions → Run workflow) | secret `SOURCE_REPO_TOKEN`; the branch the robot commits to (a new `main` also needs `DEFAULT_BRANCH` in the data proxy and a release); variable `SYNC_SCHEDULE=on` | unset the variable |
| 5 | The AI-extracted layer for approved readers | — | shown, always labelled "AI-extracted, pending review" | hiding it or limiting it to reviewers is a code change and a release | release again |
| 6 | Song translations (translator unnamed) | — | shown with the source's label ("translator unnamed, reference only") | hiding them is a code change and a release | release again |
| 7 | Embeds, link previews, search-engine pages | tracker 9.5, 10.4, 10.5 on hold | off on the locked site (since the audit build no embed is offered) | drop the code, or build a small public surface (e.g. a verse of the day) | — |
| 8 | Lovable's badge and visitor statistics (the sign-in page itself was decided: nothing about the inside, release 14) | the badge covers the e-mail button on short phones (15 px at 360×640) | both stay | the badge goes only with a paid plan (with 11) | — |
| 9 | A custom domain | — | `vani-atlas.lovable.app` | Lovable's domain settings and DNS; then the checks from outside on the new address | keep the old address |
| 10 | Long-term data hosting | risk: GitHub limits file requests (12.7) | the site reads its data from GitHub through the proxy | copy the data to a bucket or CDN, set `DATA_ORIGIN`, release | unset `DATA_ORIGIN` |
| 11 | Lovable plan | agent credits, database-tool limits, the badge | free plan | upgrade in Lovable | — |
| 12 | Notes beside texts whose source file is faulty — *decided by the coordinator (6 Dec), reversible* | — | 61 quiet "Source file:" notes; the texts never changed | the owner sends `docs/UPSTREAM_REPORT.md` to the source team | empty every `note` in `scripts/overrides/source_errata.json`, rebuild the index |
| 13 | Letters and the people named in them (draft, nothing decided), incl. whether a letter page may show where the letter was sent (town and country only?) | the towns on the place pages and the globe (planned, not built) | as today; nothing of the address is shown | per `docs/LETTERS_AND_PEOPLE.md` | — |
| 14 | What the sync's privacy check accepts | — | two known cases accepted (`scripts/privacy_allow.json`); anything new stops the unattended sync | confirm, or ask the source team to remove both | edit the file |
| 15 | A morning note by e-mail ("on this day") | — | not built | a server function behind the lock, the readers' addresses kept for it, a mail service key added in Lovable | — |
| 16 | A test runner and a lint step | unit tests, the hooks lint rule (A11-07, A11-22) | none in `package.json` | add them as development dependencies; a step in `.github/workflows/app-checks.yml` | remove them |
| 17 | Back-ups | — | the database's back-up in Lovable Cloud is not visible from here; app and data in git; releases recorded in `releases/<n>.json` from the next release | the owner checks or sets back-ups in Lovable | — |
| 18 | The corpus of pastimes and memoirs being prepared upstream (books by other authors, many in copyright) | — | nothing arrives unseen: the sync stops on a new top folder | list the folder, build a separate, labelled collection | remove it from the list |
| 19 | **GitHub's default branch** → `claude/compassionate-bohr-3mtvzb` (the one branch since 7 Dec; HANDOFF §8 item 25) | the three old branches cannot be deleted while one of them is the default | GitHub's settings still name `claude/kind-dirac-nvp8a3` (a session may not change repository settings) | the owner: GitHub → Settings → Branches → default branch; then a session deletes the three old branches | switch back |
| 20 | E-mail sign-in links: CAPTCHA, or links only for existing accounts (A8a-09) | anyone can make the site send a sign-in mail to any address | links for any address; approval still decides who gets in | (a) a CAPTCHA in Supabase Auth, or (b) links only for existing accounts — (b) also stops pre-approved people who never signed in from using a link (`docs/OWNER_STEPS_LOCK_SERVER.md` §4) | the same setting |
| 21 | Checks only the owner can make (A8a-04) | sign-in has never been tried in Firefox or Safari, nor with a real Google or e-mail-link account behind the live lock | the lock suites run in Chromium with a mock login | `scripts/ops/edge_check.js` signed in on the live site; a real sign-in of each kind; Firefox and Safari | — |
| 22 | A "shared computer" checkbox at sign-in (A14-18) | — | the sign-in page's privacy note says to sign out on a shared computer | build it only if wanted: on Lovable the session lives in its generated client, so a per-tab sign-in is not reliable | — |
| 23 | Who approves concept merges and spellings of the knowledge layer (A5a-09, A5a-10) | 2 concept-merge groups wait (`scripts/overrides/`) | nothing merged; every name as the data has it | name a reviewer; their approval goes in `scripts/overrides/` and the next data run applies it | remove the entry |
| 24 | The songs source layer upstream (HANDOFF §8 item 26) | — | not mirrored; the sync stops on new top folders | decide with item 18 | — |

## 7. How this report was made

From the release logs and outside checks of this session (all quoted in `HANDOFF.md` §11 and the tracker), the data
validators (`scripts/kg/validate_kg.py --full`, `scripts/verify_mirror.py`), the builders' final reports and the
tracker rows that quote them, and screenshots of the release build taken by the coordinator (Question atlas at 1440
and 375 px, My Atlas, globe, knowledge hub, concept galaxy, coverage page, talks list, Q&A page, home, a CC verse with
Bengali script, a Bhagavad-gītā verse at 375 px). Where a builder had not reported, the report says so.
