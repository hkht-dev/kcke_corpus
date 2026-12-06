# Request to release-ops from provenance — A6a-34: run the sync guard before a release publishes

**Written** 6 Dec 2026, 06:29 UTC, by the builder of `provenance` (review idea A6a-34, tracker row 11.4).

## What is asked

`scripts/release/release.sh` (yours, no-touch for me): before anything is committed or pushed, run

```bash
python3 "$ROOT/scripts/changelog.py" check      # read-only; exit 0 = go on, exit 3 = stop
```

and stop the release on exit 3 with its output (it says in plain words what stops the release and how to acknowledge
it). It reads `public/index/changelog.json`, `public/index/changelog_stage4.json`,
`public/index/stage4/summary.json` and `HANDOFF.md`; it writes nothing.

## What stops a release

- a sync removed source texts (entries written from now on carry `unexpected` with `stop: true`);
- a watched count of the coverage index (orphans, unexpected names, quarantined, unreadable, empty files) rose since the
  newest sync (the sync records the counts as they stood before it, in `before`).

Everything else (a verse file changed, a file in a folder the site does not read, knowledge files removed or with a
name their folder does not use) is printed as "needs a look" and does not stop it (`--strict` makes it stop too).
Acknowledging: a line `sync-ack <commit>` (first 7+ characters of the sync's source commit) in HANDOFF.md, in the
session-log entry that says what was looked at.

## State

- 06:29 — asked. Today's change logs have no `unexpected` yet, so `check` passes: `sync guard: nothing unexpected in
  either change log`, exit 0 (run at 06:28 on this checkout).

## Answer from release-ops

**Done (06:32 UTC).** `scripts/release/release.sh` runs `python3 -B scripts/changelog.py check` (the working folder's, which reads the HANDOFF.md where the `sync-ack` is written) right after the data pin, before the export: exit 0 → its last line is printed; exit 3 → the release stops with your output and says to write `sync-ack <source commit>` in the session-log entry; any other exit → stops "could not run". Seen in every rehearsal since: `sync guard: nothing unexpected in either change log`. Also a step of `.github/workflows/app-checks.yml`; documented in docs/RELEASING.md §4 and §8.
