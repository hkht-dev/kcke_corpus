# Vāṇī Atlas — status report

**As of 6 December 2026, 01:58 UTC** (first written 22:45; updated at each release). What is done, what is not, and what can be done next — measured against the
original ten-section feature list and everything added since. Details per feature: `docs/FEATURE_TRACKER.md`.
How to continue the work: `HANDOFF.md`. This report is rewritten at the end of every working session.

Marks: ✅ built and verified in a real browser on the real data · 🟡 built, verification incomplete (the tracker row
says what was and was not checked) · 🔨 being built now · ⏸ on hold (reason given) · ⏳ waiting for someone.

## 1. In one minute

- **Live and locked.** <https://vani-atlas.lovable.app>, fourteenth release, published 01:58 UTC. A visitor who is not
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
  6,582 letters (44 not yet extracted upstream); songs have no stage 4 upstream.
- **What "partly verified" means:** in every release each address of the smoke list loads without errors in a real
  browser, in dark at desktop width (82 addresses in releases 11–14; the review ran them in three themes at desktop and
  phone width: 491 of 492 loads passed), and since 23:31 a second suite **uses** the features the way a reader would:
  49 click-through tests over 48 tracker rows (🧪 in the tracker), all passing, and part of every release since release 9.
  The audit build widens both for the next release: 129 addresses over every route pattern, 189 flows over 69 rows,
  the reading pages and lists also in light and sepia at both widths, and the flows at phone width (tracker 17.1, 17.9).
  Still not covered by any automatic test: the 3D globe, constellation and concept galaxy (pictures), offline
  reading, Safari/Firefox and real phones, and the site as a signed-in reader sees it on the live service.
- **Finished since the first version of this report** (live in release 8): the reading pages (design review done:
  steadier fonts, about 1,090 more scripture references open the verse, print, phone targets) and **Themes over time**
  (`/knowledge/time`, new), with the Question atlas checked figure by figure against the data.
- **Being worked on now:** the audit build (since 04:34 UTC on 6 Dec): about forty builders correct the findings of
  the independent end-to-end review, one work package each (`docs/audit/fix/`, HANDOFF §6); what of it is live is in
  HANDOFF §5. Finished before it (all live by release 14, 01:58 UTC): **search by meaning** (`/meaning`, release 11; "Close in meaning" on every reading
  page since release 13); talk and letter pages that no longer move while they load (layout shift 0.59–0.93 → 0.000,
  release 12); the speed work — the first search (0.6–0.9 s instead of 3–5 s), a sign-in page without the application
  behind it, a lighter home page, and a time lens that counts like the lists (releases 8–12).
- **Needs the owner:** a true content lock (the repository is public), the first readers and further
  administrators, and the other decisions in §6 (what each one blocks and what follows on the day).

## 2. The original list, idea by idea

| # | Idea | State | What is missing or next |
|---|---|---|---|
| 1.1 | Layered verse page (Devanagari, IAST, word-for-word, translation, purport) | 🟡 | Bengali script font (21:19). Checked 23:05 on a production build in three themes and two widths: keys, focus mode, print (3 pages instead of 6), no reflow when fonts arrive within 2.5 s. Next: the same on the live site signed in; a font for ṁ/Ṁ/ṅ. |
| 1.2 | Living word-for-word (tap a word: meaning and every other verse) | 🟡 | Split sandhi for the last 4 % of words; page through all verses of a word. |
| 1.3 | Jump anywhere (⌘K: `bg 2.13`, a name, a date) | 🟡 | Commands above "See all results"; natural-language dates later. |
| 1.4 | Chapter as one scroll with a minimap, position remembered | 🟡 | Keep the position in the account across devices. |
| 1.5 | Shareable verse cards and "copy with citation" | 🟡 | Re-check on a phone. |
| 1.6 | Light, dark, sepia; font size; keyboard | 🟡 | One pass in Safari and Firefox. |
| 1.7 | Keyboard shortcuts with a help overlay (added) | 🟡 | Test key by key; a footer link to the overlay. |
| 2.1 | Verse hub: every talk, letter and chapter that quotes the verse | 🟡 | Show the quoting sentence inline; rank by how central the verse is. |
| 2.2 | Side-by-side lectures on the same verse | 🟡 | Take "class on this verse" from the index instead of guessing. |
| 2.3 | Context drawer for any quoted verse | 🟡 | About 1,090 more references open it since release 8 (5,404 in purports and prose); mouse, Enter, Space and Esc checked. Next: talk transcripts (about 6,263 forms; with the talks builder). |
| 2.4 | Constellation view around a verse, person or place | 🟡 | Being reworked (design review: weakest page group); merge the two views. |
| 2.5 | Citation flows | 🟡 | Filter by year or place; drill into the talks behind a flow. |
| 2.6 | Often quoted together (added) | 🟡 | Spot-check each book. |
| 3.1 | Master timeline 1947–1977 | 🟡 | Zoom only with Ctrl/⌘ + wheel; keyboard focus for the dots. |
| 3.2 | Drag a period to filter the whole site (time lens) | 🟡 | Since release 12 the lens counts like the lists (each recording once; month- or year-dated items in every period that touches them) and no longer wraps or jumps on phones. Next: a phone layout for its year buttons; lens presets for known tours. |
| 3.3 | 3D globe, travels month by month | 🟡 | A device without WebGL; travel arcs in real order. |
| 3.4 | City pages | 🟡 | Photos and temple history if such data appears. |
| 3.5 | A day in the life | 🟡 | Bookmark button. |
| 3.6 | On this day | 🟡 | — |
| 4.1 | Person pages (letters + conversations in one timeline) | 🟡 | Alias table for spiritual vs. legal names. |
| 4.2 | Questions people asked Śrīla Prabhupāda | 🟡 | Now also the **Question atlas** (16,901 questions by year, kind and asker; live since 22:21; every figure checked against the data at 23:15). Group similar questions. |
| 4.3 | Correspondence network | 🟡 | Count every recipient of a shared letter (undercount today). |
| 5.1 | Sanskrit dictionary from all word-for-word pairs | 🟡 | English → Sanskrit reverse index; lemma grouping. |
| 5.2 | Śloka index by first line | 🟡 | Skip "uvāca" lines; search any pāda. |
| 5.3 | Forgiving search (`krsna` = `kṛṣṇa`, Devanagari input) | 🟡 | Re-test with the faster search (live since release 9). |
| 6.1 | Instant search with filters | 🟡 | First search fixed (live since release 9): first results in ≈ 0.6–0.9 s on a calm machine, `?kind=` links 0.8–1.4 s (it was 3–6 s); counts no longer show whole-archive numbers while loading. Next: a place filter; measure signed in on the live site. |
| 6.2 | Serendipity (verse of the day, surprise me) | 🟡 | "Because you read…" later. |
| 6.3 | Guided journeys (71 journeys) | 🟡 | Walk one end to end on a phone. |
| 6.4 | **Search by meaning** | 🟡 | **Built (release 11; on talks and letters since release 13).** Runs in the reader's browser with a model trained on the corpus (no outside service). Measured: the right passage in the top 10 for 38.6 % of 3,464 questions vs 36.8 % for word search; thoughts in other words 21.3 vs 18.5; letters are better served by word search (said on the page). "Close in meaning" on every reading page. Next: a map of the corpus by meaning; a link from word search. |
| 7.1 | Corpus atlas | ✅ | Add songs and the knowledge layer to the picture. |
| 7.2 | Verse heat grids | 🟡 | Keyboard access; split by who quoted. |
| 7.3 | Trends | ✅ | Topic trends, and since release 8 **Themes over time** (`/knowledge/time`): subjects and concepts that rose and fell, divided by what each year holds. |
| 7.4 | Sanskrit words picture (added) | 🟡 | Light and sepia by eye. |
| 7.5 | Explore hub and corpus pulse (added) | ✅ | — |
| 8.1 | Reading-time tracking (active time only) | 🟡 | Test the cut-offs. |
| 8.2 | Private dashboard — **My Atlas** | 🟡 🔨 | New year calendar and time-by-section bars live; being finished. |
| 8.3 | Carry-over between device and account | 🟡 | One full test with one account on two devices. |
| 8.4 | Reading progress, bookmarks, notes, continue reading | 🟡 | Export to PDF; study groups later. |
| 8.5 | Highlights and notes (added) | 🟡 | Test on a phone; keyboard route for the toolbar. |
| 9.1 | Provenance (authority, original JSON, checksum, source commit) | 🟡 | "Report an issue with this text". |
| 9.2 | Sync history ("What's new") | 🟡 | Needs the scheduled sync on GitHub (owner decision 4). |
| 9.3 | Permanent citation links | 🟡 | "Cite this" in academic formats. |
| 9.4 | Open data | 🟡 | Decide what open data means for a locked site. |
| 9.5 | Embeddable widgets | ⏸ | Built, on hold: an embed would show text outside the lock (owner decision 7). |
| 10.1 | Phone-first, installable, offline reading | 🟡 | Offline reading under the lock fixed (21:05). Test on a real Android phone and iPhone. |
| 10.2 | Fast on slow connections | 🟡 | The sign-in page no longer downloads the application (since release 8; from outside: 40 scripts ≈ 250 KiB, 7 fonts ≈ 343 KiB). The home page fetches 29 KiB of data at first instead of 626 (release 12). Left: fonts, framer-motion in the main chunk, the full Supabase client on the sign-in page (≈ 57 KiB; a gate-file decision). |
| 10.3 | Accessible | 🟡 | An automated audit on every address, a keyboard-only walk, a screen reader. |
| 10.4 | Link previews | ⏸ | On hold: would reveal content of a locked site (owner decision 7). |
| 10.5 | Search-engine pages | ⏸ | Built (31,475 pre-rendered pages), on hold for the same reason. |

## 3. Added beyond the list

| Area | State | Notes |
|---|---|---|
| Songs (1,566; 93 authors; 26 songbooks; sing-along mode) | 🟡 | No knowledge layer (none exists upstream); translations are marked "translator unnamed, reference only" (owner decision 6). |
| Knowledge layer: hub, concept galaxy (4,000 concepts), concept and subject pages, six catalogues, unit view, panel on reading pages | 🟡 | On the real digest (102,170 concepts, 342,883 claims, 308,060 questions answered …); always labelled "AI-extracted, pending review". Finished against the design review (23:41, release 9); the panel no longer pushes the page. |
| Question atlas (`/knowledge/asked`) | 🟡 | Live since 22:21; about 115 scripted checks and every figure matched against the data (23:15); phone targets, cut-off names and the Back position fixed (release 8). |
| Themes over time (`/knowledge/time`) | 🟡 | New in release 8: what each year holds, subject areas rising / steady / fading, concepts that rose and fell, compare up to five concepts. 34 scripted checks in three themes and two widths. |
| Stage 3 ↔ stage 4 coverage for every file ("Extraction coverage") | ✅ data · ✅ pages | The owner's request: every text shows whether its knowledge file exists and links to it, with summary statistics per collection. Since release 9 the marker is one quiet line from the real index ("Knowledge file: extracted · 21 concepts · File and status →"), and every number on the coverage pages was checked against the tables. |
| Talks, letters, books library, home page, About | 🟡 | Talks, letters, people, time and place, journeys, explore and My Atlas finished against the design review (23:37, release 9); talk transcripts open the verses they quote. The home page is being lightened (speed builder, step 2). |
| Access lock: sign-in (Google, e-mail link), approval, administrators' page, server lock | ✅ lock · 🟡 flows | The lock is verified from outside after every release. Not yet tried live: a second person waiting/approved/blocked; e-mail sign-in. |
| Design system and written design rules | 🟡 | Rules adopted after a full review (`docs/DESIGN_RULES.md`); being applied page by page. |
| Release tooling, lock test suites, operations scripts | ✅ | In the repository; used for every release since release 7 (ten releases so far); since release 9 it also runs the behaviour tests. |
| Hand-over records (`HANDOFF.md`, `CLAUDE.md`, this report) | ✅ | A new session continues from the repository alone. |

## 4. The last wave of builders (22:20 – 00:45 UTC): all finished

| Builder | Delivers |
|---|---|
| Search by meaning | **Finished 00:10, live in release 11.** `/meaning`; "Close in meaning" on verse pages and prose chapters, and on talks and letters since release 13; data for a map of the corpus by meaning (no map page yet) |
| Themes over time | **Finished 23:15, live in release 8.** `/knowledge/time`; checks of the Question atlas |
| Speed | **Finished 00:20; step 2 live in release 12** (time lens counts and phone layout, a lighter home page, songs pages on the shared parts, 44 px tabs and buttons). **Step 1 handed back 23:50** (first search 0.6–0.9 s; a sign-in page without the application; ṁ/Ṁ/ṅ faces; 44 px touch areas on phones — live in progress since releases 8–9, confirmed in release 10) |
| Reading pages | **Finished 23:05, live in release 8.** The design review's reader findings; smooth long chapters; no reflow when fonts arrive |
| Knowledge and coverage | **Finished 23:41, live in release 9.** The one-line stage 4 marker; the names "Extraction coverage" and "Review status"; the review's knowledge findings |
| Talks, time and place, My Atlas | **Finished 23:37, live in release 9.** My Atlas, the globe and the constellation; the review's findings for talks, letters, people, time, place, explore. Resumed 23:43 for the layout shifts while talks and letters load: **finished 00:45, live in release 12** (0.59–0.93 → 0.000 on every talk and letter measured; `/qa` at 1440 px left) |
| Behaviour tests (started 22:45) | **Finished 23:31; a stage of every release since release 9.** 48 click-through tests over 47 tracker rows, all passing (49 over 48 since search by meaning, release 11) |

Each result was released and published as soon as it passed the release tests: releases 8–13, 23:17 – 01:01 UTC.
What each builder left open is listed in `HANDOFF.md` §7 (items 8–9) and in the tracker rows it names.

## 5. What can be done next (recommendations, in order)

1. ~~A click-through test of every feature, inside every release.~~ **Done 23:31**: 48 flows over 47 tracker rows (49 over 48 since release 11),
   all passing, a stage of every release (`scripts/qa/flows.mjs`; tracker 17.9). Next for it: a flow for the knowledge
   panel, and a phone run in every release (`FLOWS_MOBILE=1`).
2. ~~Finish what is in flight (§4) and publish it.~~ **Done 00:45–01:01** (releases 9–13). Next, the small open ends
   the builders left (`HANDOFF.md` §7 items 8–9): `/qa` still moves while it loads at desktop width; phone layouts
   for the time lens year grid and the song toolbar; 44 px chips; a map of the corpus by meaning (its data exists).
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
   recordings; count every recipient of shared letters; a manual alias table for names.
8. **Per-page titles on the hosting** (each address gets its own title in the first response, not only after the app
   starts).
9. **Operations:** a `main` branch and the read token for the scheduled sync (owner decision 4), so new source content
   arrives without a session running; later a GitHub workflow that runs the release tests on every push.
10. **Audio**, if recordings can be provided: the talks are transcripts today; synchronised audio would be the
    single biggest addition to the reading experience.

## 6. Decisions for the owner

1. **True content lock**: make `hkht-dev/kcke_corpus` private again and add a read-only `GITHUB_DATA_TOKEN` in
   Lovable. Until then every file can be read on GitHub, whatever the site shows.
2. Who else becomes an administrator, and who are the first readers to approve?
3. Sign-in: Google only, or e-mail links as well?
4. A `main` branch and the `SOURCE_REPO_TOKEN` secret for the scheduled sync.
5. May approved readers see the AI-extracted layer as it is, labelled "pending review"?
6. Song translations (translator unnamed): show with that label, or hide?
7. Embeds, link previews, search-engine pages: drop them, or allow a small public surface (e.g. a verse of the day)?
8. ~~What the sign-in page shows everyone~~ — decided (6 Dec): nothing about the inside (release 14). Still open:
   Lovable's badge (since release 14 it covers the e-mail button only on short phones — 15 px at 360×640, clear at 375×667, 390×844 and 412×915; removable only with a paid plan); Lovable's visitor
   statistics.
9. A custom domain. 10. Long-term data hosting (6 GB on GitHub, or a bucket/CDN). 11. Lovable plan.

## 7. How this report was made

From the release logs and outside checks of this session (all quoted in `HANDOFF.md` §11 and the tracker), the data
validators (`scripts/kg/validate_kg.py --full`, `scripts/verify_mirror.py`), the builders' final reports and the
tracker rows that quote them, and screenshots of the release build taken by the coordinator (Question atlas at 1440
and 375 px, My Atlas, globe, knowledge hub, concept galaxy, coverage page, talks list, Q&A page, home, a CC verse with
Bengali script, a Bhagavad-gītā verse at 375 px). Where a builder had not reported, the report says so.
