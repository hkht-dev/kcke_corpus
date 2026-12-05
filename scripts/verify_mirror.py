#!/usr/bin/env python3
"""Verify that the mirrors are byte-for-byte what their checksum lists recorded.

    python3 scripts/verify_mirror.py                 both mirrors (a stage whose checksum list does not exist is skipped)
    python3 scripts/verify_mirror.py --stage 3       public/corpus/stage3  against  public/index/SHA256SUMS.txt
    python3 scripts/verify_mirror.py --stage 4       data/stage4           against  data/stage4.SHA256SUMS.txt
    python3 scripts/verify_mirror.py --mirror DIR --sums FILE        any folder against any list

Exits 1 (listing the offending paths) when a mirrored file is missing, extra or has different bytes. Folders named
"_*" (upstream's working folders, never mirrored) count as extra files too: a mirror holds upstream content only.
"""
import argparse
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mirror_tool import hash_tree  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
OUT_ROOT = os.environ.get("OUT_ROOT") or ROOT
STAGES = {
    "3": (os.environ.get("MIRROR_DIR") or os.path.join(OUT_ROOT, "public", "corpus", "stage3"),
          os.path.join(os.environ.get("INDEX_DIR") or os.path.join(OUT_ROOT, "public", "index"), "SHA256SUMS.txt")),
    "4": (os.environ.get("STAGE4_DIR") or os.path.join(OUT_ROOT, "data", "stage4"),
          os.environ.get("STAGE4_SUMS") or os.path.join(OUT_ROOT, "data", "stage4.SHA256SUMS.txt")),
}


def verify(mirror, sums, jobs):
    t0 = time.time()
    expected = {}
    with open(sums, encoding="utf-8", errors="surrogateescape") as f:
        for line in f:
            line = line.rstrip("\n")
            if line.strip():
                sha, _, rel = line.partition("  ")
                expected[rel] = sha
    actual = {rel: v[1] for rel, v in hash_tree(mirror, jobs).items()}
    missing = sorted(set(expected) - set(actual))
    extra = sorted(set(actual) - set(expected))
    changed = sorted(rel for rel in expected if rel in actual and actual[rel] != expected[rel])
    for label, rows in (("MISSING", missing), ("EXTRA", extra), ("CHANGED", changed)):
        for rel in rows[:50]:
            print("%s  %s" % (label, rel))
        if len(rows) > 50:
            print("%s  … and %d more" % (label, len(rows) - 50))
    name = os.path.relpath(mirror, ROOT) if os.path.abspath(mirror).startswith(ROOT + os.sep) else mirror
    if missing or extra or changed:
        print("verify: FAILED — %s: %d missing, %d extra, %d changed (of %d recorded files)" % (name, len(missing), len(extra), len(changed), len(expected)))
        return 1
    print("verify: OK — %s: %d mirror files match %s byte for byte (%.0fs)" % (name, len(expected), os.path.basename(sums), time.time() - t0))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--stage", choices=("3", "4", "all"), default="all")
    ap.add_argument("--mirror")
    ap.add_argument("--sums")
    ap.add_argument("--jobs", type=int, default=min(8, os.cpu_count() or 2))
    a = ap.parse_args()
    if bool(a.mirror) != bool(a.sums):
        ap.error("--mirror and --sums go together")
    if a.mirror:
        if not os.path.isfile(a.sums):
            sys.exit("verify: %s not found" % a.sums)
        return verify(a.mirror, a.sums, a.jobs)
    rc, done = 0, 0
    for stage in ("3", "4"):
        if a.stage not in (stage, "all"):
            continue
        mirror, sums = STAGES[stage]
        if not os.path.isfile(sums):
            if a.stage == stage or os.path.isdir(mirror):
                print("verify: FAILED — stage %s: %s not found (run the sync, or scripts/build_index.py for stage 3)" % (stage, sums))
                rc = 1
            continue
        rc |= verify(mirror, sums, a.jobs)
        done += 1
    if not done and not rc:
        sys.exit("verify: nothing to verify")
    return rc


if __name__ == "__main__":
    sys.exit(main())
