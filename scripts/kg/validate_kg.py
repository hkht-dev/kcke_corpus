#!/usr/bin/env python3
"""validate_kg.py — sanity-check public/kg/ against the contract in src/lib/kg.ts (stdlib only).

    python3 scripts/kg/validate_kg.py [--out public/kg] [--index public/index] [--corpus public/corpus/stage3] [--full]

Checks every file family exists and parses, field presence/types, id conventions, shard function, link integrity
(catalogue indexes -> shard files, concept ids -> shards, verse ids -> mirror), size limits. The asked family (asked/index.json,
its shards, asked/all.json) and timeline.json are checked item by item and recounted against the other families and the
stage-3 index. Exit code 1 on errors.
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
ASKED_KEYS = {"id": str, "q": str, "type": str, "who": str, "whoSlug": (str, type(None)), "talk": str, "seg": int, "d": (str, type(None)),
              "y": (int, type(None)), "loc": (str, type(None)), "place": (str, type(None)), "title": str, "cat": str, "a": list, "concepts": list,
              "tags": list, "review": bool}
ASKED_OPT = {"dp": str, "more": int, "dupOf": str}
ASKED_INDEX = {"total": int, "answered": int, "unanswered": int, "named": int, "withPerson": int, "talks": int, "byYear": dict, "answeredByYear": dict,
               "byCat": dict, "byType": dict, "byTag": list, "shards": list, "caps": dict, "notice": str}
ASKED_SHARD_MAX = 1500000        # bytes: the contract promises shards under ~1.5 MB
TOTAL_MB = 260                   # what `du -sh public/kg` may print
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


def year_of(row):
    """the year the digest files a talk / letter under: of its date, else of its partial date (dp)"""
    for x in (row.get("d"), row.get("dp")) if isinstance(row, dict) else ():
        if isinstance(x, str) and re.match(r"^[0-9]{4}", x) and x[:4] != "0000":
            return x[:4]
    return None


def check_asked(out, index_dir, man, units, searchable, rep):
    """asked/index.json + shards + all.json: every item, every total recounted, links into the other families"""
    adir = os.path.join(out, "asked")
    if not os.path.isfile(os.path.join(adir, "index.json")):
        err("asked/index.json missing")
        return
    idx = load(os.path.join(adir, "index.json"))
    for k, t in ASKED_INDEX.items():
        if k not in idx or not isinstance(idx[k], t) or isinstance(idx[k], bool):
            err("asked/index.json: %s missing or wrong type" % k)
            return
    caps = idx["caps"]
    for k in ("q", "a", "aLen", "concepts", "tags"):
        if not isinstance(caps.get(k), int):
            err("asked/index.json: caps.%s missing" % k)
            return
    ids = [s.get("id") for s in idx["shards"]]
    on_disk = {f[:-5] for f in os.listdir(adir) if f.endswith(".json")}
    if on_disk != set(ids) | {"index", "all"} or len(set(ids)) != len(ids):
        err("asked: shard list and files differ: %s" % sorted(on_disk ^ (set(ids) | {"index", "all"})))
    lect = load(os.path.join(index_dir, "lectures.json")) if os.path.isfile(os.path.join(index_dir, "lectures.json")) else None
    rows = {r["id"]: r for r in lect} if isinstance(lect, list) else None
    if rows is None:
        warns.append("index/lectures.json not found: talk metadata of the asked items not compared")
    pdir = os.path.join(index_dir, "people")
    tags_ok = {d["tag"] for d in man["domains"]}
    seen, segs = set(), {}
    cnt = {k: Counter() for k in ("year", "ansyear", "cat", "type", "tag")}
    tot = Counter()
    talks, order, last_key = set(), [], None
    for s in idx["shards"]:
        p = os.path.join(adir, "%s.json" % s.get("id"))
        if not os.path.isfile(p):
            err("asked: shard file %s missing" % s.get("id"))
            continue
        if os.path.getsize(p) > ASKED_SHARD_MAX:
            err("asked/%s.json is %.2f MB — over the 1.5 MB promised" % (s["id"], os.path.getsize(p) / 1e6))
        items = load(p)
        if not isinstance(items, list) or len(items) != s.get("n") or not items:
            err("asked/%s.json: not a list of n=%s items" % (s["id"], s.get("n")))
            continue
        dates = [it.get("d") or it.get("dp") for it in items if isinstance(it, dict) and (it.get("d") or it.get("dp"))]
        if (s.get("from"), s.get("to")) != ((min(dates), max(dates)) if dates else (None, None)):
            err("asked/%s.json: from/to of the index do not match the items" % s["id"])
        for it in items:
            where = "asked/%s.json %s" % (s["id"], it.get("id") if isinstance(it, dict) else "?")
            bad = [k for k, t in ASKED_KEYS.items() if k not in it or not isinstance(it[k], t) or (t is not bool and isinstance(it[k], bool))]
            bad += [k for k, t in ASKED_OPT.items() if k in it and not isinstance(it[k], t)]
            bad += sorted(set(it) - set(ASKED_KEYS) - set(ASKED_OPT))
            if bad:
                err("%s: fields missing, of the wrong type or unexpected: %s" % (where, bad))
                continue
            if it["id"] in seen:
                err("%s: id used twice" % where)
            seen.add(it["id"])
            m = re.match(r"^(.+)_S(\d{2,})_Q(\d{2,})$", it["id"])
            if not m or m.group(1) != it["talk"] or int(m.group(2)) != it["seg"]:
                err("%s: id is not {talk}_S{seg}_Q{n}" % where)
            if it["y"] != s.get("year") or (it["y"] is None) != (s["id"] == "undated") or (it["y"] is not None and not s["id"].startswith(str(it["y"]))):
                err("%s: year %r does not belong in shard %s" % (where, it["y"], s["id"]))
            if it["d"] is not None and (not re.match(r"^\d{4}-\d{2}-\d{2}$", it["d"]) or "dp" in it or it["y"] != int(it["d"][:4])):
                err("%s: d / dp / y disagree" % where)
            if it["d"] is None and it["y"] is not None and ("dp" not in it or it["y"] != int(it["dp"][:4])):
                err("%s: y without a date" % where)
            if not it["q"] or len(it["q"]) > caps["q"] or it["q"] != " ".join(it["q"].split()):
                err("%s: question text empty, over the cap or not trimmed" % where)
            if len(it["a"]) > caps["a"] or any(not isinstance(t, str) or not t or len(t) > caps["aLen"] for t in it["a"]):
                err("%s: answer caps exceeded or empty claim text" % where)
            if "more" in it and (it["more"] < 1 or len(it["a"]) != caps["a"]):
                err("%s: more without a full answer list" % where)
            if len(it["concepts"]) > caps["concepts"] or len(set(it["concepts"])) != len(it["concepts"]) or any(c not in searchable for c in it["concepts"]):
                err("%s: concept ids over the cap, repeated or not in concepts/search.json" % where)
            if len(it["tags"]) > caps["tags"] or len(set(it["tags"])) != len(it["tags"]) or any(t not in tags_ok for t in it["tags"]):
                err("%s: tags over the cap, repeated or not a manifest domain" % where)
            if it["whoSlug"] is not None and (not it["who"] or (os.path.isdir(pdir) and not os.path.isfile(os.path.join(pdir, it["whoSlug"] + ".json")))):
                err("%s: whoSlug %s without a name or without a person file" % (where, it["whoSlug"]))
            if not it["type"] or not it["cat"]:
                err("%s: empty type or cat" % where)
            if it["talk"] not in units["l"]:
                err("%s: talk has no unit file" % where)
            else:
                if it["talk"] not in segs:
                    segs[it["talk"]] = {pp.get("seg") for pp in load(os.path.join(out, "unit", "l", it["talk"] + ".json"))["parts"]}
                if it["seg"] not in segs[it["talk"]]:
                    err("%s: segment %s is not a part of unit/l/%s.json" % (where, it["seg"], it["talk"]))
            if rows is not None:
                r = rows.get(it["talk"])
                if r is None:
                    err("%s: talk not in index/lectures.json" % where)
                elif (it["d"], it.get("dp"), it["loc"], it["place"], it["title"], it["cat"], it.get("dupOf")) != (
                        r.get("d"), r.get("dp") if r.get("d") is None else None, r.get("loc"), r.get("place"), " ".join((r.get("t") or "").split()),
                        r.get("cat"), r.get("dupOf")):
                    err("%s: date / place / title / category differ from index/lectures.json" % where)
            key = (str(it["y"] or 9999), it["d"] or it.get("dp") or "9999", it["talk"], it["seg"], int(m.group(3)) if m else 0)
            if last_key is not None and key <= last_key:
                err("%s: items are not in date / talk / segment order" % where)
            last_key = key
            yk = str(it["y"]) if it["y"] is not None else "undated"
            cnt["year"][yk] += 1
            cnt["cat"][it["cat"]] += 1
            cnt["type"][it["type"]] += 1
            for t in it["tags"]:
                cnt["tag"][t] += 1
            if it["a"]:
                cnt["ansyear"][yk] += 1
            tot["named"] += 1 if it["who"] else 0
            tot["withPerson"] += 1 if it["whoSlug"] else 0
            talks.add(it["talk"])
            order.append((it, s["id"]))
    n = len(order)
    ans = sum(cnt["ansyear"].values())
    for k, v in (("total", n), ("answered", ans), ("unanswered", n - ans), ("named", tot["named"]), ("withPerson", tot["withPerson"]), ("talks", len(talks))):
        if idx[k] != v:
            err("asked/index.json: %s is %s, the shards hold %s" % (k, idx[k], v))
    if idx["byYear"] != dict(cnt["year"]) or {k: v for k, v in idx["answeredByYear"].items() if v} != dict(cnt["ansyear"]) or set(idx["answeredByYear"]) != set(idx["byYear"]):
        err("asked/index.json: byYear / answeredByYear do not match the shards")
    if idx["byCat"] != dict(cnt["cat"]) or idx["byType"] != dict(cnt["type"]) or {t: c for t, c in idx["byTag"]} != dict(cnt["tag"]):
        err("asked/index.json: byCat / byType / byTag do not match the shards")
    al = load(os.path.join(adir, "all.json"))
    if not (isinstance(al, dict) and isinstance(al.get("tags"), list) and isinstance(al.get("cats"), list) and isinstance(al.get("rows"), list)):
        err("asked/all.json: not {tags, cats, rows}")
    elif len(al["rows"]) != n:
        err("asked/all.json: %d rows, the shards hold %d items" % (len(al["rows"]), n))
    else:
        for row, (it, sid) in zip(al["rows"], order):
            ok = (isinstance(row, list) and len(row) == 8 and row[:5] == [it["id"], it["q"], it["y"], it["talk"], sid] and row[5] == (1 if it["a"] else 0)
                  and isinstance(row[6], int) and 0 <= row[6] < len(al["cats"]) and al["cats"][row[6]] == it["cat"] and isinstance(row[7], list)
                  and all(isinstance(x, int) and 0 <= x < len(al["tags"]) for x in row[7]) and [al["tags"][x] for x in row[7]] == it["tags"])
            if not ok:
                err("asked/all.json: row %r does not match its item in shard %s" % (row[:1], sid))
                break
    for f in ("index", "all"):
        if '"generatedAt"' in open(os.path.join(adir, f + ".json"), encoding="utf-8").read(4000):
            err("asked/%s.json carries a time stamp (the family must be byte-stable)" % f)
    ra = (rep or {}).get("asked")
    if ra and (ra.get("published") != n or ra.get("answered") != ans):
        err("build_report.json: asked.published / answered do not match the files")
    print("asked: %d questions in %d talks, %d answered, %d with a speaker label (%d with a person page); %d shards, largest %.2f MB; all.json %.2f MB" % (
        n, len(talks), ans, tot["named"], tot["withPerson"], len(idx["shards"]),
        max([os.path.getsize(os.path.join(adir, f)) for f in os.listdir(adir) if f not in ("all.json", "index.json")] or [0]) / 1e6,
        os.path.getsize(os.path.join(adir, "all.json")) / 1e6))


def check_timeline(out, index_dir, man, units, known, search, top):
    """timeline.json: aligned series, and every number recounted from the concept records, the domain files and the index"""
    p = os.path.join(out, "timeline.json")
    if not os.path.isfile(p):
        err("timeline.json missing")
        return
    tl = load(p)
    for k, t in (("years", list), ("units", dict), ("parts", dict), ("mentions", dict), ("concepts", list), ("domains", list), ("leftOut", dict), ("note", str)):
        if not isinstance(tl.get(k), t):
            err("timeline.json: %s missing or wrong type" % k)
            return
    if "generatedAt" in tl:
        err("timeline.json carries a time stamp (the file must be byte-stable)")
    years = tl["years"]
    ny = len(years)
    if not years or any(not isinstance(y, int) for y in years) or years != list(range(years[0], years[0] + ny)):
        err("timeline.json: years are not a gapless ascending run")
        return

    def series(o, where):
        ok = isinstance(o, dict) and all(isinstance(o.get(k), list) and len(o[k]) == ny and all(isinstance(x, int) and not isinstance(x, bool) and x >= 0 for x in o[k]) for k in ("l", "t"))
        if not ok:
            err("timeline.json: %s does not hold l and t series of %d non-negative numbers" % (where, ny))
        return ok

    if not all(series(tl[k], k) for k in ("units", "parts", "mentions")):
        return
    if any(tl["units"]["l"][i] + tl["units"]["t"][i] == 0 for i in (0, ny - 1)):
        err("timeline.json: the first or last year has no dated unit")
    lo = tl["leftOut"]
    if set(lo) != set("vltb") or any(not isinstance(lo[k].get(m), int) for k in lo for m in ("units", "parts", "mentions")):
        err("timeline.json: leftOut must give units / parts / mentions for v, l, t, b")
        return
    for k in ("l", "t"):
        if sum(tl["units"][k]) + lo[k]["units"] != man["units"][k]:
            err("timeline.json: %s units per year + left out != manifest.units" % k)
    for k in ("v", "b"):
        if lo[k]["units"] != man["units"][k]:
            err("timeline.json: leftOut.%s.units != manifest.units" % k)
    if "parts" in man and sum(sum(tl["parts"][k]) for k in "lt") + sum(lo[k]["parts"] for k in lo) != man["parts"]:
        err("timeline.json: parts per year + left out != manifest.parts")
    if sum(sum(tl["mentions"][k]) for k in "lt") + sum(lo[k]["mentions"] for k in lo) != man["counts"]["conceptMentions"]:
        err("timeline.json: mentions per year + left out != manifest.counts.conceptMentions")
    for i in range(ny):
        if tl["units"]["t"][i] != tl["parts"]["t"][i] or tl["units"]["l"][i] > tl["parts"]["l"][i]:
            err("timeline.json: %d: a letter is one part, a talk at least one" % years[i])
    # dated units recounted from the stage-3 index
    for kind, name in (("l", "lectures.json"), ("t", "letters.json")):
        ip = os.path.join(index_dir, name)
        if not os.path.isfile(ip):
            warns.append("index/%s not found: units per year not recounted" % name)
            continue
        yr = {r["id"]: year_of(r) for r in load(ip)}
        c = Counter(yr.get(u) for u in units[kind])
        if [c.get(str(y), 0) for y in years] != tl["units"][kind] or c.get(None, 0) != lo[kind]["units"] or any(k is not None and not years[0] <= int(k) <= years[-1] for k in c):
            err("timeline.json: units.%s does not match the dates in index/%s" % (kind, name))
    # concepts
    srow = {r[0]: r for r in search}
    tlab = {t["id"]: t["label"] for t in top}
    cs = tl["concepts"]
    if len(cs) > 400 or len({c.get("id") for c in cs}) != len(cs):
        err("timeline.json: more than 400 concepts or an id twice")
    last = None
    for c in cs:
        cid = c.get("id")
        if not (isinstance(cid, str) and isinstance(c.get("label"), str) and c["label"] and isinstance(c.get("type"), str) and isinstance(c.get("n"), int) and isinstance(c.get("all"), int)) or not series(c, "concept %s" % cid):
            err("timeline.json: concept %r incomplete" % cid)
            continue
        if cid not in srow or srow[cid][3] != c["all"] or srow[cid][2] != c["type"] or (cid in tlab and tlab[cid] != c["label"]):
            err("timeline.json: concept %s: label / type / all differ from concepts/search.json or top.json" % cid)
        if c["n"] != sum(c["l"]) + sum(c["t"]) or c["n"] > c["all"] or (last is not None and c["n"] > last):
            err("timeline.json: concept %s: n is not the sum of its series, exceeds all, or the list is not sorted" % cid)
        last = c["n"]
        rec = known.get(cid, {}).get("byYear")
        if rec is not None and {str(y): c["l"][i] + c["t"][i] for i, y in enumerate(years) if c["l"][i] + c["t"][i]} != rec:
            err("timeline.json: concept %s: series differ from byYear of its concept record" % cid)
        bk = known.get(cid, {}).get("byKind")
        if bk and (sum(c["l"]) > bk["l"] or sum(c["t"]) > bk["t"]):
            err("timeline.json: concept %s: more dated mentions than byKind has" % cid)
        if any(c[k][i] > tl["parts"][k][i] for k in "lt" for i in range(ny)):
            err("timeline.json: concept %s: more mentions in a year than there are parts" % cid)
    # the list is exactly the searchable concepts with the most dated mentions: none missing, none left out that has more, ties by id
    elig = [sum(v["byYear"].values()) for k, v in known.items() if k in srow and v.get("byYear")]
    if len(cs) != min(400, len(elig)):
        err("timeline.json: %d concepts listed, %d expected (the searchable concepts with dated mentions, 400 at most)" % (len(cs), min(400, len(elig))))
    if cs and all(isinstance(c.get("n"), int) and isinstance(c.get("id"), str) for c in cs):
        inl = {c["id"] for c in cs}
        best_out = max((sum(v.get("byYear", {}).values()) for k, v in known.items() if k not in inl and k in srow), default=0)
        if best_out > cs[-1]["n"]:
            err("timeline.json: a concept with %d dated mentions is left out while one with %d is listed" % (best_out, cs[-1]["n"]))
        order = [(-c["n"], c["id"]) for c in cs]
        if order != sorted(order):
            err("timeline.json: concepts are not ordered by dated mentions (most first), ties by id")
    # domains
    ds = tl["domains"]
    if [(d.get("tag"), d.get("slug"), d.get("all")) for d in ds] != [(d["tag"], d["slug"], d["n"]) for d in man["domains"]]:
        err("timeline.json: domains are not the manifest's domains (tag, slug, all) in the same order")
    for d in ds:
        if not series(d, "domain %s" % d.get("slug")) or d.get("n") != sum(d["l"]) + sum(d["t"]):
            err("timeline.json: domain %s: n is not the sum of its series" % d.get("slug"))
            continue
        dp = os.path.join(out, "domains", "%s.json" % d.get("slug"))
        if os.path.isfile(dp):
            dd = load(dp)
            if {str(y): d["l"][i] + d["t"][i] for i, y in enumerate(years) if d["l"][i] + d["t"][i]} != dd.get("byYear"):
                err("timeline.json: domain %s: series differ from byYear of domains/%s.json" % (d["slug"], d["slug"]))
            if sum(d["l"]) > dd["byKind"]["l"] or sum(d["t"]) > dd["byKind"]["t"]:
                err("timeline.json: domain %s: more dated parts than byKind has" % d["slug"])
        if any(d[k][i] > tl["parts"][k][i] for k in "lt" for i in range(ny)):
            err("timeline.json: domain %s: more tagged parts in a year than there are parts" % d.get("slug"))
    print("timeline: %d-%d, %d concepts (least: %d dated mentions), %d domains; dated units l=%d t=%d, left out v=%d b=%d l=%d t=%d" % (
        years[0], years[-1], len(cs), cs[-1]["n"] if cs else 0, len(ds), sum(tl["units"]["l"]), sum(tl["units"]["t"]),
        lo["v"]["units"], lo["b"]["units"], lo["l"]["units"], lo["t"]["units"]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "kg"))
    ap.add_argument("--corpus", default=os.path.join(ROOT, "public", "corpus", "stage3"))
    ap.add_argument("--index", default=os.path.join(ROOT, "public", "index"), help="stage-3 index (talk dates, titles, people) the asked family and the timeline are checked against")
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
    blocks = 0
    for dp, ds, fs in os.walk(out):                    # as `du -s` counts: allocated blocks of every file and directory
        blocks += os.lstat(dp).st_blocks
        blocks += sum(os.lstat(os.path.join(dp, f)).st_blocks for f in fs)
    du_mb = blocks * 512 / 1048576.0
    print("files: %d   total: %.1f MB (sum of bytes)   on disk: %.1f MiB (as du counts; budget %d)" % (nfiles, total / 1e6, du_mb, TOTAL_MB))
    if du_mb > TOTAL_MB + 0.5:                          # `du -sh` rounds up to the next whole M
        err("public/kg takes %.1f MiB on disk — over the %dM budget" % (du_mb, TOTAL_MB))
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

    # the audience's questions, knowledge over time
    rp = os.path.join(out, "build_report.json")
    rep = load(rp) if os.path.isfile(rp) else None
    try:
        check_asked(out, a.index, man, units, {r[0] for r in search}, rep)
    except Exception as e:
        err("asked: %s %s" % (type(e).__name__, e))
    try:
        check_timeline(out, a.index, man, units, known, search, top)
    except Exception as e:
        err("timeline: %s %s" % (type(e).__name__, e))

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
