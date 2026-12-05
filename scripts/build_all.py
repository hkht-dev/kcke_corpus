#!/usr/bin/env python3
"""Run every generator of the site's data, in dependency order, and only where its inputs changed (pure stdlib).

    python3 scripts/build_all.py                 run the builders whose inputs changed since they last ran
    python3 scripts/build_all.py --force         run all of them            (FORCE_BUILD=1 does the same)
    python3 scripts/build_all.py --only index,songs      /  --skip kg,search   (SKIP_SEARCH=1 = --skip search)
    python3 scripts/build_all.py --check         run nothing; exit 10 when something is stale, 0 when all is fresh
    python3 scripts/build_all.py --mark kg       record a builder as up to date without running it
    python3 scripts/build_all.py --list          show every builder, its inputs and whether it is stale

  order      script                      reads                                        writes
  index      scripts/build_index.py      stage-3 mirror, SOURCE.json                  public/index/** (its own files)
  songs      scripts/build_songs.py      stage-3 mirror: songs/                       public/index/songs/
  graph      scripts/build_graph.py      public/index (xref, lectures, letters, …)    public/index/related/, network/
  coverage   scripts/build_coverage.py   stage-3 mirror + stage-4 mirror              public/index/stage4/
  kg         scripts/build_kg.py         stage-4 mirror, stage-3 talks, public/index   public/kg/
  search     scripts/build_search.mjs    stage-3 mirror                               public/pagefind/
  sem        scripts/sem/build_sem.py    stage-3 mirror, public/index, public/kg      public/index/sem/

A builder whose script does not exist is skipped. "Inputs changed" is decided from a key per builder — the SHA-256 of
its script and of the checksum list(s) of the mirror(s) it reads (public/index/SHA256SUMS.txt for stage 3,
data/stage4.SHA256SUMS.txt for stage 4) plus the keys of the builders it depends on. The key of the last successful
run is kept in public/index/build_state.json, which is committed with the generated files, so a fresh checkout (CI)
knows what is up to date. A builder also runs when the folder it writes is missing.

Locations follow the same environment variables as the sync: OUT_ROOT, MIRROR_DIR, SOURCE_JSON, INDEX_DIR, STAGE4_DIR,
STAGE4_SOURCE_JSON, STAGE4_SUMS, KG_DIR, PAGEFIND_DIR. They are exported to every builder; builders with command-line options get them
as options too (build_graph --index, build_coverage --stage3/--stage4/--out/--commit, build_kg --src/--out/--index/--corpus).
The generated folders are siblings: unless KG_DIR / PAGEFIND_DIR say otherwise, kg/ and pagefind/ are written next to the
index folder, so a run with INDEX_DIR=/scratch/x/index writes nothing into this checkout. build_search.mjs can only read
public/corpus/stage3, so it is skipped when MIRROR_DIR points somewhere else.
"""
import argparse
import datetime
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


def _loc(var, *default):
    """An absolute path: the builders run with the checkout as working directory, whatever ours is."""
    return os.path.abspath(os.environ.get(var) or os.path.join(*default))


OUT_ROOT = _loc("OUT_ROOT", ROOT)
REAL_MIRROR = os.path.join(ROOT, "public", "corpus", "stage3")
MIRROR = _loc("MIRROR_DIR", OUT_ROOT, "public", "corpus", "stage3")
SOURCE_JSON = _loc("SOURCE_JSON", os.path.dirname(MIRROR), "SOURCE.json")
INDEX = _loc("INDEX_DIR", OUT_ROOT, "public", "index")
STAGE4 = _loc("STAGE4_DIR", OUT_ROOT, "data", "stage4")
SUMS3 = os.path.join(INDEX, "SHA256SUMS.txt")
SUMS4 = _loc("STAGE4_SUMS", os.path.dirname(STAGE4), "stage4.SHA256SUMS.txt")
SOURCE4_JSON = _loc("STAGE4_SOURCE_JSON", os.path.dirname(STAGE4), "SOURCE_stage4.json")
KG = _loc("KG_DIR", os.path.dirname(INDEX), "kg")              # generated folders are siblings of the index folder
PAGEFIND = _loc("PAGEFIND_DIR", os.path.dirname(INDEX), "pagefind")
STATE = os.path.join(INDEX, "build_state.json")


def log(msg):
    print("[build] %s" % msg, flush=True)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def file_id(path):
    try:
        with open(path, "rb") as f:
            return sha(f.read())[:20]
    except OSError:
        return "missing"


def sums_id(path, prefix=None):
    """Identity of a mirror = hash of its checksum list (optionally only the lines of one sub-folder)."""
    try:
        with open(path, "rb") as f:
            data = f.read()
    except OSError:
        return None
    if prefix:
        p = prefix.encode()
        data = b"\n".join(ln for ln in data.split(b"\n") if ln.partition(b"  ")[2].startswith(p))
    return sha(data)[:20]


def listing_id(base):
    """Fallback identity when no checksum list exists yet: names, sizes and modification times."""
    h = hashlib.sha256()
    n = 0
    for b, dirs, names in os.walk(base):
        dirs.sort()
        for name in sorted(names):
            try:
                st = os.stat(os.path.join(b, name))
            except OSError:
                continue
            h.update(("%s/%s\0%d\0%d\n" % (os.path.relpath(b, base), name, st.st_size, st.st_mtime_ns)).encode("utf-8", "surrogateescape"))
            n += 1
    return "listing:%d:%s" % (n, h.hexdigest()[:20])


def stage3_id(prefix=None):
    return sums_id(SUMS3, prefix) or listing_id(os.path.join(MIRROR, prefix) if prefix else MIRROR)


def stage4_id():
    return sums_id(SUMS4) or listing_id(STAGE4)


def source_commit():
    try:
        with open(SOURCE_JSON, encoding="utf-8") as f:
            return str(json.load(f).get("commit"))
    except (OSError, ValueError):
        return "none"


def stage4_commit():
    try:
        with open(SOURCE4_JSON, encoding="utf-8") as f:
            return str(json.load(f).get("commit") or "")
    except (OSError, ValueError):
        return ""


def script(name):
    return os.path.join(ROOT, "scripts", name)


# name, script, command, inputs (callables → identity strings), builders it depends on, folder/file that must exist afterwards
BUILDERS = [
    dict(name="index", script="build_index.py", cmd=lambda: [sys.executable, script("build_index.py")],
         inputs=lambda: [stage3_id(), source_commit()], after=[], out=lambda: os.path.join(INDEX, "manifest.json")),
    dict(name="songs", script="build_songs.py", cmd=lambda: [sys.executable, script("build_songs.py")],
         inputs=lambda: [stage3_id("songs/")], after=[], out=lambda: os.path.join(INDEX, "songs")),
    dict(name="graph", script="build_graph.py", cmd=lambda: [sys.executable, script("build_graph.py"), "--index", INDEX],
         inputs=lambda: [stage3_id()], after=["index"], out=lambda: os.path.join(INDEX, "related")),
    dict(name="coverage", script="build_coverage.py",
         cmd=lambda: [sys.executable, script("build_coverage.py"), "--stage3", MIRROR, "--stage4", STAGE4,
                      "--out", os.path.join(INDEX, "stage4")] + (["--commit", stage4_commit()] if stage4_commit() else []),
         inputs=lambda: [stage3_id(), stage4_id(), stage4_commit()], after=[], out=lambda: os.path.join(INDEX, "stage4")),
    dict(name="kg", script="build_kg.py",
         cmd=lambda: [sys.executable, script("build_kg.py"), "--src", STAGE4, "--out", KG, "--index", INDEX, "--corpus", MIRROR],
         # also the stage 3 mirror and the index: asked/ reads the talk transcripts, and every label, date and place
         # comes from public/index — a re-made index must re-make the digest
         inputs=lambda: [stage4_id(), stage3_id()], after=["index"], out=lambda: KG),
    dict(name="search", script="build_search.mjs", cmd=lambda: ["node", script("build_search.mjs")],
         inputs=lambda: [stage3_id()], after=[], out=lambda: PAGEFIND),
    # search by meaning (docs/SEM_NOTES.md): needs numpy scipy gensim scikit-learn umap-learn snowballstemmer; without
    # them it changes nothing and exits 0. SEM_WORK=<folder> keeps its trained model between runs.
    dict(name="sem", script="sem/build_sem.py", cmd=lambda: [sys.executable, script("sem/build_sem.py"), "--out", os.path.join(INDEX, "sem")],
         inputs=lambda: [stage3_id()], after=["index"], out=lambda: os.path.join(INDEX, "sem")),
]
BY_NAME = {b["name"]: b for b in BUILDERS}


def key_of(b):
    """Changes exactly when the builder's code or the data it reads changes."""
    parts = [file_id(script(b["script"]))] + list(b["inputs"]())
    for dep in b["after"]:
        d = BY_NAME[dep]
        # the dependency's code and data, not its provenance (a new upstream commit without file changes rebuilds nothing downstream)
        parts.append(file_id(script(d["script"])))
    return sha(json.dumps(parts).encode())[:24]


def load_state():
    try:
        with open(STATE, encoding="utf-8") as f:
            s = json.load(f)
        return s if isinstance(s, dict) else {}
    except (OSError, ValueError):
        return {}


def save_state(state):
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    tmp = STATE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    os.replace(tmp, STATE)


def names(csv):
    out = [n.strip() for n in (csv or "").split(",") if n.strip()]
    bad = [n for n in out if n not in BY_NAME]
    if bad:
        sys.exit("unknown builder(s): %s (known: %s)" % (", ".join(bad), ", ".join(BY_NAME)))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--skip", default="")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--mark", default="")
    ap.add_argument("--no-outputs", action="store_true", help="do not look at output folders (sparse checkouts)")
    a = ap.parse_args()
    force = a.force or os.environ.get("FORCE_BUILD") == "1"
    only, skip, mark = names(a.only), names(a.skip), names(a.mark)
    if os.environ.get("SKIP_SEARCH") == "1" and "search" not in skip:
        skip.append("search")
    state = load_state()

    if mark:
        for n in mark:
            state[n] = {"key": key_of(BY_NAME[n]), "at": now(), "marked": True}
            log("%s: recorded as up to date (not run)" % n)
        save_state(state)
        return 0

    env = dict(os.environ, OUT_ROOT=OUT_ROOT, MIRROR_DIR=MIRROR, SOURCE_JSON=SOURCE_JSON, INDEX_DIR=INDEX, STAGE4_DIR=STAGE4,
               STAGE4_SOURCE_JSON=SOURCE4_JSON, STAGE4_SUMS=SUMS4, KG_DIR=KG, PAGEFIND_DIR=PAGEFIND,
               OUT=PAGEFIND)  # build_search.mjs writes to OUT
    redirected_mirror = os.path.realpath(MIRROR) != os.path.realpath(REAL_MIRROR)
    stale, ran, t_all = [], [], time.time()
    for b in BUILDERS:
        n = b["name"]
        if (only and n not in only) or n in skip:
            continue
        if not os.path.isfile(script(b["script"])):
            if a.list:
                print("%-9s scripts/%s is not there — skipped" % (n, b["script"]))
            continue
        if n == "search" and redirected_mirror:
            msg = "skipped — scripts/build_search.mjs reads public/corpus/stage3 only and MIRROR_DIR points elsewhere"
            if a.list or a.check:
                print("%-9s %-22s %s" % (n, "scripts/" + b["script"], msg))
            else:
                log("%s: %s" % (n, msg))
            continue
        key = key_of(b)
        why = ""
        if force:
            why = "forced"
        elif state.get(n, {}).get("key") != key:
            why = "inputs changed" if n in state else "never run"
        elif not a.no_outputs and not os.path.exists(b["out"]()):
            why = "output missing"
        if a.list or a.check:
            print("%-9s %-22s %s" % (n, "scripts/" + b["script"], ("STALE (%s)" % why) if why else "fresh"))
            if why:
                stale.append(n)
            continue
        if not why:
            log("%s: up to date" % n)
            continue
        cmd = b["cmd"]()
        if cmd[0] == "node" and not shutil.which("node"):
            sys.exit("[build] ERROR: node is required for scripts/%s (or run with SKIP_SEARCH=1)" % b["script"])
        log("%s: running scripts/%s (%s)" % (n, b["script"], why))
        t0 = time.time()
        r = subprocess.run(cmd, cwd=ROOT, env=env)
        if r.returncode != 0:
            log("%s: FAILED (exit %d) — later builders were not run" % (n, r.returncode))
            return r.returncode or 1
        state[n] = {"key": key_of(b), "at": now(), "seconds": round(time.time() - t0, 1)}
        save_state(state)
        ran.append(n)
    if a.check:
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
                f.write("stale=%s\nbuilders=%s\n" % ("true" if stale else "false", " ".join(stale)))
        return 10 if stale else 0
    if not a.list:
        log("ran: %s (%.0fs)" % (", ".join(ran) if ran else "nothing — everything is up to date", time.time() - t_all))
    return 0


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


if __name__ == "__main__":
    sys.exit(main())
