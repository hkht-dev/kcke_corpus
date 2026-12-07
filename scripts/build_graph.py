#!/usr/bin/env python3
"""
build_graph.py — derived relationship indexes for the Vāṇī Atlas (network feature).

Reads ONLY the files produced by scripts/build_index.py in public/index/ (xref/*.json, lectures.json, letters.json,
people.json, people/{slug}.json, places.json) and writes two folders it owns completely:

  public/index/related/{shard}.json      shard naming = xrefShard() in src/lib/refs.ts (BG, ISO, NOI, SB_1.., CC_ADI|MADHYA|ANTYA)
      { verseId: [[otherVerseId, score, sharedCount], ... up to 12, best first] }
      Every shard that can hold a verse gets a file ("{}" when nothing in it is co-cited); verses without related
      verses are simply absent. Co-citation ("often quoted together"). A *source* is a lecture, a letter, a prose chapter or a verse purport.
      For every source in which both verses are cited the pair earns
          3  same lecture AND same segment (xref kind "L", same lecture id + segment index)
          2  same letter ("T"), same prose chapter ("B") or same purport ("V")
          1  same lecture, different segments
      (one weight per source — the highest that applies). sharedCount = number of such sources (must be >= 2).
          score = Σw / sqrt(cites(a) · cites(b)) · shared / (shared + 2)
      where cites(v) = number of distinct sources citing v. The cosine-style denominator stops ubiquitous verses
      from dominating; the last factor shrinks pairs that rest on very few shared sources. Rounded to 3 decimals.

  public/index/network/people.json
      { nodes: [{id: slug, name, letters, talks, first, last}],          # people with >= 3 items, at most 600, biggest first
        links: [{s: slug, t: slug, w, years: {"1973": n, ...}}],         # spoke in the same talk (LectureStub.sp); w >= 2
        letterLinks: [{s, t, w, years}] }                                 # recipients of the same letter (toSlugs); w >= 2
      years counts the shared talks (letters) per year (undated ones are in w only).

  public/index/network/correspondence.json
      [{slug, name, total, first, last, undated, byYear: {"1969": n}, places: [[placeSlug, n], ... top 5]}]   # top 60 recipients
      total = letters addressed to the person (co-addressed letters included, as on the person page);
      first/last = first/last dated letter; places = where those letters were written from.

  public/index/network/person-place.json
      { names:  {personSlug: displayName},                                # every person mentioned below
        people: {personSlug: [[placeSlug, letters, talks], ... top 8]},   # people with >= 3 items
        places: {placeSlug:  [[personSlug, letters, talks], ... top 40]} }
      letters = letters written TO the person FROM the place; talks = talks AT the place in which the person spoke.
      Lists are sorted by letters + talks; a place lists a person only when that sum is >= 2 (or among its first 12).

Python 3 standard library only, idempotent (deterministic output, stale files in the two owned folders are removed),
runs in about a second. Usage:  python3 scripts/build_graph.py [--index public/index]
"""
import json
import math
import os
import sys
import time
from collections import Counter, defaultdict
from itertools import combinations

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "public", "index")

RELATED_TOP = 12
MIN_SHARED = 2
NODE_MIN_ITEMS = 3
NODE_CAP = 600
LINK_MIN_W = 2
TOP_RECIPIENTS = 60
PERSON_PLACES = 8
PLACE_PEOPLE = 40
PLACE_PEOPLE_ALWAYS = 12


def load(rel, default=None):
    p = os.path.join(INDEX, rel)
    if not os.path.exists(p):
        if default is not None:
            return default
        sys.exit("build_graph: missing %s — run scripts/build_index.py first" % p)
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def xref_shard(vid):
    p = vid.split("_")
    if p[0] in ("SB", "CC"):
        return "%s_%s" % (p[0], p[1])
    return p[0]


class Out:
    """Writes compact, deterministic JSON and remembers what it wrote so stale files can be removed."""

    def __init__(self):
        self.written = defaultdict(set)
        self.bytes = 0

    def write(self, folder, name, obj):
        d = os.path.join(INDEX, folder)
        os.makedirs(d, exist_ok=True)
        data = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
        path = os.path.join(d, name)
        old = None
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                old = f.read()
        if old != data:  # leave untouched files alone (keeps mtimes stable between identical runs)
            tmp = path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(data)
            os.replace(tmp, path)
        self.written[folder].add(name)
        self.bytes += len(data.encode("utf-8"))

    def prune(self):
        removed = 0
        for folder, names in self.written.items():
            d = os.path.join(INDEX, folder)
            for fn in os.listdir(d):
                if fn not in names and os.path.isfile(os.path.join(d, fn)):
                    os.remove(os.path.join(d, fn))
                    removed += 1
        return removed


# --------------------------------------------------------------------------- related verses (co-citation)
def build_related(out):
    xdir = os.path.join(INDEX, "xref")
    if not os.path.isdir(xdir):
        sys.exit("build_graph: missing %s — run scripts/build_index.py first" % xdir)
    lec = defaultdict(lambda: defaultdict(set))   # lecture id -> verse -> {segment indexes}
    flat = defaultdict(set)                       # (kind, source id) -> {verses}   for T / B / V
    for fn in sorted(os.listdir(xdir)):
        if not fn.endswith(".json"):
            continue
        for vid, entries in load("xref/" + fn).items():
            for e in entries:
                kind, src = e[0], e[1]
                seg = e[2] if len(e) > 2 else None
                if kind == "L":
                    lec[src][vid].add(seg)
                else:
                    flat[(kind, src)].add(vid)

    cites = Counter()                             # verse -> distinct sources
    wsum = defaultdict(float)                     # (a, b) with a < b -> Σw
    shared = Counter()                            # (a, b) -> number of shared sources
    for vs in lec.values():
        for v in vs:
            cites[v] += 1
        for a, b in combinations(sorted(vs), 2):
            same_seg = any(s is not None and s in vs[b] for s in vs[a])
            wsum[(a, b)] += 3.0 if same_seg else 1.0
            shared[(a, b)] += 1
    for vs in flat.values():
        for v in vs:
            cites[v] += 1
        for pair in combinations(sorted(vs), 2):
            wsum[pair] += 2.0
            shared[pair] += 1

    rel = defaultdict(list)
    pairs = 0
    for (a, b), n in shared.items():
        if n < MIN_SHARED:
            continue
        score = wsum[(a, b)] / math.sqrt(cites[a] * cites[b]) * (n / (n + 2.0))
        score = round(score, 3)
        if score <= 0:
            continue
        rel[a].append((b, score, n))
        rel[b].append((a, score, n))
        pairs += 1

    shards = defaultdict(dict)
    for vid in sorted(rel):
        top = sorted(rel[vid], key=lambda r: (-r[1], -r[2], r[0]))[:RELATED_TOP]
        shards[xref_shard(vid)][vid] = [[o, s, n] for o, s, n in top]
    # every shard a verse can live in gets a file (possibly "{}"), so the UI never requests a missing one
    known = set(shards) | {fn[:-5] for fn in os.listdir(xdir) if fn.endswith(".json")}
    tdir = os.path.join(INDEX, "verses", "toc")
    if os.path.isdir(tdir):
        for fn in sorted(os.listdir(tdir)):
            if fn.endswith(".json"):
                for g in load("verses/toc/" + fn).get("groups", []):
                    for dv in g.get("divisions", []):
                        known.add(xref_shard(dv["key"]))
    for shard in sorted(known):
        out.write("related", shard + ".json", shards.get(shard, {}))
    return {"sources": len(lec) + len(flat), "versesCited": len(cites), "pairs": pairs, "versesWithRelated": len(rel), "shards": len(shards)}


# --------------------------------------------------------------------------- people & places
def year_of(d):
    return d[:4] if d else None


def build_network(out):
    lectures = load("lectures.json")
    letters = load("letters.json")
    people = load("people.json")
    places = {p["slug"] for p in load("places.json", [])}
    lecture_by_id = {l["id"]: l for l in lectures}
    letter_by_id = {l["id"]: l for l in letters}

    def total(p):
        return p["letters"] + p["talks"]

    kept = sorted((p for p in people if total(p) >= NODE_MIN_ITEMS), key=lambda p: (-total(p), p["slug"]))[:NODE_CAP]
    kept_slugs = {p["slug"] for p in kept}
    name_of = {p["slug"]: p["name"] for p in people}

    # items per person: the detail file is authoritative (it also lists co-addressed letters); fall back to the stubs
    fb_letters, fb_talks = defaultdict(list), defaultdict(list)
    for l in letters:
        fb_letters[l.get("toSlug")].append(l["id"])
    for l in lectures:
        for s in l.get("sp") or []:
            fb_talks[s].append(l["id"])

    def items(slug):
        d = load("people/%s.json" % slug, {})
        return (d.get("letterIds") or fb_letters.get(slug, []), d.get("lectureIds") or fb_talks.get(slug, []))

    # ---- people.json : co-speaker network
    pair_w = Counter()
    pair_years = defaultdict(Counter)
    for l in lectures:
        sp = sorted(set(s for s in (l.get("sp") or []) if s in kept_slugs))
        y = year_of(l.get("d"))
        for a, b in combinations(sp, 2):
            pair_w[(a, b)] += 1
            if y:
                pair_years[(a, b)][y] += 1
    links = []
    for (a, b), w in pair_w.items():
        if w >= LINK_MIN_W:
            links.append({"s": a, "t": b, "w": w, "years": {y: pair_years[(a, b)][y] for y in sorted(pair_years[(a, b)])}})
    links.sort(key=lambda k: (-k["w"], k["s"], k["t"]))
    nodes = [{"id": p["slug"], "name": p["name"], "letters": p["letters"], "talks": p["talks"], "first": p.get("first"), "last": p.get("last")} for p in kept]
    # written to together (A2b-33): two kept people are tied when both are recipients of the same letter (toSlugs, or
    # toSlug alone), in at least LINK_MIN_W letters; the same shape and order as `links`. The network page counts these
    # ties itself from letters.json and reads letterLinks only when letters.json cannot be loaded.
    let_w = Counter()
    let_years = defaultdict(Counter)
    for l in letters:
        to = sorted(set(s for s in (l.get("toSlugs") or [l.get("toSlug")]) if s in kept_slugs))
        y = year_of(l.get("d"))
        for a, b in combinations(to, 2):
            let_w[(a, b)] += 1
            if y:
                let_years[(a, b)][y] += 1
    letter_links = [{"s": a, "t": b, "w": w, "years": {y: let_years[(a, b)][y] for y in sorted(let_years[(a, b)])}}
                    for (a, b), w in let_w.items() if w >= LINK_MIN_W]
    letter_links.sort(key=lambda k: (-k["w"], k["s"], k["t"]))
    out.write("network", "people.json", {"nodes": nodes, "links": links, "letterLinks": letter_links})

    # ---- correspondence.json : top recipients x years, and person <-> place weights
    person_place = {}                      # slug -> {place: [letters, talks]}
    place_person = defaultdict(dict)       # place -> {slug: [letters, talks]}
    rows = []
    for p in kept:
        slug = p["slug"]
        letter_ids, talk_ids = items(slug)
        by_year, from_places, undated, dates = Counter(), Counter(), 0, []
        pp = defaultdict(lambda: [0, 0])
        for lid in letter_ids:
            l = letter_by_id.get(lid)
            if not l:
                continue
            if l.get("d"):
                by_year[year_of(l["d"])] += 1
                dates.append(l["d"])
            else:
                undated += 1
            if l.get("place"):
                from_places[l["place"]] += 1
                pp[l["place"]][0] += 1
        for tid in talk_ids:
            l = lecture_by_id.get(tid)
            if l and l.get("place"):
                pp[l["place"]][1] += 1
        if places:
            pp = {k: v for k, v in pp.items() if k in places}
        person_place[slug] = pp
        for place, v in pp.items():
            place_person[place][slug] = v
        if letter_ids:
            rows.append({"slug": slug, "name": p["name"], "total": len(letter_ids), "first": min(dates) if dates else None,
                         "last": max(dates) if dates else None, "undated": undated,
                         "byYear": {y: by_year[y] for y in sorted(by_year)},
                         "places": [[k, n] for k, n in sorted(from_places.items(), key=lambda kv: (-kv[1], kv[0]))[:5]]})
    rows.sort(key=lambda r: (-r["total"], r["slug"]))
    rows = rows[:TOP_RECIPIENTS]
    out.write("network", "correspondence.json", rows)

    def rank(d):
        return sorted(d.items(), key=lambda kv: (-(kv[1][0] + kv[1][1]), -kv[1][0], kv[0]))

    pp_people = {}
    for slug in sorted(person_place):
        top = rank(person_place[slug])[:PERSON_PLACES]
        if top:
            pp_people[slug] = [[k, v[0], v[1]] for k, v in top]
    pp_places = {}
    for place in sorted(place_person):
        ranked = rank(place_person[place])
        top = [(k, v) for i, (k, v) in enumerate(ranked) if i < PLACE_PEOPLE_ALWAYS or v[0] + v[1] >= 2][:PLACE_PEOPLE]
        pp_places[place] = [[k, v[0], v[1]] for k, v in top]
    mentioned = set(pp_people) | {r[0] for v in pp_places.values() for r in v}
    out.write("network", "person-place.json", {"names": {s: name_of.get(s, s) for s in sorted(mentioned)}, "people": pp_people, "places": pp_places})

    return {"nodes": len(nodes), "links": len(links), "letterLinks": len(letter_links), "maxW": links[0]["w"] if links else 0, "recipients": len(rows),
            "personPlaceLinks": sum(len(v) for v in pp_people.values()), "placesWithPeople": len(pp_places)}


def main():
    global INDEX
    if "--index" in sys.argv:
        INDEX = os.path.abspath(sys.argv[sys.argv.index("--index") + 1])
    t0 = time.time()
    out = Out()
    r = build_related(out)
    n = build_network(out)
    removed = out.prune()
    print("build_graph: related — %d sources, %d cited verses, %d co-cited pairs (shared >= %d) -> %d verses in %d shards" % (
        r["sources"], r["versesCited"], r["pairs"], MIN_SHARED, r["versesWithRelated"], r["shards"]))
    print("build_graph: network — %d people, %d links (max %d shared talks), %d written-to-together links · %d recipients · %d person-place links, %d places" % (
        n["nodes"], n["links"], n["maxW"], n["letterLinks"], n["recipients"], n["personPlaceLinks"], n["placesWithPeople"]))
    print("build_graph: wrote %d files, %.1f KB, removed %d stale, %.2fs" % (
        sum(len(v) for v in out.written.values()), out.bytes / 1024.0, removed, time.time() - t0))


if __name__ == "__main__":
    main()
