#!/usr/bin/env python3
"""validate_coverage.py — check the coverage index (public/index/stage4/, written by scripts/build_coverage.py) against itself
and against the two mirrors on disk. Read only. Exit 0 when everything agrees, 1 on any difference, 2 when an input is missing.

    python3 scripts/validate_coverage.py [--index public/index/stage4] [--stage3 public/corpus/stage3] [--stage4 data/stage4]
                                         [--deep N] [--quiet]

Nothing is imported from build_coverage.py: every figure is derived again here, in a second way.
  1. The index agrees with itself. Per collection, the rows file, the detail shards, missing.json and summary.json give the
     same texts (one detail record per row id), the same status counts (complete / partial / none / excluded), the same parts
     expected and found, the same texts per flag (`flagged`), the same empty parts (`emptyParts`), and the record counts of
     summary.json equal the sum over the distinct stage 4 files of the detail shards.
  2. The disk agrees with the index. The number of stage 3 files of each collection; each stage 4 folder (files, bytes);
     every part the index calls extracted has its file, with the size the index gives; every part it calls missing has
     none; and no stage 4 file is left out (counted parts + uncounted extras + orphans + unexpected names = files on disk).
  3. --deep N re-reads N stage 4 files (spread evenly over all of them; --deep 0 reads every one, ~5 GB) and compares their
     record counts with the detail shards. Default 300.
  4. No e-mail-like string anywhere in the index (audit A8b-02).
Tracker row 15.2; audit A6b-13. Runs in about 20 s with the default --deep.
"""
import argparse, json, os, re, sys
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STAGE3_DIR = {"verses": "verses", "lectures": "lectures", "letters": "letters", "prose": "other_texts", "songs": "songs"}
# record kinds counted as top-level array lengths; "answered" = answers_questions of every semantic chunk
ARRAYS = {
    "chunks": ["semantic_chunks"], "concepts": ["concept_nodes"], "claims": ["claim_nodes"], "rels": ["relationship_records"],
    "cites": ["scriptural_source_nodes"], "questions": ["question_nodes"], "analogies": ["analogies"], "refuted": ["refuted_views"],
    "instructions": ["instructions"], "stories": ["stories_or_events"], "chains": ["process_chains"], "terms": ["sanskrit_terms"],
    "answers": ["answer_nodes"], "evidence": ["evidence_records"], "structure": ["source_structure_nodes"], "tags": ["domain_tags"],
    "flags": ["siddhanta_validation_flags"], "gaps": ["source_gap_report"], "warnings": ["validation_warnings"],
    "links": ["cross_segment_link_candidates", "cross_letter_link_candidates", "cross_chunk_link_candidates"], "repairs": ["repair_log"],
}
EMAIL = re.compile(r"[^\s\"@＠﹫][@＠﹫][^\s\"@＠﹫]*?\.[^\W\d_]")
MISSING, PRESENT, EMPTY, UNREADABLE = 0, 1, 2, 3

problems = []


def bad(msg):
    problems.append(msg)


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def recount(path):
    """the record counts of one stage 4 file, derived here"""
    with open(path, "rb") as fh:
        d = json.loads(fh.read())
    out = {k: sum(len(d[f]) for f in fs if isinstance(d.get(f), list)) for k, fs in ARRAYS.items()}
    out["answered"] = sum(len(c["answers_questions"]) for c in (d.get("semantic_chunks") if isinstance(d.get("semantic_chunks"), list) else [])
                          if isinstance(c, dict) and isinstance(c.get("answers_questions"), list))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--index", default=os.path.join(ROOT, "public", "index", "stage4"))
    ap.add_argument("--stage3", default=os.path.join(ROOT, "public", "corpus", "stage3"))
    ap.add_argument("--stage4", default=os.path.join(ROOT, "data", "stage4"))
    ap.add_argument("--deep", type=int, default=300, help="stage 4 files to read again and recount (0 = all of them)")
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    say = (lambda *x: None) if a.quiet else (lambda *x: print(*x, flush=True))
    for p in (a.index, a.stage3, a.stage4):
        if not os.path.isdir(p):
            print("not found: %s" % p, file=sys.stderr)
            return 2
    s = load(os.path.join(a.index, "summary.json"))
    missing = load(os.path.join(a.index, "missing.json"))
    orphans = load(os.path.join(a.index, "orphans.json"))
    flag_bits = s["flags"]
    count_keys = s["countKeys"]
    on_disk = {}                                   # folder -> {name: size}
    for e in sorted(os.scandir(a.stage4), key=lambda x: x.name):
        if e.is_dir() and not e.name.startswith(("_", ".")):
            with os.scandir(e.path) as it:
                on_disk[e.name] = {x.name: x.stat().st_size for x in it if x.is_file() and not x.name.startswith(".")}
    accounted = Counter()                          # (folder, name) -> times the index places it
    deep_pool = []                                 # (folder, name, counts tuple) of counted files
    grand_files = 0

    for ck in s["order"]:
        c = s["collections"][ck]
        rows = load(os.path.join(a.index, c["rowsFile"]))
        ids, st, found, exp, fl = (rows["cols"][k] for k in ("id", "st", "found", "exp", "fl"))
        # --- 1. the index agrees with itself
        if len(ids) != c["stage3Files"] or rows["n"] != len(ids):
            bad("%s: %d rows, summary says %d texts" % (ck, len(ids), c["stage3Files"]))
        excluded = sum(1 for e in exp if e == 0)
        for name, want, got in (("complete", c["complete"], sum(1 for x in st if x == 2)), ("partial", c["partial"], sum(1 for x in st if x == 1)),
                                ("none", c["none"], sum(1 for x in st if x == 0)), ("excluded", c["excluded"], excluded),
                                ("parts expected", c["parts"]["expected"], sum(exp)), ("parts found", c["parts"]["found"], sum(found))):
            if want != got:
                bad("%s: %s — summary %d, rows %d" % (ck, name, want, got))
        if "flagged" in c:
            for nm, bit in flag_bits.items():
                n = sum(1 for f in fl if f & bit)
                if c["flagged"].get(nm, 0) != n:
                    bad("%s: texts flagged %s — summary %d, rows %d" % (ck, nm, c["flagged"].get(nm, 0), n))
        mc = missing["collections"][ck]
        if sorted(mc["none"]) != sorted(i for i, x in zip(ids, st) if x == 0) or sorted(mc["partial"]) != sorted(i for i, x in zip(ids, st) if x == 1) \
                or sorted(mc["excluded"]) != sorted(i for i, e in zip(ids, exp) if e == 0):
            bad("%s: missing.json does not list the rows' waiting / partial / excluded texts" % ck)
        # detail shards
        detail = {}
        ddir = os.path.join(a.index, "detail", c["kind"])
        shards = sorted(os.listdir(ddir)) if os.path.isdir(ddir) else []
        for fn in shards:
            sh = load(os.path.join(ddir, fn))
            cols = sh["partCols"]
            for i, it in sh["items"].items():
                if i in detail:
                    bad("%s: %s is in two detail shards" % (ck, i))
                detail[i] = (sh, it, cols)
        if set(detail) != set(ids):
            bad("%s: detail shards hold %d texts, rows %d (%d differ)" % (ck, len(detail), len(ids), len(set(detail) ^ set(ids))))
        files_seen = {}                            # (folder, name) -> counts (each file once, however many texts share it)
        empty_parts = set()
        folder = c["folder"]
        for i, s_, e_, f_, x_ in zip(ids, st, exp, found, fl):
            if i not in detail:
                continue
            sh, it, cols = detail[i]
            parts = it["p"]
            got = sum(1 for t in parts if t[1] in (PRESENT, EMPTY, UNREADABLE))
            if len(parts) != e_ or got != f_:
                bad("%s/%s: detail has %d parts (%d found), rows %d (%d)" % (ck, i, len(parts), got, e_, f_))
            for t in parts:
                row = dict(zip(cols, t))
                state = row["state"]
                if state == MISSING:
                    name = row["part"] + (sh["suffix"] or "") if sh["suffix"] else None
                    if name and folder and name in on_disk.get(folder, {}):
                        bad("%s/%s: part %s is called missing, but %s/%s exists" % (ck, i, row["part"], folder, name))
                    continue
                f = row.get("file") or row["part"] + (sh["suffix"] or "")
                fdir, fname = (f.split("/", 1) if "/" in f else (sh["folder"], f))
                size = on_disk.get(fdir, {}).get(fname)
                if size is None:
                    bad("%s/%s: %s/%s is called extracted but is not on disk" % (ck, i, fdir, fname))
                elif size != row["bytes"]:
                    bad("%s/%s: %s/%s has %d bytes, the index says %d" % (ck, i, fdir, fname, size, row["bytes"]))
                if state == EMPTY:
                    empty_parts.add(row["part"])
                files_seen[(fdir, fname)] = tuple(row.get(k, 0) for k in count_keys)
            for x in it.get("x") or []:
                files_seen.setdefault((folder, x["file"]), None)
                if on_disk.get(folder, {}).get(x["file"]) != x["bytes"]:
                    bad("%s/%s: extra file %s is not on disk with %d bytes" % (ck, i, x["file"], x["bytes"]))
        for key in files_seen:
            accounted[key] += 1
        for key, cnt in files_seen.items():
            if cnt is not None:
                deep_pool.append((key[0], key[1], cnt))
        if "emptyParts" in c and c["emptyParts"] != len(empty_parts):
            bad("%s: emptyParts — summary %d, detail %d" % (ck, c["emptyParts"], len(empty_parts)))
        # record counts: the summary counts every stage 4 file of the collection's folders once; the shards carry the
        # counts of the counted files only — equal when the collection has no uncounted file (stray copy, orphan, odd name)
        sums = [0] * len(count_keys)
        for cnt in files_seen.values():
            if cnt is not None:
                for j, v in enumerate(cnt):
                    sums[j] += v or 0
        uncounted = {k_ for k_, v in files_seen.items() if v is None} | {(o["folder"], o["file"]) for o in orphans["orphans"] + orphans["unexpected"] if o["folder"] in c["folders"]}
        uncounted -= {k_ for k_, v in files_seen.items() if v is not None}
        for j, k in enumerate(count_keys):
            want = c["counts"].get(k, 0)
            if (not uncounted and want != sums[j]) or want < sums[j]:
                bad("%s: %s — summary %d, sum over the counted files %d%s" % (ck, k, want, sums[j], " (+%d uncounted files)" % len(uncounted) if uncounted else ""))
        # --- 2. the disk agrees with the index
        s3dir = os.path.join(a.stage3, STAGE3_DIR[ck])
        n3 = 0
        for dp, dns, fns in os.walk(s3dir):
            dns[:] = [x for x in dns if not x.startswith(("_", "."))]      # folders the generator skips as well
            n3 += sum(1 for fn in fns if fn.endswith(".json") and not fn.startswith("."))
        if n3 != c["stage3Files"]:
            bad("%s: %d stage 3 files on disk, the index says %d" % (ck, n3, c["stage3Files"]))
        grand_files += c["stage4Files"]
        say("%-9s %6d texts · %6d of %6d parts found · %6d files on disk in its folders" % (
            ck, len(ids), sum(found), sum(exp), sum(len(on_disk.get(f_, {})) for f_ in c["folders"])))

    rf = s["report"]["stage4"]["folders"]
    for f_, names in on_disk.items():
        if f_ not in rf or rf[f_]["files"] != len(names) or rf[f_]["bytes"] != sum(names.values()):
            bad("stage 4 folder %s: %d files, %d bytes on disk; the index says %s" % (f_, len(names), sum(names.values()), rf.get(f_)))
    for o in orphans["orphans"] + orphans["unexpected"]:
        accounted[(o["folder"], o["file"])] += 1
    left_out = [(f_, n) for f_, names in on_disk.items() for n in names if (f_, n) not in accounted]
    if left_out:
        bad("%d stage 4 files are in no list of the index, e.g. %s/%s" % (len(left_out), left_out[0][0], left_out[0][1]))
    if grand_files != sum(len(v) for v in on_disk.values()):
        bad("stage 4 files: the collections count %d, the disk holds %d" % (grand_files, sum(len(v) for v in on_disk.values())))

    # --- 3. read some stage 4 files again
    deep_pool.sort()
    if a.deep == 0 or a.deep >= len(deep_pool):
        pick = deep_pool
    else:
        step = len(deep_pool) / a.deep
        pick = [deep_pool[int(k * step)] for k in range(a.deep)]
    for f_, n, cnt in pick:
        try:
            got = recount(os.path.join(a.stage4, f_, n))
        except Exception as e:  # noqa: BLE001
            bad("%s/%s: could not be read again (%s)" % (f_, n, str(e)[:80]))
            continue
        diff = [k for j, k in enumerate(count_keys) if (cnt[j] or 0) != got.get(k, 0)]
        if diff:
            bad("%s/%s: counts differ from the detail shard in %s" % (f_, n, ", ".join(diff)))
    say("re-read %d stage 4 files and compared their record counts" % len(pick))

    # --- 4. no e-mail address in the index
    for dp, _, fns in os.walk(a.index):
        for fn in fns:
            if fn.endswith(".json"):
                with open(os.path.join(dp, fn), encoding="utf-8") as fh:
                    if EMAIL.search(fh.read()):
                        bad("%s: holds an e-mail-like string" % os.path.relpath(os.path.join(dp, fn), a.index))

    if problems:
        for p in problems[:60]:
            print("DIFFERENCE: " + p)
        print("coverage index: %d difference(s)%s" % (len(problems), " (first 60 shown)" if len(problems) > 60 else ""))
        return 1
    say("coverage index: OK — agrees with itself and with the files on disk")
    return 0


if __name__ == "__main__":
    sys.exit(main())
