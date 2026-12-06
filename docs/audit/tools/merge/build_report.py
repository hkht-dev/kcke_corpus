#!/usr/bin/env python3
"""Builds the generated parts of docs/audit/AUDIT_REPORT.md from the agents' files.

  python3 build_report.py matrix        → merged/matrix.md        (gap matrix: every tracker row)
  python3 build_report.py connections   → merged/connections.md   (connection map)
  python3 build_report.py missing       → which tracker rows have no matrix line yet
"""
import json, os, re, sys, glob, collections

S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
TRACKER = "/tmp/claude-0/s/691897617006/scratchpad/audit/audit-repo/docs/FEATURE_TRACKER.md"
ORDER = {"broken": 0, "missing": 1, "partly": 2, "not checkable": 3, "works": 4}


def tracker_rows():
    rows, sec = [], ""
    for line in open(TRACKER, encoding="utf-8"):
        if line.startswith("## "):
            sec = line.strip()[3:]
        if line.startswith("|") and not line.startswith("|---"):
            c = [x.strip() for x in line.strip().strip("|").split("|")]
            if c and re.match(r"^\d+\.\d+$", c[0]):
                if len(c) >= 6:
                    title, status = c[1], c[3]
                else:
                    title, status = c[1], c[2]
                title = re.sub(r"\*\*", "", title)
                title = re.split(r" — | – ", title)[0].strip()
                rows.append({"row": c[0], "section": sec, "title": title[:90], "claimed": status})
    return rows


def load(kind):
    out = []
    for p in sorted(glob.glob(f"{S}/{kind}/*.jsonl")):
        a = os.path.basename(p)[:-6]
        for line in open(p, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("```"):
                continue
            try:
                o = json.loads(line)
            except Exception:
                continue
            if isinstance(o, dict):
                o["_agent"] = a
                out.append(o)
    return out


def esc(s):
    if isinstance(s, (list, tuple)):
        s = "; ".join(str(x) for x in s)
    s = "" if s is None else str(s)
    return s.replace("|", "\\|").replace("\n", " ").strip()


def short_ev(s):
    """evidence paths → relative to the scratch folder, shortened"""
    s = esc(s)
    s = s.replace(S + "/agents/", "evidence: ").replace(S + "/", "")
    return s


def matrix():
    lines = load("matrix")
    by = collections.defaultdict(list)
    for o in lines:
        r = str(o.get("row", "")).strip()
        m = re.match(r"^(\d+\.\d+)(?:[-–_ ]?(.*))?$", r)
        if not m:
            continue
        o["_part"] = (m.group(2) or "").strip()
        by[m.group(1)].append(o)
    rows = tracker_rows()
    out, missing = [], []
    cur = None
    counts = collections.Counter()
    for t in rows:
        if t["section"] != cur:
            cur = t["section"]
            out.append(f"\n#### {cur}\n")
            out.append("| # | Feature | Claimed | Observed | What was checked · evidence | Gap | Findings |")
            out.append("|---|---|---|---|---|---|---|")
        parts = by.get(t["row"], [])
        if not parts:
            missing.append(t["row"])
            out.append(f"| {t['row']} | {esc(t['title'])} | {esc(t['claimed'])} | not checked | — | — | |")
            counts["not checked"] += 1
            continue
        obs = sorted((str(p.get("observed", "")).strip().lower() for p in parts), key=lambda x: ORDER.get(x, 2))
        worst = obs[0] if obs else ""
        if len(set(obs)) > 1 and worst == "works":
            worst = obs[0]
        counts[worst] += 1
        def lab(p, key):
            v = esc(p.get(key, ""))
            if not v:
                return ""
            tag = f"[{p['_agent']}{(' ' + p['_part']) if p['_part'] else ''}] " if len(parts) > 1 else ""
            return tag + v
        checked = " · ".join(x for x in (lab(p, "checked") for p in parts) if x)
        ev = " · ".join(x for x in (short_ev(p.get("evidence", "")) for p in parts) if x)
        gap = " · ".join(x for x in (lab(p, "gap") for p in parts) if x)
        fnd = ", ".join(sorted({str(f) for p in parts for f in (p.get("findings") or []) if f}))
        observed = worst if len(set(obs)) == 1 else worst + " (" + ", ".join(f"{p['_agent']}{(' ' + p['_part']) if p['_part'] else ''}: {str(p.get('observed', '')).strip()}" for p in parts) + ")"
        cell = checked[:700] + (" …" if len(checked) > 700 else "")
        if ev:
            cell += f" <br>*{ev[:300]}*"
        out.append(f"| {t['row']} | {esc(t['title'])} | {esc(t['claimed'])} | **{observed}** | {cell} | {gap[:900]} | {fnd} |")
    os.makedirs(f"{S}/merged", exist_ok=True)
    open(f"{S}/merged/matrix.md", "w", encoding="utf-8").write("\n".join(out) + "\n")
    print("rows:", len(rows), "observed:", dict(counts), "missing:", missing)


def connections():
    lines = load("connections")
    routes = collections.OrderedDict()
    pairs = []
    for o in lines:
        if "from" in o and "to" in o and "route" not in o:
            pairs.append(o)
            continue
        r = str(o.get("route", "")).strip()
        if not r:
            continue
        d = routes.setdefault(r, {"reached_from": [], "links_to": [], "unconnected": [], "in_smoke": None, "in_flows": None, "agents": []})
        for k in ("reached_from", "links_to", "unconnected"):
            v = o.get(k) or []
            if isinstance(v, str):
                v = [v]
            for x in v:
                x = str(x).strip()
                if x and x not in d[k]:
                    d[k].append(x)
        for k in ("in_smoke", "in_flows"):
            if o.get(k) is not None and d[k] is None:
                d[k] = o.get(k)
        d["agents"].append(o["_agent"])
    out = ["| Route | How a reader reaches it | What it links to | Unconnected ends | Smoke | Flows |", "|---|---|---|---|---|---|"]
    yn = lambda v: "—" if v is None else ("yes" if v is True or str(v).lower() in ("true", "yes") else ("no" if v is False or str(v).lower() in ("false", "no") else esc(v)))
    for r, d in routes.items():
        out.append(f"| `{esc(r)}` | {esc('; '.join(d['reached_from']))[:500]} | {esc('; '.join(d['links_to']))[:500]} | {esc('; '.join(d['unconnected']))[:900]} | {yn(d['in_smoke'])} | {yn(d['in_flows'])} |")
    out.append("")
    if pairs:
        out.append("| From | To | Relation | Connected | How · note |")
        out.append("|---|---|---|---|---|")
        for p in pairs:
            c = p.get("connected")
            c = "yes" if c is True else "no" if c is False else esc(c)
            out.append(f"| {esc(p.get('from'))} | {esc(p.get('to'))} | {esc(p.get('relation', ''))} | **{c}** | {esc(p.get('how', ''))[:240]}{(' — ' + esc(p.get('note', ''))[:300]) if p.get('note') else ''} |")
    open(f"{S}/merged/connections.md", "w", encoding="utf-8").write("\n".join(out) + "\n")
    print("routes:", len(routes), "pairs:", len(pairs))


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "missing"
    if cmd == "matrix":
        matrix()
    elif cmd == "connections":
        connections()
    else:
        have = {re.match(r"^(\d+\.\d+)", str(o.get("row", ""))).group(1) for o in load("matrix") if re.match(r"^(\d+\.\d+)", str(o.get("row", "")))}
        print("missing:", [t["row"] for t in tracker_rows() if t["row"] not in have])
