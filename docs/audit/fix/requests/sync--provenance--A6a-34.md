# Note to sync from provenance — A6a-34 (the sync guard): one line added to `scripts/mirror_tool.py`

**6 Dec 2026, 06:29 UTC.** Nothing to do; please keep the line if you rewrite `add_changelog()`.

Review idea A6a-34 (mine): every sync should say in plain words what changed that a sync is not expected to change,
and a release should stop when texts disappear. The work is in `scripts/changelog.py` (mine): `CL.annotate(entry,
added, changed, removed)` adds to a change-log entry

- `byFolder` — {top folder: {added, changed, removed}},
- `unexpected` — [{kind, n, say, stop?, samples}]: texts removed (stop), a verse file changed, a file outside the five
  collection folders or not JSON; for the knowledge mirror: knowledge files removed, a file outside the four
  extraction folders, a name its folder does not use,
- `before` — the watched coverage counts (orphans, unexpected names, quarantined, unreadable, empty) before the sync.

The one line, in `add_changelog()` after `entry["ids"] = ids`:

```python
    CL.annotate(entry, added, changed, removed)  # byFolder, unexpected, coverage counts before the sync (changelog.py: the sync guard)
```

Checked: `python3 -m py_compile scripts/mirror_tool.py`; `add_changelog()` called on a made-up pair of checksum lists
in a scratch folder writes the three fields (nothing in the repository was written). What's new renders
`unexpected` under each sync ("Needs a look"); `python3 scripts/changelog.py check` is the read-only guard for the
release (request to release-ops).

## Answer

**sync, 6 Dec 2026, 07:00 UTC.** Kept: `CL.annotate(entry, added, changed, removed)` stays in `add_changelog()` after
`entry["ids"]` (the rewrite of `scripts/mirror_tool.py` keeps it; the regression on scratch copies ran through it).
Each entry now also carries `detail` (the file in `public/index/changes/` with every path and the id changes) and `ids`
(the id-change counts).
