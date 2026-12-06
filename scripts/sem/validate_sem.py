#!/usr/bin/env python3
"""Search by meaning — check a set of generated files (public/index/sem by default). Exit 1 when anything is wrong.

    python3 scripts/sem/validate_sem.py [--dir D] [--current]

Checks: every file of the manifest is there with its size and SHA-256 (and nothing else is); the counts agree across
files; shapes of every binary; words.txt (one line per stem, each word once, a–z only); vectors (units without a meaning
vector have a zero row, the others not); postings (stems in their file, unit indices rising and in range, impacts ≥ 1,
finite scales, the dropped stems absent, the total); neighbours (in range, never the unit itself, only units that may be
shown, scores falling, never a near-identical text, at most one from the unit's own work — the two files of one
recording are one work —, files ≤ 160 kB); the rail files (rail/**: exactly the files, and in each exactly the passages,
that the neighbour files, labels.json and leads.json give when the rule of the reading page is applied — every work
is built again and compared; their number, weight and checksum as the manifest says); the map and its regions (60–150
regions, sizes add up); and every unit resolves to its stage 3 file (the file exists; a talk segment is in its file; a
book chunk lies inside its chapter and its first words in leads.json are the chunk's), a talk segment that holds no
transcript has no neighbours and is nobody's neighbour, so has a prose section that holds only a heading (a title
page; when the manifest states min_book), and a letter file that is a compilation is nobody's neighbour (all read from
the mirror again). --current also requires the manifest's stage 3 identity to be that of the mirror on
disk (public/index/SHA256SUMS.txt), i.e. that the files belong to this mirror.
Standard library only (no numpy), so it runs anywhere.
"""
import argparse
import hashlib
import json
from itertools import accumulate
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_sem as B  # noqa: E402  (no third-party imports at module level)


def units_from_labels(L):
    """[(kind, row, part)] in unit order, decoded from labels.json (twin of src/features/sem/core.ts)."""
    out = [(0, i, 0) for i in range(len(L["verse"]["ids"]))]
    for row, t in enumerate(L["talk"]):
        segs = t[6] if isinstance(t[6], list) else list(range(1, t[6] + 1))
        out.extend((1, row, s) for s in segs)
    out.extend((2, i, 0) for i in range(len(L["letter"])))
    for row, b in enumerate(L["book"]["rows"]):
        o = b[4]
        out.extend((3, row, (o[j], o[j + 1])) for j in range(0, len(o), 2))
    return out


def varints(buf, p, n):
    out, v, shift = [], 0, 0
    while len(out) < n:
        if p >= len(buf):
            raise ValueError("truncated")
        c = buf[p]
        p += 1
        v |= (c & 0x7F) << shift
        if c & 0x80:
            shift += 7
        else:
            out.append(v)
            v, shift = 0, 0
    return out, p


def validate(d, mirror=B.MIRROR, current=False, deep=True):
    E = []
    err = E.append
    try:
        man = B.read_json(os.path.join(d, "manifest.json"))
    except (OSError, ValueError) as e:
        return ["manifest.json: %s" % e]
    if man.get("format") != B.FORMAT:
        err("format %r, expected %d" % (man.get("format"), B.FORMAT))
    if current and man.get("stage3") != B.stage3_id():
        err("built from stage 3 %s, the mirror on disk is %s" % (man.get("stage3"), B.stage3_id()))
    files = man.get("files") or {}
    on_disk = set()
    for dp, _, fs in os.walk(d):
        for fn in fs:
            on_disk.add(os.path.relpath(os.path.join(dp, fn), d).replace(os.sep, "/"))
    rail_disk = sorted(r for r in on_disk if r.startswith("rail/"))       # checked further down, against man["rail"]
    for rel in sorted(on_disk - set(files) - {"manifest.json"} - set(rail_disk)):
        err("not in the manifest: %s" % rel)
    if rail_disk and not man.get("rail"):
        err("rail files on disk (%d) but the manifest knows none" % len(rail_disk))
    for rel, f in files.items():
        p = os.path.join(d, rel)
        if not os.path.isfile(p):
            err("missing: %s" % rel)
            continue
        if os.path.getsize(p) != f["bytes"]:
            err("%s: %d bytes, manifest says %d" % (rel, os.path.getsize(p), f["bytes"]))
        h = hashlib.sha256()
        with open(p, "rb") as fh:
            h.update(fh.read())
        if h.hexdigest() != f["sha256"]:
            err("%s: SHA-256 differs from the manifest" % rel)
    if E:
        return E

    def blob(rel):
        with open(os.path.join(d, rel), "rb") as f:
            return f.read()
    c = man["counts"]
    N, D = c["units"], man["dims"]
    if sum(c[k] for k in B.KINDS) != N:
        err("counts per kind do not add up to %d" % N)
    lo = 0
    for k in B.KINDS:
        if man["ranges"][k] != [lo, lo + c[k]]:
            err("range of %s is %s" % (k, man["ranges"][k]))
        lo += c[k]
    if N > 65535:
        err("more than 65535 units: neighbour indices are 16-bit")

    # ---- words.txt
    lines = blob("words.txt").decode("ascii").split("\n")
    seen, dense, total = set(), 0, 0
    okw = re.compile(r"^[a-z]{2,}$")
    for i, line in enumerate(lines):
        a, bar, b = line.partition("|")
        ws_a = a.split(" ") if a else []
        ws_b = b.split(" ") if b else []
        if not ws_a and not ws_b:
            err("words.txt line %d is empty" % (i + 1))
        for w in ws_a + ws_b:
            if not okw.match(w):
                err("words.txt line %d: bad word %r" % (i + 1, w))
            if w in seen:
                err("words.txt: %r twice" % w)
            seen.add(w)
        dense += len(ws_a)
        total += len(ws_a) + len(ws_b)
    if len(lines) != c["stems"]:
        err("words.txt has %d lines, %d stems expected" % (len(lines), c["stems"]))
    if total != c["words"] or dense != c["dense_words"]:
        err("words.txt: %d words (%d with a vector), manifest %d (%d)" % (total, dense, c["words"], c["dense_words"]))
    # ---- vectors
    wv = blob("wvec.bin")
    if len(wv) != dense * (4 + D):
        err("wvec.bin: %d bytes, %d expected" % (len(wv), dense * (4 + D)))
    else:
        sc = struct.unpack("<%df" % dense, wv[:4 * dense])
        if not all(0 < s < 1e3 for s in sc):
            err("wvec.bin: a scale is not positive and finite")
    bits = man["model"]["dense"]["unit_bits"]
    uv = blob("uvec.bin")
    row = D // 2 if bits == 4 else D
    if len(uv) != N * row:
        err("uvec.bin: %d bytes, %d expected" % (len(uv), N * row))
    meta = blob("umeta.bin")
    if len(meta) != 2 * N:
        err("umeta.bin: %d bytes, %d expected" % (len(meta), 2 * N))
    if E:
        return E
    flags = meta[N:]
    zero = bytes([0x88] * row) if bits == 4 else bytes(row)
    n_vec = n_ok = 0
    for i in range(N):
        f = flags[i]
        r = uv[i * row:(i + 1) * row]
        if f & ~7:
            err("unit %d: unknown flag bits %d" % (i, f))
        if f & 4 and (not f & 1 or f & 2):
            err("unit %d: shown as a neighbour without a vector, or a duplicate" % i)
        if (f & 1) != (r != zero):
            err("unit %d: vector %s but flag %d" % (i, "zero" if r == zero else "set", f))
        n_vec += f & 1
        n_ok += (f >> 2) & 1
        if len(E) > 20:
            return E
    if n_vec != c["with_vector"] or n_ok != c["neighbour_sources"]:
        err("units with a vector %d / shown as neighbours %d; manifest %d / %d" % (n_vec, n_ok, c["with_vector"], c["neighbour_sources"]))
    # ---- labels → units, works
    L = B.read_json(os.path.join(d, "labels.json"))
    U = units_from_labels(L)
    if len(U) != N:
        err("labels.json describes %d units, %d expected" % (len(U), N))
        return E
    for k, name in enumerate(B.KINDS):
        lo, hi = man["ranges"][name]
        if any(U[i][0] != k for i in range(lo, hi)):
            err("labels.json: units of %s are out of order" % name)
    base = [0, len(L["verse"]["ids"]), len(L["verse"]["ids"]) + len(L["talk"]),
            len(L["verse"]["ids"]) + len(L["talk"]) + len(L["letter"])]
    work = B.label_works(L, B.label_units(L))                  # the talk (recording) / letter / prose chapter / verse chapter
    kind_of = [k for k, _, _ in U]
    rows = [None] * N                                           # per unit: its neighbours [(unit, score)] in file order
    # ---- postings
    S = man["model"]["lexical"]["shards"]
    dropped = set(man["model"]["lexical"]["dropped_ids"])
    n_post, stems_seen = 0, set()
    has_post = bytearray(N)                                     # units with at least one stem that counts
    for k in range(S):
        buf = blob("post/%03d.bin" % k)
        n = struct.unpack_from("<I", buf, 0)[0]
        base_p = 4 + 16 * n
        for j in range(n):
            sid, off, cnt, scale = struct.unpack_from("<IIIf", buf, 4 + 16 * j)
            if sid % S != k or sid >= len(lines):
                err("post/%03d.bin: stem %d does not belong here" % (k, sid))
            if not (0 < scale < 1e3):
                err("post/%03d.bin: stem %d scale %r" % (k, sid, scale))
            stems_seen.add(sid)
            if deep:
                try:
                    gaps, p = varints(buf, base_p + off, cnt)
                except ValueError:
                    err("post/%03d.bin: stem %d truncated" % (k, sid))
                    continue
                if any(g <= 0 for g in gaps[1:]) or sum(gaps) >= N:
                    err("post/%03d.bin: stem %d unit indices not rising or out of range" % (k, sid))
                    continue
                for x in accumulate(gaps):
                    has_post[x] = 1
                imp = buf[p:p + cnt]
                if len(imp) != cnt or min(imp) < 1:
                    err("post/%03d.bin: stem %d impacts" % (k, sid))
            n_post += cnt
    if n_post != c["postings"]:
        err("postings: %d, manifest %d" % (n_post, c["postings"]))
    if len(dropped) != c["dropped_stems"] or dropped & stems_seen:
        err("dropped stems: %d listed, %d counted, %d with postings" % (len(dropped), c["dropped_stems"], len(dropped & stems_seen)))
    # ---- neighbours
    NBm = man["model"]["neighbours"]
    K, X, Wd = NBm["k"], NBm["extra"], NBm["width"]
    twin = int(NBm["twin"] * 255)
    xmin = int(NBm["extra_min"] * 255)
    same_max = NBm["same_work"]
    shards = NBm["shards"]
    if Wd != K + X * (len(B.KINDS) - 1):
        err("neighbour width %d, expected %d" % (Wd, K + X * (len(B.KINDS) - 1)))
    if shards[0][0] != 0 or shards[-1][1] != N or any(a[1] != b[0] for a, b in zip(shards, shards[1:])):
        err("neighbour files do not cover the units in order")
    for s, (lo, hi) in enumerate(shards):
        if lo and work[lo] == work[lo - 1]:
            err("nb/%02d.bin starts inside a work" % s)
        raw = blob("nb/%02d.bin" % s)
        if len(raw) != (hi - lo) * Wd * 3:
            err("nb/%02d.bin: %d bytes, %d expected" % (s, len(raw), (hi - lo) * Wd * 3))
            continue
        if len(raw) > 160000:
            err("nb/%02d.bin: %d bytes (over 160 kB)" % (s, len(raw)))
        idx = struct.unpack("<%dH" % ((hi - lo) * Wd), raw[:2 * (hi - lo) * Wd])
        sc = raw[2 * (hi - lo) * Wd:]
        for u in range(lo, hi):
            r = idx[(u - lo) * Wd:(u - lo + 1) * Wd]
            q = sc[(u - lo) * Wd:(u - lo + 1) * Wd]
            rows[u] = [(j, s_) for j, s_ in zip(r, q) if j != 65535]
            others = [k for k in range(len(B.KINDS)) if k != kind_of[u]]
            for x, k in enumerate(others):                     # the best of each other collection
                last = 256
                for j, s_ in zip(r[K + X * x:K + X * (x + 1)], q[K + X * x:K + X * (x + 1)]):
                    if j == 65535:
                        last = -1
                        continue
                    if last < 0 or j >= N or kind_of[j] != k or not flags[j] & 4 or s_ > last or s_ > twin or s_ < xmin:
                        err("unit %d: extra neighbour %d (collection %s) breaks a rule" % (u, j, B.KINDS[k]))
                    last = s_
            r, q = r[:K], q[:K]
            same, last, pad = 0, 256, False
            for j, s_ in zip(r, q):
                if j == 65535:
                    pad = True
                    if s_:
                        err("unit %d: score on an empty neighbour slot" % u)
                    continue
                if pad:
                    err("unit %d: neighbour after an empty slot" % u)
                if j >= N or j == u:
                    err("unit %d: neighbour %d out of range or itself" % (u, j))
                    continue
                if not flags[j] & 4:
                    err("unit %d: neighbour %d may not be shown" % (u, j))
                if s_ > last:
                    err("unit %d: neighbour scores not falling" % u)
                if s_ > twin:
                    err("unit %d: neighbour %d is a near-identical text (%d)" % (u, j, s_))
                last = s_
                if work[j] == work[u]:
                    same += 1
            if same > same_max:
                err("unit %d: %d neighbours from its own work" % (u, same))
            if len(E) > 40:
                return E
    # ---- rail/**: every rail built again from the neighbour files, labels.json and leads.json
    rail = man.get("rail")
    leads = None
    if rail:
        try:
            ld = B.read_json(os.path.join(d, "leads.json"))
            leads = ld["lead"]
            if ld.get("first") != man["ranges"]["book"][0] or len(leads) != c["book"] or not all(isinstance(x, str) and x for x in leads):
                err("leads.json: not one line of first words per book passage")
                leads = None
        except (OSError, ValueError, KeyError) as e:
            err("leads.json: %s" % e)
    if rail and leads is not None and all(r is not None for r in rows):
        want = B.rails(L, B.label_units(L), lambda i: rows[i], leads)
        names = sorted("rail/%s.json" % n for n in want)
        if names != rail_disk:
            miss, extra = sorted(set(names) - set(rail_disk)), sorted(set(rail_disk) - set(names))
            err("rail files: %d missing (%s), %d that should not be there (%s)" % (len(miss), ", ".join(miss[:3]), len(extra), ", ".join(extra[:3])))
        else:
            h, total, largest = hashlib.sha256(), 0, 0
            for rel in names:
                raw = blob(rel)
                total += len(raw)
                largest = max(largest, len(raw))
                h.update(("%s %s\n" % (rel, hashlib.sha256(raw).hexdigest())).encode())
                if not re.match(r"^rail/[vtlb]/[A-Za-z0-9_-]+\.json$", rel):
                    err("%s: a name the browser cannot build" % rel)
                try:
                    got = json.loads(raw.decode("utf-8"))
                except ValueError:
                    got = None
                if got != want[rel[5:-5]]:
                    err("%s: not what the neighbour files and labels give" % rel)
                if len(raw) > 200000:
                    err("%s: %d bytes (over 200 kB)" % (rel, len(raw)))
                if len(E) > 40:
                    return E
            if (h.hexdigest(), total, len(names), largest) != (rail.get("sha256"), rail.get("bytes"), rail.get("files"), rail.get("largest")):
                err("rail files: checksum, weight or number differ from the manifest")
            n_works = sum(len(f["r"]) for f in want.values())
            if n_works != rail.get("works") or n_works != c.get("rail_works") or len(names) != c.get("rail_files"):
                err("rail: %d works in %d files; manifest %s / %s" % (n_works, len(names), rail.get("works"), c.get("rail_files")))
            if any(len(r) > 2 * rail["limit"] or len(r) % 2 for f in want.values() for r in f["r"].values()):
                err("rail: a work with more passages than the limit")
    # ---- map, regions
    mp = blob("map.bin")
    cl = blob("cluster.bin")
    R = B.read_json(os.path.join(d, "clusters.json"))
    kk = R["k"]
    if len(mp) != 4 * N or len(cl) != N:
        err("map.bin / cluster.bin sizes")
    else:
        xy = struct.unpack("<%dH" % (2 * N), mp)
        on = 0
        for i in range(N):
            x, y = xy[2 * i], xy[2 * i + 1]
            if flags[i] & 4:
                on += 1
                if x == 65535 or y == 65535 or cl[i] >= kk:
                    err("unit %d: on the map without a place or region" % i)
            elif x != 65535 or y != 65535 or cl[i] != 255:
                err("unit %d: placed on the map but not shown" % i)
        if on != c["on_map"]:
            err("on the map: %d, manifest %d" % (on, c["on_map"]))
    if not 60 <= kk <= 150 or len(R["clusters"]) != kk:
        err("clusters.json: %d regions" % kk)
    if sum(r["size"] for r in R["clusters"]) != c["on_map"]:
        err("clusters.json: sizes do not add up to the units on the map")
    for r in R["clusters"]:
        if not r["label"] or not r["terms"] or r["dominant"] not in B.KINDS:
            err("clusters.json: region %d has no label / terms / collection" % r["id"])
    # ---- every unit resolves to its stage 3 file
    if deep:
        apart, thin = set(), set()
        unit_at = {(row, part): i for i, (k, row, part) in enumerate(U) if k == 1}
        min_spoken, min_talk = NBm.get("min_spoken"), NBm.get("min_talk")
        for i, (k, row, part) in enumerate(U):
            if k == 0:
                vid = L["verse"]["ids"][row]
                p = os.path.join(mirror, "verses", vid.split("_")[0], vid + ".json")
                if not os.path.isfile(p):
                    err("verse %s: no stage 3 file" % vid)
            elif k == 2:
                lid = L["letter"][row][0]
                try:
                    sub = B.read_json(os.path.join(mirror, "letters", lid + ".json")).get("source_subtype") or ""
                except (OSError, ValueError):
                    err("letter %s: no stage 3 file" % lid)
                    continue
                if sub in (NBm.get("not_target") or []):
                    apart.add(i)
        for row, t in enumerate(L["talk"]):
            p = os.path.join(mirror, "lectures", t[1] + "_v2", t[0] + ".json")
            try:
                segs = {int(s["segment_index"]): s for s in B.read_json(p).get("segments") or []}
            except (OSError, ValueError):
                err("talk %s: no stage 3 file" % t[0])
                continue
            want = t[6] if isinstance(t[6], list) else list(range(1, t[6] + 1))
            if not set(want) <= set(segs):
                err("talk %s: segments %s not in its file" % (t[0], sorted(set(want) - set(segs))[:5]))
                continue
            if min_spoken is None or min_talk is None:
                continue
            spoken = []                                        # what was transcribed, counted again from the mirror
            for s in want:
                text = segs[s].get("normalized_text")
                spoken.append(B.spoken_tokens(text if text is not None else segs[s].get("text") or "", min_talk))
            for s, n in zip(want, spoken):
                if n < min_spoken or sum(spoken) < min_talk:
                    thin.add(unit_at[(row, s)])
                    if rows[unit_at[(row, s)]]:
                        err("talk %s part %d holds no transcript but has neighbours" % (t[0], s))
        if min_spoken is not None:
            if (len(thin), len(apart)) != (c.get("thin_units"), c.get("not_target_units")):
                err("segments without transcript %d / compilation letters %d; manifest %s / %s" % (
                    len(thin), len(apart), c.get("thin_units"), c.get("not_target_units")))
        # prose chapters: every chunk inside its chapter; its first words (leads.json) are the chunk's own; a section
        # that holds only a heading (fewer than min_book tokens in all) has no neighbours and is nobody's neighbour
        min_book, heading = NBm.get("min_book"), set()
        book_units = {}
        for i, (k, row, _) in enumerate(U):
            if k == 3:
                book_units.setdefault(row, []).append(i)
        book0 = man["ranges"]["book"][0]
        for row, b in enumerate(L["book"]["rows"]):
            p = os.path.join(mirror, "other_texts", b[1], b[0] + ".json")
            try:
                full = B.chapter_text(B.read_json(p))
            except (OSError, ValueError):
                err("book chapter %s: no stage 3 file" % b[0])
                continue
            n16 = B.u16len(full)
            o = b[4]
            if any(not (0 <= o[j] < o[j + 1] <= n16) for j in range(0, len(o), 2)):
                err("book chapter %s: a chunk outside the chapter text" % b[0])
                continue
            u16 = full.encode("utf-16-le")
            texts = [u16[2 * o[j]:2 * o[j + 1]].decode("utf-16-le", "replace") for j in range(0, len(o), 2)]
            for i, t in zip(book_units.get(row, []), texts):
                if leads is not None and leads[i - book0] != B.lead_of(t):
                    err("leads.json: the first words of %s passage %d are not the passage's" % (b[0], i - book_units[row][0] + 1))
            if min_book is not None and sum(len(B.words(t)) for t in texts) < min_book:
                for i in book_units.get(row, []):
                    heading.add(i)
                    if rows[i]:
                        err("book section %s holds only a heading but has neighbours" % b[0])
        if min_book is not None and len(heading) != c.get("heading_units"):
            err("passages of sections that hold only a heading: %d; manifest %s" % (len(heading), c.get("heading_units")))
        if min_spoken is not None:
            for i in range(N):                                 # who may be shown as a neighbour: the whole rule, again
                may = bool(flags[i] & 1 and not flags[i] & 2 and has_post[i] and i not in thin and i not in apart and i not in heading)
                if may != bool(flags[i] & 4):
                    err("unit %d (%s): %s be shown as a neighbour, the flag says otherwise" % (
                        i, B.KINDS[kind_of[i]], "may" if may else "may not"))
                    if len(E) > 40:
                        return E
    return E


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dir", default=os.path.join(B.INDEX, "sem"))
    ap.add_argument("--current", action="store_true")
    a = ap.parse_args()
    errors = validate(a.dir, current=a.current)
    for e in errors:
        print("INVALID:", e)
    if errors:
        return 1
    man = B.read_json(os.path.join(a.dir, "manifest.json"))
    print("ok: %s — %d units, %d files%s, stage 3 %s%s" % (
        a.dir, man["counts"]["units"], len(man["files"]) + 1,
        " and %d rail files for %d works" % (man["rail"]["files"], man["rail"]["works"]) if man.get("rail") else "",
        man["stage3"], " (the mirror on disk)" if a.current else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
