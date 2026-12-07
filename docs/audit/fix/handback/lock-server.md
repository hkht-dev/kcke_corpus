# lock-server — hand-back

Package: the server lock, the data proxy, the database rules, the server lock suite and its mock login.
Owns `lovable/**`, `supabase/**`, `scripts/release/{test_server_lock.sh,mock_login_backend.mjs,harness.mjs,harness.env.example}`.

## State — finished (first run 6 Dec 2026, 07:35 UTC; second run 09:14 UTC; third pass 7 Dec, see "Partly-done pass")

All 26 findings have a status line: **4 fixed · 6 partly · 10 needs-owner · 6 deferred** (`slice.py lock-server --open`
shows only the six `partly`). Requests to lock-server: all three answered.

| Status | Findings |
|---|---|
| fixed | A8a-01 (lock fails closed), A8a-03 (Pagefind exemption exact; breaker per source), A8a-14 (header or cookie), A7b-28 (0001 no longer redefines delete_my_data; order rule) |
| partly | A15-13 (refusal page for people; Download buttons → provenance, pipeline), A8a-09 (attempt limit; e-mail form → owner §4), A8a-04 (server + database suites; browser suite → gate-client), A15-07 (mock keeps rows; browser flow → qa-flows), O-01 (frame-ancestors + Permissions-Policy; full CSP deferred), A8a-10 (dialog wording → gate-client) |
| needs-owner | A8b-01 (decision 1: private repository + token), A7b-14, A8a-07, A8a-12, A8a-13, A8b-13 (database update 0005), O-03 (look at the injected picture; code prepared), O-04 (host build files), A15-15 (Lovable's src/server.ts), A10e-20 (decision 10) |
| deferred | A9c-10, A7b-36, A8a-19, A8a-20, A8a-21, A8b-25 (plans in the status lines) |

## Second run (6 Dec 2026, from 08:47 UTC) — the improvements after the independent security review

**Stopped at / in progress:** nothing; see the Log at the end. The earlier second-run session (another account, ended
about 08:25 UTC) had already put most of it in the tree; this run checked each item on the present code, closed the gaps
and ran both lock suites.

| Item | Where | State |
|---|---|---|
| Our own neutral link-preview picture on **every** address, not only `/` | `lovable/overlay/src/vani/public-head.ts` (title, one sentence, the app icon `/icons/icon-512.png` at the page's absolute address, `twitter:card` summary), used by `routes/__root.tsx` (every page), `routes/index.tsx` and the server lock's refusal page (`server/access.ts`) | done; server suite checks `/`, a verse, a letter that does not exist, an unknown address and the refusal page |
| The order rule of the database files | every file's header (0001, **0002 added in this run**, 0003, 0004, `docs/owner/0005_lock_rules.sql`); `docs/OWNER_STEPS_LOCK_SERVER.md` §2; `docs/LOVABLE_SUPABASE.md` §8 | done; `test_rules.sh` re-runs 0001/0002 after 0005 and 0003 out of order, and (new) checks that each file states the rule |
| A version salt in the edge-cache key | `server/data-proxy.ts` `EDGE_CACHE_VERSION = 2` in the synthetic key `/__vani-data/v2/<scope>/…` (raise it whenever what the proxy stores changes) | done; server suite: a copy kept under an older key is not served, the proxy's own key is, stage 4 from the edge cache has no address |
| A warning for a too-short dedicated secret | `server/access.ts` `config()`: a `VANI_ACCESS_SECRET` under 32 characters is not used (the derived key signs), logged once per instance, never the value; `.env.example`, `LOVABLE_SUPABASE.md` §5 say so | done; server suite: derived pass accepted, the log line once, the value never |
| Loud headers on test-only SQL | `supabase/tests/{supabase_shim,seed,checks}.sql`: a boxed "TEST FILE — NEVER RUN IT ON SUPABASE …" header, and a guard that stops at the first statement unless `vani.rules_test = 'throwaway'` | done; `test_rules.sh` §0: each stops at once and changes nothing without the marker, and (new) each carries the header in its first lines |

Also fixed in this run (the suite's own faults, found by running it on a copy made with `--no-pin`):
- `mock_login_backend.mjs`: the GitHub stand-in took the ref as one path segment, so a copy that follows the data
  branch (`claude/kind-dirac-nvp8a3`, with a slash) got 404 for every file; the path now starts at the first
  `public/` or `data/stage4/` after the ref. `test_server_lock.sh`: the matching log check accepts a ref with slashes,
  and `WANT_REF=$(grep …)` no longer ends the script under `pipefail` when `data-ref.ts` names no commit.
- No new supabase migration: 0005 stays prepared in `docs/owner/` (owner steps §2); the 0002 change is a comment.
- Foreign files (small exact edits): `docs/RELEASING.md` (counts 162 → 188 server checks, 100 → 119 database checks).

**Checked (exactly):** throwaway Lovable copy `/tmp/claude-0/s/494554464780/scratchpad/b/lock-server/v-atlas` (tar copy
of /home/user/v-atlas, its `.git` copied, node_modules linked; `node lovable/apply_overlay.mjs <copy> --no-install`,
once `--no-pin`, once `--data-ref <HEAD>`); `bunx vite build` and `bunx tsc --noEmit` → exit 0.
`WORK_DIR=<scratch>/work-srv PORT_BASE=5600 bash scripts/release/test_server_lock.sh <copy>/.output` → **188 passed,
0 failed** (both the unpinned and the pinned copy; the pinned one checks `x-data-ref` = the commit).
`WORK_DIR=<scratch>/pgtest bash supabase/tests/test_rules.sh` → **119 passed, 0 failed**; `SKIP_0005=1` → 61 failed
(the faults 0005 closes). Browser lock suite
`LOVABLE_DIR=<copy> WORK_DIR=<scratch>/work-lock PORT_BASE=5600 bash scripts/release/locktest.sh` → browser suite **67
passed, 0 failed**, without the pass cookie **7 passed, 0 failed**, flows behind the lock 11/11, smoke behind the lock
130/131 — the one was `/ask`, whose route another builder registered in `src/components/Site.tsx` at 08:57, after my
copy was made (08:48), while the tree's smoke list already named it; re-run on a fresh overlay with
`SMOKE_ONLY="=/ask,/verse,/me"` → RESULT **74 passed, 0 failed**, flows 11/11, smoke 11/11 (`/ask` ok). Final server
suite on that fresh build: **188 passed, 0 failed**; `bunx tsc --noEmit` in the copy → exit 0.

## Partly-done pass (third account, from 05:45 UTC 7 Dec 2026)

Scratch /tmp/claude-0/s/341990495187/scratchpad/b4, ports 4941/4942 (+ a data server on a port the system chose).
Both lock-server and gate-client were mine in this pass.

| Finding | New status | What was done / left |
|---|---|---|
| A15-13 | fixed | The two Download buttons now save what the page fetched (provenance `saveBytes`, pipeline `saveText`, both done on 6 Dec in answer to my requests). New: two checks in `e2e_lock_nocookie.cjs` (7 → 9) click "Download original" on `/source/verses/BG/BG_2_13.json` and "Download" on `/stage4/v/BG_2_13` in the browser that drops the cookie: the file is saved (the source file's SHA-256 = the one the page shows). A plain `<a href download>` of a data address in the same browser is `canceled` (checked by a scratch script) — so the check would catch the old way. |
| A15-07 | fixed | The round trip is in the browser lock suite (`e2e_lock.cjs` section 10, 69 → 71): device 1 saves BG 2.13, highlights words of the translation, writes a note on My Atlas, presses Sync now; the mock holds all three; a second browser context as the same reader shows the note and the highlight; "Delete my data" there empties the account; device 1 forgets both when it reads the account. Seen to fail when device 1 is not made to read the account. qa-flows' request answered (no flow needed). Found on the way: My Atlas's "Sync now" does not read highlights — `requests/me-page--lock-server--sync-now-highlights.md`. |
| O-01 | fixed | Live check 06:00 UTC 7 Dec (release 16, deployment 460fa3fc): `content-security-policy: frame-ancestors 'self' https://lovable.dev https://*.lovable.dev`, `permissions-policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `/pagefind/pagefind-ui.js` 401, og/twitter image = the app icon; the owner has used the Lovable editor (Publish → Update) since. The full content policy stays with A8b-25 (deferred, plan there). |
| A8a-10 | fixed | The Block dialog says "within 15 minutes … up to 30 days offline" (gate-client, 6 Dec); the lock suite checks it; request file answered. |
| A8a-09 | needs-owner | Server part done and tested; the e-mail form can only be protected by the owner's choice (a) CAPTCHA or (b) links only for existing accounts. Owner steps §4 corrected: (b) also stops pre-approved people who never signed in from using an e-mail link (the login service knows accounts, not the allow-list). |
| A8a-04 | needs-owner | Everything that can run here runs (server 188, database 119, browser 71 + 9, flows and smoke behind the lock). Left, only on the real host / with real accounts: `scripts/ops/edge_check.js` signed in on the live site (A15-17); a real Google and a real e-mail-link sign-in; Firefox and Safari (Playwright's Firefox download is refused by this machine's proxy). |

Branch (coordinator task): `lovable/overlay/src/vani/server/data-proxy.ts` — `DEFAULT_BRANCH = "claude/compassionate-bohr-3mtvzb"`
and the header comment. No other code, script, test, workflow or file under lovable/ named an old branch (grep of
scripts/, .github/, lovable/, supabase/, src/). The unpinned server run read `hkht-dev/kcke_corpus@claude/compassionate-bohr-3mtvzb`.

Files changed: `lovable/overlay/src/vani/server/data-proxy.ts`, `src/features/me/Landing.tsx` (A14-18 sentence),
`scripts/release/e2e_lock.cjs`, `scripts/release/e2e_lock_nocookie.cjs`, `scripts/release/locktest.sh` (counts),
`docs/RELEASING.md` (counts and two groups), `docs/OWNER_STEPS_LOCK_SERVER.md` §4, request files
(qa-flows--lock-server--A15-07, gate-client--lock-server--A8a-10 answered; me-page--lock-server--sync-now-highlights new).

Two items the coordinator added during the pass:
- **design-css A9c-03 / A9c-19** — `lovable/overlay/src/routes/__root.tsx`: `fontPreload(interLatin)`,
  `fontPreload(frauncesLatin)` first in `head().links` (`?url` imports of the two fontsource latin files,
  `crossorigin`). Checked: one file of each in `.output/public/assets`; the HTML of `/` has both preload links; in
  Chromium behind the lock (`/` signed out, `/verse/BG_2_13` signed in) each file requested once, no "preloaded but not
  used" warning. Answered in `requests/lock-server--design-css--A9c-03.md`; both findings marked fixed under design-css.
- **release-ops A15-17 (edge cache never HIT)** — the proxy's headers and key are not the cause (a public, cookie-free
  200 under a GET key on the site's host, put with the worker's `waitUntil`); it is Lovable's host (a user worker on
  Workers for Platforms; no `cf-cache-status`/`age` either). `data-proxy.ts` now says `X-Data-Cache: NONE` when the
  host gives no `caches.default`, and logs once when a `put` is refused, so the next release's verify_live tells the
  two cases apart. Server suite check changed from `MISS` to `NONE` for the harness without the stand-in (a sharper
  check). Answered in `requests/lock-server--release-ops--A15-17-edge-cache.md`.

### Results (7 Dec 2026, copy of /home/user/v-atlas at release 16 + `apply_overlay.mjs --data-ref <HEAD>`; unpinned too)
- Server lock suite `test_server_lock.sh`: unpinned 188/0 (reads `…@claude/compassionate-bohr-3mtvzb`), pinned 188/0,
  after the font preload 188/0, final tree (font preload + edge-cache marker) **188 passed, 0 failed**.
- Browser lock suite `locktest.sh` (71 + 9 checks): run 1 (branch, downloads, round trip, sentence) **80/0**, flows
  11/11, smoke 132/132; run 2 (+ font preload) **80/0**, flows 11/11, smoke 132/132; run 3 (final tree, edge-cache marker included) **80/0**, flows 11/11, smoke 132/132.
- `bunx vite build` and `bunx tsc --noEmit` in the copy: exit 0.

## What is in the repository

- `lovable/overlay/src/vani/server/access.ts` — fail closed (on unless `VANI_REQUIRE_ACCESS=0`, and on even then while
  `GITHUB_DATA_TOKEN` is set; a missing or blank database setting refuses data: 503, or 401 while passes can still be
  checked); a pass is accepted from the header **or** the cookie; only `pagefind.js` and `pagefind-worker.js` are
  public; a person who opens a data address gets a short refusal page (no script, nothing about the inside); refused
  sign-in attempts limited to 30 a minute per address (`cf-connecting-ip`).
- `lovable/overlay/src/vani/server/data-proxy.ts` — breaker per data source after 3 refusals in a row; the
  GitHub-404 hint in the log; e-mail addresses in stage 4 JSON withheld (pipeline's request A8b-02).
- `lovable/overlay/src/routes/__root.tsx` — every page: `Content-Security-Policy: frame-ancestors 'self'
  https://lovable.dev https://*.lovable.dev`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(),
  usb=()` (O-01). `lovable/overlay/src/routes/index.tsx` — the home page names the app icon as its preview picture
  (O-03). `lovable/overlay/.env.example` — the lock and token texts.
- `scripts/release/test_server_lock.sh` — **162 checks** (was 56): fail closed in 17 bundle starts, data source and
  breaker, GitHub token path (stand-in), refusal page, attempt limit, page headers, preview picture, data headers
  (x-data-ref = pinned commit, x-data-cache, 304), the stand-in's rows. `harness.mjs` — `GITHUB_RAW_STANDIN` (tests
  only). `mock_login_backend.mjs` — keeps the personal tables per made-up reader; GitHub raw stand-in with token, ETag
  and 304; `MOCK_MIGRATION_0005=1` imitates a database with 0005.
- **Database:** `docs/owner/0005_lock_rules.sql` — prepared, **not applied** (only the owner can; the package note
  said to put it under docs/ rather than supabase/migrations/ until then; the coordinator moves it once applied).
  Only approved readers write personal rows; size and row limits; songs/knowledge reading time; has_role about
  oneself only; restore keeps the reason; one change at a time and never without an administrator;
  delete_my_account / admin_remove_person / admin_remove_old_requests; delete_my_data clears the profile name. The
  site works before and after it (the client already handles both states; the requested buttons hide while the
  functions are missing).
- `supabase/migrations/0001_init.sql` — delete_my_data removed (0004 defines it), order rule in the header (A7b-28).
- `supabase/tests/{test_rules.sh,checks.sql,seed.sql,supabase_shim.sql}` — the database rules on a throwaway
  PostgreSQL 16, socket only.
- `docs/OWNER_STEPS_LOCK_SERVER.md` — six sections for the owner (decision 1, applying 0005, retention, e-mail form,
  preview picture, host files) and the release note.

## How it was checked (exactly)

- Throwaway Lovable copy `/tmp/claude-0/s/770239987828/scratchpad/w5/lock-server/v-atlas` (tar copy of
  /home/user/v-atlas without node_modules/.output; node_modules linked), overlay server and route files copied in,
  `bunx vite build`, `bunx tsc --noEmit` → exit 0.
- `WORK_DIR=<scratch>/work PORT_BASE=5344 DATA_ORIGIN=http://127.0.0.2:5346 bash scripts/release/test_server_lock.sh
  <copy>/.output` (data server `node scripts/qa/serve.mjs --host 127.0.0.2 --port 5346`, so only ports 5346/5347 were
  used) → **162 passed, 0 failed**. The same suite on the released bundle of release 14 → 55 failures (the faults).
- `WORK_DIR=<scratch>/pgtest bash supabase/tests/test_rules.sh` → **100 passed, 0 failed** (≈50 s);
  `SKIP_0005=1` → 59 failed (on 0001–0004: a waiting person writes, has_role leaks, the note is erased, two
  administrators removing each other leave 0).
- A15-15 reproduced on the copy under the harness: `/verse/%E0%A4%A`, `/letters/%ZZ` → 400 JSON.

## Foreign files touched (small exact edits)

- `docs/LOVABLE_SUPABASE.md` (docs-guides): §5/§7 lock table, status line, settings row (fail closed); §8 the order
  rule and the prepared 0005 (two bullets).
- Request files answered in place: `lock-server--pipeline--A8b-02.md`, `lock-server--qa-smoke--A15-06.md`,
  `lock-server--release-ops--A15-17.md`.

## Requests written

- release-ops: `release-ops--lock-server--A8b-01.md` (verify_live checks; RELEASING.md for 162 checks; the database
  stage `supabase/tests/test_rules.sh` in release.sh; release note).
- gate-client: `gate-client--lock-server--A8b-13.md` (withdraw / delete account / remove person),
  `--A8a-10.md` (Block dialog wording), `--A8a-04.md` (browser suite gaps), `--A8a-09.md` (e-mail form, only if the
  owner chooses), `--A15-06.md` (qa-smoke's locktest stage, passed on: locktest.sh is gate-client's).
- me-page: `me-page--lock-server--A8b-13.md` ("Delete my account" on /me).
- qa-flows: `qa-flows--lock-server--A15-07.md` (the round-trip flow).
- provenance and pipeline: `provenance--lock-server--A15-13.md`, `pipeline--lock-server--A15-13.md` (Download buttons).

## Not checked

- The browser lock suite (`locktest.sh`, gate-client's): not run here (no ports for it); run it at the release — the
  bundle files changed are access.ts, data-proxy.ts, routes/__root.tsx, routes/index.tsx.
- The real GitHub with a real token (no token may be made here); the Lovable editor preview under the new
  frame-ancestors (if it stops showing the site, the editor runs on another origin: add it); whether Lovable Cloud lets
  the migration's owner delete from auth.users (a check query is in the owner steps); the live host.

## Next

The owner's six sections (above all §1 and §2); then A8a-19 (immediate block) and A8b-25 (full CSP, Report-Only first).

## Log
- 05:50 start: scratch folder created; ports 5346, 5347.
- 06:12 A8a-01, A8a-14, A8a-03 fixed and ported; A8b-01 marked needs-owner.
- 06:40 stage 4 e-mail redaction in the proxy (pipeline's request) ported; 152/152.
- 07:00 0005 written and tested on a scratch PostgreSQL (100/100; 59 faults without it); 0001 order fix.
- 07:20 page headers, preview picture, stand-in rows, data headers (release-ops' request); 162/162; requests answered.
- 07:35 every finding marked; data server and scratch database stopped; hand-back complete.
- 08:47 second run (this account) start: scratch /tmp/claude-0/s/494554464780/scratchpad/b/lock-server, PORT_BASE 5600.
  Found the five review items in the tree from the earlier second-run session; checked each.
- 08:50 suite faults with an unpinned copy fixed (GitHub stand-in ref with a slash; WANT_REF under pipefail); 188/188.
- 08:52 0002 order-rule header; test_rules.sh checks the order rule in every database file and the test files' header;
  119/119 (SKIP_0005: 61 failed). RELEASING.md and owner steps counts.
- 09:02 locktest 67/0, 7/0, flows 11/11, smoke 130/131 (/ask registered after my copy); re-run with /ask 74/0, smoke 11/11.
- 09:13 final server suite 188/188; servers stopped (the suites stop their own); hand-back complete.
- 7 Dec 05:45 third pass (this account) start: scratch /tmp/claude-0/s/341990495187/scratchpad/b4, ports 4941/4942.
- 05:50 DEFAULT_BRANCH → claude/compassionate-bohr-3mtvzb; 06:00 no-cookie download checks, round trip, sentence.
- 06:20 run 1: server 188/0 (unpinned, pinned), browser lock 80/0, flows 11/11, smoke 132/132.
- 06:30 font preload (design-css); run 2: server 188/0, browser lock 80/0. 06:45 edge-cache marker (release-ops).
- 06:28 run 3 (final tree): server 188/0, browser lock 80/0, flows 11/11, smoke 132/132. Marks written; servers stopped.
  lock-server now: A15-13, A15-07, O-01, A8a-10 fixed; A8a-09, A8a-04 needs-owner. gate-client: A14-18 needs-owner.
