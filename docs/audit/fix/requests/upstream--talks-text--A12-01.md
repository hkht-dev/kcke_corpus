# Request to upstream from talks-text — A12-01, A12-05, A2a-20: the talk transcripts' faults, for the source report

**Asked on** 6 Dec 2026, 07:47 UTC, by the builder of `talks-text`. **Answer in this file** (a line at the end is enough).

The talk page now reads `segments[].text` and its own speaker marks only, and copes with everything below (each item
says how). None of it needs the source to change for the page to be right; the source should still know, so I ask
you to take these into `docs/UPSTREAM_REPORT.md` (§6, "app side: talks-text"). Counts are over the 3,854 files of
`public/corpus/stage3/lectures/` today.

1. **`speaker_turns` hold less than the text (A12-01, critical).** In 2,515 talks the turns leave out 1,158,346 words
   (8.8 %) that `segments[].text` has (e.g. 710923_RC1_NAIROBI S01: one turn of 83 words, the first ~440 words of the
   segment in no turn). *Asked of the source:* build `speaker_turns` so that their words are the words of `text`, or
   drop the field. *App side:* not read any more.
2. **Inferred speakers stored as data (A12-05, A12-17).** Turns with `turn_status: INFERRED_NO_EXPLICIT_MARKER` and
   `speaker_role: primary_lecturer` give a part that opens without a mark to Śrīla Prabhupāda although another speaker
   goes on (893 parts in 585 talks open so; 690505_CONV_BOSTON S03: Puruṣottama's account); reading words followed by
   a colon became speakers ("Tapasya:", "Always:", "Frog:" in 730222_SB_6_1_15_AUCKLAND). *Asked:* keep an inferred
   speaker apart from a marked one (or leave it out); a part without a mark continues the last marked speaker.
   *App side:* the transcript's marks only; unmarked words stand without a name.
3. **Marks missing in the transcript** (found by reading; the page handles them in `REVIEWED_MARKS`, lib.ts):
   710807_RC1_LONDON_S06 ("No. They were *brāhmaṇas* …", 760904_RC1_VṚNDĀVANA_S05 ("Because the animal cannot
   derive …") and 710322_CC_MADHYA_20_124_BOMBAY_S01 ("abhidheya-nāma …"): he speaks again with no mark after another
   speaker; 710222_SB_6_3_30_GORAKHPUR_S13 ("Prabhupāda Kṛṣṇa says,") and 720511_SB_2_7_2_HONOLULU_S09
   ("Prabhupāda *parama karuṇa,*"): his mark without its colon. Bold set like a mark on words that are no mark:
   680818_SB_7_9_12_MONTREAL ("Jagadīśa:" opening his explanation of the word), 720511_SB_2_7_2_HONOLULU
   ("**Yogarddhim:**", the first word of the verse he explains).
4. **Damaged bold marks** (repaired by `clean()`): `**Name*****: ***` 710203_RC1_GORAKPHUR_S01, 710807_RC1_LONDON_S17;
   `***Name:****` 710905_RC1_LONDON_S01; `De**votees: **` 710802_SB_6_1_16_NEW_YORK_S06; empty bold runs `****`: 224
   in 118 parts of 72 talks (e.g. 660523_BG_3_13_NEW_YORK_S10).
5. **Web mark-up left in the text** (dropped by `clean()`, words kept): `<br>` 148 times in 20 parts of 7 talks (e.g.
   761015_BG_UNKNOWN_CHANDIGARH, 701205_CC_MADHYA_17_133_INDORE; `<br>` plus a line break made a false paragraph);
   colour tags `<span style="color:…">` 4 in 770126_RC2_JAGANNATHA_PURI_S01; wiki switches `__NOEDITSECTION__
   __NOTOC__` in 720114_CONV_JAIPUR_S14; there also the heading "==== Hindi Transcription ====" runs on into the text
   (S08).
6. **Parts cut as overlapping windows** (the page prints the repeated words once): 3,293 words in 5 talks —
   730221_BG_2_9_AUCKLAND (1,000), 660302_BG_2_7_NEW_YORK (743), 681219_BG_2_62_LOS_ANGELES (700),
   730226_BG_2_12_JAKARTA (650), 721009_BG_2_44_HONOLULU (200).
7. **References that name no verse (A2a-20)** — cannot be linked: "[SB 6.30]" (720304_CONV_CALCUTTA_S03), "[Cc
   17.186]" (720304_CONV_CALCUTTA_S07), "[SB 1.2 17]" (740721_SB_1_2_19_NEW_VRINDABAN_S01), "[SB 2.1 invocation]"
   (741116_SB_3_25_16_BOMBAY_S07), "[Bg. 118.61]" (761123_SB_5_6_1_VṚNDĀVANA_S04); "(SB.7.6.3)"
   (710501_CONV_BOMBAY_S01) is spelled so that no reference pattern of the app reads it; brackets left open or never
   opened around references: 661202_CC_MADHYA_20_119_NEW_YORK_S05,
   661204_CC_MADHYA_20_124_NEW_YORK_S03, 670120_CC_MADHYA_25_19_SAN_FRANCISCO_S04,
   670121_CC_MADHYA_25_29_SAN_FRANCISCO_S01–S02, 680521_CONV_BOSTON_S04 (the page links them all the same).

The proof that the page shows every word under the transcript's own marks: `scripts/qa/fidelity/talks.mjs`.

## State

- 07:47 — asked.
- 08:57 — taken over by upstream: items 1–6 → `docs/UPSTREAM_REPORT.md` § 6.10 (the `<br>` count recounted: 148 in 20
  parts of 7 talks; the empty bold runs recounted at 221 in 116 parts of 74 talks by another way of counting runs of five,
  so the report says "about 220"); item 7 → § 6.8 (with shared-text's A1a-10 and A1a-11). Every quoted string was found
  again in its file by program.
