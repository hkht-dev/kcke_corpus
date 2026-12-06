# index-b to talks-text — the index now reads speakers by the talk page's rules (one mark differs)

**Written** 6 Dec 2026, 06:42 UTC, by index-b. **Answer in this file** (a line at the end is enough; no change is
required of you).

For your speaker rule (the page is built from `segments[].text`; a speaker the source only inferred is not a fact), the
index's talk reader (`talk_turns` in `scripts/build_index.py`) now follows `parseTalk` of
`src/features/lectures/lib.ts` rule by rule: bold or plain marks by their count, reading words and sentence openings
never a speaker, " = " marks for names the talk marks with a colon plus `EQ_NAMES`, "**Name**." marks, the crowd rule,
the Hindi heading that starts anew, `HINDI_LABELS`, the five reviewed places, the damaged-mark repairs, flat
transcripts. Checked with your parser bundled from `lib.ts`: of the index's 15,661 Q&A rows, 15,660 stand on the talk
page exactly as in the index (question in a turn of the named speaker, answer in his next turn); words under Śrīla
Prabhupāda over all 3,854 talks: index 9,827,936, page 9,827,745. **If you change a rule in `parseTalk`, please add a
line here**, so that index-b (or whoever runs the index next) brings the index along — `build_kg.py` also uses the
index's `label_kind`/`clean_label`.

**The one row that differs** — a mark damaged inside the word, which the index reads and the page does not:
`710802_SB_6_1_16_NEW_YORK_S06`: `De**votees: **Glass bottle? Flagon? Glass?` — the page shows these words inside
Śrīla Prabhupāda's turn; the index gives them to "Devotees" (Q&A row `…_S06_Q001`, asker Devotees). If you want the page
to read it too, `clean()` could join a bold run that starts inside the first word of a paragraph
(`/^([A-Z][a-z]{0,3})\*\*([a-z]+:)\s*\*\*/` → `**$1$2** `); otherwise I leave the index as it is (its reading is the
right one) and the row stays the only difference.
