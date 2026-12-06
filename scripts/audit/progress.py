#!/usr/bin/env python3
"""Where the audit build stands: reads the packages and every status line, prints a summary and writes
docs/audit/fix/PROGRESS.md (per package and per severity, and the open critical and high findings by name).

    python3 scripts/audit/progress.py            print and write
    python3 scripts/audit/progress.py --print    print only
"""
import collections
import datetime
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
FIX = ROOT / "docs/audit/fix"
CLOSED = ("fixed", "not-reproduced", "wontfix", "needs-owner", "upstream", "deferred")
COLS = ("fixed", "partly", "not-reproduced", "wontfix", "needs-owner", "upstream", "deferred", "open")


def main():
    F = {}
    for l in (ROOT / "docs/audit/findings.jsonl").open(encoding="utf-8"):
        f = json.loads(l)
        F[f["id"]] = f
    P = json.loads((FIX / "packages.json").read_text(encoding="utf-8"))
    S = {}
    extra = {}
    for p in sorted((FIX / "status").glob("*.jsonl")):
        for l in p.open(encoding="utf-8"):
            try:
                r = json.loads(l)
            except ValueError:
                continue
            (S if r.get("id") in F else extra)[r.get("id")] = r
    st = lambda i: S.get(i, {}).get("status", "open")
    out = ["# Audit build — progress", "",
           f"Written by `scripts/audit/progress.py` at {datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}. "
           "Source: `docs/audit/fix/packages.json` (who owns which finding) and `docs/audit/fix/status/*.jsonl` (what was done; "
           "`python3 scripts/audit/slice.py --id <ID>` shows a finding with its status line).", ""]
    tot = collections.Counter(st(i) for i in F)
    done = sum(tot[c] for c in CLOSED)
    out += [f"**{len(F)} findings: {tot['fixed']} fixed, {tot['partly']} partly, {tot['needs-owner']} need the owner, {tot['upstream']} upstream, "
            f"{tot['deferred']} deferred, {tot['wontfix']} left as they are, {tot['not-reproduced']} not reproduced, {tot['open']} open "
            f"({done} closed, {100 * done // len(F)} %).**", ""]
    out += ["## By severity", "", "| Severity | All | " + " | ".join(COLS) + " |", "|---|---|" + "---|" * len(COLS)]
    for sev in ("critical", "high", "medium", "low"):
        ids = [i for i, f in F.items() if f["severity"] == sev and f["kind"] != "idea"]
        c = collections.Counter(st(i) for i in ids)
        out.append(f"| {sev} | {len(ids)} | " + " | ".join(str(c[k]) for k in COLS) + " |")
    ids = [i for i, f in F.items() if f["kind"] == "idea"]
    c = collections.Counter(st(i) for i in ids)
    out.append(f"| upgrade ideas | {len(ids)} | " + " | ".join(str(c[k]) for k in COLS) + " |")
    reg = json.loads((FIX / "builders.json").read_text(encoding="utf-8")) if (FIX / "builders.json").exists() else {}
    from builders import line as builder_line
    out += ["", "## By package", "",
            "The last column is the coordinator's register (`python3 scripts/audit/builders.py`): a package that is waiting or "
            "stopped, or that handed back with findings still open, needs a builder (`docs/audit/fix/README.md`).", "",
            "| Package | All | " + " | ".join(COLS) + " | Builder |", "|---|---|" + "---|" * len(COLS) + "---|"]
    for k, v in P.items():
        c = collections.Counter(st(i) for i in v["findings"])
        out.append(f"| {k} | {len(v['findings'])} | " + " | ".join(str(c[x]) for x in COLS) + f" | {builder_line(reg.get(k))} |")
    notes = [(k, r["note"]) for k, r in reg.items() if r.get("note")]
    if notes:
        out += ["", "## What the builders left for the coordinator", ""] + [f"- **{k}** — {n}" for k, n in notes]
    out += ["", "## Critical and high findings", "", "| Id | Severity | Package | Status | Title / what was done |", "|---|---|---|---|---|"]
    for i, f in F.items():
        if f["severity"] in ("critical", "high"):
            pkg = next((k for k, v in P.items() if i in v["findings"]), "?")
            s = S.get(i)
            text = (s["summary"] if s else f["title"])[:300].replace("|", "/")
            out.append(f"| {i} | {f['severity']} | {pkg} | {st(i)} | {text} |")
    if extra:
        out += ["", "## Roadmap items and other work recorded", "", "| Id | Package | Status | What was done |", "|---|---|---|---|"]
        for i, s in sorted(extra.items()):
            out.append(f"| {i} | {s.get('package')} | {s.get('status')} | {s.get('summary', '')[:300].replace('|', '/')} |")
    out += ["", "## Needs the owner", ""]
    for i, s in S.items():
        if s.get("status") == "needs-owner":
            out.append(f"- **{i}** ({F[i]['severity']}) — {s.get('summary', '')[:400]}")
    out += ["", "## To be corrected upstream", ""]
    for i, s in S.items():
        if s.get("status") == "upstream":
            out.append(f"- **{i}** ({F[i]['severity']}) — {s.get('summary', '')[:400]}")
    text = "\n".join(out) + "\n"
    print("\n".join(out[4:12 + 0]))
    print(f"packages with open findings: {sum(1 for v in P.values() if any(st(i) not in CLOSED for i in v['findings']))} of {len(P)}")
    if "--print" not in sys.argv:
        (FIX / "PROGRESS.md").write_text(text, encoding="utf-8")
        print("wrote docs/audit/fix/PROGRESS.md")


if __name__ == "__main__":
    main()
