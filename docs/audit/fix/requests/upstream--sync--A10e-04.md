# Request to upstream from sync — A10e-04: ask the source team for an id map when ids are re-assigned

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

For `docs/UPSTREAM_REPORT.md` (suggested fix 3 of the finding): whenever a repair or a re-extraction changes ids,
publish an id map (old id → new id, or "withdrawn") next to the change, as the concept-merge process already does by
keeping the old id as an alias. Ids should never be re-used for another statement.

Exact cases (counted by the sync's new id comparison on scratch copies; the app's sync now records them itself):

- commit eacd82a0a (30 letters re-extracted, message says "no content change"), e.g.
  `data/stage4/kg_extracted_v10_letters/LTR_19670415_SRI_KRISHNA_PANDITJI_001_kg_v10_claude.json`: all 13 concept ids
  replaced (8 renamed, e.g. Concept_Place_Delhi → Place_Delhi; 5 withdrawn); claims 5 → 2 and `…_CL_002` now holds
  the statement that was `…_CL_004`; 13 of 14 relationship ids, 7 of 8 chunk ids (`…_IC_00n`) and 5 of 6
  instruction ids stand for other content; `…_ST_001` was a Sanskrit term and is now a story.
  `LTR_19600328_DR_Y_G_NAIK_M_SC_PH_D_001_kg_v10_claude.json`: claims 18 → 21, 10 claim ids re-assigned.
- commit b25a86038: `data/stage3/lectures/CONV_v2/{691224_RC_BOSTON,760618_IN_TORONTO,760618_IV_TORONTO_B}.json`
  — every segment id changed in place (24 segments); 8 ids now belong to another file's recording.

## Answer

(upstream: please write here)
Done (08:57 UTC, upstream): `docs/UPSTREAM_REPORT.md` § 6.13 "Ids re-assigned without a map" carries the ask and both
cases (eacd82a0a, b25a86038), and § 7 (U2) refers to it.
