# A13 — evidence notes (frame samples and measurements quoted by the findings)

## §P1 scroll glide after navigation (html{scroll-behavior:smooth} + ScrollRestoration)
Format: ms-after-tap scrollY pathname documentHeight
Build c2ee82182 (:4936), phone 375×812, fresh context, PUSH /read/BG/BG_2 (y=6040) → /verse/BG_2_13:
  1 6040 /read/BG/BG_2 35322 · 64 6040 /verse/BG_2_13 35322 · 212 6040 /verse/BG_2_13 7166 · 265 6038 · 420 5976 · 596 3119 · 1079 352 · 1164 199 · 1304 72 · 1466 5 · 1516 0
Build 4274632bd (:4927), phone, PUSH (y=6058):
  325 6058 /verse/BG_2_13 · 406 6058 (new page laid out, height 7382) · 454 6056 · 591 5725 · 724 4070 · 846 2263 · 1011 1106 · 1234 421 · 1426 128
Build 4274632bd, Forward chapter(6104) → verse: 46 6104 · 132 6040 · 333 4453 · 500 1977 · 701 1049 · 933 278 · 1164 46

## §P7 verse → talk §n (build c2ee82182, phone, fresh context); format: ms scrollY path#hash documentHeight top-of-#S04 [top-of-footer]
Run 1 (660311_BG_2_13_NEW_YORK#S04, from /verse/BG_2_13 at y=1844):
  0 1844 /verse 7522 · 143 1844 /lectures#S04 7522 · 416 1732 /lectures#S04 2544 (placeholder) · 471 1730 · 497 1722 · 506 1708 ·
  1478 44437 docH 45295 S04top −35789 (end of page) · 1646 6834 S04top 1814 · 1663 8520 S04top 128 · 1679 8520 docH 45319
Run 2 (681129_BG_2_13_LOS_ANGELES#S04), last column = top of <footer>:
  10 1844 /verse 7522 - 4131 · 76 1844 /lectures 7522 · 94 1732 docH 2544 footer −735 · 127 1730 −733 · 143 1722 −725 · 187 1708 −711 · 190 1686 −689 ·
  805 47728 docH 48620 S04top −35952 footer −655 · 824 46076 · 955 11648 docH 48644 S04top 128 footer 35449

## §P8 Back after a reload (build c2ee82182, phone)
(a) /verse/BG_2_13 y=2334 (docH 7480, mid-screen text "Lecture SB 10.22.35 Bombay Class §1") → talk 710913_BG_2_13_MOMBASA → reload → Back:
    y=6618, docH 7481, footer top −684, element at mid-screen is inside <footer> ("Read Scriptures Books Songs Śloka index …"). Forward/Back again: still 6618.
    Walkthrough: verse left at y=3037 → talk → (reload on the talk) → place → day → Back ×3 → verse at y=6618 (in the footer).
(b) /lectures y=4800 (docH 293,188; row 660808_BG_4_20_NEW_YORK at top=219) → talk → Back (no reload): y=4597, the row at top=383.
    → Forward → reload → Back: y=291,767 of 292,813, footer top −501, in the footer; the row is not rendered.
(c) control, no reload, 5 min 40 s on the talk (scrolling every 20 s) → Back: y=2334 → 2334 (requests on Back: BG_2_14.json, BG_2_12.json, kg/unit/v/BG_2_13.json only).

## §P9 /search → result → Back (build c2ee82182, phone 375×812, q = "why do we suffer")
run 1  Talks tab: before y=2800, 24 results, target 760529_MW_HONOLULU#S02 top=368 → after Back y=4953, docH 5765, 12 results, target top −1785, in footer (shot w2p-07)
run 2  All tab, inside the first batch: before y=1500, 12 results, target song top=204 → after y=1500, top=204 (frames after Back: 26ms y=2141 docH 2953 · 73ms y=4647 docH 5461 (page end) · … 451ms y=1500)
run 3  Talks tab: before y=3360, docH 9139, 24 results, target 770103_RC2_BOMBAY#S03 top=418 → after y=4953, docH 5765, 12 results, target top −1175, in footer
run 4  All tab: before y=3360, docH 8707, 24 results, target LTR_19761229_SATISH_KUMAR_VARMA_001 top=368 → after y=2141, docH 5461, 12 results, target not on the page
run 5  Letters tab: before y=3360, docH 8426, 24 results, target LTR_19700624_UPENDRA_001 top=226 → after y=2171, 24 results, target top=1415
In every run the search box had focus after Back (document.activeElement = INPUT).
Keyboard up (viewport 375×450): search box at y=338–394, tab bar top 389 (covers the lower 5 px of the box), count line at y=403 and first result at y=546 — nothing of the results is visible while typing.

## P10 — knowledge catalogue: arrival mid-list and Back to the wrong place (phone 375x812, build c2ee82182, port 4936)
Path: talk /lectures/750407_MW_MĀYĀPUR -> Knowledge layer -> Concepts -> /knowledge/concept/Concept_Transmigration -> chip "Eschatology" -> /knowledge/domain/eschatology (tapped "Questions 228" at page offset 2,471) -> /knowledge/questions/eschatology
Arrival 1: final y=578 (h1 above the screen)            shot w2p-22-catalogue-questions.png
Arrival 2 (Back, tap again), frames "ms y path docH":
  7 2471 domain 6726 | 45 2471 questions 6726 | 105 2471 questions 76031 | 135 2474 | 145 2486 | 200 2526 | 216 2596 | 226 2610 | 264 2627 | 296 2638 | 313 2639   -> final y=2639, h1 top = -2454   shot w2p-23-catalogue-arrival-run1.png
Arrival 3: 0 2471 | 61 2471 questions 6726 | 112 2471 questions 76031 | 135 2474 | 185 2526 | 209 2596 | 247 2620 | 300 2638 | 314 2639 -> final y=2639, h1 top = -2454   shot w2p-24-catalogue-arrival-run2.png
Back runs (catalogue left at y -> source -> Back):
  left 1313 -> /lectures/740117_SB_1_16_21_HONOLULU#S07 (y 15447) -> Back: 74 15447 | 100 15449 | 122 15455 | 154 15457 -> final 15457, tapped card not rendered   shot w2p-26-back-to-catalogue.png
  left 3000 -> /verse/SB_4_12_030 (y 0) -> Back: 52 0 | 188 233 | 327 1659 | 538 2648 | 806 2963 | 959 3000 -> final 3000, tapped link top 138 (correct, but a 0.9 s glide)   shot w2p-28-…
  left 5200 -> /lectures/731113_SB_1_2_7_DELHI#S03 (y 7336) -> Back: 59 7336 | 96 7338 | 143 7344 | 159 7347 -> final 7347, tapped card not rendered   shot w2p-29-…
Back from the concept page (y 3000) to the talk (left at 31,682): restored to 31,682 with the Knowledge layer panel open on "Concepts", but as a 1.5 s glide through 28,000 px of transcript (142 ms y=3000 … 474 ms 11307 … 975 ms 28787 … 1638 ms 31682).

## P11 — arrival position on list pages from the footer of /verse/BG_2_13 (phone, c2ee82182, two passes, identical)
/lectures: tapped at 8,770 -> final 8,812 (h1 top -8,675) | /letters: 0 | /people: 1,016 (h1 -871) | /dictionary: 505 (h1 -392) | /slokas: 387 (h1 -266) | /timeline: 0     (breadth-result.json)
