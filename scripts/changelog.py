#!/usr/bin/env python3
"""Helpers for the sync of both mirrors (scripts/sync_corpus.sh, scripts/mirror_tool.py) — pure stdlib.

  changelog.py diff   --old SUMS --new SUMS --out-dir DIR      # write copy.list / delete.list, print counts
  changelog.py add    --old SUMS --new SUMS --commit SHA --commit-date ISO --out public/index/changelog.json
                      [--mirror texts|knowledge|auto] [--coverage public/index/stage4/summary.json]
  changelog.py source --out public/corpus/SOURCE.json --repo R --ref REF --commit SHA --commit-date ISO --path P
  changelog.py get    --file public/corpus/SOURCE.json --key commit
  changelog.py check  [--ack HANDOFF.md] [--strict]            # read-only guard for a release (exit 3 = stop)

SUMS files are `sha256sum` style: "<hex>  <relative path>" per line. changelog.json / changelog_stage4.json are lists
of SyncEntry (see src/lib/types.ts), newest first.

The sync guard (review idea A6a-34). Every entry a sync writes says, besides the counts and samples:
  byFolder    {folder: {added, changed, removed}} — the top folder of each path (verses, letters, kg_extracted_v8 …)
  unexpected  [{kind, n, say, stop?, samples}] — what a sync is not expected to do, in plain words:
                texts mirror:     source files removed (stop: the release waits), a verse file changed, a file
                                  outside the five collection folders or not JSON
                knowledge mirror: knowledge files removed, a file outside the four extraction folders, a name its
                                  folder does not use (e.g. "…_S01_rejected_empty.json")
  before      the watched counts of the coverage index (public/index/stage4/summary.json totals: orphans, unexpected
              names, quarantined, unreadable, empty) as they stood before this sync — the build that follows the
              sync writes the new ones, and `check` compares the two.
What's new shows `unexpected` under the sync ("Needs a look"). `check` is for scripts/release: it prints every
exception of the change logs and every watched count that rose since the newest sync, and exits 3 when one that stops
a release (texts removed, a watched count rose; with --strict: any) has not been acknowledged. To acknowledge, write
`sync-ack <commit>` (the first 7 or more characters of the sync's source commit) in HANDOFF.md, in the session log
entry that says what was looked at. Entries written before 6 December 2026 carry no `unexpected` and need nothing.
"""
import argparse
import datetime
import json
import os
import re
import sys

MAX_ENTRIES = 500
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# The folders a sync is expected to bring files into (the site reads these and nothing else).
TEXT_FOLDERS = ("verses", "lectures", "letters", "other_texts", "songs")
KG_FOLDERS = {  # extraction folder -> the end of every file name in it (src/lib/stage4.ts FOLDER / SUFFIX)
    "kg_extracted_v8": "_kg_v8_claude.json",
    "kg_extracted_v9_lectures": "_kg_v9_claude.json",
    "kg_extracted_v10_letters": "_kg_v10_claude.json",
    "kg_extracted_v10_prose": "_kg_v10_claude.json",
}
# Coverage counts (public/index/stage4/summary.json "totals") that a sync is not expected to raise.
WATCH = {
    "orphans": "knowledge files without their text",
    "unexpected": "knowledge files with a name their folder does not use",
    "quarantined": "knowledge files set aside upstream",
    "unreadable": "knowledge files that cannot be read",
    "empty": "empty knowledge files",
}
SAMPLES = 5


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def read_sums(path):
    out = {}
    if not path or not os.path.exists(path):
        return out
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip():
                continue
            sha, _, rel = line.partition("  ")
            if not rel:
                sha, _, rel = line.partition(" ")
            rel = rel.lstrip("*")
            if rel.startswith("./"):
                rel = rel[2:]
            out[rel] = sha.strip().lstrip("\\")
    return out


def diff(old, new):
    added = sorted(p for p in new if p not in old)
    removed = sorted(p for p in old if p not in new)
    changed = sorted(p for p in new if p in old and old[p] != new[p])
    return added, changed, removed


def write_json(path, obj, indent=None):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if indent:
            json.dump(obj, f, ensure_ascii=False, indent=indent)
            f.write("\n")
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


# ------------------------------------------------------------------------------------------------ the sync guard

def _top(path):
    p = re.sub(r"^(?:\./)+", "", path.replace("\\", "/")).lstrip("/")
    return p.split("/", 1)[0] if "/" in p else ""


def mirror_of(paths):
    """'knowledge' when the paths are those of the stage-4 mirror (kg_extracted_* folders), else 'texts'."""
    for p in paths:
        t = _top(p)
        if t:
            return "knowledge" if t.startswith("kg_extracted") else "texts"
    return "texts"


def _n(n, one, many):
    return "%d %s" % (n, one if n == 1 else many)


def _item(kind, rows, say, stop=False):
    it = {"kind": kind, "n": len(rows), "say": say, "samples": rows[:SAMPLES]}
    if stop:
        it["stop"] = True
    return it


def classify(added, changed, removed, mirror=None):
    """{"byFolder": {...}, "unexpected": [...]} for the changes of one sync (see the module docstring)."""
    mirror = mirror if mirror in ("texts", "knowledge") else mirror_of(list(added) + list(changed) + list(removed))
    by = {}
    for kind, rows in (("added", added), ("changed", changed), ("removed", removed)):
        for p in rows:
            f = _top(p) or "(top level)"
            by.setdefault(f, {})
            by[f][kind] = by[f].get(kind, 0) + 1
    out = []
    arrived = sorted(set(added) | set(changed))
    if mirror == "texts":
        if removed:
            out.append(_item("texts-removed", list(removed), "%s removed upstream: the text%s no longer in the library." % (
                _n(len(removed), "source file was", "source files were"), " is" if len(removed) == 1 else "s are"), stop=True))
        verses = [p for p in changed if _top(p) == "verses"]
        if verses:
            out.append(_item("verses-changed", verses, "%s changed upstream — a verse is not expected to change." % _n(len(verses), "verse file was", "verse files were")))
        outside = [p for p in arrived if _top(p) not in TEXT_FOLDERS]
        if outside:
            names = sorted({_top(p) or "(top level)" for p in outside})
            out.append(_item("unknown-folder", outside, "%s in a folder the site does not read (%s)." % (_n(len(outside), "file arrived", "files arrived"), ", ".join(names[:5]))))
        notjson = [p for p in arrived if _top(p) in TEXT_FOLDERS and not p.endswith(".json")]
        if notjson:
            out.append(_item("not-json", notjson, "%s not JSON." % _n(len(notjson), "new or changed source file is", "new or changed source files are")))
    else:
        if removed:
            out.append(_item("knowledge-removed", list(removed), "%s removed upstream." % _n(len(removed), "knowledge file was", "knowledge files were")))
        outside = [p for p in arrived if _top(p) not in KG_FOLDERS]
        if outside:
            names = sorted({_top(p) or "(top level)" for p in outside})
            out.append(_item("unknown-folder", outside, "%s in a folder the site does not read (%s)." % (_n(len(outside), "file arrived", "files arrived"), ", ".join(names[:5]))))
        odd = [p for p in arrived if _top(p) in KG_FOLDERS and not p.endswith(KG_FOLDERS[_top(p)])]
        if odd:
            out.append(_item("unexpected-name", odd, "%s a name %s folder does not use." % (
                _n(len(odd), "knowledge file has", "knowledge files have"), "its" if len(odd) == 1 else "their")))
    return {"byFolder": by, "unexpected": out}


def coverage_totals(path=None):
    """The watched counts of the coverage index as they stand now, or None when it cannot be read."""
    path = path or os.path.join(ROOT, "public/index/stage4/summary.json")
    try:
        with open(path, encoding="utf-8") as f:
            t = json.load(f).get("totals") or {}
    except (OSError, ValueError, AttributeError):
        return None
    out = {k: t[k] for k in WATCH if isinstance(t.get(k), int)}
    return out or None


def annotate(entry, added, changed, removed, mirror=None, coverage=None):
    """Add byFolder, unexpected and before (the coverage counts before this sync) to a change-log entry; returns it.
    Called by `add` below and by scripts/mirror_tool.py add_changelog()."""
    c = classify(added, changed, removed, mirror)
    entry["byFolder"] = c["byFolder"]
    entry["unexpected"] = c["unexpected"]
    before = coverage_totals(coverage)
    if before:
        entry["before"] = before
    return entry


# ------------------------------------------------------------------------------------------------ commands

def cmd_diff(a):
    old, new = read_sums(a.old), read_sums(a.new)
    added, changed, removed = diff(old, new)
    os.makedirs(a.out_dir, exist_ok=True)
    for name, rows in (("added.list", added), ("changed.list", changed), ("removed.list", removed),
                       ("copy.list", sorted(added + changed)), ("delete.list", removed)):
        with open(os.path.join(a.out_dir, name), "w", encoding="utf-8", newline="\n") as f:
            f.write("".join(r + "\n" for r in rows))
    with open(os.path.join(a.out_dir, "copy.list0"), "wb") as f:
        f.write(b"".join(r.encode("utf-8") + b"\0" for r in sorted(added + changed)))
    print(len(added), len(changed), len(removed), len(new))


def cmd_add(a):
    old, new = read_sums(a.old), read_sums(a.new)
    added, changed, removed = diff(old, new)
    if not (added or changed or removed) and not a.allow_empty:
        print("changelog: no file changes, nothing recorded")
        return
    entry = {
        "syncedAt": a.synced_at or now_iso(), "commit": a.commit, "commitDate": a.commit_date,
        "added": len(added), "changed": len(changed), "removed": len(removed), "total": len(new),
        "samples": {"added": added[:a.samples], "changed": changed[:a.samples], "removed": removed[:a.samples]},
    }
    annotate(entry, added, changed, removed, None if a.mirror == "auto" else a.mirror, a.coverage or None)
    log = []
    if os.path.exists(a.out):
        try:
            with open(a.out, encoding="utf-8") as f:
                log = json.load(f)
        except ValueError:
            log = []
    if not isinstance(log, list):
        log = []
    log.insert(0, entry)
    write_json(a.out, log[:MAX_ENTRIES])
    print("changelog: +%d added, %d changed, %d removed, %d total @ %s" % (len(added), len(changed), len(removed), len(new), a.commit[:12]))
    for u in entry["unexpected"]:
        print("changelog: needs a look — %s%s" % (u["say"], " (a release waits until it is acknowledged)" if u.get("stop") else ""))


def cmd_source(a):
    obj = {"repo": a.repo, "ref": a.ref, "commit": a.commit, "commitDate": a.commit_date, "path": a.path,
           "syncedAt": a.synced_at or now_iso()}
    for k, v in (("head", a.head), ("headDate", a.head_date), ("tree", a.tree)):
        if v:
            obj[k] = v
    write_json(a.out, obj, indent=2)


def cmd_get(a):
    try:
        with open(a.file, encoding="utf-8") as f:
            v = json.load(f).get(a.key)
    except (OSError, ValueError):
        v = None
    print(v if isinstance(v, str) else "")


def _load_log(path):
    try:
        with open(path, encoding="utf-8") as f:
            log = json.load(f)
    except (OSError, ValueError):
        return []
    return [e for e in log if isinstance(e, dict)] if isinstance(log, list) else []


def acks(path):
    """Commit prefixes acknowledged with `sync-ack <commit>` in the given file (HANDOFF.md by default)."""
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
    except OSError:
        return set()
    return {m.lower() for m in re.findall(r"sync-ack\s+`?([0-9a-fA-F]{7,40})", text)}


def is_acked(commit, acked):
    c = (commit or "").lower()
    return bool(c) and any(c.startswith(x) for x in acked)


def check(texts_log, knowledge_log, coverage, ack_file, strict=False):
    """(exceptions, blocking): every exception of both change logs, and the watched counts that rose since the newest
    sync. Reads only."""
    acked = acks(ack_file)
    found, blocking = [], 0
    newest = None
    for name, path in (("texts", texts_log), ("knowledge", knowledge_log)):
        for e in _load_log(path):
            if e.get("before") and (newest is None or str(e.get("syncedAt", "")) > str(newest.get("syncedAt", ""))):
                newest = e
            for u in e.get("unexpected") or []:
                ok = is_acked(e.get("commit"), acked)
                stops = bool(u.get("stop")) or strict
                found.append({"mirror": name, "syncedAt": e.get("syncedAt"), "commit": e.get("commit"), "say": u.get("say", u.get("kind")),
                              "stop": stops, "acknowledged": ok, "samples": u.get("samples") or []})
                blocking += int(stops and not ok)
    now = coverage_totals(coverage)
    if newest and now:
        ok = is_acked(newest.get("commit"), acked)
        for k, was in sorted(newest["before"].items()):
            if k in now and isinstance(was, int) and now[k] > was:
                found.append({"mirror": "knowledge", "syncedAt": newest.get("syncedAt"), "commit": newest.get("commit"),
                              "say": "%s rose from %d to %d since the sync." % (WATCH.get(k, k).capitalize(), was, now[k]),
                              "stop": True, "acknowledged": ok, "samples": []})
                blocking += int(not ok)
    return found, blocking


def cmd_check(a):
    found, blocking = check(a.texts_log, a.knowledge_log, a.coverage, a.ack, a.strict)
    if not found:
        print("sync guard: nothing unexpected in either change log")
        return 0
    for f in found:
        state = "acknowledged" if f["acknowledged"] else ("STOPS THE RELEASE" if f["stop"] else "needs a look")
        print("sync guard: [%s] %s sync of %s (%s): %s%s" % (state, f["mirror"], (f["syncedAt"] or "?")[:16].replace("T", " "),
              (f["commit"] or "?")[:12], f["say"], (" e.g. " + f["samples"][0]) if f["samples"] else ""))
    if blocking:
        print("sync guard: %d exception(s) stop the release until acknowledged: look at them, then write "
              "`sync-ack <commit>` in %s with what was found." % (blocking, os.path.relpath(a.ack, ROOT) if os.path.abspath(a.ack).startswith(ROOT + os.sep) else a.ack))
        return 3
    print("sync guard: nothing stops the release")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("diff")
    p.add_argument("--old", required=True)
    p.add_argument("--new", required=True)
    p.add_argument("--out-dir", required=True)
    p.set_defaults(fn=cmd_diff)
    p = sub.add_parser("add")
    p.add_argument("--old", default="")
    p.add_argument("--new", required=True)
    p.add_argument("--commit", required=True)
    p.add_argument("--commit-date", required=True)
    p.add_argument("--synced-at", default="")
    p.add_argument("--out", required=True)
    p.add_argument("--samples", type=int, default=20)
    p.add_argument("--allow-empty", action="store_true")
    p.add_argument("--mirror", choices=("texts", "knowledge", "auto"), default="auto")
    p.add_argument("--coverage", default="", help="coverage summary to take the counts before the sync from")
    p.set_defaults(fn=cmd_add)
    p = sub.add_parser("source")
    for flag in ("--out", "--repo", "--ref", "--commit", "--commit-date", "--path"):
        p.add_argument(flag, required=True)
    for flag in ("--head", "--head-date", "--tree", "--synced-at"):
        p.add_argument(flag, default="")
    p.set_defaults(fn=cmd_source)
    p = sub.add_parser("get")
    p.add_argument("--file", required=True)
    p.add_argument("--key", required=True)
    p.set_defaults(fn=cmd_get)
    p = sub.add_parser("check", help="read-only sync guard for a release: exit 3 when an exception is not acknowledged")
    p.add_argument("--texts-log", default=os.path.join(ROOT, "public/index/changelog.json"))
    p.add_argument("--knowledge-log", default=os.path.join(ROOT, "public/index/changelog_stage4.json"))
    p.add_argument("--coverage", default=os.path.join(ROOT, "public/index/stage4/summary.json"))
    p.add_argument("--ack", default=os.path.join(ROOT, "HANDOFF.md"))
    p.add_argument("--strict", action="store_true", help="every exception stops the release, not only removed texts and rising counts")
    p.set_defaults(fn=cmd_check)
    a = ap.parse_args()
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
