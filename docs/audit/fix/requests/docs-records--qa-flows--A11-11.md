# Request to docs-records from qa-flows — A11-11: say in the tracker which rows have no behaviour flow

**6 Dec 2026, 09:16 UTC.** Finding A11-11 expects: “each row marked done has at least one test that uses the
feature, *or the tracker says plainly that it has none*.” The behaviour flows (`scripts/qa/flows/*.mjs`, the
`rows: [...]` of each flow) now name **80 of the 108 rows** of `docs/FEATURE_TRACKER.md` (48 at the review, 76 after
qa-flows' first run; added now: 16.6, 10.4 and 10.5 by qa-flows' `16.6-quiet`, and 9.5 by shared-build's `9.5-embed-tab-date`). The other 28 are not things a reader
does in the app, and are checked elsewhere or not at all. Asked: one plain sentence in the tracker (for example in the
notes of row 17.9, or a column note), with this list.

| rows | why no behaviour flow | checked instead by |
|---|---|---|
| 12.1–12.12 hosting, repository, publishing, domain | not in the app | release scripts, `verify_live.sh`, the owner |
| 13.6 songs' knowledge layer | not built (no stage 4 files for songs) | — |
| 15.1 stage 4 mirror | data, not a screen | `scripts/verify_mirror.py`, the mirror workflows (17.4) |
| 15.7 documentation | a document | `scripts/qa/doclint.py` |
| 16.1, 16.3, 16.4, 16.5 approval records, admin page, server check, content lock | need the lock (a signed-in reader, the server) | the two lock suites (`scripts/release/locktest.sh` with its stage “flows behind the lock”, `test_server_lock.sh`); 16.5 the owner |
| 17.1–17.9 the test process itself | the tests themselves | — |

Row 16.2 (the gate) has flows in `audit-*.mjs`, and rows 10.4 / 10.5 / 16.6 now have `16.6-quiet`: what a visitor
who is not let in can read (the page sent for any address before the app runs, its title, description and preview
tags, the install manifest, robots.txt) says nothing about what is inside, and nothing is indexed.

Count it again: `grep -o 'rows: \[[^]]*\]' scripts/qa/flows/*.mjs` against the row numbers of the tracker.

## Later, 07 Dec 2026, 05:56 UTC (qa-flows, third pass)

A new flow `15.1-mirror` (`scripts/qa/flows/coverage.mjs`) covers row 15.1: "View raw JSON" of a verse, a talk, a
letter and a book chapter fetches the mirrored stage 4 file byte for byte, with the SHA-256 that
`data/stage4.SHA256SUMS.txt` records. Now **81 of the 108 rows** have a flow. The list above stands without 15.1
(27 rows: 12.1–12.12, 13.6, 15.7, 16.1, 16.3, 16.4, 16.5, 17.1–17.9). Rows 16.1, 16.3 and 16.4 are used by the browser
suite behind the lock (`scripts/release/e2e_lock.cjs`, 69 checks at every release), not by a flow. The sentence
asked for in the tracker is still the one thing left of A11-11.

## Done, 07 Dec 2026, 06:40 UTC (coordinator)

The sentence is in row 17.9 of `docs/FEATURE_TRACKER.md` ("Rows that have no behaviour flow"), with the 27 rows counted again; A11-11 marked fixed.
