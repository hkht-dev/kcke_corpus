# Releasing Vāṇī Atlas

For a developer who has both repositories on one machine and has not made a release before. One command takes a
pushed commit of this repository, builds and tests it, puts it on the Lovable repository, tests the lock on that
build, and pushes. Publishing in Lovable is a separate step at the end (section 5).

How the hosting works: `docs/LOVABLE_DEPLOY.md`. How the lock works: `docs/LOVABLE_SUPABASE.md`.

## 1. What a release is here

There are two repositories.

| Repository | Holds |
| --- | --- |
| `kcke_corpus` — this one | the app (`src/`), the layer that fits it onto Lovable (`lovable/`), and all the data: about 1 GB in `public/index`, `public/corpus`, `public/kg`, `public/pagefind` and `data/stage4` |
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
pushed commit → export → type-check → build → smoke test → behaviour tests (flows)
              → sync onto the Lovable clone, pinned to the data commit → build and type-check there
              → the lock on that build: server checks, then a real browser
              → commit + push the Lovable clone → publish in Lovable → check from outside
```

## 2. Prerequisites

| You need | Detail |
| --- | --- |
| this repository | on the branch you release from, with an upstream branch; `npm install` done; the five data folders in place (they are part of the repository) |
| the Lovable clone | a separate clone outside this repository, on the branch Lovable publishes from (`main`), which you may push to; `bun install` done there |
| `node` | version 22 was used |
| `bun` (it brings `bunx`) | builds and type-checks the Lovable clone; version 1.4 was used |
| `git`, `curl`, `tar`, `bash` | the scripts are written for bash 3.2 and later; they have been run on Linux with bash 5.2 only |
| Playwright with Chromium | for the smoke test and the browser suites. It is not a dependency of the site: Node must be able to find the package `playwright` from this repository, and Playwright's Chromium must be installed. On the build machine it is installed once for all projects and found through `NODE_PATH`. One way to get the same (not tried on this machine): `npm install -g playwright`, `npx playwright install chromium`, `export NODE_PATH="$(npm root -g)"` |
| five free local ports | `PORT_BASE` to `PORT_BASE + 4`, by default 4850–4854 |
| about three minutes, 50 MB | for a full run and its work folder |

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

The commit in the Lovable repository carries your message and the line
`Synced from <owner>/kcke_corpus@<app commit> (data <data commit>).`

The work folder (safe to delete when no run is using it):

```
WORK_DIR/
  src/            the exported commit, without the data folders
  dist/           its production build
  smoke/          report.json of the smoke test
  lovable-copy/   the copy of the Lovable tree that is built against the mock login backend
  logs/           one log per step (tsc.log, build.log, smoke.log, sync.log, lovable-build.log, lovable-tsc.log,
                  server-lock.log, locktest.log, e2e_lock.log, e2e_lock_nocookie.log, push.log, the servers' logs)
  shots/          screenshots of the browser suites (1-signed-out.png … nocookie-search.png)
  lock/           exists only while a run is using this folder
```

Every script starts only the servers it needs, remembers their process ids, and stops exactly those when it ends —
also after a failure or Ctrl-C. Nothing is ever stopped by name. Two runs cannot use one work folder at the same
time; give a second run its own `WORK_DIR` and `PORT_BASE`.

## 4. What each stage proves, and what it does not

The release stops at the first stage that fails.

| Stage | It proves | It does not prove |
| --- | --- | --- |
| export | the commit is on the pushed branch, and everything the build needs is in it. The export is the whole commit without the five data folders, so a file that exists only in your working folder is missing here | anything about the data: it is not exported |
| typecheck | `tsc --noEmit` passes on the export | — |
| build | the production build of the export succeeds (`vite build`, without prerendering) | this is the plain app of this repository, not the bundle Lovable serves |
| smoke | every address in the list of `scripts/qa/smoke.mjs` (74 with today's data) opens in Chromium: no page error, no console error, no failed request, no error page, no "not found", text on the page, no sideways scroll | the lock and sign-in (the plain build has neither); other browsers, phones, the light and sepia themes; the look of a page |
| flows | the behaviour tests of `scripts/qa/flows.mjs` (49 flows over 48 tracker rows) pass on the same server: switches, keys, deep links, Back, lists that narrow, a bookmark and a highlight that survive a reload, numbers that match the index files. A flow that fails is run once more; passing on the retry is reported as flaky and does not stop the release. `FLOWS=0` skips the stage (say why in the release notes); `FLOWS_MOBILE=1` adds a phone-sized run (≈ 1 min) | the lock and sign-in; WebGL and canvas pictures (globe, constellation, galaxy); offline reading; other browsers; the look of a page |
| sync | Lovable's own new commits are in the clone (`git pull --ff-only`), and the overlay of the exported commit applies: the files it replaces are still the ones it knows, the dependencies merge, the data commit is recorded | — |
| lovable build | the tree that will be pushed builds with `bunx vite build`, with the clone's own `.env` | Lovable's own build: Lovable builds the pushed commit again when you publish |
| lovable typecheck | `bunx tsc --noEmit` passes in the clone (Lovable's build does not run it) | — |
| server lock | on the server bundle of that build, 56 checks with `curl`: pages stay reachable, data is refused without a pass, a session is opened only for an approved person, data is served with a pass, forged passes are refused (section 6) | see the limits below |
| browser lock | in Chromium, 58 checks with the pass cookie and 7 in a browser that drops it: what a signed-out, waiting, blocked, approved and administrator reader sees and can load (section 6) | see the limits below |
| commit + push | the Lovable repository has the release | that the site changed: publish, then check from outside (section 5) |

**Why the browser stage builds a second time.** The address of the login backend is built into the pages. A browser
test of the build that is shipped would talk to the real backend. So `locktest.sh` copies the Lovable tree, builds
the copy with the address of the mock, and before it starts a browser it makes sure that the built pages point at
the mock and do not contain the real address. The server checks run on the build that is shipped; the browser checks
run on the same source, built for the mock.

**Limits — what no stage can tell you:**

1. **The login backend is a mock** (`scripts/release/mock_login_backend.mjs`): four made-up people and fake tokens.
   There is no real Google sign-in, no real e-mailed link, and no real database, so the row-level security and the
   database functions that decide who is approved are not exercised. A mistake there is invisible here.
2. **The server bundle runs under Node** through `scripts/release/harness.mjs`, not on Lovable's servers. Their
   cache, their compression and whatever else they add are not part of the test.
3. **The data comes from your working folder**, through `scripts/qa/serve.mjs`, not from GitHub at the recorded
   commit. The script tells you when the two differ. The path through GitHub (a missing file, a token, the rate
   limit) is not exercised.
4. **One browser:** headless Chromium, desktop size, dark theme, plus one check at phone size.
5. **No waiting:** a pass lives 15 minutes; no test waits for one to run out.
6. **Publishing** is not tested at all. Section 5 is the test.

`docs/LOVABLE_SUPABASE.md`, section 12, lists what has and has not been checked against the real backend.

## 5. Publish in Lovable, then check from outside

1. Before you publish, note what the site serves now: `curl -sI https://<site>/ | grep -i x-deployment-id`.
2. Open the project in Lovable and wait until it shows the commit you pushed.
3. Publish it. Lovable builds the pushed commit itself and names the deployment with an id. A publication that has
   been started is not yet a site that has changed.
4. From any machine, without signing in:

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

To go back to an earlier state, release the earlier commit: `release.sh "<message>" <commit>`. The tests are today's:
an address that was added to the smoke list after that commit will be reported as missing.

## 6. The checks

**Smoke test** — `scripts/qa/smoke.mjs`, 74 addresses with today's data. The fixed addresses are in `ROUTES` in
that file; the ids for a talk, a letter, a person, a place, a song and so on are taken from the indexes, so the
number can change with the data.

**Server lock** — `scripts/release/test_server_lock.sh`, 56 checks.

| Group | Checks | What is checked |
| --- | --- | --- |
| Pages stay reachable | 4 | `/` and a verse page answer 200; pages carry `X-Robots-Tag: noindex, nofollow`; the HTML of a verse page holds no verse text |
| Data is refused without a pass | 10 | five kinds of data file (index, stage 3, knowledge, search index, stage 4) answer 401 with `{"error":"access_required"}` and `no-store`; the Pagefind library files are exempt, a script in a subfolder is not; `HEAD` is refused too |
| Opening a session | 14 | no token, a junk token, an expired token → 401; waiting → 403 `pending`; blocked → 403 `blocked`; database error → 503 with its reason; approved → a pass that lives about 15 minutes; the administrator flag; the cookie's attributes; the answer is not cacheable; a refusal clears the cookie |
| Data with a pass | 13 | the same five files answer 200 with the header; the cookie alone is enough; answers are `private`; `Vary` names the cookie; the bytes are those of the data origin; a missing file and a path with `..` → 404; the health check says `valid:true` with a pass, `valid:false` without |
| Forged and broken passes | 12 | another user id, a later expiry, a changed signature, a truncated, empty, random or wrong-version pass, a login token used as a pass (in the header and as `Bearer`), an expired pass, a pass signed with another secret → 401; a pass made by a second implementation of the documented format → 200 |
| Sign-out and other methods | 3 | `DELETE` clears the cookie; `PUT` on the session and `POST` on a data file → 405 |

**Browser suite** — `scripts/release/e2e_lock.cjs`, 58 checks, with the pass cookie.

| Group | Checks | What is checked |
| --- | --- | --- |
| Signed out | 8 | a deep link shows the landing page, not the verse; no data request leaves the browser; no page error; clean console; a data request made by hand is refused; the sign-in page names nothing inside and carries the privacy note; a deep link comes back with its #fragment after sign-in; words carried in a sign-in link's address are not shown |
| Waiting | 4 | the waiting screen; no data served; no page error; no promise of approval, and whom to tell |
| Blocked | 3 | the blocked screen; no data served; no page error |
| Approved | 13 | the app renders and loads data; requests carry the pass header; the session is opened once or twice, not for every request; no page error; clean console; the pass cookie is set and HttpOnly; the note kept for offline use holds no address and no role; a verse page renders; search returns results (it waits up to 20 seconds and prints the time); every request for the search index succeeds; the cookie alone opens data; `/me` has a sign-out control |
| Sign-out | 5 | back at the landing page; the pass cookie is gone; data is refused again; no return address is left; reading places and recent pages are gone from the device |
| Outages | 4 | database down while the device remembers an approval → "cannot verify", not the app; database never answers → "cannot verify" with Retry and Sign out; token refused → renewed once, then the sign-in page says the sign-in ran out; a stored sign-in that ran out → the sign-in page says so |
| Administrator | 4 | the waiting request is listed; the people tab lists everyone; no page error; clean console |
| Deciding | 7 | refusing a request asks first; Enter in the reason field confirms; "Move back to waiting" puts the person back and the focus stays on the page; a lost connection is told in a plain sentence; an address already listed is reported as unchanged; a role taken away closes the page; no page error |
| Administrator layout | 2 | the Access page is as wide as My Atlas; at 375 pixels the four tabs fit, controls are 44 pixels and text 12 pixels or more |
| Ordinary reader | 1 | the access page refuses |
| Phone | 3 | the landing page does not scroll sideways at 390 pixels; its controls are 44 pixels and its text 12 pixels or more; the e-mail card by keyboard |
| Approving | 3 | approving empties the waiting list; no page error; the person approved a moment ago gets in |
| Blocked, then restored | 1 | the open blocked screen lets the person in by itself once access is restored |

**Browser suite without the pass cookie** — `scripts/release/e2e_lock_nocookie.cjs`, 7 checks. The harness drops
the cookie, as an embedded preview does when the browser refuses third-party cookies.

| Group | Checks | What is checked |
| --- | --- | --- |
| The app | 2 | it renders; a request without the header is refused, which shows that the cookie really is gone |
| Search | 3 | it returns results (waits up to 20 seconds, prints the time); every request for the search index carries the header and succeeds; Pagefind did not start a worker |
| Clean | 2 | no page error; clean console |

### Behaviour tests

`scripts/qa/flows.mjs` (`npm run test:flows`) uses the features the way a reader would and reports pass or fail for
each row of `docs/FEATURE_TRACKER.md` it covers: 49 flows over 48 rows (`--list` names them). Like the smoke
test it runs Chromium against a production build served next to the data by `scripts/qa/serve.mjs`; each flow has a
fresh browser with nothing saved; three run at a time. About one minute on the build machine, two when it is busy.
**It is not a stage of `release.sh` yet.**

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
in a fresh browser (`--retries`); one that passes then is reported as *flaky*, not failed.

Written to `--out` (default `$TMPDIR/vani-flows`): `report.json` (per flow: pass, fail, flaky or skip, the steps, the
expectation that failed with what was found instead and the file that probably holds the fault, timings, notes),
`summary.txt`, and `shots/<flow>.png` for each failure. The last line printed is `49/49 flows passed in 0m 53s → …`.
Exit code 0 when every flow passed (skips allowed), 1 when a flow failed, 2 when the suite could not run (no build,
port taken, a locked site — the suite needs a plain build).

Not covered, and why: the lock and sign-in (the lock suites above); the 3D globe, the constellation and the concept
galaxy (WebGL and canvas pictures without anything a test can read); offline reading and installing (needs the service
worker, which the suite blocks); meaning search (being built); link previews and pre-rendered pages (not in a QA
build). To add a flow: an entry `{ id, rows, title, run(t) }` in the file of its section under `scripts/qa/flows/`,
the ids it needs in `scripts/qa/flows/ids.mjs`.

Since 5 Dec 2026 (23:4x) it is a release stage: `release.sh` runs it right after the smoke test, on the same server,
and stops on exit code 1 (a flow failed twice) or 2 (the suite could not run). Report: `WORK_DIR/flows/report.json`,
log: `WORK_DIR/logs/flows-desktop.log`.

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
own log, `die` with the log's path — and add it to the list in its first comment and to section 4.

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
| `search returns results` fails although search works, or prints `(SLOW)` | a reader's first search also builds an index, which can take some seconds | the checks wait up to 20 seconds. `(SLOW)` above 4 seconds is a note, not a failure; a failure means no result in 20 seconds |
| `another run is using <WORK_DIR> (process N)` | a run is in progress there, or the process id written in `WORK_DIR/lock` now belongs to another program | wait; or use another `WORK_DIR` and `PORT_BASE`; or, if process N is not a release, remove `WORK_DIR/lock`. A lock left by a killed run is taken over by the next run |
| `port 4850 is already in use` | another program listens there, or a run was killed with `kill -9` and could not stop its servers | `lsof -nP -iTCP:4850 -sTCP:LISTEN` shows the process. Stop it yourself, or choose another `PORT_BASE` |
| `pages ask not to be indexed (header)` fails when `test_server_lock.sh` runs on its own | the build in the clone is older than the overlay that sets the header (`lovable/overlay/src/routes/__root.tsx`) | sync and build first, or run the rehearsal |
| `is not on the pushed branch` / `has no upstream branch` | the commit is not pushed, or the branch has never been pushed | push; or name the branch with `UPSTREAM=<remote>/<branch>` |
| `could not fast-forward` | the Lovable clone has commits of its own that are not on its remote, or local changes in the way | look at `git status` and `git log` there; never rebase or force-push that repository |
| `lovable/apply_overlay.sh stopped` | usually: Lovable changed one of the files the overlay replaces | `docs/LOVABLE_DEPLOY.md`, section 1, "Safety rules" |
| `the smoke test failed: 73 of 74 addresses passed` | one address has an error | the lines above the result name it; `WORK_DIR/smoke/report.json` has the details. One address alone: `node scripts/qa/smoke.mjs --base <address> --only /verse` against a running copy |
| the same, with `"notFound":true` for a page that plainly shows its own heading | seen once (`/knowledge/instructions`), not seen again in four repeats. The likely cause: the smoke test takes words such as "404" in the first lines of a page for the "not found" page, and a page that shows an entry chosen at random can contain them (talks of April 1974 have names that begin with `7404`) | run again. If it comes back, the cure belongs in `scripts/qa/smoke.mjs`: recognise the "not found" page by a mark of its own, not by words in the text |
| `is made in … but could not be pushed` | the commit exists in the Lovable clone; the push failed four times | run the release again — it tests what is there and pushes it — or push by hand with the command in the message |
| `Playwright cannot start Chromium` | Playwright or its browser is not installed where Node finds it | section 2 |
| the rehearsal left changed files in the Lovable clone | that is what `PUSH=0` is for: you can look at them | the next release continues from there. To put them aside: `git -C ../v-atlas stash --include-untracked` |

## 9. The files

| File | What it is |
| --- | --- |
| `scripts/release/release.sh` | the release, all stages |
| `scripts/release/locktest.sh` | the two browser suites on a copy of the Lovable tree built against the mock |
| `scripts/release/test_server_lock.sh` | the 56 server checks |
| `scripts/release/e2e_lock.cjs`, `e2e_lock_nocookie.cjs` | the browser suites |
| `scripts/release/harness.mjs` | runs the built server bundle under Node, the way the host calls it |
| `scripts/release/mock_login_backend.mjs` | the stand-in for the login backend |
| `scripts/release/harness.env.example` | the test values, and how to start the pieces by hand |
| `scripts/release/lib.sh` | what the three shell scripts share: settings, ports, starting and stopping processes, the lock on the work folder |
| `scripts/qa/serve.mjs`, `scripts/qa/smoke.mjs` | the server for a build next to the data, and the smoke test |
| `scripts/qa/flows.mjs`, `scripts/qa/flows/` | the behaviour tests (`npm run test:flows`, section 6): the runner, and one file of flows per section of the feature tracker |
| `lovable/apply_overlay.sh` | the sync (`docs/LOVABLE_DEPLOY.md`, section 1) |
