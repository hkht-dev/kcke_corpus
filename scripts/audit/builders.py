#!/usr/bin/env python3
"""The coordinator's register of the audit build's builders: which package has a builder at work, which is waiting
for a free place (a session runs a limited number of builders at once), which has handed back. Kept in
docs/audit/fix/builders.json and shown in docs/audit/fix/PROGRESS.md, so that a new session sees at once where to
pick up.

    python3 scripts/audit/builders.py                         the table
    python3 scripts/audit/builders.py start <package> ...     a builder was started now
    python3 scripts/audit/builders.py wait <package> ...      waiting for a free place
    python3 scripts/audit/builders.py done <package> "note"   handed back now (note: one line from its report)
    python3 scripts/audit/builders.py stop <package> "note"   stopped before the end (why; what is left)
    python3 scripts/audit/builders.py next                    the waiting packages, most urgent first

A package is "open" again for a new session when its state is waiting or stopped, or when it handed back with
findings still open (python3 scripts/audit/slice.py --list).
"""
import datetime
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
FIX = ROOT / "docs/audit/fix"
REG = FIX / "builders.json"
SEV = {"critical": 0, "high": 1, "medium": 2, "low": 3}


def load():
    return json.loads(REG.read_text(encoding="utf-8")) if REG.exists() else {}


def save(reg):
    REG.write_text(json.dumps(reg, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%d %b %H:%M")


def line(state):
    """One short phrase for the progress table."""
    if not state:
        return "not started"
    s = state.get("state")
    if s == "running":
        return f"at work since {state.get('started', '?')}"
    if s == "waiting":
        return "waiting for a free place"
    if s == "handed-back":
        return f"handed back {state.get('ended', '?')}"
    if s == "stopped":
        return f"stopped {state.get('ended', '?')}"
    return s or "?"


def urgency(pkgs, findings):
    """Most urgent first: packages holding a critical finding, then a high one, then by number of findings."""
    def key(k):
        sev = [SEV.get(findings[i]["severity"], 9) for i in pkgs[k]["findings"] if findings[i]["kind"] != "idea"]
        return (min(sev) if sev else 9, -len(pkgs[k]["findings"]))
    return key


def main():
    a = sys.argv[1:]
    reg = load()
    pkgs = json.loads((FIX / "packages.json").read_text(encoding="utf-8"))
    if a and a[0] in ("start", "wait"):
        for k in a[1:]:
            if k not in pkgs:
                sys.exit(f"unknown package {k}")
            r = reg.setdefault(k, {})
            if a[0] == "start":
                r.update(state="running", started=now())
                r.pop("ended", None)
                r["runs"] = r.get("runs", 0) + 1
            else:
                r.update(state="waiting")
        save(reg)
    elif a and a[0] in ("done", "stop"):
        k = a[1]
        if k not in pkgs:
            sys.exit(f"unknown package {k}")
        r = reg.setdefault(k, {})
        r.update(state="handed-back" if a[0] == "done" else "stopped", ended=now())
        if len(a) > 2:
            r["note"] = a[2]
        save(reg)
    elif a and a[0] == "next":
        F = {}
        for l in (ROOT / "docs/audit/findings.jsonl").open(encoding="utf-8"):
            f = json.loads(l)
            F[f["id"]] = f
        waiting = [k for k in pkgs if reg.get(k, {}).get("state") in (None, "waiting", "stopped")]
        print(" ".join(sorted(waiting, key=urgency(pkgs, F))))
        return
    c = {}
    for k in pkgs:
        c.setdefault(reg.get(k, {}).get("state", "not started"), []).append(k)
    for s, ks in c.items():
        print(f"{s} ({len(ks)}): {' '.join(ks)}")


if __name__ == "__main__":
    main()
