#!/usr/bin/env python3
"""After apply_dedupe.py --write: turn the helpers' notes to the orchestrator inside the added texts into plain
statements about the finding (decisions.json, key append_actual)."""
import json, re
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
dp = S + "/merged/decisions.json"
d = json.load(open(dp, encoding="utf-8"))
REP = [
 ("Take over the per-route figures: ", "Figures per route from the merged findings: "),
 ("A1a-02 gives the reader-side steps; nothing else to add.", "A1a-02 gives the same steps from the reader's side."),
 ("Nothing beyond the second sighting.", "Seen independently by a second reviewer."),
 ("is the fault of O-02 / A8b-22 and should be carried there.", "is finding O-02."),
 (" O-01's recheck text (state at the newest commit) should be carried over; O-01 treats the three headers as one fix in one place.", ""),
]
n = 0
for k, v in list(d["append_actual"].items()):
    w = v
    for a, b in REP:
        w = w.replace(a, b)
    w = re.sub(r"\s+Line 9 \('50,868 files'\) is in cluster [A-Za-z0-9\-]+\.?", " Line 9 of the same document ('50,868 files') is counted under A10c-16.", w)
    if w != v:
        d["append_actual"][k] = w; n += 1
json.dump(d, open(dp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("cleaned:", n)
