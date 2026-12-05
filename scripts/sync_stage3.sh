#!/usr/bin/env bash
# Mirror the stage-3 corpus only (data/stage3 → public/corpus/stage3) and rebuild what depends on it.
# Kept for compatibility: this is `STAGES=3 bash scripts/sync_corpus.sh` — see that script for every option
# (SOURCE_REPO, SOURCE_REF, SOURCE_PATH, SOURCE_REPO_TOKEN, SOURCE_DIR, FORCE, PRUNE_UNKNOWN, SYNC_EXCLUDE,
#  SKIP_BUILD, SKIP_SEARCH, MIRROR_DIR, INDEX_DIR, SOURCE_JSON …). Both stages: `bash scripts/sync_corpus.sh`.
set -euo pipefail
export STAGES="${STAGES:-3}"
exec bash "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/sync_corpus.sh" "$@"
