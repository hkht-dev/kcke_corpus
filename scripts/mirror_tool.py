#!/usr/bin/env python3
"""File-level half of scripts/sync_corpus.sh (pure stdlib): bring ONE mirror directory in line with ONE directory of
the source repository, prove that the result is byte-identical, and record provenance, checksums and a changelog entry.

    mirror_tool.py stage --name stage4 --path data/stage4 --mirror data/stage4 \\
        --source-json data/SOURCE_stage4.json --sums data/stage4.SHA256SUMS.txt --changelog public/index/changelog_stage4.json \\
        (--clone DIR | --src-dir DIR) --repo owner/name --ref main \\
        [--commit SHA --commit-date ISO --head SHA --head-date ISO --tree ID] [--exclude '_*'] [--force] [--prune-unknown]
        [--allow-mass-delete] [--allow-older] [--jobs N] [--status FILE] [--note TEXT]
        [--known a,b --skip c] [--privacy FILE [--privacy-allow FILE] [--privacy-strict] [--privacy-full]]
        [--changes-dir DIR] [--quarantine-record FILE [--quarantine-dir _quarantine]]
    mirror_tool.py folders --name stage3 --path data/stage3 (--clone DIR | --src-dir DIR) [--known …] [--skip …]
                                                       # only the check of the top-level folders (exit 2 = refused)
    mirror_tool.py hash --dir DIR [--exclude '_*'] [--jobs N]      # print "<sha256>  <path>" for a directory
    mirror_tool.py privacy --name stage4 --mirror DIR --out FILE [--commit SHA]   # scan a whole mirror (read only)
    mirror_tool.py quarantine --clone DIR --rev COMMIT --path data/stage4 --out FILE   # the record of _quarantine/ (read only)

How a stage is synchronised
  1. What upstream has: `git ls-tree` of the path in a blob-less clone (ids only — nothing is downloaded yet),
     or the files of --src-dir.
  2. Only known collections come in: every top-level entry of the path must be listed in KNOWN_FOLDERS (below) —
     under "mirror" (copied) or "skip" (left out on purpose). Anything else stops the run before anything is copied:
     a new kind of content enters the library only after the owner has decided about it.
  3. What the mirror has: every file is read once and hashed twice (git blob id + SHA-256).
  4. Nothing is touched until the plan is known to be safe: files that upstream does not have are deleted only when
     this tool mirrored them earlier (they are listed in the published SHA256SUMS). Anything else stops the run
     (--prune-unknown overrides). So do a plan that would delete more than a quarter of the mirror, more than 5 % (and
     more than 20 files) of one top-level folder, or every file of any folder (--allow-mass-delete overrides), and a
     source that is older than the recorded one (--allow-older overrides).
  5. Only blobs that are new or different are downloaded (one batched `git fetch` per few thousand files, the packs are
     dropped again as soon as their files are written) and written NEXT TO their final place (*.sync-tmp). No mirrored
     file has been replaced yet.
  6. The new content is checked before it is put in place: the privacy check lists e-mail addresses, local paths that
     name a user account, keys and tokens, storage addresses (--privacy; never a value, only file, key and kind) — with
     --privacy-strict a new case that scripts/privacy_allow.json does not accept stops the run and nothing is placed;
     and the ids inside every changed file are compared with the old version (ids gone, new, re-assigned, moved to
     another file) for the changelog.
  7. Everything is renamed into place, removed files are deleted, then the whole mirror is read again: every git blob
     id must equal upstream's. Only then are SHA256SUMS, the SOURCE json, the changelog (+ a detail file with every
     path and the id changes), the privacy report and the quarantine record written.
Folders whose name matches --exclude (default "_*": upstream's archives, repair backups, quarantine) are not mirrored.
The files are never edited: what the privacy check finds is reported, and the mirror stays byte-for-byte the source's.

Exit status: 0 = done (see --status for what changed), 1 = failed (nothing recorded), 2 = refused (unknown folder,
unknown files, mass delete, older source, personal data with --privacy-strict; nothing was changed).
"""
import argparse
import datetime
import fnmatch
import hashlib
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
from collections import Counter
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import changelog as CL  # noqa: E402  (read_sums, diff, write_json, now_iso)

FETCH_CHUNK = 4000            # blobs per `git fetch`
MASS_DELETE_FRACTION = 0.25   # refuse to delete more than this share of the mirror in one run …
MASS_DELETE_MIN = 50          # … when it is more than this many files
FOLDER_DELETE_FRACTION = 0.05  # … or more than this share of one top-level folder (a collection) …
FOLDER_DELETE_MIN = 20         # … when it is more than this many files; and every folder that would become empty
TMP_SUFFIX = ".sync-tmp"
ID_LIST_CAP = 50               # ids listed per key and file in a changelog detail file (the counts are complete)
ID_FILES_CAP = 2000            # files with id changes described one by one in a detail file

# The top-level entries each stage may hold — the library's collections. An entry upstream that is not listed here
# stops the sync before anything is copied ("refused"): a new kind of content (for example books about Śrīla
# Prabhupāda by other authors, which upstream prepares under data/stage3/pastimes) enters the library only after the
# owner has decided whether it belongs there, who may read it and how it is labelled. To take a folder in, add it under
# "mirror" (and teach the generators to read it); to leave it out on purpose, add it under "skip" (it is then recorded
# under "excluded" in the SOURCE json, like upstream's own working folders "_*").
KNOWN_FOLDERS = {
    "stage3": {"mirror": ["verses", "lectures", "letters", "other_texts", "songs"], "skip": []},
    "stage4": {"mirror": ["kg_extracted_v8", "kg_extracted_v9_lectures", "kg_extracted_v10_letters", "kg_extracted_v10_prose"],
               "skip": []},
}

# What the privacy check looks for. "personal" and "secret" cases are what a screen hides and what --privacy-strict stops
# on; "infrastructure" is reported only. The values themselves are never printed or written anywhere.
PRIVACY_KINDS = {
    "email": ("personal", "e-mail address"),
    "path-user": ("personal", "local file path that names a user account"),
    "token": ("secret", "key or access token"),
    "url-credentials": ("secret", "user name and password inside an address"),
    "storage": ("infrastructure", "address of a storage bucket"),
    "path": ("infrastructure", "local file path"),
}
DEFAULT_ALLOW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "privacy_allow.json")


class Refused(Exception):
    pass


class Failed(Exception):
    pass


def log(msg):
    print("[sync] %s" % msg, flush=True)


def git(clone, *args, **kw):
    env = dict(os.environ, GIT_OPTIONAL_LOCKS="0")
    return subprocess.run(["git", "-C", clone, "-c", "gc.auto=0", "-c", "maintenance.auto=false", *args], env=env, **kw)


def is_excluded(dir_parts, pat):
    return bool(pat) and any(fnmatch.fnmatchcase(p, pat) for p in dir_parts)


def safe_rel(rel):
    parts = rel.split("/")
    return bool(rel) and not rel.startswith("/") and all(p not in ("", ".", "..", ".git") for p in parts) and "\n" not in rel


def split_list(s):
    return [x for x in re.split(r"[,\s]+", s or "") if x]


def plural(n, one, many=None):
    return "%s %s" % (format(n, ","), one if n == 1 else (many or one + "s"))


def utc(s):
    """an ISO date in one form: UTC with 'Z' (the records used to mix '+05:30' and 'Z')"""
    t = parse_time(s)
    return t.astimezone(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if t else (s or "")


# ------------------------------------------------------------------------------------------------ hashing a directory
_ALGO = "sha1"


def _init(algo):
    global _ALGO
    _ALGO = algo


def _hash_one(item):
    path, rel = item
    try:
        if os.path.islink(path):
            return rel, "symlink", "symlink", 0, False
        st = os.stat(path)
        size = st.st_size
        for _ in range(3):
            h1 = hashlib.new(_ALGO)
            h1.update(b"blob %d\0" % size)
            h2 = hashlib.sha256()
            n = 0
            with open(path, "rb") as f:
                while True:
                    b = f.read(1 << 20)
                    if not b:
                        break
                    h1.update(b)
                    h2.update(b)
                    n += len(b)
            if n == size:
                return rel, h1.hexdigest(), h2.hexdigest(), size, bool(st.st_mode & 0o100)
            size = n  # the file changed while it was read: once more with the real length
        return rel, "unstable", "unstable", size, False
    except OSError as e:
        return rel, "unreadable:%s" % e.__class__.__name__, "unreadable", 0, False


def list_files(base):
    out = []
    if not os.path.isdir(base):
        return out
    for b, dirs, names in os.walk(base):
        dirs.sort()
        if b == base and ".git" in dirs:
            dirs.remove(".git")
        for n in sorted(names):
            p = os.path.join(b, n)
            out.append((p, os.path.relpath(p, base).replace(os.sep, "/")))
    return out


def hash_tree(base, jobs, algo="sha1"):
    """{rel: (blob id, sha256, size, executable)} for every file below base."""
    files = list_files(base)
    if not files:
        return {}
    if jobs > 1 and len(files) > 200:
        with Pool(jobs, initializer=_init, initargs=(algo,)) as pool:
            rows = pool.map(_hash_one, files, chunksize=64)
    else:
        _init(algo)
        rows = [_hash_one(f) for f in files]
    return {r[0]: r[1:] for r in rows}


def drop_leftovers(mirror):
    """temporary files of an interrupted run (they carry this tool's suffix) — removed before anything is compared"""
    n = 0
    for p, rel in list_files(mirror):
        if rel.endswith(TMP_SUFFIX) and os.path.isfile(p):
            os.remove(p)
            n += 1
    if n:
        log("removed %s left by an interrupted run" % plural(n, "temporary file"))


# ------------------------------------------------------------------------------------------------ what upstream has
class Upstream:
    """the listing of one stage upstream: files to mirror, top-level census, what was left out"""

    def __init__(self):
        self.tree = ""
        self.top = {}        # mirrored top-level entry -> git id (tree or blob)
        self.census = {}     # every top-level entry -> {"type", "files", "bytes"}
        self.skipped = []    # top-most left-out folders (pattern "_*" or the skip list)
        self.ex_files = []   # (rel, oid, size) of every left-out file
        self.sized = set()   # left-out files whose size was fetched although the listing has no sizes
        self.odd = []        # symlinks, submodules
        self.up = {}         # rel -> (oid, executable, size)
        self.sizes_known = False


def _left_out(parts, pat, skip):
    """the depth at which a path is left out (its first part in the skip list, or a folder matching the pattern), or None"""
    if parts and parts[0] in skip:
        return 1
    for i, p in enumerate(parts):
        if pat and fnmatch.fnmatchcase(p, pat):
            return i + 1
    return None


def _census_add(u, parts, typ, size):
    c = u.census.setdefault(parts[0], {"type": "tree" if len(parts) > 1 or typ == "tree" else "blob", "files": 0, "bytes": 0})
    if typ != "tree":
        c["files"] += 1
        c["bytes"] += size


def upstream_from_clone(clone, path, pat, skip=(), rev="HEAD", sizes=False):
    """sizes=True only where the blobs are present (a full clone): in the sync's blob-less clone `ls-tree -l` would
    download every file one by one just to learn its size"""
    r = git(clone, "rev-parse", "%s:%s" % (rev, path), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    if r.returncode != 0:
        raise Failed("%s does not exist in the source repository" % path)
    u = Upstream()
    u.tree = r.stdout.decode().strip()
    out = git(clone, "ls-tree", "-r", "-t", "-z", *(["-l"] if sizes else []), "%s:%s" % (rev, path),
              stdout=subprocess.PIPE, check=True).stdout
    skipped = set()
    for rec in out.split(b"\0"):
        if not rec:
            continue
        meta, _, name = rec.partition(b"\t")
        fields = meta.decode("ascii").split()
        mode, typ, oid = fields[:3]
        size = int(fields[3]) if len(fields) > 3 and fields[3].isdigit() else 0
        rel = name.decode("utf-8", "surrogateescape")
        parts = rel.split("/")
        _census_add(u, parts, typ, size)
        cut = _left_out(parts if typ == "tree" else parts[:-1], pat, skip)
        if typ != "tree" and cut is None and len(parts) == 1 and parts[0] in skip:
            cut = 1  # a top-level file on the skip list
        if cut is not None:
            skipped.add("/".join(parts[:cut]))
            if typ != "tree":
                u.ex_files.append((rel, oid, size))
            continue
        if typ == "tree":
            if len(parts) == 1:
                u.top[rel] = oid
            continue
        if len(parts) == 1:
            u.top[rel] = oid
        if typ != "blob" or mode == "120000":
            u.odd.append(rel)  # symlinks and submodules are not corpus files
            continue
        if not safe_rel(rel):
            raise Failed("refusing unsafe path from upstream: %r" % rel)
        u.up[rel] = (oid, mode == "100755", size)
    u.skipped = sorted(s for s in skipped if not any(s.startswith(t + "/") for t in skipped))
    u.sizes_known = sizes
    return u


def fetch_sizes(clone, entries):
    """[(rel, oid, size)] -> the same with real sizes: the few blobs are fetched in one request (a blob-less clone),
    then measured with `git cat-file --batch-check`"""
    oids = sorted({oid for _rel, oid, _size in entries})
    if not oids:
        return entries
    git(clone, "-c", "fetch.negotiationAlgorithm=noop", "fetch", "origin", "--no-tags", "--no-write-fetch-head",
        "--recurse-submodules=no", "--filter=blob:none", "--stdin", input=("\n".join(oids) + "\n").encode(),
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    r = git(clone, "cat-file", "--batch-check", input=("\n".join(oids) + "\n").encode(), stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL)
    size = {}
    for line in r.stdout.decode("ascii", "replace").splitlines():
        f = line.split()
        if len(f) == 3 and f[2].isdigit():
            size[f[0]] = int(f[2])
    return [(rel, oid, size.get(oid, s)) for rel, oid, s in entries]


def upstream_from_dir(src, pat, jobs, skip=()):
    if not os.path.isdir(src):
        raise Failed("%s does not exist" % src)
    u = Upstream()
    skipped = set()
    for rel, (oid, _sha, size, exe) in hash_tree(src, jobs).items():
        parts = rel.split("/")
        _census_add(u, parts, "blob", size)
        cut = _left_out(parts[:-1], pat, skip)
        if cut is None and len(parts) == 1 and parts[0] in skip:
            cut = 1
        if cut is not None:
            skipped.add("/".join(parts[:cut]))
            u.ex_files.append((rel, oid, size))
            continue
        if oid == "symlink" or oid.startswith("un"):
            raise Failed("cannot read %s in the source directory" % rel)
        u.up[rel] = (oid, exe, size)
    for name in os.listdir(src):  # empty top-level folders count too
        if os.path.isdir(os.path.join(src, name)) and name not in u.census and name != ".git":
            u.census[name] = {"type": "tree", "files": 0, "bytes": 0}
    u.skipped = sorted(s for s in skipped if not any(s.startswith(t + "/") for t in skipped))
    u.sizes_known = True
    return u


def known_lists(name, known, skip):
    k = KNOWN_FOLDERS.get(name, {})
    mirror = split_list(known) if known else list(k.get("mirror", []))
    left = split_list(skip) if skip else list(k.get("skip", []))
    if not mirror:
        raise Failed("%s: no list of known folders (KNOWN_FOLDERS in scripts/mirror_tool.py, or --known)" % name)
    return mirror, left


def check_folders(name, path, census, pat, mirror, skip):
    """refuse a top-level entry that is neither a known collection, nor left out on purpose, nor an upstream working folder"""
    unknown = sorted(t for t in census if not (pat and fnmatch.fnmatchcase(t, pat)) and t not in mirror and t not in skip)
    missing = sorted(t for t in mirror if t not in census)
    if missing:
        log("%s: warning — %s not in the source any more: %s (the deletion limits decide)" % (
            name, "a known folder is" if len(missing) == 1 else "known folders are", ", ".join(missing)))
    if unknown:
        what = "; ".join("%s/%s (%s, %s)" % (path, t, "folder" if census[t]["type"] == "tree" else "file",
                                             plural(census[t]["files"], "file")) for t in unknown)
        raise Refused(
            "%s: the source has %s this library does not know: %s. Nothing was copied.\n"
            "  A new kind of content comes in only after the owner has decided whether it belongs in the library, who may\n"
            "  read it and how it is labelled. Then add it to KNOWN_FOLDERS in scripts/mirror_tool.py: under \"mirror\" to take\n"
            "  it in (and teach the generators to read it), or under \"skip\" to leave it out on purpose.\n"
            "  Known now: %s%s." % (name, "a top-level entry" if len(unknown) == 1 else "top-level entries", what,
                                   ", ".join(mirror), (" · left out on purpose: " + ", ".join(skip)) if skip else ""))


# ------------------------------------------------------------------------------------------------ writing files (staged)
def _place(tmp, dest, exe):
    os.chmod(tmp, 0o755 if exe else 0o644)
    os.replace(tmp, dest)


def _dest(mirror, rel):
    dest = os.path.join(mirror, *rel.split("/"))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if os.path.isdir(dest) and not os.path.islink(dest):
        raise Failed("%s is a directory in the mirror but a file upstream" % rel)
    return dest


def _prune_dirs(root, start):
    """drop folders that became empty below root, from start upwards — nothing else"""
    root = os.path.abspath(root)
    d = os.path.abspath(start)
    while d != root and d.startswith(root + os.sep):
        try:
            os.rmdir(d)
        except OSError:
            break
        d = os.path.dirname(d)


class Staging:
    """new content written next to its final place (*.sync-tmp); nothing in the mirror is replaced until place()"""

    def __init__(self, mirror):
        self.mirror = mirror
        self.items = {}  # rel -> (tmp, dest, exe)

    def add(self, rel, tmp, dest, exe):
        self.items[rel] = (tmp, dest, exe)

    def path(self, rel):
        """where the new content of rel is now (its temporary file), or the file in place"""
        it = self.items.get(rel)
        return it[0] if it else os.path.join(self.mirror, *rel.split("/"))

    def place(self):
        for tmp, dest, exe in self.items.values():
            _place(tmp, dest, exe)
        self.items = {}

    def discard(self):
        for tmp, dest, _exe in self.items.values():
            try:
                os.remove(tmp)
            except OSError:
                pass
            _prune_dirs(self.mirror, os.path.dirname(dest))
        self.items = {}


def write_from_clone(clone, mirror, todo, up, name, staging):
    by_oid = {}
    for rel in todo:
        by_oid.setdefault(up[rel][0], []).append(rel)
    oids = sorted(by_oid, key=lambda o: by_oid[o][0])
    packdir = os.path.join(git(clone, "rev-parse", "--absolute-git-dir", stdout=subprocess.PIPE, check=True).stdout.decode().strip(),
                           "objects", "pack")
    done = nbytes = 0
    t0 = time.time()
    for i in range(0, len(oids), FETCH_CHUNK):
        part = oids[i:i + FETCH_CHUNK]
        before = set(os.listdir(packdir)) if os.path.isdir(packdir) else set()
        # the same request git itself sends when it lazily fetches missing blobs of a partial clone — but for all at once
        r = git(clone, "-c", "fetch.negotiationAlgorithm=noop", "fetch", "origin", "--no-tags", "--no-write-fetch-head",
                "--recurse-submodules=no", "--filter=blob:none", "--stdin",
                input=("\n".join(part) + "\n").encode(), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if r.returncode != 0:
            log("%s: batched fetch failed (%s) — falling back to one request per file" % (name, r.stderr.decode(errors="replace").strip()[-200:]))
        p = subprocess.Popen(["git", "-C", clone, "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE)

        def feed(proc=p, ids=part):
            try:
                proc.stdin.write(("\n".join(ids) + "\n").encode())
                proc.stdin.close()
            except OSError:
                pass

        threading.Thread(target=feed, daemon=True).start()
        for oid in part:
            head = p.stdout.readline().decode("ascii", "replace").split()
            if len(head) != 3 or head[0] != oid or head[1] != "blob":
                p.kill()
                raise Failed("git could not provide blob %s (%s)" % (oid, " ".join(head) or "no answer"))
            size = int(head[2])
            paths = by_oid[oid]
            first = _dest(mirror, paths[0])
            tmp = first + TMP_SUFFIX
            staging.add(paths[0], tmp, first, up[paths[0]][1])
            left = size
            with open(tmp, "wb") as f:
                while left:
                    b = p.stdout.read(min(left, 1 << 20))
                    if not b:
                        raise Failed("git cat-file ended early at %s" % oid)
                    f.write(b)
                    left -= len(b)
            p.stdout.read(1)
            for rel in paths[1:]:
                d = _dest(mirror, rel)
                staging.add(rel, d + TMP_SUFFIX, d, up[rel][1])
                shutil.copyfile(tmp, d + TMP_SUFFIX)
            done += len(paths)
            nbytes += size * len(paths)
        p.stdout.close()
        p.wait()
        if os.path.isdir(packdir):  # the blobs are in the mirror now; keep the temporary clone small
            for fn in set(os.listdir(packdir)) - before:
                try:
                    os.remove(os.path.join(packdir, fn))
                except OSError:
                    pass
        log("%s: %d/%d files downloaded (%.0f MB, %.0fs)" % (name, done, len(todo), nbytes / 1e6, time.time() - t0))
    return nbytes


def write_from_dir(src, mirror, todo, up, name, staging):
    nbytes = 0
    for rel in todo:
        s = os.path.join(src, *rel.split("/"))
        d = _dest(mirror, rel)
        staging.add(rel, d + TMP_SUFFIX, d, up[rel][1])
        shutil.copyfile(s, d + TMP_SUFFIX)
        nbytes += os.path.getsize(d + TMP_SUFFIX)
    log("%s: %d files copied (%.0f MB)" % (name, len(todo), nbytes / 1e6))
    return nbytes


def delete_files(mirror, rels):
    root = os.path.abspath(mirror)
    for rel in rels:
        p = os.path.join(root, *rel.split("/"))
        try:
            os.remove(p)
        except FileNotFoundError:
            continue
        _prune_dirs(root, os.path.dirname(p))  # drop folders this deletion emptied, nothing else


# ------------------------------------------------------------------------------------------------ deletion limits
def _ancestors(rel):
    parts = rel.split("/")[:-1]
    return ["/".join(parts[:i + 1]) for i in range(len(parts))]


def deletion_problems(cur, up, todo_del, known):
    """why this plan deletes too much: whole mirror, one collection, or a folder that would be left empty"""
    out = []
    if len(todo_del) > MASS_DELETE_MIN and len(todo_del) > MASS_DELETE_FRACTION * len(cur):
        out.append("%s of the %s in the mirror" % (plural(len(todo_del), "file"), format(len(cur), ",")))
    mirrored = [r for r in todo_del if r in known]  # files never mirrored by this tool are PRUNE_UNKNOWN's business
    by_top_cur = Counter(r.split("/")[0] for r in cur if "/" in r)
    by_top_del = Counter(r.split("/")[0] for r in mirrored if "/" in r)
    for t, n in sorted(by_top_del.items()):
        if n > FOLDER_DELETE_MIN and n > FOLDER_DELETE_FRACTION * by_top_cur[t]:
            out.append("%s of the %s in %s/ (%.0f %%)" % (plural(n, "file"), format(by_top_cur[t], ","), t, 100.0 * n / by_top_cur[t]))
    dirs_cur, dirs_del, dirs_up = Counter(), Counter(), set()
    for r in cur:
        dirs_cur.update(_ancestors(r))
    for r in mirrored:
        dirs_del.update(_ancestors(r))
    for r in up:
        dirs_up.update(_ancestors(r))
    emptied = sorted(d for d, n in dirs_del.items() if n == dirs_cur[d] and d not in dirs_up)
    top_most = [d for d in emptied if not any(d.startswith(e + "/") for e in emptied)]
    for d in top_most:
        out.append("every file of %s/ (%s) — the folder would be empty" % (d, plural(dirs_cur[d], "file")))
    return out


# ------------------------------------------------------------------------------------------------ privacy check
# An at sign may be written @, ＠ (U+FF20) or ﹫ (U+FE6B), and inside JSON also as @ … — all of them are looked for.
_AT_BYTES = rb"@|\xef\xbc\xa0|\xef\xb9\xab|\\u(?:0040|[fF][fF]20|[fF][eE]6[bB])"
_USERPATH_BYTES = rb"(?i:[a-z]:(?:\\{1,2}|/)(?:users|documents and settings)(?:\\{1,2}|/))|/home/|/Users/"
_TRIGGER_BYTES = re.compile(_AT_BYTES + rb"|://|[A-Za-z]:(?:\\|/(?!/))|/home/|/Users/|-----BEGIN|eyJ|gh[pousr]_|github_pat_|"
                            rb"sk-|AKIA|ASIA|AIza|xox[abprs]-|sk_live_|rk_live_|amazonaws\.com|blob\.core\.windows\.net")
_PERSONAL_BYTES = re.compile(_AT_BYTES + rb"|" + _USERPATH_BYTES)  # narrower: only what can hold a personal value
_TRIGGER = re.compile(r"[@＠﹫]|://|[A-Za-z]:(?:\\|/(?!/))|/home/|/Users/|-----BEGIN|eyJ|gh[pousr]_|github_pat_|sk-|"
                      r"AKIA|ASIA|AIza|xox[abprs]-|sk_live_|rk_live_|amazonaws\.com|blob\.core\.windows\.net")
_AT_CLASS = "@＠﹫"
_AT = re.compile("[" + _AT_CLASS + "]")
_MARKS = "̀-ͯऀ-ःऺ-ॏ॑-ॗॢॣ᷀-᷿⃐-⃿︠-︯"
# e-mail: the raw viewer's own two patterns (src/features/pipeline/redact.ts S4_EMAIL_SOURCE, and the broader detector
# of scripts/check_stage4_privacy.mjs), with Python's \w (+ combining marks) for \p{L}\p{N}\p{M}. A string counts when
# the broader one matches, so whatever the sync lets through as accepted, the viewer withholds as well.
_EMAIL_LIKE = re.compile("[^\\s\"" + _AT_CLASS + "][" + _AT_CLASS + "][^\\s\"" + _AT_CLASS + "]*?\\.[^\\W\\d_]")
_LABEL = "(?:[^\\W_]|[" + _MARKS + "\\-])+"
_EMAIL = re.compile("[\\w" + _MARKS + "!#$%&'*+/=?^`{|}~.\\-]+[" + _AT_CLASS + "]" + _LABEL + "(?:\\." + _LABEL + ")*"
                    "\\.[^\\W\\d_](?:[^\\W\\d_]|[" + _MARKS + "])+")
_TOKEN = re.compile(r"(?<![A-Za-z0-9])(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|sk-(?:ant-|proj-)?[A-Za-z0-9_\-]{20,}|"
                    r"AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|AIza[0-9A-Za-z_\-]{35}|xox[abprs]-[A-Za-z0-9\-]{10,}|"
                    r"eyJ[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}|sk_live_[A-Za-z0-9]{10,}|"
                    r"rk_live_[A-Za-z0-9]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY-----")
_URLCRED = re.compile(r"[a-z][a-z0-9+.\-]*://[^/\s:@\"']+:[^/\s@\"']+@", re.I)
_STORAGE = re.compile(r"\b(?:gs|s3|az|abfss?|wasbs?)://|storage\.googleapis\.com/|\.blob\.core\.windows\.net|"
                      r"\.s3[.-][a-z0-9-]*\.?amazonaws\.com", re.I)
_WINPATH = re.compile(r"(?<![A-Za-z0-9])[A-Za-z]:[\\/][^\s\"'/]")
_USERPATH = re.compile(r"(?<![A-Za-z0-9])[A-Za-z]:[\\/](?:Users|Documents and Settings)[\\/][^\\/\s\"']+|"
                       r"(?<![A-Za-z0-9.])/(?:home|Users)/[^/\s\"']+", re.I)
_RUN_SALT = secrets.token_bytes(16)  # one per run, never written: personal values are compared as salted hashes in memory
_SALT = b""


def _priv_init(salt):
    global _SALT
    _SALT = salt


def _h(kind, v):
    return hashlib.sha256(_SALT + kind.encode() + b"\0" + v.encode("utf-8", "replace")).hexdigest()[:16]


def _kinds(s):
    """[(kind, [values])] found in one string — values only for the personal kinds, for counting in memory"""
    out = []
    if _AT.search(s) and _EMAIL_LIKE.search(s):
        out.append(("email", [v.lower() for v in (_EMAIL.findall(s) or _EMAIL_LIKE.findall(s))]))
    if _TOKEN.search(s):
        out.append(("token", []))
    if "://" in s and _URLCRED.search(s):
        out.append(("url-credentials", []))
    if _STORAGE.search(s):
        out.append(("storage", []))
    users = _USERPATH.findall(s)
    if users:
        out.append(("path-user", [v.lower().replace("/", "\\") for v in users]))
    elif _WINPATH.search(s):
        out.append(("path", []))
    return out


def _keypath(stack):
    out = ""
    for k in stack:
        out += "[]" if k is None else (("." if out else "") + k)
    return out or "(top)"


def _note(kp, s, hits, vals):
    for kind, vs in _kinds(s):
        hits[(kp, kind)] += 1
        vals.update((kp, kind, _h(kind, v)) for v in vs)


def _scan_obj(o, stack, hits, vals):
    if isinstance(o, str):
        if _TRIGGER.search(o):
            _note(_keypath(stack), o, hits, vals)
    elif isinstance(o, dict):
        for k, v in o.items():
            if isinstance(k, str) and _TRIGGER.search(k):
                _note(_keypath(stack + [k]) + " (key)", k, hits, vals)
            if isinstance(v, (str, dict, list)):
                stack.append(k)
                _scan_obj(v, stack, hits, vals)
                stack.pop()
    elif isinstance(o, list):
        stack.append(None)
        for v in o:
            if isinstance(v, (str, dict, list)):
                _scan_obj(v, stack, hits, vals)
        stack.pop()


def scan_file(item):
    """(rel, path[, personal only]) -> (rel, [(keypath, kind, n)], [(keypath, kind, salted hash)]) — never a value"""
    rel, path = item[0], item[1]
    try:
        with open(path, "rb") as f:
            raw = f.read()
    except OSError:
        return rel, [("(unreadable)", "unreadable", 1)], []
    if not (_PERSONAL_BYTES if len(item) > 2 and item[2] else _TRIGGER_BYTES).search(raw):
        return rel, [], []
    hits, vals = Counter(), set()
    try:
        obj = json.loads(raw) if rel.lower().endswith(".json") else None
    except ValueError:
        obj = None
    if obj is not None:
        _scan_obj(obj, [], hits, vals)
    else:
        for line in raw.decode("utf-8", "replace").splitlines():
            if _TRIGGER.search(line):
                _note("(text)", line, hits, vals)
    return rel, [(kp, k, n) for (kp, k), n in sorted(hits.items())], sorted(vals)


def scan_files(items, jobs):
    """items: [(rel, path[, personal only])] -> {rel: [(keypath, kind, n)]}, {rel: {(keypath, kind, salted hash)}}"""
    if jobs > 1 and len(items) > 200:
        with Pool(jobs, initializer=_priv_init, initargs=(_RUN_SALT,)) as pool:
            rows = pool.map(scan_file, items, chunksize=32)
    else:
        _priv_init(_RUN_SALT)
        rows = [scan_file(i) for i in items]
    found, vals = {}, {}
    for rel, hits, v in rows:
        if hits:
            found[rel] = hits
        if v:
            vals[rel] = set(v)
    return found, vals


def load_allow(path):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return []
    rows = data.get("accepted") if isinstance(data, dict) else None
    return [r for r in rows or [] if isinstance(r, dict) and r.get("key") and r.get("kind")]


def is_allowed(allow, stage, keypath, kind):
    """the entry of scripts/privacy_allow.json that accepts this case, or None"""
    for r in allow:
        if r.get("stage") not in (None, "", "*", stage):
            continue
        if r.get("kind") not in ("*", kind):
            continue
        if fnmatch.fnmatchcase(keypath, r["key"]) or keypath.rsplit(".", 1)[-1] == r["key"]:
            return r
    return None


def summarize_privacy(found, total_files, vals, list_cap=200):
    """found: {rel: [(keypath, kind, n)]}, vals: {rel: {(keypath, kind, hash)}} -> the report block (counts, keys,
    distinct personal values per key — counted, never shown — and up to list_cap files per personal/secret kind)"""
    by_key, by_folder, by_kind, files_by_kind = {}, {}, Counter(), {}
    per_key, every = {}, set()
    for s in vals.values():
        for kp, kind, h in s:
            per_key.setdefault((kp, kind), set()).add(h)
            every.add((kind, h))
    for rel, hits in sorted(found.items()):
        kinds_here = set()
        for kp, kind, n in hits:
            e = by_key.setdefault(kp, {}).setdefault(kind, {"files": 0, "hits": 0})
            e["files"] += 1
            e["hits"] += n
            kinds_here.add(kind)
        top = rel.split("/")[0] if "/" in rel else "(top)"
        for kind in kinds_here:
            by_folder.setdefault(top, Counter())[kind] += 1
            by_kind[kind] += 1
            if PRIVACY_KINDS.get(kind, ("",))[0] in ("personal", "secret"):
                files_by_kind.setdefault(kind, []).append(rel)
    for (kp, kind), hs in per_key.items():
        if kind in by_key.get(kp, {}):
            by_key[kp][kind]["distinct"] = len(hs)
    hide = sorted(kp for kp, kinds in by_key.items() if any(PRIVACY_KINDS.get(k, ("",))[0] in ("personal", "secret") for k in kinds))
    return {
        "filesScanned": total_files,
        "filesWithFindings": len(found),
        "byKind": dict(sorted(by_kind.items())),
        "distinctValues": dict(sorted(Counter(kind for kind, _h in every).items())),
        "hide": hide,
        "byKey": by_key,
        "byFolder": {k: dict(sorted(v.items())) for k, v in sorted(by_folder.items())},
        "files": {k: {"count": len(v), "list": v[:list_cap]} for k, v in sorted(files_by_kind.items())},
    }


def write_privacy(path, name, block, arrivals=None, full=None):
    """update one stage's part of the privacy report (written by the sync; never a value)"""
    rep = load_json(path)
    rep["schema"] = 1
    rep["about"] = ("Written by the sync (scripts/mirror_tool.py): where the mirrored files hold personal or private data. "
                    "Never the values — only file, key and kind. The files stay mirrored unchanged (CLAUDE.md rule 1); "
                    "screens hide every key listed under 'hide' (and every key named in 'hideKeys').")
    rep["kinds"] = {k: {"class": c, "label": label} for k, (c, label) in PRIVACY_KINDS.items()}
    st = rep.setdefault("stages", {}).setdefault(name, {})
    st.update({k: v for k, v in block.items() if v is not None})
    if full is not None:
        st["lastFullScan"] = full
    hide = set(st.get("hide") or [])
    if full is not None:
        hide |= set(full.get("hide") or [])
    if arrivals is not None:
        hide |= set(arrivals.get("hide") or [])
        st["arrivals"] = ([arrivals] + [a for a in st.get("arrivals") or [] if isinstance(a, dict)])[:50]
    st["hide"] = sorted(hide)
    st["hideKeys"] = sorted({kp.replace(" (key)", "").rsplit(".", 1)[-1].replace("[]", "") for kp in hide})
    allh = set()
    for s in rep["stages"].values():
        allh.update(s.get("hideKeys") or [])
    rep["hideKeys"] = sorted(allh)
    CL.write_json(path, rep, indent=1)


def privacy_lines(name, block, limit=12):
    out = []
    by_kind = block.get("byKind") or {}
    if not by_kind:
        return ["%s: privacy check — %s scanned, nothing found" % (name, plural(block.get("filesScanned", 0), "file"))]
    parts = ["%s: %s" % (k, format(n, ",")) for k, n in by_kind.items()]
    out.append("%s: privacy check — %s scanned; files with findings by kind: %s (values are never shown)" % (
        name, plural(block.get("filesScanned", 0), "file"), ", ".join(parts)))
    if block.get("distinctValues"):
        out.append("%s:   distinct personal values among them (counted, never shown): %s" % (
            name, ", ".join("%s %d" % kv for kv in block["distinctValues"].items())))
    for kp in (block.get("hide") or [])[:limit]:
        kinds = block["byKey"].get(kp, {})
        out.append("%s:   personal/secret under %s — %s" % (name, kp, ", ".join(
            "%s in %s%s" % (k, plural(v["files"], "file"), " (%d distinct)" % v["distinct"] if v.get("distinct") else "")
            for k, v in kinds.items() if PRIVACY_KINDS.get(k, ("",))[0] != "infrastructure")))
    return out


# ------------------------------------------------------------------------------------------------ ids inside changed files
_REF_PREFIXES = ("previous_", "next_", "parent_", "leads_to_", "applies_to_", "related_", "source_node", "target_node",
                 "from_node", "to_node", "primary_", "read_only_", "canonical_", "target_")


_WORD = re.compile(r"[^\W\d_]{3,}")
_IDISH_KEY = re.compile(r"(?:^|_)(?:id|ids|ref|refs|pointer)$")
SAME_MEANING = 0.6    # share of words two versions must have in common to count as "the same thing"
OTHER_MEANING = 0.3   # below this, an id that is still there now stands for something else


def _fp(o):
    return hashlib.sha1(json.dumps(o, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode("utf-8", "surrogatepass")).hexdigest()[:12]


def _words(o, out=None, depth=0):
    """the words of what an object says (its strings, without the values of id- and reference-like keys)"""
    out = set() if out is None else out
    if depth > 6:
        return out
    if isinstance(o, str):
        out.update(w.lower() for w in _WORD.findall(o))
    elif isinstance(o, dict):
        for k, v in o.items():
            if not (isinstance(k, str) and _IDISH_KEY.search(k)):
                _words(v, out, depth + 1)
    elif isinstance(o, list):
        for v in o:
            _words(v, out, depth + 1)
    return out


def _alike(a, b):
    """overlap of two word sets (0 … 1); tiny sets compare by equality"""
    if not a or not b:
        return 1.0 if a == b else 0.0
    return len(a & b) / float(min(len(a), len(b)))


def id_index(obj):
    """{keypath: {id: (fingerprint, words)}} for identity-like keys: `id` or `*_id`, a value that is unique in the file
    (a value that repeats is a reference, not an identity). The fingerprint tells whether anything under the id changed;
    the words tell whether it still means the same thing."""
    found = {}

    def walk(o, stack):
        if isinstance(o, dict):
            for k, v in o.items():
                if (k == "id" or k.endswith("_id")) and isinstance(v, (str, int)) and not isinstance(v, bool) and str(v) != "" \
                        and not k.startswith(_REF_PREFIXES):
                    rest = {kk: vv for kk, vv in o.items() if kk != k}
                    found.setdefault(_keypath(stack + [k]), []).append((str(v), (_fp(rest), frozenset(_words(rest)))))
            for k, v in o.items():
                if isinstance(v, (dict, list)):
                    stack.append(k)
                    walk(v, stack)
                    stack.pop()
        elif isinstance(o, list):
            stack.append(None)
            for v in o:
                if isinstance(v, (dict, list)):
                    walk(v, stack)
            stack.pop()

    walk(obj, [])
    out = {}
    for kp, pairs in found.items():
        ids = [p[0] for p in pairs]
        if len(set(ids)) == len(ids):
            out[kp] = dict(pairs)
    return out


def _load_ids(path):
    try:
        with open(path, "rb") as f:
            return id_index(json.loads(f.read()))
    except (OSError, ValueError, RecursionError):
        return None


def compare_ids(old, new):
    """per keypath: ids gone and new; renamed (a gone id whose content now stands under a new id: old -> new), withdrawn
    (gone without a successor), edited (same id, content changed), re-assigned (same id, now meaning something else —
    with the id that held that content before, when there is one)"""
    res = {}
    for kp in sorted(set(old) | set(new)):
        a, b = old.get(kp, {}), new.get(kp, {})
        gone = sorted(set(a) - set(b))
        added = sorted(set(b) - set(a))
        both = sorted(set(a) & set(b))
        edited = [i for i in both if a[i][0] != b[i][0]]
        if not (gone or added or edited):
            continue
        n = len(a) + len(b)
        if n >= 3:  # words most items of this list share (field values such as a scope or a family) say nothing about meaning
            df = Counter(w for v in list(a.values()) + list(b.values()) for w in v[1])
            common = frozenset(w for w, c in df.items() if c > n / 2)
            if common:
                a = {i: (v[0], v[1] - common) for i, v in a.items()}
                b = {i: (v[0], v[1] - common) for i, v in b.items()}
        renamed, used = [], set()
        pairs = sorted(((_alike(a[g][1], b[n][1]), g, n) for g in gone for n in added), reverse=True) if len(gone) * len(added) <= 40000 else []
        for score, g, n in pairs:
            if score < SAME_MEANING:
                break
            if g in used or n in used:
                continue
            used.update((g, n))
            renamed.append({"from": g, "to": n})
        reassigned = []
        for i in edited:
            if _alike(a[i][1], b[i][1]) >= OTHER_MEANING:
                continue
            held = max(((_alike(a[j][1], b[i][1]), j) for j in a if j != i), default=(0, None))
            reassigned.append({"id": i, "heldBefore": held[1] if held[0] >= SAME_MEANING else None})
        withdrawn = [g for g in gone if g not in used]
        res[kp] = {"before": len(a), "after": len(b), "gone": len(gone), "new": len(added), "edited": len(edited),
                   "renamed": len(renamed), "withdrawn": len(withdrawn), "reassigned": len(reassigned),
                   "renamedIds": renamed[:ID_LIST_CAP], "withdrawnIds": withdrawn[:ID_LIST_CAP],
                   "reassignedIds": reassigned[:ID_LIST_CAP], "newIds": [n for n in added if n not in used][:ID_LIST_CAP]}
    return res


def _ids_job(item):
    rel, old_path, new_path = item
    old = _load_ids(old_path) if old_path else {}
    new = _load_ids(new_path) if new_path else {}
    if old is None or new is None:
        return rel, None, {}, {}
    diff = compare_ids(old, new)
    gone = {kp: sorted(set(old.get(kp, {})) - set(new.get(kp, {}))) for kp in old}
    added = {kp: sorted(set(new.get(kp, {})) - set(old.get(kp, {}))) for kp in new}
    return rel, diff, {k: v for k, v in gone.items() if v}, {k: v for k, v in added.items() if v}


def id_changes(todo_add, todo_upd, todo_del, staging, mirror, jobs):
    """compare the ids of every changed or removed JSON file with its new version; ids that left one file and appeared in
    another (added or changed) are listed as moved"""
    def is_json(r):
        return r.lower().endswith(".json")
    items = [(r, os.path.join(mirror, *r.split("/")), staging.path(r)) for r in todo_upd if is_json(r)]
    items += [(r, os.path.join(mirror, *r.split("/")), None) for r in todo_del if is_json(r)]
    t0 = time.time()
    rows = _pool_map(_ids_job, items, jobs)
    files, gone_at, unreadable = {}, {}, 0
    totals = Counter()
    for rel, diff, gone, added in rows:
        if diff is None:
            unreadable += 1
            continue
        for kp, ids in gone.items():
            for i in ids:
                gone_at.setdefault((kp, i), rel)
        for d in (diff or {}).values():
            for k in ("gone", "new", "edited", "renamed", "withdrawn", "reassigned"):
                totals[k] += d[k]
        keep = {kp: d for kp, d in (diff or {}).items() if d["gone"] or d["new"] or d["reassigned"]}  # plain edits: counted only
        if keep:
            files[rel] = keep
    moved = []
    if gone_at:
        rows2 = rows if not todo_add else rows + _pool_map(_ids_job, [(r, None, staging.path(r)) for r in todo_add if is_json(r)], jobs)
        for rel, diff, _gone, added in rows2:
            for kp, ids in (added or {}).items():
                for i in ids:
                    src = gone_at.get((kp, i))
                    if src and src != rel:
                        moved.append({"id": i, "key": kp, "from": src, "to": rel})
    summary = {"filesCompared": len(items) - unreadable, "notReadable": unreadable, "filesWithIdChanges": len(files),
               "gone": totals["gone"], "new": totals["new"], "renamed": totals["renamed"], "withdrawn": totals["withdrawn"],
               "reassigned": totals["reassigned"], "edited": totals["edited"], "movedBetweenFiles": len(moved)}
    if items:
        log("ids: %s compared in %.0fs — %s with changed ids: %d renamed, %d withdrawn, %d new, %d re-assigned to another "
            "meaning, %d moved to another file (%d more kept their id with edited content)" % (
                plural(len(items) - unreadable, "file"), time.time() - t0, plural(len(files), "file"), totals["renamed"],
                totals["withdrawn"], totals["new"] - totals["renamed"], totals["reassigned"], len(moved), totals["edited"]))
    detail = dict(sorted(files.items())[:ID_FILES_CAP])
    return summary, detail, sorted(moved, key=lambda m: (m["from"], m["key"], m["id"]))


def _pool_map(fn, items, jobs):
    if jobs > 1 and len(items) > 50:
        with Pool(jobs) as pool:
            return pool.map(fn, items, chunksize=8)
    return [fn(i) for i in items]


# ------------------------------------------------------------------------------------------------ records
def write_sums(path, sums):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", errors="surrogateescape", newline="\n") as f:
        for rel in sorted(sums, key=lambda r: r.encode("utf-8", "surrogateescape")):
            f.write("%s  %s\n" % (sums[rel], rel))
    os.replace(tmp, path)


def add_changelog(path, old, new, commit, commit_date, synced_at, samples=20, detail=None, ids=None):
    added, changed, removed = CL.diff(old, new)
    if not (added or changed or removed):
        return None
    entry = {"syncedAt": synced_at, "commit": commit, "commitDate": commit_date,
             "added": len(added), "changed": len(changed), "removed": len(removed), "total": len(new),
             "samples": {"added": added[:samples], "changed": changed[:samples], "removed": removed[:samples]}}
    if detail:
        entry["detail"] = detail  # every path and the id changes: a file next to the changelog (path relative to it)
    if ids:
        entry["ids"] = ids
    CL.annotate(entry, added, changed, removed)  # byFolder, unexpected, coverage counts before the sync (changelog.py: the sync guard)
    entries = []
    if os.path.exists(path):
        try:
            with open(path, encoding="utf-8") as f:
                entries = json.load(f)
        except ValueError:
            entries = []
    if not isinstance(entries, list):
        entries = []
    entries.insert(0, entry)
    CL.write_json(path, entries[:CL.MAX_ENTRIES])
    return entry


def parse_time(s):
    try:
        t = datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return t if t.tzinfo else t.replace(tzinfo=datetime.timezone.utc)
    except (TypeError, ValueError):
        return None


def load_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            v = json.load(f)
        return v if isinstance(v, dict) else {}
    except (OSError, ValueError):
        return {}


RECORD_FIELDS = ("files", "bytes", "excluded", "excludedFolders", "verified")


def excluded_folders(u):
    """[{folder, files, bytes}] for every left-out folder; bytes only where every size is known (a blob-less clone
    knows the sizes of the quarantined files only, which it fetches; a local folder knows all)"""
    folders = {}
    for rel, _oid, size in u.ex_files:
        top = next((t for t in u.skipped if rel == t or rel.startswith(t + "/")), rel)
        d = folders.setdefault(top, {"folder": top, "files": 0, "bytes": 0})
        d["files"] += 1
        if d["bytes"] is not None and (u.sizes_known or rel in u.sized):
            d["bytes"] += size
        else:
            d["bytes"] = None
    return [{k: v for k, v in folders[t].items() if v is not None} for t in sorted(folders)]


def record_is_current(rec):
    """a SOURCE json in the present format: counts, what was left out, verified, every date in UTC"""
    if not all(k in rec for k in RECORD_FIELDS) or rec.get("verified") is not True:
        return False
    return all(not rec.get(k) or str(rec[k]).endswith("Z") for k in ("commitDate", "headDate"))


def quarantine_record(name, path, u, qdir, read_note, commit, commit_date):
    """names, sizes and reasons of the files upstream set aside in <path>/<qdir>/ (never their content); the reasons come
    from the folder's own notes (lines such as "orphan <id>")"""
    files, notes, reasons = [], [], {}
    for rel, oid, size in sorted(u.ex_files):
        parts = rel.split("/")
        if parts[0] != qdir:
            continue
        inner = "/".join(parts[1:])
        if rel.lower().endswith(".json"):
            files.append({"path": inner, "folder": "/".join(parts[1:-1]), "file": parts[-1], "bytes": size, "gitBlob": oid})
            continue
        text = read_note(rel, oid) if size <= 20000 else None
        if text is not None:
            found, _n = scan_files_text(text)
            if any(PRIVACY_KINDS.get(k, ("",))[0] in ("personal", "secret") for k in found):
                text = "(not copied: the note holds personal data)"
            for line in text.splitlines():
                m = re.match(r"^\s*([a-z][a-z_]*)\s+(\S+)\s*$", line)
                if m:
                    reasons[m.group(2)] = m.group(1)
        notes.append({"path": inner, "folder": "/".join(parts[1:-1]), "file": parts[-1], "bytes": size, "text": (text or "")[:4000]})
    for f in files:
        stem = f["file"]
        f["reason"] = next((w for i, w in sorted(reasons.items(), key=lambda kv: -len(kv[0])) if stem.startswith(i + "_") or stem == i + ".json"), None)
    return {"about": "Files the source set aside in %s/%s (quarantine): names, sizes and reasons only — they are not "
                     "mirrored. Written by the sync (scripts/mirror_tool.py)." % (path, qdir),
            "stage": name, "path": "%s/%s" % (path, qdir), "commit": commit, "commitDate": utc(commit_date),
            "files": files, "notes": notes, "writtenAt": CL.now_iso()}


def scan_files_text(text):
    hits, distinct = Counter(), set()
    for line in text.splitlines():
        if _TRIGGER.search(line):
            for k in _kinds(line, distinct):
                hits[k] += 1
    return hits, len(distinct)


# ------------------------------------------------------------------------------------------------ one stage
def cmd_stage(a):
    name, pat, mirror = a.name, a.exclude, os.path.abspath(a.mirror)
    known, skip = known_lists(name, a.known, a.skip)
    rec = load_json(a.source_json)
    had_record = bool(rec)
    status = {"name": name, "changed": False, "added": 0, "updated": 0, "removed": 0, "total": 0, "upToDate": False}
    old_t, new_t = parse_time(rec.get("commitDate")), parse_time(a.commit_date or a.head_date)
    if old_t and new_t and new_t < old_t and not a.allow_older:
        raise Refused("%s: the source (%s, %s) is OLDER than what the mirror records (%s, %s). Syncing would roll the mirror "
                      "back; re-run with ALLOW_OLDER=1 if that is intended." % (name, (a.commit or a.head)[:12], a.commit_date or a.head_date,
                                                                               str(rec.get("commit"))[:12], rec.get("commitDate")))
    if a.clone:
        u = upstream_from_clone(a.clone, a.path, pat, skip)
        read_note = lambda rel, oid: _read_blob(a.clone, oid)  # noqa: E731
    else:
        u = upstream_from_dir(a.src_dir, pat, a.jobs, skip)
        read_note = lambda rel, oid: _read_text(os.path.join(a.src_dir, *rel.split("/")))  # noqa: E731
        if a.tree:
            u.tree = a.tree
    check_folders(name, a.path, u.census, pat, known, skip)  # before anything else: an unknown collection stops the run
    commit = a.commit or a.head or "local"
    commit_date = utc(a.commit_date or a.head_date) or CL.now_iso()
    quarantine = None
    if a.quarantine_record:
        if a.clone and not u.sizes_known:  # only the few set-aside files are fetched, to read their sizes and notes
            q = [e for e in u.ex_files if e[0].split("/")[0] == a.quarantine_dir]
            sized = {e[0]: e for e in fetch_sizes(a.clone, q)}
            u.ex_files = [sized.get(e[0], e) for e in u.ex_files]
            u.sized.update(sized)
        quarantine = quarantine_record(name, a.path, u, a.quarantine_dir, read_note, commit, commit_date)

    if a.clone:
        same_tree = bool(u.tree) and rec.get("tree") == u.tree
        same_tops = bool(u.top) and rec.get("trees") == u.top
        if not a.force and (same_tree or same_tops) and os.path.isfile(a.sums) and record_is_current(rec):
            # the tree ids of the path are exactly what was mirrored last time: nothing to compare, nothing to download
            log("%s: up to date (%s tree unchanged)" % (name, a.path))
            # remember the commit/head that was checked, so that the cheap checks pass next time
            fresh = {"head": a.head, "headDate": utc(a.head_date), "tree": u.tree}
            if a.commit:
                fresh.update({"commit": a.commit, "commitDate": utc(a.commit_date)})
            if any(v and rec.get(k) != v for k, v in fresh.items()):
                rec.update({k: v for k, v in fresh.items() if v})
                rec["trees"] = u.top
                rec["checkedAt"] = CL.now_iso()
                CL.write_json(a.source_json, rec, indent=2)
            if quarantine is not None and _quarantine_differs(a.quarantine_record, quarantine):
                CL.write_json(a.quarantine_record, quarantine, indent=1)
                log("%s: quarantine record written (%s)" % (name, plural(len(quarantine["files"]), "file")))
            status.update(upToDate=True, total=len(u.up))
            return status
        algo = "sha256" if u.up and len(next(iter(u.up.values()))[0]) == 64 else "sha1"
    else:
        algo = "sha1"
    if u.odd:
        log("%s: ignoring %d symlink/submodule entr%s upstream (e.g. %s)" % (name, len(u.odd), "y" if len(u.odd) == 1 else "ies", u.odd[0]))
    if not u.up:
        raise Failed("%s: the source tree is empty — refusing to wipe the mirror" % name)
    up = u.up

    t0 = time.time()
    drop_leftovers(mirror)
    cur = hash_tree(mirror, a.jobs, algo)
    log("%s: %d files upstream, %d in the mirror (hashed in %.0fs)" % (name, len(up), len(cur), time.time() - t0))
    todo_add = sorted(r for r in up if r not in cur)
    todo_upd = sorted(r for r in up if r in cur and cur[r][0] != up[r][0])
    todo_del = sorted(r for r in cur if r not in up)  # includes anything inside excluded folders of the mirror

    # ---- safety first: nothing has been touched yet
    known_sums = CL.read_sums(a.sums) if os.path.isfile(a.sums) else {}
    if todo_del:
        foreign = [r for r in todo_del if r not in known_sums]
        if foreign and not a.prune_unknown:
            for r in foreign[:20]:
                print("  unknown file: %s" % r, file=sys.stderr)
            raise Refused("%s: %d file(s) inside %s are neither upstream nor previously mirrored. Move them out of the mirror, "
                          "or re-run with PRUNE_UNKNOWN=1 to delete them." % (name, len(foreign), a.mirror))
        problems = deletion_problems(cur, up, todo_del, known_sums)
        if problems and not a.allow_mass_delete:
            raise Refused("%s: this sync would delete %s. A whole collection (or a large part of one) is leaving or being "
                          "renamed upstream. Nothing was changed. If upstream really removed or renamed it, look first "
                          "whether the index builders know the new names, then re-run with ALLOW_MASS_DELETE=1 (and check "
                          "that SOURCE_REF/SOURCE_DIR is the right source)." % (name, "; ".join(problems)))
        if problems:
            log("%s: ALLOW_MASS_DELETE=1 — deleting anyway: %s" % (name, "; ".join(problems)))
    log("%s: %d to add, %d to update, %d to delete" % (name, len(todo_add), len(todo_upd), len(todo_del)))

    # ---- write what differs next to its final place; nothing in the mirror is replaced yet
    todo = todo_add + todo_upd
    staging = Staging(mirror)
    try:
        if todo:
            os.makedirs(mirror, exist_ok=True)
            if a.clone:
                # content the mirror already holds under another name (upstream renamed or moved files) is not downloaded again
                have = {}
                for r, v in cur.items():
                    have.setdefault(v[0], r)
                moved = [r for r in todo if up[r][0] in have]
                for r in moved:
                    d = _dest(mirror, r)
                    staging.add(r, d + TMP_SUFFIX, d, up[r][1])
                    shutil.copyfile(os.path.join(mirror, *have[up[r][0]].split("/")), d + TMP_SUFFIX)
                if moved:
                    log("%s: %d file(s) copied inside the mirror (same content as an existing file)" % (name, len(moved)))
                fetch = [r for r in todo if up[r][0] not in have]
                if fetch:
                    write_from_clone(a.clone, mirror, fetch, up, name, staging)
            else:
                write_from_dir(a.src_dir, mirror, todo, up, name, staging)

        # ---- look at the new content before it is placed: privacy, and what happened to the ids
        privacy = None
        if a.privacy:
            privacy = run_privacy(a, name, todo, up, staging, cur)
        ids_summary, ids_detail, ids_moved = (None, {}, [])
        if a.changelog and (todo_upd or todo_del):
            ids_summary, ids_detail, ids_moved = id_changes(todo_add, todo_upd, todo_del, staging, mirror, a.jobs)

        # ---- put everything in place, delete what vanished
        staging.place()
    except BaseException:
        staging.discard()
        raise
    if todo_del:
        delete_files(mirror, todo_del)

    # ---- prove it: read the whole mirror again, every git blob id must be upstream's
    if todo or todo_del:
        cur = hash_tree(mirror, a.jobs, algo)
    bad = [r for r in up if r not in cur or cur[r][0] != up[r][0]] + [r for r in cur if r not in up]
    if bad:
        for r in bad[:20]:
            print("  differs: %s" % r, file=sys.stderr)
        raise Failed("%s: mirror differs from the source in %d file(s) after copying — nothing was recorded" % (name, len(bad)))
    total_bytes = sum(v[2] for v in cur.values())
    log("%s: verified — %d files (%.0f MB) byte-identical to %s@%s" % (name, len(cur), total_bytes / 1e6, a.repo, commit[:12]))

    # ---- records: checksums, provenance, changelog (+ detail), privacy report, quarantine record
    synced_at = CL.now_iso()
    added = changed = removed = []
    new_sums = {r: v[1] for r, v in cur.items()}
    old_sums = known_sums if had_record else {}  # no record yet = first sync: all "added"
    write_sums(a.sums, new_sums)
    obj = {"repo": a.repo, "ref": a.ref, "commit": commit, "commitDate": commit_date, "path": a.path, "syncedAt": synced_at}
    for k, v in (("head", a.head), ("headDate", utc(a.head_date)), ("tree", u.tree)):
        if v:
            obj[k] = v
    if u.top:
        obj["trees"] = u.top
    obj.update({"files": len(cur), "bytes": total_bytes, "excluded": u.skipped, "excludedFiles": len(u.ex_files)})
    if u.sizes_known:
        obj["excludedBytes"] = sum(x[2] for x in u.ex_files)
    obj["excludedFolders"] = excluded_folders(u)
    obj.update({"collections": [t for t in known if t in u.census], "verified": True})
    note = a.note or rec.get("note")
    if note:
        obj["note"] = note
    CL.write_json(a.source_json, obj, indent=2)
    entry = None
    if a.changelog:
        added, changed, removed = CL.diff(old_sums, new_sums)
        detail_rel = None
        if added or changed or removed:
            detail_rel = write_detail(a, name, synced_at, commit, commit_date, rec, added, changed, removed, ids_summary, ids_detail, ids_moved)
        entry = add_changelog(a.changelog, old_sums, new_sums, commit, commit_date, synced_at, detail=detail_rel, ids=ids_summary)
        if detail_rel:
            prune_details(a, name)
    if entry:
        log("%s: changelog +%d added, %d changed, %d removed" % (name, entry["added"], entry["changed"], entry["removed"]))
        if entry["changed"] or entry["removed"]:
            for label, rows in (("changed upstream", changed), ("removed upstream", removed)):
                if rows:
                    log("%s: %s: %s%s" % (name, label, ", ".join(rows[:15]), " … (%d more)" % (len(rows) - 15) if len(rows) > 15 else ""))
            log("%s: every path and the ids that changed inside the files: %s" % (name, os.path.join(os.path.dirname(a.changelog), entry.get("detail") or "")))
    if privacy:
        privacy["arrivals"]["syncedAt"] = synced_at
        privacy["arrivals"]["commit"] = commit
        write_privacy(a.privacy, name, {"commit": commit, "commitDate": commit_date, "checkedAt": synced_at, "files": len(cur)},
                      arrivals=privacy["arrivals"] if todo else None, full=privacy.get("full"))
    if quarantine is not None and _quarantine_differs(a.quarantine_record, quarantine):
        CL.write_json(a.quarantine_record, quarantine, indent=1)
        log("%s: quarantine record written (%s)" % (name, plural(len(quarantine["files"]), "file")))
    status.update(changed=bool(todo or todo_del), added=len(todo_add), updated=len(todo_upd), removed=len(todo_del), total=len(cur),
                  changedPaths=changed[:200] if entry else [], removedPaths=removed[:200] if entry else [],
                  ids=ids_summary, privacy=(privacy or {}).get("arrivals", {}).get("byKind"),
                  privacyNew=(privacy or {}).get("arrivals", {}).get("hide"))
    return status


def _quarantine_differs(path, q):
    old = load_json(path)
    strip = lambda d: {k: v for k, v in d.items() if k != "writtenAt"}  # noqa: E731
    return strip(old) != strip(q)


def _read_blob(clone, oid):
    r = git(clone, "cat-file", "blob", oid, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    return r.stdout.decode("utf-8", "replace") if r.returncode == 0 else None


def _read_text(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except OSError:
        return None


def write_detail(a, name, synced_at, commit, commit_date, rec, added, changed, removed, ids_summary, ids_detail, ids_moved):
    """every added / changed / removed path of this sync, and the ids that changed inside the files"""
    folder = a.changes_dir or os.path.join(os.path.dirname(os.path.abspath(a.changelog)), "changes")
    fname = "%s-%s.json" % (name, synced_at.replace("-", "").replace(":", ""))
    obj = {"stage": name, "syncedAt": synced_at, "commit": commit, "commitDate": commit_date,
           "previous": {"commit": rec.get("commit"), "commitDate": rec.get("commitDate")},
           "counts": {"added": len(added), "changed": len(changed), "removed": len(removed)},
           "added": added, "changed": changed, "removed": removed,
           "ids": {"summary": ids_summary or {}, "movedBetweenFiles": ids_moved, "files": ids_detail,
                   "about": "Identity-like keys (`id`, `*_id`, unique within the file) of every changed or removed JSON "
                            "file, compared with the new version: gone, new, edited (same id, other content), re-assigned "
                            "(the id now holds what another id held), moved (left one file, appeared in another). Saved "
                            "links and bookmarks to these ids may now point elsewhere."}}
    CL.write_json(os.path.join(folder, fname), obj, indent=1)
    rel = os.path.relpath(os.path.join(folder, fname), os.path.dirname(os.path.abspath(a.changelog))).replace(os.sep, "/")
    return rel


def prune_details(a, name):
    """detail files whose changelog entry is no longer kept (the changelog keeps the newest entries only) are removed —
    only files with this tool's own names, <stage>-<UTC time>.json, in the changes folder"""
    folder = a.changes_dir or os.path.join(os.path.dirname(os.path.abspath(a.changelog)), "changes")
    try:
        with open(a.changelog, encoding="utf-8") as f:
            entries = json.load(f)
    except (OSError, ValueError):
        return
    if not isinstance(entries, list) or not os.path.isdir(folder):
        return
    keep = {os.path.basename(str(e.get("detail") or "")) for e in entries if isinstance(e, dict)}
    own = re.compile(r"%s-\d{8}T\d{6}Z\.json$" % re.escape(name))
    for fn in os.listdir(folder):
        if own.match(fn) and fn not in keep:
            os.remove(os.path.join(folder, fn))


def run_privacy(a, name, todo, up, staging, cur):
    """Scan what arrives (and the whole stage when the report has no full scan of it yet), before anything is placed.
    Personal or secret data at a place scripts/privacy_allow.json does not accept is a finding; at an accepted place
    whose entry gives "distinct" (how many different values a person accepted there), a value the mirror did not hold
    before is one too when the place would then have seen more values than accepted (its values before this sync and
    the arriving ones together). Values are only ever compared as salted hashes in memory, never kept."""
    allow = load_allow(a.privacy_allow or DEFAULT_ALLOW)
    t0 = time.time()
    todo_set = set(todo)
    found, vals = scan_files([(r, staging.path(r)) for r in todo], a.jobs)
    arrivals = summarize_privacy(found, len(todo), vals)
    arrivals["new"] = {"files": len(todo)}
    full = full_vals = None
    rep = load_json(a.privacy)
    if a.privacy_full or not (rep.get("stages", {}).get(name, {}) or {}).get("lastFullScan"):
        items = [(r, staging.path(r)) for r in sorted(up)]
        if len(todo) == len(up):  # everything is new: the scan of the arrivals was the whole stage
            ffound, full_vals = found, vals
        else:
            ffound, full_vals = scan_files(items, a.jobs)
        full = summarize_privacy(ffound, len(items), full_vals)
        full["at"] = CL.now_iso()
        log("%s: privacy check of the whole stage (%s) in %.0fs" % (name, plural(len(items), "file"), time.time() - t0))
        for line in privacy_lines(name, full):
            log(line)

    # ---- which personal values did the mirror not hold before? (only where the answer decides something)
    places = sorted({(kp, kind) for s in vals.values() for kp, kind, _h in s})
    limited = {}
    for kp, kind in places:
        e = is_allowed(allow, name, kp, kind)
        if e and isinstance(e.get("distinct"), int):
            limited[(kp, kind)] = e["distinct"]
    novel, known = {}, set()
    if limited or (places and full_vals is not None):
        t1 = time.time()
        if full_vals is not None:  # the unchanged files were just read; add the old versions of the changed ones
            before = {r: v for r, v in full_vals.items() if r not in todo_set}
            before.update(scan_files([(r, os.path.join(staging.mirror, *r.split("/")), True) for r in todo if r in cur], a.jobs)[1])
        else:  # the whole mirror as it is now (nothing has been placed yet), filtered on at signs and user folders
            before = scan_files([(r, os.path.join(staging.mirror, *r.split("/")), True) for r in sorted(cur)], a.jobs)[1]
            log("%s: personal values compared with what the mirror held (%s read in %.0fs)" % (name, plural(len(cur), "file"), time.time() - t1))
        known = {(kind, h) for v in before.values() for _kp, kind, h in v}
        for kp, kind in places:
            arr = {h for v in vals.values() for kp2, k2, h in v if kp2 == kp and k2 == kind}
            held = {h for v in before.values() for kp2, k2, h in v if kp2 == kp and k2 == kind}
            novel[(kp, kind)] = {"new": len({h for h in arr if (kind, h) not in known}), "seen": len(held | arr)}
        arrivals["newValues"] = [{"key": kp, "kind": kind, "new": n["new"], "distinctWithArrivals": n["seen"],
                                  "accepted": limited.get((kp, kind))} for (kp, kind), n in sorted(novel.items())]

    unaccepted = []  # (rel, keypath, kind, why)
    for rel, hits in sorted(found.items()):
        for kp, kind, _n in hits:
            if PRIVACY_KINDS.get(kind, ("",))[0] not in ("personal", "secret"):
                continue
            if not is_allowed(allow, name, kp, kind):
                unaccepted.append((rel, kp, kind, "place"))
            elif (kp, kind) in limited and novel[(kp, kind)]["seen"] > limited[(kp, kind)] and any(
                    (k2, h) not in known for kp2, k2, h in vals.get(rel, ()) if kp2 == kp and k2 == kind):
                unaccepted.append((rel, kp, kind, "value"))
    arrivals["unaccepted"] = len(unaccepted)
    if todo:
        for line in privacy_lines(name + " (new and changed files)", arrivals):
            log(line)
        for (kp, kind), n in sorted(novel.items()):
            if n["new"]:
                log("%s:   %d %s value(s) under %s that the mirror did not hold before (distinct there with this sync: %d%s)" % (
                    name, n["new"], kind, kp, n["seen"], "; accepted: %d" % limited[(kp, kind)] if (kp, kind) in limited else ""))
            elif (kp, kind) in limited and n["seen"] > limited[(kp, kind)]:
                log("%s:   note: %s under %s holds %d distinct values, more than the %d accepted in scripts/privacy_allow.json "
                    "(none of them new) — the entry may be raised once a person has looked" % (name, kind, kp, n["seen"], limited[(kp, kind)]))
    if unaccepted and a.privacy_strict:
        keys = Counter((kp, kind, why) for _rel, kp, kind, why in unaccepted)
        raise Refused("%s: %s new or changed file(s) hold personal or secret data that no one has accepted yet: %s. "
                      "Nothing was placed. The files may not be edited here (they are mirrored unchanged): ask the source "
                      "team to remove the data, or — once a person has decided — add the case to scripts/privacy_allow.json "
                      "(a new value at an accepted place: raise its \"distinct\")." % (
                          name, format(len({r for r, _k, _t, _w in unaccepted}), ","),
                          "; ".join("%s under %s%s (%s)" % (PRIVACY_KINDS[k][1], kp, ", a value not accepted before" if why == "value" else "",
                                                             plural(n, "file")) for (kp, k, why), n in keys.most_common(8))))
    if unaccepted:
        log("%s: %s with personal or secret data arrived; mirrored unchanged — screens hide the keys listed in the "
            "privacy report (%s)" % (name, plural(len({r for r, _k, _t, _w in unaccepted}), "file"), a.privacy))
    return {"arrivals": arrivals, "full": full}


def census_from_dir(src):
    """top-level entries of a directory with their file counts — names and sizes only, nothing is read"""
    if not os.path.isdir(src):
        raise Failed("%s does not exist" % src)
    census = {}
    for name in sorted(os.listdir(src)):
        p = os.path.join(src, name)
        if name == ".git":
            continue
        if os.path.isdir(p) and not os.path.islink(p):
            n = b = 0
            for base, _dirs, files in os.walk(p):
                for f in files:
                    n += 1
                    try:
                        b += os.path.getsize(os.path.join(base, f))
                    except OSError:
                        pass
            census[name] = {"type": "tree", "files": n, "bytes": b}
        else:
            census[name] = {"type": "blob", "files": 1, "bytes": os.path.getsize(p) if os.path.isfile(p) else 0}
    return census


def cmd_folders(a):
    known, skip = known_lists(a.name, a.known, a.skip)
    census = upstream_from_clone(a.clone, a.path, a.exclude, skip).census if a.clone else census_from_dir(a.src_dir)
    check_folders(a.name, a.path, census, a.exclude, known, skip)
    log("%s: every top-level folder is a known collection (%s)" % (a.name, ", ".join(t for t in sorted(census) if t in known) or "none"))
    return 0


def cmd_privacy(a):
    items = [(rel, p) for p, rel in list_files(a.mirror) if not is_excluded(rel.split("/")[:-1], a.exclude)]
    t0 = time.time()
    found, vals = scan_files(items, a.jobs)
    full = summarize_privacy(found, len(items), vals)
    full["at"] = CL.now_iso()
    rec = load_json(a.source_json) if a.source_json else {}
    write_privacy(a.out, a.name, {"commit": a.commit or rec.get("commit"), "commitDate": utc(rec.get("commitDate")),
                                  "checkedAt": full["at"], "files": len(items)}, full=full)
    log("%s: privacy check of %s in %.0fs — report %s" % (a.name, plural(len(items), "file"), time.time() - t0, a.out))
    for line in privacy_lines(a.name, full):
        log(line)
    return 0


def cmd_quarantine(a):
    u = upstream_from_clone(a.clone, a.path, a.exclude, rev=a.rev, sizes=True)
    date = git(a.clone, "log", "-1", "--format=%cI", a.rev, stdout=subprocess.PIPE, check=True).stdout.decode().strip()
    sha = git(a.clone, "rev-parse", a.rev, stdout=subprocess.PIPE, check=True).stdout.decode().strip()
    q = quarantine_record(a.name, a.path, u, a.quarantine_dir, lambda rel, oid: _read_blob(a.clone, oid), sha, date)
    CL.write_json(a.out, q, indent=1)
    log("%s: quarantine record of %s@%s written to %s (%s, %s)" % (a.name, a.path, sha[:12], a.out, plural(len(q["files"]), "file"),
                                                                    plural(len(q["notes"]), "note")))
    return 0


def cmd_hash(a):
    for rel, v in sorted(hash_tree(a.dir, a.jobs).items(), key=lambda kv: kv[0].encode("utf-8", "surrogateescape")):
        if not is_excluded(rel.split("/")[:-1], a.exclude):
            print("%s  %s" % (v[1], rel))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    jobs = min(8, os.cpu_count() or 2)
    p = sub.add_parser("stage")
    for flag in ("--name", "--path", "--mirror", "--source-json", "--sums", "--repo", "--ref"):
        p.add_argument(flag, required=True)
    for flag in ("--clone", "--src-dir", "--changelog", "--commit", "--commit-date", "--head", "--head-date", "--tree", "--status",
                 "--note", "--known", "--skip", "--privacy", "--privacy-allow", "--changes-dir", "--quarantine-record"):
        p.add_argument(flag, default="")
    p.add_argument("--quarantine-dir", default="_quarantine")
    p.add_argument("--exclude", default="_*")
    p.add_argument("--jobs", type=int, default=jobs)
    for flag in ("--force", "--prune-unknown", "--allow-mass-delete", "--allow-older", "--privacy-strict", "--privacy-full"):
        p.add_argument(flag, action="store_true")
    p = sub.add_parser("folders")
    for flag in ("--name", "--path"):
        p.add_argument(flag, required=True)
    for flag in ("--clone", "--src-dir", "--known", "--skip"):
        p.add_argument(flag, default="")
    p.add_argument("--exclude", default="_*")
    p.add_argument("--jobs", type=int, default=jobs)
    p = sub.add_parser("hash")
    p.add_argument("--dir", required=True)
    p.add_argument("--exclude", default="_*")
    p.add_argument("--jobs", type=int, default=jobs)
    p = sub.add_parser("privacy")
    for flag in ("--name", "--mirror", "--out"):
        p.add_argument(flag, required=True)
    p.add_argument("--source-json", default="")
    p.add_argument("--commit", default="")
    p.add_argument("--exclude", default="_*")
    p.add_argument("--jobs", type=int, default=jobs)
    p = sub.add_parser("quarantine")
    for flag in ("--clone", "--rev", "--out"):
        p.add_argument(flag, required=True)
    p.add_argument("--path", default="data/stage4")
    p.add_argument("--name", default="stage4")
    p.add_argument("--quarantine-dir", default="_quarantine")
    p.add_argument("--exclude", default="_*")
    a = ap.parse_args()
    try:
        if a.cmd == "hash":
            return cmd_hash(a)
        if a.cmd == "privacy":
            return cmd_privacy(a)
        if a.cmd == "quarantine":
            return cmd_quarantine(a)
        if bool(a.clone) == bool(a.src_dir):
            ap.error("give exactly one of --clone and --src-dir")
        if a.cmd == "folders":
            return cmd_folders(a)
        status = cmd_stage(a)
    except Refused as e:
        print("[sync] REFUSED: %s" % e, file=sys.stderr)
        return 2
    except (Failed, subprocess.CalledProcessError) as e:
        print("[sync] ERROR: %s" % e, file=sys.stderr)
        return 1
    if a.status:
        CL.write_json(a.status, status)
    return 0


if __name__ == "__main__":
    sys.exit(main())
