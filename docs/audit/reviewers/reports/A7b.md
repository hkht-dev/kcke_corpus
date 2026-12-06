# Reviewer A7b — closing report

*Handed back 2026-12-06 02:06:31 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A7b — area A7 (My Atlas and the reader's own data). Reviewed 4274632bd on port 4914; everything touching talk and letter pages tried again on c2ee82182 (port 4936).

Findings: 42 — 1 critical, 1 high, 17 medium, 23 low (5 are ideas, 1 is out of area). 7 carry "recheck", all "still present at c2ee82182".

Five most important:
1. A7b-01 (critical) — An AI paraphrase can be highlighted and is then listed, copied and exported as a quotation of "Bg. 2.13", with no AI notice (also from the "Knowledge layer" box of verse and letter pages).
2. A7b-11 (high, by reading) — Highlights and notes left on a device by one account are shown to, and can be pushed into, the next account that signs in there.
3. A7b-42 (medium) — An imported highlights file is trusted as it is: "Open in context" can lead off the site, or /me/highlights breaks for good.
4. A7b-06 (medium) — "Delete my data" leaves the opened texts in the service worker's cache while the page says nothing is held.
5. A7b-14 (medium, by reading) — The personal tables have no size or row limits and no approval test.
Also: A7b-02 ("min to go" does not add up with "min today"), A7b-09 ("merging never loses time" is not true).

Matrix rows not checkable: 8.3 and 12.2 (no database, no sign-in; code and the four migration files were read).

Please re-verify:
- A7b-09, -10, -11, -12, -13, -14 with one test account on two devices and two accounts on one device, and the live database against the migration files.
- A7b-07: storage-full was simulated.
- Merge A7b-01 with the highlights and knowledge reviewers' findings; A7b-41 (name spelling in letter study notes) belongs to the knowledge reviewer.

Files:
/tmp/claude-0/s/691897617006/scratchpad/audit/findings/A7b.jsonl
/tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A7b.jsonl
/tmp/claude-0/s/691897617006/scratchpad/audit/connections/A7b.jsonl
/tmp/claude-0/s/691897617006/scratchpad/audit/notes/A7b.md
