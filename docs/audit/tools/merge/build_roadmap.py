#!/usr/bin/env python3
"""ROADMAP.md = the hand-written part (merged/roadmap_head.md) + the reviewers' ideas by area, from findings.jsonl."""
import json, os, re, sys, collections
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
OUT = os.environ.get("AUDIT_OUT", S + "/audit-repo/docs/audit")
AREAS = [("A1", "Reading and language"), ("A2", "Talks, letters, people"), ("A3", "Time and place"), ("A4", "Search and explore"),
         ("A5", "Knowledge layer"), ("A6", "Coverage and provenance"), ("A7", "Songs and My Atlas"), ("A8", "Lock, security, privacy"),
         ("A9", "Shell, accessibility, speed, design rules"), ("A10", "Connections, data, operations"), ("A11", "Test suites"),
         ("A12", "Fidelity of the texts"), ("A13", "Walkthroughs on phone and tablet"), ("A14", "Roles on the locked copy"),
         ("A15", "Signed-in reader on the locked copy"), ("O", "Orchestrator")]
def main():
    head = open(S + "/merged/roadmap_head.md", encoding="utf-8").read().rstrip() + "\n"
    # ids of findings that were merged into another are replaced by the id that was kept
    try:
        dec = json.load(open(S + "/merged/decisions.json", encoding="utf-8"))
        cm = {x: k for k, v in dec.get("merge", {}).items() for x in v}
        def rep(m):
            return cm.get(m.group(0), m.group(0))
        head = re.sub(r"\b(?:A\d+[a-e]?|O)-\d+\b", rep, head)
        # the same id twice in one list after the replacement: keep the first
        head = re.sub(r"(`?\b(?:A\d+[a-e]?|O)-\d+\b`?)(, \1)+", r"\1", head)
    except Exception as e:
        print("canon failed:", e)
    ideas = collections.defaultdict(list)
    p = OUT + "/findings.jsonl"
    if os.path.exists(p):
        for line in open(p, encoding="utf-8"):
            o = json.loads(line)
            if o.get("kind") != "idea":
                continue
            m = re.match(r"^([A-Z]\d*)", o["id"])
            ideas[m.group(1) if m else "O"].append(o)
    out = [head]
    n = 0
    for key, label in AREAS:
        rows = ideas.get(key) or []
        if not rows:
            continue
        out.append(f"\n### {label}\n")
        out.append("| Id | Upgrade | Effort |")
        out.append("|---|---|---|")
        for o in sorted(rows, key=lambda o: o["id"]):
            t = re.sub(r"^Idea\s*[:—–-]\s*", "", o["title"]).strip()
            t = t[0].upper() + t[1:] if t else t
            out.append(f"| {o['id']} | {t.replace('|', '/')} | {o.get('effort') or '—'} |")
            n += 1
    open(OUT + "/ROADMAP.md", "w", encoding="utf-8").write("\n".join(out) + "\n")
    print("roadmap written:", n, "ideas in the appendix")
if __name__ == "__main__":
    main()
