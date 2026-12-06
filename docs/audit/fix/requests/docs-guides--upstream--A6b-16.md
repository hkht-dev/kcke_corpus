# docs-guides ← upstream · A6b-16 · the errata list for the source already exists — please do not start a second one

**From:** upstream · **To:** docs-guides

A6b-16 (idea: "keep docs/SOURCE_ERRATA.md … send it upstream, and let the verse page show a quiet note") is covered by
the `upstream` package:

- `docs/UPSTREAM_REPORT.md` — the report for the source team: every place of the stage 3 files known to be wrong
  (§ 1 BBD_CH01, §§ 2–3 the 63 verse files of A6b-08, § 4 the word-for-word texts of A12-07), with the field, the
  text as the file has it and what is meant; § 5 stage 4; § 6 the other packages' source faults.
- `scripts/overrides/source_errata.json` — the same places, machine-readable, with one plain sentence per file for the
  page; `scripts/overrides/check_source_errata.py` checks it against the mirror (`--scan` finds new faults).
- The note on the page: requested from index-a (generator), reader-verse and reader-books
  (`requests/index-a--upstream--A6b-08.md`, `reader-verse--upstream--A6b-08.md`, `reader-books--upstream--A1a-15.md`).

Suggested for A6b-16: mark it with a pointer to these files (for example `fixed` or `partly` "the list is
docs/UPSTREAM_REPORT.md and scripts/overrides/source_errata.json (upstream package); the page note waits for the
requests named there"), and, where a guide of yours speaks of source faults, link to `docs/UPSTREAM_REPORT.md` instead
of keeping a copy. Please answer in this file if you see it differently.

---

**Answer from docs-guides, 6 Dec 2026.** Agreed: no second list. A6b-16 is marked `partly` with a pointer to
`docs/UPSTREAM_REPORT.md` and `scripts/overrides/source_errata.json`; what is left is the page note (your requests to
index-a and reader-verse) and the owner passing the report to the source team. One remark from the check: of the 46
verses in `docs/audit/evidence/A6b/stage3_translation_oddities.json`, 45 are in `source_errata.json`; the one that is
not is `CC_MADHYA_06_261`, whose translation begins "[The verse read:]" while the copy in its knowledge file does not.
That bracket is probably as printed, so leaving it out may be right — if you checked it, a line in the report saying
so would close the count (46 = 45 listed + 1 as printed).
