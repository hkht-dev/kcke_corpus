#!/usr/bin/env python3
"""raw_census.py — which top-level parts of the raw stage-4 files does build_kg.py NOT carry into public/kg?

    python3 scripts/kg/raw_census.py [--src data/stage4] [--json scripts/kg/raw_census.json] [--jobs 4]

Read-only scan of the four kg_extracted_* folders (about one minute with 4 workers). It lists
  * the non-empty top-level LISTS that the builder neither reads as a family nor folds into one
    (FAMILIES and fold_family() are imported from scripts/build_kg.py, so the two cannot drift apart), and
  * the top-level OBJECTS (metadata / validation blocks) the builder does not read.
The result is written to scripts/kg/raw_census.json, which scripts/kg/pipeline_doc.py prints in
docs/KG_PIPELINE.md ("Raw data the digest does not carry"). Nothing under public/kg is touched.
"""
import argparse, json, os, sys, time
from collections import Counter
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import build_kg  # noqa: E402  (FAMILIES, fold_family, DEFAULT_SRC, ROOT; importing it runs nothing — it has a __main__ guard)

FAMILIES = build_kg.FAMILIES
FOLDERS = (("v", "kg_extracted_v8"), ("l", "kg_extracted_v9_lectures"), ("t", "kg_extracted_v10_letters"), ("b", "kg_extracted_v10_prose"))
READ_DIRECTLY = {"domain_tags", "source_record", "independent_validation", "validation_report"}   # used by reduce_file() outside gather()


def carried(k, v):
    """same rule as build_kg.gather(): the family itself, or a piece of a resumed run that fold_family() assigns to one"""
    if k in FAMILIES or k in READ_DIRECTLY:
        return True
    return bool(v) and isinstance(v, (list, dict)) and build_kg.fold_family(k) is not None


def scan(path):
    try:
        with open(path, "rb") as fh:
            d = json.loads(fh.read())
    except Exception:
        return None
    if not isinstance(d, dict):
        return None
    lists, blocks = {}, []
    for k, v in d.items():
        if not isinstance(k, str) or carried(k, v):
            continue
        if isinstance(v, list):
            if v:
                lists[k] = len(v)
        elif isinstance(v, dict) and v:
            blocks.append(k)
    return lists, blocks


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=build_kg.DEFAULT_SRC)
    ap.add_argument("--json", default=os.path.join(HERE, "raw_census.json"))
    ap.add_argument("--jobs", type=int, default=4)
    a = ap.parse_args()
    t0 = time.time()
    files, bad = {}, {}
    lists, blocks = {}, {}
    with Pool(max(1, a.jobs)) as pool:
        for kind, folder in FOLDERS:
            root = os.path.join(a.src, folder)
            names = sorted(f for f in os.listdir(root) if f.endswith(".json") and not f.endswith("_rejected_empty.json")) if os.path.isdir(root) else []
            files[kind], bad[kind] = len(names), 0
            for r in pool.imap_unordered(scan, [os.path.join(root, f) for f in names], chunksize=100):
                if r is None:
                    bad[kind] += 1
                    continue
                for k, n in r[0].items():
                    e = lists.setdefault(k, {}).setdefault(kind, [0, 0])
                    e[0] += 1
                    e[1] += n
                for k in r[1]:
                    blocks.setdefault(k, Counter())[kind] += 1
            print("%s %s: %s files, %s unreadable (%.0f s)" % (kind, folder, files[kind], bad[kind], time.time() - t0), flush=True)
    total = lambda v: sum(x[1] for x in v.values())
    out = {
        "note": "Top-level parts of the raw stage-4 files that scripts/build_kg.py does not carry into public/kg. lists: key -> kind -> [files with a non-empty list, items]; blocks: key -> kind -> files.",
        "src": os.path.relpath(a.src, build_kg.ROOT) if a.src.startswith(build_kg.ROOT) else a.src,
        "measuredAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "files": files, "unreadable": bad,
        "families": list(FAMILIES), "read_directly": sorted(READ_DIRECTLY) + ["overall_status", "postprocessing_status"],
        "lists": {k: v for k, v in sorted(lists.items(), key=lambda kv: (-total(kv[1]), kv[0]))},
        "blocks": {k: dict(v) for k, v in sorted(blocks.items(), key=lambda kv: (-sum(kv[1].values()), kv[0]))},
    }
    with open(a.json, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("lists not carried: %d keys, %s items; object blocks not read: %d keys; wrote %s (%.0f s)" % (
        len(lists), "{:,}".format(sum(total(v) for v in lists.values())), len(blocks), a.json, time.time() - t0))
    for k, v in list(out["lists"].items())[:14]:
        print("  %-36s %s" % (k, "  ".join("%s %s/%s" % (kd, "{:,}".format(v[kd][1]), "{:,}".format(v[kd][0])) for kd, _ in FOLDERS if kd in v)))


if __name__ == "__main__":
    main()
