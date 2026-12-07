# Releasing Vāṇī Atlas

For a developer who has both repositories on one machine and has not made a release before. One command takes a
pushed commit of this repository, builds and tests it, puts it on the Lovable repository, tests the lock on that
build, and pushes. Publishing in Lovable is a separate step at the end (section 5).

How the hosting works: `docs/LOVABLE_DEPLOY.md`. How the lock works: `docs/LOVABLE_SUPABASE.md`.

## 1. What a release is here

There are two repositories.

| Repository | Holds |
| --- | --- |
| `kcke_corpus` — this one | the app (`src/`), the layer that fits it onto Lovable (`lovable/`), and all the data: about 7 GB (6 GB of it raw stage 4 in `data/stage4`; the rest in `public/index`, `public/corpus`, `public/kg`, `public/pagefind`) |
| the Lovable repository (`v-atlas`) | what Lovable builds and hosts: a TanStack Start project with the app copied on top. Your clone of it is called "the Lovable clone" below, `../v-atlas` in the examples |

A release moves the **app** from the first to the second. The **data is never copied**: the published site reads
the data files from this repository on GitHub, **at one commit**. Every sync writes that commit — the newest pushed
commit that changed a data folder — into `src/vani/data-ref.ts` of the Lovable clone (the template is
`lovable/overlay/src/vani/data-ref.ts`; the reasons are under "New data release" in `docs/LOVABLE_DEPLOY.md`,
section 4). So the app and its data change together, at the moment of publishing.

Three things follow:

1. **Push this repository first.** A release is made from a commit that is on the pushed branch. What exists only
   in your working folder — uncommitted, or committed and not pushed — is not in the release; the script says so.
2. **Data goes first.** Push new data here before, or together with, the app that needs it.
3. **The push does not change the site.** Readers see the release when the Lovable project is published.

The order of a release:

```
pushed commit → sync guard → export → type-check (and the globe module) → build → links → fidelity
              → smoke test → looks (light and sepia, desktop and phone) → behaviour tests (desktop, then phone)
              → sync onto the Lovable clone, pinned to the data commit → build and type-check there
              → the lock on that build: server checks, then a real browser
              → commit + push the Lovable clone (the run's record: WORK_DIR/release.json)
              → publish in Lovable → check from outside (scripts/ops/verify_live.sh) → record (releases/<n>.json)
```

The tests that run are those **of the released commit** (`TESTS_FROM=commit`, section 3): its smoke list, its
behaviour tests, its checks and its two lock suites — so an earlier commit can be released again with the tests it
was made with (section 5a).

## 2. Prerequisites

| You need | Detail |
| --- | --- |
| this repository | on the branch you release from, with an upstream branch; `npm install` done; the five data folders in place (they are part of the repository); deep enough to hold the newest data commit — a shallow clone whose edge is that commit stops the release ("too shallow to find the data commit"; `git fetch --deepen=500`) |
| the Lovable clone | a separate clone outside this repository, on the branch Lovable publishes from (`main` — the release stops on any other branch unless `LOVABLE_BRANCH` names it), which you may push to; `bun install` done there |
| `node` | version 22 was used |
| `bun` (it brings `bunx`) | builds and type-checks the Lovable clone; version 1.4 was used |
| `git`, `curl`, `tar`, `bash` | the scripts are written for bash 3.2 and later; they have been run on Linux with bash 5.2 only |
| `python3` | the sync guard, the links check, the run's record (standard library only) |
| Playwright with Chromium | for the smoke test and the browser suites. It is not a dependency of the site: Node must be able to find the package `playwright` from this repository, and Playwright's Chromium must be installed. On the build machine it is installed once for all projects and found through `NODE_PATH`. One way to get the same (not tried on this machine): `npm install -g playwright`, `npx playwright install chromium`, `export NODE_PATH="$(npm root -g)"` |
| five free local ports | `PORT_BASE` to `PORT_BASE + 4`, by default 4850–4854 |
| time and space | each stage prints its time. Measured on 6 Dec 2026 under the audit build's load (load average about 90 on four processors), going back to release 14: export to build 1½ minutes, smoke test (82 addresses) 4, Lovable build and type check 4½, server lock 12 seconds (its 56 checks; today's 188 take about a minute), browser lock 8½ — 18½ minutes without the looks pass and the behaviour tests. A full run of today's tree (the fidelity checks — talks alone 4 to 10 minutes —, every address, the looks pass, every flow at two sizes) has not been timed end to end: 70 flows at phone size took 14 minutes at that load, so allow well over an hour. The work folder holds about 50 MB, plus the data folders exported for the tests when the working folder's differ from the data commit (section 3: 190 MB going back to release 14) |

`bash scripts/ops/doctor.sh` checks all of this — and the network, the live deployment and the hand-over —
without changing anything, and prints the repair for each item that is not ready.

No key, token or address of the real site is needed, and none may be put into these scripts. The tests run with
made-up values (`pk_test`, `test-service-role-key-…`, people at `*.invalid` addresses).

## 3. The commands

Run them from the top folder of this repository.

```sh
# Rehearsal: every stage, nothing committed, nothing pushed
LOVABLE_DIR=../v-atlas PUSH=0 npm run release

# The release: the same stages, then commit and push the Lovable clone
LOVABLE_DIR=../v-atlas npm run release -- "feat: what this release brings"

# A certain pushed commit instead of the head of the pushed branch
LOVABLE_DIR=../v-atlas bash scripts/release/release.sh "fix: what it brings" 3e0195e

# Going back to an earlier release: its app commit again, with that commit's own tests (section 5a)
LOVABLE_DIR=../v-atlas bash scripts/release/release.sh "revert: back to release 13" <app commit of release 13>

# Only the lock in a real browser, on the Lovable clone as it is now (about 80 seconds)
LOVABLE_DIR=../v-atlas npm run test:lock

# Only the server checks, on the build that is in the clone now (about 5 seconds; `bunx vite build` there first)
LOVABLE_DIR=../v-atlas bash scripts/release/test_server_lock.sh

bash scripts/release/release.sh --help          # every script explains itself with --help
```

`npm run release` is `bash scripts/release/release.sh`; `npm run test:lock` is `bash scripts/release/locktest.sh`.

A run prints one line per stage (`release: [1:24] server lock — …`) and ends with **one line that starts with
`RESULT:`**. The exit code is 0 only when everything passed.

| Last line | Meaning | Exit code |
| --- | --- | --- |
| `RESULT: released — pushed <commit> to origin/main of the Lovable repository (…)` | every stage passed, the Lovable clone is committed and pushed. Next: section 5 | 0 |
| `RESULT: all stages passed, nothing committed or pushed (PUSH=0) — …` | the rehearsal passed. The Lovable clone holds the synced files, uncommitted, and its `.output` holds the build | 0 |
| `RESULT: nothing to release — …` | the sync changed nothing and the clone has nothing left to push: this app is already released (only with `PUSH=1`; the run ends after the sync) | 0 |
| `RESULT: FAILED — <what failed> (log: <file>)` | the release stopped at that stage; nothing after it ran | 1 |
| `RESULT: FAILED — … (try --help)` | a setting or an argument is wrong; nothing ran | 2 |
| `RESULT: FAILED — stopped during "<stage>" (exit 130)` | interrupted (Ctrl-C: 130, a kill: 143). Everything the run started has been stopped | 130, 143 |

Through `npm run`, npm prints two lines of its own before the script starts (older versions of npm also add some
after a failure). `RESULT:` is always the last line the script prints.

Settings, all optional except the first:

| Setting | Default | Meaning |
| --- | --- | --- |
| `LOVABLE_DIR` | required | your clone of the Lovable repository |
| `PUSH` | `1` | `1`: commit and push the clone when every stage has passed. `0`: stop before the commit and leave the clone as the sync made it |
| `UPSTREAM` | the upstream of the current branch | the pushed branch of this repository, for example `origin/main`. It is read as your last fetch or push left it; the script does not fetch |
| `WORK_DIR` | `${TMPDIR:-/tmp}/vani-release` | exported sources, builds, logs and screenshots. Never inside one of the two repositories (the script refuses) |
| `PORT_BASE` | `4850` | the first of five local ports: +0 the built app next to the data (smoke test, and data for the lock tests), +1 a data server when a lock script runs on its own, +2 the mock login backend, +3 the server bundle under the harness, +4 the same behind a harness that drops the pass cookie |
| `DATA_ORIGIN` | a server the script starts and stops itself | where the harness reads the data files during the lock tests: any address that serves `/index`, `/corpus`, `/kg` and `/pagefind` |
| `COMMIT_TRAILER` | none | extra lines for the end of the commit message in the Lovable repository |
| `SMOKE_CONCURRENCY` | `3` | how many pages the smoke test opens at once |
| `LOVABLE_BRANCH` | `main` | the branch Lovable builds; the clone must be on it |
| `TESTS_FROM` | `commit` | `commit`: the tests (`scripts/qa`) and the lock suites (`scripts/release/test_server_lock.sh`, `locktest.sh`) of the released commit, run against the data the release ships (a data folder of the working folder that differs from the data commit is exported from that commit into `WORK_DIR/tests`) — an earlier commit is tested with its own address list, flows, lock checks and data (a commit without lock suites: those of the working folder, and the run says so). `tree`: the tests of the working folder (when an earlier commit's own tests are broken) |
| `DATA_CHECK` | `1` | `0` skips the data check (say why in the release notes) |
| `DATA_VERIFY` | `0` | `1`: the data check also rebuilds index, songs, graph and coverage beside the data and compares them file by file (`scripts/build_all.py --verify`, about ten minutes; its scratch copy goes into `WORK_DIR`). A list instead of `1` names the builders: `index,songs,graph,coverage,kg` adds the knowledge layer (about 5 minutes more: 308 s on 7 Dec 2026) |
| `UNIT` | `1` | `0` skips the unit tests (say why in the release notes) |
| `LINKS` | `1` | `0` skips the links check (say why in the release notes) |
| `CRAWL` | `1` | `0` skips the rendered links check (say why; it adds about 5 minutes on a quiet machine, 15 at load 18) |
| `FIDELITY` | `1` | `0` skips the fidelity checks (say why in the release notes) |
| `DB_RULES` | `1` | `0` skips the database rules (where PostgreSQL 16 is missing; say why) |
| `FIDELITY_SKIP` | none | names of fidelity checks not to run, e.g. `"letters songs"` while a page fault they report is being fixed; the others still run (say why) |
| `SMOKE_LOOKS` | `light,sepia` | the themes of the looks pass; `0` skips it (say why) |
| `SMOKE_LOOKS_ONLY` | the reading pages and lists | the addresses of the looks pass (prefixes, as `smoke.mjs --only`) |
| `FLOWS` | `1` | `0` skips the behaviour tests (say why) |
| `FLOWS_MOBILE` | `1` | `0` skips their phone-sized run (say why) |
| `FLOWS_FAIL_ON_FLAKY` | `0` | `1`: a flow that failed once and passed on its retry stops the release |
| `FLOWS_CONSOLE` | — | `note`: console errors and failed requests do not fail a flow — only for a release that must go out despite a logged error (say why) |
| `EXTRA_CHECKS` | `doclint routes` | further checks by name: `routes` (every address builder of `to`/`kgTo`/`songTo`/`s4To` and every menu, sub-page and tab entry of `src/components/shell/nav.ts` leads to a page of the route tables: `scripts/qa/routes_check.mjs`, under a second, stops the release — A10a-19), `motion` (the page test once more with animations on, `smoke.mjs --motion`, about 5 minutes — A11-24; the same with `--browser firefox|webkit` where those browsers can be installed), `design` (the design rules against their baseline), `strict` (the stricter type check against its baseline), `doclint` (what the guides contradict; reports, never stops), `phone` (76 pages at 375 px), `budgets` (speed budgets; sensitive to the machine's load), `a11y` (axe-core and a Tab walk; needs axe-core) |

The commit in the Lovable repository carries your message and the line
`Synced from <owner>/kcke_corpus@<app commit> (data <data commit>).`

The work folder (safe to delete when no run is using it):

```
WORK_DIR/
  src/            the exported commit, without the data folders
  dist/           its production build
  tests/          the tests of the commit (TESTS_FROM=commit): its scripts/qa and scripts/release copied, every
                  other file of the commit linked; the data folders linked from this repository where they are as in
                  the data commit, exported from the data commit where they differ (up to the folder's size — e.g.
                  6 GB for data/stage4 after a source sync)
  links/          map.json: what links to what, what nothing links to, every broken reference
  fidelity/       one folder of reports per fidelity check
  smoke/          report.json of the smoke test;  smoke-looks/  the same for the looks pass
  flows/          report.json, summary.txt and screenshots of failures, desktop;  flows-mobile/  the same, phone
  lovable-copy/   the copy of the Lovable tree that is built against the mock login backend
  logs/           one log per step (sync-guard.log, tsc.log, globe-check.log, build.log, links.log,
                  fidelity-<name>.log, db-rules.log, check-<name>.log, smoke.log, smoke-looks.log, flows-desktop.log,
                  flows-mobile.log, sync.log, lovable-build.log, lovable-tsc.log, server-lock.log, locktest.log,
                  e2e_lock.log, e2e_lock_nocookie.log, push.log, the servers' logs)
  shots/          screenshots of the browser suites (1-signed-out.png … nocookie-search.png)
  release.json    the record of a run that passed: the commits, each stage's result, what changed since the newest
                  record in releases/ (scripts/ops/record_release.py reads it, section 5)
  lock/           exists only while a run is using this folder
```

Every script starts only the servers it needs, remembers their process ids, and stops exactly those when it ends —
also after a failure or Ctrl-C. Nothing is ever stopped by name. Two runs cannot use one work folder at the same
time; give a second run its own `WORK_DIR` and `PORT_BASE`.

## 4. What each stage proves, and what it does not

The release stops at the first stage that fails.

| Stage | It proves | It does not prove |
| --- | --- | --- |
| sync guard | the newest source sync removed no texts and raised no watched count of the coverage index — or someone looked and wrote `sync-ack <source commit>` in the HANDOFF.md session log (`scripts/changelog.py check`, read-only) | that the synced texts are right: only what a sync is not expected to do is watched |
| export | the commit is on the pushed branch, and everything the build needs is in it. The export is the whole commit without the five data folders, so a file that exists only in your working folder is missing here | anything about the data: it is not exported |
| typecheck | `tsc --noEmit` passes on the export; the committed globe module (`src/features/timeplace/vendor/globe-gl.js`) is made from the installed globe packages (`scripts/vendor/globe_gl.mjs --check`) | — |
| build | the production build of the export succeeds (`vite build`, without prerendering) | this is the plain app of this repository, not the bundle Lovable serves |
| data check | the data that is shipped is not older than what it is made from: no generator's script, reviewed list or mirror changed since its data was made (`scripts/build_all.py --check` of the commit, on the data commit's files; a second, nothing run). With `DATA_VERIFY=1`, also that rebuilding index, songs, graph and coverage gives the committed files byte for byte (`--verify`) | without `DATA_VERIFY`, that the data is what the scripts make — only that nothing changed since it was made. kgcensus and kgdoc write nothing shipped: their staleness is a note |
| unit | `scripts/qa/unit/*.test.mjs` with node's own test runner (`node --test`, no dependency): the pure functions every page trusts — verse ids and labels, the link code of the source, citations in running text, folding, dates, page addresses — and the helpers of the behaviour tests; app modules are bundled with the project's Vite for the test (`scripts/qa/unit/_app.mjs`) | everything that draws: the pages are the smoke test's, flows' and fidelity's |
| links | every reference in the data leads to something that exists — talks, letters, verses and segments named by the indexes; the knowledge layer's sources, claims and concepts; people, places, days, songs (`scripts/qa/links.py`, about 800,000 references, no browser, under a minute). It writes the map of what links to what (`WORK_DIR/links/map.json`) | a link drawn by the app's own code — that is the stage "rendered links"; concept chips of an older digest without the `rec` mark (counted as not checked) |
| fidelity | every check in `scripts/qa/fidelity/` passes: the text a page shows is the text of the source file, word for word (section 6) | texts no check covers yet |
| db rules | `supabase/tests/test_rules.sh` of the commit: on a throwaway PostgreSQL 16 (its own temporary folder, a socket, no TCP port) the migrations are applied twice to a stand-in for Supabase, then what a waiting, blocked, approved, anonymous and administrator person may do is checked, including two administrators acting at the same moment (119 checks on 6 Dec — also that each test file carries its warning header and each database file states the order rule —, about 10 to 50 s) | the real Supabase: its own roles, its auth service and Lovable Cloud's settings. Needs PostgreSQL 16 (`PG_BIN`); where it is missing, `DB_RULES=0` (say why) |
| smoke | every address of `scripts/qa/smoke.mjs --list` (fixed addresses and ids taken from the indexes, so the number follows the data) opens in Chromium, dark theme, desktop: no page error, no console error, no failed request, no error page, no "not found", text on the page, no sideways scroll | the lock and sign-in (the plain build has neither); other browsers; the look of a page |
| looks | the reading pages and the lists (`SMOKE_LOOKS_ONLY`) pass the same test in the light and sepia themes, at desktop and at phone width | that a theme looks right — only that nothing breaks in it |
| rendered links | the links the pages DRAW lead somewhere (`scripts/qa/crawl_links.mjs`, on the smoke test's server): every in-app link on every address of the page test is checked against the app's route patterns, file links (`/corpus/`, `/index/` …) are requested and must answer 200, and per route pattern and kind of `#anchor` the first, middle and last target are opened — no not-found screen (which pages show for an id they do not know), no error screen, a heading, no failed request, and the `#anchor` there (an element with that id, or a place the page resolves itself: a chapter's `#S04` scrolled to, a letter's `#b2` marked). About 3,800 targets, about 330 pages opened | links in menus that are closed (fixed lists in code), targets not in the sample (the data's own references are the links stage's) |
| flows | every flow of `scripts/qa/flows/` (`flows.mjs --list`) passes on the same server, at desktop size and then at phone size: switches, keys, deep links, Back, lists that narrow, a bookmark and a highlight that survive a reload, numbers that match the index files. A console error or a failed request fails a flow. A flow that fails is run once more; one that passes then is *flaky*: named in the RESULT line and in `release.json`, and it stops the release only with `FLOWS_FAIL_ON_FLAKY=1`. On the phone, flows that need a keyboard or a mouse are skipped | the lock and sign-in; WebGL and canvas pictures (globe, constellation, galaxy); offline reading; other browsers; the look of a page |
| sync | Lovable's own new commits are in the clone (`git pull --ff-only`), and the overlay of the exported commit applies: the files it replaces are still the ones it knows, the dependencies merge, the data commit is recorded | — |
| lovable build | the tree that will be pushed builds with `bunx vite build`, with the clone's own `.env` | Lovable's own build: Lovable builds the pushed commit again when you publish |
| lovable typecheck | `bunx tsc --noEmit` passes in the clone (Lovable's build does not run it) | — |
| server lock | on the server bundle of that build, the checks of `test_server_lock.sh` with `curl` (188 on 6 Dec, about a minute): pages stay reachable, data is refused without a pass, a session is opened only for an approved person, data is served with a pass, forged passes are refused (section 6) | see the limits below |
| browser lock | in Chromium, 71 checks with the pass cookie and 9 in a browser that drops it: what a signed-out, waiting, blocked, approved and administrator reader sees and can load (section 6); and ten core behaviour flows and every address of the smoke test as an approved reader behind the lock | see the limits below |
| commit + push | the Lovable repository has the release | that the site changed: publish, then check from outside (section 5) |

**Why the browser stage builds a second time.** The address of the login backend is built into the pages. A browser
test of the build that is shipped would talk to the real backend. So `locktest.sh` copies the Lovable tree, builds
the copy with the address of the mock, and before it starts a browser it makes sure that the built pages point at
the mock and do not contain the real address. The server checks run on the build that is shipped; the browser checks
run on the same source, built for the mock.

**Limits — what no stage can tell you:**

1. **The login backend is a mock** (`scripts/release/mock_login_backend.mjs`): four made-up people and fake tokens.
   There is no real Google sign-in and no real e-mailed link. The database rules (row-level security, the functions
   that decide who is approved) are checked by the stage "db rules" on a throwaway PostgreSQL with a stand-in for
   Supabase — not on the real database of Lovable Cloud: whether the migrations there are those of the repository
   (and the owner's 0005) is not seen here.
2. **The server bundle runs under Node** through `scripts/release/harness.mjs`, not on Lovable's servers. Their
   cache, their compression and whatever else they add are not part of the test (`verify_live.sh` records them at
   every outside check, and `scripts/ops/edge_check.js`, run signed in on the live site, for the locked files: section 5).
3. **The data comes from this repository**, through `scripts/qa/serve.mjs` — with `TESTS_FROM=commit` (the
   default) the data commit's files, a folder that differs in the working folder being exported from that commit; with
   `tree` the working folder's — not from GitHub.
   The path through GitHub (a missing file, a token, the rate limit) is exercised only against the GitHub stand-in
   of the server lock suite.
4. **One browser:** headless Chromium. The smoke test runs in the dark theme at desktop size, the looks pass in
   light and sepia at desktop and phone width, the behaviour tests at desktop and phone size. A real phone, touch,
   and other browsers are not tested.
5. **No waiting:** a pass lives 15 minutes; no test waits for one to run out.
6. **Publishing** is not tested at all. Section 5 is the test.

`docs/LOVABLE_SUPABASE.md`, section 12, lists what has and has not been checked against the real backend.

## 5. Publish in Lovable, then check from outside

1. Before you publish, note what the site serves now: `curl -sI https://<site>/ | grep -i x-deployment-id`.
2. Open the project in Lovable and wait until it shows the commit you pushed.
3. Publish it: the owner, in the Lovable editor, **Publish → Update** (HANDOFF §4.2). Lovable builds the pushed commit
   itself and names the deployment with an id. The Lovable connector's `deploy_project` does not reach the published
   site (seen 7 Dec 2026): do not count on it. A publication that has been started is not yet a site that has changed;
   after a publication by hand there is no id to wait for — use `-` below and compare `x-deployment-id` with step 1.
4. From this repository, without signing in:

```sh
VERIFY_JSON=/tmp/verify.json bash scripts/ops/verify_live.sh <id of the new deployment, or its first characters>
bash scripts/ops/verify_live.sh -          # no waiting: whatever is live now (the outside watch runs this)
```

It waits up to 12 minutes until the site sends that id in `x-deployment-id`, then checks — and every check decides
the result: the home page and a deep link answer 200 with `x-robots-tag: noindex`; the session endpoint says
`enforced`, `ready` and not `valid`; ten data paths and a `HEAD` answer 401; the page head, the link preview and the
install manifest carry only the fixed wording; robots.txt keeps crawlers out of the data folders; from the release
that carries lock-server's changes of 6 Dec, `/pagefind/pagefind-ui.js` answers 401, `/` sends the frame-ancestors and
permissions policies, and the preview picture is `/icons/icon-512.png` (`EXPECT_HEADERS`: 1 by default when a
deployment id is given, 0 with `-` — then these are notes; the live watch sets `EXPECT_HEADERS: "1"` since release 16
carries them; `EXPECT_HEADERS=0` when going back to an older release); and it notes whether the data repository on
GitHub answers an anonymous request (public today, owner decision 1 in `docs/OWNER_STEPS_LOCK_SERVER.md`;
`PRIVATE_REPO=1` makes it a failure). The exposure watch (A8b-23) adds: the hosting's security headers
(strict-transport-security, nosniff, referrer policy); the pass cookie's attributes (HttpOnly, Secure, SameSite=None,
Path=/ — read from the answer to `DELETE /api/access/session`, which only clears a cookie) and no pass cookie for a
stranger; the HTML of `/` and three deep links is the empty shell (no page drawn on the server, no words of the
library); `robots.txt`, `manifest.webmanifest` and `sw.js` are byte for byte those of the app commit of the newest
`releases/<n>.json`; nothing under `/og/` answers an image. What a stranger's browser asks for — hosts and methods
against an allow-list — is `node scripts/ops/signin_requests.cjs` (Playwright; the live watch runs it with the
signed-out browser). Last line `RESULT: live and locked (<id>)`, exit 0; `RESULT: CHECK FAILED — …`, exit 1; exit 2
when the site does not answer. By hand, the three that matter most:

```sh
curl -sI https://<site>/ | grep -i x-deployment-id
# x-deployment-id: …      contains the id of the new deployment, and differs from what you noted in step 1
curl -s https://<site>/api/access/session
# {"ok":true,"enforced":true,"ready":true,"valid":false}
curl -i https://<site>/index/manifest.json
# HTTP/2 401 …  {"error":"access_required"}
```

| Check | Tells you | If it is different |
| --- | --- | --- |
| `x-deployment-id` | the site serves the new deployment | still the old id: the publication has not finished, or it failed in Lovable — look there, wait, ask again |
| the session answer | the server lock is on (`enforced`) and can check people (`ready`) | `enforced:false`: the lock is off and the data is open — do not leave it so. `ready:false`: nobody can get in. Both: `docs/LOVABLE_SUPABASE.md`, section 5 |
| `401` on a data file | data is refused without a pass | `200`: the data is open to everyone — the same section |

5. Then in a browser, signed in as an approved reader: the home page, a verse with a hard reload, a search. In the
   network panel a data file answers `200` with `x-data-ref:` and the first 12 characters of the data commit that
   the release printed. The full list is in `docs/LOVABLE_SUPABASE.md`, section 11.
   **What only the real host can show** (compression at the edge, a 304 for a repeated request, the edge cache, the
   data pin): `verify_live.sh` prints them at every check, without a pass, through `/pagefind/pagefind.js` — the one
   public file that goes through the same data proxy (`edge (pagefind.js through the data proxy): encoding gzip; etag
   yes; repeat with If-None-Match → 304; X-Data-Cache MISS then MISS; X-Data-Ref <pin>`). First result, 7 Dec 2026,
   release 16: gzip, 304, the pin of the release — and the edge cache never answers HIT on Lovable's host (a note to
   lock-server: `docs/audit/fix/requests/lock-server--release-ops--A15-17-edge-cache.md`). From the release after 7 Dec, `NONE` instead of `MISS` means the host gives the proxy no edge cache at all (no `caches.default`); `MISS` then `MISS` means the cache is there but keeps nothing (the server log then says once "the edge cache did not keep …" when it refused). For the locked files
   themselves, signed in: paste `scripts/ops/edge_check.js` into the browser console; it prints a table for three
   data files.
6. **Record the release**: `python3 scripts/ops/record_release.py <file.json>` with the fields its header lists, and
   `"release_json": "<WORK_DIR>/release.json"`, `"verify_json": "/tmp/verify.json"` — it fills the commits and the
   checks from the run's own record, rewrites HANDOFF.md §5, the tracker's and the status report's release lines, and
   writes `releases/<n>.json`. Saving that file starts the app checks on GitHub (section 6, "On GitHub").

**The outside watch.** `.github/workflows/live-watch.yml` runs `verify_live.sh -` on GitHub every two hours, and once a
day also a real browser as a signed-out visitor (`scripts/qa/liveprobe.cjs`: only the sign-in page, no data request,
no console error, at 1440 and 375 px) and `scripts/ops/signin_requests.cjs` (every request of that browser: only the
site's own host, nothing sent but the hosting's visit counter `/__l5e/`). It needs no secret and sends no pass. A
failed run is the alarm: GitHub marks it red, notifies the person who last changed its schedule, and the run opens (or
adds to) one issue "Live watch failed". Run it by hand: Actions → Live watch → Run workflow (choose the working branch).
**GitHub runs scheduled workflows from the repository's default branch** — on 7 Dec 2026 that was still
`claude/kind-dirac-nvp8a3` (last commit 6 Dec 10:05), so the schedule ran its old scripts, and only twice. Until the
owner sets the default branch to the working branch (Settings → General → Default branch), the new checks run only
by hand.

### 5a. Going back to an earlier release

When a release is wrong and the earlier one was right:

1. **Find the earlier release's app commit**: `releases/<n>.json` (`"app"`), HANDOFF.md §5 ("Earlier releases"),
   or the Lovable repository's history — every release commit says `Synced from <owner>/kcke_corpus@<app commit>
   (data <data commit>)`: `git -C ../v-atlas log --grep 'Synced from' -5 --format='%h %ad %s%n  %b'`.
2. **Release it again**: `LOVABLE_DIR=../v-atlas bash scripts/release/release.sh "revert: back to release <n>"
   <app commit>`. Every stage runs with the tests of that commit (`TESTS_FROM=commit`) — its addresses, flows, data
   check and lock suites; checks added since are not looked for — on the data that release ships: the data pin goes
   back with it (the newest data commit up to that app commit), and the data folders that changed since are exported
   from that data commit for the tests (`WORK_DIR/tests`). The
   release is a new commit in the Lovable repository on top of the wrong one — history is never rewritten there.
3. **Publish and check** as above (section 5), and record it.

What does **not** go back: the database (migrations in `supabase/migrations/` that Lovable applied stay applied; an
older app must work with them — check the migrations made since before you go back), the readers' own data (approvals,
bookmarks, notes on their devices), and whatever the readers' browsers keep until they load the site again. Lovable's
own version history in its editor has not been tried for this; the release above is the tested way.
Rehearsed on 6 Dec 2026 with `PUSH=0`, going back to release 14 (app `58fbba3`, data `f35218a`) with `FLOWS=0
SMOKE_LOOKS=0`: its own tests on its own data (`public/index` and `public/pagefind` exported), smoke test 82/82, its
server lock 56/56; its browser suite ran and failed only on its own fixed waits (the first search took 20.5 s, its
limit is 20 s; a screenshot took over 30 s) at a load average of about 90 — the suites of later releases wait 90 s
for that reason. Under such load, go back when the machine is quieter, or run the release again if that stage fails
on time alone (its log says `SLOW` or `Timeout`).

## 6. The checks

**Smoke test** — `scripts/qa/smoke.mjs`; `--list` prints its addresses. The fixed addresses are in `ROUTES` in
that file; the ids for a talk, a letter, a person, a place, a song and so on are taken from the indexes, so the
number changes with the data.

**Links** — `scripts/qa/links.py` reads the data only (no build, no browser): for every kind of reference — a talk's
verses and place and speaker, a letter's verses and recipient, a cross-reference to a segment of a talk, a day's
items, a journey's places, the network's links, a song's books, the knowledge layer's sources, claims, related
concepts and the questions asked — it checks that the thing named exists, and writes the map of what links to what
and what nothing links to (`--out`, default `$TMPDIR/vani-links/map.json`). A broken reference that is a known
fault of the source goes into `scripts/qa/links_known.json` with the finding that fixes it; it is then reported as
known and does not stop the release. `scripts/ops/sync_source.sh` runs it after every source sync.

**Fidelity** — every top-level `scripts/qa/fidelity/*.mjs`, `*.cjs` or `*.py` whose name does not start with `_`
(helpers and lists: `_lib.mjs`, `known.json`) is run with no arguments from the test folder, one after another;
`FIDELITY_OUT` names a folder of its own for its reports. Exit 0 = the texts match (known faults of the source
aside), 1 = a new difference, 2 = could not run; its last line is its summary and goes into the RESULT line. The
checks draw the app's own page components and compare their text with the stage 3 files, word for word (letters,
prose chapters, songs, verses, and talks — `talks.mjs`: every word and bracket of all 3,854 talks once and in order,
no word of another speaker under Śrīla Prabhupāda, no mark-up of the source; the longest: 4 minutes at a load of 90
on 6 Dec, up to 10). `FIDELITY_SKIP` names checks not to run (say why).

**Server lock** — `scripts/release/test_server_lock.sh`: 188 checks on 6 Dec, about a minute. It starts the bundle
again in 17 settings (fail closed, data source, GitHub token); with `--base` (a bundle started by hand) the 71 checks
that need to restart it are skipped. The groups below were the first 56; added on 6 Dec: the lock fails closed when a
database setting is missing or blank; the data source (nothing fetched without a pass, a breaker per source); a
private data repository read with `GITHUB_DATA_TOKEN` from a GitHub stand-in at the pinned commit (`x-data-ref` = the
pinned commit, `x-data-cache: NONE` where there is no edge cache, `If-None-Match` → 304); the refusal page for a person who opens a data address;
refused sign-in attempts limited per address; page headers and the preview picture; the login stand-in keeps each
reader's rows.

| Group | Checks | What is checked |
| --- | --- | --- |
| Pages stay reachable | 4 | `/` and a verse page answer 200; pages carry `X-Robots-Tag: noindex, nofollow`; the HTML of a verse page holds no verse text |
| Data is refused without a pass | 10 | five kinds of data file (index, stage 3, knowledge, search index, stage 4) answer 401 with `{"error":"access_required"}` and `no-store`; the Pagefind library files are exempt, a script in a subfolder is not; `HEAD` is refused too |
| Opening a session | 14 | no token, a junk token, an expired token → 401; waiting → 403 `pending`; blocked → 403 `blocked`; database error → 503 with its reason; approved → a pass that lives about 15 minutes; the administrator flag; the cookie's attributes; the answer is not cacheable; a refusal clears the cookie |
| Data with a pass | 13 | the same five files answer 200 with the header; the cookie alone is enough; answers are `private`; `Vary` names the cookie; the bytes are those of the data origin; a missing file and a path with `..` → 404; the health check says `valid:true` with a pass, `valid:false` without |
| Forged and broken passes | 12 | another user id, a later expiry, a changed signature, a truncated, empty, random or wrong-version pass, a login token used as a pass (in the header and as `Bearer`), an expired pass, a pass signed with another secret → 401; a pass made by a second implementation of the documented format → 200 |
| Sign-out and other methods | 3 | `DELETE` clears the cookie; `PUT` on the session and `POST` on a data file → 405 |

**Browser suite** — `scripts/release/e2e_lock.cjs`, 71 checks, with the pass cookie.

| Group | Checks | What is checked |
| --- | --- | --- |
| Signed out | 10 | a deep link shows the landing page, not the verse; no data request leaves the browser; no page error; clean console; a data request made by hand is refused; the sign-in page names nothing inside and carries the privacy note (with its sentence for a shared computer); its watermark is a drawing hidden from assistive technology, with no Devanagari text and no Devanagari font file; a deep link comes back with its #fragment after sign-in; words carried in a sign-in link's address are not shown; inside an embed frame, one line that leads to the site — nothing inside, no data |
| Waiting | 5 | the waiting screen; no data served; no page error; no promise of approval, and whom to tell; "Withdraw my request" asks first, then removes the request — or, while the database cannot (owner's update 0005 not applied), says so quietly, without an error |
| Blocked | 3 | the blocked screen; no data served; no page error |
| Approved | 13 | the app renders and loads data; requests carry the pass header; the pass is asked for once on a page load; no page error; clean console; the pass cookie is set and HttpOnly; the note kept for offline use holds no address and no role; a verse page renders; search returns results (it waits up to 90 seconds and prints the time); every request for the search index succeeds; the cookie alone opens data; `/me` has a sign-out control |
| Sign-out | 6 | back at the landing page; the pass cookie is gone; data is refused again; no return address is left; reading places and recent pages are gone from the device; the service worker is told that access ended ("vani-lock") and no data cache is left |
| Outages | 4 | database down while the device remembers an approval → "cannot verify", not the app; database never answers → "cannot verify" with Retry and Sign out; token refused → renewed once, then the sign-in page says the sign-in ran out; a stored sign-in that ran out → the sign-in page says so |
| Administrator | 4 | the waiting request is listed; the people tab lists everyone; no page error; clean console |
| Deciding | 7 | refusing a request asks first; Enter in the reason field confirms; "Move back to waiting" puts the person back and the focus stays on the page; a lost connection is told in a plain sentence; an address already listed is reported as unchanged; a role taken away closes the page; no page error |
| Administrator layout | 2 | the Access page is as wide as My Atlas; at 375 pixels the four tabs fit, controls are 44 pixels and text 12 pixels or more |
| Other decisions | 6 | "Make admin" and "Remove admin"; "Block…" says what blocking does (15 minutes; 30 days offline) and takes a reason, "Restore access" undoes it; an address pre-approved, then taken off the list; the history shows those decisions; "Remove…" is asked first and, while the database cannot remove people, says so quietly and keeps the lists; the header counts the waiting requests |
| Ordinary reader | 2 | the access page refuses ("Administrators only" on the screen); a reader blocked while reading sees "switched off" at the page's next check, and data is refused from then on |
| Phone | 3 | the landing page does not scroll sideways at 390 pixels; its controls are 44 pixels and its text 12 pixels or more; the e-mail card by keyboard |
| Approving | 3 | approving empties the waiting list; no page error; the person approved a moment ago gets in |
| Blocked, then restored | 1 | the open blocked screen lets the person in by itself once access is restored |
| Two devices | 2 | a bookmark, its note and a highlight saved on one device come back on a second device of the same reader (the mock keeps rows per reader, A15-07); "Delete my data" there empties the account, and the first device forgets them when it next reads the account ("Sync now" on My Atlas and on the highlights list) |

**Browser suite without the pass cookie** — `scripts/release/e2e_lock_nocookie.cjs`, 9 checks. The harness drops
the cookie, as an embedded preview does when the browser refuses third-party cookies.

| Group | Checks | What is checked |
| --- | --- | --- |
| The app | 2 | it renders; a request without the header is refused, which shows that the cookie really is gone |
| Search | 3 | it returns results (waits up to 90 seconds, prints the time); every request for the search index carries the header and succeeds; Pagefind did not start a worker |
| Downloads | 2 | "Download original" of a source file saves the file whose SHA-256 the page shows; "Download" of a stage 4 file saves the file — both from what the page fetched with the header, not a navigation that needs the cookie (A15-13) |
| Clean | 2 | no page error; clean console — the one refusal allowed is the probe's own request without the header, by its address |

**Flows behind the lock** — between the two suites, while the first harness and its mock still run, `locktest.sh`
runs ten core behaviour flows of `scripts/qa/flows.mjs` as the approved reader (`--signin approved`: a talk at a
segment, a letter, a book chapter, a song, a knowledge page and the catalogues, the time lens, word search and search
by meaning — finding A11-12), all through the pass-protected data route. A failed flow fails the lock suite. It adds
two to six minutes, depending on how busy the machine is.

**Smoke behind the lock** — right after the flows, on the same harness and mock, `scripts/qa/smoke.mjs --locked`
opens every address of the smoke test (132 addresses, all route patterns) as the approved reader (finding A15-06,
runner by qa-smoke): besides its usual checks it fails a page that the sign-in page or an access screen stands in for.
A failure fails the lock suite. It adds eight to fifteen minutes on a busy machine; `SMOKE_ONLY=<prefixes>` shortens
it for a trial run (never for a release).

**The published build's own settings** — before any browser starts, `locktest.sh` stops when the Lovable clone's own
`.env` (the one Lovable builds the published site with, not the test values of the copy) lacks `VITE_SUPABASE_URL` or
`VITE_SUPABASE_PUBLISHABLE_KEY`, or sets `VITE_REQUIRE_ACCESS=0`: the published pages would then open with the gate off
in the browser (finding A8a-04). Only the names are read out; no value is printed.

### Behaviour tests

`scripts/qa/flows.mjs` (`npm run test:flows`) uses the features the way a reader would and reports pass or fail for
each row of `docs/FEATURE_TRACKER.md` it covers (`--list` names the flows and their rows). Like the smoke test it
runs Chromium against a production build served next to the data by `scripts/qa/serve.mjs`; each flow has a fresh
browser with nothing saved; three run at a time. Its waits stretch by themselves with the machine's load (the header
says `waits ×N`; `--slow 1` keeps them as written).

```bash
# against a build: the suite starts scripts/qa/serve.mjs on port 4825 (--port) and stops it afterwards
BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir /tmp/vani-dist --emptyOutDir
npm run test:flows -- --dist /tmp/vani-dist
# against a QA server that is already running
npm run test:flows -- --base http://127.0.0.1:4825
# some flows only: by id, tracker row, section or a word of the id; on a phone-sized screen
npm run test:flows -- --base http://127.0.0.1:4825 --only 1.3-jump,8.4,14,lens
npm run test:flows -- --base http://127.0.0.1:4825 --mobile
```

A flow checks behaviour, not looks: a number on the screen equals the number in the index file the page reads (talks
counted once per recording), a choice survives a reload and Back/Forward, a link opens what it names, something saved
on the device is still there after a reload. Ids — the verse, talk, letter, person, day, song, concept — are taken
from `public/index` and `public/kg` when the suite starts, so the flows follow the data. A failed flow is run once more
in a fresh browser (`--retries`); one that passes then is reported as *flaky*, not failed (`--fail-on-flaky` makes it
fail). A console error or a request answered with 4xx/5xx fails a flow, unless the flow declares it;
`FLOWS_CONSOLE=note` turns them back into notes.

Written to `--out` (default `$TMPDIR/vani-flows`): `report.json` (per flow: pass, fail, flaky or skip, the steps, the
expectation that failed with what was found instead and the file that probably holds the fault, timings, notes),
`summary.txt`, and `shots/<flow>.png` for each failure. The last line printed is `<passed>/<run> flows passed[, N
flaky (ids)] in Mm SSs → …`.
Exit code 0 when every flow passed (skips allowed), 1 when a flow failed, 2 when the suite could not run (no build,
port taken, a locked site — the suite needs a plain build).

Not covered, and why: the lock and sign-in (the lock suites above); the 3D globe, the constellation and the concept
galaxy (WebGL and canvas pictures without anything a test can read); offline reading and installing (needs the service
worker, which the suite blocks); link previews and pre-rendered pages (not in a QA build). To add a flow: an entry `{ id, rows, title, run(t) }` in the file of its section under `scripts/qa/flows/`,
the ids it needs in `scripts/qa/flows/ids.mjs`.

It is a release stage (since 5 Dec 2026, at phone size too since 6 Dec): `release.sh` runs it right after the smoke
test and the looks pass, on the same server, and stops on exit code 1 (a flow failed twice) or 2 (the suite could
not run). Reports: `WORK_DIR/flows/report.json`, `WORK_DIR/flows-mobile/report.json`; logs:
`WORK_DIR/logs/flows-desktop.log`, `flows-mobile.log`.

### On GitHub

`.github/workflows/app-checks.yml` runs the checks that need neither the Lovable clone nor the lock harness on
GitHub's machines: the sync guard, type check, unit tests, globe module, build, links and fidelity (job "code",
without the 6 GB stage-4 mirror), then the smoke test, the looks pass, the rendered links and the behaviour tests at
both sizes (job "browser", the whole tree; after the smoke test each step runs even when the one before failed). Not on every push — the working branch takes a save every ten minutes: it runs when a save adds a
release record (`releases/<n>.json`) and by hand (Actions → App checks → Run workflow, where the browser job can be
left out). It uses no secret. Reports are the run's artifacts (14 days). First runs: release 15 and 16's records (7 Dec
2026) — job "code" passed (links, all five fidelity checks), smoke 132/132 and looks 156/156 passed on GitHub,
behaviour tests 288/289: `audit-search-unavailable` fails there only (its "Try again" finds no results after the
blocked index is let through; passes here) — search's flow, asked in
`docs/audit/fix/requests/search--release-ops--A11-07.md`. The unit tests need no dependency (`node --test`). A lint
step (ESLint with the react-hooks rule, so that the ~45 `eslint-disable` lines mean something) needs ESLint as a
dependency: the owner's decision.

## 7. Adding a check

**A server check** goes into `test_server_lock.sh`, under the `echo "--- …"` line of its group:

```sh
t "the name of the check" "expected" "$(code -H "X-Vani-Pass: $PASS" $B/index/manifest.json)"
```

`t` compares two strings. `code` gives the status of a request, `body` its body, `hdr` its headers, `code_body`
both; `json '<expression in d>'` reads a value out of JSON. `$B` is the harness, `$PASS` a valid pass of the
approved reader, `$DATA_ORIGIN` the data server, `$TMP` a scratch folder that is removed at the end.

**A browser check** goes into `e2e_lock.cjs`, in the block of the person it concerns:

```js
{ const { ctx, page, net, errs, cons } = await open(browser, 'approved', '/verse/BG_2_13');
  t('approved: what must be true', /* true or false */ net.length > 0, 'a detail printed next to the result');
  await ctx.close(); }
```

`open(browser, kind, path)` opens a page as `null` (signed out), `'approved'`, `'admin'`, `'pending'` or
`'blocked'`. `net` lists the requests for data and for `/api/`, with their status and whether they carried the pass
header; `errs` the page errors; `cons` the console errors. `text(page)` is the visible text.

Rules that come from what went wrong before:

1. **See it fail once.** Break the thing in a throwaway copy of the Lovable clone and watch the new check print
   `FAIL`. A check that cannot fail proves nothing.
2. **Do not pause for a fixed time** when something takes as long as it takes. Ask again until it is there, with a
   limit, and print how long it took — as the search checks do.
3. **Do not depend on what another test left in the mock.** The scripts start a fresh mock for every suite. Inside
   a suite, put back what you change, and place a check that changes people after the checks that need them as
   they were.
4. **Plant a login through `open()`.** It writes the session once per tab. Code that writes it on every page load
   signs the reader in again after a sign-out (section 8).
5. **Test values only.** No real key, address or person, here or in `harness.env.example`.
6. **Keep the numbers true:** the count in the first comment line of the script, and the tables above.

A new kind of person: `USERS` in `mock_login_backend.mjs` (and in `e2e_lock.cjs`). A new address for the smoke
test: `ROUTES` in `scripts/qa/smoke.mjs`. A new stage: follow the others in `release.sh` — `stage`, a step with its
own log, `die` with the log's path — add it to the list in its first comment and to section 4, and to
`.github/workflows/app-checks.yml` if it needs no Lovable clone. A check that is a script of its own: run it from
`$QA` (the tests of the commit), find the repository from the script's own place, write only into `WORK_DIR`.

To work on checks without building every time, start the pieces by hand as `scripts/release/harness.env.example`
describes, then run `BASE=http://127.0.0.1:4853 bash scripts/release/test_server_lock.sh`. Start a fresh mock
before each run.

## 8. When something goes wrong

Look at the `RESULT:` line first, then at the log it names.

| What you see | Cause | What to do |
| --- | --- | --- |
| `does not build` and the log says a file cannot be resolved — for example one that `vite.config.ts` imports | the file is in your working folder and not in the commit. The export holds exactly what is committed, without the data folders. (This first happened when the export copied a list of folders and the list missed `scripts/`, which the Vite configuration imports; the list is gone) | commit and push the file, run again |
| checks fail against code you have already fixed, or pass against code you have just broken | a harness started by hand is still serving the old bundle: it loads the bundle once, when it starts | stop that harness and start it again after every build. The scripts always start their own |
| `sign-out: back at the landing` fails; the reader is signed in again after the reload | the test wrote the login on every page load, so the reload after the sign-out signed the reader back in | plant the login once per tab, as `open()` does |
| `no cookie: every index request carries the header and succeeds` or `Pagefind did not start a worker` fails | Pagefind fetched its index from a web worker. A worker does not go through the page's `fetch`, so it cannot send the pass header, and without the cookie its requests are refused | `src/features/search/pagefind.ts` must switch the worker off when `passNeedsHeader()` (`src/features/me/pass.ts`) says so |
| `POST pending → expected [403 …] got [200 …]` | the mock was not fresh: another test had approved the waiting person in it | only possible with a mock started by hand — start a new one. The scripts never use a mock they did not start |
| `search returns results` fails although search works, or prints `(SLOW)` | a reader's first search also builds an index, which can take some seconds | the checks wait up to 90 seconds (on a machine with load ~85 a first search took 50 seconds). `(SLOW)` above 4 seconds is a note, not a failure; a failure means no result in 90 seconds |
| `another run is using <WORK_DIR> (process N)` | a run is in progress there, or the process id written in `WORK_DIR/lock` now belongs to another program | wait; or use another `WORK_DIR` and `PORT_BASE`; or, if process N is not a release, remove `WORK_DIR/lock`. A lock left by a killed run is taken over by the next run |
| `port 4850 is already in use` | another program listens there, or a run was killed with `kill -9` and could not stop its servers | `lsof -nP -iTCP:4850 -sTCP:LISTEN` shows the process. Stop it yourself, or choose another `PORT_BASE` |
| `pages ask not to be indexed (header)` fails when `test_server_lock.sh` runs on its own | the build in the clone is older than the overlay that sets the header (`lovable/overlay/src/routes/__root.tsx`) | sync and build first, or run the rehearsal |
| `is not on the pushed branch` / `has no upstream branch` | the commit is not pushed, or the branch has never been pushed | push; or name the branch with `UPSTREAM=<remote>/<branch>` |
| `could not fast-forward` | the Lovable clone has commits of its own that are not on its remote, or local changes in the way | look at `git status` and `git log` there; never rebase or force-push that repository |
| `lovable/apply_overlay.sh stopped` | usually: Lovable changed one of the files the overlay replaces | `docs/LOVABLE_DEPLOY.md`, section 1, "Safety rules" |
| `the sync guard stops the release` | the newest source sync removed texts, or a watched count of the coverage index rose (the lines above say which) | look at it (`public/index/changelog*.json`); then write `sync-ack <source commit>` in the HANDOFF.md session-log entry that says what was looked at, and run again |
| `… is on branch …, but Lovable builds main` | the Lovable clone is on another branch (a cloud session starts it on its own branch) | HANDOFF.md §3 step 1, "Branches"; or `LOVABLE_BRANCH=<branch>` if that is really meant |
| `too shallow to find the data commit` | the clone's history ends at the newest data commit, so the pin cannot be trusted | `git fetch --deepen=500` (or `--unshallow`) |
| `the globe module … is not made from the installed globe packages` | a globe package was upgraded and `src/features/timeplace/vendor/globe-gl.js` was not made again | `node scripts/vendor/globe_gl.mjs`, commit, push, release again |
| `the database rules failed` | a rule of `supabase/migrations` (or `docs/owner/0005_lock_rules.sql`) lets a person do what they may not, or no longer lets them do what they may — the FAIL lines name the person and the action | `WORK_DIR/logs/db-rules.log`; the rules are lock-server's; exit 2 means PostgreSQL 16 could not start (`PG_BIN`, or `DB_RULES=0` with a reason) |
| `the links check failed` | a reference in the data names something that does not exist (a renamed or withdrawn id) | the lines above and `WORK_DIR/links/map.json` (`broken`) name it; repair the generator; a fault of the source goes into `scripts/qa/links_known.json` with its finding |
| `the fidelity check <name> failed` | the page shows a text that differs from the source file | `WORK_DIR/fidelity/<name>/report.json`; a page fault is fixed in the page; until then `FIDELITY_SKIP=<name>`, with the reason in the release notes |
| a flow is `FLAKY` in the RESULT line | it failed once and passed on its retry — a timing-sensitive test, or a fault that shows only sometimes | look at `WORK_DIR/flows*/report.json` before the next release; run it alone with `--only <id>` |
| `the smoke test failed: N of M pages passed` | one address has an error | the lines above the result name it; `WORK_DIR/smoke/report.json` has the details. One address alone: `node scripts/qa/smoke.mjs --base <address> --only /verse` against a running copy |
| the same, with `"notFound":true` for a page that plainly shows its own heading | seen once (`/knowledge/instructions`), not seen again in four repeats. The likely cause: the smoke test takes words such as "404" in the first lines of a page for the "not found" page, and a page that shows an entry chosen at random can contain them (talks of April 1974 have names that begin with `7404`) | run again. If it comes back, the cure belongs in `scripts/qa/smoke.mjs`: recognise the "not found" page by a mark of its own, not by words in the text |
| `is made in … but could not be pushed` | the commit exists in the Lovable clone; the push failed four times | run the release again — it tests what is there and pushes it — or push by hand with the command in the message |
| `the data is older than what it is made from: <builders>` | a generator's script, reviewed list or mirror changed after its data was made, and the data was not made again | `LOCK_DIR=… bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py`, save, push, release again (`docs/DATA_PIPELINE.md`). Only when the stale data is known to be harmless: `DATA_CHECK=0`, with the reason in the notes |
| `the data is not what the scripts make of the mirrors` (`DATA_VERIFY`) | a committed data file was changed by hand, or a generator is not repeatable | the log lists the files that differ; regenerate as above, or tell the owner of that generator |
| `could not export <folder> of data commit …` | the tests needed the data commit's version of a folder and `git archive` or `tar` failed — usually a full disk (`data/stage4` is 6 GB) | free space in `WORK_DIR`'s disk, or set `WORK_DIR` elsewhere |
| `Playwright cannot start Chromium` | Playwright or its browser is not installed where Node finds it | section 2 |
| the rehearsal left changed files in the Lovable clone | that is what `PUSH=0` is for: you can look at them | the next release continues from there. To put them aside: `git -C ../v-atlas stash --include-untracked` |

## 9. The files

| File | What it is |
| --- | --- |
| `scripts/release/release.sh` | the release, all stages |
| `scripts/release/locktest.sh` | the two browser suites on a copy of the Lovable tree built against the mock |
| `scripts/release/test_server_lock.sh` | the server checks |
| `supabase/tests/test_rules.sh` | the database rules on a throwaway PostgreSQL 16 (stage "db rules") |
| `scripts/release/e2e_lock.cjs`, `e2e_lock_nocookie.cjs` | the browser suites |
| `scripts/release/harness.mjs` | runs the built server bundle under Node, the way the host calls it |
| `scripts/release/mock_login_backend.mjs` | the stand-in for the login backend |
| `scripts/release/harness.env.example` | the test values, and how to start the pieces by hand |
| `scripts/release/lib.sh` | what the three shell scripts share: settings, ports, starting and stopping processes, the lock on the work folder |
| `scripts/qa/serve.mjs`, `scripts/qa/smoke.mjs` | the server for a build next to the data, and the smoke test |
| `scripts/qa/links.py`, `scripts/qa/links_known.json` | the links check, and the known faults of the source it reports as known |
| `scripts/qa/fidelity/` | the fidelity checks (section 6) |
| `scripts/changelog.py check` | the sync guard |
| `scripts/build_all.py --check`, `--verify` | the data check (index-a's generator runner) |
| `scripts/vendor/globe_gl.mjs --check` | is the committed globe module made from the installed packages? |
| `scripts/ops/verify_live.sh`, `scripts/qa/liveprobe.cjs` | the check from outside, and the signed-out real browser |
| `scripts/ops/edge_check.js` | pasted into the browser console, signed in: what only the real host shows (section 5) |
| `scripts/ops/record_release.py`, `releases/<n>.json` | the record of each release |
| `scripts/ops/doctor.sh`, `scripts/ops/check_handoff.py` | the read-only pre-flight of a new session, and the check that every file and command the hand-over names exists |
| `.github/workflows/app-checks.yml`, `.github/workflows/live-watch.yml` | the checks on GitHub (section 6) and the outside watch (section 5) |
| `scripts/qa/flows.mjs`, `scripts/qa/flows/` | the behaviour tests (`npm run test:flows`, section 6): the runner, and one file of flows per section of the feature tracker |
| `lovable/apply_overlay.sh` | the sync (`docs/LOVABLE_DEPLOY.md`, section 1) |
