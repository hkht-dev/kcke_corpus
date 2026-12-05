# Data pipeline

```
zelarhq/kkce-kg-poc : data/stage3            (source of truth, never written to from here)
        │  scripts/sync_stage3.sh            shallow + sparse + blob-filtered fetch of that one path
        ▼
public/corpus/stage3/**                      byte-for-byte mirror (31,139 JSON files; lectures/_archive excluded)
public/corpus/SOURCE.json                    {repo, ref, commit, commitDate, path, syncedAt, head, headDate, tree}
        │  scripts/build_index.py            pure-stdlib Python, ~15 s
        ▼
public/index/**                              everything the UI reads besides the raw files (contract: src/lib/types.ts)
public/index/SHA256SUMS.txt                  sha256 of every mirrored file
public/index/changelog.json                  one SyncEntry per sync that changed files (newest first)
        │  node scripts/build_search.mjs     full-text search bundle (public/pagefind)
```

## How a sync works (`bash scripts/sync_stage3.sh`)

1. **Is there anything new?** The script asks the GitHub API which commit last touched `data/stage3`. If it equals
   `commit` in `public/corpus/SOURCE.json` it prints `up to date` and exits (fallbacks when the API is unavailable:
   the branch head is unchanged, or — after a trees-only fetch — the git tree hash of the path is unchanged).
2. **Fetch only that path**: `git clone --depth 1 --filter=blob:none --sparse --no-checkout`, then a sparse checkout of
   `data/stage3` minus `lectures/_archive`. No other blob of the source repo is downloaded.
3. **Mirror**: SHA-256 of every source file is compared with the mirror. Only files that differ are copied
   (rsync when present, otherwise `tar`/`cp`); files that upstream deleted are deleted. Files that were never mirrored
   (unknown to `SHA256SUMS.txt`) make the script stop instead of deleting them (`PRUNE_UNKNOWN=1` overrides).
4. **Prove it**: the mirror is hashed again and must equal the source list exactly, otherwise the run fails.
5. **Record**: `SOURCE.json` is rewritten and `scripts/changelog.py` prepends `{added, changed, removed, total, samples}`
   (vs. the previously published `SHA256SUMS.txt`) to `public/index/changelog.json`.
6. **Rebuild**: `python3 scripts/build_index.py`, then `node scripts/build_search.mjs` if present.

Useful switches: `SOURCE_DIR=/path/to/local/clone` (no network), `FORCE=1`, `SKIP_BUILD=1`, `SKIP_SEARCH=1`,
`SOURCE_REF`, `SOURCE_PATH`, `SOURCE_URL`.

## Automation

`.github/workflows/sync-stage3.yml` runs the script every 6 hours, on manual dispatch (optional `force`, `ref`) and on
`repository_dispatch` of type `stage3-updated`; it commits `public/**` to the default branch as `github-actions[bot]`
only when something changed. A concurrency group makes runs queue instead of overlapping.

**The one secret:** `SOURCE_REPO_TOKEN` — a fine-grained personal access token (or GitHub App token) with read-only
**Contents** permission on `zelarhq/kkce-kg-poc`. Add it under *Settings → Secrets and variables → Actions* of this
repository. It is passed to git through an environment-only HTTP header: never on a command line, never written to disk.
Optional repository *variables*: `SOURCE_REPO`, `SOURCE_REF`, `SOURCE_PATH`.

**Instant trigger from the POC repo** — call this at the end of the stage-3 job there (the token needs
*Contents: read & write* on **this** site repository, which is what `repository_dispatch` requires):

```bash
curl -fsS -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $SITE_REPO_DISPATCH_TOKEN" \
  https://api.github.com/repos/<owner>/<site-repo>/dispatches \
  -d '{"event_type":"stage3-updated","client_payload":{"ref":"main"}}'
```

Note: commits pushed with the workflow's `GITHUB_TOKEN` do not start other *GitHub Actions* workflows. A host that
deploys from the branch (Netlify, Cloudflare Pages, Vercel…) is notified as usual; an Actions-based deploy should use
`on: workflow_run` of "Sync stage-3 corpus" or a PAT for the push.

## The guarantee: stage-3 files are never altered

* Nothing in this repository writes into `public/corpus/stage3/` except step 3 above, which copies bytes from upstream.
  `build_index.py` and the UI only read it; all derived data lives in `public/index/`.
* Every sync ends with a hash-for-hash comparison against the source (step 4).
* `.github/workflows/verify-mirror.yml` runs `python3 scripts/verify_mirror.py` on every push and pull request: any
  mirrored file that is missing, extra, or differs from `SHA256SUMS.txt` fails the check. Anyone can run the same
  command, or `cd public/corpus/stage3 && sha256sum -c ../../index/SHA256SUMS.txt`.
* `SOURCE.json` and `manifest.json → source` name the exact upstream commit, so every file can be compared with
  `https://github.com/zelarhq/kkce-kg-poc/blob/<commit>/data/stage3/<path>`.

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
| `places.json`, `days.json`, `journey.json` | normalised + geocoded places, per-day ids, consecutive stays |
| `people.json`, `people/{slug}.json` | letter recipients and conversation partners, with their letters and talks |
| `qa/index.json`, `qa/{year}.json` | audience questions with the start of Prabhupāda's answer |
| `dict/index.json`, `dict/{letter}.json` | word-for-word dictionary aggregated from all synonyms |
| `slokas/{letter}.json` | first lines of every verse, sorted, for the śloka index |
| `stats.json` | per-year activity, citation flows, top cited verses, quality counters, atlas hierarchy |
| `SHA256SUMS.txt`, `files.json`, `files/{dir}.json` | checksums and a browsable listing of the raw mirror |
| `changelog.json` | what each sync added / changed / removed |
| `build_report.json` | measured numbers of the last build (unresolved refs, geocoding coverage, sizes) |

Other generators (`build_graph.py`, `build_search.mjs`, …) add their own files next to these; `build_index.py` only
replaces the files it owns.
