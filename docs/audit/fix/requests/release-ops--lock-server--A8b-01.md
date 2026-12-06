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
