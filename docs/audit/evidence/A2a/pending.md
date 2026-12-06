# A2a running list (working notes; the result files are in S/findings etc.)

## Data facts (index, read with python)
- lectures.json: 3,854 files; 149 with dupOf; 3,705 recordings. dp: 4 (660000 CC year only; 720200 SB month; 740700 CONV + its dup RC month). No talk without any date.
- cats (all files): regular_class 2211, room_conversation 727, morning_walk 515, initiation 166, interview 87, arrival_address 59, festival 33, university_talk 24, general_conversation 15, song_purport 12, discussion 2, press_conference 2, ceremony 1
- cats (unique): regular_class 2202, room_conversation 727, morning_walk 515, initiation 95, arrival_address 58, interview 51, festival 33, university_talk 23, ceremony 1
- years (all): 66:122 67:48 68:182 69:155 70:90 71:252 72:431 73:421 74:455 75:576 76:732 77:390
- years (unique): 66:120 67:47 68:156 69:146 70:86 71:232 72:409 73:412 74:442 75:564 76:703 77:388
- cols unique: CONV 2172, SB 944, BG 458, CC 131; qa unique 1735 (all 1818); tv unique 1488 (all 1496); words unique 12,230,662 (all 12,704,133)
- qa index: 14,551 items, 1,737 distinct lec (2 are dup files: 680510_CONV_BOSTON_B, 681216_BG_2_46_LOS_ANGELES, 13 items); years as index.json
- qa fidelity (scripts/qa_fidelity*.py): q equal turn 13,768; prefix 581; suffix with leading … 83; inside 119. a equal 13,381; truncated with … 1,070(+18)
- 43 items are verse readings (Translation = …) listed as questions by Pradyumna etc.
- 1,019 answers end with a stray honorific (Dr./Mr.)
- 178 answers contain an inner "Ś…:" label (Śyāmasundara 111, Śrutakīrti 38 …); 104 questions too; 0 items with who starting Ś
- stage 3: 0 speaker fields "Śyāmasundara", 453 inner bold markers; 19,007 inner markers in 3,620 turns of 785 files; ≈2,129 Q→P pairs hidden (313 files)
- questions per recording: 1966 0.02, 1967 0.02, 1969 0.2, 1970 0.2 vs 1975–77 5.5–6.5
- 35 dup files have a more exact category than the canonical file; 687 CONV-collection recordings are "Class" (upstream default), 130 titled "Conversation…"
- transcript links: 40,002 links (7,166 bracket chips + 32,836 inline) vs 39,108 citation-like strings; ≈25–50 paragraphs keep an unlinked citation (unbalanced asterisks; second citation in one bracket)

## To confirm on screen
- /qa: translation item card; "Yes. Dr." card; Śyāmasundara inside answer; Jagadīśa item 680818
- /qa no link to /knowledge/questions, /knowledge/asked
- /lectures CLS 0.59–1.25 (matrix) — attribution
- talk 660219 CLS at 375 ×3; tablet 0.47
- short talk CLS 0.2; unknown id CLS 0.2–0.39, console errors 2
- Kotovsky talk labelled Class
- raw titles: "Lecture BG 02.07-11 - New York"
- phone sticky bar: find button clipped?
- "COLLECTION" label touches first chip (desktop)
