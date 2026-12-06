# Reviewer A8a — closing report

*Handed back 2026-12-06 01:40:35 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A8a — the lock (rehearsal, both lock suites, gate and server review). All four result files are written: S/findings/A8a.jsonl, S/matrix/A8a.jsonl, S/connections/A8a.jsonl, S/notes/A8a.md. S/agents/A8a/work/ is kept.

**Rehearsal (PUSH=0, private copy, exit 0):** all stages passed, nothing committed or pushed — app 4274632bdf22, data f35218a74399: smoke 82/82, flows 49/49, server lock 56/0, browser lock 35/0 + 7/0, in 10 min 28 s. The documents' 81 and 48 belong to release 10. Both original repositories are untouched.

**26 findings:** 0 critical, 2 high, 5 medium, 14 low, 5 ideas. Nine carry a `recheck` field against c2ee82182; no lock file changed there.

**Five most important**
1. A8a-01 (high) — The server lock switches itself off when one database setting is missing at run time, and no release stage tests that state. Live is locked today; setting `VANI_REQUIRE_ACCESS=1` closes it.
2. A8a-23 (medium, low confidence) — The published site serves `/package.json` from outside the build's public folder; the server files beside it name the data repository.
3. A8a-02 (high, recorded decision) — The data files are public on GitHub: the lock protects the site, not the texts.
4. A8a-03 (medium) — The search-library exemption accepts any file name; one refusal from the data source stops all data for 30 s.
5. A8a-04 (medium) — What the lock suites do not test (misconfiguration, real database rules, most administrator actions).

**Matrix:** 12.11 not checkable (Google and e-mail link need the real service); 16.3 partly; the other five work.

**Please re-verify (A8b, signed out)**
- GET `/server/index.mjs`, `/server/wrangler.json`, `/nitro.json` on the live site. If any is served as a file, the lock can be bypassed.
- Look at the `og:image` picture the hosting adds (A8a-24); I did not fetch it.
- Whether a public preview address of the Lovable project exists and is locked.
