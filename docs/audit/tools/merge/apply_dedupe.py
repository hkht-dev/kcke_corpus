#!/usr/bin/env python3
"""Turns the helpers' duplicate clusters (merged/dups_D*.json) into merge decisions.

  python3 apply_dedupe.py            show what would be merged (and the questions raised)
  python3 apply_dedupe.py --write    write merged/decisions.json  (keys: merge, append_actual, related)
The orchestrator's own choices in merged/dedupe_overrides.json win:
  {"keep": {"A9a-01": ["A13-06","A2a-01"]}, "never": [["A3b-03","A10c-13"]], "prefer": ["A12-02", …]}
"""
import json, os, re, sys, glob, collections
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
sys.path.insert(0, S + "/tools")
import merge, assemble, second_look  # noqa

SEVN = {"critical": 0, "high": 1, "medium": 2, "low": 3}


def main():
    write = "--write" in sys.argv
    d = assemble.load_decisions()
    ov = {}
    if os.path.exists(S + "/merged/dedupe_overrides.json"):
        ov = json.load(open(S + "/merged/dedupe_overrides.json", encoding="utf-8"))
    fs, _ = merge.all_findings()
    by = {f["id"]: f for f in fs}
    sev = lambda i: d["severity"].get(i, by[i]["severity"])
    SL = second_look.load()
    never = [set(x) for x in ov.get("never", [])]
    prefer = {x: n for n, x in enumerate(ov.get("prefer", []))}
    parent = {}
    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    def union(a, b):
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra
    adds = collections.defaultdict(list)
    whys = collections.defaultdict(list)
    keepvotes = collections.Counter()
    skipped = []
    clusters = []
    for p in sorted(glob.glob(S + "/merged/dups_D*.json")):
        try:
            j = json.load(open(p, encoding="utf-8"))
        except Exception as e:
            print("unreadable:", p, e); continue
        for c in j.get("clusters", []):
            c["_by"] = os.path.basename(p)[5:-5]
            clusters.append(c)
    for k, v in ov.get("keep", {}).items():
        clusters.append({"keep": k, "merge": v, "why": "orchestrator", "add": "", "_by": "O", "_mine": True})
    for k, v in d.get("merge", {}).items():      # earlier decisions stay
        clusters.append({"keep": k, "merge": v, "why": "orchestrator (earlier)", "add": "", "_by": "O", "_mine": True})
    for c in clusters:
        keep = str(c.get("keep", "")).strip()
        ms = [str(x).strip() for x in (c.get("merge") or [])]
        why = str(c.get("why", ""))
        if keep not in by:
            skipped.append((keep, ms, "unknown keep id")); continue
        if "FIRST PASS" in why and not c.get("_mine") and "--accept-first-pass" not in sys.argv:
            skipped.append((keep, ms, "first pass only (texts not compared)")); continue
        for m in ms:
            if m not in by:
                skipped.append((keep, [m], "unknown id")); continue
            if (by[m]["kind"] == "idea") != (by[keep]["kind"] == "idea"):
                skipped.append((keep, [m], "idea and defect are not merged")); continue
            if any({keep, m} <= n for n in never):
                skipped.append((keep, [m], "kept apart by the orchestrator")); continue
            union(keep, m)
            whys[frozenset((keep, m))].append(f"{c['_by']}: {why[:160]}")
        keepvotes[keep] += 2 if c.get("_mine") else 1
        if c.get("add"):
            adds[keep].append((set(ms), str(c["add"]).strip(), c["_by"]))
    groups = collections.defaultdict(list)
    for x in list(parent):
        groups[find(x)].append(x)
    merge_out, add_out = {}, {}
    for root, ids in groups.items():
        if len(ids) < 2:
            continue
        # the one to keep: the orchestrator's preference, then severity, then a second look, then the helpers' votes
        ids.sort(key=lambda i: (prefer.get(i, 999), SEVN[sev(i)], 0 if i in SL else 1, -keepvotes[i], i))
        k = ids[0]
        merge_out[k] = sorted(ids[1:])
        # one helper's text per merged finding: take the texts that cover the most merged ids first, and a further
        # text only when it covers a merged id that no chosen text covers (two helpers often describe the same pair)
        cand = [x for i in ids for x in adds.get(i, [])]
        cand.sort(key=lambda x: (-len(x[0] & set(ids)), -len(x[1])))
        covered, a = set(), []
        for cov, t, _who in cand:
            c2 = (cov & set(ids)) - {k}
            if t and c2 and not c2 <= covered and t not in a:
                a.append(t)
                covered |= c2
        mine = ov.get("add", {}).get(k)
        if mine:
            a.append(mine)
        if a:
            add_out[k] = " ".join(a)
    rel = collections.defaultdict(set)
    for p in sorted(glob.glob(S + "/merged/dups_D*.json")):
        try:
            j = json.load(open(p, encoding="utf-8"))
        except Exception:
            continue
        for r in j.get("related", []):
            ids = [str(x) for x in r.get("ids", []) if str(x) in by]
            for i in ids:
                rel[i].update(x for x in ids if x != i)
    gone = {x for v in merge_out.values() for x in v}
    canon = {x: k for k, v in merge_out.items() for x in v}
    related = {}
    for i, others in rel.items():
        if i in gone:
            continue
        o2 = sorted({canon.get(x, x) for x in others} - {i})
        if o2:
            related[i] = o2[:8]
    print(f"clusters: {len(merge_out)} · findings merged away: {len(gone)} · with added text: {len(add_out)} · related links: {len(related)} · skipped: {len(skipped)}")
    for k, v in sorted(merge_out.items()):
        print(f"\n{k} [{sev(k)}] {by[k]['title'][:120]}")
        for m in v:
            flag = "  !! higher severity merged away" if SEVN[sev(m)] < SEVN[sev(k)] else ""
            print(f"   ← {m} [{sev(m)}] {by[m]['title'][:110]}{flag}")
    if skipped:
        print("\nskipped:")
        for k, ms, why in skipped:
            print("  ", k, ms, "—", why)
    if write:
        d["merge"] = merge_out
        for k, t in add_out.items():
            prev = d["append_actual"].get(k, "")
            note = "Also (from the findings merged into this one): " + t
            if note not in prev:
                d["append_actual"][k] = (prev + " " + note).strip()
        d["related"] = related
        json.dump(d, open(S + "/merged/decisions.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("\nwritten: merged/decisions.json")


if __name__ == "__main__":
    main()
