#!/usr/bin/env python3
"""Every link the data asks the site to draw leads to something that exists — the release's links check (no browser).

    python3 scripts/qa/links.py [--root <folder that holds public/>] [--out <map.json>] [--known <file>] [--list N]

A reader reaches a text through ids: /verse/<verse>, /lectures/<talk>#S<n>, /letters/<letter>, /books/<code>/<chapter>,
/songs/<song>, /people/<slug>, /places/<slug>, /day/<date>, /knowledge/concept/<id> … The pages take those ids from
the generated files under public/index and public/kg. This check reads those files field by field and asks of every
reference whether its target exists — a stage 3 file for a text (and, for a talk, a segment within its number of
segments), an entry of the people, places, songs or knowledge indexes, a day with items that carry that date. What
exists is read from the stage 3 mirror (public/corpus/stage3) and the indexes. It needs no build and no browser.

Output: one line per kind of reference ("checked N · broken M"), the broken ones (up to --list per kind, default 12),
the RESULT line, and a map of what links to what (--out, default ${TMPDIR:-/tmp}/vani-links/map.json): per kind of
reference its count, the number of distinct targets, how many targets of that kind nothing links to, and every broken
reference. A reference that is known to be broken and is being fixed is listed in scripts/qa/links_known.json (--known)
with the finding that fixes it: it is reported as known and does not fail the run.
Exit code 0 = no other broken reference; 1 = broken references; 2 = the check could not run (a folder is missing).
A file whose shape it does not recognise is reported ("not read: …") and is not a failure: a generator may change a
format; then extend this check. It runs in the release (scripts/release/release.sh, stage "links") and after a
source sync (scripts/ops/sync_source.sh).
"""
import argparse
import collections
import json
import os
import re
import sys
import time

T0 = time.time()
ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
ap.add_argument("--root", default=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")),
                help="the folder that holds public/ (default: the repository this script is in)")
ap.add_argument("--out", default=os.path.join(os.environ.get("TMPDIR", "/tmp"), "vani-links", "map.json"))
ap.add_argument("--known", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "links_known.json"))
ap.add_argument("--list", type=int, default=12, help="broken references printed per kind (all are in the map)")
A = ap.parse_args()
PUB = os.path.join(os.path.abspath(A.root), "public")
S3 = os.path.join(PUB, "corpus", "stage3")


def bail(msg):
    print(f"links: {msg}")
    print("RESULT: FAILED — the links check could not run")
    sys.exit(2)


for need in ("index", "kg", "corpus/stage3"):
    if not os.path.isdir(os.path.join(PUB, need)):
        bail(f"{os.path.join(PUB, need)} is missing (--root names the folder that holds public/)")

NOT_READ = []


def load(rel):
    try:
        with open(os.path.join(PUB, rel), encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return None
    except ValueError as e:
        broken["a readable JSON file"].append((rel, str(e)[:80]))
        return None


def files_in(rel, suffix=".json"):
    d = os.path.join(PUB, rel)
    return sorted(f for f in os.listdir(d) if f.endswith(suffix)) if os.path.isdir(d) else []


def stems(folder, suffix=".json"):
    out = set()
    for _dp, _dn, fn in os.walk(folder):
        out.update(f[: -len(suffix)] for f in fn if f.endswith(suffix))
    return out


checked = collections.Counter()
unchecked = collections.Counter()                      # what this run could not check, and why
broken = collections.defaultdict(list)                 # kind -> [(file, reference)]
origin = collections.defaultdict(collections.Counter)  # kind -> file family -> references
seen = collections.defaultdict(set)                    # kind -> distinct targets


def fam(rel):
    p = rel.split("/")
    return "/".join(p[:3]) + "/…" if len(p) > 3 else ("/".join(p[:2]) + "/…" if len(p) > 2 and p[1] not in ("lectures.json",) else rel)


def ref(kind, rel, target, ok, shown=None):
    """One reference of <kind> in file <rel> to <target>; ok = whether it leads somewhere."""
    checked[kind] += 1
    origin[kind][fam(rel)] += 1
    seen[kind].add(target if isinstance(target, str) else json.dumps(target))
    if not ok:
        broken[kind].append((rel, shown if shown is not None else target))


def shape_error(rel, what):
    NOT_READ.append(f"{rel}: {what}")


# ---- what exists -----------------------------------------------------------------------------------------------------
VERSES = stems(os.path.join(S3, "verses"))
TALKS = stems(os.path.join(S3, "lectures"))
LETTERS = stems(os.path.join(S3, "letters"))
PROSE = stems(os.path.join(S3, "other_texts"))
SONGS = stems(os.path.join(S3, "songs"))
if not (VERSES and TALKS and LETTERS):
    bail("the stage 3 mirror holds no verse, talk or letter files")
lectures = load("index/lectures.json") or []
letters = load("index/letters.json") or []
NSEG = {x["id"]: x.get("ns") for x in lectures if isinstance(x, dict) and "id" in x}
DATE = {x["id"]: x.get("d") for x in lectures + letters if isinstance(x, dict) and "id" in x}
people = load("index/people.json") or []
PEOPLE = {p.get("slug") for p in people if isinstance(p, dict)}
PEOPLE_FILES = {f[:-5] for f in files_in("index/people")}
PERSON = PEOPLE & PEOPLE_FILES                          # a person page needs both
PLACES = {p.get("slug") for p in (load("index/places.json") or []) if isinstance(p, dict)}
songs_index = load("index/songs/index.json") or {}
SONGBOOKS = {x.get("id") for x in (load("index/songs/books.json") or []) if isinstance(x, dict)}
AUTHORS = {x.get("id") for x in (load("index/songs/authors.json") or []) if isinstance(x, dict)}
RECORDS = set()
for f in files_in("kg/concepts/shard"):
    d = load(f"kg/concepts/shard/{f}")
    if isinstance(d, dict):
        RECORDS.update(d.keys())
TOP = load("kg/concepts/top.json") or []
TOP_IDS = {c.get("id") for c in TOP if isinstance(c, dict)}


def text_exists(kind, uid, part=None):
    """A KgSrc-like reference [kind, unit id, part]: v verse, l talk (part = its segment), t letter, b prose chapter, s song."""
    if kind == "v":
        return uid in VERSES
    if kind == "l":
        if uid not in TALKS:
            return False
        n = NSEG.get(uid)
        return not (isinstance(part, int) and isinstance(n, int) and not (0 <= part <= n))
    if kind == "t":
        return uid in LETTERS
    if kind == "b":
        return uid in PROSE
    if kind == "s":
        return uid in SONGS
    return False


def src(kind_name, rel, s):
    if isinstance(s, list) and len(s) >= 2 and isinstance(s[0], str) and isinstance(s[1], str):
        part = s[2] if len(s) > 2 else None
        ref(kind_name, rel, f"{s[0]}:{s[1]}", text_exists(s[0], s[1], part), shown=f"{s[0]} {s[1]}" + (f" part {part}" if part is not None else ""))
    else:
        shape_error(rel, f"{kind_name}: {json.dumps(s, ensure_ascii=False)[:60]}")


def concept(kind_name, rel, cid):
    if isinstance(cid, list) and cid:
        cid = cid[0]
    if isinstance(cid, str):
        ref(kind_name, rel, cid, cid in RECORDS)


# ---- the index ---------------------------------------------------------------------------------------------------------
R = "index/lectures.json"
for x in lectures:
    ref("talk (index → stage 3 file)", R, x.get("id"), x.get("id") in TALKS)
    for v in (x.get("refs") or []) + (x.get("tv") or []):
        ref("verse", R, v, v in VERSES)
    if x.get("place"):
        ref("place", R, x["place"], x["place"] in PLACES)
    for s in x.get("sp") or []:
        ref("person", R, s, s in PERSON)
R = "index/letters.json"
for x in letters:
    ref("letter (index → stage 3 file)", R, x.get("id"), x.get("id") in LETTERS)
    for v in x.get("refs") or []:
        ref("verse", R, v, v in VERSES)
    if x.get("place"):
        ref("place", R, x["place"], x["place"] in PLACES)
    if x.get("toSlug"):
        ref("person", R, x["toSlug"], x["toSlug"] in PERSON)
for b in load("index/books.json") or []:
    for c in b.get("chapters") or []:
        ref("prose chapter (index → stage 3 file)", "index/books.json", c.get("id"), c.get("id") in PROSE)
for f in files_in("index/xref"):
    R = f"index/xref/{f}"
    for verse, items in (load(R) or {}).items():
        ref("verse", R, verse, verse in VERSES)
        for it in items:
            k = {"L": "l", "V": "v", "B": "b", "T": "t"}.get(it[0]) if isinstance(it, list) and it else None
            if k:
                src("cross-reference target", R, [k, it[1], it[2] if len(it) > 2 else None])
            else:
                shape_error(R, f"xref item {json.dumps(it)[:40]}")
for f in files_in("index/related"):
    R = f"index/related/{f}"
    for verse, items in (load(R) or {}).items():
        ref("verse", R, verse, verse in VERSES)
        for it in items:
            v = it[0] if isinstance(it, list) and it else it
            ref("verse", R, v, v in VERSES)
for v in (load("index/citecounts.json") or {}):
    ref("verse", "index/citecounts.json", v, v in VERSES)
for it in (load("index/stats.json") or {}).get("topCited") or []:
    v = it[0] if isinstance(it, list) else it
    ref("verse", "index/stats.json", v, v in VERSES)
for s in sorted(PEOPLE ^ PEOPLE_FILES):
    ref("person", "index/people.json ↔ index/people/", s, False, shown=f"{s} ({'no page file' if s in PEOPLE else 'not in people.json'})")
for f in files_in("index/people"):
    R = f"index/people/{f}"
    p = load(R) or {}
    for t in p.get("letterIds") or []:
        ref("letter", R, t, t in LETTERS)
    for t in p.get("lectureIds") or []:
        ref("talk", R, t, t in TALKS)
for f in files_in("index/qa"):
    R = f"index/qa/{f}"
    data = load(R)
    if isinstance(data, dict):                         # index.json: the list of years, no questions
        continue
    for q in data or []:
        if not isinstance(q, dict):
            shape_error(R, "a question is not an object")
            continue
        src("talk segment", R, ["l", q.get("lec"), q.get("seg")])
        if q.get("whoSlug"):
            ref("person", R, q["whoSlug"], q["whoSlug"] in PERSON)
days = load("index/days.json") or {}
for day, v in days.items():
    ok = bool(re.fullmatch(r"\d{4}-\d\d-\d\d", day)) and isinstance(v, dict)
    ref("day", "index/days.json", day, ok)
    if not ok:
        continue
    if v.get("place"):
        ref("place", "index/days.json", v["place"], v["place"] in PLACES)
    for key in ("L", "T"):
        for item in v.get(key) or []:
            ref("day's item carries that date", "index/days.json", item, DATE.get(item) == day, shown=f"{day}: {item} (dated {DATE.get(item)})")
for j in load("index/journey.json") or []:
    if isinstance(j, dict) and j.get("place"):
        ref("place", "index/journey.json", j["place"], j["place"] in PLACES)
net = load("index/network/people.json") or {}
NODE = set()
for n in net.get("nodes") or []:
    NODE.add(n.get("id"))
    ref("person", "index/network/people.json", n.get("id"), n.get("id") in PERSON)
for e in net.get("links") or []:
    ends = [e.get("s", e.get("source")), e.get("t", e.get("target"))] if isinstance(e, dict) else (e[:2] if isinstance(e, list) else [])
    for end in ends:
        end = end.get("id") if isinstance(end, dict) else end
        ref("network edge end", "index/network/people.json", end, end in NODE)
songs_list = songs_index.get("songs") if isinstance(songs_index, dict) else None
for s in songs_list or []:
    R = "index/songs/index.json"
    ref("song (index → stage 3 file)", R, s.get("id"), s.get("id") in SONGS)
    if s.get("aid"):
        ref("song author", R, s["aid"], s["aid"] in AUTHORS)
    for b in s.get("books") or []:
        b = b[0] if isinstance(b, list) else b
        ref("songbook", R, b, b in SONGBOOKS)
for b in load("index/songs/books.json") or []:
    for it in b.get("songs") or []:
        sid = it[1] if isinstance(it, list) and len(it) > 1 else it
        ref("song", "index/songs/books.json", sid, sid in SONGS)
for au in load("index/songs/authors.json") or []:
    for b in au.get("books") or []:
        ref("songbook", "index/songs/authors.json", b, b in SONGBOOKS)
for k, v in (load("index/songs/canon.json") or {}).items():
    if v is not None:                                  # null: the reference has no verse page (not linked)
        ref("verse", "index/songs/canon.json", v, v in VERSES, shown=f"{k} → {v}")

# ---- the knowledge digest ---------------------------------------------------------------------------------------------
for c in TOP:
    ref("knowledge record", "kg/concepts/top.json", c.get("id"), c.get("id") in RECORDS)
for row in load("kg/concepts/search.json") or []:
    cid = row[0] if isinstance(row, list) else (row.get("id") if isinstance(row, dict) else None)
    ref("knowledge record", "kg/concepts/search.json", cid, cid in RECORDS)
for e in load("kg/concepts/links.json") or []:
    for end in (e.get("s"), e.get("t")):
        ref("concept map link end", "kg/concepts/links.json", end, end in TOP_IDS)
for f in files_in("kg/concepts/shard"):
    R = f"kg/concepts/shard/{f}"
    for rec in (load(R) or {}).values():
        for s in rec.get("sources") or []:
            src("knowledge source text", R, s)
        for cl in rec.get("claims") or []:
            for s in (cl.get("src") or cl.get("sources") or []) if isinstance(cl, dict) else []:
                src("knowledge source text", R, s) if isinstance(s, list) else None
        for r in rec.get("related") or []:
            concept("knowledge record", R, r)
for cat in sorted(os.listdir(os.path.join(PUB, "kg/catalog"))) if os.path.isdir(os.path.join(PUB, "kg/catalog")) else []:
    for f in files_in(f"kg/catalog/{cat}"):
        R = f"kg/catalog/{cat}/{f}"
        items = load(R)
        items = items.get("items") if isinstance(items, dict) else items
        for it in items or []:
            if not isinstance(it, dict):
                shape_error(R, "an item is not an object")
                continue
            if "src" in it:
                src("catalogue source text", R, it["src"])
            for c in it.get("concepts") or []:
                concept("knowledge record", R, c)
for f in files_in("kg/asked"):
    R = f"kg/asked/{f}"
    data = load(R)
    data = data.get("items") if isinstance(data, dict) else data
    for q in data or []:
        if not isinstance(q, dict):
            shape_error(R, "not a list of questions")
            break
        src("talk segment", R, ["l", q.get("talk"), q.get("seg")])
        if q.get("whoSlug"):
            ref("person", R, q["whoSlug"], q["whoSlug"] in PERSON)
        if q.get("place"):
            ref("place", R, q["place"], q["place"] in PLACES)
        for c in q.get("concepts") or []:
            concept("knowledge record", R, c)
for kind in ("v", "l", "t", "b", "s"):
    for f in files_in(f"kg/unit/{kind}"):
        R = f"kg/unit/{kind}/{f}"
        u = load(R) or {}
        ref("knowledge unit → its text", R, f[:-5], text_exists(kind, f[:-5]))
        for part in u.get("parts") or []:
            if isinstance(part, dict) and kind == "l" and isinstance(part.get("seg"), int):
                ref("talk segment", R, f[:-5], text_exists("l", f[:-5], part["seg"]), shown=f"{f[:-5]} segment {part['seg']}")
            for c in (part.get("concepts") or []) if isinstance(part, dict) else []:
                # [id, label, type, rec]: rec 1 = the chip links to the concept's page, 0 = a chip without a link.
                # A digest without rec (written before 6 Dec 2026) does not say which chips link: not checked.
                if isinstance(c, list) and len(c) > 3:
                    if c[3] == 1:
                        concept("knowledge record", R, c)
                else:
                    unchecked["concept chips of a digest without 'rec' (it does not say which chips link)"] += 1
            for ci in (part.get("cites") or []) if isinstance(part, dict) else []:
                vid = ci.get("id") if isinstance(ci, dict) else None
                if isinstance(vid, str) and vid:
                    ref("verse", R, vid, vid in VERSES)
man = load("kg/manifest.json") or {}
for d in man.get("domains") or []:
    slug = d.get("slug") if isinstance(d, dict) else d
    ref("knowledge domain page", "kg/manifest.json", slug, os.path.isfile(os.path.join(PUB, "kg/domains", f"{slug}.json")))
for f in files_in("kg/domains"):
    R = f"kg/domains/{f}"
    d = load(R) or {}
    for s in d.get("topSources") or []:
        src("knowledge source text", R, s)
    for c in d.get("topConcepts") or []:
        concept("knowledge record", R, c)

# ---- known faults, the result -------------------------------------------------------------------------------------------
known = {}
try:
    with open(A.known, encoding="utf-8") as fh:
        for k in json.load(fh).get("known", []):
            known[(k["kind"], k["ref"])] = k.get("finding", "")
except FileNotFoundError:
    pass
new, accepted = collections.defaultdict(list), collections.defaultdict(list)
for kind, items in broken.items():
    for rel, r in items:
        (accepted if (kind, str(r)) in known else new)[kind].append((rel, r))
for kind in sorted(set(checked) | set(broken)):
    n_new, n_acc = len(new.get(kind, [])), len(accepted.get(kind, []))
    print(f"{kind}: checked {checked[kind]:,} · broken {n_new}" + (f" (+{n_acc} known: {', '.join(sorted({known[(kind, str(r))] for _, r in accepted[kind]}))})" if n_acc else ""))
    for rel, r in new.get(kind, [])[: A.list]:
        print(f"    BROKEN {r}  ← {rel}")
    if n_new > A.list:
        print(f"    … {n_new - A.list} more in {A.out}")
for why, n in unchecked.items():
    print(f"not checked: {n:,} {why}")
for line in NOT_READ[:10]:
    print(f"not read: {line}")
if len(NOT_READ) > 10:
    print(f"not read: … {len(NOT_READ) - 10} more in {A.out}")
UNIVERSE = {"verse": VERSES, "talk segment": TALKS, "person": PERSON, "place": PLACES, "song": SONGS, "knowledge record": RECORDS}
doc = {
    "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "root": os.path.abspath(A.root),
    "kinds": {k: {"references": checked[k], "distinct_targets": len(seen[k]), "broken": len(new.get(k, [])),
                  "known": len(accepted.get(k, [])), "from": dict(origin[k].most_common())} for k in sorted(checked)},
    "nothing_links_to": {k: len(v - {t for t in seen[k]}) for k, v in UNIVERSE.items()},
    "broken": {k: [{"file": f, "ref": r} for f, r in v] for k, v in new.items()},
    "known": {k: [{"file": f, "ref": r, "finding": known[(k, str(r))]} for f, r in v] for k, v in accepted.items()},
    "not_read": NOT_READ, "not_checked": dict(unchecked),
}
os.makedirs(os.path.dirname(os.path.abspath(A.out)), exist_ok=True)
with open(A.out, "w", encoding="utf-8") as fh:
    json.dump(doc, fh, ensure_ascii=False, indent=1)
total, n_new, n_acc = sum(checked.values()), sum(len(v) for v in new.values()), sum(len(v) for v in accepted.values())
took = f"{time.time() - T0:.0f} s"
if n_new:
    print(f"RESULT: FAILED — {n_new} broken reference(s) among {total:,} ({took}; map: {A.out})")
    sys.exit(1)
print(f"RESULT: {total:,} references checked, none broken" + (f" beyond {n_acc} known" if n_acc else "") + f" ({took}; map: {A.out})")
