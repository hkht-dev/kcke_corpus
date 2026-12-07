# Data pipeline

```
zelarhq/kkce-kg-poc (source of truth, never written to from here)
  data/stage3  the texts                         data/stage4  AI-extracted knowledge graph (pending review)
        │                                              │
        │   SOURCE_DIR=<clone> bash scripts/ops/sync_source.sh — the one way in for a session (CLAUDE.md rule 1):
        │   scripts/sync_corpus.sh (one run mirrors both, byte for byte; scripts/mirror_tool.py does the files),
        │   then build_all.py, validate_kg.py --full, verify_mirror.py and qa/links.py, under the repository lock
        ▼                                              ▼
public/corpus/stage3/**   32,705 files, 675 MB    data/stage4/**   50,977 files, 5.97 GB (4 flat folders)
                          (source commit of 5 Dec, 17:15)          (source commit of 6 Dec, 04:43; synced 08:03)
public/corpus/SOURCE.json                         data/SOURCE_stage4.json            provenance (commit, tree, counts)
public/index/SHA256SUMS.txt                       data/stage4.SHA256SUMS.txt         sha256 of every mirrored file
public/index/changelog.json                       public/index/changelog_stage4.json one entry per sync that changed files
                                                  data/stage4_quarantine.json        what upstream set aside (names only)
public/index/privacy.json (both stages)           public/index/changes/*.json        where personal data sits; every path
        │                                              │
        │   python3 scripts/build_all.py  — every generator, in order, only where its inputs changed
        ▼                                              ▼
public/index/**  (build_index.py)                 public/index/stage4/**  (build_coverage.py: stage 3 ↔ stage 4)
public/index/songs/  (build_songs.py)             public/kg/**            (build_kg.py)
public/index/related/, network/  (build_graph.py)
public/pagefind/**  (build_search.mjs)            public/index/build_state.json  what was built from which inputs
public/index/sem/**  (sem/build_sem.py: search by meaning, docs/SEM_NOTES.md)
```

Upstream working folders whose name starts with `_` (`lectures/_archive`, `_repair_backup`, `_quarantine`, …) are not
corpus content and are never mirrored, at any depth (`SYNC_EXCLUDE`, default `_*`); the record names them under
`excluded`, with their files and bytes under `excludedFolders`. Every other top-level folder of a stage must be a known
collection (step 4 below).

## Commands

| Command | What it does |
| --- | --- |
| `SOURCE_DIR=<clone of zelarhq/kkce-kg-poc> bash scripts/ops/sync_source.sh` | **the way a session brings in new source content** (CLAUDE.md rule 1): fast-forwards the local clone (never pushes), then — holding the repository lock of `scripts/ops/savepoint.sh` (`LOCK_DIR`) — mirrors both stages with `sync_corpus.sh` (`SKIP_BUILD=1`; a refusal ends it with exit 2 and nothing changed, the reason in `$LOCK_DIR/sync.log`), runs `build_all.py`, validates the knowledge digest (`scripts/kg/validate_kg.py --full`), verifies both mirrors (`verify_mirror.py`) and checks that every reference in the rebuilt data leads somewhere (`scripts/qa/links.py`, want "none broken"; a text renamed upstream shows here). Afterwards: save (commit + push), then release |
| `npm run sync` = `bash scripts/sync_corpus.sh` | the lower-level tool `sync_source.sh` wraps: mirror both stages, then run every stale builder — without the repository lock, the digest validation and the mirror verification. The scheduled workflow (below) calls it directly |
| `npm run sync:stage3` = `bash scripts/sync_stage3.sh` | stage 3 only (thin wrapper: `STAGES=3`) |
| `npm run sync:stage4` | stage 4 only (`STAGES=4`) |
| `npm run sync:check` | cheap check only: which stage needs a sync? (`CHECK_ONLY=1`) |
| `npm run index` = `python3 scripts/build_index.py` | rebuild `public/index` (the contract in `src/lib/types.ts`) |
| `npm run index:stale` = `python3 scripts/build_all.py` | run the builders whose inputs changed |
| `npm run index:all` = `python3 scripts/build_all.py --force` | run every builder |
| `npm run index:status` | list every builder and whether it is stale |
| `npm run verify` = `python3 scripts/verify_mirror.py` | check both mirrors against their SHA-256 lists |

## How a sync works (`scripts/sync_corpus.sh`)

1. **Is there anything new?** (per stage, no download) The GitHub API is asked which commit last touched the source
   folder. If it equals `commit` in the stage's SOURCE json the stage is `up to date`. Fallbacks: the branch head
   equals the recorded `head`; or — after step 2 — the git tree ids of the folder equal the recorded `tree`/`trees`.
   A record in an older format (below) never counts as up to date, so the next run rewrites it.
2. **One trees-only clone for both stages**: `git clone --depth 1 --filter=blob:none --no-checkout`. It contains one
   commit and the directory listings with the git id of every file — no file contents (a few MB).
3. **Compare without downloading**: every file of the mirror is read once and hashed twice (git blob id + SHA-256,
   4 processes); the blob ids are compared with upstream's listing. The result is the exact list of files to add,
   update and delete.
4. **Safety, before anything is touched**
   * **Known collections only.** Every top-level folder of a stage must be listed in `KNOWN_FOLDERS`
     (`scripts/mirror_tool.py`) as "mirror" or "skip" (today: stage 3 `verses`, `lectures`, `letters`, `other_texts`,
     `songs`; stage 4 the four `kg_extracted_*` folders; nothing under "skip"). An unknown one — a new kind of
     content, for example the books about Śrīla Prabhupāda by other authors that upstream prepares under
     `data/stage3/pastimes` — stops the run before anything is copied (exit 2), for every stage of the run. Adding it
     is the owner's decision (whether it belongs in the library, who may read it, how it is labelled);
     `sync_corpus.sh` deliberately has no switch that bypasses the list. A known folder that is gone upstream is only
     warned about; the deletion limits below decide.
   * Files in the mirror that upstream does not have are deleted only if this tool mirrored them earlier (they are in
     the published SHA-256 list). Anything else — a stray note, a `_scratch/` folder — stops the run with the list of
     unknown files; `PRUNE_UNKNOWN=1` deletes them.
   * A run that would delete more than a quarter of a mirror (and more than 50 files), more than 5 % (and more than
     20 files) of one collection, or every file of a folder stops (`ALLOW_MASS_DELETE=1` overrides, after a look):
     that is what a wrong `SOURCE_REF`, an outdated local clone, or a collection leaving or being renamed upstream
     looks like.
   * A source whose commit is older than the recorded one stops (`ALLOW_OLDER=1` overrides).
5. **Download only what differs**: the blobs of new/changed files are fetched with the same request git uses for the
   lazy fetch of a partial clone, 4,000 files per request, and written through `git cat-file --batch` next to their
   final place as `*.sync-tmp` files (the executable bit is kept); nothing in the mirror is replaced until the checks
   of step 5a have passed. A refusal or a failure removes them; leftovers of an interrupted run are removed at the
   next start. Each pack is dropped as soon as its files are written, so the temporary clone stays small. Content the
   mirror already holds under another name (renames, moved folders) is copied locally. Nothing outside the stage's
   folder — and nothing inside a `_*` folder — is downloaded.
5a. **Look before placing**: a privacy check reads the new and changed files (the whole stage when the report has no
   full scan of it yet, or with `PRIVACY_FULL=1`) for e-mail addresses (the at sign also as `＠`, `﹫` or a JSON
   `\u` escape), local paths that name a user account (personal), keys, tokens and a user name with password inside an
   address (secret), and storage addresses and other local paths (infrastructure). It writes
   `public/index/privacy.json`: per stage and key how many files hold such a case and how many different values —
   never a value — and `hide` (paths) and `hideKeys` (key names), what a screen should hide (the raw-file viewer
   withholds the values of the stage 4 `hideKeys`, below). A personal or secret case that
   `scripts/privacy_allow.json` does not accept (by stage, key and kind; where an entry gives `"distinct"`, a value the
   mirror did not hold before that raises the count is a new case) is reported, and with `PRIVACY_STRICT=1` (set by
   the workflow) it stops the run with nothing placed (exit 2). The files themselves are never edited. The ids inside
   every changed or removed JSON file (`id`, `*_id`, unique within the file) are compared with the new version: gone,
   new, edited (same id, other content), re-assigned (now holding what another id held), moved to another file — saved
   links to such an id may now lead elsewhere.
6. **Prove it**: the new files are renamed into place and the files upstream removed are deleted; then the whole
   mirror is read again: every blob id must equal upstream's and there must be no extra file. Otherwise the run fails
   and nothing is recorded.
7. **Record**: the SHA-256 list, the SOURCE json and, when files changed, a changelog entry
   `{syncedAt, commit, commitDate, added, changed, removed, total, samples, byFolder, unexpected, detail}` (+ `before`,
   the coverage counts before the sync, and `ids`, when there are any; newest first, 500 kept), where `detail` names
   `public/index/changes/<stage>-<time>.json` with every added, changed and removed path and the id changes per file
   (it goes when its entry is no longer kept); then the privacy report and, for stage 4,
   `data/stage4_quarantine.json` (names, sizes and reasons of the files the source set aside in `_quarantine`, the
   reasons from that folder's own notes — never the files' content).
8. **Rebuild**: `python3 scripts/build_all.py` (below). `SKIP_BUILD=1` stops before this step.

Exit status of `sync_corpus.sh` (and of `mirror_tool.py`): 0 done, 1 failed, 2 refused — unknown folder, unknown files,
mass deletion, older source, or personal data with `PRIVACY_STRICT=1`; after a refusal no mirror and no record was
changed.

Switches: `STAGES="3 4"`, `SOURCE_REPO`, `SOURCE_REF`, `SOURCE_PATH` (stage 3), `STAGE4_PATH`, `SOURCE_REPO_TOKEN`,
`SOURCE_DIR=/path/to/local/clone` (no network; the working tree is mirrored), `SOURCE_URL`, `SYNC_EXCLUDE`, `FORCE=1`
(skip the shortcuts of step 1 and compare every file — also repairs a tampered mirror), `CHECK_ONLY=1`,
`PRUNE_UNKNOWN=1`, `ALLOW_MASS_DELETE=1`, `ALLOW_OLDER=1`, `PRIVACY_STRICT=1`, `PRIVACY_FULL=1`, `PRIVACY_REPORT`
(`-` = no privacy check), `PRIVACY_ALLOW`, `SKIP_BUILD=1`, `SKIP_SEARCH=1`, `FORCE_BUILD=1`.

**Testing without touching the checkout:** `OUT_ROOT=/some/dir bash scripts/sync_corpus.sh` moves every output — both
mirrors, their records, the index, `kg/`, `pagefind/` — below another root. Single locations can be set too
(`MIRROR_DIR`, `SOURCE_JSON`, `INDEX_DIR`, `STAGE4_DIR`, `STAGE4_SOURCE_JSON`, `STAGE4_SUMS`, `STAGE4_CHANGELOG`,
`KG_DIR`, `PAGEFIND_DIR`; the last two default to folders next to `INDEX_DIR`), but a run that would write partly into
the checkout and partly elsewhere is refused before anything happens — for example the stage-3 folders redirected
while stage 4 would still go to `data/stage4`. Use `OUT_ROOT`, or leave the rest out with `STAGES=3` / `SKIP_BUILD=1`
(`ALLOW_MIXED=1` overrides). `build_search.mjs` can only read `public/corpus/stage3`, so it is skipped whenever the
mirror is redirected.

### Record formats

* `SOURCE.json` / `SOURCE_stage4.json` — what `scripts/mirror_tool.py` writes after a sync that copied files: `repo`,
  `ref`, `path`, `commit` + `commitDate` (the commit that last touched the folder), `syncedAt`, `head` + `headDate`
  (branch head at sync time), `tree` (git tree id of the folder), `trees` (tree id of each top-level folder that is
  mirrored — only when the clone lists them), `files`, `bytes`, `excluded` (upstream `_*` folders that were skipped),
  `excludedFiles` (how many upstream files they hold), `excludedBytes` (when every size is known), `excludedFolders`
  (`{folder, files, bytes}` each), `collections` (the known folders the source holds), `verified: true`, and for
  stage 4 the `note` "AI-extracted … pending review". A later run that finds the trees unchanged only refreshes
  `commit`/`head`/`tree`, adds `trees` and `checkedAt`, and keeps the rest. A record in an older format (without
  `files`, `bytes`, `excluded`, `excludedFolders` or `verified`, or with a date not in UTC) makes its stage stale once:
  the next sync rewrites it without touching a mirrored file. Both records are in the present form since the runs of
  6 Dec (stage 3 at 07:52, files unchanged; stage 4 at 08:03, 44 letter files added).
* `SHA256SUMS.txt` / `stage4.SHA256SUMS.txt`: `sha256sum` format, `<hex>  <path relative to the mirror>`, sorted by
  path. `cd data/stage4 && sha256sum -c ../stage4.SHA256SUMS.txt` works. `scripts/verify_mirror.py` also checks that
  a record's `files` equals the number of lines of its list and that it is marked `verified` (out of step = an
  interrupted sync: run it again).
* `changelog.json` (stage 3) and `changelog_stage4.json` (stage 4) in `public/index/`: lists of `SyncEntry`; the
  detail files in `public/index/changes/`.
* `data/stage4_quarantine.json`: `{about, stage, path, commit, commitDate, files: [{path, folder, file, bytes, gitBlob,
  reason}], notes, writtenAt}` — on 6 Dec 19 JSON files and the folder's own note (20 files, 2,322,011 bytes, as
  `excludedFolders` says); `build_coverage.py` reads it (which stage 4 files count as held back upstream).
* `public/index/privacy.json`: `{schema, about, kinds, stages: {stage3, stage4}, hideKeys}`; per stage the last full
  scan and the last arrivals (`byKind`, `byKey` with files and different values, `hide`) — never a value. Full scans of
  6 Dec: stage 3 (32,705 files) no case; stage 4 (50,977 files) e-mail addresses in 378 files (2 different) under
  `source_record.input_file_trace.input_file_supplied_by`, a local path naming one user account in 7,727 files under
  `extraction_metadata.extraction_cli_version` — both accepted for now in `scripts/privacy_allow.json`, "to be
  confirmed by the owner" — and storage addresses in 20,301 files (infrastructure, reported only). The 44 letter files
  of 08:03 brought the same user folder, nothing new. The raw-file viewer of the stage 4 file pages reads it (since
  7 Dec 2026, A8b-24; `src/features/pipeline/RawJson.tsx`, `redact.ts`): on screen, in Copy and in Download it withholds
  the whole value of every key listed under `stages.stage4.hideKeys` (today `extraction_cli_version` and
  `input_file_supplied_by` — the keys of the paths under `hide`), the user name in any local file path
  (`C:\Users\<name>\…`, `/home/<name>/…`; the rest of the path stays), and every e-mail-like string wherever it stands.
  The mirror itself is unchanged.

### Measured (4 cores, 5 Dec 2026, before the privacy check and the known-collections check existed)

| Run | Time | Downloaded |
| --- | --- | --- |
| nothing new (API check for both stages) | 1–2 s | nothing |
| stage 4 incremental — upstream added 21 files to the 50,868 mirrored | 46 s (hash 23 s, verify 20 s) | 21 blobs, 2 MB |
| stage 3 first-time mirror, 32,705 files / 675 MB | about 1 min (41 s download and write) | 32,705 blobs |
| stage 4 first-time mirror, 50,889 files / 5.96 GB | about 6 min (346 s download and write, about 17 MB/s) | 50,889 blobs |
| both stages first-time, into an empty folder | 7 min 2 s | 83,594 blobs, 6.6 GB |
| `verify_mirror.py` — stage 3 / stage 4 | 5 s / 22 s | — |

Disk: the mirror itself plus a temporary clone that holds the trees and one batch of at most 4,000 packed files at
a time (each pack is deleted as soon as its files are written). These runs went against `zelarhq/kkce-kg-poc@main`
into scratch folders: the incremental and the first-time result have identical checksum lists, and stage 3 is
identical to the committed mirror.

## Builders (`scripts/build_all.py`)

| order | script | reads | writes |
| --- | --- | --- | --- |
| index | `build_index.py` | stage-3 mirror, `SOURCE.json`, the reviewed lists it names (`scripts/overrides/`: `authorship.json`, `chapter_titles.json`, `source_errata.json`) | its own files in `public/index/` |
| songs | `build_songs.py` | stage-3 mirror: `songs/` | `public/index/songs/` |
| graph | `build_graph.py --index` | `public/index` (xref, lectures, letters, people, places) | `public/index/related/`, `network/` |
| coverage | `build_coverage.py --stage3 --stage4 --out --commit` | both mirrors, `data/stage4_quarantine.json`; then checked by `validate_coverage.py` | `public/index/stage4/` |
| kg | `build_kg.py --src data/stage4 --out --index --corpus` | stage-4 mirror, stage-3 mirror (the talk transcripts, for `asked/`), `public/index` (every label, date and place), its reviewed lists (`asked.json`, `authorship.json`, `concept_merges.json`) | `public/kg/` |
| search | `node build_search.mjs` | stage-3 mirror | `public/pagefind/` |
| sem | `sem/build_sem.py --out public/index/sem` | stage-3 mirror, `public/index` (lists, contents, xref), the kept model `scripts/sem/model/`, the question lists of `public/kg` (evaluation only) | `public/index/sem/` |
| kgcensus | `kg/raw_census.py --src data/stage4` | stage-4 mirror (what the raw files hold that the digest leaves out) | `scripts/kg/raw_census.json` |
| kgdoc | `kg/pipeline_doc.py --out public/kg` | `public/kg/build_report.json`, `raw_census.json`, `data/SOURCE_stage4.json` | `docs/KG_PIPELINE.md` (generated: never edit it by hand) |

A builder runs when its **key** changed: the SHA-256 of its script; of the checksum list(s) of the mirror(s) it reads
(for `songs` only the `songs/` lines; `coverage` and `kg` both mirrors; `kgcensus` stage 4); of the reviewed lists in
`scripts/overrides/` that its script names, or that `build_index.py` names when it is built from the index (`kg`,
`sem`) — a list that only another generator reads changes nothing here; for `index` also the recorded source commit,
so that `manifest.json` always names it; for `coverage` also the stage 4 commit and the quarantine record; for `kgdoc`
the key of `kg` and the census file; plus the script of each builder it runs after (`graph`, `kg` and `sem` after
`index`; `kgcensus` after `kg`; `kgdoc` after both). The key of the last successful run is stored in
`public/index/build_state.json` with `from` (the mirror commits its files are made from) and `check` (what its check
said) — no time of day; the file is committed together with the generated files, so a fresh checkout knows what is up
to date. When each builder ran and how long it took is printed and appended to `build_all.log` at the top of the
checkout (git-ignored). A builder also runs when its output is missing, and is skipped when its script does not exist.
So: a letter changes → index, graph, coverage, kg, search, sem, kgdoc; a stage-4 file changes → coverage, kg,
kgcensus, kgdoc; a song changes → every builder but kgcensus (each reads stage 3; `songs` only its `songs/` lines); a
reviewed list of the index changes → index, kg, sem, kgdoc; nothing changes → nothing runs. A new `public/kg` alone
does not re-run `sem` (its key does not include the digest).

A build that did not happen is never recorded as done:
* a builder that cannot do its work on this machine is "skipped — still stale" and stays stale in `--check` and
  `--list`: `sem` without its Python packages, and `kgcensus` / `kgdoc` on GitHub Actions, where the sync commits
  `public/` and `data/` only (`BUILD_DOCS=1` lets them run there);
* a builder that ran while a builder it is built from was stale and not part of the run (`--only sem` with a stale
  index) has written its files but is not recorded: it runs again after the other one (`kgcensus` and `kgdoc`, which
  write into the checkout itself, do not run at all then);
* a builder whose script, the script of a builder it is built from, or a reviewed list it reads was edited while it
  ran is not recorded;
* `coverage` is recorded only when its check (`scripts/validate_coverage.py`) passes; a failed check stops the build
  like a failed builder.

`sem` needs `numpy scipy gensim scikit-learn umap-learn snowballstemmer` (the versions of `docs/SEM_NOTES.md` §3.1; the
sync workflow installs them). Without them `build_all.py` does not start it, and the script itself exits 3 ("skipped")
when one is missing: either way nothing is written and nothing recorded. It reuses the trained word vectors kept in
`scripts/sem/model/` (≈ 3–5 minutes; training anew, `--retrain`, about 8 more) and keeps its intermediate files in a
temporary folder, or in `SEM_WORK=<folder>` between runs. Run it after `index` (`build_all.py` orders it so).

`--only a,b`, `--skip a,b`, `--force`, `--check` (exit 10 when something is stale), `--list`,
`--mark kg,search` (record a builder as up to date without running it, e.g. after running it by hand), `--verify`
(rebuild beside the committed data in a scratch copy and compare file by file; exit 11 when a file differs; default
index, songs, graph, coverage; `--keep` leaves the copy for a look).

`build_index.py` deletes nothing in `public/index/` except files it wrote itself in an earlier run and no longer
writes (the list is kept in `build_report.json → ownFiles`). Folders of other builders are never touched.

## Automation (`.github/workflows/sync-stage3.yml`, "Sync corpus (stage 3 + stage 4)")

* **Triggers**: every 6 hours (minute 23) **only when the repository variable `SYNC_SCHEDULE` is `on`** — off by
  default: while the repository is public, a scheduled run publishes what arrived without a person looking first;
  manually (*Run workflow*: `force`, `stages`, `ref`); `repository_dispatch` of type `corpus-updated`,
  `stage3-updated` or `stage4-updated`.
* **Job `check`** (seconds): sparse checkout of `scripts/` and the record files only, then `CHECK_ONLY=1` sync and
  `build_all.py --check --no-outputs`. The 7 GB checkout of job `sync` happens only when a stage or a builder is
  stale (or with `force`).
* **Job `sync`**: frees disk space and adds 8 GB of swap (`df` and `free -g` in the log), checks out the branch, sets
  up Python 3.13 and Node 22 (`npm ci`), installs the Python packages of `sem` at the versions of the shipped set
  (`docs/SEM_NOTES.md` §3.1), runs `bash scripts/sync_corpus.sh` with `PRIVACY_STRICT=1`, then
  `python3 scripts/verify_mirror.py`, `python3 scripts/kg/validate_kg.py --full` and
  `python3 scripts/sem/validate_sem.py --current`, then `python3 scripts/ci_commit.py`: mirror files are committed in
  batches of at most 300 MB that are pushed one by one (a first mirror of a new stage-4 folder is several GB; one push
  must stay far below GitHub's 2 GB limit), generated files and the record files go in a last commit. An interrupted
  run is completed by the next one, because the recorded commit only changes at the end. Commits are made as
  `github-actions[bot]`; a push is tried up to four times, with a rebase between. When it pushed something, the job
  starts `verify-mirror.yml` and `verify-stage4.yml` on the pushed commit (a push made with the run's own token starts
  no workflow). Timeout 150 minutes. `kgcensus` and `kgdoc` do not run there (they write outside `public/` and
  `data/`), so `docs/KG_PIPELINE.md` follows at the next build in a session.
* **Refusals**: the run commits nothing and fails, with the reason in its log, when the source holds an unknown
  top-level folder, would delete a large part of a collection, is older than the mirror, or brings personal or secret
  data that `scripts/privacy_allow.json` does not accept. Values found by the privacy check are never printed.
* **Branches**: nothing is hard-coded. Scheduled and `repository_dispatch` runs always use the workflow file and the
  code of the repository's **default branch** (whatever it is called) and commit there. A manual run uses and commits
  to the branch chosen in the *Run workflow* menu (the workflow file must exist on the default branch for the button
  to appear). Actions are pinned by commit, and workflow expressions reach the scripts only through environment
  variables.
* **Today** (checked 6 Dec 2026, 08:18 UTC, read only: `gh api repos/hkht-dev/kcke_corpus`,
  `gh run list -R hkht-dev/kcke_corpus`): the default branch is the working branch `claude/kind-dirac-nvp8a3`. Two
  scheduled runs so far: 00:12 UTC failed at "Has the source changed?" for want of `SOURCE_REPO_TOKEN` (before the
  `SYNC_SCHEDULE` switch existed); 07:43 UTC skipped (the switch is not `on`). So the sync has not yet run on GitHub
  with the steps above. The token, the branch it may commit to (beside the coordinator's savepoints; a `main` branch)
  and the switch are open decision 4 in `HANDOFF.md` §8.
* **The two checks** run on GitHub as well: "Verify stage-3 mirror" (`verify-mirror.yml`) on every push to any branch,
  on pull requests and when started by the sync — 135 runs by 08:14 UTC on 6 Dec: 89 passed, 43 cancelled by a newer
  push, 3 failed (the first three, 17:51–17:55 on 5 Dec); "Verify stage-4 mirror" (`verify-stage4.yml`) on pushes and
  pull requests that touch `data/**` or the mirror scripts, and when started by the sync — 9 runs, all passed. Their
  results are on the repository's *Actions* tab.

**The one secret:** `SOURCE_REPO_TOKEN` — a fine-grained personal access token (or GitHub App token) with read-only
**Contents** permission on `zelarhq/kkce-kg-poc`. Add it under *Settings → Secrets and variables → Actions*. It is
passed to git through an environment-only HTTP header: never on a command line, never written to disk. Optional
repository *variables*: `SOURCE_REPO`, `SOURCE_REF`, `SOURCE_PATH`, `STAGE4_PATH`.

**Instant trigger from the POC repo** — call this at the end of the stage-3 or stage-4 job there (the token needs
*Contents: read & write* on **this** repository, which is what `repository_dispatch` requires):

```bash
curl -fsS -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $SITE_REPO_DISPATCH_TOKEN" \
  https://api.github.com/repos/<owner>/<site-repo>/dispatches \
  -d '{"event_type":"corpus-updated","client_payload":{"ref":"main"}}'
```

Commits pushed with the workflow's `GITHUB_TOKEN` do not start other *GitHub Actions* workflows (that is why the job
starts the two checks itself). A host that deploys from the branch (Netlify, Cloudflare Pages, Vercel…) is notified as
usual; an Actions-based deploy should use `on: workflow_run` of "Sync corpus (stage 3 + stage 4)" or a PAT for the
push.

## The guarantee: mirrored files are never altered

* Nothing in this repository writes into `public/corpus/stage3/` or `data/stage4/` except steps 5–6 above, which write
  bytes received from upstream (first as `*.sync-tmp` beside their place, renamed in after the checks) and remove
  files that upstream removed (only files this tool mirrored). What the privacy check finds is reported, never
  edited. Builders and the UI only read the mirrors; all derived data lives in `public/index/`, `public/kg/` and
  `public/pagefind/`.
* Every sync ends with a comparison of every file against the source (step 6).
* `.github/workflows/verify-mirror.yml` (every push and pull request) and `verify-stage4.yml` (when `data/` or the
  mirror scripts change) — both also started by the sync after its push — run `scripts/verify_mirror.py`: a mirrored
  file that is missing, extra, or differs from its SHA-256 fails the check, and so does a record whose count differs
  from its list.
* The SOURCE json files and `manifest.json → source` name the exact upstream commit, so every file can be compared
  with `https://github.com/zelarhq/kkce-kg-poc/blob/<commit>/data/stage3/<path>`.

## Index catalogue (`public/index/`)

Shapes are defined in `src/lib/types.ts`. Verse ids are the real file stems: `BG_2_13`, `SB_1_02_006`,
`CC_MADHYA_20_108`, `ISO_02`, `NOI_05`.

| File | Content |
| --- | --- |
| `manifest.json` | build time, source commit, counts, verse/prose book summaries, year range |
| `verses/toc/{BOOK}.json` | cantos / līlās → chapters with verse, word and citation counts |
| `verses/ch/{divisionKey}.json` | every verse of a chapter (label, IAST, translation, cites) + prev/next chapter |
| `xref/{shard}.json` | verse id → `[kind, sourceId, segment]` citations (L lecture, T letter, B book chapter, V purport) |
| `citecounts.json` | verse id → number of citations |
| `lectures.json`, `letters.json`, `books.json` | one compact row per lecture / letter; prose books with chapters |
| `places.json`, `days.json`, `journey.json` | normalised + geocoded places, per-day ids, stays |
| `people.json`, `people/{slug}.json` | letter recipients and conversation partners, with their letters and talks |
| `qa/index.json`, `qa/{year}.json` | audience questions with the start of Prabhupāda's answer |
| `dict/index.json`, `dict/{letter}.json` | word-for-word dictionary aggregated from all synonyms |
| `slokas/{letter}.json` | first lines of every verse, sorted, for the śloka index |
| `stats.json` | per-year activity, citation flows, top cited verses, quality counters, atlas hierarchy |
| `figures.json` | every headline number of the library with what exactly it counts — a page that states a number takes it from here |
| `unresolved.json` | references to a verse that find no text in the library, each with every place it stands and the reason |
| `source_notes.json` | unit id → one plain sentence on a known fault of its source file (from `scripts/overrides/source_errata.json`), said quietly on the verse page and the prose chapter |
| `SHA256SUMS.txt`, `files.json`, `files/{dir}.json` | checksums and a browsable listing of the raw mirror |
| `changelog.json`, `changelog_stage4.json`, `changes/{stage}-{time}.json` | what each sync added / changed / removed, per stage; every path and the id changes (written by the sync) |
| `privacy.json` | written by the sync: where the mirrored files hold personal or secret data — file, key and kind, never a value |
| `build_report.json` | measured numbers of the last build (unresolved refs, duplicates, sizes, source notes) and `ownFiles` |
| `build_state.json` | written by `build_all.py`: which builder ran from which inputs |

The other builders' folders inside `public/index/`: `songs/` (`build_songs.py`), `related/` and `network/`
(`build_graph.py`), `stage4/` (`build_coverage.py`; `docs/STAGE4_LINKS.md`) and `sem/` (`sem/build_sem.py`;
`docs/SEM_NOTES.md`).

Details and measured numbers: `docs/INDEX_NOTES.md`.
