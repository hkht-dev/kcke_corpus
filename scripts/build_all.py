#!/usr/bin/env python3
"""Run every generator of the site's data, in dependency order, and only where its inputs changed (pure stdlib).

    python3 scripts/build_all.py                 run the builders whose inputs changed since they last ran
    python3 scripts/build_all.py --force         run all of them            (FORCE_BUILD=1 does the same)
    python3 scripts/build_all.py --only index,songs      /  --skip kg,search   (SKIP_SEARCH=1 = --skip search)
    python3 scripts/build_all.py --check         run nothing; exit 10 when something is stale, 0 when all is fresh
    python3 scripts/build_all.py --mark kg       record a builder as up to date without running it
    python3 scripts/build_all.py --list          show every builder, its inputs and whether it is stale
    python3 scripts/build_all.py --verify        prove that the committed data is what the scripts produce: rebuild beside
                                                 it (a scratch copy; nothing here is touched) and compare file by file;
                                                 exit 11 when a file differs   (--only as above; default: index, songs,
                                                 graph, coverage; --keep leaves the scratch copy for a look)

  order      script                      reads                                        writes
  index      scripts/build_index.py      stage-3 mirror, SOURCE.json                  public/index/** (its own files)
  songs      scripts/build_songs.py      stage-3 mirror: songs/                       public/index/songs/
  graph      scripts/build_graph.py      public/index (xref, lectures, letters, …)    public/index/related/, network/
  coverage   scripts/build_coverage.py   stage-3 mirror + stage-4 mirror              public/index/stage4/
  kg         scripts/build_kg.py         stage-4 mirror, stage-3 talks, public/index   public/kg/
  search     scripts/build_search.mjs    stage-3 mirror                               public/pagefind/
  sem        scripts/sem/build_sem.py    stage-3 mirror, public/index, public/kg      public/index/sem/
  kgcensus   scripts/kg/raw_census.py    stage-4 mirror                               scripts/kg/raw_census.json
  kgdoc      scripts/kg/pipeline_doc.py  public/kg/build_report.json, raw_census.json docs/KG_PIPELINE.md

A builder whose script does not exist is skipped. "Inputs changed" is decided from a key per builder — the SHA-256 of
its script, of the checksum list(s) of the mirror(s) it reads (public/index/SHA256SUMS.txt for stage 3,
data/stage4.SHA256SUMS.txt for stage 4), of the reviewed lists it reads, itself or through the index
(scripts/overrides/*.json, those its script names), and of the scripts of the builders it depends on. The key of the last successful run is kept in public/index/build_state.json,
which is committed with the generated files, so a fresh checkout (CI) knows what is up to date. A builder also runs
when the folder it writes is missing.

The state file holds, per builder, the key, the mirror commits its files are made from (`from`: texts = stage 3,
knowledge = stage 4) and what its check said (`check`) — nothing that changes when the data does not. When a builder
ran and how long it took is printed and appended to build_all.log (beside the checkout's folders, never committed), so
a run that changes no data changes no committed file.

A build that did not happen is never recorded as done:
  * a builder that cannot do its work on this machine is "skipped — still stale" and stays stale in --check and --list:
    the search by meaning without its Python packages (numpy scipy gensim scikit-learn umap-learn snowballstemmer), and
    kgcensus / kgdoc on GitHub Actions, where the sync commits public/ and data/ only (BUILD_DOCS=1 says that the
    workflow commits docs/KG_PIPELINE.md and scripts/kg/raw_census.json too). In --check such a builder does not ask
    the workflow for a sync run that could not build it either (GITHUB_OUTPUT: stale counts the others; held names
    these), but the exit code is 10 and the summary of the run says what is older than its inputs;
  * a builder that ran while a builder it is built from was stale and not part of the run (--only sem with a stale
    index) has written its files, but is not recorded: it runs again after the other one. One that writes into the
    checkout itself (kgcensus, kgdoc) does not run at all then;
  * a builder whose script, a script it is built from or a reviewed list it reads was edited while it ran (many people
    work in this checkout) is not recorded: its files were made from what was there before, so it runs again;
  * a builder with a check (coverage: scripts/validate_coverage.py) is recorded only when the check passes; a failed
    check stops the build like a failed builder.
kgcensus and kgdoc follow the knowledge digest: what the raw stage 4 files hold that the digest leaves out (about a
minute; only when the stage 4 mirror or build_kg.py changed), and the document printed from the digest's own build
report — so docs/KG_PIPELINE.md never describes the digest before the last one. Both write into this checkout and
therefore run only when the digest is built in its real place.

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
QUARANTINE = os.path.join(os.path.dirname(STAGE4), "stage4_quarantine.json")   # the sync's record of quarantined stage 4 files
KG = _loc("KG_DIR", os.path.dirname(INDEX), "kg")              # generated folders are siblings of the index folder
PAGEFIND = _loc("PAGEFIND_DIR", os.path.dirname(INDEX), "pagefind")
STATE = os.path.join(INDEX, "build_state.json")
REAL_INDEX = os.path.join(OUT_ROOT, "public", "index")
REAL_KG = os.path.join(ROOT, "public", "kg")
# when each builder ran and for how long: never committed (.gitignore: *.log), and never inside public/, which is published
RUN_LOG = os.path.join(OUT_ROOT if os.path.realpath(INDEX) == os.path.realpath(REAL_INDEX) else os.path.dirname(INDEX), "build_all.log")
OVERRIDES = os.path.join(ROOT, "scripts", "overrides")      # reviewed lists the generators read (who wrote a foreword …)
SEM_NEEDS = ("numpy", "scipy", "gensim", "sklearn", "umap", "snowballstemmer")   # = NEEDS in scripts/sem/build_sem.py
EXIT_SKIPPED = 3                                            # "I could not do my work here and changed nothing"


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


def overrides_id(*scripts):
    """Identity of the reviewed lists (scripts/overrides/*.json) that the given generator scripts read — a list counts
    as read by a script that names its file (all of them do: read_override("authorship.json") …). Pass the builder's own
    script and those of the builders whose files it reads: a change in a list re-makes what is built from it, and a
    list that only another generator reads (concept_merges.json for the digest) does not make the index stale."""
    try:
        found = sorted(n for n in os.listdir(OVERRIDES) if n.endswith(".json"))
    except OSError:
        found = []
    text = ""
    for s in scripts:
        try:
            with open(script(s), encoding="utf-8") as f:
                text += f.read()
        except OSError:
            pass
    found = [n for n in found if n in text]
    if not found:
        return "none"
    return sha("".join("%s\0%s\n" % (n, file_id(os.path.join(OVERRIDES, n))) for n in found).encode())[:20]


def missing_modules(mods):
    import importlib.util
    return [m for m in mods if importlib.util.find_spec(m) is None]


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


# the scripts whose reviewed lists a builder reads (itself, or through the index it is built from) — see overrides_id()
LISTS_INDEX, LISTS_KG, LISTS_SEM = ("build_index.py",), ("build_kg.py", "build_index.py"), ("sem/build_sem.py", "build_index.py")

# name, script, command, inputs (callables → identity strings), builders it depends on, folder/file that must exist afterwards;
# lists: see above; reads: the mirrors its files are made from ("texts" = stage 3, "knowledge" = stage 4), recorded as
# `from` with the key; check: a command that must pass before the run is recorded (a failure stops the build)
BUILDERS = [
    dict(name="index", script="build_index.py", cmd=lambda: [sys.executable, script("build_index.py")],
         inputs=lambda: [stage3_id(), source_commit(), overrides_id(*LISTS_INDEX)], after=[], out=lambda: os.path.join(INDEX, "manifest.json"),
         lists=LISTS_INDEX, reads=("texts",)),
    dict(name="songs", script="build_songs.py", cmd=lambda: [sys.executable, script("build_songs.py")],
         inputs=lambda: [stage3_id("songs/")], after=[], out=lambda: os.path.join(INDEX, "songs"), reads=("texts",)),
    dict(name="graph", script="build_graph.py", cmd=lambda: [sys.executable, script("build_graph.py"), "--index", INDEX],
         inputs=lambda: [stage3_id()], after=["index"], out=lambda: os.path.join(INDEX, "related"), reads=("texts",)),
    dict(name="coverage", script="build_coverage.py",
         cmd=lambda: [sys.executable, script("build_coverage.py"), "--stage3", MIRROR, "--stage4", STAGE4,
                      "--out", os.path.join(INDEX, "stage4")] + (["--commit", stage4_commit()] if stage4_commit() else []),
         # the sync's quarantine record decides which stage 4 files count as held back upstream (scripts/mirror_tool.py)
         inputs=lambda: [stage3_id(), stage4_id(), stage4_commit(), file_id(QUARANTINE)], after=[], out=lambda: os.path.join(INDEX, "stage4"),
         reads=("texts", "knowledge"),
         # the pipeline package's validator: public/index/stage4 against itself and both mirrors (read only, about 10 s)
         check=lambda: [sys.executable, script("validate_coverage.py"), "--index", os.path.join(INDEX, "stage4"),
                        "--stage3", MIRROR, "--stage4", STAGE4, "--quiet"]),
    dict(name="kg", script="build_kg.py",
         cmd=lambda: [sys.executable, script("build_kg.py"), "--src", STAGE4, "--out", KG, "--index", INDEX, "--corpus", MIRROR],
         # also the stage 3 mirror and the index: asked/ reads the talk transcripts, and every label, date and place
         # comes from public/index — a re-made index must re-make the digest
         inputs=lambda: [stage4_id(), stage3_id(), overrides_id(*LISTS_KG)], after=["index"], out=lambda: KG,
         lists=LISTS_KG, reads=("texts", "knowledge")),
    dict(name="search", script="build_search.mjs", cmd=lambda: ["node", script("build_search.mjs")],
         inputs=lambda: [stage3_id()], after=[], out=lambda: PAGEFIND, reads=("texts",)),
    # search by meaning (docs/SEM_NOTES.md): needs numpy scipy gensim scikit-learn umap-learn snowballstemmer; without
    # them it changes nothing and exits 0. SEM_WORK=<folder> keeps its trained model between runs.
    # `needs`: without these packages the script changes nothing — build_all then does not start it and does not
    # record it; `skip_code`: the same said by the script itself (exit 3 = "skipped, nothing changed").
    dict(name="sem", script="sem/build_sem.py", cmd=lambda: [sys.executable, script("sem/build_sem.py"), "--out", os.path.join(INDEX, "sem")],
         inputs=lambda: [stage3_id(), overrides_id(*LISTS_SEM)], after=["index"], out=lambda: os.path.join(INDEX, "sem"),
         needs=SEM_NEEDS, skip_code=EXIT_SKIPPED, lists=LISTS_SEM, reads=("texts",)),
    # The two below write into the checkout itself, not into the generated folders (`writes`), and stand last, so that
    # a fault in a document tool never keeps a data builder from running. The census is keyed by the stage 4 mirror and
    # (through `after`) by build_kg.py, whose FAMILIES it reads; the document by the key of the digest itself.
    dict(name="kgcensus", script="kg/raw_census.py", writes="scripts/kg/raw_census.json",
         cmd=lambda: [sys.executable, script("kg/raw_census.py"), "--src", STAGE4, "--jobs", "2"],
         inputs=lambda: [stage4_id()], after=["kg"], out=lambda: script("kg/raw_census.json"), reads=("knowledge",)),
    dict(name="kgdoc", script="kg/pipeline_doc.py", writes="docs/KG_PIPELINE.md",
         cmd=lambda: [sys.executable, script("kg/pipeline_doc.py"), "--out", KG],
         inputs=lambda: [key_of(BY_NAME["kg"]), file_id(script("kg/raw_census.json"))], after=["kg", "kgcensus"],
         out=lambda: os.path.join(ROOT, "docs", "KG_PIPELINE.md"), reads=("texts", "knowledge")),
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
    """The key of each builder, "marked" for one recorded without a run, `from` (the mirror commits its files are made
    from) and `check` (what its check said) — no time of day, no duration: the file is committed, and a run that changes
    no data must leave it byte for byte as it was."""
    state = {n: {k: v for k, v in e.items() if k in ("key", "marked", "from", "check")} for n, e in state.items() if isinstance(e, dict)}
    text = json.dumps(state, ensure_ascii=False, indent=1, sort_keys=True) + "\n"
    try:
        with open(STATE, encoding="utf-8") as f:
            if f.read() == text:
                return
    except OSError:
        pass
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    tmp = STATE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, STATE)


def record_run(name, what, seconds=None):
    """One line per builder and run in build_all.log (see RUN_LOG)."""
    try:
        with open(RUN_LOG, "a", encoding="utf-8") as f:
            f.write("%s  %-9s %s%s\n" % (now(), name, what, "" if seconds is None else "  (%.1fs)" % seconds))
    except OSError:
        pass


def held_back(b):
    """Why this builder cannot do its work on this machine ("" when it can). It is then never recorded as done."""
    if b.get("writes") and os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("BUILD_DOCS") != "1":
        return "it writes %s, and the sync workflow commits public/ and data/ only" % b["writes"]
    lacking = missing_modules(b.get("needs") or ())
    if lacking:
        return "Python packages missing: %s" % ", ".join(lacking)
    return ""


def edited(b):
    """What of a builder's key people change by hand, perhaps while it runs: its script, the scripts of the builders it
    is built from, the reviewed lists it reads. Taken before and after a run: when it differs, the files were made from
    what was there before, and the run is not recorded. (The whole key cannot be compared: the index rewrites
    SHA256SUMS.txt, which is part of it. The mirrors cannot change under the data lock.)"""
    return [file_id(script(b["script"]))] + [file_id(script(BY_NAME[d]["script"])) for d in b["after"]] + \
        ([overrides_id(*b["lists"])] if b.get("lists") else [])


def made_from(b):
    """The mirror commits a builder's files are made from — `texts` (stage 3) and `knowledge` (stage 4) — for the
    "Generated data" block of What's new. No time of day: the state file is committed."""
    out = {}
    if "texts" in b.get("reads", ()) and source_commit() not in ("none", "None", ""):
        out["texts"] = source_commit()
    if "knowledge" in b.get("reads", ()) and stage4_commit():
        out["knowledge"] = stage4_commit()
    return out


def stale_parents(b, state):
    """The builders this one is built from whose own files are older than their inputs."""
    return [d for d in b["after"] if os.path.isfile(script(BY_NAME[d]["script"])) and state.get(d, {}).get("key") != key_of(BY_NAME[d])]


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
    ap.add_argument("--verify", action="store_true", help="rebuild beside the committed data and compare (see above)")
    ap.add_argument("--keep", action="store_true", help="with --verify: keep the scratch copy and say where it is")
    a = ap.parse_args()
    force = a.force or os.environ.get("FORCE_BUILD") == "1"
    only, skip, mark = names(a.only), names(a.skip), names(a.mark)
    if os.environ.get("SKIP_SEARCH") == "1" and "search" not in skip:
        skip.append("search")
    if a.verify:
        return verify(only or ["index", "songs", "graph", "coverage"], a.keep)
    state = load_state()

    if mark:
        for n in mark:
            state[n] = {"key": key_of(BY_NAME[n]), "marked": True}
            log("%s: recorded as up to date (not run)" % n)
            record_run(n, "recorded as up to date without a run (--mark), key %s" % state[n]["key"])
        save_state(state)
        return 0

    env = dict(os.environ, OUT_ROOT=OUT_ROOT, MIRROR_DIR=MIRROR, SOURCE_JSON=SOURCE_JSON, INDEX_DIR=INDEX, STAGE4_DIR=STAGE4,
               STAGE4_SOURCE_JSON=SOURCE4_JSON, STAGE4_SUMS=SUMS4, KG_DIR=KG, PAGEFIND_DIR=PAGEFIND,
               OUT=PAGEFIND)  # build_search.mjs writes to OUT
    redirected_mirror = os.path.realpath(MIRROR) != os.path.realpath(REAL_MIRROR)
    redirected_kg = os.path.realpath(KG) != os.path.realpath(REAL_KG)
    stale, held, ran, skipped, t_all = [], [], [], [], time.time()
    for b in BUILDERS:
        n = b["name"]
        if (only and n not in only) or n in skip:
            continue
        if not os.path.isfile(script(b["script"])):
            if a.list:
                print("%-9s scripts/%s is not there — skipped" % (n, b["script"]))
            continue
        msg = ""
        if n == "search" and redirected_mirror:
            msg = "skipped — scripts/build_search.mjs reads public/corpus/stage3 only and MIRROR_DIR points elsewhere"
        elif b.get("writes") and redirected_kg:
            msg = "skipped — it writes %s in this checkout, and this run builds somewhere else" % b["writes"]
        if msg:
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
        cannot = held_back(b) if why else ""
        if a.list or a.check:
            print("%-9s %-26s %s" % (n, "scripts/" + b["script"], ("STALE (%s)%s" % (why, " — cannot be built here: " + cannot if cannot else "")) if why else "fresh"))
            if why:
                stale.append(n)
                if cannot:
                    held.append(n)
            continue
        if not why:
            log("%s: up to date" % n)
            continue
        if cannot:
            # nothing would be built: nothing is recorded, the builder stays stale and the run says so at its end
            log("%s: skipped — still stale (%s): %s" % (n, why, cannot))
            record_run(n, "skipped, still stale: %s" % cannot)
            skipped.append(n)
            continue
        cmd = b["cmd"]()
        if cmd[0] == "node" and not shutil.which("node"):
            sys.exit("[build] ERROR: node is required for scripts/%s (or run with SKIP_SEARCH=1)" % b["script"])
        behind = stale_parents(b, state)
        if behind and b.get("writes"):
            # a document or census written into the checkout from outdated data would be committed as if current
            log("%s: skipped — still stale: it is built from %s, which is stale and not part of this run" % (n, " and ".join(behind)))
            record_run(n, "skipped, still stale: %s stale and not part of the run" % " and ".join(behind))
            skipped.append(n)
            continue
        log("%s: running scripts/%s (%s)" % (n, b["script"], why))
        if behind:
            log("%s: note — it is built from %s, stale and not part of this run: the result will not be recorded as up to date" % (n, " and ".join(behind)))
        t0, hand = time.time(), edited(b)
        r = subprocess.run(cmd, cwd=ROOT, env=env)
        took = time.time() - t0
        if r.returncode == b.get("skip_code", -1):
            log("%s: skipped by the script itself (exit %d) — still stale" % (n, r.returncode))
            record_run(n, "skipped by the script itself, still stale", took)
            skipped.append(n)
            continue
        if r.returncode != 0:
            log("%s: FAILED (exit %d) — later builders were not run" % (n, r.returncode))
            record_run(n, "FAILED (exit %d)" % r.returncode, took)
            return r.returncode or 1
        check = None
        if b.get("check") and os.path.isfile(b["check"]()[1]):
            by = os.path.relpath(b["check"]()[1], ROOT)
            c = subprocess.run(b["check"](), cwd=ROOT, env=env)
            if c.returncode != 0:
                log("%s: its check FAILED (%s, exit %d) — not recorded; later builders were not run" % (n, by, c.returncode))
                record_run(n, "check FAILED: %s exit %d" % (by, c.returncode), took)
                return c.returncode
            check = {"by": by, "ok": True}
        if edited(b) != hand:
            log("%s: done in %.1fs — not recorded: its script, a script it is built from or a reviewed list changed while "
                "it ran; it runs again" % (n, took))
            record_run(n, "ran (%s) while its code or lists were edited: not recorded" % why, took)
            skipped.append(n)
            continue
        if behind:
            log("%s: done in %.1fs — not recorded: it runs again after %s" % (n, took, " and ".join(behind)))
            record_run(n, "ran (%s) from a stale %s: not recorded" % (why, " and ".join(behind)), took)
            skipped.append(n)
            continue
        state[n] = dict({"key": key_of(b)}, **{k: v for k, v in (("from", made_from(b)), ("check", check)) if v})
        save_state(state)
        log("%s: done in %.1fs" % (n, took))
        record_run(n, "ran (%s), key %s" % (why, state[n]["key"]), took)
        ran.append(n)
    if a.check:
        # what a sync run could rebuild decides whether one is started; what it could not is said, not hidden
        can = [n for n in stale if n not in held]
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
                f.write("stale=%s\nbuilders=%s\nheld=%s\n" % ("true" if can else "false", " ".join(can), " ".join(held)))
        if held and os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
                f.write("**Older than what it is built from, and not buildable by this workflow: %s.** Run `python3 scripts/build_all.py` "
                        "in a working checkout (docs/DATA_PIPELINE.md) and commit what it writes.\n" % ", ".join(held))
        return 10 if stale else 0
    if not a.list:
        log("ran: %s (%.0fs)" % (", ".join(ran) if ran else "nothing" if skipped else "nothing — everything is up to date", time.time() - t_all))
        if skipped:
            log("NOT UP TO DATE: %s — what %s wrote before is older than what it is built from (see above)" % (", ".join(skipped), "it" if len(skipped) == 1 else "they"))
            if os.environ.get("GITHUB_STEP_SUMMARY"):
                with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as f:
                    f.write("**Not rebuilt in this run, still stale: %s** (see the log of the build step).\n" % ", ".join(skipped))
    return 0


# what a builder writes, below the folder that holds index/, kg/ and pagefind/ (the index: the files it lists itself)
OUTPUTS = {"songs": ["index/songs"], "graph": ["index/related", "index/network"], "coverage": ["index/stage4"],
           "kg": ["kg"], "search": ["pagefind"], "sem": ["index/sem"]}


def verify(which, keep):
    """Rebuild beside the committed data and compare file by file. Nothing in this checkout is written: the builders
    get a scratch copy of the generated folders, exactly as a rebuild in place would find them, and write there.
    Exit 0: the committed data is what the scripts make of the mirrors. Exit 11: files differ (listed).
    A builder that stamps the time of its run into its files differs by those files until it stops doing so."""
    import filecmp
    import tempfile
    for n in which:
        if BY_NAME[n].get("writes"):
            sys.exit("--verify: %s writes %s in the checkout itself and cannot be rebuilt beside it" % (n, BY_NAME[n]["writes"]))
    base, t0 = os.path.dirname(INDEX), time.time()
    scratch = tempfile.mkdtemp(prefix="build_verify_")
    try:
        shutil.copytree(INDEX, os.path.join(scratch, "index"))
        for n, folder in (("kg", KG), ("search", PAGEFIND)):
            if n in which and os.path.isdir(folder):
                shutil.copytree(folder, os.path.join(scratch, os.path.basename(OUTPUTS[n][0])))
        env = dict(os.environ, MIRROR_DIR=MIRROR, SOURCE_JSON=SOURCE_JSON, STAGE4_DIR=STAGE4, STAGE4_SOURCE_JSON=SOURCE4_JSON,
                   STAGE4_SUMS=SUMS4, INDEX_DIR=os.path.join(scratch, "index"), KG_DIR=os.path.join(scratch, "kg"),
                   PAGEFIND_DIR=os.path.join(scratch, "pagefind"))
        log("verify: rebuilding %s beside the committed data, in %s" % (", ".join(which), scratch))
        r = subprocess.run([sys.executable, os.path.abspath(__file__), "--force", "--only", ",".join(which)], cwd=ROOT, env=env)
        if r.returncode != 0:
            log("verify: the rebuild itself failed (exit %d)" % r.returncode)
            return r.returncode
        rels = set()
        if "index" in which:        # its own files, as its report lists them — before and after
            for side in (INDEX, os.path.join(scratch, "index")):
                try:
                    with open(os.path.join(side, "build_report.json"), encoding="utf-8") as f:
                        rels.update("index/" + x for x in json.load(f).get("ownFiles") or [])
                except (OSError, ValueError):
                    pass
            rels.update(("index/build_report.json", "index/manifest.json"))
        for n in which:
            for top in OUTPUTS.get(n, []):
                for side in (base, scratch):
                    for d, _, found in os.walk(os.path.join(side, top)):
                        rels.update(os.path.relpath(os.path.join(d, x), side).replace(os.sep, "/") for x in found)
        rows = {"differs": [], "committed, but not written by the scripts": [], "written by the scripts, but not committed": []}
        for rel in sorted(rels):
            here, there = os.path.join(base, rel), os.path.join(scratch, rel)
            if not os.path.isfile(there):
                rows["committed, but not written by the scripts"].append(rel)
            elif not os.path.isfile(here):
                rows["written by the scripts, but not committed"].append(rel)
            elif not filecmp.cmp(here, there, shallow=False):
                rows["differs"].append(rel)
        bad = sum(len(v) for v in rows.values())
        log("verify: %d files compared in %.0fs — %d identical, %d not" % (len(rels), time.time() - t0, len(rels) - bad, bad))
        for label, found in rows.items():
            for rel in found[:40]:
                print("  %s: %s" % (label, os.path.join(os.path.relpath(base, ROOT), rel)))
            if len(found) > 40:
                print("  … and %d more that %s" % (len(found) - 40, label.split(",")[0]))
        if bad:
            log("verify: NOT the same — the data here is not what the scripts make of the mirrors: run scripts/build_all.py "
                "(under scripts/ops/with_data_lock.sh where others work in the checkout) and commit what it writes")
            return 11
        log("verify: the data here is exactly what the scripts make of the mirrors")
        return 0
    finally:
        if keep:
            log("verify: scratch copy kept in %s" % scratch)
        else:
            shutil.rmtree(scratch, ignore_errors=True)


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


if __name__ == "__main__":
    sys.exit(main())
