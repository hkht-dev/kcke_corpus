# A7b — My Atlas and the reader's own data (area A7) — notes

Reviewed commit 4274632bd, plain build served at http://127.0.0.1:4914 (no database, no sign-in, lock off); the newest
commit c2ee82182 was tried on http://127.0.0.1:4936 for everything that touches talk and letter pages (see the re-check section).
Scratch folder with every script, result file, download and screenshot: `/tmp/claude-0/s/691897617006/scratchpad/audit/agents/A7b/`.
The machine was shared and heavily loaded (load average 30–55) for the whole review: nothing that failed only by timing was
made a finding; such steps were run again (they are named in (e)).
Findings: 42 (critical 1, high 1, medium 17, low 23); by kind: design 10, defect 9, idea 5, claim-mismatch 4, gap 3, security 3, data 2, a11y 2, docs 2, not-connected 1, perf 1. Tracker rows 8.1, 8.2, 8.3, 8.4, 12.2.

## (a) What I checked

**Routes × widths × themes.** `/me` with data (11 days, 45 bookmarks of 20 kinds, 6 highlights, device traces), `/me` empty,
`/me/highlights` with data and empty, `/login` — each at 1440×900, 768×1024 and 375×812 in dark, light and sepia = 45 loads
(`t4_matrix.cjs` → `t4_matrix.json`, `shots/<state>.<width>.<theme>.png`). All 45 loaded at the first attempt: no sideways
scroll, 0 console errors, 0 failed requests, 0 controls without a name, headings in order (one h1, h2 per card).
Screenshots looked at by eye (21): /me with data at 1440 dark (top and full page), 1440 sepia, 768 light, 375 dark (full page
in strips); /me empty at 375 sepia (full page); /me stale after midnight; /me/highlights at 1440 light, 768 dark, 375 sepia
(full page), with real highlights at 1440 dark, and with the AI paraphrase listed; /login at 1440 dark and 375 light; the
knowledge page with the selection toolbar open; the verse page with the toolbar open on a point inside the "Knowledge layer"
box, and that point as it is then listed on /me/highlights; /me/highlights after an import with an off-site address (the card looks
like any other) and with a slash-backslash address (the error screen); the shortcut list; the More menu.

**Scripts (all in the scratch folder; Chromium through the shared helper).**

| Script | What it does | Result file |
|---|---|---|
| `t1_tracker_real.cjs` | reading time in real time: 70 s active, 80 s idle, hidden tab, visible again | `t1_tracker_real.json` |
| `t2_tracker_clock.cjs` | controlled clock: India time, midnight roll-over, 5-second sample, section and page per route, /me over midnight | `t2_tracker_clock.json` |
| `t3_me_seeded.cjs` | every figure of /me against known stored data; goal, periods, chips, note, remove/undo, export, delete, storage keys before/after | `t3_me_seeded.json`, `dl/my-data.json`, `dl/bookmarks.json` |
| `t4_matrix.cjs` | the 45 loads above with metrics | `t4_matrix.json` |
| `t5_real_use.cjs` | real use from an empty browser: read 6 pages, bookmark 11 kinds of page, 3 highlights, follow every link of /me and /me/highlights and come back, filters, exports, import, delete, undo | `t5_real_use.json`, `dl/highlights.md`, `dl/highlights.json` |
| `t6_misc.cjs` | storage full (×2), storage blocked (×2), 8 malformed stored values, two windows (×2), /login + menu + shortcut + palette + /admin/access, tab bar, keyboard focus (×2), service-worker caches around "Delete my data" (×2), midnight (run 2) | `t6_misc.json`, `t6_misc_T_L_K_C_M.json` |
| `t7_more.cjs` | highlight on knowledge pages (×2), reading inside the chapter page, offline card after the cache is gone (×2), Back to a filtered list, import messages | `t7_more.json`, `t7_more_H.json`, `t7_more_O.json`, `t7_H_first_attempt.json` |
| `t8_cls.cjs` | which element moves while /me, /login, /me/highlights, /read load (run twice) | `t8_cls_first.json`, `t8_cls.json` |
| `t9_targets.cjs` | every control under 44 px and text under 12 px inside `<main>` at 375 px | `t9_targets.json` |
| `t10_kg_quote.cjs`, `t11_kg_brief.cjs` | an AI paraphrase on `/knowledge/unit/v/BG_2_13`: toolbar, stored highlight, list, copy, Markdown and JSON export (×2) | `t10_kg_quote.json`, `t11_kg_brief.json`, `dl/kg_point_run1.md` |
| `t12_recheck.cjs` | newest build: bookmark and reading time on a talk and a letter page, two windows, "Open in context" with a missing passage, the letter notice as part of a highlight, labelled blocks of verse / talk / letter pages | `t12_recheck_new.json` |
| `t13_other_works.cjs`, `t15_close_text.cjs` | the "Close in meaning" block on verse, talk and letter pages: what it holds and how a selection inside it is cited (both builds) | `t13_other_works_old.json`, `t13_other_works_new.json`, `t15_close_text.json` |
| `t14_kg_on_page.cjs` | the "Knowledge layer" box on the verse page and the letter page: open it, select the first AI point, toolbar citation, stored highlight, list, list citation (×2 on each build) | `t14_kg_on_page_old.json`, `t14_kg_on_page_new.json`, `shots/kgpanel_*` |
| `t17_import_offsite.cjs`, `t17b_import_crash.cjs`, `t17c_import_click.cjs` | Import on /me/highlights with entries whose address is not a page of the site (two slashes; slash-backslash; a typing slip; a control): what is listed, where "Open in context" leads (non-local requests blocked and recorded), whether the page survives and how the reader can recover | `t17_import_offsite.json`, `t17b_import_crash_old.json`, `t17c_import_click.json`, `dl/import_case_*.json` |
| `t16_name_spelling_sample.py` | reads 120 mirrored knowledge files of each set and counts how the summaries spell the name (out of area, read only) | `t16_name_spelling_sample.json` |

**Code read line by line:** `src/features/me/` (Tracker, store, sync, mydata, paths, stats, MePage, LoginPage, charts, offline,
access §signing out), `src/features/highlights/` (store, sync, HighlightsPage, dom, QuoteCard, SelectionToolbar in part),
`src/components/BookmarkButton.tsx`, `shell/nav.ts`, `Shortcuts.tsx`, `public/sw.js`, the four files in `supabase/migrations/`,
`docs/LOVABLE_SUPABASE.md` (§1, §6, §8, §9, §12), `docs/DESIGN_RULES.md`, the 2026-12-05 design review (D47, D110–D114),
`scripts/qa/flows/me.mjs`. Shared results used: the behaviour-test reports of A11 (8.1-time, 8.2-dashboard, 8.4-bookmark pass
on desktop twice and on mobile; 8.5-highlight passes on desktop, skipped on mobile) and the crawl of A10a (/me and
/me/highlights are linked from all 1,101 other pages through header and footer; /login from none in the plain build).

**What works (verified, no finding).**
- Reading time: unit is seconds; 70 s of active reading → 70 s; the hidden tab adds nothing; the day key is the local date
  (01:02 in India on 7 December is filed under 2026-12-07, not under the UTC date); a session across midnight is split
  75 s / 75 s; time is filed per section and per page; `/me` and `/login` are not counted.
- Every figure on /me agreed with the stored data: 11 min today; streak 3, longest 4; this week 2 h 25 min, last week 10 min;
  all time 3 h 52 min since 1 November 2025; year calendar 371 squares from 1 December 2025 to 6 December 2026 with 9 days and
  3 h 35 min; 30 days 2 h 35 min with a 0/60/120-minute axis and a table alternative of 30 rows; time by section 7 days /
  30 days / all time (percentages add up to 100); progress 9 %, under 1 %, 100 %, 33 %; goal 15 → 10 → 5 (minus disabled) → 20
  and the calendar legend follows the goal.
- Bookmarks: the Save button works and survives a reload on verse (BG and SB), chapter, prose chapter, talk, letter, song,
  place, person, word and concept pages; all 11 links from /me land on the right page and Back returns to /me; 20 kinds are
  labelled in words, an unknown kind is shown plainly; the AI notice appears when a knowledge item is listed; markup in titles
  and notes is shown as text; chips, "Show more", note editing (diacritics kept), remove with Undo, export.
- Highlights list: 3 of 3 real highlights open in context, in view and painted, and Back returns; colour, notes and search
  filters (diacritics and case folded); Markdown and JSON export; import of the site's own export (duplicates are recognised:
  "Imported 0 new · 6 already here"; what Import does with addresses that are not pages of the site is finding A7b-42); delete
  with Undo, delete all with a confirmation and Undo.
- Export and delete: `vani-atlas-my-data-YYYY-MM-DD.json` holds everything the stores hold (time per day and per page, opened
  lists, bookmarks with notes, highlights, device-only traces, an "about" text). "Delete my data" asks first, names what stays,
  and then: `vani-last`, `vani-reader-pos`, `vani-talk-pos`, `vani-palette-recent` are removed; `vani-time`, `vani-saved`,
  `vani-progress`, `vani-highlights`, `vani-journeys` are back to their empty state (goal back to 15); no IndexedDB and no
  cookie is used; the page then says "Nothing about your reading is held on this device" and disables both buttons.
  What is NOT cleared: the service worker's caches (finding A7b-06). Theme and lens settings stay, as the page says.
- `/login` in the plain build is honest: "Not configured yet — Sign-in has not been switched on for this copy of the site.
  Nothing is lost…", one button "Open My Atlas" → /me; no "Sign in" link is offered anywhere; `/admin/access` says "Access
  control is switched off". The More menu, the footer, the palette, `g m`, the header ring and the tab bar's "Me" all open /me.
- Two tabs of one browser: a bookmark made in one appears in the other at once and time from both is kept (no lost update).
- On verse and letter pages the toolbar's own "Copy with citation" names the box the words came from: a point of the knowledge
  box is copied as “…” — Bg. 2.13, knowledge layer — AI-extracted, pending review · link. (What is lost afterwards — in the
  stored highlight, the list and the exports — is finding A7b-01.)
- The "Close in meaning" cards on verse, talk and letter pages show the title, kind and date of the other text only — no passage
  of another work is printed there, so no words of another text can be taken as words of the page (`t15_close_text.json`).
- Storage not available at all: every page still works from memory (no error screen).

## (b) Design rules R1–R12 for /me, /me/highlights, /login

| Rule | Result | Evidence |
|---|---|---|
| R1 width | pass | all three pages use the site column (168–1272 px at 1440); /login keeps a narrow inner card — `shots/me_seeded.desktop.sepia.png`, `hl_seeded.desktop.light.png`, `login.desktop.dark.png` |
| R2 colour | partly | time by section, progress rings and bookmark dots use the collection colours (all scripture one colour); but the four highlight inks are the same four hues as verses / talks / books / letters (finding A7b-33); songs have no row at all (finding A7b-03) |
| R3 / R4 headings and labels | pass | h1 through the page header with eyebrow "Your reading"; one h2 per card; small capitals only as labels — `t4_matrix.json` headings |
| R5 cards | pass | cards and stat tiles are the shared ones; no stray shadows seen in three themes |
| R6 buttons | pass | one primary button per view ("Open My Atlas" on /login; none on /me, where all actions are equal); the delete button is a quiet danger button |
| R7 selected state | pass | period switch, chips and colour filters use the tab look; `aria-pressed` set |
| R8 AI notice | fail | /me shows `<KgNotice/>` above bookmarks of knowledge items; /me/highlights shows AI-extracted text — taken from a knowledge page or from the "Knowledge layer" box of a verse or letter page — under the name of the verse or letter with no notice, and copies and exports it as a quotation (finding A7b-01) |
| R9 measure | pass | quoted passages on /me/highlights in the serif reading face at 17 px; notes in the interface face |
| R10 stat tiles | partly | tiles are `<Stat>` with the number in ink; but "min to go" contradicts "min today" (A7b-02) and "reading days" has two values (A7b-19) |
| R11 charts | pass | year calendar, 30-day bars and section bars each have a title, a unit and a legend; linear scales; the 30-day chart has a table alternative; empty charts are replaced by a sentence. The year calendar has no table alternative (A7b-21) |
| R12 phones | partly | /me passes (143 controls, only one-line bookmark rows are 40 px; chart ticks 11 px as allowed); /me/highlights fails: 31 of 41 controls under 44 px and action rows wrap (A7b-30); /login passes |
| Names | partly | "My Atlas" in nav, h1, breadcrumb, palette and footer; tab bar "Me"; but "My dashboard" in the shortcut list and "Highlights" vs "Highlights & notes" (A7b-23) |

## (c) Accessibility notes
- Landmarks and headings are in order on all three pages; every control has a name (0 unnamed in 45 loads); the header ring is
  named "Today's reading: 11 of 15 minutes. Open My Atlas"; chips and period buttons expose `aria-pressed`.
- The year calendar is one picture with a summary label; its 371 squares cannot be reached by keyboard and there is no table
  (A7b-21). The 30-day chart has "Show the 30 days as a table". Section bars are real links with the figures in their names.
- Focus: opening a note puts focus in the text box; Esc and "Done" close it but focus falls to `<body>`; the same after removing
  a bookmark, and "Undo" (9 seconds) is not the next stop (A7b-20). The delete confirmation moves focus to "Keep it" (the safe
  choice). The note pop-up on reading pages is a non-modal dialog with a name; Esc closes it.
- Status messages ("Removed … Undo", "Deleted from this device.", import results) are `role="status"`.
- Colour is never the only carrier on /me (every bar and ring has its figure in words); on /me/highlights the colour chips show
  a dot and a count only, but are named "Teal highlights (2)" for assistive technology — sighted readers get no word for the ink.
- The selection toolbar cannot be reached by keyboard (documented in tracker row 8.5; not re-reported).
- Not checked: a real screen reader, touch selection on a phone, 200 % zoom.

## (d) Figures measured
- Tracker (real time): 70 s active → 70 s; 80 s untouched → +50 s; 30 s more → +0; hidden 20 s with input → +0; visible again
  untouched 20 s → +18 s. Two visible windows: 31 s of clock → 60 s and 65 s credited. Sample: 5 s; activity window: 60 s.
- /me page length: 9,916 px at 375 px with 45 bookmarks (12 screens); 5,749 px empty (7 screens); 7,537 px at 768 px.
- Layout shift on load: /me 0.70 (1440; 12 of 12 loads in three runs), 0.74 (768), 0.67 or 0 (375); /login 0.16 / 0.23 / 0.34 or 0;
  /me/highlights 0.00–0.08; the mover is the site footer in every case (`t8_cls_first.json`, `t8_cls.json` — same figures in both runs).
- "Close in meaning" block (newest build): 111 words on Bg. 2.13, 132 on the talk, 103 on the letter; 8 cards and one link to
  "Search by meaning" each. Knowledge box opened: 108 words on the verse page, 84 on the letter page.
- Controls under 44 px at 375 px: /me 10 of 143 (bookmark rows 225×40); /me/highlights 31 of 41; /login 0 (breadcrumb aside).
- Storage used by the seeded state: `vani-saved` 6.2 kB (45 bookmarks), `vani-time` 1.8 kB (11 days, 8 pages), `vani-highlights`
  1.8 kB (6), `vani-progress` 0.8 kB (93 texts); caches after reading five texts: `vani-corpus-v1` 9 files, `vani-index-v1` 18.
- Offline copy of Śrī Īśopaniṣad: 24 files, 399 kB.
- Page weight of /me on first load (not a speed finding): 1.03 MB script, 0.20 MB styles, 0.30 MB fonts in 21 requests.
- Timings were not judged (shared machine).

## (e) What I could not check, and why
- **Anything signed in** (rows 8.3 and 12.2 in use): no database in the plain build and signing in is forbidden. The merge at
  sign-in, sync between two devices, sign-out with data, two accounts on one device, "Delete my data" in an account, the
  account view of /login and the locked wording of /me were judged **by reading the code only**; findings A7b-09, A7b-10, A7b-11,
  A7b-12, A7b-13 and A7b-14 say so and need one run with one test account on two devices and two test accounts on one device.
  Each of them was traced through the code a second time at the end of the review; that second reading corrected two of them
  (A7b-09: the loss needs two devices that have not synced in between — a device that pulls before reading loses nothing;
  A7b-28: the client deletes the highlights itself, so readers are not affected) and raised A7b-11 to high.
- **The live database**: whether it equals the four migration files, and its policies at run time, were not checked (only the
  files were read). The sentence on the live sign-in page was compared with the files: finding A7b-32.
- **A really hidden second tab**: headless Chromium reports both pages as visible; the hidden case was tested by switching the
  page's visibility, the two-window case as two visible pages.
- **Other browsers** (Firefox, Safari), private windows, a real phone, a full disk as the browser produces it (the quota error
  was simulated by making `setItem` throw).
- **Steps that failed by timing or by my own script and were run again** (none became a finding): the Save button not found
  within 30 s in the two-window test at load 50 (found in the following runs); the toolbar not coming back within 8 s after my
  script selected the same words a second time (6 of 14 runs of `t13`/`t14` — the script re-selects in one step, without first
  clearing the selection as a click does, and the toolbar is written to stay closed for the same words until the selection has
  been cleared once: `SelectionToolbar.tsx:203-204,214-215`; those runs keep the toolbar citation only and the stored-highlight
  part comes from the other eight); a first reading of the talk page's "Close in meaning" block while it was still loading
  (26 words; 132 when settled, `t15_close_text.json`).
- **The share card as a picture**: that "Share as a quote card" is offered on AI text was seen; what the picture prints was read
  in the code only (the words and the page title, with the box label when it is made from the page: `SelectionToolbar.tsx:288`).
- **Touch selection on a phone**: the test browser cannot produce it, so the toolbar on a phone was not exercised (the shared
  behaviour test skips 8.5-highlight on mobile for the same reason).
- **Network**: nothing outside this machine was contacted. The import test used a reserved name that cannot resolve
  (`offsite.invalid`), and the test browser blocked and recorded every request that was not local. The live site was not visited
  by me; its sign-in sentence was taken from the coordinator's note on the shared signed-out checks and from `Landing.tsx:142`.
- Assumptions made without asking: a "reading day" for the streak is a day with at least 60 s (as the code and the page say);
  the plain build's behaviour of the device stores equals the locked build's (same code paths, `supabase === null`).

## (f) Five best upgrade ideas (also filed as findings)
1. A7b-36 — count reading per device and show the sum; a "wiped at" stamp so that "Delete my data" reaches every device.
2. A7b-37 — restore from the export file, ask the browser for persistent storage, remind readers without an account to back up.
3. A7b-38 — "Next unread" and a chapter strip on the progress cards, with verses read in the chapter view counted.
4. A7b-39 — "Your week" and "Your year in reading" computed on the device from what is already stored.
5. A7b-40 — a shorter /me on phones: jump row under the title, empty cards folded.
Further, smaller: check imported addresses and give every highlight card its own error boundary (A7b-42); a "Songs" row with progress (A7b-03); one window counts at a time (A7b-15); filters of /me/highlights in the
address (A7b-25); size limits and an approval test in the database policies (A7b-14).

## Re-check against the newest commit c2ee82182 (BRIEF §10)
`src/features/me`, `src/features/highlights`, `supabase/` and `BookmarkButton.tsx` are byte-identical in `S/src-new`; tracker rows
8.1, 8.2, 8.3, 8.4 and 12.2 are byte-identical in the new tracker (row 10.2 is not one of mine). Tried again on the newest build
(port 4936, `t12_recheck.cjs` → `t12_recheck_new.json`, `t13_other_works.cjs` → `t13_other_works_new.json`, `t14_kg_on_page.cjs` →
`t14_kg_on_page_new.json`, `t15_close_text.cjs` → `t15_close_text.json`):
- talk and letter pages: Save button, reading time (15 s each filed under Talks and Letters), opened lists, list and links on /me — work as before;
- two windows (verse + talk): 32 s of clock → 65 s credited — still present (A7b-15);
- "Open in context" for a highlight whose words are not on the talk page: nothing painted, no message — still present (A7b-26);
- the notice on the letter page ("Personal correspondence — read in context…") can still be selected and stored as part of a highlight of the letter; the new
  "Close in meaning" block on talk, letter and verse pages is open to the toolbar too (its lines are cited as “…” — <page title>) — still present (A7b-01);
- an AI point taken from the "Knowledge layer" box of the letter page (twice) and of the verse page (once) is stored under the page's
  name without the box label and copied from the list as “…” — To Mahatma Gandhi / — Bg. 2.13 (`t14_kg_on_page_new.json`) — still present (A7b-01);
- the two names of one letter on /me — still present (A7b-35);
- the two document findings (A7b-29, A7b-09) quote rows whose text did not change — still present;
- out of area, seen on the way: the study notes of letter pages write the name without diacritics (A7b-41) — still present.
Findings that carry the `recheck` field: A7b-01, A7b-09, A7b-15, A7b-26, A7b-29, A7b-35, A7b-41.

## Database, as read from the four migration files (row 12.2)
| Question | Answer from the files |
|---|---|
| What can a signed-in reader read and write? | Own rows only in `profiles`, `reading_time`, `saved_items`, `reading_progress` (0001:55-85) and `highlights` (0002:58-61); every policy is `to authenticated` with `user_id = auth.uid()` in USING and WITH CHECK. |
| Other readers' rows? | No policy and no function gives them. Administrators have no exception on the five personal tables; `admin_list_users()` returns only address, status, role, note and dates (0003:134-142). |
| Insert time for another user? | No: the RPCs take the user from `auth.uid()` (0001:116-144) and direct inserts are checked by WITH CHECK. |
| Unlimited rows / sizes? | Yes — no row cap, no rate limit, most text columns unbounded, any date, any book name (finding A7b-14). |
| Change own approval or role? | No: the four access tables are select-only for clients (0003:59-68); writes go through security-definer functions that call `access_require_admin()`. |
| See other readers' e-mail addresses? | No: `user_access` and `user_roles` show the own row only unless the caller is an administrator; the allow-list and the history are administrators only. |
| Not signed in? | `anon` has no table privilege and may execute no function (0001:88-89, 176-184; 0003:186-190). |
| When an account is removed? | All personal rows, `user_access` and `user_roles` go with it (`on delete cascade`). `access_audit` and `access_allowlist` keep addresses (no foreign key; documented in LOVABLE_SUPABASE.md:486-490). |
| "Delete my data"? | Deletes time, bookmarks, opened lists, highlights; resets the goal; keeps the login, the access record and `profiles.display_name` (0004). Re-running 0001 puts back the version without highlights, but the site's own code deletes the highlights itself after calling the function, whichever version runs (`sync.ts:233-238`; finding A7b-28). |
| Does the client send only what the document lists? | Yes: `reading_time` (day, section, seconds), `saved_items`, `reading_progress`, `profiles.daily_goal_minutes`, `highlights`. Per-page seconds, the last page and the device traces are not sent. |
