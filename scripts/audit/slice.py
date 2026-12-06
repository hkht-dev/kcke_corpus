#!/usr/bin/env python3
"""The findings of one work package of the audit build, and what has been done about each.

    python3 scripts/audit/slice.py --list                 every package: what it owns, how many findings, how many open
    python3 scripts/audit/slice.py <package>              its findings, one line each, open ones first
    python3 scripts/audit/slice.py <package> --open       only the findings not yet closed
    python3 scripts/audit/slice.py --id A12-01            everything the review wrote about one finding
    python3 scripts/audit/slice.py --id A12-01 --brief    the same without the long evidence fields

Packages: docs/audit/fix/packages.json (written by scripts/audit/assign.py). Status: docs/audit/fix/status/*.jsonl
(written by scripts/audit/mark.py; the last line of an id counts). Pure stdlib.
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
FIX = ROOT / "docs/audit/fix"
CLOSED = {"fixed", "not-reproduced", "wontfix", "needs-owner", "upstream", "deferred"}


def load():
    F = {}
    for l in (ROOT / "docs/audit/findings.jsonl").open(encoding="utf-8"):
        f = json.loads(l)
        F[f["id"]] = f
    P = json.loads((FIX / "packages.json").read_text(encoding="utf-8"))
    S = {}
    for p in sorted((FIX / "status").glob("*.jsonl")):
        for l in p.open(encoding="utf-8"):
            l = l.strip()
            if not l:
                continue
            try:
                r = json.loads(l)
            except ValueError:
                continue
            S[r.get("id")] = r
    return F, P, S


def main():
    a = sys.argv[1:]
    F, P, S = load()
    if not a or a[0] in ("-h", "--help"):
        print(__doc__)
        return
    if a[0] == "--list":
        for k, v in P.items():
            ids = v["findings"]
            op = sum(1 for i in ids if S.get(i, {}).get("status") not in CLOSED)
            print(f"{k:22} {len(ids):3} findings, {op:3} open — {v['about']}")
            for o in v["owns"]:
                print(f"{'':27}owns {o}")
        return
    if a[0] == "--id":
        f = F.get(a[1])
        if not f:
            sys.exit(f"no finding {a[1]}")
        pkg = next((k for k, v in P.items() if a[1] in v["findings"]), "?")
        skip = {"evidence", "second_look", "recheck", "also_reported_by", "reported_by"} if "--brief" in a else set()
        print(f"# {f['id']} — {f['severity']} · {f['kind']} · effort {f['effort']} · package {pkg}")
        for k in ("title", "route", "tracker_row", "steps", "expected", "actual", "probable_file", "suggested_fix", "severity_note",
                  "recheck", "second_look", "evidence", "related", "also_reported_by", "seen_at"):
            if k in f and f[k] not in (None, "", []) and k not in skip:
                v = f[k] if isinstance(f[k], str) else json.dumps(f[k], ensure_ascii=False)
                print(f"\n## {k}\n{v}")
        if a[1] in S:
            print(f"\n## status\n{json.dumps(S[a[1]], ensure_ascii=False)}")
        return
    pkg = a[0]
    if pkg not in P:
        sys.exit(f"no package {pkg}; see --list")
    v = P[pkg]
    print(f"# {pkg} — {v['about']}")
    for o in v["owns"]:
        print(f"#   owns {o}")
    rows = []
    for i in v["findings"]:
        f = F[i]
        st = S.get(i, {}).get("status", "open")
        if "--open" in a and st in CLOSED:
            continue
        rows.append((st in CLOSED, f, st))
    rows.sort(key=lambda r: r[0])
    for _, f, st in rows:
        print(f"\n{f['id']} [{st}] {f['severity']} · {f['kind']} · effort {f['effort']} · row {f.get('tracker_row') or '—'} · {str(f.get('route'))[:90]}")
        print(f"   {f['title'][:260]}")
        print(f"   file: {str(f.get('probable_file'))[:220]}")
    print(f"\n{len(rows)} findings shown. Read each in full before you work on it: python3 scripts/audit/slice.py --id <ID>")


if __name__ == "__main__":
    main()
