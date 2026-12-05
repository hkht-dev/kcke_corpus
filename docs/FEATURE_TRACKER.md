# Vāṇī Atlas — feature tracker

This file tracks every idea proposed for the site, where it lives in the code, how far it is implemented, and what
could be improved next. It is updated whenever work lands. The single rule behind all of it: **stage 3 files are never
altered** — the site reads an untouched mirror (`public/corpus/stage3/`) and everything else is generated beside it.

**Last updated:** 2026-12-05 (build day 1, work in progress)

## Status legend

| Mark | Meaning |
|---|---|
| ✅ | Built **and verified** in a real browser |
| 🟡 | Built, not yet verified end to end |
| 🔨 | Being built right now |
| ⏳ | Queued (waiting for a dependency or a free builder) |
| 🔭 | Planned for later (reason given) |

"Where" gives the route a reader visits and the folder a developer opens.

---

## 1. The reading experience

| # | Idea (as proposed) | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 1.1 | **Layered verse page** — Devanagari, IAST, word-for-word, translation and purport, each switchable. Modes: study, focus (text only), recitation (ślokas only, large type). | `/verse/:id` · `src/features/reader/` | 🔨 | Builder running | Per-layer font choice; side-by-side Devanagari/IAST; audio recitation when recordings are available |
| 1.2 | **Living word-for-word** — hover or tap a Sanskrit word to see its meaning and every other verse where it appears. | `/verse/:id` → `/dictionary/:word` | 🔨 | Hover highlight + meaning popover + link to the word page (which lists the other verses) | Show the other verses inside the popover itself; grammatical notes from stage 4 Sanskrit terms |
| 1.3 | **Jump anywhere** — press a key, type `bg 2.13`, `sb 1.2.6`, a recipient's name or a date. | ⌘K / `/` anywhere · `src/components/CommandPalette.tsx` | 🔨 | Reference parsing, dates, people/places/books lookup, live full-text results, recent items | Voice input; natural-language dates ("spring 1969") |
| 1.4 | **Chapter as one scroll** — minimap of verses at the side, position remembered. | `/read/:book/:chapter` | 🔨 | Builder running | Continuous scroll across chapter boundaries |
| 1.5 | **Shareable verse cards** — image for any verse or purport paragraph, plus "copy with citation". | Verse page share dialog; text-selection toolbar on every page · `src/features/highlights/` | 🔨 | Verse card (reader) + card for any selected passage (selection toolbar) + copy with citation | Card templates per festival/occasion; per-item preview images generated on the server |
| 1.6 | **Comfort** — light, dark and sepia themes, adjustable font size, full keyboard navigation. | Header theme switcher · `src/features/shell/Shortcuts.tsx` · `src/index.css` | 🔨 | Three themes and reading size exist; global shortcuts + `?` help overlay and the refined colour system are being built | Dyslexia-friendly font option; line-height and column-width controls; high-contrast theme |

## 2. Everything connected

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 2.1 | **Verse hub** — each verse lists every lecture, conversation, letter and book chapter that quotes it, linking to the exact segment. | `/verse/:id` (section "Where this verse is discussed") · index `public/index/xref/` | 🔨 | Cross-reference index (talks by segment, letters, books, other purports) + hub UI | Show the quoting sentence inline; rank by how central the verse is to the talk |
| 2.2 | **Side-by-side lectures** — the same verse as spoken on in two places/years, in columns. | `/compare/:verseId` | 🔨 | Builder running | Synchronised scrolling by topic; three-way compare on wide screens |
| 2.3 | **Context drawer** — click a quoted verse anywhere and it opens in a side panel. | Everywhere · `src/components/VerseDrawer.tsx` | 🔨 | Citations in all texts are auto-linked; drawer being built | Pin several verses; drawer history |
| 2.4 | **Constellation view** — an interactive graph around any verse, person or place; each click re-centres it. | `/constellation/:kind/:id` · `src/features/network/` and `/explore/constellation` · `src/features/explore/` | 🔨 | Verse-centred graph (explore) + universal graph for verse / person / place / talk / letter (network) | Merge the two views; saved trails; share a trail as a link |
| 2.5 | **Citation flows** — which scriptures are quoted in which kinds of talks. | `/explore/flows` | 🔨 | Sankey diagram from `stats.flows` | Filter by year or place; drill from a flow into the talks behind it |
| 2.6 | **Often quoted together** (added) — verses that are cited side by side. | Verse page · `scripts/build_graph.py` → `public/index/related/` | 🔨 | Co-citation scoring + "Often quoted together" block | Use stage 4 relations for meaning-based relatedness |

## 3. Time and place

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 3.1 | **Master timeline, 1947–1977** — zoomable, separate lanes for letters, classes, morning walks and conversations. | `/timeline` · `src/features/timeplace/` | 🔨 | Builder running | Annotations for major events; export a period as a reading list |
| 3.2 | **Dragging across a period filters the whole site.** | Header "time lens" chip · `src/features/shell/TimeLens.tsx` · store `useTimeLens` | 🔨 | Global lens store exists; chip and histogram brush being built; explorers get wired to it after their builders finish | Lens presets for known tours; show the lens on the globe |
| 3.3 | **3D globe** — travels animated month by month; click a city to see what happened there. | `/globe` | 🔨 | Builder running | Flight-path arcs by actual travel order; day-level scrubbing |
| 3.4 | **City pages** — e.g. Hyderabad with its talks and letters. | `/places/:slug`, `/places` | 🔨 | Builder running | Photos and temple history when such data exists |
| 3.5 | **A day in the life** — the morning walk, class, conversations and letters of any date. | `/day/:date` | 🔨 | Builder running | Hour-by-hour ordering when timestamps become available |
| 3.6 | **On this day** — the home page changes daily. | `/today` + home page block | 🔨 | Builder running | Daily e-mail / push notification |

## 4. People

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 4.1 | **Person pages** — letters to a disciple merged with the conversations they spoke in, in date order. | `/people/:slug`, `/people` · `src/features/letters/` | 🔨 | People index (recipients + speakers merged by name) + pages | Manual alias table for spiritual names vs. legal names; short biographies |
| 4.2 | **Questions people asked Prabhupāda** — every audience question and its answer, browsable and searchable. | `/qa` · `src/features/lectures/` · index `public/index/qa/` | 🔨 | Q&A extraction from speaker turns + browser | Group similar questions; link to stage 4 "questions answered" |
| 4.3 | **Correspondence network** — who was written to, when, and how often. | `/people/network` · `src/features/network/` | 🔨 | People graph (shared conversations) + recipients × years chart | Reply chains once `is_reply_to` is resolved upstream |

## 5. Language

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 5.1 | **Sanskrit dictionary** — from all word-for-word pairs across 20,301 verses. | `/dictionary`, `/dictionary/:word` · `src/features/language/` | 🔨 | Builder running | Lemma grouping (inflected forms under one headword) using stage 4 base forms |
| 5.2 | **Śloka index** — find a verse by its first line. | `/slokas` | 🔨 | Builder running | Search any pāda, not only the first line |
| 5.3 | **Forgiving search** — `krsna` finds `kṛṣṇa`; Devanagari input works too. | Search, palette, dictionary | 🔨 | Diacritic folding in the full-text index and in every filter box | **Devanagari input → IAST** transliteration is not built yet (⏳ follow-up) |

## 6. Search and discovery

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 6.1 | **Instant search** — results as you type, filters for collection, book, year, place and type. | `/search` · `scripts/build_search.mjs` → `public/pagefind/` | 🔨 | Static full-text index over verses, letters, chapters and talks (by segment) | Place filter; phrase search hints; songs and knowledge layer in the index |
| 6.2 | **Serendipity** — daily verse, "surprise me". | Home page | 🔨 | Builder running | Personalised "because you read…" |
| 6.3 | **Guided journeys** — e.g. "The first year in New York". | `/journeys`, `/journeys/:slug` · `src/features/journeys/` | 🔨 | Data-driven journeys: by period, place, book, occasion, plus reading plans; progress kept on the device | Editor-written introductions; certificates of completion |
| 6.4 | **Meaning-based search.** | `/knowledge/questions` (first step) | 🔨 / 🔭 | Stage 4 has arrived: "Questions the teachings answer" lets readers search ~150k extracted questions. True semantic (embedding) search still needs a server-side vector index. | Vector search through Supabase (pgvector) once the knowledge layer has been reviewed |

## 7. The corpus in pictures

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 7.1 | **Corpus atlas** — one clickable picture of all items. | `/explore/atlas` · `src/features/explore/` | 🔨 | Zoomable treemap / sunburst | Add songs and the knowledge layer to the picture |
| 7.2 | **Verse heat grids** — every BG, SB and CC verse shaded by how often it was quoted. | `/explore/heat` | 🔨 | Builder running | Split by who quoted (class vs. letter); animate over the years |
| 7.3 | **Trends** — types of talks per year, words per year, most-cited verses. | `/explore/trends` | 🔨 | Builder running | Topic trends from stage 4 domains |

## 8. Optional login and personal space

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 8.1 | **Time tracking** — site works fully without login; counts only active time. | `src/features/me/Tracker.tsx` | 🔨 | Active-time tracker (visible tab + recent activity), per day and per section | Per-item time; weekly summary e-mail |
| 8.2 | **Private dashboard** — today's minutes, daily heatmap, streaks, breakdown by book. | `/me` | 🔨 | Builder running | Yearly "reading wrapped" |
| 8.3 | **Carry-over** — time kept on the device and merged into the account on sign-in. | `/login` · `supabase/migrations/` | 🔨 | Local-first stores + merge rule (never loses time across devices) | Needs the Lovable database connected to go live (see "Lovable" below) |
| 8.4 | **Extras** — reading progress per book, bookmarks, highlights, private notes, continue where you left off, daily goal. | `/me`, `/me/highlights` · `src/features/highlights/` | 🔨 | Bookmarks + notes + progress + goal (me); text highlights with colours and notes, re-shown on return (highlights) | Shared highlights / study groups; export to PDF |

## 9. Trust and openness

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 9.1 | **Provenance** — authority badge, "view original JSON", checksum, source commit. | Every item page → `/source/*` · `public/index/SHA256SUMS.txt` | 🔨 | Mirror verified byte-identical to the source (31,139 files at first sync); source browser with in-browser SHA-256 | Signed checksums; "report an issue with this text" |
| 9.2 | **Sync history** — "What's new" lists what each sync added or changed. | `/whats-new` · `scripts/sync_stage3.sh` · `.github/workflows/` | 🔨 | Sync script, changelog and scheduled workflow being built | Per-file diff view |
| 9.3 | **Citations** — permanent URLs for every verse, paragraph, lecture segment and letter. | `/verse/:id#p3`, `/lectures/:id#S04`, `/letters/:id` | 🔨 | Stable ids from the source files are used as URLs | "Cite this" in academic formats |
| 9.4 | **Open data** — static JSON endpoints for developers. | `/open-data` | 🔨 | Builder running | Versioned API; bulk download archives |
| 9.5 | **Embeddable verse widgets.** | `/embed`, `/embed/verse/:id`, `public/embed.js` · `src/features/embed/` | 🔨 | Verse, letter, talk, "on this day" and daily-verse widgets + copy-paste snippet | WordPress plugin; oEmbed endpoint |

## 10. Platform

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 10.1 | **Mobile-first; installable app with offline reading of saved books.** | `public/manifest.webmanifest`, `public/sw.js`, `/me` | 🔨 | Service worker (recently read items work offline) + "save this book for offline" for BG, ISO, NOI | Offline for larger books with storage management |
| 10.2 | **Fast on slow connections.** | Whole app | 🔨 | Pages load on demand; long lists are virtualised; data fetched per item | Lighter per-talk files (talk JSON is large); image-free skeletons everywhere |
| 10.3 | **Accessible.** | Whole app | ⏳ | Keyboard and reduced-motion support are part of every builder's brief; a full audit runs after assembly | Screen-reader walkthrough with real users |
| 10.4 | **Rich link previews** when a page is shared. | `scripts/prerender.mjs`, `public/og/` | 🔨 | Pre-rendered head (title, description, preview image, structured data) + excerpt for every verse, letter, talk and chapter; sitemap | Per-item preview images (needs a server function) |
| 10.5 | **Search-engine friendly pages** (pre-rendered). | same | 🔨 | Same builder as 10.4 | Full-text pre-render if hosting size allows |

## 11. Added after the brainstorm

| # | Idea | Where | Status | Extent so far | Further improvements |
|---|---|---|---|---|---|
| 11.1 | **Songs** — 1,566 Vaiṣṇava songs newly added to stage 3. | `/songs`, `/songs/:id` · `src/features/songs/` | ⏳ | Files are in the mirror; builder queued | Audio; melodies/rāga index. Note: translations come from an unnamed translator ("reference only" in the data) — the page states this |
| 11.2 | **Knowledge layer (stage 4)** — concepts, key points, analogies, step-by-step processes, views answered, stories, questions answered. | `/knowledge/**` · `src/features/kg/` · `scripts/build_kg.py` → `public/kg/` | 🔨 | Digest pipeline (5.7 GB → compact files) + concept galaxy, concept pages, six catalogues, per-item knowledge panel | **Everything in this layer is AI-extracted and pending review; every screen says so.** Decide whether it should be public before review |
| 11.3 | **Design system** — modern, high-tech colour scheme and shell. | `src/index.css`, `src/components/` | 🔨 | Builder running | Brand guidelines page |
| 11.4 | **Pipeline health** for the team. | `/explore/trends` (stage 3 quality), `/knowledge/review` (stage 4) | 🔨 | Builders running | Alerts when a sync changes unexpected files |

## 12. Hosting and Lovable

| # | Item | Status | Notes |
|---|---|---|---|
| 12.1 | Site in React + Vite + Tailwind inside `kcke_corpus` | 🔨 | Foundation pushed; features landing |
| 12.2 | Data stays in the repo; Supabase holds only accounts, reading time, bookmarks, notes, highlights | 🔨 | Tables defined in `supabase/migrations/` |
| 12.3 | Scheduled sync from the POC repo (stage 3 unchanged, stage 4 condensed) | 🔨 | Needs one read-only token for the POC repo stored as a secret in `kcke_corpus` |
| 12.4 | Lovable project | 🔨 | Project created: <https://lovable.dev/projects/831ca51d-f84b-40e2-9c59-b730ca0ef3e9> (scaffold only so far) |
| 12.5 | Connect Lovable to `kcke_corpus` (and only that repo) | ⏳ | Needs one action by the owner inside Lovable (GitHub connection); details will be added here once Lovable confirms what it supports for an existing repository |
| 12.6 | Publish on Lovable | ⏳ | After 12.5 |
| 12.7 | Repository size | ⏳ | Mirror 723 MB + search index ≈ 250 MB + indexes + knowledge layer. To be checked against Lovable's limits; fallback is to serve the data folders from a `data` branch / CDN while Lovable hosts the app |

## Open decisions for the owner

1. **Knowledge layer visibility** — publish the AI-extracted layer now (clearly labelled) or keep it behind login/a toggle until reviewed?
2. **Songs translations** — the data marks them as from an unnamed translator on a third-party site; confirm they may be shown publicly.
3. **Default branch** — the corpus repo's default branch is currently the working branch `claude/kind-dirac-nvp8a3`; scheduled syncs run from the default branch, so a `main` branch should be created from it when ready.
4. **Repository visibility / data hosting** — see 12.7.

## Change log of this tracker

- 2026-12-05 — Created. Mirror pushed and verified; 20 parallel builders running; Lovable project created.
