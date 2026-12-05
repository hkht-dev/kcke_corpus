#!/usr/bin/env python3
"""Verify that public/corpus/stage3 is byte-for-byte what public/index/SHA256SUMS.txt recorded.

    python3 scripts/verify_mirror.py [--mirror DIR] [--sums FILE]

Exits 1 (listing the offending paths) when a mirror file is missing, extra or has different bytes.
"""
import argparse
import hashlib
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--mirror", default=os.path.join(ROOT, "public", "corpus", "stage3"))
    ap.add_argument("--sums", default=os.path.join(ROOT, "public", "index", "SHA256SUMS.txt"))
    a = ap.parse_args()
    if not os.path.isfile(a.sums):
        sys.exit("verify: %s not found (run scripts/build_index.py)" % a.sums)
    expected = {}
    with open(a.sums, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if line.strip():
                sha, _, rel = line.partition("  ")
                expected[rel] = sha
    actual = {}
    for base, dirs, names in os.walk(a.mirror):
        dirs.sort()
        for n in names:
            p = os.path.join(base, n)
            actual[os.path.relpath(p, a.mirror).replace(os.sep, "/")] = p
    missing = sorted(set(expected) - set(actual))
    extra = sorted(set(actual) - set(expected))
    changed = sorted(rel for rel in expected if rel in actual and sha256(actual[rel]) != expected[rel])
    for label, rows in (("MISSING", missing), ("EXTRA", extra), ("CHANGED", changed)):
        for rel in rows[:50]:
            print("%s  %s" % (label, rel))
        if len(rows) > 50:
            print("%s  … and %d more" % (label, len(rows) - 50))
    if missing or extra or changed:
        print("verify: FAILED — %d missing, %d extra, %d changed (of %d recorded files)" % (len(missing), len(extra), len(changed), len(expected)))
        return 1
    print("verify: OK — %d mirror files match SHA256SUMS.txt byte for byte" % len(expected))
    return 0


if __name__ == "__main__":
    sys.exit(main())
