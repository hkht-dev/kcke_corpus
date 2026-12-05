#!/usr/bin/env python3
"""Commit and push what a sync run changed (used by .github/workflows/sync-stage3.yml; pure stdlib).

    python3 scripts/ci_commit.py --branch BRANCH [--batch-mb 300] [--no-push] [--dry-run]

Looks at public/ and data/ only. Mirror files (data/stage4, public/corpus/stage3) are committed first, in commits of
at most --batch-mb each that are pushed one by one: a single push must stay far below GitHub's 2 GB limit, and the
first mirror of a new stage-4 folder can be several GB. Generated files, checksum lists and the SOURCE json files
follow in one last commit. Until that last commit is pushed the recorded source commit is still the old one, so a run
that is interrupted half-way is simply repeated (and completed) by the next run.
The committer identity must be configured by the caller (git config user.name / user.email).
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MIRRORS = ("data/stage4/", "public/corpus/stage3/")
MAX_FILES = 4000


def git(*args, check=True, **kw):
    return subprocess.run(["git", "-C", ROOT, *args], check=check, **kw)


def changed_paths():
    out = git("status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "public", "data", stdout=subprocess.PIPE).stdout
    fields = out.split(b"\0")
    paths, i = [], 0
    while i < len(fields):
        f = fields[i]
        i += 1
        if len(f) < 4:
            continue
        code, path = f[:2].decode("ascii", "replace"), f[3:]
        paths.append(path)
        if code[0] in "RC":  # a rename/copy entry is followed by its source path
            if i < len(fields) and fields[i]:
                paths.append(fields[i])
            i += 1
    return paths


def short(path):
    try:
        with open(os.path.join(ROOT, path), encoding="utf-8") as f:
            return str(json.load(f).get("commit") or "")[:7]
    except (OSError, ValueError):
        return ""


def commit(paths, message, dry):
    if dry:
        print("would commit %d path(s): %s" % (len(paths), message.splitlines()[0]))
        return True
    with tempfile.NamedTemporaryFile("wb", delete=False) as f:
        f.write(b"".join(p + b"\0" for p in paths))
        name = f.name
    try:
        git("add", "-A", "-f", "--pathspec-from-file=" + name, "--pathspec-file-nul")
    finally:
        os.unlink(name)
    if git("diff", "--cached", "--quiet", check=False).returncode == 0:
        return False
    git("commit", "-q", "-m", message)
    print("committed %s: %s (%d paths)" % (git("rev-parse", "--short", "HEAD", stdout=subprocess.PIPE).stdout.decode().strip(),
                                           message.splitlines()[0], len(paths)), flush=True)
    return True


def push(branch, attempts=4):
    for n in range(1, attempts + 1):
        if git("push", "-q", "origin", "HEAD:refs/heads/" + branch, check=False).returncode == 0:
            return
        print("push failed (attempt %d of %d) — rebasing onto origin/%s" % (n, attempts, branch), flush=True)
        time.sleep(3 * n)
        git("pull", "-q", "--rebase", "--autostash", "origin", branch, check=False)
    sys.exit("push to %s failed after %d attempts" % (branch, attempts))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--branch", required=True)
    ap.add_argument("--batch-mb", type=float, default=300)
    ap.add_argument("--no-push", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    paths = changed_paths()
    if not paths:
        print("nothing changed — no commit")
        return 0
    s3, s4 = short("public/corpus/SOURCE.json"), short("data/SOURCE_stage4.json")
    mirror = sorted(p for p in paths if p.decode("utf-8", "surrogateescape").startswith(MIRRORS))
    rest = [p for p in paths if p not in set(mirror)]
    batches, cur, size = [], [], 0
    limit = a.batch_mb * 1024 * 1024
    for p in mirror:
        try:
            s = os.path.getsize(os.path.join(ROOT.encode(), p))
        except OSError:
            s = 0  # deleted upstream
        other_mirror = cur and cur[0].startswith(b"data/") != p.startswith(b"data/")
        if cur and (size + s > limit or len(cur) >= MAX_FILES or other_mirror):
            batches.append(cur)
            cur, size = [], 0
        cur.append(p)
        size += s
    if cur:
        batches.append(cur)
    made = 0
    for i, b in enumerate(batches, 1):
        first = b[0].decode("utf-8", "replace")
        stage, ref = ("stage 4", s4) if first.startswith("data/stage4/") else ("stage 3", s3)
        msg = "data: mirror %s%s (part %d of %d, unaltered)" % (stage, " @ " + ref if ref else "", i, len(batches))
        if commit(b, msg, a.dry_run):
            made += 1
            if not a.no_push and not a.dry_run:
                push(a.branch)
    if rest:
        what = ", ".join(x for x in ("stage 3 @ " + s3 if s3 else "", "stage 4 @ " + s4 if s4 else "") if x)
        msg = ("data: sync corpus (%s), regenerate indexes\n\nMirrors are byte-identical to the source repository "
               "(see public/corpus/SOURCE.json, data/SOURCE_stage4.json and the SHA-256 lists)." % (what or "no source record"))
        if commit(rest, msg, a.dry_run):
            made += 1
            if not a.no_push and not a.dry_run:
                push(a.branch)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write("commits=%d\n" % made)
    print("%d commit(s)" % made)
    return 0


if __name__ == "__main__":
    sys.exit(main())
