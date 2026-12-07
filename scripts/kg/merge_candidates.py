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

    python3 scripts/kg/merge_candidates.py --spelling [--stage3 public/corpus/stage3] [--index public/index] [--write]

--spelling proposes instead a spelling for single records (A5a-10): a group with `from` empty and `label` set changes nothing but the
name, once approved. Two sources, both read only: the index's people list (a record whose name equals, with case, diacritics and
punctuation set aside, the name of a person the index lists with diacritics: "Tamala Krsna" -> "Tamāla Kṛṣṇa"), and the words of the
printed books (stage 3 verses and book prose): a word of a name written without diacritics is spelled as the books print it when the
books print it that way at least 98 % of the time and in one spelling at least 90 % of the time ("Krsna" -> "Kṛṣṇa", "Sankirtana" ->
"Saṅkīrtana"; "Kali" and "Vasudeva" stay, the books print both forms). No rule can tell a name of today or of the West from a
Sanskrit word (Tarun Kanti Ghosh, New Vrindaban, ISKCON's legal name), nor a half-corrected name from a right one ("Tamala Kṛṣṇa
Goswami"), so every proposal waits for a person: `why` names each word changed and the books' figures, and `check` lists what the
reviewer should look at. Words in capitals (USA) are never changed.
"""
import argparse, json, os, re, unicodedata
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_COMB = re.compile("[̀-ͯ]")


def key(s):
    return re.sub(r"[^a-z0-9]+", " ", _COMB.sub("", unicodedata.normalize("NFD", s)).lower()).strip()


TOK = re.compile(r"[^\W\d_]+", re.U)


def deaccent(s):
    return _COMB.sub("", unicodedata.normalize("NFD", s))


def book_words(stage3):
    """lower-case word -> times the printed books (verses: translation, purport; book prose) use it; the Sanskrit verse lines,
    which are transliteration, and the word-for-word are left out"""
    from collections import Counter
    skip = {"verse_text", "verse_text_iast", "verse_text_devanagari", "synonyms", "word_for_word"}
    C = Counter()

    def walk(x):
        if isinstance(x, str):
            if len(x) >= 20:
                for w in TOK.findall(unicodedata.normalize("NFC", x)):
                    C[w.lower()] += 1
        elif isinstance(x, dict):
            for k, v in x.items():
                if k not in skip:
                    walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
    for sub in ("verses", "other_texts"):
        for dp, _, fs in os.walk(os.path.join(stage3, sub)):
            for f in fs:
                if f.endswith(".json"):
                    try:
                        with open(os.path.join(dp, f), encoding="utf-8") as fh:
                            walk(json.load(fh))
                    except (OSError, ValueError):
                        pass
    return C


def spelling(a, recs, taken):
    """proposals of a spelling for records whose name has a word without its diacritics (see --spelling above)"""
    from collections import Counter
    C = book_words(a.stage3)
    fam = defaultdict(Counter)
    for w, n in C.items():
        fam[deaccent(w)][w] += n

    def word(lw):
        g = fam.get(lw)
        if not g:
            return None
        tot, plain = sum(g.values()), g.get(lw, 0)
        dia = {w: n for w, n in g.items() if w != lw}
        if not dia or tot < 5 or plain > 0.02 * tot:
            return None
        best, nb = max(dia.items(), key=lambda kv: (kv[1], kv[0]))
        return (best, nb, plain) if nb >= 0.9 * sum(dia.values()) else None
    people = {}
    try:
        with open(os.path.join(a.index, "people.json"), encoding="utf-8") as fh:
            for p in json.load(fh):
                nm = p.get("name") if isinstance(p, dict) else None
                if isinstance(nm, str) and nm != deaccent(nm):
                    people.setdefault(key(nm), nm)
    except (OSError, ValueError):
        pass
    out = []
    for cid, (lab, typ, n) in recs.items():
        if cid in taken or not lab:
            continue
        if key(lab) in people and lab != people[key(lab)] and lab == deaccent(lab):
            out.append((n, {"to": cid, "label": people[key(lab)], "from": [],
                            "why": "Spelling (A5a-10): the index lists this person as \u201c%s\u201d; the record is named \u201c%s\u201d (%s mentions)." % (
                                people[key(lab)], lab, "{:,}".format(n)), "approved": "",
                            "check": "the same person as the index's? (a %s; the index lists disciples, guests and others who speak in the talks)" % (typ or "record without a type")}))
            continue
        parts, last, changed, kept = [], 0, [], []
        for m in TOK.finditer(lab):
            w = m.group()
            parts.append(lab[last:m.start()])
            last = m.end()
            r = word(w.lower()) if w == deaccent(w) and not (w.isupper() and len(w) > 1) else None
            if r:
                nw = r[0][:1].upper() + r[0][1:] if w[:1].isupper() else r[0]
                parts.append(nw)
                changed.append("%s \u2192 %s (books: %s \u00d7 %s, %s \u00d7 %s)" % (w, nw, "{:,}".format(r[1]), r[0], "{:,}".format(r[2]), w.lower()))
            else:
                parts.append(w)
                if w == deaccent(w) and w[:1].isupper():
                    kept.append(w)
        parts.append(lab[last:])
        if not changed:
            continue
        check = []
        if kept:
            check.append("words left as written (a name of today, of the West, or a word the books print in more than one way?): " + ", ".join(kept))
        if typ in ("place", "organization", "organisation", "institution", "publication"):
            check.append("a %s: keep the name as it is officially written?" % typ)
        g = {"to": cid, "label": "".join(parts), "from": [], "why": "Spelling (A5a-10) of \u201c%s\u201d (%s mentions, %s): %s." % (
            lab, "{:,}".format(n), typ or "no type", "; ".join(changed)), "approved": ""}
        if check:
            g["check"] = "; ".join(check)
        out.append((n, g))
    out.sort(key=lambda x: (-x[0], x[1]["to"]))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "kg"), help="the digest (concepts/shard/*.json are read)")
    ap.add_argument("--table", default=os.path.join(ROOT, "scripts", "overrides", "concept_merges.json"))
    ap.add_argument("--min", type=int, default=500, help="propose a group only when its records have at least this many mentions together")
    ap.add_argument("--write", action="store_true", help="add the new candidates to the table as proposals (approved empty)")
    ap.add_argument("--spelling", action="store_true", help="propose spellings of single records instead of merges (A5a-10)")
    ap.add_argument("--stage3", default=os.path.join(ROOT, "public", "corpus", "stage3"), help="--spelling: the stage 3 mirror (read only)")
    ap.add_argument("--index", default=os.path.join(ROOT, "public", "index"), help="--spelling: the index (people.json is read)")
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
        if not a.spelling and not g.get("from"):
            continue                                          # a spelling of one record (from empty) does not keep it out of a merge
        taken.add(g.get("to"))
        taken.update(g.get("from") or [])
    if a.spelling:
        cands = spelling(a, recs, taken)
        for n, g in cands:
            print("%7s  %-38s %s -> %s%s" % ("{:,}".format(n), g["to"], recs[g["to"]][0], g["label"], "   [check]" if g.get("check") else ""))
        print("%d spellings proposed (%d with a point to check)" % (len(cands), sum(1 for _, g in cands if g.get("check"))))
    else:
        cands = merge_groups(a, recs, taken)
    if a.write and cands:
        table.setdefault("groups", []).extend(g for _, g in cands)
        with open(a.table, "w", encoding="utf-8") as fh:
            json.dump(table, fh, ensure_ascii=False, indent=1)
            fh.write("\n")
        print("added %d proposals to %s (approved empty: nothing changes until a person approves a group)" % (len(cands), a.table))


def merge_groups(a, recs, taken):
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
    return cands


if __name__ == "__main__":
    main()
