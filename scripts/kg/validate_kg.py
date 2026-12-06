#!/usr/bin/env python3
"""validate_kg.py — sanity-check public/kg/ against the contract in src/lib/kg.ts (stdlib only).

    python3 scripts/kg/validate_kg.py [--out public/kg] [--index public/index] [--corpus public/corpus/stage3] [--full]

Checks every file family exists and parses, field presence/types, id conventions, shard function, link integrity
(catalogue indexes -> shard files, concept ids -> shards, verse ids -> mirror), size limits. The asked family (asked/index.json,
its shards, asked/all.json) and timeline.json are checked item by item and recounted against the other families and the
stage-3 index. Exit code 1 on errors.

Checks that keep findings of the review of 6 Dec 2026 from coming back: every concept chip of a unit file says truly
whether its concept has a record (A5a-05); no catalogue entry whose title is an identifier, none written twice (A5b-02);
no machine id or cut name in the cast of a story (A5b-15); the asker and kind columns of asked/all.json equal the items
(A9c-04); every passage index points into its part's passages (U2 step 1).
"""
import argparse, json, os, re, sys, unicodedata
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_COMB = re.compile("[̀-ͯ]")
fold = lambda s: _COMB.sub("", unicodedata.normalize("NFD", s)).lower()
lkey = lambda s: re.sub(r"[^a-z0-9]+", " ", fold(s)).strip()          # a name with case, diacritics and punctuation set aside


def concept_shard(cid):
    s = re.sub(r"[^a-z0-9]", "", fold(re.sub(r"^[A-Za-z]+_", "", cid)))
    return (s[:2] or "__").ljust(2, "_")


PART_KEYS = {"seg": (int, type(None)), "tags": list, "summary": list, "concepts": list, "claims": list, "instr": list, "chains": list,
             "analogies": list, "refuted": list, "stories": list, "cites": list, "questions": list, "flags": list, "status": str}
PART_OPT = {"more": dict, "idp": str, "tier": str, "ps": list}          # what the part holds beyond what it shows; ids, tier, passages (U2 step 1)
ITEM_OPT = {"id": str, "pr": int, "tier": str, "p": int, "vb": int, "more": int}   # on claims, instr, chains, analogies, refuted, stories
UNIT_OPT = {"tier": str, "by": str, "byNote": str}                      # whose words a unit is, where not Śrīla Prabhupāda's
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
ASKED_OPT = {"dp": str, "more": int, "dupOf": str, "w": int, "note": str, "own": bool}
ASKED_INDEX = {"total": int, "answered": int, "unanswered": int, "named": int, "withPerson": int, "talks": int, "byYear": dict, "answeredByYear": dict,
               "byCat": dict, "byType": dict, "byTag": list, "shards": list, "caps": dict, "notice": str}
ASKED_SHARD_MAX = 1500000        # bytes: the contract promises shards under ~1.5 MB
TOTAL_MB = 456                   # what `du -sh public/kg` may print: the sum of the allowances (ALLOW_MB in scripts/build_kg.py)
IDLIKE = re.compile(r"^[A-Za-z0-9]+(?:_[A-Za-z0-9.-]+)+$")            # an identifier where a wording should be (A5b-02)
NODEID = re.compile(r"^[A-Z][A-Za-z]+_[A-Za-z0-9_]+$")                 # a node id where a name should be (A5b-15)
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


def check_passage(at, where):
    """[where in the text, the words, (speaker other than Śrīla Prabhupāda)]"""
    if not (isinstance(at, list) and len(at) in (2, 3) and all(isinstance(x, str) for x in at) and at[1].strip()):
        err("%s: bad passage %r" % (where, at))
        return False
    return True


def check_unit(p, kind, uid, verse_ids, has_record=None, chips=None):
    u = load(p)
    if u.get("id") != uid or u.get("kind") != kind or not isinstance(u.get("parts"), list) or not u["parts"]:
        err("%s: bad unit header" % p)
        return 0
    extra = set(u) - {"id", "kind", "parts"} - set(UNIT_OPT)
    if extra or any(k in u and not (isinstance(u[k], t) and u[k]) for k, t in UNIT_OPT.items()):
        err("%s: unexpected or empty unit keys %s" % (p, sorted(extra) or [k for k in UNIT_OPT if k in u]))
    for part in u["parts"]:
        for k, t in PART_KEYS.items():
            if k not in part or not isinstance(part[k], t):
                err("%s: part.%s missing or wrong type" % (p, k))
        if set(part) - set(PART_KEYS) - set(PART_OPT):
            err("%s: unexpected part keys %s" % (p, set(part) - set(PART_KEYS) - set(PART_OPT)))
        for k, t in PART_OPT.items():
            if k in part and not (isinstance(part[k], t) and part[k]):
                err("%s: part.%s empty or of the wrong type" % (p, k))
        if isinstance(part.get("more"), dict) and any(k not in PART_KEYS or not isinstance(v, int) or v < 1 for k, v in part["more"].items()):
            err("%s: part.more must count left-out items of the part's lists" % p)
        ps = part.get("ps") if isinstance(part.get("ps"), list) else []
        for x in ps:
            check_passage(x, p)
        used = set()
        for k in ("claims", "instr", "chains", "analogies", "refuted", "stories"):
            for it in part.get(k, []):
                if not isinstance(it, dict):
                    continue
                for kk, tt in ITEM_OPT.items():
                    if kk in it and (not isinstance(it[kk], tt) or isinstance(it[kk], bool)):
                        err("%s: %s[].%s of the wrong type" % (p, k, kk))
                if "pr" in it and it["pr"] not in (0, 1, 2, 3):
                    err("%s: %s[].pr must be 0-3" % (p, k))
                if "vb" in it and (it["vb"] != 1 or k != "claims"):
                    err("%s: %s[].vb must be 1 and only on claims" % (p, k))
                if "p" in it:
                    if not 0 <= it["p"] < len(ps):
                        err("%s: %s[].p=%s points outside the part's passages (%d)" % (p, k, it["p"], len(ps)))
                    used.add(it["p"])
                if "id" in it and not it["id"]:
                    err("%s: %s[].id empty" % (p, k))
                if "id" in it and not it["id"].startswith("=") and not part.get("idp"):
                    err("%s: %s[].id %r is a suffix but the part has no idp" % (p, k, it["id"]))
        if ps and len(used) != len(ps):
            err("%s: %d of %d passages are not used by any item" % (p, len(ps) - len(used), len(ps)))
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
            if not (isinstance(c, list) and len(c) in (3, 4) and all(isinstance(x, str) for x in c[:3]) and re.match(r"^[A-Za-z]+_[A-Za-z0-9]+$", c[0])
                    and (len(c) == 3 or c[3] in (0, 1) and not isinstance(c[3], bool))):
                err("%s: bad concept chip %r" % (p, c))
            elif has_record is not None:
                # A5a-05: the fourth element says whether the concept has a record (a page); it must agree with the shards
                if len(c) == 3:
                    err("%s: concept chip %s without its record mark" % (p, c[0]))
                elif (c[3] == 1) != has_record(c[0]):
                    err("%s: concept chip %s marked %d but %s" % (p, c[0], c[3], "it has a record" if c[3] == 0 else "it has no record"))
                if chips is not None:
                    chips[c[3] if len(c) > 3 else 2] += 1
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
        for c in part.get("chains", []):
            if "more" in c and (not isinstance(c["more"], int) or c["more"] < 1):
                err("%s: chains[].more must be a positive count" % p)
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
    pj_ = load(os.path.join(index_dir, "people.json")) if os.path.isfile(os.path.join(index_dir, "people.json")) else None
    listed = {r.get("slug") for r in pj_ if isinstance(r, dict)} if isinstance(pj_, list) else None   # a person page = people.json + file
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
            if it["whoSlug"] is not None and (not it["who"] or (os.path.isdir(pdir) and not os.path.isfile(os.path.join(pdir, it["whoSlug"] + ".json")))
                                              or (listed is not None and it["whoSlug"] not in listed)):
                err("%s: whoSlug %s without a name, or a person the index does not list (people.json and people/)" % (where, it["whoSlug"]))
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
        cols = isinstance(al.get("types"), list) and isinstance(al.get("people"), list)
        ppl = al.get("people") or []
        if cols and (len({p_[0] for p_ in ppl}) != len(ppl) or any(not (isinstance(p_, list) and len(p_) == 2 and all(isinstance(x, str) and x for x in p_)) for p_ in ppl)):
            err("asked/all.json: people must be distinct [slug, name] pairs")
        for row, (it, sid) in zip(al["rows"], order):
            ok = (isinstance(row, list) and len(row) in ((10, 11) if cols else (8,)) and row[:5] == [it["id"], it["q"], it["y"], it["talk"], sid] and row[5] == (1 if it["a"] else 0)
                  and isinstance(row[6], int) and 0 <= row[6] < len(al["cats"]) and al["cats"][row[6]] == it["cat"] and isinstance(row[7], list)
                  and all(isinstance(x, int) and 0 <= x < len(al["tags"]) for x in row[7]) and [al["tags"][x] for x in row[7]] == it["tags"])
            if ok and cols:
                # A9c-04: the kind and the asker as columns, equal to what the item says
                wi = row[9]
                ok = (isinstance(row[8], int) and 0 <= row[8] < len(al["types"]) and al["types"][row[8]] == it["type"] and isinstance(wi, int)
                      and (ppl[wi][0] == it["whoSlug"] if 0 <= wi < len(ppl) else
                           wi == -1 and it["who"] and not it["whoSlug"] or wi == -2 and not it["who"] and not it.get("own") or wi == -3 and it.get("own") and not it["who"]))
                if ok and len(row) == 11:
                    ok = row[10] == it.get("w")
            if not ok:
                err("asked/all.json: row %r does not match its item in shard %s" % (row[:1], sid))
                break
        if cols:
            per = Counter(it["whoSlug"] for it, _ in order if it["whoSlug"])
            if [p_[0] for p_ in ppl] != list(dict.fromkeys(it["whoSlug"] for it, _ in order if it["whoSlug"])):
                err("asked/all.json: people are not every asker with a person page, in order of first appearance")
            if isinstance(idx.get("people"), dict) and idx["people"] != dict(per):
                err("asked/index.json: people does not count the questions of each person")
    if isinstance(idx.get("wording"), list) and (len(idx["wording"]) != 3 or sum(idx["wording"]) != n
                                               or idx["wording"] != [sum(1 for it, _ in order if it.get("w") == w) for w in (0, 1, 2)]):
        err("asked/index.json: wording does not count the items by w (0, 1, 2)")
    if "own" in idx and idx["own"] != sum(1 for it, _ in order if it.get("own")):
        err("asked/index.json: own does not count the items marked own")
    if any(it.get("own") and it["who"] for it, _ in order):
        err("asked: an item marked as Śrīla Prabhupāda's own question names another asker")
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
    ap.add_argument("--doc", default=None, help="the pipeline document that should describe this build (default: docs/KG_PIPELINE.md, "
                    "checked only when --out is public/kg)")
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

    # the concept ids that have a record (the chips of the unit files are checked against them)
    sdir = os.path.join(out, "concepts", "shard")
    rec_ids = set()
    for f in sorted(os.listdir(sdir)):
        rec_ids.update(load(os.path.join(sdir, f)).keys())
    chips = Counter()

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
                    nparts[kind] += check_unit(os.path.join(d, uid + ".json"), kind, uid, verse_ids, rec_ids.__contains__, chips)
                except Exception as e:
                    err("unit %s/%s: %s" % (kind, uid, e))
    not_mirror = [u for u in units["v"] if verse_ids and u not in verse_ids]
    if not_mirror:
        err("%d verse unit files are not named by a mirror verse stem, e.g. %s" % (len(not_mirror), not_mirror[:3]))
    print("units:", {k: len(v) for k, v in units.items()}, "parts checked:", dict(nparts), " concept chips checked: %d with a record, %d without%s" % (
        chips[1], chips[0], (", %d without the mark" % chips[2]) if chips[2] else ""))
    if a.full and isinstance(man.get("chipsWithoutRecord"), int) and man["chipsWithoutRecord"] != chips[0]:
        err("manifest.chipsWithoutRecord=%d but the unit files hold %d chips marked 0" % (man["chipsWithoutRecord"], chips[0]))

    # concepts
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
            if set(c) - set(CONCEPT_KEYS) - {"same"}:
                err("concept %s: unexpected keys %s" % (cid, sorted(set(c) - set(CONCEPT_KEYS) - {"same"})))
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
            if "at" in cl:
                check_passage(cl["at"], "concept claim " + cid)
            if any(k in cl and not isinstance(cl[k], t) for k, t in (("id", str), ("tier", str), ("vb", int))):
                err("concept %s: claim id / tier / vb of the wrong type" % cid)
        for x in c.get("same", []):
            if not (isinstance(x, list) and len(x) == 2 and x[0] in known and x[0] != cid and isinstance(x[1], int) and lkey(known[x[0]]["label"]) == lkey(c["label"])):
                err("concept %s: same-name entry %r is not another record of the same name" % (cid, x))
    search = load(os.path.join(out, "concepts", "search.json"))
    last = 10 ** 9
    alt = 0
    for row in search:
        if not (isinstance(row, list) and len(row) in (4, 5) and row[3] >= 3 and row[0] in known):
            err("search row %r invalid / not in shards" % row)
        elif len(row) == 5:
            alt += 1
            if not (isinstance(row[4], str) and row[4] and all(x.strip() for x in row[4].split("|"))):
                err("search row %s: the other names must be a non-empty string of names joined by |" % row[0])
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
    print("search rows:", len(search), "(%d with other names)" % alt, " top:", len(top), " links:", len(links), " rel types:", Counter(l["rel"] for l in links).most_common(6))
    rp_ = os.path.join(out, "concepts", "redirects.json")
    if os.path.isfile(rp_):
        for a_, b_ in load(rp_).items():
            if a_ in known or b_ not in known:
                err("concepts/redirects.json: %s -> %s: the old id still has a record, or the new one has none" % (a_, b_))
    gp_ = os.path.join(out, "gone.json")                  # A10e-04: ids an earlier build published and this one does not
    if os.path.isfile(gp_):
        g_ = load(gp_)
        if not (isinstance(g_, dict) and isinstance(g_.get("ids"), dict) and isinstance(g_.get("reassigned"), dict)):
            err("gone.json: not {about, ids, reassigned}")
        else:
            asked_ids = {r[0] for r in (load(os.path.join(out, "asked", "all.json")) or {}).get("rows", [])} if os.path.isfile(os.path.join(out, "asked", "all.json")) else set()
            for i_, v_ in g_["ids"].items():
                k_ = v_.get("kind") if isinstance(v_, dict) else None
                if k_ not in ("concept", "v", "l", "t", "b", "question") or not re.match(r"^\d{4}-\d{2}-\d{2}$", str(v_.get("gone"))):
                    err("gone.json: bad entry %s: %r" % (i_, v_))
                elif (k_ == "concept" and i_ in known) or (k_ == "question" and i_ in asked_ids) or (
                        k_ in "vltb" and os.path.isfile(os.path.join(out, "unit", k_, i_ + ".json"))):
                    err("gone.json: %s is listed as gone but is published" % i_)
                elif k_ == "concept" and v_.get("replacedBy") is not None and v_["replacedBy"] not in known:
                    err("gone.json: %s is replaced by %s, which has no record" % (i_, v_["replacedBy"]))
            for i_, v_ in g_["reassigned"].items():
                if not (isinstance(v_, dict) and re.match(r"^\d{4}-\d{2}-\d{2}$", str(v_.get("since")))):
                    err("gone.json: bad reassigned entry %s: %r" % (i_, v_))
            print("gone.json: %d ids no longer published (%s), %d with a successor; %d re-assigned" % (
                len(g_["ids"]), dict(Counter(v.get("kind") for v in g_["ids"].values() if isinstance(v, dict))),
                sum(1 for v in g_["ids"].values() if isinstance(v, dict) and v.get("replacedBy")), len(g_["reassigned"])))

    # catalogues
    for name in CATS:
        idx = load(os.path.join(out, "catalog", name, "index.json"))
        n = 0
        on_disk = {f[:-5] for f in os.listdir(os.path.join(out, "catalog", name)) if f != "index.json"}
        if on_disk != {s["key"] for s in idx["shards"]}:
            err("catalog %s: index shards and files differ: %s" % (name, on_disk ^ {s["key"] for s in idx["shards"]}))
        seen_t, seen_id, kinds, years = set(), set(), Counter(), Counter()
        for s in idx["shards"]:
            items = load(os.path.join(out, "catalog", name, s["key"] + ".json"))
            if len(items) != s["n"]:
                err("catalog %s/%s: n mismatch" % (name, s["key"]))
            if "sample" in s:
                pick = list(range(len(items))) if len(items) <= 12 else [i * len(items) // 12 for i in range(12)]
                if s["sample"] != [items[i] for i in pick]:
                    err("catalog %s/%s: index sample is not entries floor(i*n/12) of the shard" % (name, s["key"]))
            n += len(items)
            for it in items:
                if not (isinstance(it.get("title"), str) and it["title"] and isinstance(it.get("text"), str) and isinstance(it.get("concepts"), list) and "d" in it):
                    err("catalog %s/%s: bad item %r" % (name, s["key"], str(it)[:120]))
                    break
                if len(it["text"]) > 485 or len(it["concepts"]) > 5:
                    err("catalog %s/%s: caps exceeded" % (name, s["key"]))
                if "extra" in it and not isinstance(it["extra"], list):
                    err("catalog %s/%s: extra must be a list" % (name, s["key"]))
                if IDLIKE.match(it["title"].strip()):                                     # A5b-02
                    err("catalog %s/%s: title is an identifier: %r" % (name, s["key"], it["title"]))
                tk = (json.dumps(it.get("src")), it["title"])
                if tk in seen_t:                                                          # A5b-02
                    err("catalog %s/%s: entry written twice: %r" % (name, s["key"], tk))
                seen_t.add(tk)
                if "id" in it:
                    if not isinstance(it["id"], str) or not it["id"] or it["id"] in seen_id:
                        err("catalog %s/%s: id empty or used twice: %r" % (name, s["key"], it["id"]))
                    seen_id.add(it.get("id"))
                if "at" in it:
                    check_passage(it["at"], "catalog %s/%s" % (name, s["key"]))
                if "pr" in it and it["pr"] not in (0, 1, 2, 3):
                    err("catalog %s/%s: pr must be 0-3" % (name, s["key"]))
                if name == "stories":                                                      # A5b-15
                    for w in it.get("extra") or []:
                        if not isinstance(w, str) or NODEID.match(w) or w.endswith("…"):
                            err("catalog stories/%s: cast member is a machine id or cut short: %r" % (s["key"], w))
                    if "extraIds" in it and not (isinstance(it["extraIds"], list) and len(it["extraIds"]) == len(it.get("extra") or [])
                                                 and all(x is None or x in known for x in it["extraIds"])):
                        err("catalog stories/%s: extraIds must run beside extra, each null or a concept with a record" % s["key"])
                if isinstance(it.get("src"), list) and it["src"]:
                    kinds[it["src"][0]] += 1
                y = it.get("d")[:4] if isinstance(it.get("d"), str) else ""
                if len(y) == 4 and y.isdigit() and y != "0000":
                    years[y] += 1
                check_src(it.get("src"), "catalog %s/%s" % (name, s["key"]), units)
                for c in it["concepts"]:
                    if c not in known:
                        err("catalog %s/%s: concept %s not in shards" % (name, s["key"], c))
        if n != idx["total"]:
            err("catalog %s: total mismatch %d vs %d" % (name, n, idx["total"]))
        if "kinds" in idx and idx["kinds"] != {k: kinds.get(k, 0) for k in "vltb"}:
            err("catalog %s: index kinds %r do not count the entries %r" % (name, idx["kinds"], dict(kinds)))
        if "years" in idx and idx["years"] != dict(years):
            err("catalog %s: index years do not count the entries" % name)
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
    cp = os.path.join(out, "review_critical.json")
    if os.path.isfile(cp):
        cr = load(cp)
        cl = cr.get("claims") if isinstance(cr, dict) else None
        if not isinstance(cl, list) or cr.get("total") != len(cl) or (isinstance(rv.get("critical"), dict) and rv["critical"].get("claims") != len(cl)):
            err("review_critical.json: claims / total do not agree (with review.json)")
        else:
            for c in cl:
                if not (isinstance(c, dict) and isinstance(c.get("t"), str) and c["t"] and isinstance(c.get("id"), str) and isinstance(c.get("conf"), int)):
                    err("review_critical.json: bad entry %r" % str(c)[:120])
                    break
                check_src(c.get("src"), "review_critical.json", units)
                if "at" in c:
                    check_passage(c["at"], "review_critical.json")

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
    # A10c-15: the pipeline document and the census of the raw files describe this build (build_all.py regenerates both after
    # every digest it makes: kgdoc, kgcensus). A warning, not an error: they are maintainers' records, never shown to a reader.
    dp_ = a.doc or (os.path.join(ROOT, "docs", "KG_PIPELINE.md") if os.path.abspath(out) == os.path.join(ROOT, "public", "kg") else None)
    if dp_ and os.path.isfile(dp_):
        with open(dp_, encoding="utf-8") as fh:
            m_ = re.search(r"Generated (\S+) by `scripts/build_kg.py` from `([^@`]+)@([^:`]+):", fh.read(4000))
        if not m_:
            warns.append("%s names no build ('Generated … from …') — run python3 scripts/kg/pipeline_doc.py" % dp_)
        elif (m_.group(1), m_.group(3)) != (man.get("generatedAt"), (man.get("source") or {}).get("commit")):
            warns.append("%s describes the build of %s from %s, not this one (%s from %s) — run python3 scripts/kg/pipeline_doc.py"
                         % (dp_, m_.group(1), m_.group(3)[:10], man.get("generatedAt"), str((man.get("source") or {}).get("commit"))[:10]))
    cp_, rp2_ = os.path.join(ROOT, "scripts", "kg", "raw_census.json"), os.path.join(out, "build_report.json")
    if (a.doc or os.path.abspath(out) == os.path.join(ROOT, "public", "kg")) and os.path.isfile(cp_) and os.path.isfile(rp2_):
        c_, r_ = load(cp_), load(rp2_)
        nc_, nr_ = sum(v for v in (c_.get("files") or {}).values() if isinstance(v, int)), (r_.get("input") or {}).get("files")
        if isinstance(nr_, int) and not r_.get("limit") and nc_ != nr_:
            warns.append("scripts/kg/raw_census.json counted %s stage 4 files (%s), the digest read %s: a census of another mirror — run "
                         "python3 scripts/kg/raw_census.py" % (nc_, c_.get("measuredAt"), nr_))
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
