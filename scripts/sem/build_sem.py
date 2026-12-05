#!/usr/bin/env python3
"""Search by meaning — the generator.  Stage 3 mirror → public/index/sem/  (docs/SEM_NOTES.md explains every file).

    python3 scripts/sem/build_sem.py                       full build → public/index/sem
    python3 scripts/sem/build_sem.py --out /scratch/sem    write somewhere else (iterate there, copy the validated set once)
    python3 scripts/sem/build_sem.py --work /scratch/work  keep the intermediate files (units, tokens, model) between runs
    python3 scripts/sem/build_sem.py --threads 3           training threads (default 3)

Reads ONLY the untouched mirror public/corpus/stage3 and the generated lists in public/index (lectures.json, letters.json,
books.json, verses/toc, verses/ch) and never writes there. Needs numpy, gensim, scikit-learn and umap-learn
(`pip install --user gensim scikit-learn umap-learn`); when they are missing the script says so and leaves the existing
files alone (exit 0, so that a machine without them — the scheduled sync — is not blocked; validate_sem.py --current
tells whether the files on disk still belong to the mirror).

The model is trained on the corpus itself: skip-gram word vectors, a passage = the weighted average of its word vectors
with the common directions removed. No pretrained weights, no outside service. The browser twin of the rule set below
(tokenizer, weights, common-direction removal) is src/features/sem/tokenize.ts + engine.ts; scripts/sem/eval_sem.py
tests the two against each other.
"""
import argparse
import datetime
import gzip
import hashlib
import json
import os
import pickle
import re
import sys
import time
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))


def _loc(var, *default):
    return os.path.abspath(os.environ.get(var) or os.path.join(*default))


OUT_ROOT = _loc("OUT_ROOT", ROOT)
MIRROR = _loc("MIRROR_DIR", OUT_ROOT, "public", "corpus", "stage3")
INDEX = _loc("INDEX_DIR", OUT_ROOT, "public", "index")
SUMS3 = os.path.join(INDEX, "SHA256SUMS.txt")

FORMAT = 1
T0 = time.time()


def log(msg):
    print("[sem %6.1fs] %s" % (time.time() - T0, msg), flush=True)


# =====================================================================================================================
# 1. THE RULE SET  (twin: src/features/sem/tokenize.ts — change both or neither)
#
#   T1 fold     Unicode NFD; delete the combining marks U+0300–U+036F  ("Kṛṣṇa" → "Krsna", "ātmā" → "atma")
#   T2 words    maximal runs of the ASCII letters A–Z a–z in the folded text, lower-cased; every other character
#               separates (digits, hyphens, apostrophes, punctuation, Devanagari …)
#   T3 drop     words of one letter
#   T4 phrases  left to right: at each position the longest run of 4, 3 or 2 consecutive words whose "_"-joined form
#               is in the phrase list becomes one token ("spirit", "soul" → "spirit_soul"); the scan continues after it
#
# A token that is not in the vocabulary carries no vector; the browser shows such words to the reader.
# =====================================================================================================================
_MARKS = re.compile("[̀-ͯ]")
_WORD = re.compile("[A-Za-z]+")
PHRASE_MAX = 4


def fold(s):
    return _MARKS.sub("", unicodedata.normalize("NFD", s))


def words(s):
    """T1–T3. (The matches are pure ASCII, so lower() does the same thing here and in JavaScript.)"""
    return [w.lower() for w in _WORD.findall(fold(s)) if len(w) > 1]


def apply_phrases(ws, phrases):
    """T4. `phrases` is a set of "_"-joined forms."""
    if not phrases:
        return ws
    out = []
    i, n = 0, len(ws)
    while i < n:
        hit = 0
        for k in range(min(PHRASE_MAX, n - i), 1, -1):
            if "_".join(ws[i:i + k]) in phrases:
                hit = k
                break
        if hit:
            out.append("_".join(ws[i:i + hit]))
            i += hit
        else:
            out.append(ws[i])
            i += 1
    return out


def tokenize(s, phrases=None):
    return apply_phrases(words(s), phrases)


# =====================================================================================================================
# 2. UNITS — what gets one vector each
#
#   verse   every verse file: translation + purport (no word-for-word glosses, no verse text)      /verse/{stem}
#   talk    every segment the search index has (non-empty normalized_text)                           /lectures/{id}#S{NN}
#   letter  every letter: body + postscript                                                         /letters/{id}
#   book    prose chapters cut into chunks of at most CHUNK_WORDS words on paragraph boundaries;     /books/{code}/{stem}
#           a chunk is located by [start, end) offsets into the chapter text (UTF-16 code units, the
#           indices of a JavaScript string) — the prose reader has no paragraph anchors
#
# The ids, titles, dates and places come from the generated lists in public/index, the text from the mirror.
# =====================================================================================================================
CHUNK_WORDS = 600          # a chunk closes before it would grow beyond this (a single longer paragraph is cut further)
CHUNK_HARD = 900           # no chunk is longer than this
MIN_TOKENS = 4             # a unit with fewer known tokens gets no vector (title pages, passages in Devanagari)
KINDS = ["verse", "talk", "letter", "book"]


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def u16len(s):
    """Length in UTF-16 code units (what JavaScript's String.length counts)."""
    return len(s) + sum(1 for c in s if ord(c) > 0xFFFF)


def chapter_text(c):
    """The text of a prose chapter file, as the reader shows it (src/features/reader/Prose.tsx)."""
    t = c.get("full_chapter_text")
    if t is None:
        t = c.get("full_text")
    if t is None:
        t = "\n\n".join(k.get("text") or "" for k in (c.get("chunks") or []))
    return t


_PARA = re.compile(r"\n{2,}")
_INK = re.compile(r"[^ \t\n]")
_SENT_END = re.compile(r'[.?!]["”’)\]]*\s+')


def _pieces(text):
    """[(start, end)] code-point spans of the paragraphs of `text` (split on blank lines; whitespace-only ones dropped)."""
    out, pos = [], 0
    for m in list(_PARA.finditer(text)) + [None]:
        end = m.start() if m else len(text)
        if _INK.search(text, pos, end):
            out.append((pos, end))
        pos = m.end() if m else end
    return out


def _split_long(text, a, b, limit):
    """Cut a paragraph longer than `limit` words: at single newlines, else at sentence ends, else by words."""
    def wc(x, y):
        return len(text[x:y].split())
    if wc(a, b) <= limit:
        return [(a, b)]
    cuts = [m.end() for m in re.finditer(r"\n", text[a:b])]
    if not cuts:
        cuts = [m.end() for m in _SENT_END.finditer(text[a:b])]
    if not cuts:
        cuts = [m.end() for m in re.finditer(r"\s+", text[a:b])]
    spans, start, last = [], a, a
    for c in cuts + [b - a]:
        c += a
        if wc(start, c) > limit and last > start:
            spans.append((start, last))
            start = last
        last = c
    if last > start:
        spans.append((start, last))
    out = []
    for x, y in spans:                       # a piece can still be too long (no finer cut point at that level)
        if wc(x, y) > limit and (y - x) < (b - a):
            out.extend(_split_long(text, x, y, limit))
        else:
            out.append((x, y))
    return out


def chunk_chapter(text):
    """[(start, end)] code-point spans of the chunks of one chapter."""
    paras = []
    for a, b in _pieces(text):
        paras.extend(_split_long(text, a, b, CHUNK_HARD))
    chunks, cur, cur_wc = [], None, 0
    for a, b in paras:
        n = len(text[a:b].split())
        if cur is not None and cur_wc + n > CHUNK_WORDS:
            chunks.append(tuple(cur))
            cur = None
        if cur is None:
            cur, cur_wc = [a, b], n
        else:
            cur[1] = b
            cur_wc += n
    if cur is not None:
        chunks.append(tuple(cur))
    return chunks


def verse_end(label):
    """'1.16–18' → 18; '2.13' → 0 (the label of index/verses/ch/*.json)."""
    m = re.search(r"[–-](\d+)$", label)
    return int(m.group(1)) if m else 0


def read_units(mirror=MIRROR, index=INDEX, limit=None):
    """Every unit with its text. Returns a dict of plain lists (see the keys below)."""
    U = dict(kind=[], text=[], wc=[],
             verse=[], talk=[], letter=[], book=[],        # per kind: the rows described below
             ref=[])                                        # per unit: (row index in its kind's table, part)
    # ---- verses: rows = (id, end verse number or 0, division key, book)
    for book in ("BG", "SB", "CC", "ISO", "NOI"):
        toc = read_json(os.path.join(index, "verses", "toc", book + ".json"))
        for g in toc["groups"]:
            for d in g["divisions"]:
                ch = read_json(os.path.join(index, "verses", "ch", d["key"] + ".json"))
                for v in ch["verses"][:limit]:
                    raw = read_json(os.path.join(mirror, "verses", book, v["id"] + ".json"))
                    pur = raw.get("purport_full") or "\n\n".join(p.get("text") or "" for p in (raw.get("purport_paragraphs") or []))
                    text = "\n\n".join(x for x in ((raw.get("translation") or "").strip(), pur.strip()) if x)
                    U["ref"].append((len(U["verse"]), 0))
                    U["verse"].append((v["id"], verse_end(v["label"]), d["key"], book))
                    U["kind"].append(0); U["text"].append(text); U["wc"].append(len(text.split()))
    # ---- talks: rows = (id, col, title, date, partial date, location, category, dupOf); part = segment_index
    for l in read_json(os.path.join(index, "lectures.json"))[:limit]:
        raw = read_json(os.path.join(mirror, "lectures", l["col"] + "_v2", l["id"] + ".json"))
        row = len(U["talk"])
        U["talk"].append((l["id"], l["col"], l.get("t") or l["id"], l.get("d"), l.get("dp"), l.get("loc"), l.get("cat") or "", l.get("dupOf")))
        for s in raw.get("segments") or []:
            text = s.get("normalized_text")
            if text is None:
                text = s.get("text") or ""
            if not text.strip():
                continue                                   # exactly the segments scripts/build_search.mjs indexes
            U["ref"].append((row, int(s["segment_index"])))
            U["kind"].append(1); U["text"].append(text); U["wc"].append(len(text.split()))
    # ---- letters: rows = (id, recipient, date, partial date, location)
    for l in read_json(os.path.join(index, "letters.json"))[:limit]:
        raw = read_json(os.path.join(mirror, "letters", l["id"] + ".json"))
        text = "\n\n".join(x for x in ((raw.get("body_text") or "").strip(), (raw.get("postscript") or "").strip()) if x)
        U["ref"].append((len(U["letter"]), 0))
        U["letter"].append((l["id"], l.get("to") or "", l.get("d"), l.get("dp"), l.get("loc")))
        U["kind"].append(2); U["text"].append(text); U["wc"].append(len(text.split()))
    # ---- books: rows = (stem, book code, book title, chapter title, chapter number); part = (start, end) UTF-16 offsets
    for b in read_json(os.path.join(index, "books.json")):
        for c in b["chapters"][:limit]:
            raw = read_json(os.path.join(mirror, "other_texts", b["code"], c["id"] + ".json"))
            full = chapter_text(raw)
            row = len(U["book"])
            U["book"].append((c["id"], b["code"], b["title"], c.get("title") or "", c.get("n")))
            for a, e in chunk_chapter(full):
                text = full[a:e]
                U["ref"].append((row, (u16len(full[:a]), u16len(full[:e]))))
                U["kind"].append(3); U["text"].append(text); U["wc"].append(len(text.split()))
    return U


def cached(path, make):
    if path and os.path.isfile(path):
        with open(path, "rb") as f:
            return pickle.load(f)
    v = make()
    if path:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + ".tmp"
        with open(tmp, "wb") as f:
            pickle.dump(v, f, protocol=pickle.HIGHEST_PROTOCOL)
        os.replace(tmp, path)
    return v


def stage3_id():
    """The identity of the mirror exactly as scripts/build_all.py computes it (hash of the checksum list)."""
    try:
        with open(SUMS3, "rb") as f:
            return hashlib.sha256(f.read()).hexdigest()[:20]
    except OSError:
        return None


if __name__ == "__main__":
    sys.exit("work in progress")
