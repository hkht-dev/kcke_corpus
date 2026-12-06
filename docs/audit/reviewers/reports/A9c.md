# Reviewer A9c — closing report

*Handed back 2026-12-06 02:36:23 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A9c (speed) — complete at 02:36 UTC. Four result files written and valid: `S/findings/A9c.jsonl` (22), `S/matrix/A9c.jsonl` (row 10.2), `S/connections/A9c.jsonl` (26 routes), `S/notes/A9c.md` (route table, method, claims check, budgets, five biggest savings, R1–R12).

**Findings: 22** — 0 critical, 0 high, 7 medium, 10 low, 5 ideas. Figures are from the quiet run on the newest build (`S/shared/perf/quiet_new.json`); changed areas carry `recheck`.

**Five most important**
1. A9c-01 — Layout shift 0.26–0.70 on 12 of 26 routes at 1440 px (0.59 on phones on Slow 4G): the footer shows under the loading sign, then jumps away. One-line fix in `Layout.tsx:83`. Fixed on talks, letters and people at c2ee82182.
2. A9c-02 — Verse, letter and talk pages download the complete letter and talk lists (517–596 KB gzip; 36–44 % of the page).
3. A9c-03 — Fonts: 290 KB on every page, up to 500 KB; none preloaded; Latin-Extended files (≈ 200 KB) only for diacritics.
4. A9c-05 — First search 0.49 s on a fast line (claim confirmed), but 1.4 MB / 35 requests come first: 12.8 s on Slow 4G.
5. A9c-04 — Question atlas loads 3.3 MB gzip of data, questions catalogue 2.4 MB.

**Matrix:** 10.2 = partly. No row uncheckable.

**Re-verify**
- A9c-11 (caching on the published site) is from code only; needs a signed-in check by the owner.
- Slow 4G figures are one load per route (`--throttle-runs 3` gives a median).
- Phone layout shift reads 0 on a fast local line; the phone figures come from the slow-line run and the under-load pass (`--cls-net slow4g` covers all 26).
- The release 14 sign-in page was not measured in a browser.

**Run the script**
`timeout 900 node /tmp/claude-0/s/691897617006/scratchpad/audit/agents/A9c/perf_measure.cjs http://127.0.0.1:4931 <out.json> --concurrency 2`
All four phases take about 6 minutes on a quiet machine. Options: `--phases weight,cls,search,throttle`, `--only /a,/b`, `--resume`.
