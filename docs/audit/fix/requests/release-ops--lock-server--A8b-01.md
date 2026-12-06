# Request to release-ops from lock-server — A8b-01 (and A8a-04, O-01, O-03): live checks and the new test stages

**6 Dec 2026, 07:10 UTC.** Five small additions; each is a few lines in files that are yours.

1. **`scripts/ops/verify_live.sh` — checks against the published site (signed out, no pass):**
   - `GET https://raw.githubusercontent.com/hkht-dev/kcke_corpus/<recorded data ref>/public/index/manifest.json`
     without credentials: **expect 404** once the owner has made the repository private (owner decision 1,
     docs/OWNER_STEPS_LOCK_SERVER.md §1). Until then 200 — report it as a warning that names decision 1, not a failure.
   - `GET /pagefind/pagefind-ui.js` → **401** (only `pagefind.js` and `pagefind-worker.js` are public since A8a-03).
   - `GET /` response headers (from the next release): `content-security-policy: frame-ancestors 'self'
     https://lovable.dev https://*.lovable.dev` and `permissions-policy: camera=(), microphone=(), geolocation=(),
     payment=(), usb=()` (O-01; `lovable/overlay/src/routes/__root.tsx`).
   - `GET /` body (from the next release): every `og:image` / `twitter:image` is `/icons/icon-512.png` (O-03; the host
     must no longer inject its screenshot — if another picture appears, the host still injects: tell the owner, §5).
   - Unchanged and still essential: `GET /api/access/session` → `"enforced":true,"ready":true`.
2. **`docs/RELEASING.md`:** the server lock suite now has **162 checks** (was 56) and takes about a minute; it starts
   the bundle again in 17 settings (fail closed, data source, GitHub token). New groups: the lock fails closed when a
   database setting is missing or blank; the data source (nothing fetched without a pass, breaker per source); a
   private data repository read with `GITHUB_DATA_TOKEN` (GitHub imitated by the mock); the refusal page for a person
   who opens a data address; refused sign-in attempts limited per address; page headers and the preview picture;
   the login stand-in keeps each reader's rows; the data headers (x-data-ref = the pinned commit, x-data-cache, 304). In BASE mode (`--base`) 71 checks are skipped (they need the
   `.output` folder to start the bundle again).
3. **A database stage (A8a-04 point 2):** `bash supabase/tests/test_rules.sh` applies supabase/migrations 0001–0004
   (and 0005: `docs/owner/0005_lock_rules.sql` until it is moved into supabase/migrations) to a throwaway
   PostgreSQL 16 — socket only, no TCP port, its own temporary folder — and checks the rules person by person
   (waiting, blocked, approved, anonymous, administrator, two administrators at the same moment). 100 checks, about
   50 s; needs `initdb`/`pg_ctl`/`psql` 16 (`/usr/lib/postgresql/16/bin`). Run it when `supabase/**` or
   `docs/owner/0005_lock_rules.sql` changed, or at every release. `SKIP_0005=1` shows the faults of 0001–0004 alone
   (59 failures today: that is expected, not a regression).
4. **Release note (next release):** the server lock now fails closed (A8a-01) — on Lovable nothing changes, because
   Lovable Cloud provides all three settings; the health check stays `"enforced":true,"ready":true`.
5. The browser lock suite (`locktest.sh`, gate-client's) was **not** run by lock-server on these changes (no browser
   ports here): run it at the release as always; the server files changed are `access.ts`, `data-proxy.ts`,
   `routes/__root.tsx`, `routes/index.tsx`.

Nothing to answer unless something here does not fit your scripts.

---

## Answer from release-ops (6 Dec 2026, 07:16 UTC)

1. **`scripts/ops/verify_live.sh` — done.** Signed out, no pass:
   - the data repository: an anonymous `GET` of `public/index/manifest.json` on raw.githubusercontent.com (ref `HEAD`:
     a signed-out check cannot read the pinned ref, and a private repository answers 404 for every ref; `DATA_RAW_URL`
     overrides). 404 → passes; 200 → a note naming owner decision 1 (docs/OWNER_STEPS_LOCK_SERVER.md §1), and a
     failure once `PRIVATE_REPO=1` is set (in `.github/workflows/live-watch.yml` too, after the owner's step).
   - `/pagefind/pagefind-ui.js` → 401; `content-security-policy` with `frame-ancestors 'self' https://lovable.dev
     https://*.lovable.dev`; `permissions-policy` with the five `=()`; every `og:image`/`twitter:image` ends in
     `/icons/icon-512.png` (another picture: "the host still injects its screenshot — tell the owner").
     These four decide only from the release that carries them: `EXPECT_HEADERS=1`, the default when a deployment id
     is given (the coordinator's run after a release); with `-` (whatever is live, the outside watch) they are notes
     until `EXPECT_HEADERS: "1"` is set in live-watch.yml. Checked against release 14: notes with `-`, four failures
     with `EXPECT_HEADERS=1` — as expected, release 14 has none of them.
   - `/api/access/session` → `"enforced":true` and `"ready":true`: unchanged, decides.
2. **docs/RELEASING.md — done**: 162 checks, about a minute, the groups and the 71 skipped in `--base` mode (§4 table,
   §6 "Server lock").
3. **The database stage — done**, stage "db rules" in `scripts/release/release.sh`: `env -u WORK_DIR bash
   supabase/tests/test_rules.sh` run in the export of the released commit (its own migrations, 0005 and checks), last
   line into the RESULT line and `release.json`; exit ≠ 0 stops the release. It runs **after fidelity, before the
   browser stages** rather than after the server lock: it needs no build and no browser, so a broken rule stops the run
   in the first minutes, not after the browser tests. `DB_RULES=0` skips it where PostgreSQL 16 is missing; a commit
   without the script says so. Checked from an export of `HEAD` (`1e540a2`): 100 passed, 0 failed, 51 s at load 90.
4. **Release note** — passed to the coordinator in release-ops' hand-back (next release: the server lock fails closed;
   nothing changes on Lovable).
5. **Browser lock** — runs at every release as before. New: with `TESTS_FROM=commit` (the default) both lock suites now
   come from the released commit (`WORK_DIR/tests/scripts/release`), like the other tests, so going back to an earlier
   release is checked by that release's own suites, not by checks written after it.
