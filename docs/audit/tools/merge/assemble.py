#!/usr/bin/env python3
"""Final assembly of the findings: decisions → docs/audit/findings.jsonl + evidence + report fragments.

  python3 assemble.py [--dry]      (--dry: no files are copied, sizes are only estimated)

Inputs : S/findings/*.jsonl (agents), S/merged/decisions.json (the orchestrator's merge decisions)
Outputs: OUT/findings.jsonl, OUT/evidence/**, S/merged/defects.md, S/merged/fixed.md, S/merged/counts.json
"""
import json, os, re, sys, glob, shutil, collections, io

S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
OUT = os.environ.get("AUDIT_OUT", S + "/out/docs/audit")
DRY = "--dry" in sys.argv
KEYS = ["id", "area", "route", "tracker_row", "kind", "severity", "title", "steps", "expected", "actual", "evidence", "probable_file", "suggested_fix", "effort"]
SEV = ["critical", "high", "medium", "low"]
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}")
ALLOWED_AT = re.compile(r"@(font-face|media|import|supports|keyframes|layer|theme|apply|tailwindcss|playwright|types|vitejs|tanstack|supabase|radix-ui|anthropic-ai|u|param|returns?)\b")
SECRETISH = re.compile(r"(eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}|sb_(?:publishable|secret)_[A-Za-z0-9_-]{10,}|gh[pousr]_[A-Za-z0-9]{20,}|data-token=\"[^\"]+\"|<removed>;\s]+)")
NEVER_COPY = re.compile(r"(shared/live/home\.html|agents/A8b/(raw|live/dl)/|\.zip$|\.pdf$|agents/A14/.*\.png$|agents/(A8a|A8b|A15)/.*(admin|people|emails|waiting|pending|blocked).*\.(png|jpg)$|agents/A8b/rawview/.*\.png$|/work/shots/6-admin|/work/shots/9-admin|/work/shots/7-admin)")
PATH = re.compile(r"(?:/tmp/claude-0/s/691897617006/scratchpad/audit/|\bS/)?\b((?:agents|shared|lock)/[A-Za-z0-9_./@%+\-]+)")
SRCNEW = re.compile(r"(?:/tmp/claude-0/s/691897617006/scratchpad/audit/|\bS/)?src-new/")
IMG_MAX_W, IMG_MAX_H, IMG_Q = 1100, 3600, 62
TEXT_MAX = 120_000
PER_FINDING = {"critical": 6, "high": 4, "medium": 2, "low": 0}

sys.path.insert(0, S + "/tools")
import merge  # noqa: E402


def scrub(s):
    """no e-mail address, no token, in anything that is written out"""
    if not isinstance(s, str):
        return s
    s = SECRETISH.sub("<removed>", s)
    s = re.sub(r"pub-[0-9a-f]{20,}\.r2\.dev", "pub-<bucket>.r2.dev", s)   # the hosting's storage host, as in the page source
    def rep(m):
        return m.group(0) if ALLOWED_AT.search(m.group(0)) else "<address>"
    return EMAIL.sub(rep, s)


def load_decisions():
    p = S + "/merged/decisions.json"
    d = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    for k in ("drop", "merge", "severity", "kind", "title", "append_actual", "area", "tracker_row"):
        d.setdefault(k, {})
    return d


SECOND = {}
copied = {}          # scratch-relative path → repo-relative path (or None when not copied)
stats = collections.Counter()


def copy_evidence(rel):
    """rel = path relative to S. Returns the path to cite."""
    rel = os.path.normpath(rel.rstrip(".,;:)"))
    if rel.startswith("..") or os.path.isabs(rel):          # never outside the scratch folder
        return None
    if rel in copied:
        return copied[rel]
    if re.match(r"^(findings|matrix|connections|notes|reports)/[^/]+$", rel):   # a reviewer's own file: already saved
        copied[rel] = "docs/audit/reviewers/" + rel
        return copied[rel]
    src = os.path.join(S, rel)
    cite = None
    if os.path.isfile(src) and not NEVER_COPY.search(rel):
        ext = os.path.splitext(rel)[1].lower()
        dst_rel = "evidence/" + re.sub(r"^agents/", "", rel)
        if ext in (".png", ".jpg", ".jpeg", ".webp"):
            dst_rel = os.path.splitext(dst_rel)[0] + ".jpg"
            try:
                if not DRY and os.environ.get("AUDIT_KEEP_EVIDENCE") and os.path.exists(os.path.join(OUT, dst_rel)) and os.path.getmtime(os.path.join(OUT, dst_rel)) >= os.path.getmtime(src):
                    stats["bytes"] += os.path.getsize(os.path.join(OUT, dst_rel))
                elif not DRY:
                    from PIL import Image
                    im = Image.open(src).convert("RGB")
                    w, h = im.size
                    if h > IMG_MAX_H * (w / min(w, IMG_MAX_W)):
                        im = im.crop((0, 0, w, int(IMG_MAX_H * (w / min(w, IMG_MAX_W)))))
                        w, h = im.size
                    if w > IMG_MAX_W:
                        im = im.resize((IMG_MAX_W, max(1, int(h * IMG_MAX_W / w))), Image.LANCZOS)
                    os.makedirs(os.path.dirname(os.path.join(OUT, dst_rel)), exist_ok=True)
                    im.save(os.path.join(OUT, dst_rel), "JPEG", quality=IMG_Q, optimize=True, progressive=True)
                    stats["bytes"] += os.path.getsize(os.path.join(OUT, dst_rel))
                else:
                    stats["bytes"] += min(os.path.getsize(src) // 4, 160_000)
                stats["images"] += 1
                cite = "docs/audit/" + dst_rel
            except Exception as e:  # unreadable image
                stats["image_errors"] += 1
        elif ext in (".json", ".jsonl", ".txt", ".log", ".md", ".tsv", ".csv", ".hdr", ".result", ".diff", ".html", ".sh", ".py", ".cjs", ".mjs", ".js", ""):
            size = os.path.getsize(src)
            try:
                raw = open(src, encoding="utf-8", errors="replace").read(TEXT_MAX + 1)
            except Exception:
                raw = None
            if raw is not None:
                cut = len(raw) > TEXT_MAX
                text = scrub(raw[:TEXT_MAX]) + ("\n… (cut by the reviewer: the file had %d bytes)\n" % size if cut else "")
                if ext in (".html", ".py", ".cjs", ".mjs", ".js", ".sh", ""):
                    dst_rel += ".txt"
                if not DRY:
                    os.makedirs(os.path.dirname(os.path.join(OUT, dst_rel)), exist_ok=True)
                    open(os.path.join(OUT, dst_rel), "w", encoding="utf-8").write(text)
                stats["bytes"] += len(text.encode("utf-8"))
                stats["texts"] += 1
                cite = "docs/audit/" + dst_rel
    copied[rel] = cite
    return cite


def rewrite_evidence(ev, sev):
    """scratch paths → kept copies (as far as the severity allows) or 'scratch:' pointers"""
    budget = [PER_FINDING.get(sev, 0)]
    ev = SRCNEW.sub("", ev)                                   # S/src-new/HANDOFF.md:7 → HANDOFF.md:7 (newest commit)

    def rep(m):
        rel = m.group(1)
        tail = ""
        while rel and rel[-1] in ".,;:)":
            tail = rel[-1] + tail
            rel = rel[:-1]
        rel = os.path.normpath(rel)
        if rel.startswith("..") or os.path.isabs(rel):
            return "scratch:" + m.group(1)
        full = os.path.join(S, rel)
        if re.match(r"^(findings|matrix|connections|notes|reports)/[^/]+$", rel) and os.path.isfile(full):
            return "docs/audit/reviewers/" + rel + tail
        if os.path.isfile(full) and (rel in copied and copied[rel] or budget[0] > 0):
            had = rel in copied
            cite = copy_evidence(rel)
            if cite:
                if not had:
                    budget[0] -= 1
                return cite + tail
        return "scratch:" + rel + tail
    return PATH.sub(rep, ev)


def main():
    global SECOND
    try:
        import second_look
        SECOND = second_look.load()
    except Exception:
        SECOND = {}
    d = load_decisions()
    fs, problems = merge.all_findings()
    # re-check against the newest commit: the orchestrator's own note > a helper's look at release 14 > the reviewer's
    # own note when it names release 14 > the mechanical statement (files unchanged) > the reviewer's older note
    auto, helper = {}, {}
    try:
        auto = json.load(open(S + "/merged/recheck_auto.json", encoding="utf-8"))
    except Exception:
        auto = {}
    for p in sorted(glob.glob(S + "/recheck/R*.jsonl")):
        if p.endswith("_doc_errors.jsonl"):
            continue
        for line in open(p, encoding="utf-8"):
            try:
                o = json.loads(line)
            except Exception:
                continue
            if isinstance(o, dict) and o.get("id") and o.get("state"):
                st = str(o["state"]).strip().lower()
                lead = "fixed at 1814c1f3c" if st.startswith("fixed") else ("changed at 1814c1f3c" if st.startswith("changed") else "still present at 1814c1f3c")
                helper[str(o["id"])] = lead + ": " + str(o.get("text", "")).strip()
    by = {f["id"]: f for f in fs}
    dup_of = {}
    for keep, dups in d["merge"].items():
        for x in dups:
            dup_of[x] = keep
    unknown = [i for i in list(d["drop"]) + list(d["merge"]) + list(dup_of) + list(d["severity"]) if i not in by]
    out, fixed, dropped = [], [], []
    for f in fs:
        i = f["id"]
        extra = f.pop("extra", {}) or {}
        own = str(extra.get("recheck") or "")
        if i in d.get("recheck", {}):  # the orchestrator's own re-check against the newest commit wins
            f["recheck"] = d["recheck"][i]
        elif i in helper:
            f["recheck"] = helper[i]
        elif own and re.search(r"1814c1f|release 14", own):
            f["recheck"] = own
        elif i in auto:
            f["recheck"] = auto[i]
        else:
            f["recheck"] = own
        f["seen_at"] = str(extra.get("seen_at") or "")
        for k in ("severity", "kind", "title", "area", "tracker_row"):
            if i in d[k]:
                f[k] = d[k][i]
        if i in d["append_actual"]:
            f["actual"] = (f["actual"].rstrip() + " " + d["append_actual"][i]).strip()
        if i in d["drop"]:
            dropped.append((i, d["drop"][i], f["title"]))
            continue
        if i in dup_of:
            continue
        if f["recheck"].lower().startswith("fixed"):
            fixed.append(f)
            continue
        out.append(f)
    for keep, dups in d["merge"].items():
        if keep in by and keep not in d["drop"]:
            by[keep]["also_reported_by"] = [x for x in dups if x in by]
    rank = {x: n for n, x in enumerate(d.get("rank", []))}
    out.sort(key=lambda f: (SEV.index(f["severity"]), rank.get(f["id"], 10_000), f["area"], f["id"]))
    if not DRY:
        if not os.environ.get("AUDIT_KEEP_EVIDENCE"):
            shutil.rmtree(OUT + "/evidence", ignore_errors=True)
        os.makedirs(OUT, exist_ok=True)
    lines = []
    for f in out:
        f["evidence"] = rewrite_evidence(f["evidence"], f["severity"])
        o = {k: scrub(f.get(k, "")) for k in KEYS}
        o["reported_by"] = f["agent"]
        if f.get("also_reported_by"):
            o["also_reported_by"] = f["also_reported_by"]
        if f.get("recheck"):
            o["recheck"] = scrub(f["recheck"])
        if f.get("seen_at"):
            o["seen_at"] = scrub(f["seen_at"])
        if d.get("severity_why", {}).get(f["id"]):
            o["severity_note"] = d["severity_why"][f["id"]]
        if d.get("related", {}).get(f["id"]):
            o["related"] = d["related"][f["id"]]
        sl = SECOND.get(f["id"]) or next((SECOND[x] for x in f.get("also_reported_by", []) if x in SECOND), None)
        if sl:
            txt = f"{sl.get('verdict', '')} — {sl.get('saw', '')}".strip(" —")
            if sl.get("note"):
                txt += " Note: " + str(sl["note"])
            txt += f" (tried again by a second reviewer, {sl.get('by', '')}, on {sl.get('build', 'the newest build')}"
            if sl.get("severity") and str(sl["severity"]).split()[0].lower() != o["severity"]:
                txt += f"; that reviewer's own grading: {sl['severity']}"
            txt += ")"
            o["second_look"] = scrub(txt)
        lines.append(o)
    if not DRY:
        with open(OUT + "/findings.jsonl", "w", encoding="utf-8") as fh:
            for o in lines:
                fh.write(json.dumps(o, ensure_ascii=False) + "\n")
    os.makedirs(S + "/merged", exist_ok=True)

    # ---------------------------------------------------------------- report fragments
    def cell(s):
        return scrub(str(s or "")).replace("|", "\\|").replace("\n", " ").strip()
    md = []
    for sev in ("critical", "high"):
        group = [o for o in lines if o["severity"] == sev]
        md.append(f"\n### {sev.capitalize()} ({len(group)})\n")
        for o in group:
            also = (" · also reported as " + ", ".join(o["also_reported_by"])) if o.get("also_reported_by") else ""
            md.append(f"#### {o['id']} — {o['title']}\n")
            md.append(f"- **Where:** `{o['route'] or '—'}` · tracker row {o['tracker_row'] or '—'} · kind: {o['kind']} · effort: {o['effort'] or '—'}{also}")
            md.append(f"- **Steps:** {o['steps']}")
            md.append(f"- **Expected:** {o['expected']}")
            md.append(f"- **Actual:** {o['actual']}")
            md.append(f"- **Evidence:** {o['evidence']}")
            if o.get("recheck"):
                md.append(f"- **Newest commit:** {o['recheck']}")
            if o.get("second_look"):
                md.append(f"- **Second look:** {o['second_look']}")
            md.append(f"- **Probable file:** {o['probable_file'] or '—'}")
            md.append(f"- **Suggested fix:** {o['suggested_fix']}\n")
    group = [o for o in lines if o["severity"] == "medium"]
    md.append(f"\n### Medium ({len(group)})\n")
    md.append("| Id | Where | Kind | Finding | What happens | Suggested fix | Effort |")
    md.append("|---|---|---|---|---|---|---|")
    for o in group:
        md.append(f"| {o['id']} | `{cell(o['route'])[:60]}` | {o['kind']} | {cell(o['title'])} | {cell(o['actual'])[:420]}{'…' if len(o['actual']) > 420 else ''} | {cell(o['suggested_fix'])[:300]}{'…' if len(o['suggested_fix']) > 300 else ''} | {o['effort']} |")
    group = [o for o in lines if o["severity"] == "low"]
    md.append(f"\n### Low ({len(group)})\n")
    md.append("| Id | Where | Kind | Finding | Effort |")
    md.append("|---|---|---|---|---|")
    for o in group:
        md.append(f"| {o['id']} | `{cell(o['route'])[:50]}` | {o['kind']} | {cell(o['title'])} | {o['effort']} |")
    open(S + "/merged/defects.md", "w", encoding="utf-8").write("\n".join(md) + "\n")
    fx = ["| Id | Where | Finding at the reviewed commit | At the newest commit |", "|---|---|---|---|"]
    for f in fixed:
        fx.append(f"| {f['id']} | `{cell(f['route'])[:50]}` | {cell(f['title'])} | {cell(f['recheck'])} |")
    open(S + "/merged/fixed.md", "w", encoding="utf-8").write("\n".join(fx) + "\n")
    counts = {
        "kept": len(lines), "fixed_meanwhile": len(fixed), "dropped": len(dropped), "merged_duplicates": len(dup_of),
        "raw": len(fs),
        "by_severity": {s: sum(1 for o in lines if o["severity"] == s) for s in SEV},
        "by_kind": dict(collections.Counter(o["kind"] for o in lines).most_common()),
        "by_area": dict(sorted(collections.Counter(o["area"] for o in lines).items())),
        "area_x_severity": {a: {s: sum(1 for o in lines if o["area"] == a and o["severity"] == s) for s in SEV} for a in sorted({o["area"] for o in lines})},
        "evidence": dict(stats),
    }
    json.dump(counts, open(S + "/merged/counts.json", "w"), indent=1)
    print(json.dumps(counts, indent=1))
    if unknown:
        print("decisions name unknown ids:", unknown)
    if problems:
        print("problems:", problems[:20])
    print("dropped:", [(i, r[:60]) for i, r, _ in dropped][:40])


if __name__ == "__main__":
    main()
