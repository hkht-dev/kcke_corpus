# Vāṇī Atlas — hand-over: start here

This file lets anyone — a person, or a Claude session on any account — pick up the project from the repository alone.
It is kept current: **append to the session log (§11) at every release and whenever work starts or stops**, and
update §5–§7 when they change. Times are UTC.

Last updated: **7 December 2026, 05:39 UTC** (release 16 live; the audit build is done: all 43 packages handed back) running).

---

> **Continuing in another Claude account (6 Dec, 08:22 UTC):** the first account ran out of credits during the
> audit build. Start with `docs/handover/README.md` (setting up the other account, the first prompt, where
> everything stood, the steps in order) and `docs/handover/STATE.md` (every package's state), then read this file.

## 0. In one paragraph

Vāṇī Atlas presents the complete teachings of Śrīla Prabhupāda — 20,301 verses, 3,854 talks, 6,582 letters, 18 books
(402 sections), 1,566 songs — as one connected, searchable, visualised library, with an AI-extracted knowledge layer
(stage 4: concepts, claims, questions answered, analogies, stories …) beside the texts. The texts come unchanged from
the source repository `zelarhq/kkce-kg-poc`. The app (React 19 + TypeScript + Vite + Tailwind v4) lives in this
repository; it is published on **Lovable** at <https://vani-atlas.lovable.app> through a second repository,
`hkht-dev/v-atlas`, and it is **locked**: only readers an administrator has approved can see anything; the server
refuses every data file without an access pass. Every feature and how far it is built: `docs/FEATURE_TRACKER.md`.
What is done, what is not, what to do next: `docs/STATUS_REPORT.md`.

## 1. The owner's standing instructions (all still in force)

The owner (the Bhaktivedanta Book Trust side of the project) holds the rights to the texts. In their words or close to them:

1. Build a showcase of Śrīla Prabhupāda's teachings that "the world has not seen": modern, high-tech design, every
   kind of visualisation — "rethink how we visualize those things, and build a top-notch application".
2. Content comes from `zelarhq/kkce-kg-poc` (`data/stage3`, `data/stage4`). **Periodically pull new stage 3 and
   stage 4 content into this repository without altering any stage 3 file** ("don't change the foundational stage 3
   content files").
3. For every stage 3 file, show whether the corresponding stage 4 file exists, link them, and show summary statistics.
4. Keep a detailed tracker in the repository of every suggestion, how far it is implemented and further
   improvements (`docs/FEATURE_TRACKER.md`), and implement everything in the original ten-section list.
5. Host on Lovable. **Only this corpus repository's app is connected to Lovable — never the POC repository.**
   "Continue pushing the updates and deploying on Lovable as and when you finish each thing so that I can keep
   seeing." "I want to see everything on Lovable."
6. **Everything locked**: only people the owners approve may see anything. Use Lovable's built-in authentication;
   make signing in easy. No pricing model for now.
7. Work in parallel with many builders; take decisions without asking many questions; don't stop work that is
   running.
8. (22:1x, 5 Dec) Record everything in the repository so a new Claude account or session can continue from one
   file; record everything that is built there; compare against the feature list and build, revise, optimise;
   report what is done and what can be done.
9. (6 Dec, after release 13) **The sign-in page tells a visitor nothing about what is inside**: "anybody who's coming
   should not get insight into what is there inside … we're making it for exclusivity. They will come to know when
   they get inside." Removed at the owner's request: the "Inside / What members find here" tiles, the tagline, the
   description paragraph, all the figures, and the sentence about reading time, bookmarks and notes; kept: "How you
   get in". The figures may live inside (they do: the home page). The coordinator applied the same rule to what a
   link preview or a signed-out browser can read (page title, description, install manifest, preview pictures) —
   release 14. More AI features are planned.
10. (6 Dec, after the independent review) "Everything is in `docs/audit/` … **Build everything simultaneously and keep
   it updated so that we can anytime start in another session with the handoff file. Run multiple background agents
   up to 100 and complete this as soon as possible.**" — the audit build, §6.

Facts the owner set: `hkht-dev/kcke_corpus` was made **public** by the owner (this conflicts with a true content lock:
see §8 decision 1). The owner signed in with Google on 5 Dec at 19:34 and holds the administrator's seat.

## 2. Where everything is

| What | Where | Notes |
|---|---|---|
| Source (read only) | `github.com/zelarhq/kkce-kg-poc`, branch `main` | `data/stage3` (texts), `data/stage4` (AI extractions). Never push there. |
| This repository | `github.com/hkht-dev/kcke_corpus` (public) | **One branch: `claude/compassionate-bohr-3mtvzb`.** On 7 Dec every earlier branch (`claude/kind-dirac-nvp8a3`, `claude/sleepy-bell-pi9hjz`, `claude/festive-meitner-5ifye5`) was checked to be wholly contained in it; they are deleted once the release that points the data proxy's fallback (`DEFAULT_BRANCH` in `lovable/overlay/src/vani/server/data-proxy.ts`) at this branch is live. **Owner step:** GitHub → Settings → General → Default branch → this branch (a session cannot change repository settings); until then GitHub's default is still `claude/kind-dirac-nvp8a3`, and scheduled workflows run from it. If a new session is given another branch name, it starts from the tip of this one (§3 step 1), works and pushes there, and records it here; releases read the data at a pinned commit, so any pushed branch works. |
| Lovable repository | `github.com/hkht-dev/v-atlas`, branch `main` | What Lovable builds and hosts (TanStack Start template + our overlay). Written only by `scripts/release/release.sh` (normal pushes). Lovable itself also commits there (e.g. its Google sign-in integration) — the release fast-forwards first. |
| Lovable project | "Vani Atlas", id `831ca51d-f84b-40e2-9c59-b730ca0ef3e9` | Editor <https://lovable.dev/projects/831ca51d-f84b-40e2-9c59-b730ca0ef3e9>; published <https://vani-atlas.lovable.app> (publish slug `vani-atlas`). Free plan (the "Edit with Lovable" badge and agent/database limits come from it). |
| Sign-in and database | Lovable Cloud (Supabase) of that project | Tables and rules: `supabase/migrations/0001–0004` (applied live). Administrators approve readers at `/admin/access`. Everything about the lock: `docs/LOVABLE_SUPABASE.md`. |
| Secrets | Lovable → Project Settings → Secrets | Names and meaning only in `docs/LOVABLE_SUPABASE.md` §7. Lovable Cloud provides `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. `GITHUB_DATA_TOKEN` is **not set** (the repository is public); it becomes necessary if the repository is made private. Never put a value in the repository or a chat. |
| Data on the site | read by the published app from GitHub at one pinned commit of this repository | `src/vani/data-ref.ts` in v-atlas (written by every release: the newest pushed commit that changed a data folder). So: **push data before releasing**. |

Repository layout (the README has the full table):

| Path | What |
|---|---|
| `public/corpus/stage3/` | untouched mirror of stage 3 (32,705 files, 675 MB — 701 MB on disk); `public/corpus/SOURCE.json` = source commit |
| `data/stage4/` | untouched mirror of stage 4 (50,933 files, 5.96 GB; byte-identical to the source at `4dae31fe7d87`); `data/SOURCE_stage4.json` |
| `public/index/` (88 MB, 4,437 files on 6 Dec 06:39) | generated indexes, incl. `stage4/` = stage 3 ↔ stage 4 links and coverage, `sem/` = the data of search by meaning |
| `public/kg/` (214 MB, 31,490 files; 241 MB on disk) | generated knowledge digest (concepts, catalogues, units, questions asked, timeline) |
| `public/pagefind/` (102 MB, 11,531 files; 119 MB on disk) | generated full-text search index (52,624 records) |
| `src/` | the app; one folder per feature in `src/features/` |
| `lovable/` | turns the app into the Lovable project: `apply_overlay.sh`, `overlay/` (server: data proxy + access lock) |
| `scripts/` | generators (`build_all.py` runs the stale ones), sync, `release/` (release + lock tests), `ops/` (day-to-day operations), `qa/` (smoke test and probes), `sem/` (search by meaning: generator, validator, tests — `docs/SEM_NOTES.md`) |
| `supabase/migrations/` | the database: readers' own data and access control |
| `.github/workflows/` | what GitHub runs (§9): the two mirror checks, the sync, app checks, the live watch |
| `releases/` | one `<n>.json` per release, written by `scripts/ops/record_release.py` (none yet: the next release writes the first) |
| `docs/` | the guides (§10) |

## 3. Setting up a new session

**First** (once the clones of step 1 exist): `bash scripts/ops/doctor.sh` — read only; one line per item, "ready" or
"NOT READY" with the exact repair (repositories and branches, tools, dependencies, network hosts, clone depth, other
sessions' recent pushes, what is live); it also runs `scripts/ops/check_handoff.py`, which checks that every command
and file this document names exists. Last line `RESULT: ready` or `RESULT: N item(s) not ready`.

1. **Repositories**: attach `hkht-dev/kcke_corpus` (push), `hkht-dev/v-atlas` (push) and `zelarhq/kkce-kg-poc` (read).
   Clone them side by side, e.g. `/home/user/kcke_corpus`, `/home/user/v-atlas`, `/home/user/kkce-kg-poc`. This
   repository is about 7 GB with its data (most of it `data/stage4`); clone it fully — the QA servers serve the data
   from the working tree, and a shallow clone is not enough for a release (it stops with "too shallow to find the
   data commit" and names the repair: `git fetch --deepen=500` or `--unshallow`).
   **Branches.** This repository: the working branch of §2. The Lovable clone: `main` — Lovable builds `main` only,
   and `release.sh` stops when the clone is on any other branch (unless `LOVABLE_BRANCH` names it on purpose). A cloud session starts each
   clone on its own session branch (often a single-branch clone), without an upstream and possibly behind; put them
   right before anything else — in each clone `git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'
   && git fetch origin`, then in v-atlas `git checkout -B main origin/main` and here
   `git checkout -B claude/compassionate-bohr-3mtvzb origin/claude/compassionate-bohr-3mtvzb` (each then tracks its upstream; tried
   on a single-branch clone). If the session must use its own branch here: `git checkout -B <its branch>
   origin/claude/compassionate-bohr-3mtvzb && git push -u origin <its branch>`, and record it in §2.
2. **Tools**: Node 22 (`npm install` in this repository), Bun 1.4 (`bun install` in v-atlas; install Bun with
   `npm install -g bun` if it is missing), Python 3 with numpy (generators), Playwright with Chromium (preinstalled
   in Claude's cloud image — never `playwright install` there), git, curl, bash.
3. **Connectors**: the **Lovable** connector (MCP) for publishing (`get_project`, `deploy_project`). Without it the
   owner presses "Publish → Update" in the Lovable editor after each release.
4. **Network**: GitHub (clone, push, `raw.githubusercontent.com`), npm and PyPI registries, and
   `vani-atlas.lovable.app` (for the checks from outside — in this cloud environment the owner had to approve that
   host). Never work around a network refusal; ask the owner to allow the host.
5. **Working rules for agents**: `CLAUDE.md`; builders: `docs/BUILD_BRIEF.md` + `docs/DESIGN_RULES.md`.
6. **Before changing anything**, look at the end of the session log (§11) and `git log -5` on both repositories: if
   another session is still working (commits in the last hour), coordinate instead of running a second coordinator.
7. **Start the source watch** (stopped at 23:32 on 5 Dec at the owner's request, to be restarted by the next
   session): `SOURCE_DIR=/home/user/kkce-kg-poc bash scripts/ops/watch_source.sh 420` as a background task. It
   fetches the source every 420 s and ends with `SOURCE MOVED … data changed, sync needed:` and the files added /
   changed / deleted per folder; commits that touch neither `data/stage3` nor `data/stage4` are reported and the watch
   goes on. Then sync (§4.3) and release. By hand: `git -C ../kkce-kg-poc fetch -q origin main && git -C ../kkce-kg-poc
   diff --stat HEAD FETCH_HEAD -- data/stage3 data/stage4`. Do not go by the source's commit subject: its "new KG
   outputs" counts verse files only. The last commit seen is in §5 ("Source watched"). **Waiting now** (read at 06:52 on
   6 Dec): the source added 44 letter extractions at 04:43 on 6 Dec (commit `3026e50e`), the 44 letters still without
   a knowledge file; stage 3 is unchanged (tracker 15.1).

## 4. Day-to-day operations

All commands run from this repository's top folder. Locks: give every script the same `LOCK_DIR` if you set one.

### 4.1 Save work (several builders, one writer to git)
```bash
COMMIT_TRAILER="<your session's attribution lines>" bash scripts/ops/savepoint.sh "wip: what changed"
```
Commits everything and pushes the current branch (never force). Builders never run git commands that write. It says
`NOT COMMITTED: …` (exit 1) when `git add` or `git commit` failed, and `NOT PUSHED: …` (exit 1) when every push failed;
a push refused because origin has commits this checkout lacks is followed by a clean merge and a second push (never a
rebase or a force). When the shared type check covers the saved tree it adds a `Type-check: clean | N errors` line to
the commit; the commits that can be released: `git log --format='%h %(trailers:key=Type-check,valueonly)'`.

### 4.2 Release, publish, check
```bash
LOVABLE_DIR=../v-atlas bash scripts/ops/wait_and_release.sh "<message here>" "<message for the Lovable repository>"
```
Waits for a moment when the tree type-checks, commits + pushes it, and runs `scripts/release/release.sh` on exactly
that commit, with the tests of that commit (`TESTS_FROM=commit`): sync guard (`scripts/changelog.py check`) → export
→ type-check (and the globe module check) → build → data check (`scripts/build_all.py --check` on the data commit's
files: it stops when shipped data is older than its generator, reviewed list or mirror — regenerate, save and push
first) → links (every reference in the data, `scripts/qa/links.py`) →
fidelity (`scripts/qa/fidelity/`) → database rules (a throwaway PostgreSQL 16; `DB_RULES=0` where it is missing) →
smoke test (every address of the list in `scripts/qa/smoke.mjs`, dark, desktop) → looks (the reading pages and lists in
light and sepia, desktop and phone) → behaviour tests (desktop and phone) → sync onto the Lovable clone pinned to the
data commit → Lovable build + type-check → server lock tests → browser lock tests → commit + push v-atlas (its record:
`WORK_DIR/release.json`). It stops at the first failure and pushes nothing. Rehearsal: `PUSH=0`. Switches (say why in
the notes): `DATA_CHECK=0` (`DATA_VERIFY=1` instead also rebuilds and compares file by file, about ten minutes);
`FIDELITY_SKIP="letters songs"` while a known page fault the fidelity checks find is being fixed; a flow
that passes on its retry does not stop a release unless `FLOWS_FAIL_ON_FLAKY=1`; `EXTRA_CHECKS` (design, strict,
phone, budgets, a11y) once their baselines are regenerated after the audit build. Full guide: `docs/RELEASING.md`
(going back to an earlier release: its §5a). If the tree is quiet, `LOVABLE_DIR=../v-atlas bash scripts/release/release.sh "<message>"` does
the same for the head of the pushed branch.

**Going back** to an earlier release: release its app commit again — `LOVABLE_DIR=../v-atlas bash
scripts/release/release.sh "revert: back to release <n>" <its app commit>` (the commit is in `releases/<n>.json`, in
§5, or in the "Synced from" lines of the Lovable repository). It runs with that commit's own tests, both lock suites
included, on the data that commit ships (a data folder that differs here is exported into `WORK_DIR/tests`), and adds
a new commit in the Lovable repository; then publish and check as usual. The database and the readers' own data do not
go back; Lovable's own version history is untried for this (`docs/RELEASING.md` §5a).

Then **publish** (Lovable connector). **Since 7 Dec the connector's `deploy_project` answers "pending" but the site does not change** (three tries, releases 15 and 16): if `x-deployment-id` has not changed within five minutes, ask the owner to press **Publish → Update** in the Lovable editor (it worked at once both times), then check with `verify_live.sh -`.
1. `get_project(project_id "831ca51d-f84b-40e2-9c59-b730ca0ef3e9")` until `latest_commit_sha` equals the pushed v-atlas
   commit (usually within a minute).
2. `deploy_project(project_id …, name "vani-atlas")` → note the `deployment_id`.
3. `bash scripts/ops/verify_live.sh <deployment_id>` — waits until the site sends that id in `x-deployment-id`, then
   fails unless: every page says noindex; the session endpoint answers exactly "enforced, ready, not valid" without a
   pass; every data folder answers 401; the public head (title, description, link preview) and the install manifest
   say only "Vāṇī Atlas" / "A private library, by invitation." (§1 item 9). With an id it also requires the lock's
   headers of the audit build — `/pagefind/pagefind-ui.js` 401, the frame-ancestors and permissions policies, the
   fixed preview picture (`EXPECT_HEADERS=0` for a release without them; with `-` they are only noted). It also notes whether the data repository
   answers an anonymous request (public today; `PRIVATE_REPO=1` makes that a failure once it is private). After a
   publication by hand there is no id to give: `bash scripts/ops/verify_live.sh -` checks what is live and prints its id.
4. `node scripts/qa/liveprobe.cjs <out dir>` — a real browser, signed out: only the sign-in page, no data request,
   no console error. (On GitHub, `.github/workflows/live-watch.yml` runs step 3 every two hours and step 4 once a day.)
5. Signed in, once per release where possible: paste `scripts/ops/edge_check.js` into the browser console (finding
   A15-17; not yet run).
6. Record the release: write the facts into a small JSON file and run `python3 scripts/ops/record_release.py
   <file>` (the fields are listed at the top of the script; `"release_json"` names the release's
   `WORK_DIR/release.json`). It rewrites §5, the "Last updated" line and appends to §11 here, and the release lines of
   `docs/FEATURE_TRACKER.md` and `docs/STATUS_REPORT.md`, and writes `releases/<n>.json` (what each release can be
   gone back to); it refuses to write when a place it expects is not there. Read the diff, then save (4.1).

### 4.3 New content in the source repository
```bash
SOURCE_DIR=../kkce-kg-poc bash scripts/ops/watch_source.sh      # background; returns when data/stage3 or data/stage4 changed
SOURCE_DIR=../kkce-kg-poc bash scripts/ops/sync_source.sh       # mirror stage 3 + 4 unchanged, rebuild, validate, verify
```
Look at what changed first: the watch prints the counts per folder; by hand, `git -C ../kkce-kg-poc fetch -q origin
main && git -C ../kkce-kg-poc diff --stat HEAD FETCH_HEAD -- data/stage3 data/stage4` (commits outside those two
folders need no sync; the source's commit subject is no guide). After a sync: `ALLOW_MIRROR=1 bash scripts/ops/savepoint.sh "data: …"` (a
save without `ALLOW_MIRROR=1` leaves every change under the two mirrors out and prints a warning — the guard against a
builder touching them by mistake), then release (the release pins the new data commit). The sync refuses (exit 2, nothing changed): an unknown top-level
folder upstream (a new kind of content — added to `KNOWN_FOLDERS` in `scripts/mirror_tool.py` only by the owner's
decision), unknown files in a mirror, deleting more than a quarter of a mirror, more than 5 % (and more than 20 files)
of one collection, or every file of a folder (`ALLOW_MASS_DELETE=1` after a look), an older source, and — with
`PRIVACY_STRICT=1`, which the GitHub workflow sets — personal or secret data in new files that
`scripts/privacy_allow.json` does not accept (§8 item 14). Its summary lists every changed or removed path; the full
lists go to `public/index/changes/<stage>-<time>.json` (named in the changelog entry), the privacy report to
`privacy.json` in `public/index/` (where personal data sits, never a value; not there yet: the first sync with the
check writes it), the
names of the files the source set aside to `data/stage4_quarantine.json` (`docs/DATA_PIPELINE.md`).

### 4.4 Quality checks
- Production build without copying the data: `BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir <dir> --emptyOutDir`
- Serve it with the data: `node scripts/qa/serve.mjs --dist <dir> --port <port>`
- Smoke test of the address list (129 addresses on 6 Dec 07:29, opening all 90 route patterns of the app; `--list`
  prints them and names any pattern left unopened): `node scripts/qa/smoke.mjs --base http://127.0.0.1:<port> [--themes dark,light,sepia] [--mobile] [--only /a,/b] --out <dir>`
- What sticks out at 375 px: `node scripts/qa/phone_overflow.cjs <base> <out.json>` (routes in `scripts/qa/design_routes.cjs`)
- Screenshots: `node scripts/qa/shots.cjs <base> <out dir> /route@1440 /route@375`
- What a built entry pulls in: `python3 scripts/qa/chunkgraph.py <assets dir> '<entry regex>' [--dyn '<regex>']`
- Knowledge digest: `python3 scripts/kg/validate_kg.py --full`; mirrors: `python3 scripts/verify_mirror.py`

### 4.5 Working with parallel builders
One coordinator writes to git, releases and publishes; builders each own folders (§6) and follow
`docs/BUILD_BRIEF.md`. Give each builder: its folders, its QA port, its scratch folder (outside the repository), the
review sections that concern it (`docs/reviews/2026-12-05-design-review.md` §E1–E6), and the hand-back format. Fold
every hand-back into §11 and the tracker. Never let two builders own the same file; shared files (`src/App.tsx`,
`src/components/shell/nav.ts`, `src/components/ui.tsx`, `src/index.css`, `scripts/qa/smoke.mjs`) get one-line,
flagged changes only.

## 5. What is live now

**Release 16**, published 05:39:20 UTC, 7 Dec 2026 — Lovable deployment `460fa3fc`.
- v-atlas `2c35d11` ← app `hkht-dev/kcke_corpus@dc19e8b`, data pinned at `34d4c6e`.
- Release run (`scripts/ops/wait_and_release.sh` → `scripts/release/release.sh`): app dc19e8bf29ea, data 34d4c6ece2bb: data check every generator's data is up to date; links 1,405,300 references checked, none broken; fidelity letters: fidelity letters: PASS — 6,582 letter files, 6,582 texts compared word for word with the stage 3 files; 0 with a difference (0 places), 295 places where the page sets apart parts the file runs together (10.2 s); prose: fidelity prose: PASS — 402 prose chapter files, 786 texts compared word for word with the stage 3 files; 0 with a difference (0 places), 11 known source faults, 2 places where the page sets apart parts the file runs together (2.5 s); songs: fidelity songs: PASS — 1,566 song files, 23,816 texts compared word for word with the stage 3 files; 0 with a difference (0 places), 1 places where the page sets apart parts the file runs together (5.9 s); talks: fidelity talks: PASS — 3,854 talks, 13,212,027 words of the transcripts; 0 with a difference: 0 words missing, 0 added, 0 of another speaker under Śrīla Prabhupāda, 0 under a name that is not a person's, 0 marks shown under another name, 0 signs of mark-up; 8 reviewed exceptions (A12-05); 344,026 words of speaker marks shown as names, 3,266 repeated window words printed once, 92,173 words without a speaker mark (53 s); verses: fidelity verses: PASS — 20,301 verse files, 101,750 texts compared word for word with the stage 3 files; 0 with a difference (0 places), 19 known source faults (20.8 s); db rules 119 passed, 0 failed; smoke 132/132; looks 156/156 (light,sepia; desktop + phone); flows 289/289 (desktop, 12 skipped), 265/265 (mobile, 36 skipped); doclint: doclint: 1 statement(s) the repository contradicts in 21 documents (count 1); page test 132 addresses, behaviour tests 301 flows; server lock 188 passed, 0 failed; browser lock 76 passed, 0 failed — browser suite 69, without the pass cookie 7; flows behind the lock: 11/11 flows passed in 0m 32s → /tmp/claude-0/s/341990495187/scratchpad/r16/flows-locked/report.json; smoke behind the lock: 132/132 passed → /tmp/claude-0/s/341990495187/scratchpad/r16/smoke-locked/report.json; 29 min 20 s.
- From outside after publishing (`scripts/ops/verify_live.sh`): `x-deployment-id` matches; `x-robots-tag: noindex,
  nofollow`; session endpoint `{"ok":true,"enforced":true,"ready":true,"valid":false}`; 401 on `/index`,
  `/index/stage4`, `/kg`, stage 3 and stage 4 files, the search index and the meaning data; `/pagefind/pagefind.js`
  served (library code, by design). verify_live.sh: live and locked — noindex on every page; session endpoint enforced, ready, not valid; every data folder 401 without a pass; public head and install manifest say only 'Vāṇī Atlas' / 'A private library, by invitation.'. liveprobe.cjs (1440 and 375 px, signed out): only the sign-in page, 0 data requests, 0 errors. The link preview still shows the host's screenshot (O-03, the owner's).
- New in release 16: index-b's generator port, the last audit package: 52 talks take their standard titles back (the source title kept beside them); 58 talks get the right kind (walks, conversations, interviews, ceremonies, festivals, songs and kīrtanas); letters to several people link to each of them (MUKUNDA 28 people, NALINIKANTA 13, 51 new person pages); one spelling per person in the questions asked; people pages say whether a recipient is an office, a group or a document; the day, on-this-day, timeline and reading pages read small files of their own (time files, year files, citation stubs) instead of whole lists; the Data files page names those seven new file families; the source-errata list covers 127 files and 167 places; the knowledge pipeline document corrected in three places.
- Data: stage 3 32,705 files (source `b25a86038f61`); stage 4 50,933 files (source `4dae31fe7d87`); coverage: 31,095 of
  32,705 texts have their stage 4 file (95.1 %) — verses 20,301/20,301, talks 3,854/3,854, prose 402/402, letters
  6,538/6,582 (44 waiting upstream), songs 0/1,566 (none yet: planned upstream, §7 item 5).
- Source watched until 23:32 (watch stopped at the owner's request; the next session restarts it — §3 step 7). The
  source moved again at 04:43 on 6 Dec (`3026e50e`): 44 letter extractions in `data/stage4/kg_extracted_v10_letters`,
  exactly the 44 letters still without one; stage 3 unchanged. A sync is due (`scripts/ops/sync_source.sh`); the
  coordinator runs it with the data rebuild of release 15.
- Earlier releases: 1 (19:28), 2–4 (19:40, 19:55, 20:10), 5 (21:05, `53d3f562`), 6 (21:19, `ed184634`), 7 (22:21, `170caf69`), 8 (23:17, `28d0a658`), 9 (23:45, `bb8ce239`), 10 (23:58, `51c79dc5`), 11 (00:14, `c6866b03`), 12 (00:40, `ba527dbc`), 13 (01:01, `1adc8bcd`), 14 (01:58, `1e32b151`), 15 (03:48, `0534ccf4`).

## 6. Work in progress (from 04:34 UTC, 6 Dec): the audit build — one builder per package

**What is running.** The independent review (`docs/audit/`: 730 findings — 6 critical, 19 high, 243 medium, 318 low,
144 upgrade ideas — and a roadmap) was brought into this branch at 04:34 (fast-forward from the reviewer's branch
`claude/festive-meitner-5ifye5`, commit `c425ae2`; it changed nothing outside `docs/audit/`). Every finding is assigned
to exactly one of 41 work packages with files of its own (`docs/audit/fix/packages.json`, rules in
`scripts/audit/assign.py`), with one background builder per package. The builders follow
`docs/audit/fix/BUILDER_BRIEF.md`; they record each finding as they close it.

**How many at once.** The owner asked for up to 100 builders, everything in parallel. Since 05:53 all 41 packages
have a builder at the same time (one per package — more would collide on the same files): 20 started directly (a
session runs at most 20 subagents: the 21st start is refused — "Concurrent subagent limit reached … increase
CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS", a setting of the owner's Claude Code) and the other 21 inside 11 workflows of
the session (the Workflow tool; each workflow runs 2 builders, and workflows do not count against the limit of 20).
The machine (4 processors, 15 GB) carries it: 20 builders used 2.4 GB at 05:51.
**Who is at work, who waits, who has handed back** is in the register `docs/audit/fix/builders.json`
(`python3 scripts/audit/builders.py`) and in the last column of the package table in `docs/audit/fix/PROGRESS.md`,
which the save loop rewrites every ten minutes. A package marked "at work" in a session that has ended is simply
open: start a builder for it.

**Stopped once by a usage limit (05:36).** At 05:36 every builder stopped together: the model they ran on (Fable)
had reached its weekly usage limit (it resets 13 Dec, 01:00 UTC). Their edits were in the tree and saved (`22a5f58`,
the tree type-checked; 33 findings fixed, 4 partly). A stopped builder cannot be resumed on another model, so new
builders were started on Opus 5.5 (05:47–05:53), each told where its predecessor stopped (its last steps read from
its transcript, its status lines, `git diff 218e415 -- <its files>`). Every builder now keeps
`docs/audit/fix/handback/<package>.md` current as it works (done; in progress; left), so that the next builder —
after another limit, or in a new session — starts from the repository alone. The save loop reads the commit
attribution from a file, so a change of model needs no restart of it.
**The two loops of the coordinator** (run them while builders are at work): the save loop
`LOCK_DIR=<lock folder> TRAILER_FILE=<file with the attribution lines> bash scripts/audit/save_loop.sh 115` and the shared
type check `LOCK_DIR=<lock folder> bash scripts/ops/tsc_loop.sh 115`, both in the background. A background command of
a session is stopped after two hours (the save loop was, at 07:44): start both again when they end.

**Where it stands — always from the repository:**
`python3 scripts/audit/progress.py` (totals; writes `docs/audit/fix/PROGRESS.md`; `--print` prints only) ·
`python3 scripts/audit/builders.py` (the builders' register) ·
`python3 scripts/audit/slice.py --list` (open findings per package) · `docs/audit/fix/handback/<package>.md` (each
builder's closing report) · `docs/audit/fix/requests/` (what one builder needs from another).

**How to continue in a new session** (`docs/audit/fix/README.md` says the same): for every package that still has open
findings start one builder with its package name, a scratch folder and two ports of its own, the lock folder, and
"Read docs/audit/fix/BUILDER_BRIEF.md and docs/BUILD_BRIEF.md, then run python3 scripts/audit/slice.py <package>
--open". Save every ten minutes (`scripts/ops/savepoint.sh`); release when a batch has handed back (§4.2). Work that
was in progress when a session ended is in the tree as it stood at the last save: type-check first
(`npx tsc --noEmit -p .`), then let the package's new builder finish or revert the half-done change.

**Roadmap items given out with the packages:** U16 texts checked against the source at every release (`fidelity`,
`talks-text`); U12 tests on every push, U13 outside watch, back-ups and a way back, U17 a hand-over that proves itself
(`release-ops`); U14 speed budgets (`qa-smoke`); U2 step 1, item ids and the source sentence in the digest
(`kg-generator`, `kg-panel`); U4 one search for words and meaning (`search`, `sem`, after their findings).
**Not in this build, and why** (each is recorded with its reason: `docs/audit/fix/status/coordinator.jsonl`, shown
in `docs/audit/fix/PROGRESS.md` under "Roadmap items"): U1 (texts out of public reach) — the owner's decisions 1 and
10; U9a (roles) — decision 2 and a database change only the owner can apply; U15 (usage figures) — decisions 8 and
11 (its first part, the privacy sentence made true, is in the build); U2 steps 2–3 (reviewers' decisions, a
reviewers' queue) — the source team's ledger and decision 5; U7 (audio) — the owner settles where the recordings come
from; U5, U6, U8 — the parts that need nothing from outside are findings of this build, the rest waits for the source
pipeline, rights or an owner decision. **The next wave** (started 08:06, while the last findings close; two packages
with new folders of their own, added to `scripts/audit/assign.py`): `ask` — U3, an Ask page (`/ask`) that answers
only with passages of the texts and with the questions people put to him, never with a written answer; `plans` —
U9 parts 2–3, "continue where you stopped" on every device and reading plans (a database change, if one is needed,
as SQL for the owner under `docs/owner/`). U11 (the page's own title from the server, for members only) starts
when lock-server's second run has handed back (same folder; the lock-suite check first).

**Second runs (started, or due once their inputs exist)** — a package that handed back with work only possible later:
- *index-b, second run* (started 07:30): the generator changes the first index builders held back (titles, talk kinds,
  recipient lists, one name per person in the questions, talks-text's four `clean()` rules) and the small files for
  the time pages (A9c-08); private copy until the coordinator's "port window open" after release 15's data run.
- *timeplace-days, second run* (started 07:47): A12-05 on the day page (its talk card quoted the source's inferred
  speakers), the period page (A3a-24), the time pages reading the small files with a fallback (A9c-08).
- *timeplace-places, second run* (started 08:07): builds `?at=<date>` on journey pages itself (home-journeys-network
  handed back without it) and closes A3b-30 — one line in the stay panel of `PlacePage.tsx`; with it the two hand-written uppercase strings of
  `GlobePage.tsx` → `.label` (A9d-06, design-ui's note in `explore--design-ui--A9d-11.md`). The "Questions asked
  here" button (A3b-18) is built: talks-ui put it on the place page at 07:28 (`/qa?place=<slug>`).
- *docs-guides, second run* (started 08:02): `docs/SEM_NOTES.md` after sem's request, and `docs/KG_PIPELINE.md:50`
  (A10c-16) from `data/SOURCE_stage4.json` once release 15's data run is saved.
- *lock-server, second run* (started 07:50): an independent read-only security review of the first run's change
  (07:50) found no way through the server for data to reach a visitor without a pass; outside the server the data
  repository is public until the owner's decision 1. Its improvements: our own neutral link-preview picture on every
  address, not only `/` (the host injects its own otherwise); the order rule of the database files; a version salt in
  the edge-cache key so pre-redaction copies are not served; a warning for a too-short dedicated secret; loud
  headers on test-only SQL; the service worker's kept copies (request to shared-build). Both lock suites at the end.
- *docs-records, second run* (started 07:55): folds every hand-back into `docs/FEATURE_TRACKER.md` and
  `docs/STATUS_REPORT.md` (each figure checked against the code or the data), package by package as they hand back.
- *qa-flows, second run* (started 08:17): flows for the tracker rows still without one (A11-11: 76 of 108 covered) and
  the flaky `8.1-time`; new flows go into the tree only when they pass (every release runs every flow).
- *upstream, final run* (started 08:10; it looks again for new marks before it hands back): fold in every `upstream` mark made since 07:05 (talks-text's transcript
  faults, index-a's A10e-01 and A5a-34, the pastime figures of §6 of the report).

**After the audit build — the coordinator's list** (from the builders' hand-backs; tick off here):
> **Status, 7 Dec 2026, 06:45 UTC (third account):** items 1, 2 and 4–10 are done — released in 15 and 16, or in the
> tree for release 17. All 730 findings are closed (632 fixed, 0 partly, 36 need the owner, 14 upstream, 48 deferred;
> `python3 scripts/audit/progress.py --print`). Settled since this list was written: A9b-31 (`useModal(…, { back: false })`,
> the sing-along on it), A1b-08 (closed: the verse page's tap bands are 44 px; wrapping crumbs accepted), A1a-03 (`/read`
> laid out by the card's width, no shift), reduced motion (design-css: transitions off, not 0.01 ms), A11-11 (row 17.9
> names the 27 rows without a flow). **Left of this list:** item 3, the baselines on a quiet machine (§8 and
> `docs/STATUS_REPORT.md`).
1. Data: release 15's run (source sync to `3026e50e4` + every stale step) → `build_all.py --check` exit 0; kg-catalogs'
   checks (`asked_cols.py --check public/kg` → 0, `cat_index2.py --check public/kg`: only `years` differs; its scratch
   folder) and a look at /knowledge/asked, /knowledge/questions, /knowledge/stories, one concept page and
   /knowledge/review (kg-atlas: quotations only where the statement stands word for word in its text).
   Then letters-people's flow `audit-people-asked` (the person page reads `kg/asked/index.json → people`) and, if it
   passes, mark A5b-32 fixed; palette's check: ⌘K "dharmaksetre" reads the song's first line (after the search step).
2. At the release carrying `public/sw.js` (shared-build): both lock suites, and in a browser behind the mock login — no
   `vani-index`, `vani-corpus`, `vani-kg`, `vani-stage4`, `vani-search` cache after sign-out; a signed-out `/kg` or
   `/pagefind` request gets the server's 401, not a kept copy; the code caches hold no data address. Then
   `verify_live.sh` (it now checks lock-server's headers; once they pass, `EXPECT_HEADERS: "1"` in
   `.github/workflows/live-watch.yml`). A15-06: read `smoke-locked.log` of gate-client's first locktest run.
3. On a quiet machine (qa-smoke): rebuild the baselines — `design_rules.mjs --update`, `tsc_strict.mjs --update`,
   `a11y.mjs --update`, `budgets.mjs --write` — then release with `EXTRA_CHECKS="doclint design strict phone budgets
   a11y"`; `noUnusedLocals` in tsconfig (A11-14); axe-core as a dev dependency (A9b-30, A11-24 — coordinator's
   decision: yes, dev only). Firefox and WebKit cannot be installed for Playwright here (this machine's browser setup
   must not be changed): another machine, or the owner's.
4. Run the GitHub workflows "App checks" and "Live watch" once by hand (release-ops).
5. Records (a docs-records second run): tracker rows 4.2 (15,661 questions; "19 answers" → 0), 10.5 (robots), 13.1–13.6
   (songs: 9 index files, 916 stanzas with Śrīla Prabhupāda's translation), 15.2 ("63 talk segments (64 files with one
   stray copy)"), every other row a hand-back names; the status report; SEM_NOTES figures announced by sem.
6. Follow-ups between packages, still open at their hand-back: me-page — a "Songs" progress row and "Clear" for kept
   texts; shell-features — "Reset settings" on the error screen (A7b-08); letters-people — paragraph ids in letters
   (A13-24); design-ui — `useModal(…, { back: false })` (A9b-31); kg-atlas — `kg-atlas--songs--A9a-06.md`; search —
   the same address gives 176 results after typing and 97 after a reload (A11-10, flow 6.1 FLAKY) and `lang` on
   excerpts (A9b-19); qa-flows — why `8.1-time` is flaky; a flow for the 32 tracker rows without one (A11-11).
7. shared-text's and sync's follow-ups (hand-backs 08:13): the crumb `'/me'` → `to.me()` in
   `src/features/me/AdminAccessPage.tsx:69` (a gate file: gate-client, or the coordinator with both lock suites);
   shared-text's scratch check `routes_check.mjs` into `scripts/qa/` (A10a-19); framer-motion still
   loaded on every page by `Layout.tsx` (shell-header) and `highlights/SelectionToolbar.tsx` (highlights); sync's
   A8b-24 needs `hideKeys` blanked in pipeline's `RawJson.tsx` and the owner's word on the two accepted privacy
   cases (§8 item 14); search (handed back 08:25): remove `phoneKnown` "search" from `scripts/qa/design_routes.cjs`.
8. Coordinator's decision on talks-ui's A10b-02: the menu group "Listen & Letters" becomes "Talks & Letters" (short
   "Talks") — nothing on the site plays a recording (the talk page names the recording in the archive). Change
   `src/components/shell/nav.ts:33` (shell-header) and the flow `scripts/qa/flows/audit-design-css.mjs:52–53`
   (`/Listen/`) together, once shell-header and design-css have handed back; the owner may reverse it when the
   recordings come to the site (roadmap U7).
9. reader-verse's follow-ups (hand-back 08:29): **A1a-03** — `/read` still shifts by 0.04 at 768 px and 0.088 at
   375 px because the figure tiles in `Library.tsx` wrap once the figures load; give it to reader-books or design-ui
   (details: `docs/audit/fix/requests/reader-books--reader-verse--A1a-03.md`, follow-up). **A1b-08** — a breadcrumb
   trail that wraps on a phone leaves each row a 32–36 px tap band: accept, or ask design-ui for more row spacing.
   Close reader-books' **A1a-22** (the verse-page part is answered). For design-css: with reduced motion on,
   `src/index.css` still runs every transition for 0.01 ms, so code that measures right after a style change reads
   the old values. `scripts/qa/flows/audit-reader-verse.mjs` and 17 new `known.json` entries go in the next release.
10. kg-panel's follow-ups (hand-back 08:31; all 8 of its findings fixed): A9b-22 and A2a-05 closed by the coordinator.
    **A10a-10** stays partly: the embed frame's tab has no date — `src/features/embed/frame.tsx:87`
    `usePageTitle(label.replace(" — ", " · "))` → pass the date for talks and letters (shared-build never answered
    `requests/shared-build--pipeline--A10a-10.md`). **A9d-11 / A9d-06**: kg-panel's tiles and eyebrows are done; the
    other owners' parts remain. The small shift left on talk and letter pages comes from the right-column cards
    (talks-ui, letters-people). The release takes `scripts/qa/flows/audit-kg-panel.mjs` and the 14.8-panel change in
    `knowledge.mjs` (it reads the new `<Stat>` figures).

The builders of the wave before (wave 4, 22:20–01:02 on 5–6 Dec: meaning, time, perf, reader, knowledge,
talks-time-me, flows) are recorded in §11 (entries 22:20 to 00:45); the open ends they left are in §7.

## 7. What is not done, and what to do next

The full comparison with the feature list is `docs/STATUS_REPORT.md`. In short, in priority order:
1. ~~Finish the tasks of §6 and release them.~~ Done: every builder finished by 00:45 and its work is live (releases
   9–13). Their open ends are below (items 8–9) and in the tracker rows they name.
2. Search by meaning is built (release 11; in the menu; "Close in meaning" on verses and prose chapters, and on talks
   and letters since release 13). Next for it: a link from `/search`, the corpus map by meaning (data generated),
   meaning inside the main search (`docs/SEM_NOTES.md`).
3. Behaviour tests: done (a release stage since release 9; 49 flows in releases 11–14; in the tree of 06:59 on 6 Dec,
   189 over 69 rows, and the release runs them at phone width too by default — `FLOWS_MOBILE=0` skips). Next: flows
   for the rows still without one.
4. With the owner (§8): a second real reader approved on the live site; e-mail sign-in tried; a real phone; Safari
   and Firefox.
5. Songs have no knowledge layer yet and are not in the corpus atlas. Upstream it is planned: the song model is
   accepted and its stages 1–3 are built, the stage 4 prompt and corpus entry are not
   (`docs/KCKE_Vaishnava_Song_Source_Model_v1.md` in the source, read at `e08b4597e`). Also being prepared upstream
   (same reading): a corpus of pastimes and memoirs — intake done 5–6 Dec; by the source's intake report at `de5f924fa`
   (08:17 UTC on 6 Dec, §9) 16,564 chapter files in 108 books (83 `PDB_` + 25 `RTF_W`), its stage 3 builder's dry run
   makes 25,518 episodes (the earlier 19,106 files in 83 books, 19,816 episodes, are marked superseded there) — not yet
   in the source's `data/stage3`. When it arrives, the sync
   stops on the new top-level folder until it is listed in `KNOWN_FOLDERS` (`scripts/mirror_tool.py`; an owner's
   decision, by design), and the app needs pages for it. Human review of the knowledge items is specified upstream
   (`docs/KNOWLEDGE_VALIDATION_SYSTEM.md`: a named person decides, append-only ledger), starting with 3,569
   Bhagavad-gītā items (`docs/CORPUS_SCALE_VALIDATION_PLAN.md`: "proposed plan, not yet adopted"); once reviewed
   items arrive, the "pending review" label has to come from the data, item by item.
6. Per-page titles and previews on Lovable (the server sends one head for every address).
7. Data hygiene: the letter index names only the first recipient of a letter to several people (`toSlug`; a
   `toSlugs` field is asked of the index generator, finding A2b-04) — the people network and the person pages count
   every recipient, the letters list and its recipient filter do not yet; 50 letters have no date in the source (10
   more are dated by year or month only and are shown under that year); "restore access" clears the block reason.
   (Done: talks dated by month or year read "day not recorded" / "year only"; a second file of a recording says "Same
   recording as …" and the talks list hides it behind "Show duplicate recordings".)
8. Speed and touch targets left by the speed builder (00:20): phone layouts for the time lens year grid and the song
   toolbar; 44 px `.chip` on phones (as the breadcrumbs do it) and the embed configurator's chips; per-year counts in
   `stats.json` that count each recording once (then the lens needs no talk list); a Devanagari-only font subset
   (own `@font-face` rules); framer-motion out of the main chunk (≈ 173 KiB raw); the sign-in-only Supabase client
   (owner decision, gate files).
9. Layout left by the talks builder (00:45): `/qa` at 1440 px still moves while its year files arrive one by one
   (0.27–0.70); the same full-height placeholder for the network, time-and-place, journeys, explore and My Atlas
   pages; a sized placeholder for the Embed button in `src/components/Guarded.tsx`; small per-item summaries in the
   data so talk and letter pages need not wait for the 1–2 MB indexes (they wait up to 1.5 s today).
10. Reviewing behind the lock (offered to the owner between 01:26 and 01:41, 6 Dec; awaiting an answer): (a) run the smoke test and the
   behaviour tests signed in, through the locked app, in every release (mock users from
   `scripts/release/mock_login_backend.mjs`; about 45 minutes of work); (b) `docs/LIVE_CHECKLIST.md`, a walkthrough
   the owner or an approved reader can follow on the live site. An independent review in another account can only
   check the locked door from outside; behind it, use the locked app locally with mock users or a reader account on
   the owner's own computer — never share an account or a pass with a session.

## 8. Decisions waiting for the owner

The tracker's "Open decisions" section has the details; the short list:
1. **A real content lock**: make `hkht-dev/kcke_corpus` private again and add a read-only `GITHUB_DATA_TOKEN` in
   Lovable — today every file can be read on GitHub whatever the site does. It would also hide the working details a
   public repository shows (finding A8b-16): the Lovable project id in §2 (a new session needs it to publish), the
   session link in every commit message, two stray screenshots in old history (never rewritten: CLAUDE.md rule 5).
   **Step by step for the owner, with the other lock steps the audit build prepared** (apply the database update
   `docs/owner/0005_lock_rules.sql` through Lovable — tested 100/100 by `supabase/tests/test_rules.sh`; how long
   unanswered access requests are kept; protecting the e-mail sign-in form; a look at the link-preview picture; two
   settings only the host can change): `docs/OWNER_STEPS_LOCK_SERVER.md`.
2. Further administrators and the first readers to approve (also proves the waiting/approval flow live).
3. Google only, or e-mail sign-in links as well (e-mail not yet tried with a real account).
4. The scheduled GitHub sync: the secret `SOURCE_REPO_TOKEN` (read access to the source), the branch it commits to
   (scheduled runs commit to the default branch, today the working branch, beside the savepoints), and the repository
   variable `SYNC_SCHEDULE=on` to switch the schedule on (off by default since 6 Dec: while the repository is public
   every run publishes what arrived). Until then: run it by hand (Actions → "Sync corpus" → Run workflow) or use
   `scripts/ops/sync_source.sh`.
5. May approved readers see the AI-extracted layer as it is, labelled "pending review"?
6. Song translations are "translator unnamed, reference only" in the data: show with that label, or hide?
7. Embeds, link previews, search-engine pages: on hold because of the lock — drop, or allow a small public surface?
8. ~~What the sign-in page shows everyone~~ — **decided by the owner (6 Dec): nothing about the inside** (release 14,
   §1 item 9). Still open: Lovable's badge (since release 14 it covers the e-mail button only on short phones — 15 px at 360×640, clear at 375×667, 390×844 and 412×915; removable only by a paid
   plan), Lovable's visitor statistics script.
9. A custom domain. 10. Long-term data hosting (6 GB on GitHub; a bucket/CDN?). 11. Lovable plan (free today).
12. **Notes beside texts whose source file is faulty** — decided by the coordinator on 6 Dec (the owner asked for
    decisions to be taken), reversible: where the source file of a verse or chapter is known to be wrong (a purport run
    into the translation, scanning errors such as "FormerIy", garbled Sanskrit in *Beyond Birth and Death* ch. 1), the
    page sets one quiet sentence labelled "Source file:" beside the text; the text itself is never changed. 61 notes,
    reviewed list `scripts/overrides/source_errata.json`, report for the source team `docs/UPSTREAM_REPORT.md`. To
    switch them off: give every entry an empty `note` and rebuild the index. Owner: send the report to the source team
    (its §6.1, e-mail addresses in 378 files, is the urgent part).
13. **Letters and the people named in them** (findings A8b-08, A10b-24, A2b-37; draft, nothing decided): which letters
    are shown; whether a letter page may show where the letter was sent — the proposal is the town and country only,
    never the street (letters were written to people, some still living; nothing of the address is shown or written
    today, and the plan for the place pages and the globe waits on this); whether former legal names in brackets stay, a standing notice on /letters and /people (inside the lock), whether the
    source's "requires senior review" mark is shown, how machine-extracted statements about named persons are treated
    (with 5), and how a person asks for a correction or removal — the channel is the owner's and is never written into
    the repository. Facts and options: `docs/LETTERS_AND_PEOPLE.md`.
14. **What the sync's privacy check accepts** (finding A8b-24; set by the audit build, 6 Dec, to be confirmed):
    `scripts/privacy_allow.json` accepts two known cases in stage 4 — the e-mail address in
    `source_record.input_file_trace.input_file_supplied_by` (the raw viewer withholds it) and the local Windows user
    folder in `extraction_metadata.extraction_cli_version`. A new value at either place, or personal data anywhere
    else, stops the unattended sync until a person looks. Confirm, or ask the source team to remove both (A8b-03,
    `docs/UPSTREAM_REPORT.md`).
15. **A morning note by e-mail for approved readers** ("on this day", finding A3b-31): it would need a server
    function behind the lock, the readers' e-mail addresses kept for it, and a mail service whose key the owner adds in
    Lovable. Not built until the owner wants it. (A share card for a day is not built: a link preview says nothing
    about the inside — the owner's decision of 6 Dec.)
16. **A test runner and a lint step** (findings A11-07, A11-22): unit tests for the pure functions and a lint rule for
    React hooks need new development dependencies (a test runner, ESLint); `package.json` has neither. Add them?
17. **Back-ups** (roadmap U13): the database (approvals, the readers' own data) lives in Lovable Cloud; whether and how
    it is backed up cannot be seen from here. The app and the data are in git (both repositories), and from the next
    release on each release is recorded in `releases/<n>.json`.
18. **The corpus of pastimes and memoirs being prepared upstream** (findings A10e-17, A10e-06): books about Śrīla
    Prabhupāda by other authors, many in copyright (16,564 chapter files in 108 books at the source's `de5f924fa`;
    permission is recorded for 83 of them: 48 "yes", 30 "no", 5 interviews).
    Whether approved readers may see them at all, and which books. Until then nothing of it can arrive unseen: the sync
    stops on a new top folder until it is listed (`KNOWN_FOLDERS`, `scripts/mirror_tool.py`), and the index takes only
    the five folders it knows and holds back any other, with a warning. If yes: a separate collection, clearly labelled
    as devotees' memories; words they attribute to Śrīla Prabhupāda are never shown as his quotation.
19. **Human review of the knowledge layer** (findings A5a-28, A10e-02; with decision 5): (a) who may approve merging
    concept records that name the same person, place or idea (today "Kṛṣṇa" is several points): the reviewed table
    `scripts/overrides/concept_merges.json` holds two proposals that nobody has approved; the named person fills
    `approved` (name, date) per group, and the next build merges them. (b) How the source team's review record comes in:
    its decisions (`data/stage8/review_decisions.csv`, 227 rows, and the devotee-review item map) lie outside the two
    mirrored folders — a third read-only mirror of those two files, or a small export under `data/stage4`, agreed with
    the source team. Until then the review page says that no review is shown here yet.
20. **Song authors that may be one person** (finding A7a-17): six pairs of author names in the songbooks may name the
    same person, and some names are written without diacritics. Who checks and decides (the songs builder's list:
    `docs/audit/fix/handback/songs.md`); the app shows the names as the source writes them until then.
21. **Three build questions** (shared-build): may build options be added to Lovable's own `vite.config.ts`
    (A15-01 — measure first: chunk groups made this repository's build worse); may the service worker keep search-index
    files it fetched with only the pass cookie, on the locked site (A9c-21); and decision 7 (may any embed be public).
22. **The theme on a first visit** (finding A9a-04, shared-text): should a reader's first visit follow the device's
    light or dark setting, or open dark as now? Until you say otherwise it stays dark; the three changes for "follow
    the device" are in shared-text's status line (`docs/audit/fix/status/shared-text.jsonl`).
23. **"Listen & Letters" → "Talks & Letters"** (finding A10b-02, talks-ui): decided by the coordinator, since
    nothing on the site plays a recording (§6, list item 8). Say if you prefer to keep "Listen".
24. **From gate-client and highlights** (hand-backs 08:25): who runs the site, and one contact address to publish
    for readers (A8b-07, A8b-27); optionally apply `docs/audit/fix/owner/gate-client--A14-22.sql` (A14-22); applying
    `docs/owner/0005_lock_rules.sql` switches on withdraw / delete / remove with no further release; the credit
    wording on song share cards (highlights).
25. **One branch** (7 Dec, the owner asked to keep one branch): GitHub → Settings → General → Default branch → `claude/compassionate-bohr-3mtvzb` (a session may not change repository settings). After that and the next release, the coordinator deletes `claude/kind-dirac-nvp8a3`, `claude/sleepy-bell-pi9hjz` and `claude/festive-meitner-5ifye5` (all wholly contained in the one branch), or the owner does it on GitHub's Branches page.
26. **New kinds of content upstream** (7 Dec): the source repository added `data/pastimes` (16,673 files, 108 books) and a songs source layer, outside `data/stage3` and `data/stage4`; nothing is mirrored until the owner decides to take them in (then `KNOWN_FOLDERS` in `scripts/mirror_tool.py` and a new mirror, §4.3).

## 9. Known faults and traps

- The sign-in page and the public page head must say nothing about what is inside (§1 item 9): no figures,
  description or feature list in `src/features/me/Landing.tsx`, `lovable/overlay/src/routes/__root.tsx` and
  `index.tsx`, `index.html`, `public/manifest.webmanifest`. The link-preview pictures in `public/og/` name the books:
  `lovable/apply_overlay.mjs` does not copy them to the published site (release 14 removed the earlier copies). The
  preview picture of the live address is Lovable's own screenshot of the sign-in page (not under our control; it
  follows the page).
- Search by meaning's data (`sem`): the sync workflow installs its Python packages (the pinned versions of
  `docs/SEM_NOTES.md` §3.1), so a sync on GitHub rebuilds it with the rest and then checks that it is current
  (`scripts/sem/validate_sem.py --current`). On a machine without numpy, scipy, gensim, scikit-learn, umap-learn and
  snowballstemmer, `sem` is "skipped — still stale" (the generator exits 3, `scripts/build_all.py` records nothing and
  `--check` keeps it stale): install them, then `python3 scripts/build_all.py --only sem` (≈ 3 min on a calm machine).
  The word vectors are kept in `scripts/sem/model/` and reused; it trains anew (≈ 8 min, peak 3.1 GB) only with
  `--retrain`, when the kept files are missing or damaged, or when they no longer cover the texts (`docs/SEM_NOTES.md`
  §3). Editing `scripts/sem/build_sem.py` changes build_all's key: run `python3 scripts/build_all.py --mark sem` after an
  edit that does not change the output, or the next build rebuilds it and moves the data pin. The generator writes `public/index/sem.tmp/` and renames it when complete: it is git-ignored since 00:10 (a save
  caught it once, `0e83391`; nothing reads it).
- First search: fixed, live since release 9 (first results ≈ 0.6–0.9 s on a calm machine; `?kind=` links 0.8–1.4 s; it was 3–5 s).
- The sign-in page: since release 8 it no longer downloads the application (38 scripts, 238 KiB gzip on Lovable;
  measured from outside after release 10: 39 scripts ≈ 249 KiB with Lovable's own 12 KiB script); its
  7 font files (343 KiB) and the full Supabase client (≈ 57 KiB) are what is left (the latter is a gate-file decision).
- After a publish, files of the previous deployment answer 404; an open tab reloads itself once (`src/features/shell/stale.ts`).
- Lovable's free-plan badge covered part of "Email me a sign-in link" on a phone's first screen; since release 14 it covers the e-mail button only on short phones — 15 px at 360×640, clear at 375×667, 390×844 and 412×915 (the sign-in card moved up). Do not hide it with CSS
  (owner decision 8/11).
- The Lovable database tool is rate-limited on the free plan; no design may depend on running SQL often.
- Lovable does not use this repository's `index.html`, `src/main.tsx` or `vite.config.ts`; the overlay
  (`lovable/overlay/src/routes/__root.tsx`, `src/vani/*`) does that work there.
- Any change under `public/index/` (even `build_state.json`) moves the data pin at the next release (cold edge cache).
- Machine limits: four cores shared by all builders; `vite dev` watchers hit file limits — always test production builds.
- Never run two coordinators (two writers to git, two releases) at once.
- **GitHub runs this repository's workflows** — the default branch is the working branch, so scheduled ones fire too.
  "Verify stage-3 mirror" runs on every push, "Verify stage-4 mirror" on pushes that touch `data/`; "App checks"
  (`.github/workflows/app-checks.yml`) when a save carries a new `releases/<n>.json`, or by hand; "Live watch" every two
  hours (§4.2 step 3; step 4's signed-out browser once a day); "Sync corpus" by hand only until the owner switches the schedule on (§8 item
  4 — its one scheduled run, 00:12 on 6 Dec, failed for want of `SOURCE_REPO_TOKEN`). The results stay on GitHub
  (`gh run list -R hkht-dev/kcke_corpus`): look after a push that touched `data/` and after each release.
- The catch-all route in `src/App.tsx` puts the whole path into `useParams()["*"]` for pages under it. A page that
  reads `"*"` gets the wrong value; `/source` broke this way (fixed 23:05: it reads its path from the address).
- Never copy or move anything onto `/dev/null`: at 22:41 a builder's stray `cp -r … /dev/null` replaced the device
  with a symbolic link and every command that redirects to `/dev/null` failed for about two minutes. If that happens
  again, `stat -c '%F %t:%T %a' /dev/null` must show `character special file 1:3 666`. The repair left an empty
  `/rolldown/bin/cli.mjs` outside the repositories (harmless; the container is temporary; removal was declined for
  the builder and left to the owner).

## 10. Map of the documents

| Document | For |
|---|---|
| `CLAUDE.md` | rules for every session (auto-loaded by Claude Code) |
| `docs/FEATURE_TRACKER.md` | every feature: status, where it lives, how it was verified, further improvements |
| `docs/STATUS_REPORT.md` | done / partly / not built / on hold, and what can be done next |
| `docs/BUILD_BRIEF.md`, `docs/DESIGN_RULES.md`, `docs/reviews/2026-12-05-design-review.md` | how builders work; binding design rules; the design review (findings by owner) |
| `docs/RELEASING.md`, `docs/LOVABLE_DEPLOY.md` | making a release; how the Lovable side fits |
| `docs/LOVABLE_SUPABASE.md` | the lock: sign-in, approval, administrators, settings, the server lock, what is stored about a person |
| `docs/DATA_PIPELINE.md`, `docs/INDEX_NOTES.md` | syncing the mirrors; what the indexes contain |
| `docs/STAGE4_LINKS.md`, `docs/KG_PIPELINE.md` | stage 3 ↔ stage 4 links and coverage; the knowledge digest |
| `docs/SEARCH_NOTES.md`, `docs/SEO.md` | full-text search; previews and search engines (only for an open build) |
| `docs/SEM_NOTES.md` | search by meaning: the data, its generator, the packages it needs and how to rebuild it |
| `docs/AUDIT_PROMPT.md` | the prompt for an independent end-to-end review in another account or session (read-only; ten parallel reviewers; gap matrix, connection map, defects, roadmap for later stages) — written 23:50 at the owner's request |
| `docs/UPSTREAM_REPORT.md` | what the source repository's maintainers are asked to correct, for the owner to pass on (written by the audit build, 6 Dec) |
| `docs/LETTERS_AND_PEOPLE.md` | letters and the people named in them: what the site holds, and the draft policy awaiting the owner (draft, nothing decided; §8 item 12) |

## 11. Session log (append-only; newest last)

- **5 Dec 2026, ≈17:45–18:10** — Lovable project created; stage 3 mirrored and verified; first builders started
  (about twenty in parallel: reader, talks, letters, time and place, explore, language, search, provenance, me,
  journeys, network, highlights, embed, shell, songs, knowledge, data pipeline, SEO).
- **18:40** — Owner: the whole site must be locked; only approved readers. Access gate, administrators' page and
  server-side lock built; `kcke_corpus` made public by the owner.
- **19:28** — First publish with the lock on (`vani-atlas.lovable.app`). 19:34 the owner signed in with Google and
  became the administrator. Releases 2–4 at 19:40, 19:55, 20:10 (releases now built from a pushed commit and pinned to
  one data commit; checks from outside possible after the owner allowed the host at 19:56).
- **19:41–21:09** — Stage 4 mirror grew to 50,889 then 50,933 files (44 new letters at 21:08); coverage and digest
  rebuilt and validated each time.
- **19:57** — Third wave: reader, talks, time/place, shell, knowledge integrator, auditor, design critic; 21:00 design
  review adopted as `docs/DESIGN_RULES.md`; 21:03–21:27 more builders (Question atlas, coverage pages, My Atlas,
  tooling, tracker, search by meaning).
- **21:05** — Release 5 (deployment `53d3f562`). **21:19** — Release 6 (deployment `ed184634`; Bengali script font,
  44 newly extracted letters, shared design classes).
- **21:43–21:47** — All builders stopped on a model usage limit; work saved. 22:13 tree fixed (My Atlas charts),
  pushed `df4022b`.
- **22:15–22:40** — Model switched; this hand-over file, `CLAUDE.md`, the current builder brief, ops scripts and QA
  probes moved into the repository. In-repository release script rehearsed (`PUSH=0`, all stages passed) and then
  used for **release 7** (v-atlas `1698cd3` from `b673c69`, data `d126d23`; deployment `170caf69`, live 22:21:42;
  Question atlas wired into the Knowledge menu and smoke test). Six builders restarted (§6).
- **22:45** — `docs/FEATURE_TRACKER.md` brought to 22:40 (new rows 14.10, 14.11, 17.7, 17.8); `docs/STATUS_REPORT.md`
  written (original list: 49 ideas — 45 built, 1 being built, 3 on hold for the lock). Seventh builder: behaviour tests.
- **23:05–23:17** — Reader builder finished (review §E2; its open findings routed to the owning builders; a stray copy
  onto `/dev/null` at 22:41 broke shell redirects for two minutes, repaired — §9). Time builder finished (Themes over
  time; Question atlas checked against the data). **Release 8** (v-atlas `c50cd76` from `f3d2c00`, data `d126d23`;
  smoke 76/76, locks 56/56 and 42/42; deployment `28d0a658`, live 23:17:02; checked from outside). Records: §5, §6, §9,
  tracker rows 1.1–1.6, 2.3, 5.1–5.2, 8.5, 9.1–9.4, 11.3, 11.8, 12.6, 14.10, 14.11; status report.
- **23:37–23:46** — Talks / time and place / My Atlas builder finished (23:37); knowledge and coverage builder finished
  (23:41). Behaviour tests wired into the release (trial run 23:35–23:39: all stages, flows 48/48) and used for the
  first time in **release 9** (v-atlas `3ca660d` from `cb5f7f6`, data `d126d23`; smoke 76/76, flows 48/48, locks 56/56
  and 42/42; deployment `bb8ce239`, live 23:45; checked from outside). Talks builder resumed at 23:43 for two
  load-time layout shifts on phones (≈ 45 min). Owner's instruction at 23:30: let the builders complete, release each
  result, stop the source watch (done 23:32; next session restarts it).
- **23:47–23:59** — **Release 10** (v-atlas `56829aa` from `31d5f82`, data `d126d23`; smoke 81/81, flows 48/48, locks 56/56 and 42/42; deployment `51c79dc5`, live 23:58; checked from outside: live and locked, signed-out browser 0 data requests, 0 errors). First try 23:51 stopped at the smoke test (`/meaning` tested before its data existed; fixed in `scripts/qa/smoke.mjs`). **Correction to the records:** the speed builder's sign-in page change went live, in progress, with release 8 and its search, font and touch-area changes with release 9 (savepoints commit work in progress), so the outside page weight is the same in releases 9 and 10. Meaning builder 23:56: `public/index/sem` (286 files, 23.5 MB) written and validated by its generator; savepoint `0e83391` (23:56) caught the generator's temporary folder `public/index/sem.tmp/` (280 files) mid-run — the next save records its removal and the new folder; no release points at `0e83391` (release 10's data pin `d126d23` is older). Audit prompt for an independent review in another account: `docs/AUDIT_PROMPT.md`.
- **00:05–00:15** — Meaning builder handed back (00:10; tracker 6.4: top-10 recall 38.6 vs 36.8 for word search, thoughts in other words 21.3 vs 18.5; letters better served by word search, and the page says so). Coordinator: menu entry (Explore; the Search tab on phones), "Close in meaning" mounted on verse pages and prose chapters (talks and letters after the talks builder's fix), `public/index/sem.tmp/` git-ignored. **Release 11** (v-atlas `e901cfc` from `4274632`, data `f35218a`; smoke 82/82, flows 49/49, locks 56/56 and 42/42, first try, 3 min 22 s; deployment `c6866b03`, live 00:14; checked from outside: live and locked, signed-out browser 0 data requests, 0 errors). Release build looked at by the coordinator: `/meaning` at 375 px (the Search tab marked), the rail on BG 2.14 and on a prose chapter at 1440 and 375 px, 0 console errors.
- **00:20–00:41** — Speed builder handed back step (b) at 00:20 (two hours early; tracker 3.2, 10.2, 11.3, 11.8, 13.2, 13.3; its R12 leftovers in §7 item 8). **Release 12** (v-atlas `ea28535` from `2a5b449`, data `f35218a`; smoke 82/82, flows 49/49, locks 56/56 and 42/42, first try, 3 min 16 s; deployment `ba527dbc`, live 00:40; checked from outside: live and locked, signed-out browser 0 data requests, 0 errors). Stale 🔨 marks cleared on rows 5.3, 10.2, 11.2, 11.4 and 13.5 (their builders had finished). Running now: only the talks builder (layout shifts while talks and letters load on phones).
- **00:45–01:02** — Talks builder handed back (00:45; its layout fix was already in release 12: every talk and letter measured 0.000 at 375 and 1440 px — tracker 11.5, 11.6; open ends in §7 item 9). Coordinator mounted "Close in meaning" on talks and letters and measured layout shift with it (≤ 0.0008 on eleven pages, both widths). **Release 13** (v-atlas `ed32a2c` from `4c3f0eb`, data `f35218a`; smoke 82/82, flows 49/49, locks 56/56 and 42/42, first try, 3 min 14 s; deployment `1adc8bcd`, live 01:01; checked from outside: live and locked; the meaning data answers 401 without a pass — now part of `scripts/ops/verify_live.sh`). **Every builder of this wave has finished; nothing is running.**
- **01:26–02:05** — 01:26: the owner relayed the independent review's status (live site signed out: locked, 20 data paths 401; on its copy smoke 491/492, flows 47/49) and asked how to review behind the lock; answered with three ways — the locked app run locally with mock users (`scripts/release/locktest.sh`, `mock_login_backend.mjs`), an owner walkthrough checklist, an automated run on the owner's computer with a reader account — and offered signed-in smoke/flows in every release plus `docs/LIVE_CHECKLIST.md` (awaiting the owner; §7 item 10). 01:41: the owner asked that the sign-in page give no insight into what is inside (§1 item 9). Coordinator: `Landing.tsx` (gate file), the overlay's `__root.tsx` and `index.tsx`, `index.html`, `public/manifest.webmanifest`, `lovable/apply_overlay.mjs` (skips `public/og/`); checked locally at 1440, 820 and 390 px. **Release 14** (v-atlas `4c23cd2` from `58fbba3`, data `f35218a`; smoke 82/82, flows 49/49, locks 56/56 and 42/42, first try, 4 min 06 s; deployment `1e32b151`, live 01:58:43; checked from outside: live and locked, signed-out browser 0 data requests, 0 errors, no old wording; head, preview tags, manifest and `/og/` checked by hand). Records: CLAUDE.md rule 3; §1 item 9, §5, §6, §7 items 7 and 10, §8 item 8, §9; tracker 16.2, 12.6, open decision 8; status report §1, §6.
- **04:22–04:34** — The owner asked for everything in the independent review to be built at once, with up to 100 background builders, and for the hand-over to stay current (§1 item 10). Coordinator: brought `docs/audit/` into the branch (fast-forward to `c425ae2`); wrote `scripts/audit/{assign,slice,mark,progress}.py`, `docs/audit/fix/{README,BUILDER_BRIEF}.md`, `scripts/ops/with_data_lock.sh` (a generator run holds the save lock, so a save never catches data half written); `scripts/qa/flows.mjs` now picks up `scripts/qa/flows/audit-*.mjs` by name. 730 findings → 41 packages (`docs/audit/fix/packages.json`). Builders started at 04:34: §6.
- **04:47–05:36** — 20 builders at work, saves every ten minutes (`2637166` … `22a5f58`); by 05:36: 33 findings fixed, 4
  partly; 39 request files between packages.
- **05:36** — Every builder stopped together on the weekly usage limit of the model they ran on (Fable; resets 13 Dec,
  01:00 UTC). Their edits were saved (`22a5f58`); the tree type-checked. Owner: continue with the current model (Opus
  5.5) and release each batch as builders finish; then: "running everything parallelly with up to 100 agents".
- **05:43–05:54** — Coordinator: reviewed what the stopped builders had changed since `218e415` (nothing touched the
  lock, the gate files, the server, the database or the mirrors; no secret, e-mail address or outside host added;
  generated data rewritten by three builders — search index 05:23–05:24, meaning data 05:18–05:24, songs index 05:09 —
  each to be validated by its builder before any release). A stopped builder cannot be resumed on another model:
  20 new builders on Opus 5.5, each told where its predecessor stopped; the other 21 packages started at the same time
  in 11 workflows. All 41 packages at work from 05:53 (§6). Save loop: attribution read from a file; type-check loop
  restarted for four hours.
- **05:54–07:20** — Builders at work (38 of 41 at 07:20; handed back: fidelity, upstream, index-b). index-a made
  the real index run at 06:58 (`8bf2a62`). Save at 07:10 (`1e540a2`): 343 findings fixed, 79 partly. Coordinator: owner
  decision 13 added (§8: may a letter page show where it was sent, town and country only); requests left by index-b
  sent on to letters-people (A12-12) and home-journeys-network (A10c-13); the knowledge, meaning and search builders
  told that the coordinator brings all stale data up to date once (`scripts/build_all.py`) after the generator
  builders hand back. Release 15 (the first audit batch) is prepared: the four text-fidelity checks pass on the tree
  (verses, letters, songs; prose after nine reviewed source faults — the next chapter's heading at the end of BBD_CH01–04
  and EKC_CH01–05, UPSTREAM_REPORT §6.4 — were listed in `scripts/qa/fidelity/known.json`); the links check fails
  only because `public/kg` predates the new index (111 links in `kg/asked` to speaker labels the index no longer lists
  as people) — the knowledge rebuild clears it, then the release runs.
- **07:20–07:30** — Handed back: timeplace-days (20 fixed, 3 partly, 2 deferred), index-a (7 fixed, 4 partly,
  2 upstream, 2 deferred), lock-server (4 fixed, 6 partly, 10 needs-owner, 6 deferred — the server lock now fails
  closed; server suite 162/162; owner's steps `docs/OWNER_STEPS_LOCK_SERVER.md`, linked from §8 item 1), pipeline (16
  fixed, 5 partly, 2 upstream, 1 deferred), language (all 10 fixed). Their follow-ups went to the owning packages as
  request files (`docs/audit/fix/requests/*--coordinator--*`); owner decisions 15 (morning note, A3b-31) and 18 (the
  pastimes corpus, A10e-17) added to §8. An independent security review of the lock-server change (read only) is
  running before release 15. Second wave started: **index-b, second run** (the generator changes the first index
  builders left for the next index run — titles, talk kinds, recipient lists, one name per person in the questions,
  the talk-text line-break repair — and the new small files for the time pages, A9c-08); it works on a private copy
  and ports into `scripts/build_index.py` only after the coordinator's data run for release 15 ("port window open").
  The index is stale again (reader-verse's A1a-05/A10b-29 in the generator since 07:20, no real run): release 15
  needs the full `build_all.py` run.
- **07:40** — **Correction to the records** (docs-records, finding A10d-14): most of the speed builder's step (b)
  went live with **release 11**, not 12 — a savepoint had committed its work in progress: the lighter home page (626 →
  29 KiB of data at first load), the songs pages on the shared parts, the 44 px tabs and most of the time-lens work.
  Release 12 brought the layout-shift fix and the rest of the time lens. (Checked in the Lovable clone:
  `56829aa..e901cfc` and `e901cfc..ea28535`.) The tracker and the status report were corrected by docs-records; §6
  no longer carries the old wave's table (its facts are in this log, 22:20–01:02).
- **07:41–08:09** — Handed back: kg-catalogs 07:41, talks-text 07:45, kg-generator 07:48, me-data, release-ops and
  songs 07:53, docs-guides, qa-flows, qa-smoke and shared-build 07:54, kg-atlas 07:56, reader-books and sem 07:59,
  design-ui and me-page 08:01, talks-ui 08:02, palette 08:05, home-journeys-network 08:06 — 25 of 41 packages (the
  register: `python3 scripts/audit/builders.py`). Release 15's data run took the repository lock at 07:48: the source
  sync mirrored the source's 44 new letter extractions (stage 4 now 50,977 files, source `3026e50e4`, verified
  byte-identical; the privacy check found only the case already accepted — a local path in
  `extraction_metadata.extraction_cli_version`, the same single value as in 7,727 earlier files), then every stale
  step but search and sem (index, songs, graph and coverage from 08:03, the knowledge layer from 08:07); search and
  sem follow (both builders say their generators are final). Second runs started: docs-guides 08:02 (SEM_NOTES,
  KG_PIPELINE line 50), timeplace-places 08:07 (`?at=` on journey pages, A3b-30). **The next wave started at 08:06:**
  `ask` (U3) and `plans` (U9 parts 2–3), two new packages in `scripts/audit/assign.py` (§6). Coordinator's decision on
  talks-ui's A10b-02: the menu group "Listen & Letters" becomes "Talks & Letters" (§6, list item 7). The save loop
  was paused at 08:08 so that the data run is saved first, as a commit of its own.
- **08:09–08:22** — Release 15's data run part 1 saved (`fa88b43`: source `3026e50e4`, stage 4 = 50,977 files; index,
  graph, coverage, knowledge layer rebuilt; links 1,405,238 references, none broken); part 2 (search, sem) running.
  Handed back: explore, letters-people, shared-text, sync. Started: qa-flows second run, upstream final run. **The
  first account's credits ran low:** `docs/handover/` written (README: how to continue in another account, with the
  first prompt; STATE: every package); `scripts/ops/save_code_only.sh` and `save_data_only.sh` added; a chain that
  needs no model saves part 2's data and runs release 15 (its log, auto_r15.log, was never committed: `*.log` is ignored).
- **08:43–08:55** — **Second account's session started** (the first ran out of credits at about 08:25). Its branch is
  `claude/sleepy-bell-pi9hjz` (the session may push only there): created at the tip of `claude/kind-dirac-nvp8a3`
  (`d280356`) and pushed; work continues there, merged from the old branch, never forced (§2). The auto chain's log
  auto_r15.log never reached the repository (`*.log` is in `.gitignore`) and v-atlas `main` was still
  at release 14 (`4c23cd2`): the chain's release run did not finish before the machine ended. Set up per §3 (clones,
  `npm ci`, `bun install`, sem's Python packages, lock folder, trailer file); the tree type-checks (0 errors); the
  14.5-catalogues fix is in (qa-flows, 08:28). Release 15 run again from this session; builders restarted for every
  package STATE.md marks at work.
- **08:55–09:39** — Second account's session, audit build continued. Restarted 14 builders (the 13 STATE.md marked at
  work + docs-guides' second run) and, as they handed back, a follow-up wave of 11 packages with open requests
  (highlights, home-journeys-network, palette, design-ui, reader-books, search, letters-people, me-page, shared-text,
  shared-build, talks-ui), then palette (axe faults) and gate-client (gate files, both lock suites) — 20 at once at the
  peak. Handed back since 08:50: docs-guides, provenance, timeplace-places, shell-features, shell-header, upstream,
  docs-records, me-page, palette (twice), highlights, ask (U3: `/ask`, answers only with passages of his books, talks
  and letters and questions put to him; nothing generated; the question is never stored), plans (U9 2–3: `/plans`,
  continue where you stopped on every device and reading plans, no database change), lock-server (second run: server
  188/188, db 119/119, browser 67/67 + 7/7), timeplace-days, qa-flows (8.1-time steadied; 10.3-axe; 16.6-quiet; flows
  cover 80 of 108 rows), shared-build (offline helper keeps no data after sign-out — four gaps closed), design-ui,
  home-journeys-network, shared-text, design-css, reader-books, letters-people, gate-client (sign-out tells the
  offline helper to lock; SVG watermark on the sign-in page; server 188/188, browser 69/69 + 7/7), talks-ui, search.
  Coordinator: A7b-08, A10b-02 ("Talks & Letters"), A1b-08 closed; the not-found page opens the palette with the
  address's words (A10a-22 point 2); `docs/RELEASING.md` count corrected (doclint 0); the study-notes flow waits for
  the fading toolbar. Audit totals at 09:39: 730 findings — 574 fixed, 72 partly, 27 need the owner, 14 upstream,
  43 deferred, 0 open (90 % closed). **Release 15** run 1 (`db5b37f`, 08:45) stopped by the coordinator in the flows
  stage (two provenance flows already fixed in the tree); run 2 (`dec79a7`, 09:13) failed one flow (the lens Back flow,
  then mid-change) — every other stage passed; run 3 (`f80e2e4`, 09:37) running. Source watch restarted (420 s).
  Held back until the cut (index-b's generator port, upstream's errata list, kg-generator's pipeline_doc sentences)
  and other coordinator follow-ups: the session's scratch file, now also in §6's list once the cut is made.
- **15:00–15:10** — **Third account's session started** (the second ran out of credits at about 10:40, during release 15's
  third run). Branch `claude/compassionate-bohr-3mtvzb` (§2): `claude/kind-dirac-nvp8a3` — whose save loop on the first
  machine had gone on committing until 10:05, two docs only — merged with `claude/sleepy-bell-pi9hjz` (`d4bf006`), the
  second account's side winning both conflicts (`fec7770`). Set up per §3; the tree type-checks (0 errors); this
  environment's network now allows `vani-atlas.lovable.app` (owner approved). Register: 42 of 43 packages handed back,
  index-b waits for the cut; audit 730 findings, 658 closed (90 %). Release 15's third run (`f80e2e4`) had passed every
  stage to the phone flows and failed 4 of 265 there (2.1-hub, 14.5-catalogue, 14.8-panel, the lens Back flow). On a
  quiet machine three pass (they failed under the load of 13 builders). **14.8-panel was a real test fault**: the
  book-chapter stop (`/books/BG_FRONT_MATTER/BG_INTRO_SP`) is 68,000 px tall at 375 px and the flow scrolled one screen
  per 300 ms — out of time before the panel; the page itself is right (the panel loads once reached). `reachPanel` now
  steps by a 25th of the page; 14.5-catalogue waits until the source-type chips are drawn (the "reading 'match'" error
  under load). All four pass twice at phone size (once more with `--cpu 4 --slow 3`), 14.8 and 14.5 at desktop.
  **Source**: `zelarhq/kkce-kg-poc` is at `1eecbb3a7`; since `3026e50e4` nothing changed under `data/stage3` or
  `data/stage4` — the new commits add the source's data/pastimes folder (16,673 files) and a songs source layer, new kinds of content
  outside the two mirrors: not synced (a new top-level folder needs the owner's decision, §4.3). Release 15, fourth run,
  started.
- **15:07–15:40 (6 Dec)** — **Release 15, fourth run** (`7772294`): every stage passed — links 1,405,238 references,
  fidelity (all five), db rules 119/119, doclint 0, smoke 132/132, looks 156/156, flows desktop 289/289 (1 flaky,
  `audit-A9b-12-A6a-26-names`, passed on its retry), phone 265/265, Lovable build and type-check, server lock 188/188,
  browser lock 76/76 (69 + 7 without the pass cookie; 11/11 flows behind the lock); pushed v-atlas `7a93fe8` (data
  `71a4525`). Lovable took the commit (`latest_commit_sha` = `7a93fe8`, edit "completed" 15:37). upstream's final run
  handed back (redone in the tree: `scripts/overrides/source_errata.json` 127 files / 167 places, the checker's
  link-code scan and `--status --missing`; A12-06 → upstream). kg-generator's three sentences (request
  `kg-generator--docs-guides--A10c-16`) changed in `scripts/kg/pipeline_doc.py` by the coordinator. index-b's third
  run put all eight changes straight into `scripts/build_index.py` and two new reviewed lists (phase 1); it waited for
  "RELEASE15_CUT", which the coordinator did not send before the machine was restarted.
- **03:09–03:50 (7 Dec)** — The session's machine was restarted (about 11 hours idle; files and branch intact).
  **Publishing release 15 did not take:** two `deploy_project` calls (ids `63430db0`, 03:10, and `ec8cdfe9`, 03:22)
  answered "pending", but 30 minutes later the site still sends release 14's `x-deployment-id` (`1e32b151`) and its
  old script bundle; the connector has no call that says why. **The owner presses Publish → Update in the Lovable
  editor** (it shows any error), or the next session calls `deploy_project` again and runs `verify_live.sh`.
  index-b's phase 2 done by the coordinator: the scratch run gave every expected figure (52 titles, 58 kinds, the four
  letters' recipients, 15,661 questions, time and reading files, 0 errors); the real data run for release 16
  (`build_all.py` under the lock: index, graph, kg, sem, kgdoc) passed `validate_sem --current`, `validate_kg --full`,
  `build_all.py --check`; saved as `34d4c6e`. Marked A2a-08, A2a-09, A10b-34, A2b-14 fixed, A2b-25 upstream —
  **all 43 packages handed back**; audit 730 findings, 661 closed (90 %): 578 fixed, 69 partly, 27 owner, 14
  upstream, 42 deferred, 0 open. Release 16 started.
- **03:48–03:52 (7 Dec)** — **Release 15 live.** Two deploy_project calls (03:10, 03:22) never reached the site; the owner pressed Publish → Update in the Lovable editor and deployment 0534ccf4 went live (release 15's bundle index-CMp2Z3tf.js). verify_live.sh: live and locked; liveprobe.cjs: only the sign-in page, 0 data requests, 0 errors. Recorded with scripts/ops/record_release.py.
- **04:20–04:50 (7 Dec)** — **Release 16 live.** First run (`02b9024`) stopped at the desktop flows: `audit-prov-open-data` found no card on the Data files page for index-b's seven new file families — cards added to `src/features/provenance/OpenData.tsx`; second run (`dc19e8b`) passed every stage, pushed v-atlas `2c35d11`. The connector's `deploy_project` (`3e0e555e`) again did not reach the site in 7½ minutes; the owner pressed Publish → Update and deployment `460fa3fc` went live. **Publishing from now on: the owner's Publish → Update in the Lovable editor** (the connector's publish failed three times on 7 Dec). verify_live.sh and liveprobe.cjs pass.
- **05:45–05:46 (7 Dec)** — The owner asked (1) whether the first account's automatic chain (search by meaning → save →
  release) had run: its first part did — the search and search-by-meaning data were saved at 08:26 on 6 Dec
  (`71a4525`), the very data release 15 shipped; its release step died with that machine (hence the three later runs of
  release 15); search by meaning was rebuilt and validated again for release 16 (live); the first account's branch got
  its last save at 10:05 on 6 Dec and nothing since: nothing of that chain is still running or missing. (2) **One
  branch**: every other branch is wholly contained in `claude/compassionate-bohr-3mtvzb`; CLAUDE.md, §2, §3, the
  handover README and the tracker now name it; the data proxy's fallback is being changed (lock-server builder) and goes
  out with release 17; GitHub's default branch must be switched by the owner (§8 item 25 — repository settings are
  refused to a session); then the three old branches are deleted. (3) **The partly-done findings**: 73 (69 findings +
  U4, U12, U13, U16) in 21 packages; eight builders started (kg-generator; release-ops + fidelity; qa-smoke + qa-flows;
  lock-server + gate-client + the branch fallback; pipeline + sync; search + index-a + index-b; design-ui + design-css +
  shell-header; timeplace-days + home-journeys-network + reader-verse + shared-text + songs + talks-text). Save loop and
  type-check loop running (115 min).
- **06:30–06:45 (7 Dec)** — **The partly-done pass is finished: all 730 findings are closed** (632 fixed, 0 partly,
  36 need the owner, 14 upstream, 48 deferred; `python3 scripts/audit/progress.py --print`); every one of the 43
  packages has handed back (`scripts/audit/builders.py`). The eight builders and two follow-ups (kg-generator's two
  partly; My Atlas: a note under saved knowledge items that left the layer (A10e-04), the recordings count 3,705 from
  `figures.json`, "Sync now" also reads highlights; the raw-viewer sentence in `docs/DATA_PIPELINE.md`) each wrote a
  "Partly-done pass" section in their hand-back. The coordinator: A11-11 (row 17.9 of the tracker names the 27 rows
  without a flow), the four known source faults point at `docs/UPSTREAM_REPORT.md` § 6.9, tracker row 15.4, §6's
  coordinator list marked done but for the baselines. New owner items from the pass: A8a-09 (CAPTCHA, or e-mail links
  only for existing accounts), A8a-04 (edge_check.js signed in, real sign-ins, Firefox/Safari), A14-18 (whether to have
  a "shared computer" checkbox; the sentence is on the sign-in page), A5a-09/A5a-10 (who approves concept merges and
  spellings), A3b-31, A10c-08, A8b-24, A11-22, U13 — all in `docs/STATUS_REPORT.md` §6. Release 17's data run
  (06:30–06:36, under the lock): every generator fresh, `validate_sem --current`, `validate_kg --full` and
  `build_all.py --check` pass; no machine path in `public/kg/build_report.json`; saved `325d1fc`. GitHub workflows run
  by hand on the one branch: Live watch passed; App checks' first job passed (sync guard, type check, build, links,
  fidelity). Release 17 started 06:37.
