#!/usr/bin/env python3
"""Build the songbook indexes into public/index/songs/ from the untouched mirror
(public/corpus/stage3/songs/SONG_*.json, schema kcke_song_extraction_ready_v1.0).

    python3 scripts/build_songs.py

Pure standard library, standalone and idempotent: the same input always produces byte-identical
output, stale shards are removed, and nothing outside <INDEX_DIR>/songs/ is ever written.
The mirror is only ever READ.

Environment (same conventions as build_index.py):
    MIRROR_DIR   stage-3 mirror            (default public/corpus/stage3)
    INDEX_DIR    generated index root      (default public/index)
    SONGS_DIR    read the song files from here instead of <MIRROR_DIR>/songs

Files written (contract mirrored in src/features/songs/lib.ts):
    index.json            { total, stanzas, words, songs: [SongStub] }  sorted by folded title
        SongStub = { id, t, th, a, aid, books, n, wc, first, moods, raga, dup }
                   + optional: att (attribution marked "(attributed)"), sub (subtitle),
                     aka (alternative names), x ("link" | "dup" | "none": text not in this file)
    authors.json          [{ id, name, nameHi?, songs, books, family, code, attributed }]  ("UNKNOWN" = no author named)
    books.json            [{ id, title, songs: [[songNumber|null, songId], ...] in book order,
                             chapters: [title], ch: [chapter index per song, -1 = none] }]
    moods.json            [{ id, name, nameHi, songs }]            (ids are what SongStub.moods holds)
    ragas.json            [{ name, songs }]                         (names are what SongStub.raga holds)
    canon.json            { unitId as written in stanza_index.canonical_links -> canonical verse id | null }
    firstlines/{l}.json   sorted [firstLine, songId]; l = first a-z character of the diacritic-folded
                          line (leading punctuation skipped), "_" when it has none
"""
import json
import os
import re
import sys
import unicodedata
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MIRROR = os.environ.get("MIRROR_DIR") or os.path.join(ROOT, "public", "corpus", "stage3")
SONGS = os.environ.get("SONGS_DIR") or os.path.join(MIRROR, "songs")
OUT = os.path.join(os.environ.get("INDEX_DIR") or os.path.join(ROOT, "public", "index"), "songs")
MAX_BYTES = 3 * 1024 * 1024
UNKNOWN = "UNKNOWN"

_COMB = re.compile("[̀-ͯ]")
_WS = re.compile(r"\s+")
_DEVA = re.compile("[ऀ-ॿ]")
HDR = re.compile(r"^Stanza (\d+)(?:\s+—\s+\[(.*)\])?\s*$", re.M)
LABEL = re.compile(r"^(Lyric|Word for word|Translation|Extended translation|Note)(?:\s*\(([^)\n]*)\))?:[ \t]*(.*)$")
RAGA = re.compile(r"r[aā]ga|r[aā]gi[nṇ][iī]", re.I)


def fold(s):
    """Same as fold() in src/lib/refs.ts: NFD, strip combining marks, lowercase."""
    return _COMB.sub("", unicodedata.normalize("NFD", s)).lower()


def squash(s):
    return _WS.sub(" ", s or "").strip()


def unescape(s):
    """The source escapes markdown punctuation (\\| \\* \\`)."""
    return re.sub(r"\\(.)", r"\1", s)


def sort_key(s):
    """Folded, leading punctuation skipped — so "(kiba) jaya ..." files under k."""
    return re.sub(r"^[^a-z0-9]+", "", fold(s)) or fold(s)


def letter_of(s):
    m = re.search(r"[a-z]", fold(s))
    return m.group(0) if m else "_"


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", fold(s)).strip("-")


def split_bilingual(s):
    """"Name · देवनागरी (attributed)" -> (name, nameHi | None, attributed)."""
    s = squash(s)
    att = bool(re.search(r"\(attributed\)\s*$", s, re.I))
    s = re.sub(r"\s*\(attributed\)\s*$", "", s, flags=re.I)
    parts = [p.strip() for p in s.split(" · ")]
    latin = [p for p in parts if not _DEVA.search(p)]
    deva = [p for p in parts if _DEVA.search(p)]
    return (" · ".join(latin) or s), (" · ".join(deva) or None), att


def first_lyric_line(text):
    """First sung line of the first stanza that has a lyric (labels such as "(First Refrain)" skipped)."""
    in_lyric = False
    for raw in text.split("\n"):
        line = raw.strip()
        if HDR.match(line):
            in_lyric = False
            continue
        m = LABEL.match(line)
        if m:
            in_lyric = m.group(1) == "Lyric"
            line = m.group(3).strip()
            if not in_lyric:
                continue
        if in_lyric and line and not re.match(r"^\((?:first |second |third )?refrain\)$", line, re.I):
            return squash(unescape(line))
    return None


# --------------------------------------------------------------------------- canonical verse links
def load_verse_stems():
    """prefix ("BG_10_", "SB_08_17_", "CC_ADI_01_", "ISO_") -> sorted [(verse number, stem)] of the mirror."""
    by_prefix = defaultdict(list)
    vdir = os.path.join(MIRROR, "verses")
    if not os.path.isdir(vdir):
        return by_prefix
    for book in sorted(os.listdir(vdir)):
        bdir = os.path.join(vdir, book)
        if not os.path.isdir(bdir):
            continue
        for f in os.listdir(bdir):
            m = re.match(r"^(.*_)(\d+)\.json$", f)
            if m:
                by_prefix[m.group(1)].append((int(m.group(2)), f[:-5]))
    for v in by_prefix.values():
        v.sort()
    return by_prefix


def resolve_unit(unit, stems):
    """Link ids are verse file stems ("SB_8_17_008"); a range ("BG_10_04_05") or a verse inside a
    range resolves to the file that holds it. Returns None when the mirror has no such verse."""
    p = unit.split("_")
    try:
        if p[0] == "BG":
            head, nums, v = ["BG"], [p[1]], int(p[2])
        elif p[0] == "SB":
            head, nums, v = ["SB"], [p[1], p[2]], int(p[3])
        elif p[0] == "CC":
            head, nums, v = ["CC", p[1]], [p[2]], int(p[3])
        elif p[0] in ("ISO", "NOI"):
            head, nums, v = [p[0]], [], int(p[1])
        else:
            return None
        nums = [int(n) for n in nums]
    except (IndexError, ValueError):
        return None
    if not stems:                      # no verse mirror at hand: trust the id as written
        return unit
    prefixes = [head]
    for n in nums:                     # the mirror writes "BG_1_", "SB_8_17_", "CC_ADI_01_": try both spellings
        prefixes = [pre + [fmt % n] for pre in prefixes for fmt in ("%d", "%02d")]
    for pre in prefixes:
        have = stems.get("_".join(pre) + "_")
        if not have:
            continue
        best = None
        for n, stem in have:           # a file may cover a range: take the last one starting at or before v
            if n <= v:
                best = stem
            else:
                break
        if best:
            return best
    return None


def verse_first_line(vid):
    try:
        with open(os.path.join(MIRROR, "verses", vid.split("_")[0], vid + ".json"), encoding="utf-8") as fh:
            d = json.load(fh)
    except (OSError, ValueError):
        return None
    for ln in (d.get("verse_text_iast") or d.get("verse_text") or "").split("\n"):
        if ln.strip():
            return squash(ln)
    return None


# --------------------------------------------------------------------------- output
def dump(rel, obj, written):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    try:
        with open(path, "rb") as fh:
            same = fh.read() == data
    except OSError:
        same = False
    if not same:
        tmp = path + ".tmp"
        with open(tmp, "wb") as fh:
            fh.write(data)
        os.replace(tmp, path)
    written[rel] = len(data)


def main():
    if not os.path.isdir(SONGS):
        print("[songs] no song collection at %s — nothing to build (existing output left alone)" % SONGS)
        return 0
    files = sorted(f for f in os.listdir(SONGS) if f.startswith("SONG_") and f.endswith(".json"))
    if not files:
        print("[songs] %s holds no SONG_*.json — nothing to build (existing output left alone)" % SONGS)
        return 0

    stems = load_verse_stems()
    raw, bad = {}, []
    for f in files:
        try:
            with open(os.path.join(SONGS, f), encoding="utf-8") as fh:
                d = json.load(fh)
        except (OSError, ValueError) as e:
            bad.append("%s: %s" % (f, e))
            continue
        raw[f[:-5]] = d          # the id is the file stem: that is what /corpus/stage3/songs/{id}.json serves

    # ---- pass 1: vocabularies (moods, rāgas, author display names)
    mood_names, raga_forms = {}, defaultdict(Counter)
    author_forms = defaultdict(Counter)
    author_hi, author_family, author_code = {}, defaultdict(Counter), defaultdict(Counter)

    def raga_of(p):
        r = squash(p.get("raga") or "")
        if r:
            return split_bilingual(r)[0]
        sub = squash(p.get("subtitle") or "")
        if sub and RAGA.search(sub) and len(sub) < 60:
            return sub.strip("()").strip()
        return None

    def raga_key(r):
        return re.sub(r"[^a-z0-9]+", "", fold(r))

    for sid, d in raw.items():
        p = d.get("song_profile") or {}
        for m in p.get("mood_categories") or []:
            name, hi, _ = split_bilingual(m)
            mood_names.setdefault(slugify(re.sub(r"\(.*?\)", "", name)), (name, hi))
        r = raga_of(p)
        if r:
            raga_forms[raga_key(r)][r] += 1
        aid = p.get("author_id") or UNKNOWN
        name, hi, _ = split_bilingual(p.get("author_as_found") or "Unknown")
        author_forms[aid][name] += 1
        if hi:
            author_hi.setdefault(aid, hi)
        lp = d.get("lyric_authority_profile") or {}
        author_family[aid][lp.get("registry_family") or "UNKNOWN"] += 1
        author_code[aid][lp.get("authority_code") or ""] += 1

    def best_form(counter):  # prefer the spelling with diacritics, then the commonest, then alphabetical
        return sorted(counter.items(), key=lambda kv: (-(fold(kv[0]) != kv[0].lower()), -kv[1], kv[0]))[0][0]

    raga_name = {k: best_form(v) for k, v in raga_forms.items()}
    author_name = {k: best_form(v) for k, v in author_forms.items()}

    # ---- pass 2: stubs
    stubs, firsts = [], {}
    books = {}                     # work_id -> {title, rows: [(number, chapter, sortkey, songId)]}
    a_songs, a_books, a_att = Counter(), defaultdict(Counter), Counter()
    mood_count, raga_count, canon = Counter(), Counter(), {}
    status = Counter()
    n_stanzas = n_words = 0

    for sid, d in raw.items():
        p = d.get("song_profile") or {}
        title = squash(p.get("title") or d.get("chapter_title") or sid)
        name, _, att = split_bilingual(p.get("author_as_found") or "Unknown")
        aid = p.get("author_id") or None
        stanzas = d.get("stanza_index") or []
        text = d.get("full_chapter_text") or ""
        first = first_lyric_line(text)
        for st in stanzas:
            for ln in st.get("canonical_links") or []:
                u = ln.get("unit_id")
                if u and u not in canon:
                    canon[u] = resolve_unit(u, stems)
        if not first and stanzas:   # the lyric IS a canonical verse: take its first line from the verse file
            links = [ln for ln in (stanzas[0].get("canonical_links") or []) if ln.get("match") in ("both", "lyric")]
            if links and canon.get(links[0].get("unit_id")):
                first = verse_first_line(canon[links[0]["unit_id"]])
        firsts[sid] = first
        work_ids = []
        for b in p.get("book_memberships") or []:
            wid = b.get("work_id")
            if not wid:
                continue
            if wid not in work_ids:
                work_ids.append(wid)
            bk = books.setdefault(wid, {"title": squash(b.get("book_title") or wid), "rows": []})
            num = b.get("song_number") if isinstance(b.get("song_number"), int) else None
            bk["rows"].append((num, squash(b.get("chapter") or "") or None, sort_key(title), sid))
        if not work_ids and d.get("book_code"):
            wid = d["book_code"]
            work_ids.append(wid)
            books.setdefault(wid, {"title": squash(d.get("book_title") or wid), "rows": []})["rows"].append((None, None, sort_key(title), sid))
        moods = []
        for m in p.get("mood_categories") or []:
            mid = slugify(re.sub(r"\(.*?\)", "", split_bilingual(m)[0]))
            if mid not in moods:
                moods.append(mid)
                mood_count[mid] += 1
        r = raga_of(p)
        r = raga_name[raga_key(r)] if r else None
        if r:
            raga_count[r] += 1
        akey = aid or UNKNOWN
        a_songs[akey] += 1
        a_att[akey] += 1 if att else 0
        for w in work_ids:
            a_books[akey][w] += 1
        st = {"LINK_ONLY": "link", "CONTENT_DUPLICATE": "dup", "NOT_EXTRACTED": "none"}.get(d.get("extraction_status") or "")
        status[d.get("extraction_status") or "?"] += 1
        stub = {
            "id": sid, "t": title, "th": squash(p.get("title_hi") or "") or None,
            "a": name, "aid": aid, "books": work_ids, "n": len(stanzas), "wc": int(d.get("word_count") or 0),
            "first": first, "moods": moods, "raga": r, "dup": d.get("content_duplicate_of") or None,
        }
        if att:
            stub["att"] = True
        sub = squash(p.get("subtitle") or "")
        if sub and len(sub) > 1 and fold(sub) != fold(title):
            stub["sub"] = sub
        aka = [squash(a) for a in (p.get("also_known_as") or []) if squash(a) and fold(squash(a)) != fold(title)]
        if aka:
            stub["aka"] = aka
        if st:
            stub["x"] = st
        stubs.append(stub)
        n_stanzas += len(stanzas)
        n_words += stub["wc"]

    # a duplicate carries no text of its own: borrow the first line of the primary version
    for s in stubs:
        if not s["first"] and s["dup"] and firsts.get(s["dup"]):
            s["first"] = firsts[s["dup"]]
    stubs.sort(key=lambda s: (sort_key(s["t"]), s["id"]))

    written = {}
    dump("index.json", {"total": len(stubs), "stanzas": n_stanzas, "words": n_words, "songs": stubs}, written)

    authors = []
    for aid, n in a_songs.items():
        fam = author_family[aid].most_common(1)[0][0]
        row = {"id": aid, "name": "Unknown" if aid == UNKNOWN else author_name[aid]}
        if author_hi.get(aid):
            row["nameHi"] = author_hi[aid]
        row.update({"songs": n, "books": [w for w, _ in sorted(a_books[aid].items(), key=lambda kv: (-kv[1], kv[0]))],
                    "family": fam, "code": author_code[aid].most_common(1)[0][0], "attributed": a_att[aid]})
        authors.append(row)
    authors.sort(key=lambda a: (a["id"] == UNKNOWN, -a["songs"], fold(a["name"])))
    dump("authors.json", authors, written)

    book_rows, ragged = [], 0
    for wid, bk in books.items():
        rows = sorted(bk["rows"], key=lambda r: (r[0] is None, r[0] if r[0] is not None else 0, r[2], r[3]))
        chapters, ch = [], []
        for _, chap, _, _ in rows:
            if chap is None:
                ch.append(-1)
                continue
            if chap not in chapters:
                chapters.append(chap)
            ch.append(chapters.index(chap))
        runs = [c for i, c in enumerate(ch) if i == 0 or ch[i - 1] != c]
        ragged += 1 if len(runs) != len(set(runs)) else 0
        book_rows.append({"id": wid, "title": bk["title"], "songs": [[r[0], r[3]] for r in rows], "chapters": chapters, "ch": ch})
    book_rows.sort(key=lambda b: (b["id"] == "SONGBK_OTHER_SONGS", -len(b["songs"]), fold(b["title"])))
    dump("books.json", book_rows, written)

    moods = [{"id": mid, "name": mood_names[mid][0], "nameHi": mood_names[mid][1], "songs": n}
             for mid, n in sorted(mood_count.items(), key=lambda kv: (-kv[1], kv[0]))]
    if moods:
        dump("moods.json", moods, written)
    ragas = [{"name": r, "songs": n} for r, n in sorted(raga_count.items(), key=lambda kv: (-kv[1], fold(kv[0])))]
    if ragas:
        dump("ragas.json", ragas, written)
    dump("canon.json", {k: canon[k] for k in sorted(canon)}, written)

    shards = defaultdict(list)
    for s in stubs:
        if s["first"]:
            shards[letter_of(s["first"])].append([s["first"], s["id"]])
    for letter, rows in shards.items():
        rows.sort(key=lambda r: (sort_key(r[0]), r[1]))
        dump("firstlines/%s.json" % letter, rows, written)

    # ---- remove what this run did not produce (stale shards, files of an earlier contract)
    removed = 0
    for base, _, names in os.walk(OUT):
        for n in names:
            rel = os.path.relpath(os.path.join(base, n), OUT).replace(os.sep, "/")
            if rel not in written and (n.endswith(".json") or n.endswith(".tmp")):
                os.remove(os.path.join(base, n))
                removed += 1

    # ---- report
    biggest = max(written.items(), key=lambda kv: kv[1])
    unresolved = sorted(k for k, v in canon.items() if not v)
    print("[songs] source: %s" % SONGS)
    print("[songs] %d songs · %d stanzas · %d words · %d authors (+%d songs with no author named) · %d songbooks"
          % (len(stubs), n_stanzas, n_words, len([a for a in authors if a["id"] != UNKNOWN]), a_songs.get(UNKNOWN, 0), len(book_rows)))
    print("[songs] extraction status: %s" % ", ".join("%s %d" % kv for kv in sorted(status.items())))
    print("[songs] first lines: %d of %d songs in %d shards (%s) · %d without a lyric in the mirror"
          % (sum(len(v) for v in shards.values()), len(stubs), len(shards), "".join(sorted(shards)), sum(1 for s in stubs if not s["first"])))
    print("[songs] moods: %d (%d songs tagged) · rāgas: %d (%d songs) · duplicates: %d · devanagari titles: %d"
          % (len(moods), sum(1 for s in stubs if s["moods"]), len(ragas), sum(raga_count.values()),
             sum(1 for s in stubs if s["dup"]), sum(1 for s in stubs if s["th"])))
    print("[songs] canonical verse links: %d distinct units, %d unresolved%s"
          % (len(canon), len(unresolved), (" (" + ", ".join(unresolved[:8]) + ")") if unresolved else ""))
    if ragged:
        print("[songs] note: %d songbook(s) have chapters that are not contiguous in song-number order" % ragged)
    print("[songs] wrote %d files, %.1f KB in total; largest %s = %.1f KB; %d stale file(s) removed"
          % (len(written), sum(written.values()) / 1024.0, biggest[0], biggest[1] / 1024.0, removed))
    for b in bad:
        print("[songs] WARNING unreadable file skipped: %s" % b, file=sys.stderr)
    missing_dup = [s["id"] for s in stubs if s["dup"] and s["dup"] not in raw]
    if missing_dup:
        print("[songs] WARNING content_duplicate_of points outside the collection: %s" % ", ".join(missing_dup), file=sys.stderr)
    too_big = [rel for rel, size in written.items() if size >= MAX_BYTES]
    if too_big:
        print("[songs] ERROR file(s) over 3 MB: %s" % ", ".join(too_big), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
