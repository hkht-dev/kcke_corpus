#!/usr/bin/env python3
"""validate_kg.py — sanity-check public/kg/ against the contract in src/lib/kg.ts (stdlib only).

    python3 scripts/kg/validate_kg.py [--out public/kg] [--full]

Checks every file family exists and parses, field presence/types, id conventions, shard function, link integrity
(catalogue indexes -> shard files, concept ids -> shards, verse ids -> mirror), size limits. Exit code 1 on errors.
"""
import argparse, json, os, re, sys, unicodedata
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_COMB = re.compile("[̀-ͯ]")
fold = lambda s: _COMB.sub("", unicodedata.normalize("NFD", s)).lower()


def concept_shard(cid):
    s = re.sub(r"[^a-z0-9]", "", fold(re.sub(r"^[A-Za-z]+_", "", cid)))
    return (s[:2] or "__").ljust(2, "_")


PART_KEYS = {"seg": (int, type(None)), "tags": list, "summary": list, "concepts": list, "claims": list, "instr": list, "chains": list,
             "analogies": list, "refuted": list, "stories": list, "cites": list, "questions": list, "flags": list, "status": str}
SUB = {"claims": {"t": str, "type": str, "ev": str, "conf": int, "review": bool}, "instr": {"t": str, "type": str, "dom": list},
       "chains": {"title": str, "type": str, "steps": list}, "analogies": {"title": str, "text": str, "illustrates": str},
       "refuted": {"label": str, "text": str, "holder": str, "reply": str}, "stories": {"title": str, "text": str, "who": list, "where": list},
       "cites": {"ref": str, "id": (str, type(None)), "quote": str}}
CONCEPT_KEYS = {"id": str, "label": str, "type": str, "aliases": list, "sanskrit": list, "desc": str, "n": int, "byKind": dict, "byYear": dict,
                "byBook": dict, "tags": list, "related": list, "claims": list, "sources": list}
CATS = ["analogies", "refuted", "chains", "instructions", "stories", "questions"]
errors, warns = [], []


def err(m):
    if len(errors) < 60:
        errors.append(m)


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def check_src(s, where, units):
    if not (isinstance(s, list) and len(s) == 3 and s[0] in "vltb" and isinstance(s[1], str) and (s[2] is None or isinstance(s[2], int))):
        err("%s: bad KgSrc %r" % (where, s))
        return
    if units is not None and s[1] not in units[s[0]]:
        err("%s: KgSrc points to a missing unit file %r" % (where, s))


def check_unit(p, kind, uid, verse_ids):
    u = load(p)
    if u.get("id") != uid or u.get("kind") != kind or not isinstance(u.get("parts"), list) or not u["parts"]:
        err("%s: bad unit header" % p)
        return 0
    for part in u["parts"]:
        for k, t in PART_KEYS.items():
            if k not in part or not isinstance(part[k], t):
                err("%s: part.%s missing or wrong type" % (p, k))
        if set(part) - set(PART_KEYS):
            err("%s: unexpected part keys %s" % (p, set(part) - set(PART_KEYS)))
        if kind in "vt" and part.get("seg") is not None:
            err("%s: seg must be null for verses/letters" % p)
        if kind in "lb" and not isinstance(part.get("seg"), int):
            err("%s: seg must be a number for lectures/prose" % p)
        for k, spec in SUB.items():
            for it in part.get(k, []):
                for kk, tt in spec.items():
                    if kk not in it or not isinstance(it[kk], tt):
                        err("%s: %s[].%s missing or wrong type" % (p, k, kk))
        for c in part.get("concepts", []):
            if not (isinstance(c, list) and len(c) == 3 and all(isinstance(x, str) for x in c) and re.match(r"^[A-Za-z]+_[A-Za-z0-9]+$", c[0])):
                err("%s: bad concept triple %r" % (p, c))
        for c in part.get("cites", []):
            if c.get("id") is not None and verse_ids and c["id"] not in verse_ids:
                err("%s: cite id %s is not a mirror verse file" % (p, c["id"]))
        if len(part.get("questions", [])) > 8:
            err("%s: more than 8 questions" % p)
        for s in part.get("summary", []):
            if len(s) > 245:
                err("%s: summary longer than 240" % p)
        for c in part.get("claims", []):
            if len(c.get("t", "")) > 265:
                err("%s: claim longer than 260" % p)
    return len(u["parts"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "kg"))
    ap.add_argument("--corpus", default=os.path.join(ROOT, "public", "corpus", "stage3"))
    ap.add_argument("--full", action="store_true", help="parse every unit file (default: every 9th)")
    a = ap.parse_args()
    out = a.out
    verse_ids = set()
    vd = os.path.join(a.corpus, "verses")
    if os.path.isdir(vd):
        for b in os.listdir(vd):
            verse_ids.update(f[:-5] for f in os.listdir(os.path.join(vd, b)) if f.endswith(".json"))

    # sizes
    total, nfiles, big = 0, 0, []
    for dp, _, fs in os.walk(out):
        for f in fs:
            s = os.path.getsize(os.path.join(dp, f))
            total += s
            nfiles += 1
            big.append((s, os.path.relpath(os.path.join(dp, f), out)))
    big.sort(reverse=True)
    for s, f in big:
        if s > 5 * 1024 * 1024:
            err("file over 5 MB: %s (%.2f MB)" % (f, s / 1048576.0))
    print("files: %d   total: %.1f MB (sum of bytes)" % (nfiles, total / 1e6))
    print("largest:", ", ".join("%s %.2fMB" % (f, s / 1e6) for s, f in big[:5]))

    man = load(os.path.join(out, "manifest.json"))
    for k in ("generatedAt", "source", "units", "counts", "domains", "conceptTypes", "claimTypes", "review", "notice"):
        if k not in man:
            err("manifest.%s missing" % k)
    for k in ("concepts", "conceptMentions", "claims", "questions", "analogies", "refuted", "chains", "instructions", "stories", "citations"):
        if not isinstance(man.get("counts", {}).get(k), int):
            err("manifest.counts.%s missing" % k)
    src = load(os.path.join(out, "SOURCE.json"))
    if src.get("repo") != "zelarhq/kkce-kg-poc" or "generatedAt" not in src:
        err("SOURCE.json wrong")

    # units
    units = {}
    nparts = Counter()
    for kind in "vltb":
        d = os.path.join(out, "unit", kind)
        names = sorted(f[:-5] for f in os.listdir(d) if f.endswith(".json")) if os.path.isdir(d) else []
        units[kind] = set(names)
        if man["units"].get(kind) != len(names):
            err("manifest.units.%s=%s but %d unit files" % (kind, man["units"].get(kind), len(names)))
        for i, uid in enumerate(names):
            if a.full or i % 9 == 0:
                try:
                    nparts[kind] += check_unit(os.path.join(d, uid + ".json"), kind, uid, verse_ids)
                except Exception as e:
                    err("unit %s/%s: %s" % (kind, uid, e))
    not_mirror = [u for u in units["v"] if verse_ids and u not in verse_ids]
    if not_mirror:
        err("%d verse unit files are not named by a mirror verse stem, e.g. %s" % (len(not_mirror), not_mirror[:3]))
    print("units:", {k: len(v) for k, v in units.items()}, "parts checked:", dict(nparts))

    # concepts
    sdir = os.path.join(out, "concepts", "shard")
    known = {}
    for f in sorted(os.listdir(sdir)):
        sh = load(os.path.join(sdir, f))
        for cid, c in sh.items():
            if concept_shard(cid) != f[:-5]:
                err("concept %s is in shard %s but conceptShard() says %s" % (cid, f, concept_shard(cid)))
            if c.get("id") != cid:
                err("concept %s: id mismatch" % cid)
            for k, t in CONCEPT_KEYS.items():
                if k not in c or not isinstance(c[k], t):
                    err("concept %s: %s missing or wrong type" % (cid, k))
            if set(c.get("byKind", {})) != set("vltb"):
                err("concept %s: byKind keys" % cid)
            if len(c.get("related", [])) > 24 or len(c.get("claims", [])) > 12 or len(c.get("sources", [])) > 60:
                err("concept %s: list caps exceeded" % cid)
            if c.get("n", 0) < 2:
                err("concept %s has n < 2 in a shard" % cid)
            known[cid] = c
    print("concept records:", len(known), "in", len(os.listdir(sdir)), "shards")
    for cid, c in known.items():
        for r in c["related"]:
            if not (isinstance(r, list) and len(r) == 4 and r[0] in known):
                err("concept %s: related entry %r not resolvable" % (cid, r))
        for s in c["sources"]:
            check_src(s, "concept " + cid, units)
        for cl in c["claims"]:
            check_src(cl.get("src"), "concept claim " + cid, units)
    search = load(os.path.join(out, "concepts", "search.json"))
    last = 10 ** 9
    for row in search:
        if not (isinstance(row, list) and len(row) == 4 and row[3] >= 3 and row[0] in known):
            err("search row %r invalid / not in shards" % row)
        if row[3] > last:
            err("search.json not sorted by n desc")
        last = row[3]
    top = load(os.path.join(out, "concepts", "top.json"))
    slugs = {d["slug"] for d in man["domains"]} | {"general"}
    tids = set()
    for t in top:
        tids.add(t.get("id"))
        if not (isinstance(t.get("x"), (int, float)) and isinstance(t.get("y"), (int, float)) and -1 <= t["x"] <= 1 and -1 <= t["y"] <= 1):
            err("top %s: x/y out of range" % t.get("id"))
        if t.get("id") not in known or t.get("dom") not in slugs:
            err("top %s: unknown concept or dom %s" % (t.get("id"), t.get("dom")))
    links = load(os.path.join(out, "concepts", "links.json"))
    if len(links) > 12000:
        err("links.json has more than 12,000 links")
    for l in links:
        if l.get("s") not in tids or l.get("t") not in tids or not isinstance(l.get("w"), int) or not isinstance(l.get("rel"), str):
            err("link %r invalid" % l)
    print("search rows:", len(search), " top:", len(top), " links:", len(links), " rel types:", Counter(l["rel"] for l in links).most_common(6))

    # catalogues
    for name in CATS:
        idx = load(os.path.join(out, "catalog", name, "index.json"))
        n = 0
        on_disk = {f[:-5] for f in os.listdir(os.path.join(out, "catalog", name)) if f != "index.json"}
        if on_disk != {s["key"] for s in idx["shards"]}:
            err("catalog %s: index shards and files differ: %s" % (name, on_disk ^ {s["key"] for s in idx["shards"]}))
        for s in idx["shards"]:
            items = load(os.path.join(out, "catalog", name, s["key"] + ".json"))
            if len(items) != s["n"]:
                err("catalog %s/%s: n mismatch" % (name, s["key"]))
            n += len(items)
            for it in items:
                if not (isinstance(it.get("title"), str) and it["title"] and isinstance(it.get("text"), str) and isinstance(it.get("concepts"), list) and "d" in it):
                    err("catalog %s/%s: bad item %r" % (name, s["key"], str(it)[:120]))
                    break
                if len(it["text"]) > 405 or len(it["concepts"]) > 5:
                    err("catalog %s/%s: caps exceeded" % (name, s["key"]))
                if "extra" in it and not isinstance(it["extra"], list):
                    err("catalog %s/%s: extra must be a list" % (name, s["key"]))
                check_src(it.get("src"), "catalog %s/%s" % (name, s["key"]), units)
                for c in it["concepts"]:
                    if c not in known:
                        err("catalog %s/%s: concept %s not in shards" % (name, s["key"], c))
        if n != idx["total"]:
            err("catalog %s: total mismatch %d vs %d" % (name, n, idx["total"]))
        print("catalog %-12s total=%-7d shards=%d" % (name, idx["total"], len(idx["shards"])))

    # domains / review
    for d in man["domains"]:
        dd = load(os.path.join(out, "domains", d["slug"] + ".json"))
        for k in ("tag", "slug", "n", "byKind", "byYear", "topConcepts", "topSources"):
            if k not in dd:
                err("domain %s: %s missing" % (d["slug"], k))
        for s in dd.get("topSources", []):
            check_src(s, "domain " + d["slug"], units)
        for c in dd.get("topConcepts", []):
            if c[0] not in known:
                err("domain %s: concept %s not in shards" % (d["slug"], c[0]))
    rv = load(os.path.join(out, "review.json"))
    for k in ("status", "confidence", "flagsByTopic", "byCollection", "warnings"):
        if k not in rv:
            err("review.%s missing" % k)

    # spot checks named in the task
    def spot(desc, ok):
        print(("  ok   " if ok else "  FAIL ") + desc)
        if not ok:
            err("spot check failed: " + desc)
    p = os.path.join(out, "unit", "v", "BG_2_13.json")
    if os.path.exists(p):
        u = load(p)
        spot("unit/v/BG_2_13.json has claims and concepts", bool(u["parts"][0]["claims"]) and bool(u["parts"][0]["concepts"]))
    else:
        warns.append("unit/v/BG_2_13.json not present (limited run?)")
    lec = next((x for x in sorted(units["l"]) if True), None)
    multi = 0
    for x in sorted(units["l"])[:40]:
        u = load(os.path.join(out, "unit", "l", x + ".json"))
        if len(u["parts"]) > 2 and all(isinstance(pp["seg"], int) for pp in u["parts"]) and [pp["seg"] for pp in u["parts"]] == sorted(pp["seg"] for pp in u["parts"]):
            multi += 1
    spot("lecture units have several parts with ascending seg (%d of first 40)" % multi, multi > 0 or not units["l"])
    k = known.get("Concept_Krishna")
    if k:
        spot("Concept_Krishna is in shard '%s' with %d related, %d sources, n=%d" % (concept_shard("Concept_Krishna"), len(k["related"]), len(k["sources"]), k["n"]), bool(k["related"]) and bool(k["sources"]))
    else:
        warns.append("Concept_Krishna not found")
    for w in warns:
        print("  warn " + w)
    if errors:
        print("\n%d ERROR(S):" % len(errors))
        for e in errors:
            print("  - " + e)
        sys.exit(1)
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
