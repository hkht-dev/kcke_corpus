#!/usr/bin/env python3
"""Merge the review agents' result files.

  python3 merge.py stats                 # what has arrived: findings / matrix / connections / notes per agent
  python3 merge.py findings              # validate + normalise every finding → merged/findings_all.jsonl, print summary
  python3 merge.py dups [threshold]      # suggest duplicate clusters (same route family + similar title)
  python3 merge.py table [severity,...]  # compact table of findings (id | sev | kind | route | title)
"""
import json, os, re, sys, glob, collections

S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
KEYS = ["id", "area", "route", "tracker_row", "kind", "severity", "title", "steps", "expected", "actual", "evidence", "probable_file", "suggested_fix", "effort"]
SEV = ["critical", "high", "medium", "low"]
KINDS = ["defect", "gap", "not-connected", "claim-mismatch", "design", "a11y", "perf", "security", "data", "docs", "idea"]


def load_jsonl(path):
    rows, bad = [], []
    with open(path, encoding="utf-8") as f:
        for n, line in enumerate(f, 1):
            line = line.strip()
            if not line or line.startswith("#") or line.startswith("```"):
                continue
            try:
                o = json.loads(line)
                if isinstance(o, dict):
                    rows.append(o)
                else:
                    bad.append((n, "not an object"))
            except Exception as e:  # noqa
                bad.append((n, str(e)[:80]))
    return rows, bad


def agent_of(path):
    return os.path.basename(path).rsplit(".", 1)[0]


def norm(o, agent):
    f = {k: o.get(k, "") for k in KEYS}
    for k in KEYS:
        v = f[k]
        if v is None:
            f[k] = ""
        elif not isinstance(v, str):
            f[k] = json.dumps(v, ensure_ascii=False) if isinstance(v, (list, dict)) else str(v)
    f["severity"] = f["severity"].strip().lower()
    if f["severity"] not in SEV:
        f["severity"] = {"crit": "critical", "med": "medium", "info": "low", "minor": "low", "major": "high"}.get(f["severity"], "low")
    f["kind"] = f["kind"].strip().lower().replace("_", "-")
    if f["kind"] not in KINDS:
        f["kind"] = {"bug": "defect", "accessibility": "a11y", "performance": "perf", "documentation": "docs", "doc": "docs", "notconnected": "not-connected", "upgrade": "idea", "mismatch": "claim-mismatch"}.get(f["kind"], "defect")
    f["effort"] = (f["effort"] or "").strip().upper()[:1] if (f["effort"] or "").strip().upper()[:1] in ("S", "M", "L") else ""
    f["agent"] = agent
    extra = {k: v for k, v in o.items() if k not in KEYS}
    if extra:
        f["extra"] = extra
    return f


def all_findings():
    out, problems = [], []
    for p in sorted(glob.glob(f"{S}/findings/*.jsonl")):
        rows, bad = load_jsonl(p)
        a = agent_of(p)
        for n, why in bad:
            problems.append(f"{a}: line {n}: {why}")
        seen = set()
        for o in rows:
            f = norm(o, a)
            if not f["id"]:
                f["id"] = f"{a}-x{len(out)}"
            if f["id"] in seen:
                problems.append(f"{a}: duplicate id {f['id']}")
                f["id"] += "b"
            seen.add(f["id"])
            if not f["title"]:
                problems.append(f"{a}: {f['id']} has no title")
            out.append(f)
    return out, problems


def stats():
    for kind in ("findings", "matrix", "connections"):
        print(f"== {kind}")
        for p in sorted(glob.glob(f"{S}/{kind}/*.jsonl")):
            rows, bad = load_jsonl(p)
            print(f"  {agent_of(p):6} {len(rows):4} lines" + (f"  ({len(bad)} unparsable)" if bad else ""))
    print("== notes")
    for p in sorted(glob.glob(f"{S}/notes/*.md")):
        print(f"  {os.path.basename(p):28} {os.path.getsize(p):7} bytes")


def tokens(s):
    return set(w for w in re.findall(r"[a-zA-Zāīūṛṣṭḍṇñśṁ0-9]{3,}", s.lower()) if w not in {"the", "and", "for", "not", "with", "that", "this", "are", "but", "has", "have", "from", "page", "pages", "does", "when", "its", "on", "at"})


def fam(route):
    r = (route or "").split("?")[0].split("#")[0].strip()
    parts = [p for p in r.split("/") if p]
    return "/" + "/".join(parts[:2]) if parts else "/"


def dups(th=0.5):
    fs, _ = all_findings()
    used, clusters = set(), []
    for i, a in enumerate(fs):
        if i in used:
            continue
        ta = tokens(a["title"])
        group = [a]
        for j in range(i + 1, len(fs)):
            if j in used:
                continue
            b = fs[j]
            if a["agent"] == b["agent"]:
                continue
            tb = tokens(b["title"])
            if not ta or not tb:
                continue
            jac = len(ta & tb) / len(ta | tb)
            if jac >= th or (jac >= th - 0.15 and fam(a["route"]) == fam(b["route"]) and a["kind"] == b["kind"]):
                group.append(b); used.add(j)
        if len(group) > 1:
            clusters.append(group)
    for g in clusters:
        print("---")
        for f in g:
            print(f"  {f['id']:9} {f['severity']:8} {f['kind']:14} {f['route'][:28]:28} {f['title'][:120]}")
    print(f"\n{len(clusters)} clusters")


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "stats"
    if cmd == "stats":
        stats()
    elif cmd == "findings":
        fs, problems = all_findings()
        os.makedirs(f"{S}/merged", exist_ok=True)
        with open(f"{S}/merged/findings_all.jsonl", "w", encoding="utf-8") as f:
            for o in fs:
                f.write(json.dumps(o, ensure_ascii=False) + "\n")
        c = collections.Counter((o["agent"], o["severity"]) for o in fs)
        agents = sorted(set(o["agent"] for o in fs))
        print(f"{'agent':7}" + "".join(f"{s:>9}" for s in SEV) + f"{'total':>8}")
        for a in agents:
            print(f"{a:7}" + "".join(f"{c[(a, s)]:>9}" for s in SEV) + f"{sum(c[(a, s)] for s in SEV):>8}")
        print(f"{'ALL':7}" + "".join(f"{sum(c[(a, s)] for a in agents):>9}" for s in SEV) + f"{len(fs):>8}")
        print("kinds:", dict(collections.Counter(o["kind"] for o in fs)))
        if problems:
            print("problems:"); [print("  " + p) for p in problems[:60]]
    elif cmd == "dups":
        dups(float(sys.argv[2]) if len(sys.argv) > 2 else 0.5)
    elif cmd == "table":
        want = sys.argv[2].split(",") if len(sys.argv) > 2 else SEV
        fs, _ = all_findings()
        fs.sort(key=lambda o: (SEV.index(o["severity"]), o["agent"], o["id"]))
        for o in fs:
            if o["severity"] in want:
                print(f"{o['id']:9} {o['severity']:8} {o['kind']:14} {o['route'][:30]:30} {o['title'][:150]}")


if __name__ == "__main__":
    main()
