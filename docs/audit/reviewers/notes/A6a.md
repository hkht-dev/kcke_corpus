# A6a — coverage and provenance pages (area A6): notes

Reviewed commit `4274632bd` on `http://127.0.0.1:4911`; talk and letter pages tried again on the newest plain build
(`c2ee82182`, port 4931). My nine tracker rows are byte-identical in the documents of `c2ee82182` and of release 14
(`1814c1f3c`, `S/docs-r14/`), and release 14 changed only the sign-in page, so nothing here needed a third pass.
Result: **39 findings and ideas — 8 medium, 31 low (5 of the low ones are upgrade ideas); none critical or high.**

## (a) What I checked
- **Routes**: `/pipeline`, the five `/pipeline/:collection` lists and an unknown collection; `/stage4/:kind/:id` for
  verse, talk, letter (extracted, waiting, arrived at 21:09), chapter (one file, 14 parts), song (waiting, not
  planned), twin recording, empty file, nine unknown ids and kinds, `/stage4` and `/stage4/<kind>` without id;
  `/source`, three folders, files of every kind, unknown file and folder, “..”, wrong case, `<script>`; `/open-data`;
  `/whats-new`; `/about`; the knowledge-file line, the authority badge and “View source JSON” on 11 reading pages.
- **Widths × themes**: 25 addresses × 1440 / 768 / 375 px × dark / light / sepia = **135 loads** with a screenshot and
  measurements each (`S/agents/A6a/shots/matrix/`, `matrix.json`): no horizontal overflow, no page error, exactly one
  h1, no unnamed control, no unlabelled input on any of them; console errors only where a missing file was asked for
  on purpose (9 loads).
- **Scripts** (all in `S/agents/A6a/`, results in `logs/`, pictures in `shots/`): `t1_pipeline` (24 checks),
  `t1b_lists` (48), `t2_stage4` (36), `t3_source` (42), `t4_prov` (27), `t5_markers` (63 on the reviewed build, 28 on
  port 4931), `t6_repro` (21, second runs of every defect; service worker blocked so that requests can be altered),
  `t7_more` (5), `t8_last` (11), `cls` (layout-shift sources), `contrast` (24 loads) — **about 305 checks**. A “FAIL”
  line in a log is either a finding or one of these test artefacts: a selector that picked the notice, a row cut at
  140 characters before its id, a pattern that looked for “95.1%” inside a link, and the service worker serving a
  request I wanted to alter (the reason `t6_repro` blocks it).
- **Numbers** were compared with `public/index/stage4/summary.json`, the detail shards (own decoder `s4.py`),
  `manifest.json`, `stats.json`, `changelog.json`, `changelog_stage4.json`, `files.json`, `SHA256SUMS.txt` and the
  files on disk (read only).
- **Screenshots looked at by me**: about 50 — every page type at each width and in each theme at least once.
  Note: the talk and letter pictures in `shots/t5/` are from port 4931 (newest build); the verse, chapter and song
  pictures there are from the reviewed build. Logs: `t5_4911.json` and `t5_4931.json`.
- Shared results used instead of repeating: `S/agents/A11/smoke-all/` (all my addresses pass in three themes at
  1360 and 375 px), `S/agents/A11/flows-*/report.json` (9.1-source, 15.3-coverage, 15.5-marker pass),
  `S/shared/live/probe_more.txt` (signed out: data addresses answer 401; `/source/….json` reaches the application).

## (b) Design rules R1–R12 in this area
| Rule | Verdict | Evidence |
|---|---|---|
| R1 width | pass, one exception | Dashboard, lists and the stage 4 page are wide (1,352 px); `/source`, What's new, Data files and About are narrow throughout. The “Unknown collection” page is narrow (1,104 px) inside the wide section — A6a-10. |
| R2 colour | pass, one small exception | Headline bar, complete lines and lists use the five collection colours; “has a file / waiting / not planned” use green, hatching and grey, not a collection colour (`shots/matrix/pipeline.*.png`). On About the tier D1 (29 verse files) carries the books colour (`About.tsx:200`, `shots/t8/about-other-authors.png`). |
| R3 / R4 headings, labels | pass | One h1 through `PageHeader` on all 135 loads; eyebrows only above page titles. The eyebrow “Source file · shown unaltered” also stands above a missing file and above a file reached with “..” — A6a-15, A6a-19. |
| R5 cards | pass (by eye) | `.card` with the shared paddings and shadows on every page; paddings were not measured one by one. |
| R6 buttons | pass | One primary button per view: “Read the verse/talk/…” on the stage 4 page, “Open rendered page” on a source file, one on each not-found state; the dashboard has none; the 27 “Try it” are `btn btn-sm` (`shots/matrix/s4-*.png`, `open-data.*.png`). |
| R7 selected state | pass, two notes | Filters, Chart/Table, collection switch and Tree/Raw text use the `.tab` look. The count in the selected chip is dimmed below AA contrast in light and sepia — A6a-37; Tree/Raw text is marked up as tabs without a panel — A6a-13. |
| R8 AI notice | pass, one hole | The full `<KgNotice/>` sentence on the dashboard, every list and every stage 4 page; the compact form in the pair box of a source file; no other wording. Hole: through “..” a knowledge file is shown as a “source file” without the notice — A6a-19. |
| R9 measure | n.a. | No purport or chapter text on these pages; ledes and About paragraphs keep `max-w-3xl`. |
| R10 stat tiles | pass | `<Stat>` on the dashboard, lists, What's new and About; numbers in ink. At 768 px the third tile (“Not planned”) stands alone in a second row (`pipeline.tablet.sepia.png`) — cosmetic. |
| R11 charts | pass | “Letters, month by month”, “Songs, by songbook” and the map of every month have title, a sentence with the unit, a legend, linear lengths and a Chart/Table switch; each opens on the telling state (waiting). |
| R12 phones | partly fails | Buttons and inputs are 44 px, text in the main part is at least 12 px (JSON tree 12 px), no overflow at 375 px. Fails: small stand-alone links on What's new, folder rows, tree rows, About lists — A6a-23; the knowledge-file link, 17 px — A6a-24; the source file's actions take three rows — A6a-38; long file names cut — A6a-36. (Shell: tab-bar labels 11 px and the “AI” tag 10 px on every page — not my area.) |
| Names | pass, two exceptions | “Extraction coverage”, “Source files”, “What's new” = menu label = h1; no “Stage 3 → Stage 4”, “Pipeline health”, “orphans”, “quarantined” in headings or navigation (only as explained labels in Technical details). Exceptions: menu, footer and palette say “Open data — Download the indexes”, the page “Data files” — A6a-06; the authority tooltip writes “Srila prabhupada primary” — A6a-26. About names “Śrīla Prabhupāda” four times and never the bare name. |

## (c) Accessibility
- Structure: one h1, `main`, header, footer and navigation landmarks, `lang="en"`, no image without alt, no unnamed
  control, no unlabelled input (135 loads). The folder count is announced (`aria-live`, `SourceBrowser.tsx:154`).
- Keyboard: tab order follows the page on the dashboard, a list, a stage 4 page and a source file; Chart/Table
  answers to the arrow keys; the map of months is one tab stop; JSON tree toggles are buttons with `aria-expanded`.
  Mouse only: the month columns of the letters chart (A6a-11) and the authority tooltip (A6a-26). Tabs without a
  panel: A6a-13.
- Contrast (computed from the styles, eight pages × three themes, `logs/contrast.json`): everything in the main part
  reaches 4.5 : 1 except the count in the selected filter chip — 3.24 : 1 light, 3.54 : 1 sepia (A6a-37). The primary
  button is drawn on a gradient and could not be measured this way.
- Touch: A6a-23, A6a-24 (targets under 44 px), A6a-36 (names cut), A6a-38 (three rows of actions).
- Movement of the page: every page of the area shifts while loading (CLS 0.3–0.8, A6a-22) — hard on readers who
  use magnification.
- Code blocks on Data files scroll sideways; in Chromium they receive keyboard focus (2 of 3 at 768 px), but carry no
  name or role. Safari was not available.

## (d) Figures the report can quote
- Coverage: **31,095 of 32,705 texts (95.1 %)** have their knowledge file; **1,591 waiting** (44 letters, 1,547 songs);
  **19 songs not planned**; **50,933 knowledge files**. Verses 20,301 / 20,301; talks 3,854 / 3,854 (22,949 files);
  chapters 402 / 402 (1,145 files); letters 6,538 / 6,582; songs 0 / 1,566. Waiting letters by month: Nov 1974 3,
  Dec 1974 30, Jan 1975 1, May 1975 10. Every figure on the pages equals `summary.json`.
- Technical details: orphans 0, quarantined 19, twin recordings 138, empty files 81, unexpected names 1, files lacking
  sections 131. Study-note units: verses 20,301, talks 3,716 (3,854 − 138 twins), letters 6,538, chapters 402; 15 of
  them hold nothing (9 talks, 2 letters, 4 chapters).
- Sizes: the page says 5.56 GB and 643.88 MB (units of 1,024) for 5,964,768,577 and 675,159,034 bytes; HANDOFF says
  5.96 GB and 701 MB (A6a-14).
- Checksum: `BG_2_13.json`, 9,196 bytes — the SHA-256 computed in the browser equals `sha256sum` on disk and line
  12,753 of `SHA256SUMS.txt` (`beff470d…c1b`); a file changed by one byte on the way, a changed list and a missing
  list are each reported correctly (twice each).
- Raw JSON viewer: largest knowledge file 522,773 bytes — opens, expands to 1,717 nodes, Copy and Download equal the
  file on disk. Largest source file 984,757 bytes (“Show the remaining 772,681 characters”).
- Data files: 27 cards, 26 “Try it” answer 200 with the size on disk, both code samples run.
- What's new: 2 entries (17:47 31,139 added; 18:06 1,566 added, 3 changed → 32,705); not shown: 21 knowledge files at
  19:41 and 44 at 21:09 (`changelog_stage4.json`).
- About: tiles 20,301 + 3,854 + 6,582 + 402 = 31,139 beside “Source files 32,705”; tiers P0A 20,673, P0B 1,697,
  P0C 2,157, P0D 6,582, D1 29, A1 1 (= 31,139); verified 20,301, uploaded and parsed 10,838.
- Layout shift (CLS, desktop / tablet / phone, worst of three themes): dashboard 0.48 / 0.57 / 0.35; letters list
  0.40 / 0.57 / 0; stage 4 verse 0.32 / 0.57 / 0.35; source file 0.40 / 0.83 / 0.32; What's new 0.37 / 0.73 / 0.34;
  About 0.05 / 0.31 / 0.03; Data files ≤ 0.03. The moving element is the footer (`logs/cls.json`).
- Requests per page: 21–29; JSON fetched: dashboard 298 KB, verses list 1.43 MB, letters list 838 KB, About 588 KB,
  a source file 20 KB.
- Phone, folder lists: about 6,500 of 6,582 letter file names and 1,050 of 1,566 song file names are cut at 375 px.

## (e) Not checked, and why
- **Row 15.6 on the published site**: a knowledge file fetched with a pass through the proxy — the review may not
  sign in. Locally the serving and the viewer work; on the local locked copy the address answers 401 without a pass
  and 200 with one (`S/lock/server_lock_r14.log:12,40`) and the signed-in flow opens the raw JSON
  (`S/lock/flows-approved/summary.txt:54`); signed out, the published address answers 401 (shared live probe).
- The checksum comparison, “Try it” and the source browser **on the published site** (same reason); the “..” path
  (A6a-19) there — the orchestrator should try it on the locked copy (`:4874`) with the mock login.
- The three **GitHub workflows** of row 9.2 (no network beyond localhost) and whether a real sync writes What's new.
- The release 14 locked copy on `:4874` — my pages are byte-identical; I did not open them there.
- Safari, Firefox, real phones, screen readers, reduced motion, forced colours, zoom at 200 %.
- Speed and timings (left to the speed agent; the machine was at load 25–50). CLS, sizes and counts are reported.
- All 50,933 knowledge files one by one: the totals were checked against the index and 11 texts in depth.
- `/explore/trends` and `/knowledge/review` (the other two pages of row 11.4) — other reviewers' areas.
- Outside my area but seen: the study-notes page of an empty unit shows two primary “Read the original” buttons
  (A5b); the footer sentence lists “books, lectures, conversations and letters” without the songs (shell).

## (f) Five upgrade ideas (also findings A6a-31 … A6a-35), in my order of value
1. **A6a-31 — What's new as the one record of both mirrors**, in the reader's words (“44 letters received their study
   notes on 5 December, 21:09 UTC”), with links to the texts and a mark for what is new since the last visit.
2. **A6a-34 — A guard at every sync**: unexpected changes named in the change log, shown on What's new and the
   coverage page, and a release that stops when texts disappear (tracker 11.4, next step).
3. **A6a-33 — One “Where this text comes from” panel** on every reading page: file, checksum, source commit,
   authority in a sentence, knowledge-file status — usable by keyboard and touch.
4. **A6a-32 — The catalogue of data files written by the generators**, so the Data files page cannot leave a
   family out and shows a real record of each.
5. **A6a-35 — Join the two lists of waiting texts** (`/pipeline/letters?st=waiting` ↔ `/letters?kl=none`), a “last
   sync” line on the dashboard and a download of the waiting list.

Assumptions: ideas are rated “low” because the severity scale describes problems; the matrix row for the About half
of 11.8 is written `11.8-about`, its findings carry tracker_row `11.8`.
