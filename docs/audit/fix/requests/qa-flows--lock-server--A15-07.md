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
