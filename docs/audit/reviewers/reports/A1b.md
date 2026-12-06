# Reviewer A1b — closing report

*Handed back 2026-12-06 02:34:31 UTC. The reviewer's own words; the merged, checked statements are in `docs/audit/findings.jsonl` and `AUDIT_REPORT.md`.*

## message

A1b (Language and highlights) — finished 02:34 UTC. All four files are complete: `S/findings/A1b.jsonl` (28), `S/matrix/A1b.jsonl` (6), `S/connections/A1b.jsonl` (5), `S/notes/A1b.md`.

**Findings by severity:** 1 critical, 2 high, 10 medium, 10 low, plus 5 ideas (filed as medium).

**Five most important:**
- **A1b-01 (critical)** — A sentence highlighted in the knowledge panel (AI-extracted) is listed on `/me/highlights`, copied and exported to Markdown/JSON as a plain quotation under "Bg. 2.13", with no "AI-extracted" mark. Reproduced twice.
- **A1b-02 (high)** — Verse share card is not fitted to its text: the attribution line is clipped for 6 of 18 sampled verses at default settings, 12 of 18 in the square shape, and gone on long verses.
- **A1b-03 (high)** — Word page "Books" tile and "Where it appears" chart use only the first 60 verses in corpus order: `ca` shows "1 book", `kṛṣṇa` shows CC 32 against 389. 384 words are affected.
- **A1b-04 (medium)** — Devanagari typed into the dictionary filter or the śloka finder is silently ignored; the full list stays.
- **A1b-07 (medium)** — Words of the verse itself show no meaning and cannot be tapped or focused; only the word-for-word list entries can, contrary to row 1.2.

**Matrix:** all six rows (1.2, 1.5, 5.1, 5.2, 5.3, 8.5) are "partly"; none is "not checkable". Row 5.3's figures are confirmed on the search page and palette, also on port 4931.

**Not checkable here:** account sync, sign-out, "Delete my data", a real phone's selection handles and share sheet, the published site.

**To re-verify:**
- A1b-28 is outside my area and was seen once (song author and title without diacritics, raw `[[bg/1/1|` in a palette snippet).
- A1b-13 (tracker figures) is still present in the release 14 documents.
- A1b-26 (citations) is still present on port 4931.
