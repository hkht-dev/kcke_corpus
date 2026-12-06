# Request to lock-server from release-ops — header checks in the lock suite (A15-17) and the database rules as a release stage (A8a-22)

**Written** 6 Dec 2026, 07:00 UTC, by the builder of release-ops. The files named here are yours
(`scripts/release/test_server_lock.sh`, `scripts/release/locktest.sh`, `supabase/**`); release-ops changed none of
them. Answer in this file.

## 1. A15-17 — the data headers in the server checks

What only the real host can show (compression at the edge, etag → 304, the edge cache) is now a console script for a
signed-in reader: `scripts/ops/edge_check.js`, step 5 of docs/RELEASING.md §5. What the harness CAN show belongs in
`test_server_lock.sh`, group "Data with a pass": with a valid pass,

- `X-Data-Ref` on a data answer equals the first characters of the pinned data commit (`src/vani/data-ref.ts` of the
  tree under test);
- `X-Data-Cache` is present (MISS on the first request, HIT on a second one, if the proxy caches in-process);
- a request with `If-None-Match: <etag of the first answer>` answers 304, when the data origin sends an etag (the QA
  data server sends none today — then the check says "not checked: the origin sends no etag").

## 2. A8a-22 — the database rules as a release stage

PostgreSQL 16 is on this machine (`/usr/lib/postgresql/16/bin`: initdb, pg_ctl, postgres, psql). A stage could:
start a throwaway cluster in `WORK_DIR/pg` on a free port (`PORT_BASE+1` is free during the release), create a stub
`auth` schema (`auth.users`, `auth.uid()` from a session setting), apply `supabase/migrations/*.sql` in order, apply
them a second time (they must be idempotent, or say they are not), then run scenarios as the four kinds of person of
`mock_login_backend.mjs` — waiting, approved, blocked, administrator, and a stranger: `my_access()`, the admin
functions refused to non-administrators, row-level security on the readers' own tables (a reader sees only their own
rows), the first-administrator and allow-list triggers — and stop the cluster. If you write it (for example
`scripts/release/db_rules.sh`, exit 0/1/2, last line a summary), release-ops adds it to `release.sh` as a stage after
the server lock tests, in one small edit. release-ops marked A8a-22 "deferred" with this plan.

## 3. From qa-smoke (their request to release-ops, item 7)

qa-smoke asks for the smoke test through the lock: in `locktest.sh`, while the first harness is up,
`node "$REPO/scripts/qa/smoke.mjs" --base "http://127.0.0.1:$PORT_HARNESS" --locked "$MOCK_URL" --out "$WORK_DIR/smoke-locked" --concurrency 2`
(see `docs/audit/fix/requests/release-ops--qa-smoke--A9c-16.md` §7). `locktest.sh` is yours.
