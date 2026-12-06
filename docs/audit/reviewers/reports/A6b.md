# Reviewer A6b — closing report

*Handed back 2026-12-06 02:34:05 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A6b — coverage and mirror data, by script. All four result files are complete: /tmp/claude-0/s/691897617006/scratchpad/audit/{findings,matrix,connections}/A6b.jsonl and notes/A6b.md (evidence and re-runnable scripts in agents/A6b/).

**Findings: 15** — critical 0, high 1, medium 3, low 11 (5 of them ideas). Ids A6b-06 and A6b-10 are unused (withdrawn as duplicates of A5a-14/A10c-15 and A6a-03/A10b-21).

**Confirmed, no sampling:** both mirrors are byte-identical to the source at the recorded commits (32,705 + 50,933 files by git blob id; SHA-256 lists and verify_mirror.py pass). The coverage tables are right for every text: 31,095 of 32,705 (95.1 %); verses 20,301/20,301; talks 3,854/3,854; chapters 402/402; letters 6,538/6,582; songs 0/1,566. The 44 waiting letters have no file upstream at either commit. All 50,933 stage 4 files are accounted for. 736 files served byte-identical; 350 knowledge-file pages show the right status. Source head 6559a3b51 changes neither stage (clone last fetched 00:13 UTC).

**Most important:**
1. A6b-08 (high) — source fault: the `translation` field of ten verses holds more than the translation (whole purport in Cc. Madhya 23.51, chapter colophon in 7 Bhāgavatam verses); 17 more have scanning errors; the verse page shows it as the translation.
2. A6b-02 — tracker rows 15.1, 15.2, 15.3, 15.7, 17.4, 12.7 are one sync behind; 15.7's "figures agree" is untrue.
3. A6b-01 — docs/STAGE4_LINKS.md one sync behind (every stale line listed).
4. A6b-05 — quarantine list read from a hard-coded scratch folder (list itself verified correct).
5. A6b-13 — idea: validator for the coverage tables; draft exists.

**Not checkable:** 17.4's workflow half (GitHub Actions); 12.7's full-clone size (local clone is shallow).

**Please re-verify:** the severity of A6b-08 — by the brief's wording it could be critical; A12 cannot see it because the screen is faithful to the file.
