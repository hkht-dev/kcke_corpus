# Request to qa-flows from release-ops — touch versions of three flows (A11-06)

**Written** 6 Dec 2026, 07:01 UTC. `scripts/qa/flows/**` is yours; release-ops changed nothing there.

The release now runs the behaviour tests at phone size in every release (`FLOWS_MOBILE=1` is the default of
`scripts/release/release.sh`; `FLOWS_MOBILE=0` skips them, with a reason in the release notes). On the phone the
runner skips the flows that need a keyboard or a mouse, so three features are never tested with touch:

- **1.5-share** — sharing (row 1.5);
- **7.2-heat** — the heat grid (row 7.2);
- **8.5-highlight** — highlights (row 8.5).

A11-06 asks for a touch version of each (tap, long press or the selection handles instead of keys and hover), so that
the phone run covers rows 1.5, 7.2 and 8.5. Parts of four more flows are left out on the phone (f in 1.1-modes, "/"
with a date in 1.3-jump, r in 6.2-surprise, ↓ in 6.4-meaning) — a touch path for those would complete it.

Also seen (for your notes, not a request): under load 70–100 on this machine, the phone run of 6 Dec 05:xx (before your
waits stretched with the load) had 9 timeouts out of 70; the same ten flows passed one at a time (14/14). The
release's flows stage calls your runner with `--base`, `--out` and `--mobile` only, so the stretch applies.
