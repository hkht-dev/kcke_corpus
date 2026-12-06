# Annex — ids that are not in `findings.jsonl`

A finding id named in a text of this folder and not found in `findings.jsonl` is in one of the three lists below.

## Merged into another finding (the same fault reported twice)

| Id | Kept as | Title of the merged finding |
|---|---|---|
| A11-08 | A10a-01 | The smoke test never opens 12 of the application's about 83 route patterns, and its "not found" address passes whatever is shown |
| A1a-24 | A10a-03 | The smoke test's 'prose chapter' is a title page without text |
| A4b-12 | A10a-07 | Tracker row 2.4 still says the constellation is 'built twice', has no keyboard access and no 'show more' — all three were changed |
| A10b-35 | A10a-21 | Idea: one 'Connections' rail in the same place and order on every item page |
| A2b-17 | A10b-06 | A person page does not lead on to the network or to the constellation around that person; only the network's side panel links to both |
| A1a-09 | A10b-10 | Book-chapter and purport citations open the top of a long page, not the place where the verse is quoted |
| A13-12 | A10b-12 | A question typed into Search is not offered 'search by meaning', and the question is not carried over |
| A4a-32 | A10b-12 | The search page never offers "Search by meaning" — not even when nothing is found — although the meaning page links back to the word search |
| A4b-24 | A10b-12 | Word search and search by meaning are joined in one direction only: /search never mentions /meaning (not even when it finds nothing), the command palette does … |
| A2a-18 | A10b-16 | The three question pages do not explain or link each other from /qa, and /qa has five different names |
| A5b-08 | A10b-16 | The three pages about questions do not lead to one another and only one of them says how it differs |
| A2b-20 | A10b-24 | 4,691 letters carry the chip 'Written in reply', which leads nowhere: the source field holds only a placeholder |
| A5a-30 | A10b-36 | Idea: show the source sentence beside each statement - the real words in the passage style with their reference, the summary in the plain style - and land the … |
| A2a-24 | A10b-38 | Idea: one doorway for the three question pages |
| A5b-33 | A10b-38 | Idea: one switch across the three pages about questions — “In the speakers' words” (/qa) · “Question atlas” (/knowledge/asked) · “Questions the teachings … |
| A6b-05 | A10c-01 | The list of quarantined upstream files comes from a hard-coded scratch folder of an earlier session (same cause as A10c-01) — checked here against the source … |
| A1a-14 | A10c-03 | The library says 402 prose chapters, the Books page says 334 |
| A10d-07 | A10c-06 | Set-up asks for "Python 3 with numpy" (and §9 for "numpy and gensim"), but the meaning generator needs six packages; on a fresh machine a source sync then … |
| A4b-05 | A10c-09 | Atlas and hub disagree on the size of the corpus: the hub card says '19.3M words in 32,705 files', the atlas holds 31,139 items; songs (1,566) and the … |
| A6a-01 | A10c-10 | About leaves out the 1,566 songs: tiles add up to 31,139 beside “Source files 32,705”, and files by other authors are called “a small number” (30) |
| A9a-10 | A10c-12 | A figure is written into the site menu by hand: 'Question atlas — 16,901 questions put to Śrīla Prabhupāda' (nav.ts) will go stale at the next rebuild of the … |
| A10b-30 | A10c-13 | The same thing counted two ways: home says 3,854 talks, the Talks page 3,705; the ⌘K palette gives a place and a person more talks than their own pages |
| A2a-10 | A10c-13 | Two totals for "Talks": 3,854 on the home page and the sign-in page, 3,705 on the Talks page |
| A10e-11 | A10c-15 | A source sync leaves three documents and the raw census one build behind: the sync command never regenerates them (cause of the stale figures reported as … |
| A5a-14 | A10c-15 | docs/KG_PIPELINE.md describes an older build than the one on disk while saying 'the numbers below are the numbers of the build that is on disk' |
| A10d-18 | A10c-16 | Figures for the size of the data disagree between the documents by up to seven times: "about 1 GB" (RELEASING, LOVABLE_DEPLOY) vs "about 7 GB" (HANDOFF); stage … |
| A6b-11 | A10c-16 | Row 12.7 'Repository size' gives no size for the repository itself (.git is 917 MB as a shallow clone of 50 commits) and its other figures are behind — exact … |
| O-08 | A10c-16 | Tracker row 12.7 gives figures the folders no longer have, and does not say that the repository holding the data is public |
| A8a-05 | A10d-03 | The access guide still says nobody has signed in and the administrator's seat is free |
| A8b-11 | A10d-03 | The lock guide still says nobody has signed in and the administrator's seat is free; the hand-over says the owner holds it |
| A10d-04 | A10d-05 | Three different counts of smoke-test addresses are in the documents (74, 75, 76) — the list has 82 since release 10/11 |
| A8a-17 | A10d-05 | The release guide gives out-of-date figures and contradicts itself about the flows stage |
| A8b-12 | A10d-12 | The checks made after each publication do not test headers, cookie attributes, the hosting's scripts or the GitHub side — and 'noindex' is printed, not asserted |
| A11-13 | A10d-17 | Rows 17.3, 17.2 and 17.9 carry numbers that are no longer true: "the 74-address smoke test", "the 55 server-lock checks", and search by meaning listed as not … |
| A6b-03 | A10d-19 | docs/DATA_PIPELINE.md describes a record format (trees, files, bytes, excluded, verified) that neither source record has in full — the stage 3 record has none … |
| A5a-12 | A10e-02 | 'Review status' is announced as 'What a person has checked, and what is still pending', but the data holds no review by any person: the page shows the … |
| A8b-26 | A10e-20 | Idea: take GitHub out of the read path — keep the published data in a private store that only the proxy can read |
| A8a-06 | A11-01 | The flows runner records a flow that failed first and passed on the retry as a plain pass: 'flaky' is always 0 |
| A4a-24 | A11-02 | Letters typed into the search box can be lost or the box can jump back to an earlier text when the device is slow (search then runs for a word the reader did … |
| A1a-01 | A12-02 | Raw wiki-link markup is still printed inside purports and prose chapters in about 1,500 places |
| A4b-36 | A12-02 | Raw link markup is shown in the reading text of the books: 'janmādy asya yataḥ: [[sb/1/1/1\|[SB 1.1.1] ]]' — 530 places in 75 chapters, and the same in book … |
| A7a-15 | A12-09 | Word-for-word: term and meaning are told apart only at the long dash — 31,152 of 54,154 pairs (393 songs wholly) are drawn as one italic run |
| A2b-19 | A12-12 | A letter page shows the place in two spellings — the source's above the title and on the postmark, the index's on the chip (1,254 letters), with slips such as … |
| A4b-34 | A12-13 | New at c2ee82182: the 'Close in meaning' block is printed with talks and letters, but hidden in print on verse pages and prose chapters |
| A5b-23 | A12-13 | Printing a talk or a letter also prints the knowledge panel — row 14.8 says the panel is “still no-print” |
| A4a-30 | A13-05 | Back from a result does not return to the place in the list: only the first 12–24 results are there again and the page stands at the end of the first dozen |
| A11-17 | A13-11 | Talk page on a phone: the "Find in this talk" button sticks 7 px out of the rounded segment toolbar |
| A8a-15 | A14-10 | A database error is told to the reader as 'The server could not be reached. Check your connection' |
| A11-23 | A15-06 | Idea: run a core set of behaviour tests on the locked build with the test reader signed in |
| A1b-14 | A1a-05 | The Invocation of Śrī Īśopaniṣad is labelled 'Īśo 0' in the śloka index |
| A2b-02 | A2a-05 | Letters with a short addressee shift 0.24–0.25 at 375 px when the Embed button arrives late (the Gandhi letter itself is now steady) |
| A4a-28 | A2a-08 | The occasion "Class" is the source's catch-all: 687 talks filed under "Conversations & other talks" carry it, among them 130 titled "Conversation …" and 28 "… … |
| A10c-17 | A2b-04 | The letter index files each letter under its first-named recipient only: 521 person-letter links and 179 recipients are invisible to every count that uses it … |
| A4b-37 | A3a-04 | Tracker row 7.5: 'a click on a year sets the time lens and opens the timeline' — the click opens the timeline on that year but leaves the lens on 'All years' … |
| A13-17 | A3a-05 | With the time lens on, Search and the verse page still show all years and do not say so, while the header chip says the site is limited |
| A3b-32 | A3a-05 | With a time lens set the home block “On this day” still shows all years (“8 years 21 records”, picks from 1966 and 1969) while /today shows the period (“3 … |
| A4a-08 | A3a-05 | The time lens does not reach the search page: with the lens on 1969 the search still lists all years, and nothing says so |
| A9a-36 | A3a-08 | Reviewed build: the time-lens panel scrolls on into about 790 px of empty space below its last control (a 504 px panel with 1,279 px of scroll height) |
| A9a-37 | A3a-10 | Time-lens panel on a phone: the 31 year buttons are 27×24 px with 11 px figures and the six period chips 28 px high; 41 pieces of text in the panel are under … |
| A4a-13 | A3a-28 | The first search from the empty page flashes "Nothing found for “…”" and "0 results" before "Searching…" |
| A10c-18 | A3a-33 | Time lens: the year buttons are announced as "1950: 0 talks, 1 letters" |
| A9a-13 | A3b-02 | A date that does not exist is silently replaced by another one: /day/1970-02-30 shows '2 March 1970', /day/1975-13-45 shows '14 February 1976' |
| A10b-27 | A3b-03 | Journeys count and walk through both files of a recording: 'Prabhupāda in Los Angeles' has 540 talks where every other page says 497 |
| A10b-31 | A3b-04 | Twelve journeys are titled 'Prabhupāda in <place>' — the naming rule says always 'Śrīla Prabhupāda' |
| A9d-21 | A3b-04 | Names: twelve journey titles read 'Prabhupāda in Los Angeles' (h1, cards, browser tab) and the site title reads 'The Prabhupāda Corpus' — without 'Śrīla' |
| A10b-09 | A3b-17 | Journeys made for a place, a verse, a year or a book are offered only in the Journeys gallery; the place, verse, timeline and book pages never mention them |
| A10c-11 | A4a-03 | "One of 32,705 source texts, chosen at random": the button can only land on a verse, a talk or a letter (30,737 files), and the three kinds are drawn with … |
| A9a-22 | A4a-03 | 'Surprise me' says 'One of 32,705 source texts, chosen at random', but it only ever draws a verse, a talk or a letter — never one of the 402 book chapters or … |
| A2a-07 | A4a-04 | Back after a filter click leaves the Talks page instead of undoing the filter |
| A2b-08 | A4a-04 | Back after choosing a filter leaves the page instead of undoing the filter (listed in HANDOFF §6 as a suggestion still open) |
| A5b-13 | A4a-04 | Back does not undo a filter in a catalogue; it leaves the subject area |
| A6a-12 | A4a-04 | Filters, search and sort on the coverage lists replace the history entry: Back leaves the page instead of undoing the last filter |
| A13-26 | A4a-12 | Keyboard: from the search box it takes more than 45 Tab presses to reach the first result - every filter comes first and there is no jump to the results |
| A5b-09 | A4a-14 | The command palette has no entry for the Question atlas or Themes over time |
| A4b-28 | A4a-35 | Idea: one search box with two answers — word search shows 'Close in meaning' under its results, and offers the thought to /meaning when it finds nothing |
| A9c-14 | A4b-02 | On /explore the tiles jump down after the first paint (a block is inserted above them): 0.08 at 1440 px, 0.26 in one of three phone loads |
| A10b-03 | A4b-23 | 'Close in meaning' and meaning-search hits in prose books open the chapter at its top, not at the matching passage |
| A2b-31 | A4b-23 | 'Close in meaning': a book passage opens the chapter at its top although the row says 'passage 2 of 12'; talks open at the right part |
| A5b-27 | A5a-02 | Extracted wording is set in the look R9 keeps for quoted passages: question wordings on the Question atlas (serif 17 px), story summaries and instruction … |
| A10a-05 | A5a-05 | Dead-link pattern: concept chips of the knowledge view of a text link to concepts that have no page — 'Concept not found' (30 of 377 chips on the captured … |
| A5b-03 | A5a-06 | A catalogue entry taken from a book chapter opens the chapter at its top, not at the passage |
| A10b-15 | A5a-26 | A concept that is a person or a place never links to that person's or place's own page, nor the other way round |
| A10b-25 | A5a-26 | A Sanskrit dictionary word and the knowledge-layer concept of the same word do not know each other |
| A5a-11 | A5b-05 | 'Always Śrīla Prabhupāda' is not kept in the extracted text: 8 of his 12 entries in the galaxy are titled 'A.C. Bhaktivedanta Swami Prabhupada'; 1,077 of 1,190 … |
| A7b-41 | A5b-05 | Outside my area: the AI summaries shown on letter pages write "Prabhupada" without diacritics or "Śrīla", unlike the other three knowledge sets |
| A2a-31 | A5b-24 | The closed "Knowledge layer" bar under a transcript does not say that the notes are AI-extracted |
| A9d-20 | A5b-24 | R8: on reading pages the closed knowledge panel names AI-extracted material ('7 main concepts · 3 key points …') without the words 'AI-extracted, pending … |
| A10b-21 | A6a-03 | Generated records that no screen reads: stage 4 sync history, build state, the digest's source and build report, and a few counted fields |
| A10b-28 | A6a-04 | The source-file page of a song has no 'Open rendered page' button; the four other collections have it |
| A10c-20 | A6a-14 | Coverage page gives the knowledge files as "5.56 GB"; the documents say 5.96 GB for the same 50,933 files |
| A6a-08 | A6b-01 | docs/STAGE4_LINKS.md describes an older state: 50,889 files, 31,051 = 94.9 %, 88 letters missing, the old page design and mount point |
| A6a-25 | A6b-02 | Tracker rows 15.3 and 15.5 still open with the state of 19:00–20:00: 94.9 %, the menu entry “Stage 3 → Stage 4”, a card “Stage 4 exists · 21 concepts · 18 … |
| A13-15 | A7a-03 | Songs: the search text is not kept - Back from a song returns to the full A-Z list at the old offset, and the results start below the first screen |
| A10b-04 | A7a-18 | Song purports: the 12 talks in which Śrīla Prabhupāda explains a song are not linked to the song, and the song page does not link to them |
| A10b-22 | A7a-32 | A first-line index of the 1,566 songs is generated and shipped but no page uses it; the Śloka index finds verses only |
| A1b-01 | A7b-01 | A sentence highlighted in the knowledge panel (AI-extracted) is listed, copied and exported as a plain quotation under the verse reference, with no … |
| A9a-23 | A7b-03 | 'Continue reading' on the home page does not follow a song: after reading a song the card still offers the text read before it |
| A9a-20 | A7b-05 | 'Read offline' on My Atlas trusts a note in localStorage: after the browser has dropped the saved book it still says 'Saved · 16 files · 363 KB'; the checks … |
| A15-09 | A7b-11 | Highlights and private notes left on a device are sent into the account of the next reader who signs in there (bookmarks, reading time and progress are reset … |
| A8a-11 | A7b-14 | People who are waiting or blocked can write to the personal tables without limit (a note of 100,000 characters was accepted) |
| A9d-32 | A7b-22 | My Atlas has no link to Highlights & notes: the page is reached only through the menu, the footer, the ⌘K palette and the selection toolbar |
| A1b-24 | A7b-26 | 'Open in context' for a highlight whose passage is not shown (purport layer switched off) lands at the top of the page without a word |
| A1b-16 | A7b-42 | Import accepts a highlight whose page address starts with two slashes, so 'Open in context' becomes a link to another site |
| A8b-21 | A8a-09 | Anyone can make the site send sign-in e-mails to any address and use up the few messages per hour the whole project may send; the page itself announces the … |
| A8a-02 | A8b-01 | The data files are public on GitHub: the lock protects the site, not the texts (recorded owner decision, still open) |
| O-06 | A8b-01 | The lock protects the site but not the library: the repository that holds every text and every data file is public on GitHub |
| A2b-12 | A8b-08 | Owner question (not a defect): the letters name living people, sometimes with legal names and private matters — the only notice on screen is one line about … |
| A15-14 | A8b-10 | The embed page offers three copy-paste codes without a word that embeds are on hold while the library is private; the script variant even replaces the … |
| A8a-18 | A8b-23 | Idea: watch the live lock from outside on a schedule and tell the owner when it is off |
| A13-06 | A9a-01 | Pages with long lists open in the middle when reached from a scrolled page (Talks 8,812 px down, People, Dictionary, Śloka index, knowledge catalogues); Back … |
| A2a-01 | A9a-01 | Back from a talk opened far down the Talks list returns the reader near the top, not to the place left |
| A5b-16 | A9a-01 | After opening a source and pressing Back, a catalogue is several screens away from the entry that was opened |
| A5b-22 | A9a-01 | Question atlas: after reading an exchange in the talk, Back returns the list about 4,500 px further down — the question the reader came from is no longer on … |
| A5b-10 | A9a-02 | Four catalogue names in the menu differ from the page titles (“Questions” → “Questions the teachings answer”) |
| A7b-23 | A9a-02 | One page, three names: nav, footer and palette say "Highlights", the tab title "Highlights — Vāṇī Atlas", the h1 and breadcrumb "Highlights & notes"; the … |
| A9d-13 | A9a-02 | Names: 14 menu labels differ from the h1 of their page; the shortcuts sheet still says 'My dashboard'; one placeholder writes 'Krsna' |
| A13-21 | A9a-08 | Idea: one rule for phones - Back closes whatever is open |
| A10a-09 | A9a-12 | /songs/books and /songs/authors are read as a song called 'books' or 'authors': 'Song not found', a raw file path and two failed requests |
| A1a-06 | A9a-12 | Unknown book, chapter and verse-in-unknown-chapter pages show a raw file error instead of a helpful message |
| A2b-23 | A9a-12 | An unknown letter id shows a file path to the reader and a date in the tab title for a letter that does not exist |
| A3b-07 | A9a-12 | The unknown-place and invalid-date pages have no heading and keep the generic tab title; the unknown-journey page does it properly |
| A7a-31 | A9a-12 | An unknown songbook or author address has no page title: no h1 and the browser tab keeps the site's general title |
| A5b-12 | A9a-14 | A mistyped subject-area address says “The knowledge layer is being prepared” |
| A5b-19 | A9a-14 | An address with an unknown id is answered as “notes not prepared yet — the original is ready to read”, with a button to a page that does not exist |
| A15-12 | A9a-15 | Offline, a verse that was not read on this device before is announced as "Not in the corpus · Verse not found" — for Bg. 18.66 |
| A15-11 | A9a-17 | Offline, a page whose program file is not yet on the device says "The site was updated — reload to get the latest version": the wrong reason, and reloading … |
| A10d-21 | A9a-26 | docs/LOVABLE_DEPLOY.md says the theme boot script and the `robots` and `color-scheme` tags are "not mirrored today" on Lovable; the overlay's root route has … |
| A1a-16 | A9b-01 | The verse drawer is a modal dialog without a focus trap: Tab leaves it for the page behind |
| A2b-28 | A9b-01 | The verse drawer opened from a letter lets the Tab key walk out behind it, although it declares itself modal; on a phone the focus then sits on controls hidden … |
| A1b-09 | A9b-02 | The verse share dialog says it is modal but does not hold the keyboard: Tab leaves it and walks through the page behind the backdrop |
| A7a-06 | A9b-02 | Sing-along view (aria-modal dialog): Tab leaves it into the covered page, and after Esc the focus falls to the page body instead of the “Sing along” button |
| A1a-02 | A9b-03 | Focus and recitation sheet is announced as a modal dialog but keyboard focus stays on the hidden page behind it |
| A2a-30 | A9b-06 | The sort menus of Talks and Q&A (and the place menu) show no keyboard focus; the Save button shows only a faint tint |
| A2b-38 | A9b-06 | The Month picker on a person page shows no focus mark when reached with the Tab key (WCAG 2.4.7) |
| A7a-35 | A9b-06 | Keyboard focus is hard to see on two controls of every song page: “Save” (bookmark) shows only a faint fill, the marker's “Status” link only an underline — … |
| A4a-05 | A9b-07 | Single-key shortcuts (r, u, t, j, k, ., +, -, g …) cannot be switched off or remapped (WCAG 2.1.4 Character Key Shortcuts, level A) |
| A3a-32 | A9b-10 | The years without records (’48, ’54, ’59) are working buttons drawn at about 3 : 1 against the panel, in all three themes |
| A6a-37 | A9b-10 | The count inside the selected filter chip (“Waiting 44”, “All 1,566”) has a contrast of 3.2 : 1 in the light theme and 3.5 : 1 in sepia, at 12 px |
| A13-08 | A9b-29 | Many touch targets on a phone are well under 44 px (design rule R12) |
| A9d-14 | A9b-29 | R12 at 375 px: the footer's 40 text links are 16–17 px high on every page; the header's time-lens button is 42 px and the brand link 32 px high |
| A9d-15 | A9b-29 | R12 at 375 px: 1,497 standalone page controls are under 44 px (1,087 under 24 px) — by component |
| A1b-21 | A9b-33 | Idea: highlight and cite without a mouse - 'Mark this paragraph' on every paragraph, and a keyboard route to the toolbar |
| A1b-06 | A9c-01 | The dictionary, word and śloka pages jump while loading: layout shift 0.44-0.71 on /dictionary, 0.59-1.17 on a word page, 0.21 on /slokas (0.1 is the limit) |
| A2a-03 | A9c-01 | Talks list: layout shift 0.59–1.25 on every load — the footer appears under the small "Loading the talks…" box and is then pushed away |
| A2b-01 | A9c-01 | The four list screens jump on load: layout shift 0.59 (/letters), 1.07 (/people), 0.23–1.13 (person), 0.17–0.66 (network) at 375 px |
| A3a-13 | A9c-01 | /timeline shifts its layout while loading: CLS 0.42 at 1440 px, 0.67 at 768 px, 0.59 at 375 px (the footer is drawn under the short loading placeholder, then … |
| A3b-05 | A9c-01 | Layout shift while loading is far above 0.1 on every page of the area (0.25–1.34; 79 of 90 measured loads): the footer is first drawn right under the loading … |
| A4b-01 | A9c-01 | Every Explore picture and the constellation jump while loading: layout shift 0.23–0.50 at 1440 px, 0.44–0.89 at 768 px, up to 0.67 at 375 px |
| A5a-15 | A9c-01 | Layout shift on every knowledge page: CLS 0.26-0.87 on load (limit 0.1) - the site footer starts under the short loader and is pushed down when the page arrives |
| A5b-17 | A9c-01 | While a page loads, the site footer is on screen and is then pushed away: layout shift 0.26–1.17 on every knowledge page at 1440 and 768 px |
| A6a-22 | A9c-01 | Every coverage and provenance page shifts while loading (CLS 0.3–0.8): the footer jumps into the first screen under a short loading state and is pushed out … |
| A7a-20 | A9c-01 | Layout jumps while the songs coverage pages load: CLS 0.38–0.73 on /pipeline/songs and 0.19–0.38 on /stage4/s/:id |
| A7b-31 | A9c-01 | While /me loads, the site footer is drawn directly under the header and then jumps out of view (layout-shift score 0.70) |
| A3b-26 | A9c-08 | Every page of the area downloads the whole talks and letters indexes (3.2–3.8 MB of JSON, about 0.6 MB compressed) to show one place, one day or one month; the … |
| A9a-11 | A9d-03 | Collection colours used for other things in the shell and on the home page (rule R2): the 'Explore' tile of the 404 page uses the old songs colour, the home … |
| A9a-35 | A9d-08 | Home page against the shared rules: two primary buttons in one screen (R6), nine section headings written by hand in two sizes with no .h-section and no .label … |
| A9b-24 | A9d-16 | Text under 12 px on every phone page: the five tab-bar labels (11 px) and four footer texts (10–11 px), plus 163 texts in the content of 18 page types (design … |
| A3a-23 | A9d-17 | R7: the selected single year in the lens panel is a solid accent tile — the look reserved for the primary button, which sits two rows below it |
| A5a-20 | A9d-22 | R11: charts with fewer than five marks or that repeat the list beside them - the year chart is drawn for 16,689 of 28,068 concepts with 1-4 bars; the … |
| A8a-16 | O-01 | Pages are sent without any framing or content-security header: the administrators' page can be shown inside a frame on any site |
| A8b-04 | O-01 | No frame-ancestors and no X-Frame-Options: the sign-in page and the administrator's approval page can be put in a frame by any website |
| A8b-05 | O-01 | No Content-Security-Policy and no Permissions-Policy; the security headers that are present come from the hosting, not from the application |
| A8b-22 | O-02 | The public title of the site reads 'Vāṇī Atlas — The Prabhupāda Corpus': the name without 'Śrīla', against the wording rule |
| A8a-24 | O-03 | The signed-out page names a social image on a public storage host that the hosting adds by itself; nobody has looked at what that picture shows |
| A8b-14 | O-03 | The preview picture of every shared link is a screenshot the hosting makes and keeps on a public storage host — outside the repository, outside the lock, and … |
| A8a-23 | O-04 | The published site serves a file from outside the build's public folder (/package.json); whether the server files beside it, which name the data repository … |
| A8b-19 | O-04 | The hosting serves the build's own bookkeeping files to everyone, static files carry no 'noindex' header, and a missing file under /assets/ can answer 200 with … |
| A14-17 | O-07 | After release 14 two files anyone can fetch still describe the inside in technical words: robots.txt names the data folders and pages, sw.js says 'The corpus … |

## Fixed by the builders while the review ran (§10 of the report)

| Id | Title |
|---|---|
| A10d-01 | HANDOFF.md's first status line still says "Last updated 5 December 22:40 UTC (release 7 live; six builders at work)" — its own §5 says release 13 (01:01) and §6 says nothing is … |
| A10d-24 | At the reviewed commit ten places in five documents still gave the behaviour tests as "48 flows over 47 rows" (the suite had 49 over 48), the status report said "all 81 addresses" … |
| A2b-03 | HANDOFF §6 still lists the 1947 letter to Mahatma Gandhi with a layout shift of 0.71 at 375 px — measured now: 0.003, 0.003, 0.006 |
| A3a-08 | The lens panel scrolls away into empty space: the hidden table for screen readers keeps its full height (792 px) inside the scrolling dialog |
| A4b-33 | At the reviewed commit talk and letter pages have no 'Close in meaning' block (verse pages and prose chapters have it), although the index holds every talk part and letter |
| A8b-30 | Sign-in page: the total 'Words' carries the colour of the conversations collection, and the totals are fixed figures that nothing compares with the index at release time |
| O-05 | On a phone the host's "Edit with Lovable" badge lies over the "Email me a sign-in link" button of the sign-in page |

## Withdrawn

| Id | Title | Why |
|---|---|---|
| A10b-40 | Question atlas names who asked (9,905 questions by a named person) but the name does not lead to that person's page | withdrawn by the orchestrator after checking the code and the data: the asker's name is a link to the person's page for the 9,905 of 16,901 questions that carry a person (src/features/kg/asked/AskedList.tsx:64-65; counted in public/kg/asked/*.json); the reviewer looked at the first rows of 1966, none of which has one |
