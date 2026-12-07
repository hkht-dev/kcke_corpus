# State of every package — snapshot of 6 Dec 2026, 08:21 UTC

> **Superseded (7 Dec, 04:50 UTC):** every one of the 43 packages has handed back and releases 15 and 16 are live —
> the register `python3 scripts/audit/builders.py` and `HANDOFF.md` §5/§11 are current; this table is history.

Written when the first account's credits ran low. **At work** = a builder was running in that session; when the
session ended it stopped, and its work up to the last save is in the branch. Restart a builder for every package
marked *at work* (and for any package with findings still `open`), telling it to read its hand-back file first —
that file says what is done, what was in progress and what is left. Refresh this table at any time:
`python3 scripts/audit/progress.py` (totals) and `python3 scripts/audit/builders.py` (the register).

| Package | State at the snapshot | Findings: fixed / partly / owner / upstream / deferred / open | Not closed (ids) | Hand-back |
|---|---|---|---|---|
| talks-text | handed back | 5 / 1 / 0 / 0 / 0 / 0 | A9b-19 (partly) | `docs/audit/fix/handback/talks-text.md` |
| talks-ui | handed back | 18 / 0 / 0 / 0 / 1 / 0 | A9c-13 (deferred) | `docs/audit/fix/handback/talks-ui.md` |
| letters-people | handed back | 13 / 1 / 0 / 0 / 0 / 0 | A5b-32 (partly) | `docs/audit/fix/handback/letters-people.md` |
| reader-verse | handed back (08:29) | 21 / 4 / 0 / 0 / 0 / 0 | A1a-03 (partly), A1b-08 (partly), A1a-25 (partly), A9b-34 (partly) | `docs/audit/fix/handback/reader-verse.md` |
| reader-books | handed back | 6 / 2 / 0 / 0 / 0 / 0 | A10c-03 (partly), A1a-22 (partly) | `docs/audit/fix/handback/reader-books.md` |
| language | handed back | 5 / 0 / 0 / 0 / 0 / 0 | — | `docs/audit/fix/handback/language.md` |
| timeplace-days | **at work** | 20 / 4 / 0 / 0 / 1 / 0 | A3b-18 (partly), A9c-08 (partly), A3a-24 (deferred), A3b-28 (partly), A3b-31 (partly) | `docs/audit/fix/handback/timeplace-days.md` |
| timeplace-places | **at work** | 11 / 1 / 0 / 0 / 0 / 0 | A3b-30 (partly) | `docs/audit/fix/handback/timeplace-places.md` |
| home-journeys-network | handed back | 17 / 2 / 0 / 0 / 1 / 0 | A10a-23 (deferred), A3b-29 (partly), A9a-33 (partly) | `docs/audit/fix/handback/home-journeys-network.md` |
| search | handed back (08:25) | 23 / 5 / 0 / 0 / 0 / 0 | A10c-07 (partly), A13-13 (partly), A9c-05 (partly), A10b-39 (partly), A4a-36 (partly) | `docs/audit/fix/handback/search.md` |
| palette | handed back | 5 / 1 / 0 / 0 / 0 / 0 | A1b-28 (partly) | `docs/audit/fix/handback/palette.md` |
| sem | handed back | 14 / 0 / 0 / 0 / 0 / 0 | — | `docs/audit/fix/handback/sem.md` |
| explore | handed back | 22 / 0 / 0 / 0 / 0 / 0 | — | `docs/audit/fix/handback/explore.md` |
| kg-panel | handed back (08:31) | 8 / 0 / 0 / 0 / 0 / 0 | — | `docs/audit/fix/handback/kg-panel.md` |
| kg-atlas | handed back | 24 / 0 / 1 / 0 / 0 / 0 | A10e-02 (needs-owner) | `docs/audit/fix/handback/kg-atlas.md` |
| kg-catalogs | handed back | 11 / 1 / 0 / 0 / 0 / 0 | A9b-22 (partly) | `docs/audit/fix/handback/kg-catalogs.md` |
| kg-generator | handed back | 8 / 11 / 1 / 1 / 6 / 0 | A10b-17 (deferred), A10b-18 (partly), A10e-03 (partly), A10e-10 (partly), A5a-03 (partly), A5a-09 (partly), A5a-10 (partly), A5b-07 (partly), A10b-19 (deferred), A10b-20 (partly), A10b-36 (partly), A10e-15 (upstream), A10e-19 (partly), A5a-27 (deferred), A5a-28 (needs-owner), A5b-31 (partly), A5b-35 (deferred), A10b-37 (deferred), A10e-18 (deferred) | `docs/audit/fix/handback/kg-generator.md` |
| index-a | handed back | 7 / 4 / 0 / 2 / 2 / 0 | A10e-01 (upstream), A5a-34 (upstream), A10c-04 (partly), A10c-15 (partly), A10c-22 (partly), A10c-23 (partly), A10e-17 (deferred), A10c-24 (deferred) | `docs/audit/fix/handback/index-a.md` |
| index-b | **at work** | 12 / 4 / 2 / 2 / 10 / 0 | A10b-10 (deferred), A10b-34 (partly), A2a-08 (partly), A10b-23 (deferred), A10b-24 (needs-owner), A10c-21 (upstream), A2a-09 (deferred), A2b-13 (deferred), A2b-14 (partly), A2b-25 (upstream), A1b-20 (deferred), A10b-13 (deferred), A2b-32 (deferred), A2b-33 (partly), A2b-34 (deferred), A2b-35 (deferred), A2b-37 (needs-owner), A9c-20 (deferred) | `docs/audit/fix/handback/index-b.md` |
| songs | handed back | 28 / 1 / 1 / 0 / 1 / 0 | A9a-06 (partly), A7a-17 (needs-owner), A7a-30 (deferred) | `docs/audit/fix/handback/songs.md` |
| me-page | handed back | 15 / 0 / 0 / 0 / 2 / 0 | A7b-39 (deferred), A9a-30 (deferred) | `docs/audit/fix/handback/me-page.md` |
| me-data | handed back | 15 / 1 / 1 / 0 / 1 / 0 | A7b-03 (needs-owner), A7b-08 (partly), A7b-09 (deferred) | `docs/audit/fix/handback/me-data.md` |
| gate-client | handed back (08:25) | 27 / 1 / 3 / 0 / 0 / 0 | A8b-07 (needs-owner), A14-18 (partly), A14-22 (needs-owner), A8b-27 (needs-owner) | `docs/audit/fix/handback/gate-client.md` |
| lock-server | **at work** | 4 / 6 / 10 / 0 / 6 / 0 | A8b-01 (needs-owner), A7b-14 (needs-owner), A8a-04 (partly), A8b-13 (needs-owner), O-01 (partly), O-03 (needs-owner), A15-13 (partly), A15-15 (needs-owner), A8a-07 (needs-owner), A8a-09 (partly), A8a-10 (partly), A8a-12 (needs-owner), A8a-13 (needs-owner), A9c-10 (deferred), O-04 (needs-owner), A10e-20 (needs-owner), A15-07 (partly), A7b-36 (deferred), A8a-19 (deferred), A8a-20 (deferred), A8a-21 (deferred), A8b-25 (deferred) | `docs/audit/fix/handback/lock-server.md` |
| highlights | handed back (08:25) | 16 / 1 / 0 / 0 / 0 / 0 | A9b-33 (partly) | `docs/audit/fix/handback/highlights.md` |
| pipeline | handed back | 16 / 5 / 0 / 2 / 1 / 0 | A8b-02 (upstream), A10e-07 (upstream), A10a-10 (partly), A6a-24 (partly), A6b-07 (partly), A6a-35 (partly), A6b-14 (partly), A6b-17 (deferred) | `docs/audit/fix/handback/pipeline.md` |
| provenance | **at work** | 18 / 0 / 2 / 0 / 1 / 0 | A10e-16 (needs-owner), A12-18 (needs-owner), A6a-32 (deferred) | `docs/audit/fix/handback/provenance.md` |
| shell-header | **at work** | 19 / 3 / 0 / 0 / 2 / 0 | A9b-29 (partly), A9c-09 (partly), A9d-16 (partly), A9a-31 (deferred), A9b-32 (deferred) | `docs/audit/fix/handback/shell-header.md` |
| shell-features | **at work** | 20 / 1 / 0 / 0 / 1 / 0 | A9c-12 (deferred), A13-25 (partly) | `docs/audit/fix/handback/shell-features.md` |
| design-css | **at work** | 8 / 8 / 0 / 0 / 0 / 0 | A9a-01 (partly), A7a-14 (partly), A9b-18 (partly), A9c-03 (partly), A9a-34 (partly), A9b-16 (partly), A9d-07 (partly), A9c-19 (partly) | `docs/audit/fix/handback/design-css.md` |
| design-ui | handed back | 6 / 8 / 0 / 0 / 3 / 0 | A10a-11 (partly), A2a-05 (partly), A9d-05 (partly), A9d-06 (partly), A9d-11 (partly), A9d-18 (partly), A10a-21 (deferred), A9b-31 (partly), A9c-22 (partly), A9d-28 (deferred), A9d-30 (deferred) | `docs/audit/fix/handback/design-ui.md` |
| shared-text | handed back | 9 / 0 / 1 / 2 / 4 / 0 | A12-10 (upstream), A9c-02 (deferred), A1a-10 (upstream), A9a-04 (needs-owner), A10a-19 (deferred), A3a-19 (deferred), A6a-33 (deferred) | `docs/audit/fix/handback/shared-text.md` |
| shared-build | handed back | 9 / 5 / 1 / 1 / 0 / 0 | A12-06 (partly), A15-01 (needs-owner), A7a-16 (upstream), A9a-19 (partly), A9c-11 (partly), A9c-17 (partly), A9c-21 (partly) | `docs/audit/fix/handback/shared-build.md` |
| qa-smoke | handed back | 12 / 3 / 0 / 0 / 1 / 0 | A11-14 (partly), A15-06 (partly), A9b-30 (partly), A12-16 (deferred) | `docs/audit/fix/handback/qa-smoke.md` |
| qa-flows | **at work** | 11 / 2 / 0 / 0 / 0 / 0 | A11-11 (partly), A11-24 (partly) | `docs/audit/fix/handback/qa-flows.md` |
| release-ops | handed back | 12 / 7 / 0 / 0 / 0 / 0 | A10a-02 (partly), A11-07 (partly), A10d-05 (partly), A11-22 (partly), A15-17 (partly), A6b-15 (partly), A8b-23 (partly) | `docs/audit/fix/handback/release-ops.md` |
| sync | handed back | 7 / 4 / 0 / 0 / 1 / 0 | A10c-08 (partly), A10e-04 (partly), A6b-04 (partly), A10e-14 (deferred), A8b-24 (partly) | `docs/audit/fix/handback/sync.md` |
| docs-records | **at work** | 36 / 3 / 1 / 0 / 1 / 0 | A10c-16 (partly), A10d-14 (partly), A10d-15 (partly), A8b-16 (needs-owner), A10d-29 (deferred) | `docs/audit/fix/handback/docs-records.md` |
| docs-guides | handed back — second run at work since 08:02 (SEM_NOTES, KG_PIPELINE line 50 — the latter answered by the generator) | 6 / 2 / 1 / 0 / 0 / 0 | A4b-13 (partly), A8b-08 (needs-owner), A6b-16 (partly) | `docs/audit/fix/handback/docs-guides.md` |
| upstream | **at work** | 0 / 0 / 0 / 3 / 0 / 0 | A1a-15 (upstream), A6b-08 (upstream), A8b-03 (upstream) | `docs/audit/fix/handback/upstream.md` |
| fidelity | handed back | 0 / 0 / 0 / 0 / 0 / 0 | — | `docs/audit/fix/handback/fidelity.md` |
| ask | **at work** | 0 / 0 / 0 / 0 / 0 / 0 | — | `docs/audit/fix/handback/ask.md` |
| plans | **at work** | 0 / 0 / 0 / 0 / 0 / 0 | — | `docs/audit/fix/handback/plans.md` |
