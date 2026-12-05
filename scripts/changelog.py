#!/usr/bin/env python3
"""Helpers for scripts/sync_stage3.sh (pure stdlib).

  changelog.py diff   --old SUMS --new SUMS --out-dir DIR      # write copy.list / delete.list, print counts
  changelog.py add    --old SUMS --new SUMS --commit SHA --commit-date ISO --out public/index/changelog.json
  changelog.py source --out public/corpus/SOURCE.json --repo R --ref REF --commit SHA --commit-date ISO --path P
  changelog.py get    --file public/corpus/SOURCE.json --key commit

SUMS files are `sha256sum` style: "<hex>  <relative path>" per line. changelog.json is a list of SyncEntry
(see src/lib/types.ts), newest first.
"""
import argparse
import datetime
import json
import os
import sys

MAX_ENTRIES = 500


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def read_sums(path):
    out = {}
    if not path or not os.path.exists(path):
        return out
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip():
                continue
            sha, _, rel = line.partition("  ")
            if not rel:
                sha, _, rel = line.partition(" ")
            rel = rel.lstrip("*")
            if rel.startswith("./"):
                rel = rel[2:]
            out[rel] = sha.strip().lstrip("\\")
    return out


def diff(old, new):
    added = sorted(p for p in new if p not in old)
    removed = sorted(p for p in old if p not in new)
    changed = sorted(p for p in new if p in old and old[p] != new[p])
    return added, changed, removed


def write_json(path, obj, indent=None):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if indent:
            json.dump(obj, f, ensure_ascii=False, indent=indent)
            f.write("\n")
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def cmd_diff(a):
    old, new = read_sums(a.old), read_sums(a.new)
    added, changed, removed = diff(old, new)
    os.makedirs(a.out_dir, exist_ok=True)
    for name, rows in (("added.list", added), ("changed.list", changed), ("removed.list", removed),
                       ("copy.list", sorted(added + changed)), ("delete.list", removed)):
        with open(os.path.join(a.out_dir, name), "w", encoding="utf-8", newline="\n") as f:
            f.write("".join(r + "\n" for r in rows))
    with open(os.path.join(a.out_dir, "copy.list0"), "wb") as f:
        f.write(b"".join(r.encode("utf-8") + b"\0" for r in sorted(added + changed)))
    print(len(added), len(changed), len(removed), len(new))


def cmd_add(a):
    old, new = read_sums(a.old), read_sums(a.new)
    added, changed, removed = diff(old, new)
    if not (added or changed or removed) and not a.allow_empty:
        print("changelog: no file changes, nothing recorded")
        return
    entry = {
        "syncedAt": a.synced_at or now_iso(), "commit": a.commit, "commitDate": a.commit_date,
        "added": len(added), "changed": len(changed), "removed": len(removed), "total": len(new),
        "samples": {"added": added[:a.samples], "changed": changed[:a.samples], "removed": removed[:a.samples]},
    }
    log = []
    if os.path.exists(a.out):
        try:
            with open(a.out, encoding="utf-8") as f:
                log = json.load(f)
        except ValueError:
            log = []
    if not isinstance(log, list):
        log = []
    log.insert(0, entry)
    write_json(a.out, log[:MAX_ENTRIES])
    print("changelog: +%d added, %d changed, %d removed, %d total @ %s" % (len(added), len(changed), len(removed), len(new), a.commit[:12]))


def cmd_source(a):
    obj = {"repo": a.repo, "ref": a.ref, "commit": a.commit, "commitDate": a.commit_date, "path": a.path,
           "syncedAt": a.synced_at or now_iso()}
    for k, v in (("head", a.head), ("headDate", a.head_date), ("tree", a.tree)):
        if v:
            obj[k] = v
    write_json(a.out, obj, indent=2)


def cmd_get(a):
    try:
        with open(a.file, encoding="utf-8") as f:
            v = json.load(f).get(a.key)
    except (OSError, ValueError):
        v = None
    print(v if isinstance(v, str) else "")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("diff")
    p.add_argument("--old", required=True)
    p.add_argument("--new", required=True)
    p.add_argument("--out-dir", required=True)
    p.set_defaults(fn=cmd_diff)
    p = sub.add_parser("add")
    p.add_argument("--old", default="")
    p.add_argument("--new", required=True)
    p.add_argument("--commit", required=True)
    p.add_argument("--commit-date", required=True)
    p.add_argument("--synced-at", default="")
    p.add_argument("--out", required=True)
    p.add_argument("--samples", type=int, default=20)
    p.add_argument("--allow-empty", action="store_true")
    p.set_defaults(fn=cmd_add)
    p = sub.add_parser("source")
    for flag in ("--out", "--repo", "--ref", "--commit", "--commit-date", "--path"):
        p.add_argument(flag, required=True)
    for flag in ("--head", "--head-date", "--tree", "--synced-at"):
        p.add_argument(flag, default="")
    p.set_defaults(fn=cmd_source)
    p = sub.add_parser("get")
    p.add_argument("--file", required=True)
    p.add_argument("--key", required=True)
    p.set_defaults(fn=cmd_get)
    a = ap.parse_args()
    a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
