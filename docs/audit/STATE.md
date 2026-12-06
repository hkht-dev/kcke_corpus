# Where the review stands (kept current by the orchestrator; read this first if the session is continued)

Reviewed commit: 4274632bdf223074aa643a62d6c7bfea74b5496e (builders' branch, 00:09 UTC, 6 Dec 2026).
Newest on the builders' branch: 1814c1f3c (release 14, 01:58 UTC: the sign-in page says nothing about what is inside).
Published code (hkht-dev/v-atlas main): 4c23cd2 (= release 14). Live deployment named by the builders: 1e32b151.
Review branch: claude/festive-meitner-5ifye5 of hkht-dev/kcke_corpus, folder docs/audit/ — saved automatically every
four minutes by tools/save_wip.py (reviewers' raw files, merged findings.jsonl with evidence, a draft report, logs).

## What is finished
- Reviewers with a closing report: A5a (knowledge hub), A7b (My Atlas, reader data), A8a (lock), A8b (exposure and
  privacy), A10c (generators and figures), A10d (documentation), A10e (source pipeline, later stages), A11 (test suites).
- Orchestrator's own checks: live site from outside, signed out (locked at releases 12 and 13); lock suites on a local
  copy of the published code with made-up users (browser 42/42, server 56/56); page tests and click-through tests
  signed in as a made-up approved reader (pages 163/164 + the one passed 3/3 alone; flows 47/49, the two failures are
  artefacts of the mock login: clock set to 2028, and a mock that stores no rows); speed figures on a quiet machine
  (02:19-02:30 UTC, newest plain build) in shared/perf/quiet_new.json.

## What is running (02:25 UTC) — every reviewer was stopped twice by the account's usage limit and resumed
A1a A1b (reading, language) · A2a A2b (talks, letters, people) · A3a A3b (time and place) · A4a A4b (search, explore,
meaning) · A5b (knowledge catalogues) · A6a A6b (coverage, mirrors) · A7a (songs) · A9a A9b A9c A9d (shell,
accessibility, speed, design rules) · A10a A10b (routes, connections) · A12 (fidelity of texts) · A15 (signed-in
reader on the locked copy). Waiting for a free place: A13 (phone and tablet walkthroughs), A14 (roles and the new
sign-in page on the release 14 locked copy, port 4874).
Deadlines given: final answers between 02:48 and 03:08 UTC.

## Still to do after the reviewers
1. Release 14: signed-out check of the live site (verify_live.sh 1e32b151, liveprobe), sign-in page findings re-checked
   against the new rule (nothing about the contents for visitors).
2. Second look at every critical and high finding on the newest build; duplicates merged (merged/decisions.json).
3. Write docs/audit/AUDIT_REPORT.md (summary, gap matrix, connection map, ranked defects, design rules and
   accessibility, speed per route, lock and privacy verdict, documentation errors, what was not checked, owner
   checks), final findings.jsonl, ROADMAP.md; privacy scan; push the review branch (no pull request).
4. Tracker rows with no verdict yet (02:20): 2.4 2.5 6.4 7.1-7.5 (A4b) · 10.2 (A9c) · 11.1 13.2 13.3 13.4 13.6 (A7a)
   · 12.7 (orchestrator) · 14.5 14.6 14.8 14.10 14.11 (A5b) · 15.1 15.2 15.7 17.4 (A6b).

## Rules that bind the review (unchanged)
Review only: no push to claude/kind-dirac-nvp8a3 or main, no release, no Lovable or database change, no sync of the
source, data folders untouched, no pull request. No sign-in on the live site; signed-in checks only on the local
locked copy with made-up users. Never an e-mail address, key or token in any file. "Owner check" marks what only the
real service can settle: Google and e-mail sign-in, the real database rules, the live site signed in.
