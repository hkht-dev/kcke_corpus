#!/usr/bin/env python3
"""Design-rule grid from the reviewers' notes: merged/rules_grid.md (area × R1…R12) + merged/rules_fail.md"""
import re, os, glob, collections
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
AREA = {"A1a": "Reading: verses, chapters", "A1b": "Reading: books, dictionary, ślokas", "A2a": "Talks, Q&A", "A2b": "Letters, people", "A3a": "Timeline, time lens, days", "A3b": "Globe, places, journeys",
        "A4a": "Search, palette, shortcuts", "A4b": "Explore, meaning search", "A5a": "Knowledge: hub, galaxy, concepts", "A5b": "Knowledge: catalogues, question atlas", "A6a": "Coverage, provenance pages",
        "A6b": "Mirrors, source files", "A7a": "Songs", "A7b": "My Atlas", "A8a": "Lock: gate and server", "A8b": "Exposure and privacy", "A9a": "Shell, home, offline", "A9b": "Accessibility sweep",
        "A9d": "Design-rule sweep (all areas)", "A13": "Phone and tablet walkthroughs", "A14": "Locked build: sign-in, waiting, blocked, administrators", "A15": "Locked build: approved reader"}
def verdict(s):
    t = re.sub(r"[*`]", "", s).strip().lower()
    if not t: return "?"
    if t.startswith(("n.a", "n/a", "na ", "—", "-", "not applicable")): return "n.a."
    has_fail = "fail" in t; has_pass = "pass" in t or t.startswith("ok")
    if "partly" in t or "partial" in t or (has_fail and has_pass) or "mostly" in t: return "partly"
    if has_fail: return "FAIL"
    if has_pass: return "pass"
    return t[:14]
grid = collections.OrderedDict(); fails = []
for p in sorted(glob.glob(S + "/notes/A*.md")):
    a = os.path.basename(p)[:-3]
    if a not in AREA: continue
    row = {}
    for line in open(p, encoding="utf-8"):
        m = re.match(r"^\|\s*\**\s*(R\d{1,2})(?:\s*/\s*(R\d{1,2}))?\b([^|]*)\|([^|]*)\|(.*)\|\s*$", line)
        if not m: continue
        v = verdict(m.group(4)); ev = m.group(5).strip()
        for r in [m.group(1)] + ([m.group(2)] if m.group(2) else []):
            row[r] = v
        if v in ("FAIL", "partly"):
            fails.append((a, m.group(1) + ("/" + m.group(2) if m.group(2) else ""), v, re.sub(r"\s+", " ", ev)[:420]))
    if row: grid[a] = row
# A14 wrote its table per screen (sign-in page, waiting / blocked, administrators' page) in words; the row below is the
# orchestrator's reading of it: R1 deviates on the administrators' page (A14-23), R12 small text and controls (A14-05)
grid["A14"] = {"R1": "partly", "R2": "pass", "R3": "pass", "R4": "pass", "R5": "pass", "R6": "pass", "R7": "pass", "R8": "n.a.",
               "R9": "n.a.", "R10": "pass", "R11": "n.a.", "R12": "partly"}
fails = [f for f in fails if f[0] != "A14"]
fails.append(("A14", "R1", "partly", "The administrators' page is 1024 px wide inside the 1152 px My Atlas section (A14-23)"))
fails.append(("A14", "R12", "partly", "Sign-in page at 375 px: 11 px text and the link 'Use another address' 138×20 px (A14-05); administrators' page: breadcrumb 57×20, filter chips 28 px, 11 px badges, fourth tab cut off"))
R = [f"R{i}" for i in range(1, 13)]
out = ["| Area (reviewer) | " + " | ".join(R) + " |", "|---|" + "---|" * 12]
for a, row in grid.items():
    out.append(f"| {AREA[a]} ({a}) | " + " | ".join(row.get(r, "·") for r in R) + " |")
os.makedirs(S + "/merged", exist_ok=True)
open(S + "/merged/rules_grid.md", "w", encoding="utf-8").write("\n".join(out) + "\n")
o2 = ["| Area | Rule | Verdict | Why |", "|---|---|---|---|"]
for a, r, v, ev in fails:
    o2.append(f"| {AREA[a]} ({a}) | {r} | {v} | {ev.replace('|', '/')} |")
open(S + "/merged/rules_fail.md", "w", encoding="utf-8").write("\n".join(o2) + "\n")
print("\n".join(out)); print(len(fails), "fail/partly rows")
