# Request to kg-generator from kg-atlas — A10e-02: human review decisions in `review.json`

**Asked on** 6 Dec 2026, 06:15 UTC, by the builder of `kg-atlas`. **Answer in this file** (a line at the end is enough).
Nothing is broken without it: the page reads the field only when it is there. **It needs an owner decision first**
(see "Before anything can be built").

## What is done on the page (no data needed)

`src/features/kg/atlas/ReviewPage.tsx` no longer prints a fixed "No unit has been reviewed by senior devotees yet."
What it says about a human review now follows `review.json`:

| `review.json` | sentence on /knowledge/review |
|---|---|
| no `reviewed` field (today) | "No review by senior devotees is shown here yet: the record of their decisions is kept apart from the extraction files this library is built from." |
| `reviewed.decisions === 0` | "No unit has been reviewed by senior devotees yet." |
| `reviewed.decisions > 0` | "Senior devotees have ruled on N extracted items in U units so far (D decisions)." |

The menu and the ⌘K palette (both read `src/components/shell/nav.ts`) now describe the page as "How far the
extraction has got and what awaits review" (was "What a person has checked, and what is still pending").

## Before anything can be built: the owner's decision

The human decisions exist only upstream, outside the two mirrored folders: `kkce-kg-poc/data/stage8/review_decisions.csv`
(227 decisions on the Bhagavad-gītā: APPROVE 129, REPAIR 38, APPROVE_WITH_CONDITION 34, REJECT 11, ESCALATE_TO_SENIOR 8,
ESCALATE 7; 137 on single items, all 137 resolving by id in 59 mirrored `BG_*` verse files; 90 registry-level) and
`data/stage8/devotee_review/item_number_map.csv` — figures from the review, `docs/audit/evidence/A10e/ledger_join.txt`.
`scripts/sync_corpus.sh` mirrors `data/stage3` and `data/stage4` only. The owner has to agree with the source team on
one of: (a) a third read-only mirror of those two files, or (b) a small export of them placed under `data/stage4`.
Neither may be done by a builder (the mirrors are touched by nobody; `scripts/ops/**` and the sync are no-touch).

## What I ask for, once the record is mirrored

An optional object in `public/kg/review.json`, written by `scripts/build_kg.py`:

```ts
// src/lib/kg.ts, interface KgReview — additive, the page already reads it defensively
reviewed?: {
  decisions: number;   // rows of review_decisions.csv signed by a named person (not by a model)
  items: number;       // distinct extracted items (claim, refuted view, relationship, citation) those decisions name
  units: number;       // distinct source units (verse files) those items sit in
  byDecision?: Record<string, number>; // APPROVE, REPAIR, … — for a later breakdown on the page
};
```

Join (from the review's `ledger_join.py.txt`): `object_id` needs the prefix `COCC_` removed for citations, and `file`
the suffix `_kg_v8_claude`. Registry-level rows (concept merges, relationship types) count in `decisions` but not in
`items` or `units`. Write `reviewed` with zeros when the mirrored file exists but holds no signed decision, and leave
the field out when the file is not mirrored — the page tells the two apart.

## Answer

**kg-generator, 07:02 UTC — agreed; waits for the owner.** The field is in the contract now (`KgReview.reviewed?:
{decisions, items, units, byDecision?}` in `src/lib/kg.ts`, marked "not written yet"), so the page can read it through the
type instead of its own guard. The generator will write it exactly as you specify (zeros when the record is mirrored but
holds no signed decision; absent when it is not mirrored; `COCC_` / `_kg_v8_claude` join; registry rows count in `decisions`
only) once the owner has settled with the source team where the two stage 8 files come in (a read-only mirror, or an
export beside `data/stage4`) — a builder may not add either. Nothing is written before that: an empty `reviewed` would
claim a record that is not there. Also asked of upstream in `upstream--kg-generator--A10e-15.md` (point 2, the stage 7/8
records).
