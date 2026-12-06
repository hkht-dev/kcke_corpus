# Audit build — progress

Written by `scripts/audit/progress.py` at 2026-12-06 06:44 UTC. Source: `docs/audit/fix/packages.json` (who owns which finding) and `docs/audit/fix/status/*.jsonl` (what was done; `python3 scripts/audit/slice.py --id <ID>` shows a finding with its status line).

**730 findings: 209 fixed, 38 partly, 9 need the owner, 8 upstream, 21 deferred, 0 left as they are, 0 not reproduced, 445 open (247 closed, 33 %).**

## By severity

| Severity | All | fixed | partly | not-reproduced | wontfix | needs-owner | upstream | deferred | open |
|---|---|---|---|---|---|---|---|---|---|
| critical | 6 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 5 |
| high | 19 | 8 | 2 | 0 | 0 | 0 | 2 | 0 | 7 |
| medium | 243 | 85 | 14 | 0 | 0 | 3 | 2 | 2 | 137 |
| low | 318 | 107 | 11 | 0 | 0 | 1 | 3 | 4 | 192 |
| upgrade ideas | 144 | 9 | 11 | 0 | 0 | 4 | 1 | 15 | 104 |

## By package

The last column is the coordinator's register (`python3 scripts/audit/builders.py`): a package that is waiting or stopped, or that handed back with findings still open, needs a builder (`docs/audit/fix/README.md`).

| Package | All | fixed | partly | not-reproduced | wontfix | needs-owner | upstream | deferred | open | Builder |
|---|---|---|---|---|---|---|---|---|---|---|
| talks-text | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | at work since 06 Dec 05:52 |
| talks-ui | 19 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | at work since 06 Dec 05:52 |
| letters-people | 14 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 14 | at work since 06 Dec 05:52 |
| reader-verse | 25 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 20 | at work since 06 Dec 05:52 |
| reader-books | 8 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | at work since 06 Dec 05:52 |
| language | 5 | 4 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | at work since 06 Dec 05:52 |
| timeplace-days | 25 | 19 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | at work since 06 Dec 05:52 |
| timeplace-places | 12 | 9 | 1 | 0 | 0 | 0 | 0 | 0 | 2 | at work since 06 Dec 05:52 |
| home-journeys-network | 20 | 9 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | at work since 06 Dec 05:52 |
| search | 28 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 26 | at work since 06 Dec 05:52 |
| palette | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 6 | at work since 06 Dec 05:52 |
| sem | 14 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 4 | at work since 06 Dec 05:52 |
| explore | 22 | 20 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | at work since 06 Dec 05:52 |
| kg-panel | 8 | 7 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | at work since 06 Dec 05:52 |
| kg-atlas | 25 | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 19 | at work since 06 Dec 05:52 |
| kg-catalogs | 12 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 11 | at work since 06 Dec 05:52 |
| kg-generator | 27 | 8 | 11 | 0 | 0 | 1 | 1 | 6 | 0 | at work since 06 Dec 05:52 |
| index-a | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 2 | 13 | at work since 06 Dec 05:52 |
| index-b | 30 | 0 | 0 | 0 | 0 | 2 | 1 | 10 | 17 | at work since 06 Dec 05:52 |
| songs | 31 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 27 | at work since 06 Dec 05:52 |
| me-page | 17 | 15 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | at work since 06 Dec 05:53 |
| me-data | 18 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 18 | at work since 06 Dec 05:53 |
| gate-client | 31 | 15 | 1 | 0 | 0 | 3 | 0 | 0 | 12 | at work since 06 Dec 05:53 |
| lock-server | 26 | 3 | 2 | 0 | 0 | 1 | 0 | 0 | 20 | at work since 06 Dec 05:52 |
| highlights | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 17 | at work since 06 Dec 05:53 |
| pipeline | 24 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | at work since 06 Dec 05:52 |
| provenance | 21 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 21 | at work since 06 Dec 05:53 |
| shell-header | 24 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | at work since 06 Dec 05:53 |
| shell-features | 22 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 7 | at work since 06 Dec 05:53 |
| design-css | 16 | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 12 | at work since 06 Dec 05:53 |
| design-ui | 17 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 17 | at work since 06 Dec 05:53 |
| shared-text | 16 | 2 | 0 | 0 | 0 | 0 | 1 | 0 | 13 | at work since 06 Dec 05:53 |
| shared-build | 16 | 9 | 4 | 0 | 0 | 1 | 2 | 0 | 0 | at work since 06 Dec 05:53 |
| qa-smoke | 16 | 0 | 4 | 0 | 0 | 0 | 0 | 1 | 11 | at work since 06 Dec 05:53 |
| qa-flows | 13 | 3 | 2 | 0 | 0 | 0 | 0 | 0 | 8 | at work since 06 Dec 05:53 |
| release-ops | 19 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 16 | at work since 06 Dec 05:53 |
| sync | 12 | 2 | 6 | 0 | 0 | 0 | 0 | 0 | 4 | at work since 06 Dec 05:53 |
| docs-records | 41 | 21 | 0 | 0 | 0 | 0 | 0 | 0 | 20 | at work since 06 Dec 05:53 |
| docs-guides | 9 | 6 | 2 | 0 | 0 | 1 | 0 | 0 | 0 | at work since 06 Dec 05:53 |
| upstream | 3 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | handed back 06 Dec 06:38 |
| fidelity | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | handed back 06 Dec 06:37 |

## What the builders left for the coordinator

- **talks-text** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **talks-ui** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **letters-people** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **reader-verse** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **reader-books** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **language** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **timeplace-days** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **timeplace-places** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **home-journeys-network** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **search** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **palette** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **sem** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **explore** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **kg-panel** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **kg-atlas** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **kg-catalogs** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **kg-generator** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **index-a** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **index-b** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **songs** — stopped 05:36 UTC by the model usage limit (Fable, weekly) in the middle of its work; continued on Opus 5.5
- **upstream** — done: docs/UPSTREAM_REPORT.md (exact file lists; no personal data), scripts/overrides/source_errata.json (92 files, 61 reader notes) and its checker; run once more at the end to fold in later 'upstream' marks and the 4 source faults the fidelity checks list
- **fidelity** — U16 partly: four source-fidelity checks in scripts/qa/fidelity/ (verses, prose pass; letters fail — 680 'P.S.' labels run into the next word, request to letters-people; songs fail — 1 stanza, request to songs); release-ops to run them as a release stage; 4 source faults for docs/UPSTREAM_REPORT.md

## Critical and high findings

| Id | Severity | Package | Status | Title / what was done |
|---|---|---|---|---|
| A8b-01 | critical | lock-server | needs-owner | Owner decision 1 — only the owner can do it. WHAT THE OWNER DOES, in this order (also in docs/OWNER_STEPS_LOCK_SERVER.md, section 1): (1) GitHub → Settings → Developer settings → Fine-grained personal access token: resource owner hkht-dev, repository access ONLY hkht-dev/kcke_corpus, permission Cont |
| A12-01 | critical | talks-text | open | Talk pages leave out 1,158,346 words (8.8 %) of the transcripts: 2,515 of 3,854 talks are shown incomplete because the page prints speaker_turns, which in the stage 3 files hold less than the segment text |
| A12-05 | critical | talks-text | open | Talks: words of other speakers are printed under "Śrīla Prabhupāda" (77 to 94 talks and about 23,000 to 25,600 words, by two independent counts) and his own words under names that are not persons ("Tapasya", "Always", "Frog" …; 72 to 86 talks, about 12,600 to 17,200 words) |
| A7b-01 | critical | highlights | open | An AI paraphrase can be highlighted and is then listed, copied and exported as a quotation of "Bg. 2.13", with no AI notice |
| A10e-01 | critical | index-a | open | Ten forewords, introductions and closing pieces written by other people carry Śrīla Prabhupāda's authorship and the code P0A in the source files; the app shows "Authority P0A" on them and the knowledge layer ranks their extracted points as book text |
| A8b-02 | critical | pipeline | open | 378 mirrored stage 4 files carry the e-mail address of the person who supplied the input file (2 distinct addresses): public on GitHub, and shown, copyable and downloadable in the app's raw viewer |
| A8a-01 | high | lock-server | fixed | The server lock now fails closed: it is ON unless VANI_REQUIRE_ACCESS=0 is set on purpose (and stays on even then while GITHUB_DATA_TOKEN is set). A missing or blank SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY / SUPABASE_SERVICE_ROLE_KEY no longer opens the data: data answers 503 (no signing secret) or  |
| A7b-11 | high | highlights | open | Highlights and notes left on a device by one account are shown to, and pushed into, the next account that signs in there (found by reading the code; confirmed by runs of two other reviewers on the locked local copy) |
| A12-02 | high | shared-text | fixed | Link code [[path/label]] is shown as its label and links the verse its PATH names (the label carries a slip 19 times: '[Bg. 9.59]' = Bg. 2.59 x9, 'Cc. Antya 20.29' = Antya 20.32 x9, '(Bg. 6.28)' = 6.27); a link inside an italic run stays in it; a ']' that closes a bracket the text opened is kept (SB |
| A12-03 | high | reader-verse | fixed | The first pair of SB 2.5.5 is shown: the list reads 'ātman (ātmani) — by self; bhāvayase — manifest; …; aklamaḥ — without help.' (11 pairs). Cause repaired, not the symptom: the parser (moved to src/features/reader/wordforword.ts, a file without imports so that checks can run it over every verse) cu |
| A6b-08 | high | upstream | upstream | Source files wrong (data/stage3/verses/<BOOK>/<id>.json; the mirror is faithful). (a) Field translation holds more than the translation, 21 files: purport or another passage run in CC_MADHYA_23_051 (2,711 characters), CC_MADHYA_23_052, CC_ADI_07_102; translation split into the purport CC_ANTYA_05_12 |
| A1a-15 | high | upstream | upstream | Source file wrong: data/stage3/other_texts/BBD/BBD_CH01.json has 'of' for 'as' in 15 words (14 lines) of the quoted Sanskrit verses in full_chapter_text — lines 9 sarvofya, 11 tofmāt, 13 arhofi (Bg. 2.30), 35 and 107 titikṣofva (Bg. 2.14), 51 ofya, 53 ivāmbhofi (Bg. 2.67), 59 bhogaiśvarya-profaktānā |
| A5a-34 | high | index-a | open | 13 chapters of Śrīmad-Bhāgavatam and Śrī Caitanya-caritāmṛta are shown under a chapter title that is not the book's own — 1,008 verses — for example SB 5.18 as 'The Śrī Śuka and Other Cultural Paraphernalia of the Different Islands', SB 9.7 under the title of 9.17, Cc. Madhya 2 under the title of Ma |
| A7a-01 | high | songs | fixed | Whose English each stanza shows is now decided per stanza and stated where it is true. The songs generator writes index/songs/verse_authority.json from each linked verse file's own authority_profile (1,144 verses, all P0A SRILA_PRABHUPADA_PRIMARY; nothing inferred); the page (src/features/songs/pars |
| A2a-26 | high | index-b | open | Śrīla Prabhupāda's own words are shown as questions asked by devotees ("Jagadīśa", "Brahmānanda", readers of purports) |
| A3b-01 | high | timeplace-days | fixed | A rule for every day, not a typed-in case. shared.tsx: LAST_DAY = 1977-11-14 (the key date 'Disappearance in Vṛndāvana', from the standard biography) bounds every sentence these pages write; lifeStays() ends the last stay on that day; transcriptNote()/useTranscriptNotes() read the talk files short e |
| A9a-01 | high | design-css | partly | Arrival at the top fixed for every route: the cause was html{scroll-behavior:smooth} (src/index.css) animating the router's scrollTo(0,0) and the virtual lists' corrections — now auto (a jump that should glide passes behavior:'smooth' itself; footer Top, chapter j/k and minimap already do). Back now |
| A5a-05 | high | kg-panel | partly | Counted by program over all 30,957 unit files and 272 concept shards: 43,089 of 295,587 chips (v 20,287 · l 9,906 · t 11,728 · b 1,168; 19,753 units) point to a concept without a record — the review's figures exactly; each of the 43,089 ids stands on exactly one chip; no record is in a wrong shard.  |
| A4b-10 | high | index-b | open | The citation pictures undercount the Bhagavad-gītā about five-fold: the talk transcripts carry 21,154 Gītā references in their text, the reference fields the index reads hold 4,016 (outside Gītā classes 389 of 16,297) |
| A8b-06 | high | gate-client | fixed | Every sentence is now true as it stands, and nothing about the inside is added: the sign-in page and the waiting screens carry 'What is kept about you', which says the hosting service (Lovable) adds its own visitor statistics to every page (pages opened, clicks, time on a page, loading times, errors |
| A10e-06 | high | sync | fixed | The sync now has a list of the collections it may mirror: KNOWN_FOLDERS in scripts/mirror_tool.py (stage 3: verses, lectures, letters, other_texts, songs; stage 4: the four kg_extracted_* folders), each entry 'mirror' or 'skip' (left out on purpose, then recorded under 'excluded'). sync_corpus.sh ch |
| A1b-03 | high | index-a | open | Word page: the 'Books' tile and the 'Where it appears' chart are worked out from the first 60 verses in corpus order - 'ca' is shown as '1 book - BG', 'krsna' as CC 32 (389 in the data) |
| A3b-03 | high | home-journeys-network | fixed | Every path now holds a recording once. definitions.ts: a talk stop that is the second file of a recording (dupOf) is left out wherever the first file is on the same path (oncePerRecording: the rule of the day and person pages); it stays only where the first file is filed under another kind or series |
| A10c-02 | high | provenance | open | About page gives wrong figures for the letters: "6,582 letters to 2,316 people, written from 112 places" — the data has 1,803 recipients and 87 places |
| A1b-02 | high | reader-verse | open | Verse share card: the text is not fitted to the card - the attribution line is pushed out of the image: clipped for 6 of 18 sampled verses at the default settings (12 of 18 in the square shape), gone on long verses |

## Roadmap items and other work recorded

| Id | Package | Status | What was done |
|---|---|---|---|
| U1 | coordinator | needs-owner | Roadmap U1 (the texts out of public reach). Step 1 needs the owner's decision 1 (HANDOFF.md section 8): make hkht-dev/kcke_corpus private and add a read-only GITHUB_DATA_TOKEN in Lovable; the code path exists, and after the change both lock suites and verify_live.sh must be run and a signed-in reade |
| U11 | coordinator | deferred | Roadmap U11 (the page's own title sent by the server, for members only; a visitor without a pass keeps the plain head, as the owner decided on 6 Dec). Not in this build: it changes the server beside the lock and needs a title table of 31,475 entries there. Order for the next wave: first the lock-sui |
| U15 | coordinator | needs-owner | Roadmap U15 (usage figures without persons). Part 1, the privacy sentence made true (A8b-06), is in this build (gate-client, me-page). The project's own count needs the owner's decisions 8 and 11 (the hosting's statistics script and plan) and a database change. |
| U16 | fidelity | partly | Built the release checks of U16 in scripts/qa/fidelity/: verses.mjs, letters.mjs, prose.mjs, songs.mjs (shared _lib.mjs, reviewed source faults known.json). Each draws the real page (VerseLayers, LetterPage, ProseChapter, SongPage) with react-dom/server and compares it word for word with the stage 3 |
| U2-steps-2-3 | coordinator | needs-owner | Roadmap U2 steps 2 and 3 (show the reviewers' decisions that exist upstream; a reviewers' queue). Step 1 (item ids and the source sentence in the digest, opened from the panel) is in this build (kg-generator, kg-panel). Step 2 needs the source team to publish its decision ledger (227 decisions, 216  |
| U3 | coordinator | deferred | Roadmap U3 (an ask box that answers only with passages of the texts, never with generated sentences). For the wave after the findings: it rests on the corrected talk text (A12-01, talks-text), the one search for words and meaning (U4, search) and the source sentences in the digest (U2 step 1, kg-gen |
| U5 | coordinator | deferred | Roadmap U5 (what the app must be ready for when the source pipeline moves on). The four rows that need nothing from upstream are findings of this build: replaced ids said plainly instead of a silent miss (A10e-04, sync), a list of known folders that stops the sync on an unknown one (A10e-05 kg-gener |
| U6 | coordinator | deferred | Roadmap U6 (songs in the knowledge layer). What needs no upstream data is with the songs and reader-verse builders as findings of this build: the talks in which Śrīla Prabhupāda explains a song joined to their songs (A7a-26), from a verse to the songs that sing it (A7a-28), search inside the lyrics  |
| U7 | coordinator | needs-owner | Roadmap U7 (audio). 3,842 of the 3,854 talk files name a recording, but no recording is in the source and nothing may be linked from another site: the owner settles where the recordings come from and under which permission, and where 40 to 100 GB are kept (U1 step 2). Prepared in this build: a recor |
| U8 | coordinator | deferred | Roadmap U8 (other languages), four parts. 1, finding a word in any spelling: with the one search of U4 (search). 2, the language marked on every passage for screen readers (A9b-34): reader-verse, this build. 3, the interface in other languages: an owner decision (which languages) and a large change  |
| U9 | coordinator | deferred | Roadmap U9 (reading plans; the same place on every device). Part 1 is in this build as findings: local notes and highlights tied to the account that made them (A7b-11, highlights), a highlight knows whether its text is a passage or an AI note (A7b-01, A1b-22, highlights), the mock keeps rows per mad |
| U9a | coordinator | needs-owner | Roadmap U9a (roles: reader, reviewer, administrator). Needs the owner's decision 2 (who administers and who reviews) and a database change that only the owner can apply in the Lovable project; the findings on the administrators' page that need no database change (A8a-19, A8a-20, A8a-21) are with gat |
| docs-guides-x1 | docs-guides | fixed | docs/SEO.md said three more untrue things, checked against the code: (1) index.html 'default description, Open Graph and Twitter tags pointing to /og/default.png' — index.html carries the plain title/description 'A private library, by invitation.', twitter:card summary and no og:image (owner's decis |
| docs-guides-x10 | docs-guides | fixed | docs/SEM_NOTES.md checked again after the sem builder's rail files (the re-check promised under A4b-13): §11 said the rail loads 'the manifest, labels.json and exactly one neighbour file' — for a whole work with the default 8 passages (every reading page) it now loads one small rail file rail/<v/t/l |
| docs-guides-x2 | docs-guides | fixed | docs/LOVABLE_SUPABASE.md §1 said a visitor sees 'six key numbers about the corpus, what members find' and §6 that 'six generic share pictures' are sent to every visitor — both untrue since the owner's decision of 6 Dec: Landing.tsx shows only the name, the sign-in card and 'How you get in' (3 steps) |
| docs-guides-x3 | docs-guides | fixed | docs/LOVABLE_SUPABASE.md §9 (request from me-page, A7b-27/A8b-06/A7b-32): the storage table now lists the four device-only keys it left out (vani-reader-pos, vani-talk-pos, vani-journeys, vani-palette-recent, none uploaded) and says vani-time keeps the seconds of the last 150 pages ('Recently read') |
| docs-guides-x4 | docs-guides | fixed | docs/LOVABLE_DEPLOY.md read against the code: data size '~1 GB' → about 7 GB on disk, 6 GB of it stage 4 (du); diagram gains the access guard and /api/access/session; public-assets row names og/ and the hidden/.tmp/.bak/.old skips (apply_overlay.mjs PUBLIC_SKIP_DIRS, line 127); overlay row names api |
| docs-guides-x5 | docs-guides | fixed | docs/BUILD_BRIEF.md read against the code: the last line sent builders to a scratch copy of stage 4 outside the repository — now the mirror data/stage4/ (served at /corpus/stage4/, src/lib/stage4.ts); the tab-title rule 'do not set document.title yourself' contradicted src/features/shell/title.ts —  |
| docs-guides-x6 | docs-guides | fixed | docs/INDEX_NOTES.md read against public/index/build_report.json, stats.json and du: every figure holds except two — 'public/index as a whole is 48 MB' → 88 MB (sem/ 39.8 MB and stage4/ 11.5 MB were added since), and the 'Largest' list skipped dict/a.json (1.2 MB, sixth largest). docs/SEARCH_NOTES.md |
| docs-guides-x7 | docs-guides | fixed | docs/DATA_PIPELINE.md 'Automation' (request from docs-records, A10d-13): removed 'while this pipeline lives on another branch, the schedule does not fire' — the default branch IS the working branch claude/kind-dirac-nvp8a3; added what runs today: the one scheduled sync (00:12 UTC 6 Dec) failed at th |
| docs-guides-x8 | docs-guides | fixed | docs/LOVABLE_SUPABASE.md read against the code (§3-§13; §1, §2, §6, §9, §12 done before): §5 point 4 said '/pagefind/*.js, *.css' are exempt from the pass — the server exempts exactly two names, pagefind.js and pagefind-worker.js (access.ts PUBLIC_LIBRARY); the 503 row now names the detail values an |
| docs-guides-x9 | docs-guides | fixed | docs/AUDIT_PROMPT.md read against the code (after A10d-22): the build line for about ten parallel agents now says Vite 8 runs one build per project and that agents building at once into their own scratch folders add --bypass-lock (node_modules/vite cli.js lock); the roadmap item 'per-page titles fro |
| language-x1 | language | fixed | Phone targets of the word pages and the dictionary (R12: standalone controls at least 44 px), found by measuring every control inside <main> at 375 px. Word page: each book row of 'Where it appears' is a 44 px link on a phone (padding taken from the space between the rows); both halves of a verse ch |
| language-x2 | language | fixed | Nothing of the dictionary or the śloka index moves when the index files arrive late. Measured with the Layout Instability API while one file at a time was held back for 1.3 s: (1) the letter row reserves the line of its counts from the first paint (LetterTabs 'counting'), and each letter is px-1 ins |
| language-x3 | language | fixed | Page side of A1b-03 (index-a's finding): the word page and the dictionary read the new dictionary contract that src/lib/types.ts declares (DictEntry b, u, mn, f; DictWordFile), so that their figures stay exact when index-a's generator lands, and say honestly what they are based on until then. With b |
| language-x4 | language | fixed | A word typed or addressed exactly now finds exactly that word. (1) In the dictionary box, of the words that match once diacritics, hyphens and spaces are dropped, the word typed exactly now comes first, then the same letters in another case, then the same letters with other punctuation: 'nṝṇām' list |

## Needs the owner

- **A8b-08** (medium) — Only the owner can decide the policy. Written: docs/LETTERS_AND_PEOPLE.md, a draft marked 'nothing decided' with the facts checked against the data and code (6,582 letters, 2,316 people; every letter marked very_high / requires_context_check / requires_senior_review by the source and only the first shown, in one line on the letter page; plain word counts with their exact word lists; former legal n
- **A8b-07** (medium) — Done here: a privacy statement on the sign-in page and on the waiting screens ('What is kept about you', closed by default, naming nothing inside). The owner must give what only the owner can: who runs the site (a name or group) and one contact address to publish, and decide whether conditions of use are wanted. With those, one more bullet goes into PrivacyNote (src/features/me/Landing.tsx) and pu
- **A8b-27** (low) — A public 'Privacy and conditions' page, self-service removal, a retention rule and a policy for people named in the letters are decisions for the owner (and the page must not describe the inside). Meanwhile the sign-in page says plainly: 'Nothing is deleted automatically. To have your account and its history removed, ask the person who invited you.'
- **A14-22** (low) — Needs a database change only the owner can apply: docs/audit/fix/owner/gate-client--A14-22.sql adds user_access.message (≤200 characters), set_my_access_message() (once, only while waiting) and the column in admin_list_users(); the app works the same before and after. Once applied, the waiting screen gets a one-line field and the Requests tab shows the line (gate-client, about an hour). Meanwhile 
- **A10b-24** (low) — The owner decides whether a letter page may show where a letter was sent (recipient_address, 4,159 letters; recipients may be living — proposal: town and country only, never the street). Meanwhile the index reads recipient_address only to complete recipient lists the source cut short (names; nothing of the address is shown or written). The reply marker: is_reply_to is the placeholder UNRESOLVED_RE
- **A2b-37** (low) — Depends on the same decision as A10b-24: the owner decides whether the recipient's town may be shown (recipient_address of 4,159 letters; recipients may be living — proposal: town and country only). If yes, the plan: the letters part of build_index.py reads the town from the address block into the letter stub (sentTo, normalised like the places), counted per place as 'written to'; timeplace-places
- **A5a-28** (medium) — Built: the reviewed merge table (scripts/overrides/concept_merges.json: groups `to`, `from`, `label`, `why`, `approved`), the generator applying approved groups only (summing mentions, counts, sources; no chains), concepts/redirects.json from old ids to the merged id, `same` on every record, and scripts/kg/merge_candidates.py, which seeds the table mechanically (`--write` adds every same-name grou
- **A8b-01** (critical) — Owner decision 1 — only the owner can do it. WHAT THE OWNER DOES, in this order (also in docs/OWNER_STEPS_LOCK_SERVER.md, section 1): (1) GitHub → Settings → Developer settings → Fine-grained personal access token: resource owner hkht-dev, repository access ONLY hkht-dev/kcke_corpus, permission Contents: Read-only, nothing else; note the expiry date. (2) Lovable → Project Settings → Secrets: add G
- **A15-01** (medium) — The published bundle is cut by hkht-dev/v-atlas's vite.config.ts, a file of Lovable's template: CLAUDE.md rule 5 forbids editing files Lovable generates, and lovable/apply_overlay.mjs protects it (PROTECTED). Needed from the owner: a yes or no to adding build options to that file (its defineConfig accepts extra vite settings). If yes, measure before choosing: on this repository's build the obvious

## To be corrected upstream

- **A10c-21** (low) — For the source team (docs/UPSTREAM_REPORT.md 6.6 points here). (1) 149 recordings are filed twice; the index marks the second file dupOf and counts the recording once. Filed in different collections (8): 710319_SB_10_22_35_BOMBAY / 710319_CONV_BOMBAY, 720731_BG_UNKNOWN_GLASGOW / 720731_SB_1_2_5_GLASGOW, 721009_AR_HONOLULU / 721009_BG_2_44_HONOLULU, 740531_BG_UNKNOWN_GENEVA / 740531_SB_1_7_6_GENEVA
- **A10e-15** (medium) — The concept registry and merge decisions of the source (data/stage7/concept_registry.json) are not in the mirror, so they cannot be read here; the source team has to expose them. Meanwhile the digest has the place to put them: the reviewed table scripts/overrides/concept_merges.json, applied only when a group is approved, with concepts/redirects.json (member id -> merged id) and `same` on every re
- **A12-06** (medium) — Source fault, confirmed read-only on the mirror: the last purport paragraph of BG_1_46, BG_2_72, BG_3_43, BG_4_42, BG_5_29, BG_6_47, BG_7_30, BG_8_28, BG_9_34, BG_10_42, BG_11_55, BG_12_20, BG_13_35, BG_14_27, BG_15_20, BG_16_24, BG_17_28 is the next chapter's heading alone ('## Chapter 11'; purport_full ends with it too), and full_chapter_text of BBD_CH01–CH04 and EKC_CH01–CH05 ends with 'Chapter
- **A7a-16** (medium) — Source fault: the same song stands under two or more ids, unmarked (content_duplicate_of is set on 2 other songs only). The pairs: SONG_GAURA_GOVINDA_GANA_SUNA_HE_RASIKA_JANA = SONG_SAHASRA_SAHASRA_KANE_LOLIYA_LOLIYA_PADE_MUKHE; SONG_PRALAYA_PAYODHI_JALE = SONG_SRI_DASAVTAR_STOTRA; SONG_SRI_SACITANAYASTAKA = SONG_UJJVALA_VARANA; SONG_BIRALE_BASIYA_EKECWARA = SONG_BIRALE_BASIYA_EKESWARA (+ SONG_BIR
- **A1a-10** (low) — Done here: the verse drawer tells the cases apart (NotFound in VerseDrawer.tsx; no word of 'transcript' any more): a canto or chapter the library does not hold yet ('Canto 11 is not in the library — The library's Śrīmad-Bhāgavatam ends with Canto 10, Chapter 13 (“The Stealing of the Boys and Calves by Brahmā”). SB 11.5.41 comes after it.'), a number beyond the chapter's last verse (says its last T
- **A1a-15** (high) — Source file wrong: data/stage3/other_texts/BBD/BBD_CH01.json has 'of' for 'as' in 15 words (14 lines) of the quoted Sanskrit verses in full_chapter_text — lines 9 sarvofya, 11 tofmāt, 13 arhofi (Bg. 2.30), 35 and 107 titikṣofva (Bg. 2.14), 51 ofya, 53 ivāmbhofi (Bg. 2.67), 59 bhogaiśvarya-profaktānāṁ, 61 tayāpahṛta-cetofām, 63 vyavofāyātmikā (Bg. 2.44), 87 yajña-tapofāṁ (Bg. 5.29), 115 nityofyoktā
- **A6b-08** (high) — Source files wrong (data/stage3/verses/<BOOK>/<id>.json; the mirror is faithful). (a) Field translation holds more than the translation, 21 files: purport or another passage run in CC_MADHYA_23_051 (2,711 characters), CC_MADHYA_23_052, CC_ADI_07_102; translation split into the purport CC_ANTYA_05_124, CC_ANTYA_19_044; chapter colophon inside SB_1_07_058, SB_1_12_036, SB_1_16_036, SB_1_19_040, SB_4
- **A8b-03** (low) — Source files carry internal locations (values never written anywhere here). (1) A cloud-storage bucket address (gs://...) in every file of data/stage4/kg_extracted_v8/ (20,301 files; no other folder), 101,083 times under 76 key paths: source_record.source_path_or_reference (20,301 files), source_record.raw_text_ref (20,289), source_record.input_file_trace.input_file_supplied_by (15,499), evidence_
