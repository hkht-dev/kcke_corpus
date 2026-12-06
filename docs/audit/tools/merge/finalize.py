#!/usr/bin/env python3
"""Last step: bring docs/audit into its final form (no commit, no push).
Copies the reviewers' latest files, the second-look and re-check files and the merge decisions; writes the README;
removes the automatic draft and the working-state note. Every text passes save_wip.public() (the address / token filter)."""
import os, sys, glob, shutil, io, contextlib
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
sys.path.insert(0, S + "/tools")
import save_wip as W  # noqa: E402
OUT = W.OUT

def main():
    try:
        import extract_reports
        with contextlib.redirect_stdout(io.StringIO()):
            extract_reports.main()
    except Exception as e:
        print("reports not extracted:", str(e)[:200])
    n = 0
    for kind, ext in (("findings", "jsonl"), ("matrix", "jsonl"), ("connections", "jsonl"), ("notes", "md")):
        for p in sorted(glob.glob(f"{S}/{kind}/*.{ext}")):
            W.copy_text(p, f"{OUT}/reviewers/{kind}/{os.path.basename(p)}", 2_000_000); n += 1
    for p in sorted(glob.glob(f"{S}/reports/*.md")):
        W.copy_text(p, f"{OUT}/reviewers/reports/{os.path.basename(p)}"); n += 1
    for p in sorted(glob.glob(S + "/verify/*.jsonl")):
        W.copy_text(p, f"{OUT}/reviewers/second-look/{os.path.basename(p)}", 2_000_000); n += 1
    for p in sorted(glob.glob(S + "/recheck/*.jsonl")):
        W.copy_text(p, f"{OUT}/reviewers/recheck/{os.path.basename(p)}", 2_000_000); n += 1
    # how the findings were merged: the helpers' duplicate clusters, the condensed tables, the orchestrator's decisions
    for name in ("dups_D1.json", "dups_D2.json", "dups_D3.json", "dedupe_overrides.json", "decisions.json", "matrix_overrides.json",
                 "matrix_short_M1.jsonl", "matrix_short_M2.jsonl", "matrix_short_M3.jsonl", "connections_short.jsonl", "recheck_auto.json"):
        if os.path.isfile(f"{S}/merged/{name}"):
            W.copy_text(f"{S}/merged/{name}", f"{OUT}/reviewers/merge/{name}", 2_000_000); n += 1
    for name in ("assemble.py", "merge.py", "apply_dedupe.py", "clean_adds.py", "my_decisions.py", "recheck_auto.py", "final_report.py",
                 "build_report.py", "build_roadmap.py", "rules_grid.py", "perf_table.py", "second_look.py", "finalize.py"):
        if os.path.isfile(f"{S}/tools/{name}"):
            W.copy_text(f"{S}/tools/{name}", f"{OUT}/tools/merge/{name}", 400_000); n += 1
    checks = {
        "live": ["shared/live/verify_live.txt", "shared/live/verify_live_r13.txt", "shared/live/liveprobe.txt", "shared/live/liveprobe_r13.txt", "shared/live/live_headers.txt",
                 "shared/live/probe_more.txt", "shared/live/probe_server_files_r13.txt", "shared/live/github_visibility.txt"] + sorted(os.path.relpath(p, S) for p in glob.glob(S + "/shared/live/*_r14*.txt")),
        "lock-local": ["lock/locktest.log", "lock/server_lock.log", "lock/smoke-approved.log", "lock/flows-approved.log", "lock/flows-approved/summary.txt"] + sorted(os.path.relpath(p, S) for p in glob.glob(S + "/lock/*r14*.log")),
        "suites-plain-build": ["agents/A11/smoke-all.log", "agents/A11/flows-desktop-1.log", "agents/A11/flows-desktop-2.log", "agents/A11/flows-mobile.log", "agents/A8a/release.log"],
        "delta": ["shared/delta/commits.txt", "shared/delta/tracker_rows_changed.txt"],
    }
    for folder, files in checks.items():
        for rel in files:
            if os.path.isfile(f"{S}/{rel}"):
                W.copy_text(f"{S}/{rel}", f"{OUT}/checks/{folder}/{os.path.basename(rel)}"); n += 1
    if os.path.isfile(S + "/shared/perf/quiet_new.log"):
        W.copy_text(S + "/shared/perf/quiet_new.log", OUT + "/checks/speed/quiet_machine_newest_build.log", 400_000)
    for src, name in ((S + "/agents/A9c/perf_measure.cjs", "perf_measure.cjs"), (S + "/tools/crawl.cjs", "crawl.cjs"), (S + "/tools/pw.cjs", "pw.cjs"),
                      (S + "/lock/crawl_locked.cjs", "crawl_locked.cjs")):
        if os.path.isfile(src):
            W.copy_text(src, f"{OUT}/tools/{name}", 400_000)
    W.put(OUT + "/README.md", W.public(open(S + "/merged/hand/README.md", encoding="utf-8").read()))
    for gone in ("AUDIT_REPORT_DRAFT.md", "STATE.md"):
        if os.path.exists(f"{OUT}/{gone}"):
            os.remove(f"{OUT}/{gone}")
    print("final folder written:", n, "files copied")

if __name__ == "__main__":
    main()
