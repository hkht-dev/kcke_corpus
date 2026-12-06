# A8a — the lock: release rehearsal, both lock suites, review of the gate and server code

Reviewed commit `4274632bd` (data commit `f35218a74399`). Paths below are relative to `S` = the audit folder unless
they start with a repository path. All people in my experiments are made up; no real address, key or token is written
here. Nothing was written in the three repositories (`git status` of both originals after the rehearsal: 0 lines).
Re-read against the newest commit `c2ee82182` (brief §10): no gate file, no overlay server file, nothing under
`supabase/` and nothing under `scripts/release/` changed; my seven tracker rows are word for word the same; the
findings that rest on a changed document carry a `recheck` field.

## (a) What I checked

### Part 1 — the rehearsal (the one permitted run of `scripts/release/release.sh`, `PUSH=0`, on a private copy)
Copy of `v-atlas` on `main` (`e901cfc`) in `agents/A8a/v-atlas`, `bun install`, then the command of the task. Exit code 0.

`RESULT: all stages passed, nothing committed or pushed (PUSH=0) — app 4274632bdf22, data f35218a74399: smoke 82/82,
flows 49/49 flows passed, server lock 56 passed, 0 failed, browser lock 42 passed, 0 failed — browser suite 35, without
the pass cookie 7. … left as the sync made it, with 0 uncommitted file(s) (10 min 28 s)` (`agents/A8a/release.log` line 21)

| stage | result | started at | log (`agents/A8a/work/logs/`) |
|---|---|---|---|
| pull (copy of the Lovable repository) | ok, nothing new | 0:00 | `pull.log` |
| export of the commit | ok | 0:01 | — |
| type-check | ok | 0:02 | `tsc.log` |
| build | ok | 0:04 | `build.log` |
| smoke | **82/82** | 0:05 | `smoke.log`, `../smoke/report.json` |
| flows | **49/49**, 2 min 49 s, "0 flaky" (one flow needed a second attempt — A8a-06) | 1:36 | `flows-desktop.log`, `../flows/report.json` |
| sync onto the Lovable copy | 275 files planned — 0 written, 275 unchanged (its `main` already equals this commit's overlay) | 4:27 | `sync.log` |
| Lovable build | ok | 4:28 | `lovable-build.log` |
| Lovable type-check | ok | 4:57 | `lovable-tsc.log` |
| server lock | **56 passed, 0 failed** | 7:52 | `server-lock.log` |
| browser lock | **35 passed, 0 failed** and **7 passed, 0 failed** (without the pass cookie) | 8:01 | `locktest.log`, `e2e_lock.log`, `e2e_lock_nocookie.log`, screenshots `../shots/` |
| commit + push | not run (`PUSH=0`) | — | — |

Against the documents: server lock 56/56 and browser lock 35/35 + 7/7 as claimed. Smoke 82 (claimed 81) and flows 49
(claimed 48): the claims belong to release 10; the reviewed commit has one more address and one more flow (search by
meaning). The guide's own figures are stale (A8a-17). Search timings printed by the suite (2,748 ms; 4,235 ms "SLOW")
were taken on a loaded machine and are not findings.

### Part 2 — what the suites prove
**Server lock, 56 checks** (`test_server_lock.sh`; curl against the real bundle under `harness.mjs`, mock database):
- pages (4): `/` and a deep link answer 200; `x-robots-tag: noindex, nofollow`; the home HTML holds no verse text.
- data refused without a pass (10): five addresses (index, stage 3 verse, knowledge digest, search index, stage 4 file) → 401;
  body `access_required`; `no-store`; the search library file is exempt (200); a nested `.js` is not (401); HEAD → 401.
- opening a session (14): no token / junk / expired → 401 with reason; waiting → 403 `pending`; blocked → 403 `blocked`;
  database error → 503 with `database_500`; approved → ok, about 15 minutes, administrator flag, cookie attributes,
  `no-store`; a waiting answer clears the cookie.
- data with a pass (13): the five addresses by header → 200; by cookie → 200; `private, max-age=300`; `Vary`; bytes intact;
  missing file → 404; parent path → 404; session state with and without a pass.
- forged passes (12): other user id, longer expiry, flipped signature, truncated, empty, garbage, wrong version, a sign-in
  token used as a pass (header and bearer), correctly signed but expired, signed with another secret → 401; a pass made
  by an independent implementation of the documented format → 200.
- sign-out and methods (3): DELETE clears the cookie; PUT → 405; POST to a data address → 405.

**Browser lock, 35 checks** (`e2e_lock.cjs`; Chromium, a copy of the Lovable tree rebuilt against the mock):
signed out (5): landing not the verse, no data request, no page error, clean console, a hand-made data request → 401 ·
waiting (3) and blocked (3): the right screen, no data, no page error · approved (12): the application renders, data
loads, every request carries the pass header, one session call, no errors, cookie is HttpOnly / Secure / SameSite=None,
a verse page, search with results, all 37 index requests succeed, the cookie alone opens data, a sign-out control on
`/me` · sign-out (3): back at the landing, cookie gone, data refused · administrator (4): the waiting request is listed,
the People tab lists everyone, no errors · reader (1): the administrators' page refuses · phone (1): no sideways scroll on
the landing · approving (3): the list empties, no errors, the approved person gets in.
**Without the pass cookie, 7 checks** (`e2e_lock_nocookie.cjs`): the application renders; a request without the header is
refused; search works; all 24 index requests carry the header; the search library starts no worker; no page error; console clean.

**NOT tested by any stage** (I ran most of these myself — see Part 3 and A8a-04):
1. Any incomplete configuration: every stage hands the bundle all three database settings (`scripts/release/lib.sh:221-229`)
   and the browser suite always builds a copy with its own settings (`locktest.sh:50-54`). A server whose lock is off, and
   a pushed build whose browser gate is off, both pass. `VANI_ACCESS_SECRET` is never set.
2. The real database rules: the mock answers from a table (`mock_login_backend.mjs`), so row-level security, the
   first-administrator rule, the allow-list and the six administrator functions are not exercised.
3. The data source: GitHub with or without a token, the edge cache (`caches.default`, `data-proxy.ts:198-210,271-278`
   never runs under Node), upstream 5xx / 429 / redirect / silence, the 30 s breaker, 304, Range, OPTIONS, made-up
   library names.
4. Screens and moments: "cannot verify", the notice inside an embedded frame, the link-error message, a block while
   reading, reading offline after a block, renewal and expiry of the pass in real time, the return to the address asked for.
5. Administrator actions other than Approve: block with a reason, restore, make / remove administrator, add / remove an
   address, the history after an action, the header badge (the mock gives no count, so it never shows).
6. Light and sepia, any browser but Chromium, the e-mail link, Google.
7. Weak checks: "reader: admin page refuses" passes on any page that does not show the waiting person's address
   (`e2e_lock.cjs:153`); "no cookie: console clean" ignores every console line containing 401 (`e2e_lock_nocookie.cjs:51`).

### Part 3 — the questions of the task, answered
**The access pass.** Made by `POST /api/access/session`: the server passes the browser's sign-in token to the database
function `my_access` (10 s limit) and, for an approved person, answers with `v1.<user id>.<expiry>.<signature>` —
HMAC-SHA256 with a key derived from `VANI_ACCESS_SECRET` (if ≥ 32 characters; a shorter one is silently ignored) or else
from the service-role key (`access.ts:84,129-145`). Bound to the user id and the expiry only: not to a device, address
or session. Lifetime 15 minutes (`access.ts:47`; measured 899 s). No revocation: after a block a new session is refused
(403, cookie cleared) but the pass already handed out kept returning data and `valid:true` (E2; in the browser the open
page fetched a verse again, B9). **How long a blocked reader can still read:** online up to 15 minutes by the pass;
the page itself asks again every 5 minutes, on focus and at the next refusal, then shows the blocked screen and wipes the
saved texts (measured: only the shell and asset caches were left, and the verse file answered 401); the browser's own
cache may reuse a guarded answer for 5 minutes (`private, max-age=300`, `Vary: Cookie, X-Vani-Pass`); **offline, up to
30 days** from what is already on the device (the `vani-access` note; measured: blocked + no connection → the verse was
still readable, B10). Copyable: yes — it worked from a second client with no cookies and another User-Agent, as header
and as a hand-typed cookie (E1). Cookie: `Path=/; Max-Age=900; HttpOnly; Secure; SameSite=None; Partitioned`
(`access.ts:158`); HttpOnly protects little because the same pass is in the JSON answer and in the page's memory
(`pass.ts`). The `vani-access` note holds user id, e-mail address, administrator flag and time in the browser's storage;
forging it opens nothing online (landing, 0 data requests) but makes the browser download the application code (B5).

**The data proxy.** No path leads out: encoded slash and backslash, hidden files, empty segments, absolute addresses,
NUL and CR/LF answer 404 without a request to the data source; double encoding, `@host`, `%3F`, `%23` and full-width dots
become literal file names there (404); the query string is ignored; repository, branch and commit come from server
settings only (E3; the same on the published address: 16 odd forms never returned data, `shared/live/probe_more.txt`).
Exempt from the pass: `/pagefind/<one segment>.js|.mjs|.css` — that also matches any made-up name (A8a-03). Other
methods: 405 with or without a pass, no CORS headers (E5). Range is ignored: the whole file with 200 (E6). Errors: 502
"Data source error", 503 "Data source refused the request" / "temporarily unavailable" — the upstream body, with whatever
it says, is not passed on (E8). Caching: guarded 200 / 304 / 404 → `private, max-age=300` + `Vary`; 401 → `no-store`;
bad-shape 404 → `public, max-age=60`; exempt files → `public, max-age=300, s-maxage=86400`. GitHub refusing (401 / 403 /
429): one such answer closes all data for everyone for 30 s (A8a-03); a database that never answers → 503 after 10 s.
The data token is sent only to GitHub hosts, never to a `DATA_ORIGIN`; the reader's cookie and pass are never sent on (E9b).

**Approval and roles.** First administrator: the first person with a confirmed address while no administrator exists and
no "first administrator" entry is in the history (so it happens once only); with addresses on the advance list only a
listed address can take the seat. Through the database's own interface a waiting person reads one row (the own), 0 roles,
0 listed addresses, 0 history entries; 15 ways to let oneself in were all refused; the anonymous role gets nothing. Two
holes: `has_role` answers anyone (A8a-12) and the personal tables accept unbounded writes from waiting people (A8a-11).
Last administrator: one cannot remove or block oneself, but two can remove each other at the same moment → none left,
and the seat does not reopen (A8a-07). "Restore access clears the block reason": confirmed, with its cause (A8a-13).
Audit: every administrator function writes who, what and when; nobody, administrators included, can edit or delete the
history. Not recorded: who read the lists, sign-ins, passes handed out (A8a-20).

**The gate in the browser.** Before approval a signed-out deep link loads 48 requests, 39 scripts, **0 data files, 0 calls
to `/api`, nothing from another origin**; the application's own code is not fetched; storage holds only the return
address; no cache, no service worker (B1; published address: 50 requests, 0 data, `shared/live/liveprobe.txt`). Embedded
frames show a one-line notice and ask for no data (B2). There is no "not found" page while signed out: every address
shows the landing page (the server answers 200 with the same shell for any address). Waiting, blocked and "cannot verify"
screens: right titles, 0 data, no sideways scroll at 1440 / 768 / 375 px in dark, light and sepia (B6–B8, B14). The
e-mail link returns to the site's own origin only; the remembered return address must start with one `/` (three hostile
values stayed at `/`, B12). The form answers the same for any address (no way to learn who is a member). No request
limit on the session address (60 of 60 made-up tokens reached the database, A8a-09). Text from the address appears in
the sign-in panel (A8a-08).

**What guarantees that the published build has the lock on.** Two independent switches. Browser gate: `accessRequired =
supabase !== null && VITE_REQUIRE_ACCESS !== "0"` (`src/features/me/access.ts:26`) — decided at build time by the
database address and key in the Lovable repository's tracked `.env`. Server lock: decided at run time, per host, by the
three database settings, `VANI_REQUIRE_ACCESS` and the data token (`access.ts:84-88`) — it **fails open** when one
database setting is missing and neither of the other two is set (A8a-01). No release stage fails when either set of
settings is missing. What does notice: `scripts/ops/verify_live.sh` when run after a publish, the status line on the
administrators' page (both states looked at: B15), and today's signed-out run by the orchestrator (`shared/live/`:
enforced, ready, 20 data addresses 401, sign-in page only).

### Scripts I wrote and where the evidence is (all under `agents/A8a/`)
| what | script | output |
|---|---|---|
| rehearsal | — | `release.log`, `work/` (kept: `work/smoke/report.json`, `work/flows/report.json`, `work/logs/`, `work/shots/`, the built Lovable copy in `v-atlas/.output` and `work/lovable-copy/.output`) |
| database rules, 12 scenarios, 2 runs on a scratch PostgreSQL 16 | `pg/rules_test.sh` | `pg/rules_test.log`, `pg/rules_test_run2.log` |
| server experiments E1–E10 with a logging stand-in for the data source | `exp/server_experiments.sh`, `exp/upstream.mjs` | `exp/server_experiments.log`, `exp/upstream.log`, `exp/headers.log` |
| the gate in a browser, B1–B13 | `exp/gate_browser.cjs` | `exp/gate_browser.log`, `exp/gate/results.json`, 12 screenshots `exp/gate/B*.png` |
| server cannot reach its database (B14), server lock off (B15) | `exp/gate_b14.cjs`, `exp/gate_b14.sh` | `exp/gate_b14.log`, `exp/gate/B14-…png`, `B15-…png` |
| sizes, headings, labels, keyboard for the rule table | `exp/gate_r12.cjs`, `exp/gate_r12.sh` | `exp/gate_r12.log`, `exp/gate/R-*.png` |

Screenshots I looked at myself: `exp/gate/` B1, B2, B4, B6a, B6b, B6c, B7a, B7b, B8a, B8b, B9, B10, B14, B15 and the crop
`crop-admin-header-shield.png`; `work/shots/` 6-admin, 6-admin-people, 6-admin-history, 7-admin-as-reader, 8-landing-mobile.

## (b) Design rules R1–R12 for the lock screens (landing, waiting / blocked / cannot verify, embedded notice, `/admin/access`)
| rule | result | evidence |
|---|---|---|
| R1 width | fail (small) | `/me` is the standard width (`<Page>`, 72rem) but its sub-page `/admin/access` is `max-w-5xl` (64rem), and `max-w-3xl` for a reader who is refused (`AdminAccessPage.tsx:42,98`, `MePage.tsx:84`). Gate screens are outside the shell: n.a. |
| R2 colour | fail (small) | landing: `bg-convo` for "Words", `text-convo` for "Time and place", `text-books` for "One search" (`Landing.tsx:20,28,29`) — A8a-26. Administrators' tiles use state tones (warn / success / danger / accent), not collection colours: pass. |
| R3 / R4 headings, labels | partly | `/admin/access`: `PageHeader` with eyebrow, h1 "Access": pass. Landing and gate screens have hand-made headings (`Landing.tsx:100,177,205,221`, `AccessGate.tsx:146`) instead of `.h-section`; they sit outside the application on purpose (they must not load its code). Order h1 → h2 is right everywhere. |
| R5 cards | pass | `.card p-6 shadow-e2` on the gate (`AccessGate.tsx:144`); `.card` lists and `card p-4 sm:p-5` form on the administrators' page. |
| R6 buttons | partly | one primary per view on the landing (Google), the gate screens (Check again / Retry) and the administrators' page with one request; with several requests every row has its own primary Approve (`AdminAccessPage.tsx:222`) — A8a-25. |
| R7 selected state | pass | shared `Tabs` and `Segmented`; `role=tablist`, 4 tabs, `aria-selected` on one (`gate_r12_admin.log`). |
| R8 AI notice | n.a. | no knowledge-layer content on these screens. |
| R9 measure | n.a. | no running serif text. |
| R10 stat tiles | pass | four `<Stat>` tiles, number in ink (`AdminAccessPage.tsx:104-107`; screenshots 6-admin, R-admin-375-*). The landing's six figures are hand-made (fixed text, outside the application). |
| R11 charts | n.a. | none. |
| R12 phones | partly | 375 px: landing and the three gate screens have no control under 44 px and no sideways scroll in dark, light, sepia. Fails: 11 px labels on the landing (A8a-26); on `/admin/access` the filter chips are 28 px, badges and tab counters 11 px, the fourth tab is cut off (A8a-25). |

## (c) Accessibility notes
- Each state sets its own page title ("Vāṇī Atlas — Sign in", "Waiting for approval · …", "Access switched off · …", "Cannot verify your access · …").
- Landing: header and main landmarks, h1 + three h2, `lang="en"`; the e-mail field has a visible label, `type=email`, `autocomplete=email`; the decorative Devanāgarī word is `aria-hidden`; five focusable controls in a sensible order, each with a visible focus mark (`gate_r12.log`). A malformed address gets the browser's own message; errors from the service appear in a `role=alert` box, "Check your inbox" in a `role=status` box.
- Gate screens: the splash and the "Last checked …" line are `role=status` / `aria-live=polite`; the error sentence is `role=alert`; buttons carry `aria-busy` while checking.
- Administrators' page: tabs with roles and `aria-selected`; all inputs labelled; row buttons have full names ("Approve <address>", "Block <address>"); the Block dialog is `role=dialog`, `aria-modal`, labelled, takes the focus and closes with Escape; the header shield has a spoken label with the number waiting.
- Weak points: 11 px text (two labels on the landing; badges and counters on the administrators' page); 28 px filter chips on a phone; at 768–1440 px the gate buttons are 40 px high and the theme button 36 × 36 (44 px at phone width); the landing's h1 is painted with `bg-clip-text text-transparent`, which can vanish in a forced-colours mode (not tried); the waiting and blocked screens give no way to reach an administrator (A8a-21).
- Contrast, computed from the colour values in `src/index.css:109,136,162`: the faintest text colour on the page background is 5.86 : 1 (dark), 5.28 : 1 (light), 5.42 : 1 (sepia); muted text 9.79 / 7.67 / 7.05; ink 17.09 / 17.26 / 12.38 — all above 4.5 : 1. A stronger set exists for `prefers-contrast: more` (line 427).
- Not tried: a screen reader, forced colours, 200 % zoom.

## (d) Figures measured (the report may quote them)
- Rehearsal: 10 min 28 s on a loaded machine; smoke 82/82; flows 49/49 in 2 min 49 s (one flow on its second attempt); server lock 56/0; browser lock 35/0 + 7/0; sync 275 files planned, 0 written.
- Builds: plain build 208 public files; Lovable build 313 public files, 9.0 MB, server folder 1.2 MB. Hits for the data repository's name, the source repository's name, the branch name, the raw-file host, `service_role`, `GITHUB_DATA_TOKEN`, `VANI_ACCESS_SECRET` in the public files of both builds: **0**. In the server folder the data repository's name is in 2 files (7 places).
- Pass: 94 characters, 899 s left when handed out; cookie `Path=/; Max-Age=900; HttpOnly; Secure; SameSite=None; Partitioned`.
- Signed-out deep link: 48 requests, 39 scripts, 0 data, 0 `/api`, 0 other origins (published address: 50 requests, 0 data). Forged offline note: 106 scripts, still 0 data.
- Approved reader, first load: caches shell 4, corpus 3, assets 16, index 6 entries; after one reload assets 150, index 8. After a block and a reload: shell 4, assets 150, nothing else; verse file 401.
- Exemption: 40 of 40 made-up library names reached the data source. Breaker: 30 s, 0 requests sent on meanwhile. Session address: 60 of 60 made-up tokens reached the database; a silent database → 503 after 10 s.
- Lock states (same bundle): 10 setting combinations — locked in 2 (all three settings; all three + a too short secret), closed with 503 in 2 (`VANI_REQUIRE_ACCESS=1` alone; data token alone), **open in 6**.
- Database: 9 tables, row-level security on all; 12 scenarios × 2 runs; 15 of 15 self-approval attempts refused; a 100,000-character note accepted from a waiting person; administrators 2 → 0 in the race, both runs.
- Screens: gate buttons 40 px high and theme button 36 × 36 at 768 / 1440 px, all ≥ 44 px at 375 px; landing at 375 px: 5 controls, 0 under 44 px, 2 labels at 11 px; administrators' page at 375 px: chips 28 px, badges 11 px, sideways scroll 0.
- Published address, signed out (orchestrator, 00:44–00:47 UTC 6 Dec 2026): `enforced:true, ready:true`; 20 data addresses 401; 16 odd path forms without data; `/package.json` 200 (53 bytes).

## (e) What I could not check, and why
- **Anything behind the lock on the published address** (a valid pass, search, stage 4 files, `X-Data-Ref`, the administrators' page with the live database): signing in is not allowed.
- **The real database service**: that the live database equals the migration files; row-level security there with the public key alone; Google sign-in; delivery of the e-mail link and its hourly limit. My database results come from a scratch PostgreSQL with a stand-in `auth` schema.
- **Lovable's edge**: its cache (`caches.default` never runs under Node), whether it respects `private`, what it serves from outside the public folder (A8a-23: only `/package.json` is known), a preview address of the project and whether its lock is on.
- **GitHub**: the token path, the limits for reading without a token, the real breaker behaviour.
- **The social image** the hosting adds to the signed-out page (A8a-24): on another host; not fetched.
- Renewal and expiry of a pass in real time (no 15-minute wait); browsers other than Chromium; more than 1,000 people on the administrators' page; the two negative tests of the release tooling that tracker 17.7 mentions (not repeated — one rehearsal only was allowed).

## (f) Five upgrade ideas (also filed as `idea` findings)
1. **A8a-18 — watch the lock from outside on a schedule** and tell the owner when it is off (the checks of `verify_live.sh`, every 15 minutes, no secret needed).
2. **A8a-19 — a block that takes effect at once**, and "sign out everywhere": a "not valid before" time per person.
3. **A8a-20 — "last seen" for administrators** and a quiet warning when one account is used from many devices.
4. **A8a-21 — invitations and notices**: single-use invitation links; a notice to administrators when a request arrives; a line "who invited you?" on the waiting screen.
5. **A8a-22 — the database rules as a release stage**: apply the migrations to a throwaway PostgreSQL and run the rule scenarios on every release (`agents/A8a/pg/rules_test.sh` is a working seed).

Beyond ideas, the three things to do first: set `VANI_REQUIRE_ACCESS=1` (A8a-01); have one signed-out request each made for `/server/index.mjs`, `/server/wrangler.json`, `/nitro.json` on the published address (A8a-23); decide the private data repository (A8a-02).
