#!/usr/bin/env python3
"""Which findings still need a look at the newest commit (1814c1f3c)?

Files changed after the reviewed commit are few (see CH13, CH14). A finding whose cited files are all unchanged is
"still present — files byte-identical" by construction; a finding that cites a changed file (or whose page was
changed) needs the reviewer's own re-check, or a new one.

  python3 recheck_auto.py            → merged/recheck_auto.json  {id: text}   (the mechanical statements)
                                       merged/recheck_needed.tsv              (what still needs a look)
"""
import json, re, sys, subprocess, collections
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
sys.path.insert(0, S + "/tools")
import merge, assemble  # noqa
REPO = "/home/user/kcke_corpus"
EXCL = [".", ":!public/corpus", ":!data", ":!public/index", ":!public/kg", ":!public/pagefind"]
def changed(a, b):
    return set(subprocess.run(["git", "-C", REPO, "diff", "--name-only", a, b, "--"] + EXCL, capture_output=True, text=True).stdout.split())
CH13 = changed("4274632bd", "c2ee82182")
CH14 = changed("c2ee82182", "1814c1f3c")
PATHRE = re.compile(r"(?<![\w/.-])((?:src|scripts|docs|lovable|supabase|public|\.github)/[\w./@\-\[\]]+|(?:HANDOFF|README|CLAUDE)\.md|index\.html|package\.json)")
ROUTE13 = re.compile(r"^/(lectures|qa|letters|people)(/|$|\?| )")       # pages whose files changed in releases 12–13
ROUTE14 = re.compile(r"^/(login)(/|$|\?| )|sign-in page|signed out", re.I)


def cited(f):
    txt = " ".join(str(f.get(k) or "") for k in ("probable_file", "evidence", "suggested_fix", "actual"))
    out = set()
    for m in PATHRE.finditer(txt):
        p = m.group(1).rstrip(".,;:)")
        p = re.sub(r":\d[\d,\-–: ]*$", "", p)
        out.add(p)
    return out


def main():
    d = assemble.load_decisions()
    fs, _ = merge.all_findings()
    auto, need = {}, []
    stat = collections.Counter()
    for f in fs:
        i = f["id"]
        rc = d.get("recheck", {}).get(i) or str((f.get("extra") or {}).get("recheck") or "")
        c = cited(f)
        in13, in14 = sorted(c & CH13), sorted(c & CH14)
        r13 = bool(ROUTE13.search(f["route"] or "")) or "TimeLens" in " ".join(c)
        r14 = bool(ROUTE14.search((f["route"] or "") + " " + (f["title"] or "")))
        has14 = bool(re.search(r"1814c1f|release 14|4c23cd2|:4874", rc))
        if rc and has14:
            stat["reviewer re-check names release 14"] += 1
            continue
        if rc:
            if in14 or r14:
                need.append((i, "r14", f["kind"], f["route"], ",".join(in14) or "sign-in page", f["title"][:110]))
                stat["needs a look at release 14 (reviewer re-checked release 13 only)"] += 1
            else:
                auto[i] = rc.rstrip(". ") + ". Release 14 changed none of the files concerned."
                stat["reviewer re-check (release 13) + files unchanged in release 14"] += 1
            continue
        if in13 or in14 or r13 or r14:
            need.append((i, "r14" if (in14 or r14) and not (in13 or r13) else "r13+r14", f["kind"], f["route"], ",".join(in13 + in14) or "page changed", f["title"][:110]))
            stat["needs a look (cites a changed file or page; no re-check)"] += 1
        else:
            auto[i] = "still present at 1814c1f3c: none of the files concerned changed after the reviewed commit (not run again)"
            stat["mechanical: files unchanged"] += 1
    json.dump(auto, open(S + "/merged/recheck_auto.json", "w"), ensure_ascii=False, indent=0)
    open(S + "/merged/recheck_needed.tsv", "w", encoding="utf-8").write("\n".join(" | ".join(x) for x in need) + "\n")
    print(dict(stat)); print("CH13", len(CH13), "CH14", len(CH14))


if __name__ == "__main__":
    main()
