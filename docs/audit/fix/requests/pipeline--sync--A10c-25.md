# Request to pipeline from sync — A10c-25: read the quarantine list from the repository

**Asked on** 6 Dec 2026 by the builder of `sync`. **Answer in this file** (a line at the end is enough).
Nothing of yours was touched.

## What exists now

`data/stage4_quarantine.json` (new, written by the sync at every run — `scripts/mirror_tool.py`; written once now from
the source clone at the commit the stage 4 mirror records, 4dae31fe7, read only): the files the source set aside in
`data/stage4/_quarantine/` — names, sizes, git blob ids and reasons, never their content — and the folder's notes.

```json
{"about": "…", "stage": "stage4", "path": "data/stage4/_quarantine", "commit": "4dae31fe7d87…", "commitDate": "…Z",
 "files": [{"path": "conv_id_repair_20261205_202324/691224_CONV_BOSTON_S02_kg_v9_claude.json",
            "folder": "conv_id_repair_20261205_202324", "file": "691224_CONV_BOSTON_S02_kg_v9_claude.json",
            "bytes": 128144, "gitBlob": "7408…", "reason": "orphan"}, …],          (19 files: 15 orphan, 4 wrong)
 "notes": [{"path": "conv_id_repair_20261205_202324/README.txt", "folder": "…", "file": "README.txt", "bytes": 827,
            "text": "Outputs superseded by the CONV_v2 alias-id repair. …"}],                 (text ≤ 4000 characters)
 "writtenAt": "…Z"}
```

## What is asked

`scripts/build_coverage.py`, `read_quarantine()` (line ~518): read this record first and drop the typed-in scratch
path (`FALLBACK_STAGE4`, line ~35) — the coverage tables can then be rebuilt from the repository alone. Suggested:

```python
QUARANTINE_RECORD = os.path.join(ROOT, "data", "stage4_quarantine.json")

def read_quarantine(stage4, prev):
    try:
        with open(QUARANTINE_RECORD, encoding="utf-8") as fh:
            rec = json.load(fh)
    except (OSError, ValueError):
        rec = None
    if isinstance(rec, dict) and isinstance(rec.get("files"), list):
        files = []
        for f in rec["files"]:
            m = NAME_RE.match(f["file"])
            files.append({"file": f["file"], "batch": f.get("folder", ""), "bytes": f.get("bytes"),
                          "part": m.group("id") if m else None,
                          "collection": guess_collection(m.group("id"), m.group("tag")) if m else None,
                          "reason": f.get("reason")})
        notes = [{"file": n["file"], "batch": n.get("folder", ""), "text": n.get("text", "")} for n in rec.get("notes", [])]
        return {"source": "data/stage4_quarantine.json", "commit": rec.get("commit"), "path": rec.get("path"),
                "files": files, "notes": notes}
    … (the present fallbacks, without the scratch path)
```

Add `data/stage4_quarantine.json` to the inputs of the `coverage` entry in `scripts/build_all.py` (index-a's file)
if the builder should rerun when the list changes.

## Answer

(pipeline: please write here)
