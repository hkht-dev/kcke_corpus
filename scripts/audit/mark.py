#!/usr/bin/env python3
"""Record what was done about one finding of the audit (one line appended to docs/audit/fix/status/<package>.jsonl).

    python3 scripts/audit/mark.py <package> <ID> <status> "<what was done, or why not>" [--files a,b,c] [--verified "how it was checked"]

status:  fixed            done and checked
         partly           part is done; the text says what is left (stays open)
         not-reproduced   could not be reproduced at the present code; the text says what was tried
         wontfix          deliberately left as it is; the text says why
         needs-owner      only the owner can settle it; the text says exactly what is needed
         upstream         has to be corrected in the source repository; the text says what was done here meanwhile
         deferred         a larger upgrade for a later stage; the text gives the plan
A later line for the same id replaces the earlier one. The id may be a finding id (A12-01) or a roadmap item (U16).
"""
import datetime
import json
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
OK = ("fixed", "partly", "not-reproduced", "wontfix", "needs-owner", "upstream", "deferred")


def main():
    a = sys.argv[1:]
    if len(a) < 4 or a[2] not in OK:
        sys.exit(__doc__)
    pkg, fid, status, text = a[:4]
    rec = {"id": fid, "status": status, "summary": " ".join(text.split()), "package": pkg,
           "at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
    rest = a[4:]
    for i, x in enumerate(rest):
        if x == "--files" and i + 1 < len(rest):
            rec["files"] = [f.strip() for f in rest[i + 1].split(",") if f.strip()]
        if x == "--verified" and i + 1 < len(rest):
            rec["verified"] = " ".join(rest[i + 1].split())
    p = ROOT / "docs/audit/fix/status" / f"{pkg}.jsonl"
    p.parent.mkdir(parents=True, exist_ok=True)
    line = (json.dumps(rec, ensure_ascii=False) + "\n").encode("utf-8")
    fd = os.open(p, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
    try:
        os.write(fd, line)
    finally:
        os.close(fd)
    print(f"recorded {fid}: {status}")


if __name__ == "__main__":
    main()
