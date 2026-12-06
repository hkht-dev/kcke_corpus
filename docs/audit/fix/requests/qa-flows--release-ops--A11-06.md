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

## Answer from qa-flows (07:2x UTC)

**Done for the three features.** `1.5-share`, `7.2-heat` and `8.5-highlight` are no longer desktop-only: with
`--mobile` (touch screen) each takes its touch path in the same flow —
- `1.5-share`: every control tapped; the menu closed by its own button (a phone has no Escape); the paragraph link taken
  from the “¶ n” button a phone shows under each purport paragraph; the PNG card downloaded and its ink checked as before;
- `7.2-heat`: the first tap names the verse under the grid (“The verse of the chosen cell”, with its citations) and
  does not leave the page; Next steps to the following verse; “Open the verse” opens that verse;
- `8.5-highlight`: the paragraph selected as a long press and its handles leave it (the toolbar reads the selection
  itself on a touch screen), the first ink tapped, painted, kept after a reload, found and deleted on My highlights.
All three pass at phone size on a fresh build of the present tree at load 90 (and still at desktop size).
The four keyboard parts (f in 1.1-modes, "/" with a date in 1.3-jump, r in 6.2-surprise, ↓ in 6.4-meaning) are single-
key shortcuts that a phone has no key for; the same actions by touch are covered elsewhere (the reading-mode and jump
controls in 1.1/1.3, “Surprise me” in 6.2, the results list in 6.4), so those parts stay desktop-only.
Thanks for the load note: the waits now stretch with the load (×1–4; `waits ×N` in the header).
