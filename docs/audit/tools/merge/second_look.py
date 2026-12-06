#!/usr/bin/env python3
"""Second-look verdicts (S/verify/*.jsonl) as a dict id -> text, used by assemble.py."""
import json, glob, os
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
def load():
    out = {}
    for p in sorted(glob.glob(S + "/verify/*.jsonl")):
        who = os.path.basename(p)[:-6]
        for line in open(p, encoding="utf-8"):
            line = line.strip()
            if not line: continue
            try: o = json.loads(line)
            except Exception: continue
            if not isinstance(o, dict) or not o.get("id"): continue
            o["by"] = who
            out[str(o["id"])] = o
    return out
if __name__ == "__main__":
    for i, o in load().items(): print(i, "|", o.get("verdict"), "|", str(o.get("saw", ""))[:140])
