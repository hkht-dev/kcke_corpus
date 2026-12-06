# A9c — speed (area A9) — notes

Reviewer A9c, 6 Dec 2026. Reviewed commit `4274632bd` (my server `:4919`), re-checked at `c2ee82182` (newest plain
build, `:4931`, the code of releases 11–13). Release 14 (`1814c1f3c`) changed only the sign-in page and the page head;
no plain build has that page. Findings: `S/findings/A9c.jsonl` (22 lines). Matrix: row 10.2.

## 0. The result in short

- On a fast line the site is quick: first paint 64–104 ms, largest paint 0.2–0.9 s, first search result 0.49 s.
- On a slow phone line (Slow 4G + processor ×4, 375 px) the first content shows after 2.1 s on every route, but the
  page is usable only after 4.6 s (home), 5.5 s (verse), 5.9 s (talks), 7.0 s (knowledge), 7.1 s (globe), and the first
  search result comes after 12.8 s.
- The weight of a cold page is 650–1,440 KB compressed on ordinary pages (globe 1,806 KB), 3.0–4.3 MB on four heavy
  ones (questions catalogue 3.0, search whole load 3.2, Question atlas 4.0, search by meaning 4.3 MB).
- Fixed costs of every page: script ≈ 310 KB gzip, fonts 290 KB (6 files), CSS 31 KB.
- Layout shift is at most 0.0002 on verse, chapter, talk, letter, people and search pages (song 0.033, home 0.042)
  — and 0.26–0.70 on 12 of the 26 routes at 1440 px, always the same cause: the footer shows under the loading sign
  and jumps away (A9c-01).
- Every figure in the project's documents that I could test is right (list in §3); three statements of row 10.2
  are out of date; the open points the row names are open.

## 1. Method in five lines

1. `S/agents/A9c/perf_measure.cjs` (Playwright, Chromium): each load in a fresh browser context = empty cache, no
   service worker, dark theme; desktop 1440×900, phone 375×812.
2. Weight: every request of the load, sorted by type; gzip (level 6) and brotli (quality 5) computed by the script
   from the bytes the QA server sends (it sends them unpacked); fonts and Pagefind pieces count as they are.
3. Rendering: `PerformanceObserver` for first paint, largest paint (with its element), layout shift (with the element
   that moved and its rectangle before and after) and long tasks; "usable" = heading on screen, the route's own ready
   mark, and no skeleton or spinner left in `<main>`. Layout shift: three loads per width, median; > 0.1 is a defect.
4. Timed phases go through a small proxy inside the script that compresses with brotli, speaks HTTP/2 and sends the
   cache headers of the real host (assets immutable, data `private, max-age=300`). Slow line = Chrome's "Slow 4G"
   (latency 562.5 ms, 180 kB/s down, 84 kB/s up) with the processor slowed four times, at 375 px, one load per route.
5. Two passes: (a) reviewed commit, 00:35–01:00 UTC, machine busy (load average 34–54 on 4 cores) — sizes, request
   counts and layout shift valid, timings not; (b) newest build, 02:19–02:24 UTC, machine quiet (load ≈ 2), run by the
   orchestrator with the same script — all figures below are from (b) unless marked.

## 2. Speed figures per main route (newest build `c2ee82182`, quiet machine, cold load at 1440×900)

Sizes in KB gzip (1 KB = 1,024 bytes, 1 MB = 1,024 KB throughout). "paint" = first paint / largest paint / usable, in ms, unthrottled. "long tasks" = number / longest
in ms. Layout shift (CLS): median of three loads, range in brackets when the loads differ; bold = above 0.1. The
column "before" is the reviewed commit under load (median at 1440 / 375), for comparison.

| route | requests | script | CSS | fonts (files) | data | total | paint ms | long tasks | CLS 1440 | CLS 375 | before (1440 / 375) | largest paint is |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | 24 | 310 | 31 | 500 (12) | 29 | **872** | 80 / 208 / 166 | 1 / 75 | 0.042 | 0.003 | 0.041 / 0.05 | div.deva.pointer-events-none.absolute «वाणी» |
| `/read` | 19 | 312 | 31 | 397 (8) | 1 | **744** | 76 / 484 / 433 | 0 / 0 | **0 (0–0.219)** | 0 | 0.219 / 0.298 | p.mt-3.max-w-3xl.text-pretty «Read 20,301 verses in five works — eve» |
| `/read/BG/BG_2` | 29 | 323 | 31 | 434 (10) | 12 | **802** | 72 / 516 / 494 | 1 / 61 | 0 | 0 | 0 / 0 | p.measure.mx-auto.mt-6 «Sañjaya said: Seeing Arjuna full of co» |
| `/verse/BG_2_13` | 62 | 371 | 31 | 446 (11) | 588 | **1438** | 64 / 536 / 407 | 0 / 0 | 0 | 0 | 0 / 0 | p.text-pretty.font-serif.leading-[1.8] «dehinaḥ — of the embodied; asmin — in » |
| `/verse/CC_ADI_01_001` | 61 | 371 | 31 | 442 (10) | 554 | **1400** | 84 / 564 / 427 | 0 / 0 | 0 | 0 | 0 / 0 | p.text-pretty.font-serif.leading-[1.8] «vande — I offer respectful obeisances;» |
| `/lectures` | 28 | 367 | 31 | 290 (6) | 172 | **862** | 64 / 552 / 524 | 1 / 87 | 0 | 0 | 0.959 / 1.072 | p.mt-3.max-w-3xl.text-pretty «Every recorded class, morning walk, ro» |
| `/lectures/770111_CONV_INDIA` | 51 | 381 | 31 | 385 (9) | 382 | **1180** | 80 / 776 / 729 | 3 / 181 | 0 | 0 | 0.079 / 0.003 | h1.font-display.text-3xl.sm:text-5xl «Conversation on Train to Allahabad» |
| `/letters` | 32 | 368 | 31 | 290 (6) | 494 | **1184** | 92 / 944 / 912 | 1 / 427 | 0 | 0 | 0.959 / 1.072 | p.mt-3.max-w-3xl.text-pretty «6,582 letters to 1,803 recipients, wri» |
| `/letters/LTR_19470712_MAHATMA_GANDHI_001` | 44 | 370 | 31 | 340 (7) | 596 | **1340** | 68 / 752 / 550 | 1 / 156 | 0 | 0 | 0 / 0.006 | p «Please accept my respectful Namaskar. » |
| `/people` | 21 | 339 | 31 | 290 (6) | 180 | **842** | 80 / 524 / 502 | 1 / 60 | 0 | 0 | 0.959 / 0.59 | p.mt-3.max-w-3xl.text-pretty «2,316 people appear in the archive: 1,» |
| `/search?q=surrender` | 54 | 319 | 31 | 340 (7) | 2539 | **3230** | 88 / 536 / 1699 | 0 / 0 | 0 | 0 | 0 / 0.016 | p.mt-2.5.font-serif.text-[1.02rem] «…literatures, we will find that the ul» |
| `/timeline` | 31 | 372 | 31 | 290 (6) | 527 | **1222** | 80 / 480 / 581 | 0 / 0 | **0.424** | 0 | 0.424 / 0.591 | p.mt-3.max-w-3xl.text-pretty «Thirty-one years of letters, classes, » |
| `/globe` | 33 | 956 | 31 | 290 (6) | 527 | **1806** | 72 / 452 / 831 | 14 / 431 | **0.317** | 0 | 0.318 / 0.59 | p.mt-3.max-w-3xl.text-pretty «Where the dated talks and letters plac» |
| `/places` | 30 | 410 | 31 | 290 (6) | 523 | **1255** | 80 / 456 / 560 | 1 / 71 | **0.515** | 0 | 0.515 / 0.451 | p.mt-3.max-w-3xl.text-pretty «Each city, village and farm where Śrīl» |
| `/explore` | 37 | 369 | 31 | 384 (8) | 551 | **1337** | 88 / 468 / 453 | 1 / 53 | **0.384 (0.384–0.46)** | **0 (0–0.256)** | 0.389 / 0.847 | p.mt-3.max-w-3xl.text-pretty «Six ways of seeing the teachings whole» |
| `/explore/atlas` | 26 | 364 | 31 | 290 (6) | 24 | **712** | 68 / 460 / 440 | 0 / 0 | **0.305 (0.305–0.47)** | 0 | 0.305 / 0.314 | p.mt-3.max-w-3xl.text-pretty «The whole body of teachings as one map» |
| `/knowledge` | 29 | 365 | 31 | 290 (6) | 112 | **801** | 80 / 436 / 510 | 0 / 0 | **0.636** | 0 | 0.636 / 0 | p.mt-3.max-w-3xl.text-pretty «The teachings as a map of ideas. Every» |
| `/knowledge/atlas` | 33 | 363 | 31 | 290 (6) | 280 | **966** | 76 / 428 / 472 | 0 / 0 | **0.264** | 0 | 0.262 / 0.353 | p.mt-3.max-w-3xl.text-pretty «Every point is an idea, person, place » |
| `/knowledge/asked` | 41 | 372 | 31 | 290 (6) | 3381 | **4076** | 104 / 456 / 588 | 0 / 0 | **0.301 (0.301–0.429)** | 0 | 0.429 / 0.378 | p.mt-3.max-w-3xl.text-pretty «The questions put to Śrīla Prabhupāda » |
| `/knowledge/questions` | 66 | 342 | 31 | 293 (8) | 2415 | **3083** | 92 / 496 / 1479 | 0 / 0 | **0.368 (0.261–0.368)** | 0 | 0.261 / 0.309 | h1.font-display.text-3xl.sm:text-5xl «Questions the teachings answer» |
| `/pipeline` | 22 | 351 | 31 | 290 (6) | 81 | **755** | 80 / 496 / 476 | 0 / 0 | **0.485 (0.485–0.631)** | 0 | 0.485 / 0 | p.mt-3.max-w-3xl.text-pretty «Every text of the library is to have i» |
| `/songs` | 22 | 327 | 31 | 290 (6) | 168 | **819** | 72 / 504 / 457 | 0 / 0 | 0 | 0 | 0 / 0 | p.mt-3.max-w-3xl.text-pretty «1,566 songs, prayers and praṇāma-mantr» |
| `/songs/SONG_A_GLIMPSE_INTO_THE_PATH_OF_LOVING_` | 39 | 345 | 31 | 446 (11) | 184 | **1008** | 80 / 504 / 479 | 0 / 0 | 0.033 | 0 | 0.033 / 0 | h1.mt-4.font-display.text-4xl «A Glimpse Into the Path of Loving Atta» |
| `/me` | 22 | 327 | 31 | 290 (6) | 1 | **651** | 80 / 448 / 431 | 0 / 0 | **0.702** | 0 | 0.702 / 0.669 | p.mt-3.max-w-3xl.text-pretty «A quiet record of the time you spend w» |
| `/dictionary` | 24 | 328 | 31 | 384 (8) | 306 | **1050** | 76 / 460 / 590 | 0 / 0 | **0.437** | 0 | 0.472 / 0.02 | p.mt-3.max-w-3xl.text-pretty «Every word of the word-for-word synony» |
| `/meaning?q=pleasure%20and%20pain%20come%20and%` | 32 | 323 | 31 | 290 (6) | 3713 | **4359** | 76 / 536 / 473 | 1 / 53 | 0.003 | 0 | 0.002 / 0.006 | blockquote.mt-3.font-serif.text-[1.02rem «… Prabhupāda: So, just like I have got» |

At 375 px on a fast local line the loading state often lasts only a few milliseconds and is never painted, so the
footer jump reads 0 there; the slow-line table below and the "before" column show that phones do get it.

**Slow 4G + processor ×4, 375 px, one load per route** (quiet machine; brotli over HTTP/2):

| route | first content s | largest paint s | usable s | requests | KB brotli | CLS | long tasks: number / total ms / longest ms |
|---|---|---|---|---|---|---|---|
| `/` | 2.1 | 4.6 | 4.6 | 24 | 845 | 0.108 | 3 / 433 / 283 |
| `/verse/BG_2_13` | 2.1 | 6.8 | 5.5 | 62 | 1320 | 0 | 4 / 429 / 166 |
| `/lectures` | 2.1 | 6.0 | 5.9 | 28 | 818 | 0 | 2 / 542 / 357 |
| `/search?q=surrender` | 2.1 | 12.9 | 12.8 | 54 | 1815 | 0.016 | 3 / 295 / 160 |
| `/globe` | 2.1 | 5.8 | 7.1 | 33 | 1635 | 0.591 | 21 / 3716 / 616 |
| `/knowledge` | 2.2 | 5.5 | 7.0 | 29 | 760 | 0.59 | 4 / 372 / 160 |

For `/search?q=surrender` "usable" is the first result. The first content at 2.1 s is the named splash ("Vāṇī Atlas —
Opening the library…"); the header and navigation appear at about 4.5 s. Under load on the reviewed commit the same six
read 8.1 / 5.7 / 9.0 / 16.2 / 13.9 / 7.5 s (not valid as timings).

**First search, cold, unthrottled** (three loads each): first result after **490 ms** (475–494); with `?kind=verse`
**598 ms** (595–706). Until the first result: 35 requests, 1,405 KB brotli (script 298, CSS 27, six fonts 290, Pagefind
788 in 19 requests — the meta file alone 554 KB). With `?kind=verse`: 99–100 requests, 1,780–1,894 KB, about 70 result
fragments. Whole load of the search page: 54 requests; five Pagefind files are requested two or three times.

No `<img>` element on any of the 26 routes (nothing without dimensions). No console error, page error or failed
request on any route in either pass.

## 3. What the figures mean against the project's own claims

Tracker row 10.2 "Fast on slow connections" (🟡; text of release 14) and HANDOFF §9. `docs/DESIGN_RULES.md` names no
speed budget (R1–R12 are about look and wording).

| claim | verdict | figure |
|---|---|---|
| pages load on demand | true | 77 `lazy()` calls; globe (539 KiB gzip), d3 parts, Supabase load only where used; no library twice |
| long lists draw only what is visible | true for drawing | but the complete lists are downloaded: lectures.json 131.5 KB, letters.json 386 KB gzip |
| data comes in small files per chapter, letter, year | partly | reading pages also fetch both complete lists (A9c-02) |
| search index loads in pieces | true | 19 Pagefind requests before the first result; the meta file is 554 KB |
| first results ≈ 0.6–0.9 s on a calm machine; `?kind=` 0.8–1.4 s (HANDOFF §9); target "under 1.5 s" | true, better | 0.49 s; 0.60 s |
| sign-in page: 38 scripts 237.6 KiB gzip, CSS 37 KiB, 7 fonts 343 KiB, Supabase ≈ 57 KiB | true | 39 scripts 238.1 KiB (38 + the framework's), CSS 37.1, fonts 343.4, Supabase chunk 56.7 (A8a's rehearsal build of the published code, same commit) |
| home page loads 29 KiB of data at first | true | 29.1 KB gzip |
| talk and letter pages hold still (0.000 at 375 and 1440) | true | talks list, long talk, letters list, letter, people: at most 0.0002 at both widths at `c2ee82182` (they were 0.96 / 1.07 on the lists before) |
| "Not measured: no test on a slow or throttled connection has been run" | out of date | measured now (table above) |
| "the main script is 924 kB" | out of date | entry 418 KB + site 546 KB unpacked (129 + 176 KiB gzip) |
| the 3D globe 1.99 MB | true | 1,993,104 bytes, 541 KiB gzip; about half of it is unused code (A9c-07) |
| left: fonts (12 files ≈ 500 KiB), framer-motion ≈ 173 KiB raw, Supabase client | true | home 12 fonts 499.7 KB; framer-motion ≈ 175 KB raw / 58 KB gzip in the site chunk; "a Devanagari subset would save ≈ 12 KiB" misses the larger saving (Latin-Extended, ≈ 200 KB; A9c-03) |
| browsers keep a data file 5 minutes, the edge a day | true in the code | `private, max-age=300` while locked; edge 1 day, 30 days for a pinned commit (data-proxy.ts) — not testable from here |

## 4. What every page pays, and what is in the script

- **Plain build:** entry `index-*.js` 418 KB / 129 KiB gzip (React 19 + react-dom ≈ 65 KB gzip, react-router ≈ 30,
  tailwind-merge 9.5, TanStack Query 7.5, the gate ≈ 7, date-fns 2.5) + `Site-*.js` 546 KB / 176 KiB (framer-motion
  ≈ 58 KB gzip = a third; command palette + cmdk ≈ 21; dialog ≈ 11; navigation, time lens, layout ≈ 18; home ≈ 6;
  63 icons ≈ 5) + three tiny chunks + CSS 201 KB / 31 KB gzip. All script: 155 files, 4,555 KiB / 1,445 KiB gzip.
  A verse page requests 37 script files; 30 chunks hold one icon each. No `manualChunks`; `vite-plugin-pwa` unused.
- **Fonts:** 43 `@font-face` rules, all `font-display: swap`, none preloaded. Every page: Inter, Source Serif 4,
  Fraunces × (latin + latin-ext) = 289.7 KB. Devanagari 400 (49.8 KB) on home, library, chapter, verse, song, search;
  Bengali 400 (57 KB) only on Caitanya-caritāmṛta verses and `/read` (good); Devanagari 600 (53.7 KB) only for the
  decorative watermark «वाणी» on the home and sign-in pages — and that watermark is the home page's largest paint.
- **Globe:** `Globe3D-*.js` 1.99 MB / 541 KiB gzip, only on `/globe`; contains three's WebGPU renderer and shading
  language (≈ 700 KB unpacked) and h3-js (534 KB / 94 KB gzip), both unused.
- **Sign-in page (published build):** 39 scripts 238.1 KiB gzip, of which Supabase 56.7, react-router 30.6 (next to
  TanStack Router), tailwind-merge 8.4, date-fns 3.3; 21 chunks under 600 bytes; CSS of the whole application 37.1 KiB;
  7 fonts 343.4 KiB. For an approved reader the site adds 67 chunks / 199.7 KiB gzip.
- **Heaviest data files** (unpacked / gzip): `kg/asked/*` 15.2 MB / 3.30 MB (18 files); questions catalogue 10.0 MB /
  2.36 MB (39 files); `index/sem/*` first query 5.5 MB / 3.6 MB (15 files); `index/letters.json` 2,062 KB / 386 KB;
  `dict/a.json` 1,190 KB / 304 KB; `kg/…/links.json` 965 KB / 169 KB; `index/lectures.json` 1,000 KB / 131.5 KB;
  songs index 600 KB / 138 KB; `kg/concepts/top.json` 542 KB / 109 KB; the long talk 962 KB / 111 KB;
  `index/days.json` 430 KB / 74 KB; `index/people.json` 253 KB / 49 KB.
- **Main thread:** `/letters` one task of 427 ms (a date formatted with `toLocaleDateString` for each of 6,582
  letters = 46.5 % of the busy time in the profile); `/globe` 14 tasks, 1.6 s in all; long talk 3 tasks, 312 ms.

## 5. Performance budgets (proposal for the roadmap)

Compressed sizes of a cold load; "data" = JSON, search index and vector files.

| kind of page | total | data | today (routes inside / measured) |
|---|---|---|---|
| shell on every page | script ≤ 250 KB, CSS ≤ 35 KB, fonts ≤ 150 KB | – | script 310–410 KB (globe 956), fonts 290–500 KB: 0 / 26; CSS 31 KB: 26 / 26 |
| home | ≤ 600 KB | ≤ 50 KB | 872 KB (fonts 500): 0 / 1 |
| reading page (chapter, verse, talk, letter, song) | ≤ 700 KB | ≤ 100 KB | 802–1,438 KB: 0 / 6 |
| list page (library, talks, letters, people, songs, dictionary, pipeline, My Atlas) | ≤ 900 KB | ≤ 200 KB | 6 / 8 (letters 1,185, dictionary 1,050 over) |
| picture page (timeline, places, explore, atlases) | ≤ 1,000 KB | ≤ 300 KB | 2 / 5; globe ≤ 1,300 KB: 1,806 |
| knowledge catalogue | ≤ 1,000 KB | ≤ 500 KB before the reader acts | 1 / 3 (asked 4,076 KB, questions 3,083 KB) |
| search, search by meaning | first result ≤ 800 KB and ≤ 25 requests | – | 1,405 KB / 35 requests; meaning 3.6 MB of data |
| every route | layout shift ≤ 0.05 at 1440 and 375 px; no task over 200 ms on a quiet desktop | – | CLS: 14 / 26 at 1440 px; tasks: 24 / 26 (letters 427 ms and globe 431 ms over) |
| slow phone line (Slow 4G, processor ×4) | usable ≤ 4 s on reading pages, ≤ 6 s on lists and pictures, first search result ≤ 6 s | – | home 4.6, verse 5.5, talks 5.9, knowledge 7.0, globe 7.1, search 12.8 s |

In all, 9 of the 26 routes are inside their page budget today, none inside the shell budget.

## 6. The five changes that would save the most

| # | change | saves | effort |
|---|---|---|---|
| 1 | `min-h-dvh` on `#content` (`src/components/Layout.tsx:83`), or the full-height placeholder in every route fallback | layout shift 0.26–0.70 → ≈ 0 on 12 routes (and 0.59 on phones on slow lines) | S (one line) |
| 2 | citation stubs in the per-verse / per-letter / per-talk files instead of the complete lists | verse page −517 KB gzip (−36 %), letter page −590 KB (−44 %), talk page ≈ −255 KB; 3 MB less JSON to parse; ≈ −2.5 s on Slow 4G | M (generator + two hooks) |
| 3 | fonts: one "Latin + IAST" subset per family, watermark as SVG, two faces preloaded | −180 to −200 KB on every cold page (≈ −1 s on Slow 4G); home and sign-in page −54 KB more (sign-in 343 → ≈ 140 KiB); largest paint of the home page no longer waits for a font | M |
| 4 | Question atlas: facets in one small file, year files on demand; questions catalogue: a domain file when its section opens | ≈ −2.7 MB gzip (−13 MB JSON) and ≈ −2.0 MB gzip | M (generator) |
| 5 | search: one Pagefind instance, only the first page of fragments for `?kind=` links, `/pagefind/**` kept by the service worker | kind links −60 requests; up to −1.1 MB where the three instances do not share a cache; repeat searches start from the device | M |

Next in line: counts file for time and place pages (−450 KB gzip each); globe without WebGPU code and h3 (−270 KB
gzip); framer-motion out of the shell (−58 KB gzip on every signed-in page); one shared date formatter (−0.3 s of
main-thread time on `/letters`); start the page's chunk at boot in parallel with the site chunk (one round trip,
≈ 0.6 s, less on every cold deep link on a slow line).

## 7. Design rules R1–R12 for my area (speed)

| rule | verdict | evidence |
|---|---|---|
| R1 width | pass, one note | the song page narrows after loading (`main` 1152 → 1024 px, CLS 0.033): the fallback is wide, the page is not. The talk page did the same at the reviewed commit (0.079); fixed at `c2ee82182` |
| R2 colour | n.a. | not a speed matter |
| R3 / R4 headings | pass | every one of the 26 routes shows an `h1` (recorded by the script: `routes.*.weight.h1`) |
| R5 cards | n.a. | – |
| R6 buttons | n.a. | – |
| R7 selected state | n.a. | – |
| R8 AI notice | pass, one note | the notice is there on the knowledge pages; on `/knowledge/asked` it moves 28 px while the page loads |
| R9 measure | n.a. | (fonts: text is shown in the fallback face first, `font-display: swap`; no invisible text) |
| R10 stat tiles | n.a. | seen in passing: the home page's figures count up on load, so for about half a second they show numbers that are not the totals (captured in the layout-shift record of the slow-line run) — a wording question for the design reviewers |
| R11 charts | n.a. | chart pages fetch complete lists to draw counts (A9c-08) |
| R12 phones | n.a. for speed | not measured here (44 px, 12 px); phone figures for speed are in §2 |

## 8. Accessibility notes

- The loading sign has `role="status"` (`src/components/ui.tsx:94`); the splash names what happens ("Opening the
  library…"), so a slow load is never a blank page.
- The footer jump (A9c-01) moves links under a pointer or a screen magnifier: on a slow line the footer is on screen
  for one to two seconds before it leaves.
- Long tasks block keyboard and touch input: 0.43 s on `/letters` and `/globe` on a desktop, about four times that
  on a slow phone (globe: 21 tasks, 3.7 s in all on the slow-line run).
- Fonts swap, text is never invisible; on the home page the block under the heading moves when the fonts arrive on
  a slow line (0.108, one load).
- Not measured: reduced-motion behaviour, screen readers, zoom — other reviewers' area.

## 9. Caching and the data path on the published site (read from the code; not measurable from here)

- Assets: hashed names, `cache-control: public, max-age=31536000, immutable` (`_headers` of the published build). Good.
- Data: browser → Worker (`data-proxy.ts`) → GitHub raw at a pinned commit; edge cache key holds the repository and
  commit, `s-maxage` 1 day (30 days pinned). While the lock is on, `privately()` (`access.ts:192-204`) rewrites every
  answer to `private, max-age=300` and adds `Vary: Cookie, X-Vani-Pass`.
- The pass is kept in memory only: new at every page load, renewed about every 13 minutes. After a reload the browser
  can therefore re-use a data file only through a conditional request (304 by ETag); within one visit files are re-used
  for 5 minutes.
- Service worker (`public/sw.js`): precache of 4 files (≈ 16 KB); keeps `/index/**` (fresh 10 min),
  `/corpus/stage3/**`, assets and fonts; does **not** keep `/kg/**`, `/pagefind/**`, `/corpus/stage4/**`;
  `ASSETS_MAX = 250` is below the 313 asset files of the published build.
- A new data pin (any change under `public/index/`, HANDOFF §9) empties the edge cache in effect: the first request
  for each file at each edge location goes to GitHub, without a token (`GITHUB_DATA_TOKEN` is not set).
- `.bin` and Pagefind files have no type in the proxy's table and travel as `application/octet-stream`, which the
  host does not compress (matters only for `umeta.bin`: 103 KB → 0.8 KB).
- LOVABLE_DEPLOY.md §6 itself says the edge cache (`caches.default`) is not verified on the host.

## 10. What I could not check, and why

- The published site signed in: cache headers as delivered, edge-cache hits, compression at the edge, real timings
  from outside — no sign-in is allowed; §9 is from the code only. The owner can check it in two minutes with the
  browser's network panel (is a data file answered 304 or 200 after a reload; which `cf-cache-status`).
- The sign-in page of release 14 in a browser: the plain builds do not have it; my figures for that page are from
  A8a's rehearsal build of the published code at the reviewed commit. Release 14 removed text and tiles from it; by
  the diff the watermark, the Supabase client and the chunking are unchanged.
- Timings on the reviewed commit: measured under load only (not valid). All quoted timings are from the newest build.
- The slow-line figures are one load per route (the script takes `--throttle-runs 3` for a median).
- Layout shift at 375 px on a slow line for all 26 routes: measured for six; `--cls-net slow4g` does it for all
  (about 15 minutes).
- Safari and Firefox, a real phone, a real mobile network; memory use; battery.
- Whether the three Pagefind instances share the browser cache on the published site (depends on §9).

## 11. Five best upgrade ideas (also in the findings as kind `idea`)

1. Performance budgets (§5) checked at every release with the measuring script (A9c-18).
2. One font subset per family for Latin + IAST, watermark as SVG, two faces preloaded (A9c-19).
3. Citation stubs inside the per-record files, so reading pages never need the complete lists (A9c-20).
4. Search index and knowledge layer kept by the service worker — repeat visits and offline reading (A9c-21).
5. Start the next page's script on hover or touch, and at boot in parallel with the site chunk (A9c-22).

## 12. How to run the measuring script

```
timeout 900 node /tmp/claude-0/s/691897617006/scratchpad/audit/agents/A9c/perf_measure.cjs \
  http://127.0.0.1:4931 /path/to/out.json --concurrency 2
```

- Phases (default all): `--phases weight,cls,search,throttle`. On the quiet machine: weight + search + throttle
  ≈ 3 min, layout shift (26 routes × 3 loads × 2 widths, `--concurrency 2`) ≈ 2.5 min.
- Options: `--only /a,/b` (routes), `--cls-runs 3`, `--cls-net none|fast4g|slow4g`, `--search-runs 3`,
  `--throttle-runs 1`, `--proto h2|h1|raw`, `--resume` (add phases to an existing result file).
- It writes the result file after every route and prints the tables of §2 at the end. It needs `openssl` for the
  HTTP/2 proxy (falls back to compressed HTTP/1.1 without it). It writes nothing outside the result file.

## 13. Scripts and evidence

- `S/shared/perf/quiet_new.json`, `quiet_new.log` — newest build, quiet machine (the figures of this note).
- `S/agents/A9c/weight_now.json` (+ `weight_now.log`, `cls_now.log`) — reviewed commit under load: sizes, requests,
  layout shift with the moving elements; `timed_now.json` — search and slow line under load (not valid as timings).
- `S/agents/A9c/static_js.py` / `static_js.json` — what is inside each chunk; `profile_route.cjs` /
  `profile_letters.json` — processor profile of `/letters`; `digest.py` / `digest.json` / `table_new.md` — the tables.
- `S/agents/A9c/perf_measure.cjs` — the measuring script.
