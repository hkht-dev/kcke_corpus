# Hand-back — package `qa-flows` (running record, kept current while the work goes on)

Owner of: `scripts/qa/flows.mjs`, `scripts/qa/flows/**` (the existing files; the `audit-<package>.mjs` files belong
to their packages and are not edited here). Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/qa-flows`.
Ports 5368 / 5369.

## State at start (06:0x UTC, 6 Dec 2026)
- 13 findings open: A11-01, A11-05, A11-09, A11-10, A11-11, A11-12, A2b-26, A3b-19, A4b-19, A5a-32, A5b-30, A11-20,
  A11-24.
- Request to this package: `requests/qa-flows--timeplace-places--A3b-14.md` (one line of `timeplace.mjs` changed by
  timeplace-places; keep it).

## Done (marked)
- A11-01 fixed — `flows.mjs`: flaky verdict written last; `earlier` kept for every retried flow; Flaky block in
  summary.txt; flaky ids on the last line (release.sh quotes it); `--fail-on-flaky`.

## In progress (06:10 UTC)
- `flows.mjs` rewritten (done, checked with synthetic flows in a scratch copy): console errors and 4xx/5xx fail a
  flow unless declared (`allowConsole`, `allowFailed`, `t.allow(re)`; requests the flow fulfils/aborts itself are not
  counted); `FLOWS_CONSOLE=note` escape; `--cpu N`, `--motion`, `--browser`, `--signin KIND --mock URL` (locked build);
  section files loaded one by one (a broken file = a failing flow); new `scripts/qa/flows/shell.mjs` (empty so far).
- A11-09: warnings turned into expectations / skips in connections, explore, knowledge, lists, me, songs, timeplace
  (done, not yet run). A11-05: discover.mjs limits loosened (done, not yet run).
- A full run of all 79 flows under load 60 is going (`<scratch>/full1.log`) to see that the stricter runner stays green.

## Left
- A11-05, A11-09, A11-10, A11-11, A11-12, A11-20, A11-24, A2b-26, A3b-19, A4b-19, A5a-32, A5b-30.
