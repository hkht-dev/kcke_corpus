#!/usr/bin/env python3
"""merge_candidates.py — propose groups of concept records that carry the same name, for a person to review (stdlib only).

    python3 scripts/kg/merge_candidates.py [--out public/kg] [--table scripts/overrides/concept_merges.json] [--min 500] [--write]

The digest keeps one record per concept id of the extraction, and the extraction often gives one idea several ids (Kṛṣṇa:
Concept_Krishna, Person_Krishna, Concept_Krsna …). Merging them is a judgement about meaning — the same name can belong to two
persons (Vasudeva, Kṛṣṇa's father, and Vāsudeva, Kṛṣṇa Himself, fold to one spelling) — so the generator merges only groups that a
person has approved in the table (`approved`: who decided, and when). This script only finds candidates: records whose names are
equal with case, diacritics and punctuation set aside, and whose mentions together reach --min. It prints them; with --write it adds
the groups that are not in the table yet as proposals (`approved` empty: they change nothing until a person fills it in). The id
that stays is the most mentioned one; ids already in a group of the table are left out.
"""
import argparse, json, os, re, unicodedata
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_COMB = re.compile("[̀-ͯ]")


def key(s):
    return re.sub(r"[^a-z0-9]+", " ", _COMB.sub("", unicodedata.normalize("NFD", s)).lower()).strip()


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "kg"), help="the digest (concepts/shard/*.json are read)")
    ap.add_argument("--table", default=os.path.join(ROOT, "scripts", "overrides", "concept_merges.json"))
    ap.add_argument("--min", type=int, default=500, help="propose a group only when its records have at least this many mentions together")
    ap.add_argument("--write", action="store_true", help="add the new candidates to the table as proposals (approved empty)")
    a = ap.parse_args()
    sdir = os.path.join(a.out, "concepts", "shard")
    recs = {}
    for f in sorted(os.listdir(sdir)):
        with open(os.path.join(sdir, f), encoding="utf-8") as fh:
            for cid, c in json.load(fh).items():
                recs[cid] = (c.get("label") or "", c.get("type") or "", int(c.get("n") or 0))
    table = {"groups": []}
    if os.path.isfile(a.table):
        with open(a.table, encoding="utf-8") as fh:
            table = json.load(fh)
    taken = set()
    for g in table.get("groups") or []:
        taken.add(g.get("to"))
        taken.update(g.get("from") or [])
    by = defaultdict(list)
    for cid, (lab, typ, n) in recs.items():
        if cid not in taken and key(lab):
            by[key(lab)].append(cid)
    cands = []
    for k, ids in by.items():
        if len(ids) < 2:
            continue
        ids.sort(key=lambda i: (-recs[i][2], i))
        tot = sum(recs[i][2] for i in ids)
        if tot < a.min:
            continue
        types = sorted({recs[i][1] for i in ids})
        why = "Same name with case, diacritics and punctuation set aside: %s (%s mentions). Types: %s." % (
            " · ".join("%s %s" % (i, "{:,}".format(recs[i][2])) for i in ids), "{:,}".format(tot), ", ".join(types))
        if len(types) > 1:
            why += " Check that every id names the same person, place or idea before approving."
        cands.append((tot, {"to": ids[0], "label": recs[ids[0]][0], "from": ids[1:], "why": why, "approved": ""}))
    cands.sort(key=lambda x: (-x[0], x[1]["to"]))
    for tot, g in cands:
        print("%8s  %-40s <- %s" % ("{:,}".format(tot), g["to"], ", ".join(g["from"])))
    print("%d candidate groups with at least %d mentions (records with the same name: %d names in all)" % (
        len(cands), a.min, sum(1 for v in by.values() if len(v) > 1)))
    if a.write and cands:
        table.setdefault("groups", []).extend(g for _, g in cands)
        with open(a.table, "w", encoding="utf-8") as fh:
            json.dump(table, fh, ensure_ascii=False, indent=1)
            fh.write("\n")
        print("added %d proposals to %s (approved empty: nothing is merged until a person approves a group)" % (len(cands), a.table))


if __name__ == "__main__":
    main()
