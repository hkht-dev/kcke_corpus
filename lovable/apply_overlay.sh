#!/usr/bin/env bash
# Vāṇī Atlas -> Lovable: put the current app from this repository on top of a clone of the Lovable repository.
#
#   lovable/apply_overlay.sh <path-to-lovable-repo-clone> [--dry-run] [--no-install] [--no-pin | --data-ref <commit>]
#
# The release is pinned to the newest PUSHED commit of this repository that changed a data folder: push kcke_corpus
# first, then run this. (--no-pin: follow the data branch instead; --data-ref <40-hex commit>: name the commit.)
#
# Re-run it after every change in kcke_corpus, then review `git status` in the clone, commit and push normally
# (never force-push: see AGENTS.md in the Lovable repository). Details: docs/LOVABLE_DEPLOY.md
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ $# -lt 1 ]; then echo "usage: $0 <path-to-lovable-repo-clone> [--dry-run] [--no-install] [--no-pin | --data-ref <commit>]" >&2; exit 2; fi
command -v node >/dev/null 2>&1 || { echo "apply_overlay: node is required" >&2; exit 2; }

node "$here/apply_overlay.mjs" "$@"

dest=""; install=1; dry=0; skip=0
for a in "$@"; do
  if [ "$skip" = 1 ]; then skip=0; continue; fi   # the value of --data-ref is not the target folder
  case "$a" in --no-install) install=0 ;; --dry-run) dry=1 ;; --data-ref) skip=1 ;; --*) ;; *) dest="$a" ;; esac
done
# The Lovable repository is locked with bun (bun.lock). Refresh the lockfile whenever package.json changed.
if [ "$dry" = 0 ] && [ "$install" = 1 ] && grep -q '"pkgChanged":true' "$here/.last-run.json" 2>/dev/null; then
  if command -v bun >/dev/null 2>&1; then
    echo "apply_overlay: package.json changed — running bun install to refresh bun.lock"
    (cd "$dest" && bun install)
  else
    echo "apply_overlay: package.json changed — bun is not installed here; run 'bun install' in $dest (or let Lovable do it) before pushing" >&2
  fi
fi
rm -f "$here/.last-run.json"
if [ "$dry" = 0 ]; then
  # tsc is the check that matters: `vite build` alone passes with a missing export and the page then fails in the browser.
  echo "apply_overlay: done. Next: cd $dest && bunx tsc --noEmit && bunx vite build && git status   (both must pass; then commit + normal push, no force-push)"
else
  echo "apply_overlay: dry run, nothing was written."
fi
