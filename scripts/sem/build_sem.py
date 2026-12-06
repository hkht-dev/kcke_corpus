#!/usr/bin/env python3
"""Search by meaning — the generator.  Stage 3 mirror → public/index/sem/  (docs/SEM_NOTES.md explains every file).

    python3 scripts/sem/build_sem.py                       full build → public/index/sem
    python3 scripts/sem/build_sem.py --out /scratch/sem    write somewhere else (iterate there, copy the validated set once)
    python3 scripts/sem/build_sem.py --work /scratch/work  keep the intermediate files (units, tokens) between runs
                                                           (SEM_WORK=/scratch/work does the same, e.g. under build_all.py)
    python3 scripts/sem/build_sem.py --threads 3           threads for training and the matrix products (default 3)
    python3 scripts/sem/build_sem.py --no-eval             skip the evaluation (the manifest then carries no numbers)
    python3 scripts/sem/build_sem.py --retrain             train the word vectors anew (≈ 8 min) and replace the kept model
    python3 scripts/sem/build_sem.py --model-dir /scratch/m    read and write the model somewhere else (experiments)

The trained word vectors are kept with the generator, in scripts/sem/model/ (plain files: the words, the float32 rows,
a small description). A build reuses them, so it takes about three minutes and gives the same files on every machine;
it trains anew only when asked (--retrain), when no model is there, or when the texts have changed so much that the
model no longer covers their words (see MODEL_MIN_COVER).

Reads ONLY the untouched mirror public/corpus/stage3, the generated lists in public/index (lectures.json, letters.json,
books.json, verses/toc, verses/ch, xref) and the question lists of public/kg (for the evaluation); never writes there.
Needs numpy, scipy, gensim, scikit-learn, umap-learn and snowballstemmer
(`pip install --user numpy scipy gensim scikit-learn umap-learn snowballstemmer`). When one is missing the script says so
and leaves the files on disk alone with exit 3, "skipped": scripts/build_all.py then records nothing, keeps `sem` stale
and goes on, so a machine without them — the scheduled sync — is not blocked and the old files are not called fresh
(`validate_sem.py --current` tells whether the files on disk still belong to the mirror).

Everything is learnt from the corpus itself; no pretrained weights, no outside service:
  * a word-search half: BM25 over word stems (Snowball English), the commonest stems dropped;
  * a meaning half: skip-gram word vectors trained here; a passage = the SIF-weighted average of its word vectors
    with the common direction removed;
  * the browser adds 0.8 × (word score / best word score of the query) + 0.2 × (cosine of the meaning vectors);
  * neighbours ("Close in meaning") = tf-idf cosine over stems (it beat the word vectors on the citation test);
  * the rail of every text (rail/**: its eight passages from other works, with their names) so that a reading page
    needs one small file;
  * a 2-D map (UMAP on the neighbour graph, fixed seed) and k-means regions on it, labelled by their distinctive words.
The browser twin of the rule set and of the scoring is src/features/sem/{tokenize,core}.ts; scripts/sem/eval_sem.py
scores the shipped files the way the browser does, and scripts/sem/twin_test.mjs checks the tokenizers against each other.
"""
import argparse
import datetime
import gzip
import hashlib
import json
import os
import pickle
import re
import shutil
import sys
import tempfile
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
#
# A word's stem comes from the shipped word table (words.txt), so the browser needs no stemmer of its own. A word that
# is not in the table is unknown: the browser shows such words to the reader.
# =====================================================================================================================
_MARKS = re.compile("[̀-ͯ]")
_WORD = re.compile("[A-Za-z]+")


def fold(s):
    return _MARKS.sub("", unicodedata.normalize("NFD", s))


def words(s):
    """T1–T3. (The matches are pure ASCII, so lower() does the same thing here and in JavaScript.)"""
    return [w.lower() for w in _WORD.findall(fold(s)) if len(w) > 1]


# =====================================================================================================================
# 2. UNITS — what gets one vector each
#
#   verse   every verse file: translation + purport (no word-for-word glosses, no verse text)      /verse/{stem}
#   talk    every segment the search index has (non-empty normalized_text)                           /lectures/{id}#S{NN}
#   letter  every letter: body + postscript                                                         /letters/{id}
#   book    prose chapters cut into chunks of at most CHUNK_WORDS words on paragraph boundaries;     /books/{code}/{stem}
#           a chunk is located by [start, end) offsets into the chapter text (UTF-16 code units, the
#           indices of a JavaScript string) — the prose reader has no paragraph anchors
#   songs   not included (see docs/SEM_NOTES.md: their lyrics are Bengali and Sanskrit in transliteration, the
#           translations short; the word search finds a song by its title and first line much better)
#
# The ids, titles, dates and places come from the generated lists in public/index, the text from the mirror.
# =====================================================================================================================
CHUNK_WORDS = 600          # a chunk closes before it would grow beyond this (a single longer paragraph is cut further)
CHUNK_HARD = 900           # no chunk is longer than this
MIN_TOKENS = 4             # a unit with fewer tokens that have a word vector gets no meaning vector (title pages, …)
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
    # ---- letters: rows = (id, recipient, date, partial date, location, source_subtype of the file)
    for l in read_json(os.path.join(index, "letters.json"))[:limit]:
        raw = read_json(os.path.join(mirror, "letters", l["id"] + ".json"))
        text = "\n\n".join(x for x in ((raw.get("body_text") or "").strip(), (raw.get("postscript") or "").strip()) if x)
        U["ref"].append((len(U["letter"]), 0))
        U["letter"].append((l["id"], l.get("to") or "", l.get("d"), l.get("dp"), l.get("loc"), raw.get("source_subtype") or ""))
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


def unit_keys(U):
    """A stable name per unit: verse:ID · talk:ID#S03 · letter:ID · book:STEM#n (n = chunk number in the chapter)."""
    keys, nth = [], {}
    for k, (row, part) in zip(U["kind"], U["ref"]):
        if k == 0:
            keys.append("verse:" + U["verse"][row][0])
        elif k == 1:
            keys.append("talk:%s#S%02d" % (U["talk"][row][0], part))
        elif k == 2:
            keys.append("letter:" + U["letter"][row][0])
        else:
            n = nth.get(row, 0)
            nth[row] = n + 1
            keys.append("book:%s#%d" % (U["book"][row][0], n))
    return keys


def verse_chapter(vid):
    """BG_2_13 → BG_2; SB_1_02_006 → SB_1_02; CC_MADHYA_20_108 → CC_MADHYA_20; ISO_02 → ISO (src/lib/refs.ts divisionKey)."""
    p = vid.split("_")
    return p[0] if p[0] in ("ISO", "NOI") else "_".join(p[:-1])


def talk_canon(U):
    """Per talk row: the row of the recording it belongs to — itself, or the talk it is a second file of (dupOf)."""
    row_of = {t[0]: r for r, t in enumerate(U["talk"])}
    out = []
    for r, t in enumerate(U["talk"]):
        seen = {r}
        while U["talk"][r][7] and row_of.get(U["talk"][r][7]) is not None and row_of[U["talk"][r][7]] not in seen:
            r = row_of[U["talk"][r][7]]
            seen.add(r)
        out.append(r)
    return out


def unit_groups(U):
    """Per unit: the work it belongs to as one integer — a talk (the two files of one recording are one work), a
       letter, a prose chapter, or for a verse its chapter (the verses around it are on the page the reader has open;
       they are not "other parts of the corpus")."""
    chapters = {}
    base = [0, len(U["verse"]), len(U["verse"]) + len(U["talk"]), len(U["verse"]) + len(U["talk"]) + len(U["letter"])]
    canon = talk_canon(U)
    out = []
    for k, (row, _) in zip(U["kind"], U["ref"]):
        if k == 0:
            out.append(chapters.setdefault(verse_chapter(U["verse"][row][0]), len(chapters)))
        elif k == 1:
            out.append(base[1] + canon[row])
        else:
            out.append(base[k] + row)
    return out


# A talk segment that holds no transcript — "[Audio only. This recording has no written transcript …]", "[Transcript
# pending.]", an announcement of the recording, a transcript in Devanagari (the rule set T1–T3 reads Latin letters) —
# has nothing to compare: it gets no neighbours and is nobody's neighbour. What counts is what stands outside the
# editorial notes ([…] and (…)), the tags (<br>) and the speaker marks.
_NOTE = re.compile(r"\[[^\]\n]{0,300}\]|\([^)\n]{0,300}\)|<[^>\n]{1,20}>")
_MARK = re.compile(r"(?m)^[^\n:]{1,40}:(?=\s|$)")


def spoken_tokens(text, cap=None):
    """How many tokens (T1–T3) of a talk segment were actually transcribed: outside notes and speaker marks. With
       `cap` the count may stop once it has reached it (exact below the cap, at least the cap otherwise)."""
    t = _MARK.sub(" ", _NOTE.sub(" ", text))
    if cap is not None and len(t) > 40 * cap:
        n = len(words(t[:40 * cap]))
        if n >= cap:
            return n
    return len(words(t))


def thin_units(U):
    """Per unit: True for a talk segment with fewer than NB_MIN_SPOKEN transcribed tokens, and for every segment of a
       talk with fewer than NB_MIN_TALK in all."""
    n = [spoken_tokens(t, NB_MIN_TALK) if k == 1 else -1 for k, t in zip(U["kind"], U["text"])]
    per_talk = {}
    for k, (row, _), c in zip(U["kind"], U["ref"], n):
        if k == 1:
            per_talk[row] = per_talk.get(row, 0) + c
    return [k == 1 and (c < NB_MIN_SPOKEN or per_talk[row] < NB_MIN_TALK) for k, (row, _), c in zip(U["kind"], U["ref"], n)]


def heading_units(U):
    """Per unit: True for every passage of a prose section that holds fewer than NB_MIN_BOOK tokens (T1–T3) in all — a
       title page or a bare heading (the reading page says of it: "holds the title of the book and nothing more")."""
    per = {}
    for k, (row, _), t in zip(U["kind"], U["ref"], U["text"]):
        if k == 3:
            per[row] = per.get(row, 0) + len(words(t))
    return [k == 3 and per[row] < NB_MIN_BOOK for k, (row, _) in zip(U["kind"], U["ref"])]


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


def lists_id(index=INDEX):
    """The identity of the generated lists read_units reads (ids, titles, dates, places, the order of the units): the
       cached units of a work folder belong to one mirror AND one state of these lists."""
    h = hashlib.sha256()
    names = ["lectures.json", "letters.json", "books.json"]
    for sub in ("toc", "ch"):
        try:
            names += sorted(os.path.join("verses", sub, f) for f in os.listdir(os.path.join(index, "verses", sub)))
        except OSError:
            pass
    for rel in names:
        try:
            with open(os.path.join(index, rel), "rb") as f:
                h.update(rel.encode() + b"\0" + hashlib.sha256(f.read()).digest())
        except OSError:
            h.update(rel.encode() + b"\0missing")
    return h.hexdigest()[:20]


# =====================================================================================================================
# 3. THE MODEL — every number that shapes the files (written to the manifest as well)
# =====================================================================================================================
W2V = dict(vector_size=64, window=8, sg=1, negative=10, min_count=5, sample=1e-4, epochs=8, seed=1)
SIF_A = 1e-3               # word weight a / (a + p(word))
NPC = 1                    # common directions removed from the passage vectors
DENSE_WORDS = 16000        # the commonest words that ship a vector (the passages use every word of the model)
UNIT_BITS = 4              # passage vectors: signed 4-bit (−7…7) per dimension, two per byte
BM25_K1, BM25_B = 1.2, 0.9
DROP_DF = 0.60             # stems in more than this share of the units carry no word score ("the", "is", "of" …)
FUSE_LEX = 0.8             # score = 0.8 · word score / best word score of the query + 0.2 · meaning cosine
POST_SHARDS = 256          # postings files: stem id mod 256
NB_K = 12                  # neighbours kept per unit
NB_CAND = 64               # candidates looked at per unit before the rules below
NB_TWIN = 0.95             # a candidate this close is the same text elsewhere (repeated verse, duplicate file): skipped
NB_SAME_WORK = 1           # at most this many neighbours from the unit's own work (talk, prose chapter, verse chapter)
NB_EXTRA = 2               # besides: the best NB_EXTRA of each other collection (verse / talk / letter / book) …
NB_EXTRA_MIN = 0.10        # … when at least this close — so that a rail can show other collections
NB_SHARD_UNITS = 2500      # units per neighbour file (≈ 2500 × 18 × 3 bytes = 135 kB); a work never straddles two files
NB_MIN_SPOKEN = 16         # a talk segment with fewer transcribed tokens (outside notes, tags and speaker marks) and …
NB_MIN_TALK = 20           # … every segment of a talk with fewer in all: no neighbours, nobody's neighbour
                           # (counted 6 Dec 2026: 74 segments have none at all, 9 have 3–15, the next has 30; 36 talks
                           # have fewer than 20 in all — announcements of a recording, "[Hindi]", transcripts in Devanagari)
NB_NOT_TARGET = ("letter_digest",)   # letter files of these subtypes are compilations, not one letter: never a neighbour
NB_MIN_BOOK = 20           # a prose section with fewer tokens in all holds only a heading: no neighbours, nobody's
                           # neighbour (counted 6 Dec 2026: 17 title pages of 4–6 tokens and KRSNA_INTRODUCTION of 1; the
                           # next section has 59 — before, the title pages stood 768 times in the rails, KRSNA_TITLE 331)
RAIL_LIMIT = 8             # passages in the rail of a text (rail/**), chosen as the browser chooses them (engine.ts)
RAIL_SHARE = 0.6           # another collection is brought in when its best passage reaches this share of the nearest
RAIL_VERSE_BLOCK = 50      # rail files of verses: one per chapter and block of this many verse numbers
RAIL_BOOK_SHARDS = 8       # rail files of prose chapters: FNV-1a of the chapter stem modulo this
LEAD_CHARS = 90            # a book passage carries its first words (to at most this length): where its links land
MODEL_MIN_COVER = 0.004    # the kept model is reused while the share of tokens it covers stays within this of its own
NB_DENSE_DF = 1000         # tf-idf products: stems in more units than this go through dense BLAS, the rest sparse
MAP = dict(n_neighbors=15, min_dist=0.1, seed=42)
CLUSTERS, CLUSTER_SEED, CLUSTER_TERMS = 100, 0, 6
LABEL_SKIP = set("""yes no hmm don indistinct inaudible break laughs laughter laughing end transcription audio recording
    tape hindi bengali acha haan acbs pks jda adb tkg was were who one they had them his her him she very such thus
    therefore also will would shall can could has been being did does which what when where their then than these those
    some any many much more most other into from with upon about said says say just like well means know think see why
    how our your my me we us an as at on or if do so up out now only even because while after before again still nice
    always somebody nobody everyone everything something nothing""".split())   # transcript notes, fillers, initials
NEEDS = ["numpy", "scipy", "gensim", "sklearn", "umap", "snowballstemmer"]   # = SEM_NEEDS in scripts/build_all.py
EXIT_SKIPPED = 3           # the exit code of a run that wrote nothing for want of NEEDS (build_all.py: "skipped, still stale")


def missing_deps():
    import importlib.util
    return [m for m in NEEDS if importlib.util.find_spec(m) is None]


# ---------------------------------------------------------------------------------------------------------------------
# tokens, vocabulary, stems
# ---------------------------------------------------------------------------------------------------------------------
def tokenize_all(U):
    """vocab (by count, then alphabet), ids (int32, every token), offs (int64, unit i = ids[offs[i]:offs[i+1]]), cnt."""
    import numpy as np
    from collections import Counter
    docs = [words(t) for t in U["text"]]
    C = Counter()
    for d in docs:
        C.update(d)
    vocab = sorted(C, key=lambda w: (-C[w], w))
    index = {w: i for i, w in enumerate(vocab)}
    offs = np.zeros(len(docs) + 1, np.int64)
    offs[1:] = np.cumsum([len(d) for d in docs])
    ids = np.fromiter((index[w] for d in docs for w in d), np.int32, int(offs[-1]))
    cnt = np.array([C[w] for w in vocab], np.int64)
    return dict(vocab=vocab, ids=ids, offs=offs, cnt=cnt)


def train_w2v(T, threads):
    from gensim.models import Word2Vec
    vocab, ids, offs = T["vocab"], T["ids"], T["offs"]
    sents = [[vocab[i] for i in ids[offs[j]:offs[j + 1]].tolist()] for j in range(len(offs) - 1)]
    log("training word vectors on %d tokens (%s, %d threads) …" % (len(ids), W2V, threads))
    m = Word2Vec(sentences=sents, workers=threads, **W2V)
    return Vectors(list(m.wv.index_to_key), m.wv.vectors)


class Vectors:
    """The trained word vectors: what the build needs of them (words in the model's order, one float32 row each)."""

    def __init__(self, words_, vectors):
        import numpy as np
        self.index_to_key = list(words_)
        self.key_to_index = {w: i for i, w in enumerate(self.index_to_key)}
        self.vectors = np.ascontiguousarray(vectors, dtype="<f4")
        self.vector_size = int(self.vectors.shape[1])

    def __len__(self):
        return len(self.index_to_key)


# The kept model — scripts/sem/model/ (SEM_MODEL_DIR or --model-dir to use another folder):
#   w2v.words.txt   one word per line, in the model's order (a–z only)
#   w2v.f32         little-endian float32, words × dims
#   w2v.json        dims, words, the parameters, the mirror it was trained on, the share of tokens it covered, SHA-256s
MODEL_DIR = _loc("SEM_MODEL_DIR", HERE, "model")


def save_model(d, kv, meta):
    os.makedirs(d, exist_ok=True)
    for name, data in (("w2v.words.txt", ("\n".join(kv.index_to_key) + "\n").encode("ascii")), ("w2v.f32", kv.vectors.tobytes())):
        tmp = os.path.join(d, name + ".tmp")
        with open(tmp, "wb") as f:
            f.write(data)
        os.replace(tmp, os.path.join(d, name))
        meta.setdefault("sha256", {})[name] = hashlib.sha256(data).hexdigest()
    meta.update(words=len(kv), dims=kv.vector_size)
    tmp = os.path.join(d, "w2v.json.tmp")
    write_json(tmp, meta, pretty=True)
    os.replace(tmp, os.path.join(d, "w2v.json"))


def load_model(d):
    """(Vectors, description) of the kept model, or None when there is none or its files do not belong together."""
    import numpy as np
    try:
        meta = read_json(os.path.join(d, "w2v.json"))
        with open(os.path.join(d, "w2v.words.txt"), "rb") as f:
            wb = f.read()
        with open(os.path.join(d, "w2v.f32"), "rb") as f:
            vb = f.read()
    except (OSError, ValueError):
        return None
    sums = meta.get("sha256") or {}
    if hashlib.sha256(wb).hexdigest() != sums.get("w2v.words.txt") or hashlib.sha256(vb).hexdigest() != sums.get("w2v.f32"):
        log("the kept model in %s does not match its description — not used" % d)
        return None
    ws = wb.decode("ascii").split("\n")[:-1]
    dims = int(meta.get("dims") or 0)
    if not ws or not dims or len(vb) != 4 * dims * len(ws) or len(set(ws)) != len(ws):
        log("the kept model in %s is damaged — not used" % d)
        return None
    return Vectors(ws, np.frombuffer(vb, "<f4").reshape(len(ws), dims)), meta


def token_cover(kv, T):
    """Share of the corpus tokens whose word has a vector."""
    import numpy as np
    has = np.fromiter((w in kv.key_to_index for w in T["vocab"]), bool, len(T["vocab"]))
    return float(T["cnt"][has].sum()) / float(T["cnt"].sum())


def get_model(a, T, sid):
    """The word vectors of this build and their description: the kept ones when they still fit, else trained now."""
    kept = None if a.retrain else load_model(a.model_dir)
    if kept:
        kv, meta = kept
        cover = token_cover(kv, T)
        same = {k: meta.get("params", {}).get(k) for k in W2V} == W2V
        if not same:
            log("the kept model was trained with other parameters — training anew")
        elif meta.get("stage3") == sid or cover >= float(meta.get("cover") or 1) - MODEL_MIN_COVER:
            log("word vectors: kept model (%d words, %d dims, trained %s on mirror %s; covers %.2f%% of the tokens%s)" % (
                len(kv), kv.vector_size, meta.get("trained"), meta.get("stage3"), 100 * cover,
                "" if meta.get("stage3") == sid else " of the present mirror %s — reused" % sid))
            return kv, dict(meta, cover_now=round(cover, 6))
        else:
            log("the kept model covers %.2f%% of the tokens (%.2f%% when it was trained) — training anew" % (
                100 * cover, 100 * float(meta.get("cover") or 1)))
    t = time.time()
    kv = train_w2v(T, a.threads)
    cover = token_cover(kv, T)
    meta = dict(params=dict(W2V), library="gensim %s" % _version("gensim"), threads=a.threads, stage3=sid,
                trained=datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                tokens=int(len(T["ids"])), cover=round(cover, 6))
    log("word vectors: trained in %.0fs (%d words; covers %.2f%% of the tokens)" % (time.time() - t, len(kv), 100 * cover))
    if a.limit is None:
        save_model(a.model_dir, kv, meta)
        log("the model is kept in %s" % a.model_dir)
    return kv, dict(meta, cover_now=round(cover, 6))


def stem_table(vocab, cnt):
    """stems ordered by corpus count (then alphabet) and the stem id of every word."""
    import numpy as np
    import snowballstemmer
    st = snowballstemmer.stemmer("english")
    raw = st.stemWords(vocab)
    total = {}
    for s, c in zip(raw, cnt.tolist()):
        total[s] = total.get(s, 0) + c
    stems = sorted(total, key=lambda s: (-total[s], s))
    sid = {s: i for i, s in enumerate(stems)}
    return stems, np.array([sid[s] for s in raw], np.int32)


def count_matrices(T, w2s, n_stems):
    import numpy as np
    from scipy import sparse
    ids, offs = T["ids"], T["offs"]
    N, V = len(offs) - 1, len(T["vocab"])
    rows = np.repeat(np.arange(N, dtype=np.int32), np.diff(offs))
    C = sparse.csr_matrix((np.ones(len(ids), np.float32), (rows, ids)), shape=(N, V))
    C.sum_duplicates()
    P = sparse.csr_matrix((np.ones(V, np.float32), (np.arange(V), w2s)), shape=(V, n_stems))
    CS = (C @ P).tocsr()
    CS.sum_duplicates()
    return C, CS


# ---------------------------------------------------------------------------------------------------------------------
# the word-search half: BM25 impacts per stem
# ---------------------------------------------------------------------------------------------------------------------
def bm25_impacts(CS):
    """csc (units × stems) of BM25 weights quantised to 1…255 per stem, the per-stem scale, df and the dropped stems."""
    import numpy as np
    from scipy import sparse
    N = CS.shape[0]
    df = np.diff(CS.tocsc().indptr)
    dl = np.asarray(CS.sum(1)).ravel()
    idf = np.log(1 + (N - df + 0.5) / (df + 0.5))
    M = CS.tocoo()
    w = M.data * (BM25_K1 + 1) / (M.data + BM25_K1 * (1 - BM25_B + BM25_B * dl[M.row] / dl.mean())) * idf[M.col]
    W = sparse.csc_matrix((w.astype(np.float64), (M.row, M.col)), shape=CS.shape)
    W.sum_duplicates()
    W.sort_indices()
    dropped = df > DROP_DF * N
    scale = np.zeros(CS.shape[1], np.float32)
    q = np.zeros(W.nnz, np.uint8)
    for j in range(CS.shape[1]):
        a, b = W.indptr[j], W.indptr[j + 1]
        if b == a or dropped[j]:
            continue
        mx = W.data[a:b].max()
        scale[j] = mx / 255.0
        q[a:b] = np.clip(np.round(W.data[a:b] / mx * 255.0), 1, 255)
    Q = sparse.csc_matrix((q, W.indices.copy(), W.indptr.copy()), shape=CS.shape)
    return Q, scale, df, dropped


def varint(vals):
    """LEB128 bytes of non-negative integers (7 bits per byte, low bits first, high bit = more bytes follow)."""
    import numpy as np
    v = vals.astype(np.uint32).copy()
    nb = np.ones(len(v), np.int64)
    for k in (1, 2, 3, 4):
        nb[v >= (1 << (7 * k))] = k + 1
    out = np.zeros(int(nb.sum()), np.uint8)
    pos = np.concatenate([[0], np.cumsum(nb)[:-1]]).astype(np.int64)
    for k in range(5):
        m = nb > k
        if not m.any():
            break
        out[pos[m] + k] = ((v[m] & 0x7F) | np.where(nb[m] > k + 1, 0x80, 0)).astype(np.uint8)
        v[m] >>= 7
    return out.tobytes()


def write_postings(out, Q, scale, dropped):
    """post/NNN.bin — every stem whose id mod POST_SHARDS = NNN. Layout (little-endian):
         u32 n · n × (u32 stem id, u32 byte offset of its data from the start of the data, u32 postings, f32 scale) · data
       data of one stem: the unit indices as LEB128 varints of the gaps (first one absolute), then one u8 impact each.
       A unit's word score for the stem = impact × scale."""
    import numpy as np
    os.makedirs(os.path.join(out, "post"), exist_ok=True)
    sizes = []
    for k in range(POST_SHARDS):
        head, data, at = [], [], 0
        for j in range(k, Q.shape[1], POST_SHARDS):
            a, b = Q.indptr[j], Q.indptr[j + 1]
            if b == a or dropped[j]:
                continue
            rows = Q.indices[a:b].astype(np.int64)
            gaps = np.diff(np.concatenate([[0], rows]))
            blob = varint(gaps) + Q.data[a:b].astype(np.uint8).tobytes()
            head.append((j, at, b - a, float(scale[j])))
            data.append(blob)
            at += len(blob)
        h = np.zeros(1 + 4 * len(head), np.uint32)
        h[0] = len(head)
        for i, (j, off, n, s) in enumerate(head):
            h[1 + 4 * i: 4 + 4 * i] = (j, off, n)
            h[4 + 4 * i] = np.array([s], np.float32).view(np.uint32)[0]
        path = os.path.join(out, "post", "%03d.bin" % k)
        with open(path, "wb") as f:
            f.write(h.astype("<u4").tobytes())
            f.write(b"".join(data))
        sizes.append(os.path.getsize(path))
    return sizes


# ---------------------------------------------------------------------------------------------------------------------
# the meaning half: SIF passage vectors
# ---------------------------------------------------------------------------------------------------------------------
def meaning_vectors(kv, T, C):
    """Word rows (SIF weight × vector, common direction removed), passage vectors (unit length), validity."""
    import numpy as np
    from sklearn.utils.extmath import randomized_svd
    vocab, cnt = T["vocab"], T["cnt"]
    index = {w: i for i, w in enumerate(vocab)}
    V, d = len(vocab), kv.vector_size
    Wv = np.zeros((V, d), np.float32)
    has = np.zeros(V, bool)
    for w, i in kv.key_to_index.items():
        j = index.get(w)
        if j is not None:
            Wv[j] = kv.vectors[i]
            has[j] = True
    p = cnt / cnt.sum()
    X = Wv * (SIF_A / (SIF_A + p) * has).astype(np.float32)[:, None]
    n = np.asarray(C @ has.astype(np.float32)).ravel()
    E = np.asarray(C @ X) / np.maximum(n, 1)[:, None]
    valid = n >= MIN_TOKENS
    _, _, vt = randomized_svd(E[valid], n_components=NPC, n_iter=7, random_state=0)
    pcs = vt.astype(np.float32)
    E = E - (E @ pcs.T) @ pcs
    X = X - (X @ pcs.T) @ pcs                 # folded into the shipped word rows: sum, then normalise = the same thing
    X[~has] = 0
    nr = np.linalg.norm(E, axis=1)
    valid &= nr > 1e-9
    E = (E / np.maximum(nr, 1e-9)[:, None]).astype(np.float32)
    E[~valid] = 0
    return X.astype(np.float32), has, E, valid, n


def quant_rows(M, bits):
    """Signed integers per row: 8 bit → −127…127, 4 bit → −7…7, scaled so that the row's largest entry is the limit."""
    import numpy as np
    lim = 127 if bits == 8 else 7
    s = np.abs(M).max(1) / lim
    s[s == 0] = 1
    return np.clip(np.round(M / s[:, None]), -lim, lim).astype(np.int8), s.astype(np.float32)


def pack4(Q):
    """two signed 4-bit values per byte: (high nibble = even dimension, low nibble = odd), each stored as value + 8."""
    import numpy as np
    u = (Q.astype(np.int16) + 8).astype(np.uint8)
    return ((u[:, 0::2] << 4) | u[:, 1::2]).astype(np.uint8)


# ---------------------------------------------------------------------------------------------------------------------
# neighbours ("Close in meaning") and the graph for the map
# ---------------------------------------------------------------------------------------------------------------------
def tfidf(CS, df, dropped):
    import numpy as np
    from scipy import sparse
    N = CS.shape[0]
    X = CS.astype(np.float32).tocsr(copy=True)
    X.data = 1 + np.log(X.data)
    idf = (np.log((1 + N) / (1 + df)) + 1).astype(np.float32)
    idf[dropped] = 0
    X = X.multiply(idf[None, :]).tocsr()
    X.eliminate_zeros()
    nr = np.sqrt(np.asarray(X.multiply(X).sum(1)).ravel())
    X = (sparse.diags(1 / np.maximum(nr, 1e-9)) @ X).tocsr().astype(np.float32)
    return X, nr > 0


def neighbours(X, ok, group, kinds, knn_k=15, block=1024):
    """Exact cosine over the tf-idf rows. Per unit: NB_K neighbours after the rules (targets: `ok` units only; no
       near-identical text; at most NB_SAME_WORK from its own work), then the best NB_EXTRA of each other collection
       (3 × NB_EXTRA slots), and, for the map, the knn_k nearest ok units."""
    import numpy as np
    N = X.shape[0]
    group = np.asarray(group)
    kinds = np.asarray(kinds)
    ranges = [(int(np.flatnonzero(kinds == k)[0]), int(np.flatnonzero(kinds == k)[-1]) + 1) for k in range(len(KINDS))]
    W = NB_K + NB_EXTRA * (len(KINDS) - 1)
    df = np.diff(X.tocsc().indptr)
    f = df > NB_DENSE_DF
    Xf = X[:, f].toarray()
    Xr = X[:, ~f].tocsr()
    XrT = Xr.T.tocsr()
    nb = np.full((N, W), 65535, np.uint16)
    sc = np.zeros((N, W), np.uint8)
    knn_i = np.zeros((N, knn_k), np.int32)
    knn_d = np.zeros((N, knn_k), np.float32)
    bad = ~ok
    twins = 0
    for start in range(0, N, block):
        b = np.arange(start, min(N, start + block))
        S = Xf[b] @ Xf.T
        S += (Xr[b] @ XrT).toarray()
        S[:, bad] = -1
        S[np.arange(len(b)), b] = -2
        top = np.argpartition(-S, NB_CAND, axis=1)[:, :NB_CAND]
        ts = np.take_along_axis(S, top, 1)
        o = np.argsort(-ts, axis=1, kind="stable")
        top = np.take_along_axis(top, o, 1)
        ts = np.take_along_axis(ts, o, 1)
        knn_i[b, 0] = b
        knn_i[b, 1:] = top[:, :knn_k - 1]
        knn_d[b, 1:] = np.clip(1 - ts[:, :knn_k - 1], 0, 2)
        for r, i in enumerate(b.tolist()):
            n = same = 0
            gi = group[i]
            for j, s in zip(top[r].tolist(), ts[r].tolist()):
                if s <= 0:
                    break
                if s >= NB_TWIN:
                    twins += 1
                    continue
                if group[j] == gi:
                    if same >= NB_SAME_WORK:
                        continue
                    same += 1
                nb[i, n] = j
                sc[i, n] = int(round(s * 255))
                n += 1
                if n == NB_K:
                    break
        for k, (lo, hi) in enumerate(ranges):            # the best of each other collection
            if hi - lo <= 8:
                continue
            Sk = S[:, lo:hi]
            tk = np.argpartition(-Sk, 8, axis=1)[:, :8]
            vk = np.take_along_axis(Sk, tk, 1)
            o = np.argsort(-vk, axis=1, kind="stable")
            tk = np.take_along_axis(tk, o, 1) + lo
            vk = np.take_along_axis(vk, o, 1)
            for r, i in enumerate(b.tolist()):
                if kinds[i] == k:
                    continue
                slot = NB_K + NB_EXTRA * (k - (k > kinds[i]))
                n = 0
                for j, s in zip(tk[r].tolist(), vk[r].tolist()):
                    if s < NB_EXTRA_MIN or n == NB_EXTRA:
                        break
                    if s >= NB_TWIN:
                        continue
                    nb[i, slot + n] = j
                    sc[i, slot + n] = int(round(s * 255))
                    n += 1
        if start // block % 10 == 0:
            log("  neighbours %d / %d" % (min(N, start + block), N))
    return nb, sc, knn_i, knn_d, twins


def nb_shards(group, n_units):
    """[(start, end)] unit ranges of the neighbour files: about NB_SHARD_UNITS each, cut only between works."""
    out, start = [], 0
    for i in range(1, n_units):
        if i - start >= NB_SHARD_UNITS and group[i] != group[i - 1]:
            out.append((start, i))
            start = i
    out.append((start, n_units))
    return out


# ---------------------------------------------------------------------------------------------------------------------
# the map and its regions
# ---------------------------------------------------------------------------------------------------------------------
def make_map(knn_i, knn_d, onmap, E, threads):
    import numpy as np
    import umap
    idx = np.flatnonzero(onmap)
    pos = np.full(len(onmap), -1, np.int64)
    pos[idx] = np.arange(len(idx))
    ki = pos[knn_i[idx]]
    dd = knn_d[idx].copy()
    lost = ki < 0                                  # a tiny unit with fewer than 14 overlapping ones: no edge there
    ki[lost] = np.broadcast_to(np.arange(len(idx))[:, None], ki.shape)[lost]
    dd[lost] = 0
    red = umap.UMAP(n_neighbors=MAP["n_neighbors"], min_dist=MAP["min_dist"], metric="cosine", random_state=MAP["seed"],
                    precomputed_knn=(ki.astype(np.int32), dd.astype(np.float32), None), n_jobs=1,
                    **({"compatibility_layout": True} if "compatibility_layout" in _params(umap.UMAP) else {}))
    import warnings
    with warnings.catch_warnings():
        warnings.filterwarnings("ignore", message=".*knn_search_index.*")
        Y = red.fit_transform(E[idx])
    return idx, Y.astype(np.float64)


def _params(cls):
    import inspect
    return inspect.signature(cls).parameters


def original_forms(texts, targets):
    """For each folded lower-case word in `targets`: its most frequent spelling in the texts ("krsna" → "Kṛṣṇa")."""
    from collections import Counter, defaultdict
    seen = defaultdict(Counter)
    tok = re.compile(r"[^\W\d_]+")
    for t in texts:
        for m in tok.finditer(t):
            w = m.group(0)
            f = fold(w).lower()
            if f in targets:
                seen[f][w] += 1
    out = {}
    for f in targets:
        c = seen.get(f)
        if not c:
            out[f] = f
            continue
        best, n = c.most_common(1)[0]
        if best != best.lower() and c.get(best.lower(), 0) * 3 >= n:   # capitals that only open sentences
            best = best.lower()
        out[f] = best
    return out


def make_clusters(Y, idx, CS, dropped, stems, w2s, T, kinds, texts):
    import numpy as np
    from scipy import sparse
    from sklearn.cluster import KMeans
    km = KMeans(n_clusters=CLUSTERS, n_init=10, random_state=CLUSTER_SEED).fit(Y)
    lab = km.labels_.astype(np.int64)
    n_map = len(idx)
    Bm = (CS[idx] > 0).astype(np.float32).tocsr()
    H = sparse.csr_matrix((np.ones(n_map, np.float32), (lab, np.arange(n_map))), shape=(CLUSTERS, n_map))
    dfc = np.asarray((H @ Bm).todense())
    nc = np.bincount(lab, minlength=CLUSTERS).astype(np.float64)
    pc = dfc / nc[:, None]
    kinds = np.asarray(kinds)
    km_ = kinds[idx]
    bg = np.stack([np.asarray(Bm[km_ == k].mean(0)).ravel() if (km_ == k).any() else np.zeros(Bm.shape[1])
                   for k in range(len(KINDS))])           # each collection's own share of units with the stem
    vocab, cnt = T["vocab"], T["cnt"]
    best_word = {}
    for i in np.argsort(-cnt, kind="stable").tolist():  # the commonest word of each stem names it
        best_word.setdefault(int(w2s[i]), vocab[i])
    usable = np.array([not dropped[s] and len(best_word.get(s, "")) >= 3 and best_word.get(s) not in LABEL_SKIP
                       for s in range(len(stems))])
    mix = np.stack([np.bincount(km_[lab == c], minlength=len(KINDS)) for c in range(CLUSTERS)]).astype(np.float64)
    mix /= np.maximum(mix.sum(1, keepdims=True), 1)
    terms = []
    for c in range(CLUSTERS):                              # distinctive against the region's own mix of collections
        p = np.maximum(mix[c] @ bg, 1e-12)
        with np.errstate(divide="ignore", invalid="ignore"):
            sc_ = np.where((pc[c] >= 0.05) & usable, pc[c] * np.log(pc[c] / p), 0)
        o = np.argsort(-sc_, kind="stable")[:4 * CLUSTER_TERMS]
        terms.append([int(s) for s in o if sc_[s] > 0])
    forms = original_forms(texts, {best_word[s] for t in terms for s in t})
    out = []
    for c in range(CLUSTERS):
        m = lab == c
        kc = np.bincount(kinds[idx[m]], minlength=len(KINDS))
        dom = int(kc.argmax())
        names = [forms[best_word[s]] for s in terms[c]]
        label, quoted = [], 0                              # at most one Sanskrit word (small letter with diacritics)
        for w in names:
            sk = w[:1].islower() and w != fold(w)
            if sk and quoted:
                continue
            quoted += sk
            label.append(w)
            if len(label) == 3:
                break
        names = names[:CLUSTER_TERMS]
        out.append(dict(id=c, label=" · ".join(label), terms=names, size=int(m.sum()),
                        x=int(round(Y[m, 0].mean())), y=int(round(Y[m, 1].mean())),
                        kinds={KINDS[k]: int(kc[k]) for k in range(len(KINDS)) if kc[k]},
                        dominant=KINDS[dom], share=round(float(kc[dom]) / m.sum(), 3)))
    return lab, out


# ---------------------------------------------------------------------------------------------------------------------
# labels.json — what the browser shows for a unit, and where the unit lives
# ---------------------------------------------------------------------------------------------------------------------
def labels(U):
    verse_ids, verse_end = [], {}
    for i, (vid, end, _key, _book) in enumerate(U["verse"]):
        verse_ids.append(vid)
        if end:
            verse_end[str(i)] = end
    segs = {}
    for k, (row, part) in zip(U["kind"], U["ref"]):
        if k == 1:
            segs.setdefault(row, []).append(part)
    talk = []
    for row, (tid, col, title, d, dp, loc, cat, dup) in enumerate(U["talk"]):
        s = segs.get(row, [])
        talk.append([tid, col, title, d or dp, loc, cat, len(s) if s == list(range(1, len(s) + 1)) else s, dup])
    letter = [[l[0], l[1], l[2] or l[3], l[4]] for l in U["letter"]]
    chunks = {}
    for k, (row, part) in zip(U["kind"], U["ref"]):
        if k == 3:
            chunks.setdefault(row, []).extend(part)
    titles, book = {}, []
    for row, (stem, code, btitle, ctitle, n) in enumerate(U["book"]):
        titles[code] = btitle
        book.append([stem, code, ctitle, n, chunks.get(row, [])])
    return dict(format=FORMAT, verse=dict(ids=verse_ids, end=verse_end), talk=talk, letter=letter,
                book=dict(titles=titles, rows=book))


# ---------------------------------------------------------------------------------------------------------------------
# rail/** — for every work its passages from other works, with their names: what "Close in meaning" shows on a reading
# page, in one small file. Pure Python on the content of labels.json, the neighbour rows and leads.json, so that
# validate_sem.py builds every rail again from the files on disk and compares.
#
#   rail/v/<chapter>-<block>.json   verses: chapter as in verse_chapter(), block = (verse number − 1) div RAIL_VERSE_BLOCK
#   rail/t/<yymm>.json              talks: the first four characters of the talk id
#   rail/l/<yyyymm>.json            letters: the first six characters of the second part of the id (LTR_19680612_… → 196806)
#   rail/b/<n>.json                 prose chapters: FNV-1a (32 bit) of the file stem modulo RAIL_BOOK_SHARDS
#
#   { "format": 1,
#     "u":  [ passage, … ]          each passage once per file:
#             [0, unit, verse id (, last verse number of a range)]
#             [1, unit, talk id, collection, segment, segments of the talk, title, date | null, place | null, category]
#             [2, unit, letter id, recipient, date | null, place | null]
#             [3, unit, chapter stem, book code, chapter title, passage number (from 0), passages of the chapter, first words]
#     "bt": { book code: book title }                  (only when a passage of a book is in the file)
#     "r":  { work id: [n, score, n, score, …] } }     n = index into "u"; score = cosine × 255; nearest first
#
# A work without neighbours (a talk that holds no transcript) has no entry. The file of its group is written all the
# same (without entries when no work of the group has any): a page never asks for a file that is not there.
# ---------------------------------------------------------------------------------------------------------------------
def label_units(L):
    """[(kind, row, part)] in unit order, decoded from labels.json (twin: buildUnits in src/features/sem/core.ts);
       part = the segment number of a talk, the passage number (from 0) of a prose chapter."""
    out = [(0, i, 0) for i in range(len(L["verse"]["ids"]))]
    for row, t in enumerate(L["talk"]):
        segs = t[6] if isinstance(t[6], list) else list(range(1, t[6] + 1))
        out.extend((1, row, s) for s in segs)
    out.extend((2, i, 0) for i in range(len(L["letter"])))
    for row, b in enumerate(L["book"]["rows"]):
        out.extend((3, row, j) for j in range(len(b[4]) // 2))
    return out


def label_canon(L):
    """Per talk row of labels.json: the row of the recording's first file (itself unless it is a second file)."""
    row_of = {t[0]: r for r, t in enumerate(L["talk"])}
    out = []
    for r in range(len(L["talk"])):
        seen = {r}
        while True:
            n = row_of.get(L["talk"][r][7]) if L["talk"][r][7] else None
            if n is None or n in seen:
                break
            seen.add(n)
            r = n
        out.append(r)
    return out


def label_works(L, units):
    """Per unit the name of its work (twin: workKey in src/features/sem/core.ts): "v:" + the verse's chapter,
       "t:" + the talk id (of the recording's first file), "l:" + the letter id, "b:" + the chapter stem."""
    talk = ["t:" + L["talk"][c][0] for c in label_canon(L)]
    out = []
    for k, row, _ in units:
        if k == 0:
            out.append("v:" + verse_chapter(L["verse"]["ids"][row]))
        elif k == 1:
            out.append(talk[row])
        elif k == 2:
            out.append("l:" + L["letter"][row][0])
        else:
            out.append("b:" + L["book"]["rows"][row][0])
    return out


def rail_pick(us, nb_of, wkey, kind_of, limit=None):
    """What a reading page shows for the units `us` of one work: [(unit, score 0–255)], nearest first. Twin of
       neighboursOfUnits in src/features/sem/engine.ts: the best passage of every other work; the nearest limit − 3 of
       them; then one of each collection that is not among them and whose best reaches RAIL_SHARE of the nearest; then
       filled up to the limit. nb_of(unit) = its neighbours [(unit, score)] in the order of the neighbour file."""
    limit = limit or RAIL_LIMIT
    own = {wkey[i] for i in us}
    best = {}
    for u in us:
        for j, s in nb_of(u):
            w = wkey[j]
            if w in own:
                continue
            b = best.get(w)
            if b is None or s > b[1]:
                best[w] = (j, s)
    allv = sorted(best.values(), key=lambda x: (-x[1], x[0]))
    if not allv:
        return []
    top = allv[0][1]
    pick = allv[:max(1, limit - 3)]
    for k in range(len(KINDS)):
        if len(pick) >= limit or any(kind_of[x[0]] == k for x in pick):
            continue
        c = next((x for x in allv if kind_of[x[0]] == k and x[1] / 255 >= RAIL_SHARE * (top / 255)), None)
        if c:
            pick.append(c)
    for x in allv:
        if len(pick) >= limit:
            break
        if x not in pick:
            pick.append(x)
    return sorted(pick, key=lambda x: (-x[1], x[0]))


def fnv1a(s):
    """FNV-1a, 32 bit, over the UTF-8 bytes."""
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return h


_NAME_UNSAFE = re.compile(r"[^A-Za-z0-9_]")
_DIGITS = re.compile(r"[0-9]+")


def rail_file(kind, wid):
    """The rail file of a work (without "rail/" and ".json"), from its kind and id alone — twin: railFile in engine.ts."""
    def safe(x):
        return _NAME_UNSAFE.sub("_", x)
    if kind == 0:
        last = wid.split("_")[-1]
        n = int(last) if _DIGITS.fullmatch(last) else 0
        return "v/%s-%d" % (safe(verse_chapter(wid)), max(n - 1, 0) // RAIL_VERSE_BLOCK)
    if kind == 1:
        return "t/" + safe(wid[:4])
    if kind == 2:
        p = wid.split("_")
        return "l/" + safe((p[1] if len(p) > 1 else wid)[:6])
    return "b/%d" % (fnv1a(wid) % RAIL_BOOK_SHARDS)


def rail_label(L, units, j, leads, book0):
    k, row, part = units[j]
    if k == 0:
        end = L["verse"]["end"].get(str(row))
        return [0, j, L["verse"]["ids"][row]] + ([end] if end else [])
    if k == 1:
        t = L["talk"][row]
        return [1, j, t[0], t[1], part, len(t[6]) if isinstance(t[6], list) else t[6], t[2], t[3], t[4], t[5]]
    if k == 2:
        l = L["letter"][row]
        return [2, j, l[0], l[1], l[2], l[3]]
    b = L["book"]["rows"][row]
    return [3, j, b[0], b[1], b[2], part, len(b[4]) // 2, leads[j - book0]]


def rails(L, units, nb_of, leads):
    """{file name: content} of every rail file (see the head of this section)."""
    wkey = label_works(L, units)
    kind_of = [k for k, _, _ in units]
    book0 = next((i for i, k in enumerate(kind_of) if k == 3), len(units))
    ids = (L["verse"]["ids"], [t[0] for t in L["talk"]], [l[0] for l in L["letter"]], [b[0] for b in L["book"]["rows"]])
    files, slot = {}, {}
    i, n_units = 0, len(units)
    while i < n_units:
        k, row = units[i][0], units[i][1]
        e = i + 1
        while e < n_units and units[e][0] == k and units[e][1] == row:
            e += 1
        pick = rail_pick(range(i, e), nb_of, wkey, kind_of)
        # the file of a group is written even when none of its works has anything close: a page never asks for a file
        # that is not there (a work without an entry in its file has no "Close in meaning")
        name = rail_file(k, ids[k][row])
        f = files.setdefault(name, dict(format=FORMAT, u=[], r={}))
        if pick:
            sl = slot.setdefault(name, {})
            flat = []
            for j, sc_ in pick:
                if j not in sl:
                    sl[j] = len(f["u"])
                    lab = rail_label(L, units, j, leads, book0)
                    f["u"].append(lab)
                    if lab[0] == 3:
                        f.setdefault("bt", {})[lab[3]] = L["book"]["titles"][lab[3]]
                flat += [sl[j], sc_]
            f["r"][ids[k][row]] = flat
        i = e
    return files


# The link code the source's conversion left in the texts ("[[bg/4/9|[Bg. 4.9] ]]") read as its label, as the reading
# pages show it (WIKI and WIKI_OPEN of readLinks in src/lib/refs.ts; brackets do not count when a page looks for words).
# Counted 6 Dec 2026: 10 of the 2,165 first words held such code; with it, the page did not find them whole.
_WIKI = re.compile(r"\[\[([^\s\]\[|]+)\|\s*((?:[^\]\[]|\[[^\]\[]*\])*?)(\]*)\s*\]\]")
_WIKI_OPEN = re.compile(r"\[\[[^\s\]\[|]+\|")


def lead_of(text):
    """The first words of a passage on one line, at most LEAD_CHARS characters, link code read as its label: what a link
       to it carries, so that the reading page can find the place (the prose reader has no anchors inside a chapter)."""
    if "[[" in text:
        text = _WIKI_OPEN.sub("", _WIKI.sub(lambda m: m.group(2).strip(), text))
    t = " ".join(text.split())
    if len(t) <= LEAD_CHARS:
        return t
    cut = t.rfind(" ", 0, LEAD_CHARS + 1)
    return t[:cut if cut >= LEAD_CHARS // 2 else LEAD_CHARS]


def year_of(d):
    m = re.match(r"(\d{4})", d or "")
    return int(m.group(1)) if m else 0


# ---------------------------------------------------------------------------------------------------------------------
# files
# ---------------------------------------------------------------------------------------------------------------------
def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def gz_size(path):
    with open(path, "rb") as f:
        return len(gzip.compress(f.read(), 6))


def write_json(path, obj, pretty=False):
    with open(path, "w", encoding="utf-8") as f:
        if pretty:
            json.dump(obj, f, ensure_ascii=False, indent=1)
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


FIRST_QUERY = ["manifest.json", "words.txt", "wvec.bin", "uvec.bin", "umeta.bin", "labels.json"]


def build(a):
    import numpy as np
    from scipy import sparse
    work = a.work
    os.makedirs(work, exist_ok=True)
    sid = stage3_id()
    stamp = os.path.join(work, "stage3.txt")
    tag = "%s limit=%s lists=%s units=2" % (sid, a.limit, lists_id())
    if os.path.isfile(stamp) and open(stamp).read().strip() != tag:
        log("the mirror or the lists changed since the work folder was filled — starting it afresh")
        for f in os.listdir(work):
            p = os.path.join(work, f)
            if os.path.isfile(p):
                os.remove(p)
    with open(stamp, "w") as f:
        f.write(tag + "\n")

    U = cached(os.path.join(work, "units.pkl"), lambda: read_units(limit=a.limit))
    N = len(U["kind"])
    kinds = np.array(U["kind"], np.int8)
    log("units: %d (%s)" % (N, ", ".join("%s %d" % (k, (kinds == i).sum()) for i, k in enumerate(KINDS))))
    T = cached(os.path.join(work, "tokens.pkl"), lambda: tokenize_all(U))
    vocab, cnt = T["vocab"], T["cnt"]
    log("tokens: %d, distinct words %d" % (len(T["ids"]), len(vocab)))

    kv, kept = get_model(a, T, sid)

    stems, w2s = stem_table(vocab, cnt)
    C, CS = count_matrices(T, w2s, len(stems))
    Q, scale, df, dropped = bm25_impacts(CS)
    log("stems: %d; dropped (in more than %d%% of the units): %d — %s" % (
        len(stems), DROP_DF * 100, dropped.sum(), " ".join(stems[j] for j in np.flatnonzero(dropped))))

    X, has, E, valid, nknown = meaning_vectors(kv, T, C)
    dup_rows = {row for row, t in enumerate(U["talk"]) if t[7]}
    dup = np.array([k == 1 and row in dup_rows for k, (row, _) in zip(U["kind"], U["ref"])])
    log("meaning vectors: %d of %d units (the rest have fewer than %d words with a vector); %d units of duplicate talks"
        % (valid.sum(), N, MIN_TOKENS, dup.sum()))

    out = os.path.abspath(a.out)
    tmp = out + ".tmp"
    if os.path.exists(tmp):
        shutil.rmtree(tmp)
    os.makedirs(tmp)

    # ---- words.txt + wvec.bin
    order = np.argsort(-cnt, kind="stable")
    dense_list = [i for i in order.tolist() if has[i]]
    dense_ok = np.zeros(len(vocab), bool)
    dense_ok[dense_list[:DENSE_WORDS] if DENSE_WORDS else dense_list] = True
    by_stem = [[] for _ in stems]
    for i in order.tolist():                       # within a stem: commonest word first
        by_stem[w2s[i]].append(i)
    lines, dense_rows = [], []
    for ws in by_stem:
        d = [i for i in ws if dense_ok[i]]
        r = [i for i in ws if not dense_ok[i]]
        dense_rows.extend(d)
        lines.append(" ".join(vocab[i] for i in d) + ("|" + " ".join(vocab[i] for i in r) if r else ""))
    with open(os.path.join(tmp, "words.txt"), "w", encoding="ascii", newline="\n") as f:
        f.write("\n".join(lines))
    WQ, ws_ = quant_rows(X[dense_rows], 8)
    with open(os.path.join(tmp, "wvec.bin"), "wb") as f:
        f.write(ws_.astype("<f4").tobytes())
        f.write(WQ.tobytes())
    log("words.txt: %d words in %d stem lines; wvec.bin: %d word vectors" % (len(vocab), len(stems), len(dense_rows)))

    # ---- uvec.bin, umeta.bin
    UQ, _ = quant_rows(E, UNIT_BITS)
    UQ[~valid] = 0
    with open(os.path.join(tmp, "uvec.bin"), "wb") as f:
        f.write(pack4(UQ).tobytes() if UNIT_BITS == 4 else UQ.tobytes())
    year = np.zeros(N, np.uint8)
    for i, (k, (row, _)) in enumerate(zip(U["kind"], U["ref"])):
        if k == 1:
            y = year_of(U["talk"][row][3] or U["talk"][row][4])
        elif k == 2:
            y = year_of(U["letter"][row][2] or U["letter"][row][3])
        else:
            y = 0
        year[i] = y - 1900 if 1900 < y < 2155 else 0

    # ---- neighbours
    Xt, nonempty = tfidf(CS, df, dropped)
    thin = np.array(thin_units(U), bool)
    head = np.array(heading_units(U), bool)
    apart = {row for row, l in enumerate(U["letter"]) if l[5] in NB_NOT_TARGET}
    digest = np.array([k == 2 and row in apart for k, (row, _) in zip(U["kind"], U["ref"])], bool)
    ok = valid & ~dup & nonempty & ~thin & ~digest & ~head
    log("talk segments that hold no transcript (no neighbours, nobody's neighbour): %d in %d talks; prose sections that "
        "hold only a heading (likewise): %d; letter files that are compilations (never a neighbour): %d" % (
            thin.sum(), len({U["ref"][i][0] for i in np.flatnonzero(thin)}), head.sum(), digest.sum()))
    group = unit_groups(U)
    t = time.time()
    nb, sc, knn_i, knn_d, twins = neighbours(Xt, ok, group, U["kind"])
    nb[thin | head] = 65535
    sc[thin | head] = 0
    log("neighbours: %.0fs; %d candidates skipped as the same text elsewhere; units with fewer than %d: %d" % (
        time.time() - t, twins, NB_K, int((nb[ok][:, :NB_K] == 65535).any(1).sum())))
    shards = nb_shards(group, N)
    os.makedirs(os.path.join(tmp, "nb"))
    for s, (lo, hi) in enumerate(shards):
        with open(os.path.join(tmp, "nb", "%02d.bin" % s), "wb") as f:
            f.write(nb[lo:hi].astype("<u2").tobytes())
            f.write(sc[lo:hi].tobytes())

    # ---- postings
    psizes = write_postings(tmp, Q, scale, dropped)
    log("postings: %d files, %.1f MB, largest %d kB" % (len(psizes), sum(psizes) / 1e6, max(psizes) // 1000))

    # ---- map + regions
    t = time.time()
    idx, Y = make_map(knn_i, knn_d, ok, E, a.threads)
    lo_, hi_ = Y.min(0), Y.max(0)
    k = 65534 / max(hi_ - lo_)
    P = np.round((Y - lo_) * k).astype(np.int64)
    mp = np.full((N, 2), 65535, np.uint16)
    mp[idx] = P
    with open(os.path.join(tmp, "map.bin"), "wb") as f:
        f.write(mp.astype("<u2").tobytes())
    lab, regions = make_clusters(P.astype(np.float64), idx, CS, dropped, stems, w2s, T, U["kind"], U["text"])
    cl = np.full(N, 255, np.uint8)
    cl[idx] = lab
    with open(os.path.join(tmp, "cluster.bin"), "wb") as f:
        f.write(cl.tobytes())
    write_json(os.path.join(tmp, "clusters.json"), dict(format=FORMAT, k=CLUSTERS, width=int(P[:, 0].max()) + 1,
                                                        height=int(P[:, 1].max()) + 1, clusters=regions), pretty=True)
    log("map + %d regions: %.0fs" % (CLUSTERS, time.time() - t))

    flags = (valid.astype(np.uint8) * 1) | (dup.astype(np.uint8) * 2) | (ok.astype(np.uint8) * 4)
    with open(os.path.join(tmp, "umeta.bin"), "wb") as f:
        f.write(year.tobytes())
        f.write(flags.tobytes())
    L = labels(U)
    write_json(os.path.join(tmp, "labels.json"), L)

    # ---- leads.json and rail/**
    leads = [lead_of(t) for k, t in zip(U["kind"], U["text"]) if k == 3]
    write_json(os.path.join(tmp, "leads.json"), dict(format=FORMAT, first=int(np.flatnonzero(kinds == 3)[0]) if leads else N, lead=leads))
    units = label_units(L)
    if len(units) != N or any(u[0] != k for u, k in zip(units, U["kind"])):
        raise SystemExit("[sem] labels.json does not describe the units in their order")
    nbl, scl = nb.tolist(), sc.tolist()
    R = rails(L, units, lambda i: [(j, s) for j, s in zip(nbl[i], scl[i]) if j != 65535], leads)
    for name, obj in R.items():
        p = os.path.join(tmp, "rail", name + ".json")
        os.makedirs(os.path.dirname(p), exist_ok=True)
        write_json(p, obj)
    rail_works = sum(len(f["r"]) for f in R.values())
    log("rail: %d works in %d files (%d passages named, %d shown)" % (
        rail_works, len(R), sum(len(f["u"]) for f in R.values()), sum(len(r) // 2 for f in R.values() for r in f["r"].values())))

    # ---- manifest (without eval and files), evaluation, then the final manifest
    counts = dict(units=N, **{k: int((kinds == i).sum()) for i, k in enumerate(KINDS)},
                  with_vector=int(valid.sum()), duplicate_talk_units=int(dup.sum()), neighbour_sources=int(ok.sum()),
                  thin_units=int(thin.sum()), heading_units=int(head.sum()), not_target_units=int(digest.sum()),
                  rail_works=rail_works, rail_files=len(R),
                  on_map=int(len(idx)), words=len(vocab), stems=len(stems), dropped_stems=int(dropped.sum()),
                  dense_words=len(dense_rows), postings=int(sum(Q.indptr[j + 1] - Q.indptr[j] for j in range(Q.shape[1]) if not dropped[j])),
                  tokens=int(len(T["ids"])))
    starts = [0]
    for i in range(len(KINDS)):
        starts.append(starts[-1] + counts[KINDS[i]])
    man = dict(
        format=FORMAT, built=datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        stage3=sid, dims=int(kv.vector_size), kinds=KINDS,
        ranges={k: [starts[i], starts[i + 1]] for i, k in enumerate(KINDS)}, counts=counts,
        model=dict(
            tokenizer="NFD, combining marks U+0300–U+036F removed; runs of A–Z a–z, lower-cased; one-letter words dropped",
            stemmer="Snowball English (snowballstemmer %s)" % _version("snowballstemmer"),
            lexical=dict(kind="BM25 over stems", k1=BM25_K1, b=BM25_B, dropped_df_share=DROP_DF,
                         dropped=[stems[j] for j in np.flatnonzero(dropped)], dropped_ids=np.flatnonzero(dropped).tolist(),
                         impacts="uint8 per stem (impact × scale)",
                         shards=POST_SHARDS),
            dense=dict(kind="SIF-weighted mean of skip-gram word vectors, common direction removed",
                       word2vec=dict(W2V, library=kept.get("library"), trained_words=len(kv), trained=kept.get("trained"),
                                     trained_on=kept.get("stage3"), token_cover=kept.get("cover_now"),
                                     sha256=(kept.get("sha256") or {}).get("w2v.f32")),
                       sif_a=SIF_A, pcs_removed=NPC, min_tokens=MIN_TOKENS, word_bits=8, unit_bits=UNIT_BITS,
                       dense_words=len(dense_rows)),
            fusion=dict(lexical=FUSE_LEX, dense=round(1 - FUSE_LEX, 3),
                        rule="score = 0.8 · word score / best word score of the query (1 when none) + 0.2 · cosine; "
                             "units without a meaning vector and units of duplicate talks are not ranked"),
            neighbours=dict(kind="tf-idf cosine over stems (1 + ln tf, smooth idf, dropped stems weigh 0)", k=NB_K,
                            extra=NB_EXTRA, extra_min=NB_EXTRA_MIN, width=NB_K + NB_EXTRA * (len(KINDS) - 1),
                            layout="per unit: k nearest, then extra per other collection in the order verse, talk, "
                                   "letter, book (own collection skipped); u16 indices (65535 = none), then u8 scores",
                            work="a talk (the two files of one recording are one work), a letter, a prose chapter; "
                                 "for a verse its chapter",
                            candidates=NB_CAND, twin=NB_TWIN, same_work=NB_SAME_WORK, score="uint8 = cosine × 255",
                            min_spoken=NB_MIN_SPOKEN, min_talk=NB_MIN_TALK, not_target=list(NB_NOT_TARGET),
                            min_book=NB_MIN_BOOK,
                            apart="a talk segment with fewer than min_spoken transcribed tokens (outside [notes], "
                                  "(notes) and speaker marks), and every segment of a talk with fewer than min_talk in "
                                  "all, has no neighbours and is nobody's neighbour; so has every passage of a prose "
                                  "section with fewer than min_book tokens in all (a title page); letter files whose "
                                  "source_subtype is in not_target are nobody's neighbour",
                            shards=[[lo, hi] for lo, hi in shards]),
            map=dict(kind="UMAP (umap-learn %s) on the 15-nearest tf-idf graph" % _version("umap"), **MAP,
                     scale="both axes × the same factor, 0…65534; 65535 = not on the map"),
            clusters=dict(kind="k-means on the map coordinates (scikit-learn %s)" % _version("sklearn"), k=CLUSTERS,
                          seed=CLUSTER_SEED, terms="largest p·ln(p/p0) over stems in ≥ 5 % of the region's units, "
                                                   "p0 = the share expected from the region's mix of collections; label: "
                                                   "the first three, at most one of them a Sanskrit word")),
        chunking=dict(words=CHUNK_WORDS, hard=CHUNK_HARD),
    )
    write_json(os.path.join(tmp, "manifest.json"), man, pretty=True)
    if not a.no_eval:
        import eval_sem as EV
        t = time.time()
        man["eval"] = EV.evaluate(tmp, U, work, C=C, log=log)
        log("evaluation: %.0fs" % (time.time() - t))

    # ---- sizes and checksums (manifest last)
    files = {}
    for dp, _, fs in os.walk(tmp):
        for fn in sorted(fs):
            p = os.path.join(dp, fn)
            rel = os.path.relpath(p, tmp).replace(os.sep, "/")
            if rel != "manifest.json":
                files[rel] = dict(bytes=os.path.getsize(p), sha256=sha256_file(p))
    # the rail files are many and small: the manifest carries their number, their weight and one checksum over all
    rf = sorted(r for r in files if r.startswith("rail/"))
    man["rail"] = dict(
        limit=RAIL_LIMIT, share=RAIL_SHARE, verse_block=RAIL_VERSE_BLOCK, book_shards=RAIL_BOOK_SHARDS,
        works=rail_works, files=len(rf), bytes=sum(files[r]["bytes"] for r in rf),
        largest=max([files[r]["bytes"] for r in rf] or [0]),
        sha256=hashlib.sha256("".join("%s %s\n" % (r, files[r]["sha256"]) for r in rf).encode()).hexdigest(),
        layout="rail/v/<chapter>-<(verse number − 1) div verse_block>.json · rail/t/<first 4 characters of the talk id>.json · "
               "rail/l/<first 6 characters of the second part of the letter id>.json · rail/b/<FNV-1a of the chapter stem "
               "mod book_shards>.json; characters other than A–Z a–z 0–9 _ become _; sha256 = SHA-256 of the lines "
               "'<path> <SHA-256 of the file>\\n' in path order")
    rail_total = sum(files[r]["bytes"] for r in rf)
    for r in rf:
        del files[r]
    man["files"] = dict(sorted(files.items()))
    fq = [f for f in FIRST_QUERY if f != "manifest.json"]
    post = sorted(psizes)
    man["first_query"] = dict(
        files=FIRST_QUERY, raw=sum(files[f]["bytes"] for f in fq), gzip=sum(gz_size(os.path.join(tmp, f)) for f in fq),
        postings_file_median=post[len(post) // 2], postings_file_max=post[-1],
        note="plus manifest.json and one postings file per distinct stem of the query (stem id mod %d)" % POST_SHARDS)
    write_json(os.path.join(tmp, "manifest.json"), man, pretty=True)
    mb = man["first_query"]
    log("first query: %.2f MB raw, %.2f MB gzip (+ manifest, + %d–%d kB per postings file)" % (
        mb["raw"] / 1e6, mb["gzip"] / 1e6, post[0] // 1000, post[-1] // 1000))

    import validate_sem as VS
    errors = VS.validate(tmp, mirror=MIRROR)
    if errors:
        for e in errors[:40]:
            log("INVALID: " + e)
        raise SystemExit("[sem] the new files failed validation; %s left as it was (new files in %s)" % (out, tmp))
    if os.path.exists(out):
        old = out + ".old"
        if os.path.exists(old):
            shutil.rmtree(old)
        os.replace(out, old)
        os.replace(tmp, out)
        shutil.rmtree(old)
    else:
        os.replace(tmp, out)
    log("written: %s (%d files and %d rail files, %.1f MB)" % (
        out, len(files) + 1, len(rf), (sum(f["bytes"] for f in files.values()) + rail_total) / 1e6))


def _version(mod):
    try:
        from importlib.metadata import version
        return version({"sklearn": "scikit-learn", "umap": "umap-learn"}.get(mod, mod))
    except Exception:  # noqa: BLE001
        return "?"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=os.path.join(INDEX, "sem"))
    ap.add_argument("--work", default=os.environ.get("SEM_WORK") or None,
                    help="keep intermediate files here (default: $SEM_WORK, else a temporary folder)")
    ap.add_argument("--threads", type=int, default=3)
    ap.add_argument("--limit", type=int, default=None, help="sample build: at most this many items per list/chapter")
    ap.add_argument("--no-eval", action="store_true")
    ap.add_argument("--retrain", action="store_true", help="train the word vectors anew and replace the kept model")
    ap.add_argument("--model-dir", default=MODEL_DIR, help="where the kept model lives (default: scripts/sem/model, or $SEM_MODEL_DIR)")
    a = ap.parse_args()
    miss = missing_deps()
    if miss:   # exit 3 = skipped, nothing written: build_all.py records nothing and keeps sem stale (finding A10c-06)
        print("[sem] skipped (exit 3): missing Python packages %s — the files in %s were left as they are.\n"
              "      pip install --user numpy scipy gensim scikit-learn umap-learn snowballstemmer" % (", ".join(miss), a.out))
        return EXIT_SKIPPED
    if os.environ.get("PYTHONHASHSEED") != "0":       # gensim seeds each word's start vector from hash(word)
        os.execve(sys.executable, [sys.executable] + sys.argv, dict(os.environ, PYTHONHASHSEED="0"))
    for v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "NUMBA_NUM_THREADS"):
        os.environ[v] = str(a.threads)
    sys.path.insert(0, HERE)
    if a.work:
        build(a)
    else:
        with tempfile.TemporaryDirectory(prefix="sem-work-") as w:
            a.work = w
            build(a)
    return 0


if __name__ == "__main__":
    sys.exit(main())
