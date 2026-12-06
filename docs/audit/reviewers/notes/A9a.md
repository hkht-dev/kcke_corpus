# A9a — notes: the shell, the home page, error pages, offline

Reviewer A9a · 6 December 2026 · tracker rows 11.3 (shell), 10.1, 11.8 (home), 1.6 (display).
Builds: the reviewed commit `4274632bd` on port 4917 (plain build, no lock); the newest plain build `c2ee82182` on port 4933 for
the re-checks of brief §10; release 14 (`1814c1f3c`) by its diff and by the lock reviewer's signed-out capture
(`S/shared/live/head_r14.txt`) — it changed only the page head and the manifest in my area. One browser: Chromium.
Result: **37 findings** (1 high, 8 medium, 28 low; 5 of them ideas; 1 already fixed in the newest commit) in `S/findings/A9a.jsonl`, 4 matrix lines, 10 connection
lines. All evidence is in `S/agents/A9a/` (`E/` below). The result files are regenerated from `E/findings_src.py`,
`E/matrix_src.py`, `E/connections_src.py`.

## (a) What I checked

| What | Routes × widths × themes | Script → result |
|---|---|---|
| Menu links against the h1 of the page they open | 38 links · 1440 px · dark | `nav_table.cjs` → `nav_table.json` |
| Current-section marking (menu group and item, phone tab, phone menu entry) | 64 addresses · 1440 and 375 px | `active.cjs` → `active.json` |
| Mega-menu by mouse and keyboard (hover, click, arrows, Esc, Tab, click outside), search field and palette, time-lens chip | 1440 px · 34 scripted checks | `menus.cjs` → `menus.json` |
| Header on one line, no sideways scroll | 21 widths, 320–1920 px | `menus.json`, `phone.json` |
| Display menu (themes, reading size, persistence, no flash on a hard load, `t` key, corrupt stored settings, first visit with system light / dark), reading size on 11 kinds of page | 1440 px and phone sheet · three themes | `display.cjs`, `display2.cjs` → `display.json`, `display2.json` |
| Phone menu sheet and tab bar (focus kept inside, Esc, focus return, Back gesture, target sizes, text sizes) | 375 px · dark, light, sepia | `phone.cjs` → `phone.json`, `shots/sheet1.png`, `sheet2.png` |
| Footer (same 38 links, same order; buttons) | 1440 and 375 px | `nav_table.json`, `home_shots.json` |
| Where a new page starts after coming from a scrolled page | 5 routes × 2–3 trials on each build · 1440 and 375 px; once more with reduced motion on the newest build | `scroll.cjs`, `scroll2.cjs`, `recheck.cjs`, `scroll_rm.cjs` → `scroll2.json`, `recheck_4917.json`, `recheck_4933.json`, `scroll_rm.json` |
| Unknown addresses and unknown ids | 34 addresses · 1440 px · dark | `errors.cjs` → `errors.json`, `shots/notfound/` |
| Failing data request (talks list, home, verse — each twice); a page that throws (twice); a code file that cannot be fetched (aborted, 404, HTML answer, failing once) | 1440 px · dark | `errors2.cjs`, `crumbs.cjs`, `home_fail_new.cjs` → `errors2.json`, `home_fail_new.json`, `shots/errors/` |
| Service worker and offline: what is kept after 1, 2 and 15 pages; save and remove a book; 31 addresses offline (two rounds, fresh contexts); first visit then offline (twice); the saved book read 1 → 11 offline; the jump palette offline; `/me` after the cache was dropped | 1440 px · dark · service workers on | `offline.cjs`, `offline2.cjs`, `first_offline.cjs` → `offline_1.json`, `offline_2.json`, `first_offline.log`, `shots/offline/` |
| Home page: every block against the data files, 32 links, Surprise buttons, new against returning reader | port 4933 · 1440 px | `home.cjs` → `home.json`, `home.log` |
| Home page layout: sideways scroll, what the tab bar covers, small targets, small text, layout shift while scrolling | port 4933 · 1440 / 768 / 375 px × dark / light / sepia (nine full-page screenshots, read by eye) | `home_shots.cjs`, `home_cls.cjs` → `home_shots.json`, `home_cls.json`, `shots/home/` |
| Breadcrumbs (33 links followed, touch areas hit-tested), tab bar over the page end, progress line | 30 kinds of page · 375 px · dark | `crumbs.cjs` → `crumbs.json`, `shots/crumbs/` |
| Re-checks on the newest build (brief §10) | port 4933 | `recheck.cjs`, `final_new.cjs`, `home_fail_new.cjs`, `rules.cjs` → `recheck_4933.json`, `final_new.json`, `home_fail_new.json`, `rules.json` |
| Design-rule measurements on the home page and the 404 page | port 4933 · 375 and 1440 px · dark | `rules.cjs` → `rules.json` |
| Time-lens control of the header: opens inside the screen, focus, Esc, panel height, sizes of its controls on a phone | both builds · 1440 and 375 px | `lens.cjs`, `lens2.cjs` → `lens.json`, `lens2.json`, `shots/recheck/lens_*.png` |

Read, not run: `public/sw.js`, `public/manifest.webmanifest`, `public/robots.txt`, `index.html`, `src/features/me/{offline.ts,Tracker.tsx,MePage.tsx,access.ts}`,
`src/features/shell/stale.ts`, `src/components/{Layout.tsx,RouteError.tsx,NotFound.tsx,ui.tsx}`, `src/components/shell/*`, `src/features/home/Home.tsx`,
`lovable/overlay/src/routes/__root.tsx`, `docs/LOVABLE_DEPLOY.md`, `docs/DESIGN_RULES.md`, tracker rows 1.6, 10.1, 11.3, 11.8 (newest text in `S/docs-r14/`).
Shared results used: `S/agents/A11/smoke-all/` (home and not-found screenshots; 82 routes), `S/agents/A11/flows-desktop-1/report.json` (49 flows),
`S/shared/live/home.html` and `head_r14.txt` (published head, signed out), `S/shared/delta/`.

**Found in order** (so that nobody repairs what works):
- Menus: all 34 behaviour checks pass (hover, click, Enter, Space, arrows, Home, End, Esc, the skip link as first Tab stop); the current section is marked rightly for all 64 addresses; the header stays on one line at all 21 widths; the footer and the phone menu carry the same 38 links in the same order.
- Themes are kept across reloads without a flash of the wrong theme; the `t` key cycles; corrupt stored settings do not break the page.
- A code file that cannot be fetched: exactly one automatic reload, then a screen with Reload and Go home; never a loop (4 ways tried); after repair Reload shows the page. A page that throws: the error stays inside the layout, the next navigation clears it.
- The service worker is active in a production build and controls the first visit; a saved book reads offline from its first to its last text; every text opened before opens again offline; "Remove from this device" works.
- Home page: every figure equals the data files (six counters, eleven tiles, verse of the day, "Most discussed", knowledge figures); all 32 links land on a page; no sideways scroll and nothing behind the tab bar at three widths in three themes; no console error, no failed request; layout shift 0 at reader speed.
- Breadcrumb links all lead to a page and each has a 44 px touch area on a phone; the progress line runs on every page change.
- The time-lens panel opens inside the screen at 1440 and 375 px, takes focus, closes on Esc and returns focus to its chip; on the newest build it no longer scrolls on into empty space (A9a-36, fixed).

## (b) Design rules R1–R12 in my area (docs/DESIGN_RULES.md)

| Rule | Verdict | Evidence (one line) |
|---|---|---|
| R1 width | n.a. | The area has no landing / detail pair; header and footer are one component on every page (`src/components/Layout.tsx`). |
| R2 colour | **fail** | 404 page's Explore tile uses the old songs colour (`NotFound.tsx:16`), two slips on the home page (`Home.tsx:278,450`) — A9a-11; the accent is the same amber as the verses colour in all three themes (`index.css:110-111`), eight of eleven home tile figures look alike — A9a-34. |
| R3 / R4 headings and labels | **fail** | Home: nine h2 by hand in two sizes at 1440 px (30 px × 6, 24 px × 3), 0 `.h-section`, 0 `.label` (`rules.json`) — A9a-35; four kinds of page answer an unknown id with one line and no h1 — A9a-12. The h1 of home, 404 and error screen are hand-made (hero pages; not through `PageHeader`). |
| R5 cards | pass, one note | Home uses `.card` 30 times; shadows are `shadow-e*` except the hero search box (`Home.tsx:106`, a hand-made accent glow) and three glow marks of the current menu item (`MegaNav.tsx:74,112`, `MobileNav.tsx:25`). |
| R6 buttons | **fail** (home) | Two `btn-primary` on one screen of the home page: "Read with purport" and "Surprise me", 263 px apart at 1440×900 and 344 px at 375×812 (`rules.json`) — A9a-35. 404 page and error screen: one each. No hand-made `bg-accent` button in shell or home. |
| R7 selected state | pass, one note | Current menu item, phone menu entry, catalogue chip and chosen theme all use accent on `--accent-soft` (`MegaNav.tsx:106,123`, `MobileNav.tsx:70,82,96`, `DisplayMenu.tsx:34`); the tab bar marks the current tab with accent text and a bar. Note: the chosen year in the time-lens panel is solid accent (`TimeLens.tsx:548`), the look the rule keeps for the primary button. |
| R8 AI notice | pass, one note | Home knowledge tile uses `<KgNotice/>` (`Home.tsx:434`). The Knowledge menu group carries the same words through its own component (`NoteChip.tsx`, `nav.ts:57`: "AI-extracted · pending review", a dot instead of the comma) in header, phone menu and footer. |
| R9 measure | pass | No display-face text beyond two lines on home (375 and 1440 px) or on the 404 page (375 px); verse of the day is Source Serif 17 px on a phone, 20 px on a desktop (`rules.json`). |
| R10 stat tiles | **fail** (home) | No `<Stat>` in `Home.tsx`: the six hero counters are a hand-made list (in ink), the eleven tiles draw their figure in the collection colour or the accent (`Home.tsx:370,407`; `rules.json`) — A9a-35. |
| R11 charts | pass, one note | "The pulse of the corpus": title, 14 columns, text alternative ("Talks and letters per year …"), 11 px ticks. "Where the words are" is a four-part bar (the rule asks for five marks) beside its own list. |
| R12 phones | **fail** | Shell: Close menu 36 px, six catalogue chips 36 px, time-lens chip 42 px, tab labels 11 px — A9a-05 (the logo link is 44 px since release 12). Home: 15 controls under 44 px; footer on every page: 38 site-map links 16–17 px high; hero pill 11 px — A9a-29. Time-lens panel: 31 year buttons 27×24 px with 11 px figures, six period chips 28 px — A9a-37. Breadcrumb links pass (44 px touch area). |
| Names (nav label = page h1) | **fail** | 17 of 38 menu entries differ from the h1 of their page, 14 without a ruling — A9a-02; 16 breadcrumb labels differ from the h1 of their target (`crumbs.json`); the manifest shortcut says "My reading" for "My Atlas" — A9a-24. |

## (c) Accessibility notes

- **Menus.** Group buttons carry `aria-expanded`; Esc closes and returns focus; arrow keys move; the current page has `aria-current="page"` in menu, tab bar and phone menu (64 of 64 right). Tab past the last link of a panel leaves the panel open (A9a-07).
- **Phone menu sheet.** A dialog that keeps focus inside, closes on Esc and returns focus to "Open menu". The Back gesture leaves the page instead of closing it (A9a-08). Close button 36 px (A9a-05).
- **After a page change** focus is on `<body>` and nothing is announced (A9a-32). The skip link "Skip to content" is the first Tab stop (checked).
- **Where the page starts.** From a scrolled page the next page can open far down — on the reviewed build the Talks tab opened at the foot of the list; a screen-reader or keyboard user is not affected in focus order, a sighted phone reader is lost (A9a-01).
- **Errors.** The error card inside a page has `role="alert"`; the full-page error screen has no alert role and takes no focus, and both show raw technical text (A9a-18). A failed load on a reading page has no "Try again" (A9a-15); offline nothing says "offline" (A9a-19).
- **Breadcrumbs.** `nav[aria-label="Breadcrumb"]` on 27 of 30 kinds of page; one trail has two `aria-current`, the talk page none, the song page none (A9a-28).
- **Targets and text on phones.** See R12 above (A9a-05, A9a-29). Zoom is not blocked (viewport without a zoom limit in `index.html` and in the published head).
- **Reading size.** The control reaches only part of the reading text (verse page 57 %, song 54 %, concept page 2 %, Q&A 0 % of the characters) (A9a-06).
- **Theme.** A first visit ignores the device's light / dark setting (A9a-04). The search hint shows the Mac key "⌘K" on every platform (A9a-25).
- **Decorative parts**: the progress line and the menu's icons are `aria-hidden`; the glow marks of the current item are empty elements. The home screenshots were taken with reduced motion. Readers with "reduce motion" on do not meet the scroll fault (3 of 3 trials at the top).
- Not judged here: contrast pairs, screen-reader speech, forced colours (other reviewers).

## (d) Figures

- Menu: 5 groups, 32 entries + 6 catalogue links = 38 links, the same in header, phone menu and footer (the tracker says 35). 17 of 38 labels differ from the page's h1.
- 64 addresses: current section marked rightly in all. 21 widths: no sideways scroll. 34 menu checks: all pass.
- New page after a scrolled page, share of trials that start at the top — reviewed build: Talks tab 0 of 2 (landed at 291,541 and 291,460 px), menu → Letters 1 of 2, phone menu → Letters 1 of 2, menu → People 0 of 2, control `/read` 2 of 2 (first run: `scroll2.json`). Newest build: Talks tab 3 of 3, menu → Letters 0 of 3 (844 / 688 / 844 px), phone menu → Letters 1 of 3, menu → People 2 of 3, control 3 of 3. With the device's "reduce motion" on (smooth scrolling is then off, `src/index.css:412`) menu → Letters starts at the top in 3 of 3 trials, without it at 844 px in 2 of 2 (`scroll_rm.json`): the smooth scroll is the cause.
- Reading size, share of a page's characters that change size (reviewed build, `display2.json`): prose chapter 98 %, talk 97 %, chapter 90 %, letter 89 %, verse page 57 % (the 18 px reading text scales, the 12–16 px parts around it do not), song 54 %, knowledge concept 2 %, Q&A 0 %; the verse drawer is fixed at 0.92. Newest build: talk 97 %, letter 86 %, Q&A 0 %.
- 34 unknown addresses: 5 reach the "not in the corpus" page; unknown ids are answered in six ways, ten kinds of page with a raw "404 /corpus/…json" line.
- Error cards: 58 `<ErrorState>` in `src`, 12 with "Try again".
- Code file that cannot be fetched: 1 automatic reload in each of 4 ways, 0 further reloads in 6 s.
- Service worker: after the first page 4 shell files, 5 code files, 1 text; after 15 pages 23 index files, 9 texts, 93 code files = 10.4 MB; after saving The Nectar of Instruction (16 files, 363 KB, 2.2 s) 14.2 MB. The build has 207 code and font files against a cap of 250 in the code cache; the index cache has no cap (`public/index` is 80 MB in 3,574 files); texts are capped at 300.
- Offline: 25 of 31 addresses open; 6 fail (knowledge hub, concept page, a verse, a chapter and a talk never opened, Q&A). First visit then offline: an empty page in 2 of 2 fresh contexts; after two visits the home page opens.
- Home (newest build): six counters = manifest (20,301 verses, 3,854 talks, 6,582 letters, 402 book chapters, 19.3 M words, 112 places); 11 tiles; 32 distinct links, all good; 4 of 4 Surprise draws on real texts; "Continue reading" follows 5 of 8 kinds of page tried (not song, dictionary word, concept). Page height 4,799 / 7,574 / 7,924 px at 1440 / 768 / 375 px. Layout shift on a phone: 0 at 600 px/s (twice), 0.23 when flung at 1,600 px/s; desktop 0.011.
- Breadcrumbs: 27 of 30 kinds of page; 33 links, all good; touch area 44 px.
- Time-lens panel: scroll height 1,279 px for a 504 px panel on the reviewed build, 504 / 504 on the newest; on a phone 37 of 42 buttons under 44 px (31 years 27×24 px, 6 period chips 28 px high); 41 texts under 12 px.

## (e) Not checked, and why

- **Safari, Firefox, any real phone** — only headless Chromium is here. So: the iPhone status bar (`black-translucent` without `viewport-fit=cover`), the install prompt and the installed app, the frosted header on a real graphics card.
- **The locked build** — my server is the plain build: the gate splash, the home page behind the lock, and the service worker together with the access pass belong to the lock reviewers. Sign-out removal of kept copies was read in the code only (`src/features/me/access.ts:71-100`).
- **The published site** — no live requests from me. Not checked there: the service worker on the Lovable hosting (a server renders the page first; the worker would keep the last navigated HTML as its shell), the first-visit-offline case with a real HTTP cache (the review server sends `no-store`), the hosting's own "Page not found" and "This page didn't load" components (`lovable/overlay/src/routes/__root.tsx:25-84`), and what the link-preview picture shows that the hosting adds to the page head (`S/shared/live/head_r14.txt`: `og:image` on a public storage host).
- **The splash while the site's code arrives** (`SiteSplash`, `src/App.tsx`) — on a local server it is on screen too briefly to judge; read in the code only. It is drawn by the code itself, so a shell without its code is a blank page (A9a-27).
- **An update with a real second deployment** — the update path was read in the code (`skipWaiting`, `clients.claim`, network-first navigations, one reload for a stale tab); there is no "new version" notice.
- **Cache growth over days**, eviction once the app passes 250 code files (the cap drops the oldest entry first, which would be the entry files) — by code only.
- **The scroll fault at tablet width.**
- **Light and sepia by eye for all 82 smoke pages** — only shell, home, 404 and error screens were looked at in three themes.
- **The About page** beyond following its link; **README wording** (row 11.8's to-do) — documents are another reviewer's.
- **Contrast, print, high contrast, forced colours** — not repeated (other reviewers; the project's flow `1.6-display` passes in the shared results).
- No project flow covers: the mega-menu, the footer, where a page starts after navigation, unknown ids, the error screen, the stale-code recovery, offline reading (`S/agents/A11/flows-desktop-1/report.json`: 49 flows, none of these).

## (f) Five best upgrade ideas (each is also an `idea` finding)

1. **An offline library worth the name** (A9a-30): on My Atlas a list of what is on this device with size and a storage meter, "Save for offline" on any chapter, talk series or journey, an "Offline" sign in the header, and error states that say "you are offline" instead of "not found". The helpers `verifyOffline`, `deviceStorage` and `warmAppShell` are already written.
2. **Announce page changes** (A9a-32): move focus to the new page's h1, or announce its title, after every navigation.
3. **Two front doors on the home page** (A9a-33): "Start here" with three guided journeys for a new reader; for a returning reader a personal row — continue each kind of reading, today's goal, the next stop of a journey.
4. **An "Auto" theme** that follows the device and is the default for new readers (A9a-31).
5. **Back closes the phone menu** (A9a-08): the sheet takes a history entry, as native apps do.

Also proposed inside the findings: one shared "not found / could not load / offline" state with "Try again" (A9a-12, A9a-15, A9a-19); project flows for menu label = h1, page start after navigation, stale-code recovery and offline reading, so that these stay checked at every release.
