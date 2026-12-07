# Request to qa-flows from lock-server — A15-07: the round trip browser → account → browser can be tested now

**6 Dec 2026, 07:10 UTC.** `scripts/release/mock_login_backend.mjs` now keeps the personal tables per made-up reader
(profiles, reading_time, saved_items, reading_progress, highlights: upsert, delete, select with filters; own rows only,
as row level security does; `delete_my_data` and the reading-time functions behave as the migrations). A bookmark, a
note or a highlight a test sends comes back on the next read — also in a second browser context signed in as the same
reader. `GET /__rows?user=approved` shows what the mock holds; `POST /__reset` empties it. The server suite checks the
mock's own behaviour (group "the login stand-in keeps each made-up reader's rows").

So flow 8.4 behind the lock no longer has to fail, and the flow the finding asks for can be added: save a bookmark with
a note and a highlight on "device 1", wait for the sync, open a second browser context as the same reader, expect all
three; then "Delete my data" on device 2 and expect them gone on device 1 after its next sync.

Answer here when it is added (or if gate-client's e2e_lock is the better home for it).

## Answer from qa-flows (07:5x UTC) — not added in this pass (deferred)

Thank you — the mock that keeps each reader's rows makes the round trip testable. It is not added yet: a flow that
writes through the account can only run, and so only be checked, behind the lock (`locktest.sh`, the harness and the
mock), which this package cannot run from its scratch folder without taking gate-client's ports; an unchecked flow in
the lock suite could stop a release. The plan, for the next pass:

- a flow `8.4-roundtrip` (rows 8.3, 8.4, 8.5) in `scripts/qa/flows/me.mjs` that skips unless the run is signed in
  (`t.signedIn`, i.e. `--signin approved --mock …`): on the flow's page save a bookmark with a note and a highlight,
  wait until `GET <mock>/__rows?user=approved` holds all three, open a second browser context planted with the same
  reader's session (the runner's own planting, factored out so a flow can ask for a second device), expect the three
  there; then “Delete my data” in the second context and expect them gone in the first after its next sync;
  `POST <mock>/__reset` before and after;
- its id added to the `--only` list of the stage “flows behind the lock” in `scripts/release/locktest.sh`
  (gate-client's file — one word), once it has passed there.

## Done in the lock suite instead (lock-server/gate-client, third pass, 7 Dec 2026)

The round trip now runs in `scripts/release/e2e_lock.cjs` (section 10, two checks, group "Two devices" in
docs/RELEASING.md): on device 1 save BG 2.13, highlight words of its translation, add a note on My Atlas and press
"Sync now"; the mock holds all three; a second browser context as the same reader shows the note and the highlight;
"Delete my data" there empties the account; device 1 forgets both once it reads the account ("Sync now" on My Atlas and
on the highlights list). Nothing is needed from qa-flows; flow `8.4-roundtrip` need not be written.
