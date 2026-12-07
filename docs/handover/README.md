# Continuing in another Claude account — handover of 6 Dec 2026, ~08:25 UTC

The first account ran out of credits in the middle of the audit build. This folder is what a session in **another
Claude account** needs to carry on from exactly where it stopped. `HANDOFF.md` (repository root) stays the master
record; this folder adds the snapshot of the moment and the steps to restart.

- `README.md` — this file: setting up the new account, the first prompt, where everything stood, what to do in order.
- `STATE.md` — every one of the 43 work packages: at work or handed back, its findings by status, the ids not closed,
  its hand-back file.
- `auto_r15.log` — written by a chain that kept running after the first account stopped (no model needed): the end of
  release 15's data run, its save, and the release run's result. Read it first.

## 1. Setting up the other account (the owner does this once)

1. **Claude Code on the web** (claude.ai/code) in the other account. Connect GitHub (Settings → Connectors / the
   prompt the app shows) with a GitHub login that can **write** to `hkht-dev/kcke_corpus` and `hkht-dev/v-atlas` and
   **read** `zelarhq/kkce-kg-poc`; the Claude GitHub App must be installed on `hkht-dev` (and readable access to
   `zelarhq/kkce-kg-poc`). Nothing is ever pushed to `zelarhq/kkce-kg-poc`.
2. **Lovable connector**: in claude.ai, Settings → Connectors → add **Lovable** and sign in with the Lovable account
   that owns the project **vani-atlas** (project id `831ca51d-f84b-40e2-9c59-b730ca0ef3e9`, live at
   https://vani-atlas.lovable.app). Without it the session can build and push a release but not publish it.
3. **Start a cloud session** on repository `hkht-dev/kcke_corpus`, branch **`claude/compassionate-bohr-3mtvzb`** (the one branch since 7 Dec), and add the
   repositories `hkht-dev/v-atlas` and `zelarhq/kkce-kg-poc` to the session (or let the session attach them).
   If the session is given another branch name, it follows `HANDOFF.md` §2 (work continues on
   `claude/compassionate-bohr-3mtvzb` when allowed; otherwise on the given branch, merged from it, never forced).
4. **Model**: the strongest available (Opus); the builders run as background agents of that session.
5. Paste the prompt of §2. Secrets are never pasted into a chat; those the site needs live in Lovable.

## 2. The first prompt for the new session (copy it as it is)

```
You are continuing the Vāṇī Atlas build from another Claude account; the first account ran out of credits at about
08:25 UTC on 6 Dec 2026. Read, in this order: CLAUDE.md, HANDOFF.md (§1 the owner's standing instructions — all still
in force; §3 setting up a session; §4 operations; §6 the audit build), then docs/handover/README.md and
docs/handover/STATE.md, then docs/handover/auto_r15.log. Then:
1. Set up the session as HANDOFF §3 says (sibling clones ../kkce-kg-poc read-only and ../v-atlas, npm ci, bun install in
   v-atlas, the Python packages for sem, a lock folder and a trailer file) and type-check the tree.
2. Finish release 15 as docs/handover/README.md §4 step 2 says (publish in Lovable, verify from outside, record).
3. Restart a background builder for every package STATE.md marks "at work", each told to read its hand-back file
   first (docs/handover/README.md §4 step 3 has the brief), up to the session's limit, the rest in workflows of two.
4. Keep the save loop and the type-check loop running; release each batch as builders hand back; keep HANDOFF.md,
   docs/FEATURE_TRACKER.md and docs/STATUS_REPORT.md current; take decisions without many questions; keep the site
   locked; never touch the stage 3 / stage 4 mirrors; no pricing.
Work everything in parallel, as fast as the machine allows. Start now.
```

## 3. Where everything stood when the first account stopped

- **Live:** release 14 (01:58 UTC, 6 Dec; deployment `1e32b151`, v-atlas `4c23cd2`). Nothing of the audit build is
  live yet.
- **Branch:** every builder's work up to the last save is committed and pushed (saves every ten minutes; last commit
  by the model `7830038` at 08:18; the save loop went on by itself while the machine lived). Some last saves may hold
  work in progress of a stopped builder: type-check first.
- **Audit build:** 730 findings — 542 fixed, about 100 partly, 25 need the owner, 13 upstream, about 47 deferred,
  2 open (85 % closed). 25 of 43 packages handed back; 18 builders were at work (STATE.md).
- **Release 15** (the first audit batch):
  - data run part 1 — **done and saved** (`fa88b43`): source synced to `3026e50e4` (44 new letter extractions; stage
    4 = 50,977 files, verified), index, graph, coverage, knowledge layer, kgcensus, kgdoc rebuilt; validate_kg,
    coverage, both mirrors and the links check (1,405,238 references, none broken) pass.
  - data run part 2 — search (Pagefind) **done**, sem was building at 08:20; then `build_all.py --check` and
    kg-catalogs' two checks.
  - an automatic chain (`docs/handover/auto_r15.log`) then saves that data as its own commit and runs
    `scripts/ops/wait_and_release.sh` (type check → save → every release stage → push to v-atlas only if all pass).
- **Held back until release 15 is cut** (a change to a generator or its inputs makes the shipped data stale, and the
  release's data check refuses it): index-b's port into `scripts/build_index.py` (titles, talk kinds, recipient lists,
  one name per person, talks-text's `clean()` rules, the time pages' small files A9c-08, shared-text's A9c-02),
  upstream's edits of `scripts/overrides/*.json`, any generator change from reader-verse. After the cut they go in,
  then `build_all.py` and release 16.

## 4. What the new session does, in order

**Step 1 — set up.** HANDOFF §3. Make a lock folder (e.g. the session's scratchpad) and a trailer file with the
session's commit attribution lines; every script below takes `LOCK_DIR` and `TRAILER_FILE` / `COMMIT_TRAILER`.
`npx tsc --noEmit -p .` — errors are work in progress of stopped builders: the package's new builder finishes it, or
revert that file to its last clean version.

**Step 2 — release 15.** Read `docs/handover/auto_r15.log`:
- *Known blocker found at 08:25:* the flow `14.5-catalogues` must count every part of a knowledge domain (the
  stories domain "History / Sacred History" now comes in two files) — `docs/audit/fix/requests/qa-flows--gate-client--A11-12.md`,
  "Later, 08:25 UTC". The qa-flows second run was asked to fix it first; if the release run stopped at the flows
  stage on that flow, check the fix is in, then run the release again.
- *"release exit 0"* and a new "Release 15" commit on v-atlas `main` → only publishing is left: Lovable MCP
  `get_project` until `latest_commit_sha` is that v-atlas commit → `deploy_project` → `bash scripts/ops/verify_live.sh
  <deployment id>` → `node scripts/qa/liveprobe.cjs <out folder>` → `python3 scripts/ops/record_release.py
  <release.json>` (fields in its header; `release_json` = the release run's WORK_DIR/release.json) → save.
- *the release failed* → the log names the stage; fix it (or ask the package's builder), then
  `LOCK_DIR=… COMMIT_TRAILER="$(cat <trailer file>)" LOVABLE_DIR=../v-atlas bash scripts/ops/wait_and_release.sh
  "<message>" "<v-atlas message>"`; skip switches only with the reason in the release notes (HANDOFF §4).
- *no log, or the data save missing* (the machine ended first) → `python3 scripts/build_all.py --list`; run what is
  stale under the lock: `LOCK_DIR=… bash scripts/ops/with_data_lock.sh python3 scripts/build_all.py` (search ≈ 7 GB
  of memory at its peak; sem needs numpy, scipy, gensim, scikit-learn, umap-learn, snowballstemmer), then
  `python3 scripts/sem/validate_sem.py --current` and `python3 scripts/build_all.py --check` (exit 0); save the data
  with `LOCK_DIR=… TRAILER_FILE=… bash scripts/ops/save_data_only.sh "data: …"`, then release as above.
- After the release is live: send "release 15 cut" to the held-back work (§3), run release 16's data steps, release.

**Step 3 — restart the builders.** For every package STATE.md marks *at work*, start one background agent with this
brief (fill in the package; give each its own scratch folder and two free ports):

```
You are the builder of the package <package> in the audit build of Vāṇī Atlas (repository /home/user/kcke_corpus,
branch claude/compassionate-bohr-3mtvzb). A builder of this package was at work in another account's session that ended at
about 08:25 UTC on 6 Dec; its work up to the last save is in the tree. Read docs/audit/fix/BUILDER_BRIEF.md and
docs/BUILD_BRIEF.md, then your record docs/audit/fix/handback/<package>.md (done; in progress; left — continue from
"in progress"), then run python3 scripts/audit/slice.py <package> --open and look into docs/audit/fix/requests/ for
files that begin with "<package>--". Settings: scratch folder <…>/<package>/, ports <p1> and <p2>,
LOCK_DIR=<lock folder>. Only the coordinator writes to git. Write times only from `date -u`. A new flow goes into
scripts/qa/flows/ only when it passes (every release runs every audit-*.mjs). No change to generators or their inputs
(scripts/build_*, scripts/kg/**, scripts/sem/**, scripts/overrides/*.json) until the coordinator says the release is
cut. Keep your hand-back file current; mark findings with scripts/audit/mark.py; finish with a short report.
```

Extra lines for the packages that were second runs or the next wave (what each was asked; their hand-back files
hold how far they got):
- **index-b** (second run): the generator port into `scripts/build_index.py` — only after "release 15 cut".
- **timeplace-days** (second run): A12-05 on the day page, the period page (A3a-24), the time pages with the small
  files of A9c-08 and a fallback; design-ui's request `timeplace-days--design-ui--A9d-11.md`.
- **timeplace-places** (second run): `?at=<date>` on journey pages (in `src/features/journeys/`) and the stay link on
  the place page (A3b-30); two `.label` strings in `GlobePage.tsx` (A9d-06).
- **lock-server** (second run): its improvements after the security review (neutral link-preview picture on every
  address, the order rule of the database files, a version salt in the edge-cache key, a warning for a short secret,
  loud headers on test-only SQL); both lock suites at the end.
- **docs-records** (second run): folds every hand-back into FEATURE_TRACKER.md and STATUS_REPORT.md.
- **docs-guides** (second run): `docs/SEM_NOTES.md` after sem's request; A10c-16 is answered by the generated
  `docs/KG_PIPELINE.md` (never hand-edit that file).
- **upstream** (final run): fold every `upstream` mark and request into `docs/UPSTREAM_REPORT.md` (incl.
  letters-people's 78 split letters, shared-text's A1a-10/A12-10/A1a-11); `scripts/overrides/**` only after the cut.
- **qa-flows** (second run): flows for the tracker rows still without one (A11-11), the flaky `8.1-time`.
- **ask** (next wave, roadmap U3): `/ask` — answers only with passages of his books, talks and letters and with the
  questions people put to him (Q&A index); never a written answer, never knowledge-layer text; questions not stored.
- **plans** (next wave, roadmap U9 parts 2–3): "continue where you stopped" on every device; reading plans
  (`/plans`); a database change, if needed, only as SQL for the owner in `docs/owner/`.
- The rest at work (reader-verse, search, kg-panel, gate-client, highlights, provenance, shell-header,
  shell-features, design-css): their first or continued runs — their hand-back files say what is left.

**Step 4 — the loops.** While builders work: the save loop and the shared type check, in the background (HANDOFF §6:
`scripts/audit/save_loop.sh`, `scripts/ops/tsc_loop.sh`; give each at most 115 minutes and start them again). While a
data run holds the repository lock, save code and records with `scripts/ops/save_code_only.sh` (it leaves the data
and the mirrors to the data run's own save, `scripts/ops/save_data_only.sh`).

**Step 5 — after the builders.** HANDOFF §6 "the coordinator's list" (items 1–8: data checks, the service-worker checks
at release, baselines and EXTRA_CHECKS on a quiet machine, the GitHub workflows once by hand, the records' second run,
the follow-ups between packages, the menu label "Talks & Letters"); roadmap U11 once lock-server has handed back;
the owner's decisions in HANDOFF §8 (the first is critical: the data repository is public).

## 5. Lessons from the first session (avoid them)

- Write a time only from `date -u` taken at that moment — several entries were written minutes ahead of the clock.
- `python3 scripts/audit/builders.py done <package> "<note>"` — the note is positional (`--note` was stored as text).
- A session runs at most 20 background agents at once; workflows (two builders each) do not count against that.
- A background command is stopped after two hours: restart the loops.
- Generated data is written only by its generator, under the repository lock; a save during a data run must leave
  the data out (save_code_only.sh) — or the half-written data is committed.
- `FLOWS_CONSOLE=note`, `FIDELITY_SKIP`, `LINKS=0`, `DATA_CHECK=0` only with the reason in the release notes.
