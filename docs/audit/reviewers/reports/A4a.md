# Reviewer A4a — closing report

*Handed back 2026-12-06 02:28:42 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

**A4a (search, palette, shortcuts, serendipity) — final answer**

All four result files are complete: `/tmp/claude-0/s/691897617006/scratchpad/audit/findings/A4a.jsonl`, `/tmp/claude-0/s/691897617006/scratchpad/audit/matrix/A4a.jsonl`, `/tmp/claude-0/s/691897617006/scratchpad/audit/connections/A4a.jsonl`, `/tmp/claude-0/s/691897617006/scratchpad/audit/notes/A4a.md`.

**Findings: 37** — critical 0, high 1, medium 14, low 22 (5 of the low ones are ideas). Eleven carry `recheck` = "still present at c2ee82182".

**Five most important**
- **A4a-01** (high): a kind tab opened with nothing typed shows 0 on every tab, above 1,566 listed songs (or 20,301 verses).
- **A4a-23** (medium): a reference confirmed with Enter straight away opens the verse, then is pulled back to the search page — 5 of 5 tries with the processor slowed 4–6×, 0 of 2 at normal speed.
- **A4a-24** (medium): typed letters are lost on a slow device. This is the same fault as A11-02, not a second one.
- **A4a-02** (medium): under a date sort the filter panel keeps the unsorted numbers; choosing "Verses" ends in "Nothing found … another spelling".
- **A4a-30** (medium): Back from a result loses the place in the list (36 results loaded → 24 shown, opened result gone).

**Matrix rows not checkable:** none. Observed: 6.1 partly, 1.3 works, 1.7 partly, 6.2 partly, 5.3-search works, 13.5 partly. The speed figures in row 6.1 could not be judged on the shared machine.

**Please re-verify**
- A4a-23 and A4a-24 on a real mid-range phone; they were only seen under CPU throttling or machine load.
- A4a-37: "Krishna" gives 3,711 results on a fresh page and 3,759 after other searches; the cause is my guess.
- A4a-31: the `<br>` and "===HINDI TRANSCRIPTION===" part is printed on the talk page itself, which is another reviewer's area.
- Severity of A4a-01: I rated it high as "wrong numbers shown".
