#!/usr/bin/env python3
"""File-level half of scripts/sync_corpus.sh (pure stdlib): bring ONE mirror directory in line with ONE directory of
the source repository, prove that the result is byte-identical, and record provenance, checksums and a changelog entry.

    mirror_tool.py stage --name stage4 --path data/stage4 --mirror data/stage4 \\
        --source-json data/SOURCE_stage4.json --sums data/stage4.SHA256SUMS.txt --changelog public/index/changelog_stage4.json \\
        (--clone DIR | --src-dir DIR) --repo owner/name --ref main \\
        [--commit SHA --commit-date ISO --head SHA --head-date ISO --tree ID] [--exclude '_*'] [--force] [--prune-unknown]
        [--allow-mass-delete] [--allow-older] [--jobs N] [--status FILE] [--note TEXT]
    mirror_tool.py hash --dir DIR [--exclude '_*'] [--jobs N]      # print "<sha256>  <path>" for a directory

How a stage is synchronised
  1. What upstream has: `git ls-tree` of the path in a blob-less clone (ids only — nothing is downloaded yet),
     or the files of --src-dir.
  2. What the mirror has: every file is read once and hashed twice (git blob id + SHA-256).
  3. Nothing is touched until the plan is known to be safe: files that upstream does not have are deleted only when
     this tool mirrored them earlier (they are listed in the published SHA256SUMS). Anything else stops the run
     (--prune-unknown overrides), and so does a plan that would delete more than a quarter of the mirror
     (--allow-mass-delete overrides) or a source that is older than the recorded one (--allow-older overrides).
  4. Only blobs that are new or different are downloaded (one batched `git fetch` per few thousand files, the packs are
     dropped again as soon as their files are written) and written next to their final place, then renamed.
  5. The whole mirror is read again: every git blob id must equal upstream's. Only then are SHA256SUMS, the SOURCE
     json and the changelog written.
Folders whose name matches --exclude (default "_*": upstream's archives, repair backups, quarantine) are not mirrored.

Exit status: 0 = done (see --status for what changed), 1 = failed (nothing recorded), 2 = refused (unknown files / mass delete).
"""
import argparse
import datetime
import fnmatch
import hashlib
import json
import os
import shutil
import subprocess
import sys
import threading
import time
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import changelog as CL  # noqa: E402  (read_sums, diff, write_json, now_iso)

FETCH_CHUNK = 4000          # blobs per `git fetch`
MASS_DELETE_FRACTION = 0.25  # refuse to delete more than this share of the mirror in one run …
MASS_DELETE_MIN = 50         # … when it is more than this many files


class Refused(Exception):
    pass


class Failed(Exception):
    pass


def log(msg):
    print("[sync] %s" % msg, flush=True)


def git(clone, *args, **kw):
    return subprocess.run(["git", "-C", clone, "-c", "gc.auto=0", "-c", "maintenance.auto=false", *args], **kw)


def is_excluded(dir_parts, pat):
    return bool(pat) and any(fnmatch.fnmatchcase(p, pat) for p in dir_parts)


def safe_rel(rel):
    parts = rel.split("/")
    return bool(rel) and not rel.startswith("/") and all(p not in ("", ".", "..", ".git") for p in parts) and "\n" not in rel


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


# ------------------------------------------------------------------------------------------------ what upstream has
def upstream_from_clone(clone, path, pat):
    r = git(clone, "rev-parse", "HEAD:" + path, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    if r.returncode != 0:
        raise Failed("%s does not exist in the source repository" % path)
    tree = r.stdout.decode().strip()
    out = git(clone, "ls-tree", "-r", "-t", "-z", "HEAD:" + path, stdout=subprocess.PIPE, check=True).stdout
    up, top, skipped, odd = {}, {}, [], []
    for rec in out.split(b"\0"):
        if not rec:
            continue
        meta, _, name = rec.partition(b"\t")
        mode, typ, oid = meta.decode("ascii").split()
        rel = name.decode("utf-8", "surrogateescape")
        parts = rel.split("/")
        if typ == "tree":
            if is_excluded(parts, pat):
                if not is_excluded(parts[:-1], pat):
                    skipped.append(rel)
                continue
            if len(parts) == 1:
                top[rel] = oid
            continue
        if is_excluded(parts[:-1], pat):
            continue
        if len(parts) == 1:
            top[rel] = oid
        if typ != "blob" or mode == "120000":
            odd.append(rel)  # symlinks and submodules are not corpus files
            continue
        if not safe_rel(rel):
            raise Failed("refusing unsafe path from upstream: %r" % rel)
        up[rel] = (oid, mode == "100755")
    return tree, top, sorted(skipped), odd, up


def upstream_from_dir(src, pat, jobs):
    if not os.path.isdir(src):
        raise Failed("%s does not exist" % src)
    up, skipped = {}, set()
    for rel, (oid, _sha, _size, exe) in hash_tree(src, jobs).items():
        parts = rel.split("/")
        if is_excluded(parts[:-1], pat):
            for i, p in enumerate(parts[:-1]):
                if fnmatch.fnmatchcase(p, pat):
                    skipped.add("/".join(parts[:i + 1]))
                    break
            continue
        if oid == "symlink" or oid.startswith("un"):
            raise Failed("cannot read %s in the source directory" % rel)
        up[rel] = (oid, exe)
    return up, sorted(skipped)


# ------------------------------------------------------------------------------------------------ writing files
def _place(tmp, dest, exe):
    os.chmod(tmp, 0o755 if exe else 0o644)
    os.replace(tmp, dest)


def _dest(mirror, rel):
    dest = os.path.join(mirror, *rel.split("/"))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if os.path.isdir(dest) and not os.path.islink(dest):
        raise Failed("%s is a directory in the mirror but a file upstream" % rel)
    return dest


def write_from_clone(clone, mirror, todo, up, name):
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
            tmp = first + ".sync-tmp"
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
                shutil.copyfile(tmp, d + ".sync-tmp")
                _place(d + ".sync-tmp", d, up[rel][1])
            _place(tmp, first, up[paths[0]][1])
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
        log("%s: %d/%d files written (%.0f MB, %.0fs)" % (name, done, len(todo), nbytes / 1e6, time.time() - t0))
    return nbytes


def write_from_dir(src, mirror, todo, up, name):
    nbytes = 0
    for rel in todo:
        s = os.path.join(src, *rel.split("/"))
        d = _dest(mirror, rel)
        shutil.copyfile(s, d + ".sync-tmp")
        _place(d + ".sync-tmp", d, up[rel][1])
        nbytes += os.path.getsize(d)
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
        d = os.path.dirname(p)
        while d != root and d.startswith(root + os.sep):  # drop folders this deletion emptied, nothing else
            try:
                os.rmdir(d)
            except OSError:
                break
            d = os.path.dirname(d)


# ------------------------------------------------------------------------------------------------ records
def write_sums(path, sums):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", errors="surrogateescape", newline="\n") as f:
        for rel in sorted(sums, key=lambda r: r.encode("utf-8", "surrogateescape")):
            f.write("%s  %s\n" % (sums[rel], rel))
    os.replace(tmp, path)


def add_changelog(path, old, new, commit, commit_date, synced_at, samples=20):
    added, changed, removed = CL.diff(old, new)
    if not (added or changed or removed):
        return None
    entry = {"syncedAt": synced_at, "commit": commit, "commitDate": commit_date,
             "added": len(added), "changed": len(changed), "removed": len(removed), "total": len(new),
             "samples": {"added": added[:samples], "changed": changed[:samples], "removed": removed[:samples]}}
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


# ------------------------------------------------------------------------------------------------ one stage
def cmd_stage(a):
    name, pat, mirror = a.name, a.exclude, os.path.abspath(a.mirror)
    rec = load_json(a.source_json)
    had_record = bool(rec)
    status = {"name": name, "changed": False, "added": 0, "updated": 0, "removed": 0, "total": 0, "upToDate": False}
    tree, top, skipped, odd = a.tree, {}, [], []
    old_t, new_t = parse_time(rec.get("commitDate")), parse_time(a.commit_date or a.head_date)
    if old_t and new_t and new_t < old_t and not a.allow_older:
        raise Refused("%s: the source (%s, %s) is OLDER than what the mirror records (%s, %s). Syncing would roll the mirror "
                      "back; re-run with ALLOW_OLDER=1 if that is intended." % (name, (a.commit or a.head)[:12], a.commit_date or a.head_date,
                                                                               str(rec.get("commit"))[:12], rec.get("commitDate")))

    if a.clone:
        tree, top, skipped, odd, up = upstream_from_clone(a.clone, a.path, pat)
        same_tree = bool(tree) and rec.get("tree") == tree
        same_tops = bool(top) and rec.get("trees") == top
        if not a.force and (same_tree or same_tops) and os.path.isfile(a.sums):
            # the tree ids of the path are exactly what was mirrored last time: nothing to compare, nothing to download
            log("%s: up to date (%s tree unchanged)" % (name, a.path))
            # remember the commit/head that was checked, so that the cheap checks pass next time
            fresh = {"head": a.head, "headDate": a.head_date, "tree": tree}
            if a.commit:
                fresh.update({"commit": a.commit, "commitDate": a.commit_date})
            if any(v and rec.get(k) != v for k, v in fresh.items()):
                rec.update({k: v for k, v in fresh.items() if v})
                rec["trees"] = top
                rec["checkedAt"] = CL.now_iso()
                CL.write_json(a.source_json, rec, indent=2)
            status.update(upToDate=True, total=len(up))
            return status
        algo = "sha256" if up and len(next(iter(up.values()))[0]) == 64 else "sha1"
    else:
        up, skipped = upstream_from_dir(a.src_dir, pat, a.jobs)
        algo = "sha1"
    if odd:
        log("%s: ignoring %d symlink/submodule entr%s upstream (e.g. %s)" % (name, len(odd), "y" if len(odd) == 1 else "ies", odd[0]))
    if not up:
        raise Failed("%s: the source tree is empty — refusing to wipe the mirror" % name)

    t0 = time.time()
    cur = hash_tree(mirror, a.jobs, algo)
    log("%s: %d files upstream, %d in the mirror (hashed in %.0fs)" % (name, len(up), len(cur), time.time() - t0))
    todo_add = sorted(r for r in up if r not in cur)
    todo_upd = sorted(r for r in up if r in cur and cur[r][0] != up[r][0])
    todo_del = sorted(r for r in cur if r not in up)  # includes anything inside excluded folders of the mirror

    # ---- safety first: nothing has been touched yet
    if todo_del:
        known = CL.read_sums(a.sums) if os.path.isfile(a.sums) else {}
        foreign = [r for r in todo_del if r not in known]
        if foreign and not a.prune_unknown:
            for r in foreign[:20]:
                print("  unknown file: %s" % r, file=sys.stderr)
            raise Refused("%s: %d file(s) inside %s are neither upstream nor previously mirrored. Move them out of the mirror, "
                          "or re-run with PRUNE_UNKNOWN=1 to delete them." % (name, len(foreign), a.mirror))
        if len(todo_del) > MASS_DELETE_MIN and len(todo_del) > MASS_DELETE_FRACTION * len(cur) and not a.allow_mass_delete:
            raise Refused("%s: this sync would delete %d of %d mirrored files. If upstream really dropped them, re-run with "
                          "ALLOW_MASS_DELETE=1 (is SOURCE_REF/SOURCE_DIR the right source?)." % (name, len(todo_del), len(cur)))
    log("%s: %d to add, %d to update, %d to delete" % (name, len(todo_add), len(todo_upd), len(todo_del)))

    # ---- copy what differs, delete what vanished
    todo = todo_add + todo_upd
    if todo:
        os.makedirs(mirror, exist_ok=True)
        if a.clone:
            # content the mirror already holds under another name (upstream renamed or moved files) is not downloaded again
            have = {}
            for r, v in cur.items():
                have.setdefault(v[0], r)
            moved = [r for r in todo if up[r][0] in have]
            staged = []
            for r in moved:  # read every source before any file is replaced
                d = _dest(mirror, r)
                shutil.copyfile(os.path.join(mirror, *have[up[r][0]].split("/")), d + ".sync-tmp")
                staged.append((d, up[r][1]))
            for d, exe in staged:
                _place(d + ".sync-tmp", d, exe)
            if moved:
                log("%s: %d file(s) copied inside the mirror (same content as an existing file)" % (name, len(moved)))
            fetch = [r for r in todo if up[r][0] not in have]
            if fetch:
                write_from_clone(a.clone, mirror, fetch, up, name)
        else:
            write_from_dir(a.src_dir, mirror, todo, up, name)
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
    commit = a.commit or a.head or "local"
    commit_date = a.commit_date or a.head_date or CL.now_iso()
    log("%s: verified — %d files (%.0f MB) byte-identical to %s@%s" % (name, len(cur), total_bytes / 1e6, a.repo, commit[:12]))

    # ---- records: checksums, provenance, changelog
    synced_at = CL.now_iso()
    new_sums = {r: v[1] for r, v in cur.items()}
    old_sums = CL.read_sums(a.sums) if (had_record and os.path.isfile(a.sums)) else {}  # no record yet = first sync: all "added"
    write_sums(a.sums, new_sums)
    obj = {"repo": a.repo, "ref": a.ref, "commit": commit, "commitDate": commit_date, "path": a.path, "syncedAt": synced_at}
    for k, v in (("head", a.head), ("headDate", a.head_date), ("tree", tree)):
        if v:
            obj[k] = v
    if top:
        obj["trees"] = top
    obj.update({"files": len(cur), "bytes": total_bytes, "excluded": skipped, "verified": True})
    note = a.note or rec.get("note")
    if note:
        obj["note"] = note
    CL.write_json(a.source_json, obj, indent=2)
    entry = add_changelog(a.changelog, old_sums, new_sums, commit, commit_date, synced_at) if a.changelog else None
    if entry:
        log("%s: changelog +%d added, %d changed, %d removed" % (name, entry["added"], entry["changed"], entry["removed"]))
    status.update(changed=bool(todo or todo_del), added=len(todo_add), updated=len(todo_upd), removed=len(todo_del), total=len(cur))
    return status


def cmd_hash(a):
    for rel, v in sorted(hash_tree(a.dir, a.jobs).items(), key=lambda kv: kv[0].encode("utf-8", "surrogateescape")):
        if not is_excluded(rel.split("/")[:-1], a.exclude):
            print("%s  %s" % (v[1], rel))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("stage")
    for flag in ("--name", "--path", "--mirror", "--source-json", "--sums", "--repo", "--ref"):
        p.add_argument(flag, required=True)
    for flag in ("--clone", "--src-dir", "--changelog", "--commit", "--commit-date", "--head", "--head-date", "--tree", "--status",
                 "--note"):
        p.add_argument(flag, default="")
    p.add_argument("--exclude", default="_*")
    p.add_argument("--jobs", type=int, default=min(8, os.cpu_count() or 2))
    p.add_argument("--force", action="store_true")
    p.add_argument("--prune-unknown", action="store_true")
    p.add_argument("--allow-mass-delete", action="store_true")
    p.add_argument("--allow-older", action="store_true")
    p = sub.add_parser("hash")
    p.add_argument("--dir", required=True)
    p.add_argument("--exclude", default="_*")
    p.add_argument("--jobs", type=int, default=min(8, os.cpu_count() or 2))
    a = ap.parse_args()
    if a.cmd == "hash":
        return cmd_hash(a)
    if bool(a.clone) == bool(a.src_dir):
        ap.error("give exactly one of --clone and --src-dir")
    try:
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
