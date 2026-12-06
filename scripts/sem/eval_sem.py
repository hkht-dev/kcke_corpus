#!/usr/bin/env python3
"""Search by meaning — evaluation.  Which ranking, which sizes?  Decided by measurement (results: docs/SEM_NOTES.md).

    python3 scripts/sem/eval_sem.py --work DIR shipped [--dir D]   score the files that ship (public/index/sem by default)
                                                                   exactly as the browser does (src/features/sem/core.ts)
    python3 scripts/sem/eval_sem.py --work DIR candidates          the comparison that chose the ranking (float vectors,
                                                                   no quantisation; needs the work folder of a build)
    python3 scripts/sem/eval_sem.py --work DIR read [--dir D]      print the top 10 of every paraphrase query, to be read
    python3 scripts/sem/eval_sem.py --work DIR twin [--out F]      write 500 random passages + their Python tokens for the
                                                                   tokenizer twin test (node scripts/sem/twin_test.mjs F)
    python3 scripts/sem/eval_sem.py --work DIR testset             show the question test
    python3 scripts/sem/eval_sem.py --work DIR page [--dir D]      what the page does with the ranking, on the same two
                                                                   tests: one card per work and the collections in turn
                                                                   (arrange in src/features/sem/core.ts), and the share
                                                                   of a thought's words under which the page says "No
                                                                   close passage" (COVER_FLOOR in engine.ts)

DIR is the --work folder of scripts/sem/build_sem.py (units, tokens, word vectors; the test sets are cached there too).

Two tests, both scored over all ~52,800 units:

1. Question test (not ours): the knowledge digest (public/kg/unit/**, AI-extracted, pending review) lists for every part
   of the corpus the questions that part answers. A question is a query; the part it was extracted from is the passage a
   good ranking should bring up: is it among the 1 / 10 / 50 best?  verses: the verse · talks: that segment · letters:
   the letter · books: the chunk(s) of ours that overlap the stage 4 chunk. The questions were written from the passage
   and reuse its words, so this test favours word matching; it is hard and slightly unfair (many passages answer "What
   is the soul?"), so the numbers compare rankings, they promise nothing to the reader.
2. Paraphrase test (ours, scripts/sem/paraphrase_test.json): 60 thoughts in plain modern English that avoid the key
   words of the passages they are about; relevant passages found by rules and checked by reading. Scored: share of
   relevant passages in the top 10 (P@10), and how often at least one is there (S@10).

Next to the shipped ranking: "words" = BM25 over unstemmed words (k1 1.2, b 0.75; every query word optional) — the
word-search baseline — and the two halves of the shipped ranking alone. Differences come with a paired bootstrap 95 %
interval and the count of queries won / lost.

Neighbours ("Close in meaning") are checked with public/index/xref: a talk segment, letter or purport that cites a verse
should have that verse among its 12 neighbours more often than chance (12 / ~50,000).
"""
import argparse
import json
import os
import random
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_sem as B  # noqa: E402

KG = B._loc("KG_DIR", B.OUT_ROOT, "public", "kg")
PARA = os.path.join(B.HERE, "paraphrase_test.json")


def log(msg):
    B.log(msg)


# --------------------------------------------------------------------------------------------------------------------
# the test sets
# --------------------------------------------------------------------------------------------------------------------
def unit_lookup(U):
    """Maps from the ids of the corpus to unit indices."""
    L = dict(verse={}, seg={}, talk={}, letter={}, book={})
    for i, (k, (row, part)) in enumerate(zip(U["kind"], U["ref"])):
        if k == 0:
            L["verse"][U["verse"][row][0]] = i
        elif k == 1:
            tid = U["talk"][row][0]
            L["seg"][(tid, part)] = i
            L["talk"].setdefault(tid, []).append(i)
        elif k == 2:
            L["letter"][U["letter"][row][0]] = i
        else:
            L["book"].setdefault(U["book"][row][0], []).append((i, part[0], part[1]))
    return L


def build_testset(U, per_kind=1500, seed=7):
    """[(question, kind index, [target unit indices])] — a fixed random sample of the digest's questions."""
    rnd = random.Random(seed)
    L = unit_lookup(U)
    worded = lambda q: isinstance(q, str) and " " in q.strip() and len(q) > 12   # ~6 % of the talk entries are ids
    out = []
    # verses, letters: one part per unit
    for kind, folder, table in ((0, "v", L["verse"]), (2, "t", L["letter"])):
        pool = []
        for uid, ui in sorted(table.items()):
            p = os.path.join(KG, "unit", folder, uid + ".json")
            if not os.path.isfile(p):
                continue
            qs = [q for part in B.read_json(p)["parts"] for q in part.get("questions") or [] if worded(q)]
            if qs:
                pool.append((uid, ui, qs))
        rnd.shuffle(pool)
        if len(pool) > per_kind:                            # verses: one question from each of a random sample
            out.extend((rnd.choice(qs), kind, [ui]) for uid, ui, qs in pool[:per_kind])
        else:                                               # letters: few have questions — take every one
            out.extend((q, kind, [ui]) for uid, ui, qs in pool for q in qs)
    # talks: the segment is named
    pool = []
    for tid in sorted(L["talk"]):
        p = os.path.join(KG, "unit", "l", tid + ".json")
        if not os.path.isfile(p):
            continue
        for part in B.read_json(p)["parts"]:
            qs = [q for q in part.get("questions") or [] if worded(q)]
            ui = L["seg"].get((tid, part.get("seg")))
            if qs and ui is not None:
                pool.append((ui, qs))
    rnd.shuffle(pool)
    for ui, qs in pool[:per_kind]:
        out.append((rnd.choice(qs), 1, [ui]))
    # books: the stage 4 chunk (seg = chunk_index + 1 of the stage 3 file) → our chunks that overlap it
    pool = []
    books = {row[0]: row[1] for row in U["book"]}
    for stem in sorted(L["book"]):
        p = os.path.join(KG, "unit", "b", stem + ".json")
        if not os.path.isfile(p):
            continue
        parts = [part for part in B.read_json(p)["parts"] if any(worded(q) for q in part.get("questions") or [])]
        if not parts:
            continue
        raw = B.read_json(os.path.join(B.MIRROR, "other_texts", books[stem], stem + ".json"))
        full = B.chapter_text(raw)
        spans, pos = {}, 0
        for c in raw.get("chunks") or []:
            at = full.find(c.get("text") or "", pos)
            if at < 0:
                continue
            spans[int(c["chunk_index"]) + 1] = (B.u16len(full[:at]), B.u16len(full[:at + len(c["text"])]))
            pos = at + len(c["text"])
        for part in parts:
            sp = spans.get(part.get("seg"))
            if not sp:
                continue
            hit = [i for i, a, e in L["book"][stem] if min(e, sp[1]) - max(a, sp[0]) >= 0.25 * min(e - a, sp[1] - sp[0])]
            if hit:
                pool.append((hit, [q for q in part["questions"] if worded(q)]))
    for hit, qs in pool:                                    # books: few chunks have questions — take every one
        out.extend((q, 3, hit) for q in qs)
    return out[:len(out) if len(pool) <= per_kind else None]


def xref_pairs(U, n=6000, seed=11):
    """[(kind, unit index of a talk segment (L) / letter (T) / purport (V), unit index of the verse it cites)]."""
    L = unit_lookup(U)
    rnd = random.Random(seed)
    pairs = []
    xdir = os.path.join(B.INDEX, "xref")
    for f in sorted(os.listdir(xdir)):
        for verse, entries in B.read_json(os.path.join(xdir, f)).items():
            vi = L["verse"].get(verse)
            if vi is None:
                continue
            for kind, sid, seg in entries:
                if kind == "L":
                    ui = L["seg"].get((sid, seg))
                elif kind == "T":
                    ui = L["letter"].get(sid)
                elif kind == "V":
                    ui = L["verse"].get(sid)
                else:
                    ui = None
                if ui is not None and ui != vi:
                    pairs.append((kind, ui, vi))
    rnd.shuffle(pairs)
    out, quota = [], {"L": n // 2, "T": n // 4, "V": n // 4}
    for kind, ui, vi in pairs:
        if quota[kind] > 0:
            quota[kind] -= 1
            out.append((kind, ui, vi))
    return out


def paraphrase_set(U):
    """[(id, query, set of unit indices)] from scripts/sem/paraphrase_test.json."""
    keys = {k: i for i, k in enumerate(B.unit_keys(U))}
    P = B.read_json(PARA)
    out, missing = [], 0
    for q in P["queries"]:
        rel = {keys[k] for k in q["relevant"] if k in keys}
        missing += len(q["relevant"]) - len(rel)
        out.append((q["id"], q["q"], rel))
    if missing:
        log("paraphrase test: %d relevant passages are not units of this build (the mirror changed?)" % missing)
    return out


def load(work, U=None):
    U = U or B.cached(os.path.join(work, "units.pkl"), B.read_units)
    tests = B.cached(os.path.join(work, "tests.pkl"), lambda: build_testset(U))
    pairs = B.cached(os.path.join(work, "xref.pkl"), lambda: xref_pairs(U))
    return U, tests, pairs, paraphrase_set(U)


# --------------------------------------------------------------------------------------------------------------------
# the shipped files, read and scored the way the browser does (twin of src/features/sem/core.ts)
# --------------------------------------------------------------------------------------------------------------------
def read_varints(buf, p, n):
    """n LEB128 numbers from buf[p:] → (values as int64, position after them). Values here are below 2**21."""
    b = np.frombuffer(buf, np.uint8, min(len(buf) - p, 3 * n), offset=p)
    ends = np.flatnonzero(b < 128)[:n]
    if len(ends) < n:
        raise ValueError("truncated varints")
    starts = np.concatenate([[0], ends[:-1] + 1]).astype(np.int64)
    ln = ends - starts + 1
    if n and ln.max() > 3:
        raise ValueError("varint longer than 3 bytes")
    v = (b[starts] & 0x7F).astype(np.int64)
    m = ln > 1
    v[m] |= (b[starts[m] + 1] & 0x7F).astype(np.int64) << 7
    m = ln > 2
    v[m] |= (b[starts[m] + 2] & 0x7F).astype(np.int64) << 14
    return v, (p + int(ends[-1]) + 1) if n else p


class Shipped:
    def __init__(self, d):
        from scipy import sparse
        self.d = d
        man = B.read_json(os.path.join(d, "manifest.json"))
        self.man = man
        N, D = man["counts"]["units"], man["dims"]
        self.N, self.D = N, D
        self.word = {}                                       # word → (stem id, dense row or -1)
        rows = 0
        with open(os.path.join(d, "words.txt"), encoding="ascii") as f:
            lines = f.read().split("\n")
        for sid, line in enumerate(lines):
            dense, _, rest = line.partition("|")
            for w in dense.split(" ") if dense else []:
                self.word[w] = (sid, rows)
                rows += 1
            for w in rest.split(" ") if rest else []:
                self.word[w] = (sid, -1)
        self.n_stems = len(lines)
        with open(os.path.join(d, "wvec.bin"), "rb") as f:
            raw = f.read()
        sc = np.frombuffer(raw, "<f4", rows)
        self.wv = np.frombuffer(raw, np.int8, rows * D, offset=4 * rows).reshape(rows, D).astype(np.float32) * sc[:, None]
        with open(os.path.join(d, "uvec.bin"), "rb") as f:
            raw = f.read()
        if man["model"]["dense"]["unit_bits"] == 4:
            b = np.frombuffer(raw, np.uint8).reshape(N, D // 2)
            Q = np.empty((N, D), np.int8)
            Q[:, 0::2] = (b >> 4).astype(np.int8) - 8
            Q[:, 1::2] = (b & 15).astype(np.int8) - 8
        else:
            Q = np.frombuffer(raw, np.int8).reshape(N, D)
        Uf = Q.astype(np.float32)
        self.qnorm = np.linalg.norm(Uf, axis=1)
        self.uv = Uf / np.maximum(self.qnorm, 1e-9)[:, None]
        with open(os.path.join(d, "umeta.bin"), "rb") as f:
            raw = f.read()
        self.year = np.frombuffer(raw, np.uint8, N)
        self.flags = np.frombuffer(raw, np.uint8, N, offset=N)
        self.rankable = ((self.flags & 1) > 0) & ((self.flags & 2) == 0)
        r_, c_, v_ = [], [], []
        self.shard_bytes = []
        for k in range(man["model"]["lexical"]["shards"]):
            with open(os.path.join(d, "post", "%03d.bin" % k), "rb") as f:
                buf = f.read()
            self.shard_bytes.append(len(buf))
            n = int(np.frombuffer(buf, "<u4", 1)[0])
            head = np.frombuffer(buf, "<u4", 4 * n, offset=4).reshape(n, 4)
            scales = head[:, 3].copy().view("<f4")
            base = 4 + 16 * n
            for (stem, off, cnt, _), s in zip(head.tolist(), scales.tolist()):
                gaps, p = read_varints(buf, base + off, cnt)
                imp = np.frombuffer(buf, np.uint8, cnt, offset=p)
                r_.append(np.cumsum(gaps))
                c_.append(np.full(cnt, stem, np.int64))
                v_.append(imp.astype(np.float32) * np.float32(s))
        self.L = sparse.csc_matrix((np.concatenate(v_), (np.concatenate(r_), np.concatenate(c_))), shape=(N, self.n_stems))
        self.L.sum_duplicates()

    def parse(self, q):
        ws = B.words(q)
        known = [w for w in ws if w in self.word]
        unknown = [w for w in ws if w not in self.word]
        stems = sorted({self.word[w][0] for w in known})
        rows = [self.word[w][1] for w in known if self.word[w][1] >= 0]
        return stems, rows, unknown

    def halves(self, q):
        stems, rows, _ = self.parse(q)
        lex = np.asarray(self.L[:, stems].sum(1)).ravel() if stems else np.zeros(self.N, np.float32)
        cos = np.zeros(self.N, np.float32)
        if rows:
            v = self.wv[rows].sum(0)
            n = np.linalg.norm(v)
            if n > 1e-12:
                cos = self.uv @ (v / n)
        return lex, cos

    def fuse(self, lex, cos):
        w = self.man["model"]["fusion"]["lexical"]
        mx = lex.max()
        return w * lex / (mx if mx > 0 else 1.0) + (1 - w) * cos

    def scores(self, q):
        lex, cos = self.halves(q)
        s = self.fuse(lex, cos)
        return np.where(self.rankable, s, -np.inf)

    def neighbours(self, extra=False):
        """N × 12 nearest (65535 = none) and their scores from the nb/*.bin files; extra=True: all slots (12 nearest,
           then the best of each other collection)."""
        M = self.man["model"]["neighbours"]
        K, Wd = M["k"], M["width"]
        nb = np.full((self.N, Wd), 65535, np.int64)
        sc = np.zeros((self.N, Wd), np.uint8)
        for s, (lo, hi) in enumerate(M["shards"]):
            with open(os.path.join(self.d, "nb", "%02d.bin" % s), "rb") as f:
                raw = f.read()
            n = (hi - lo) * Wd
            nb[lo:hi] = np.frombuffer(raw, "<u2", n).reshape(hi - lo, Wd)
            sc[lo:hi] = np.frombuffer(raw, np.uint8, n, offset=2 * n).reshape(hi - lo, Wd)
        return (nb, sc) if extra else (nb[:, :K], sc[:, :K])


# --------------------------------------------------------------------------------------------------------------------
# scoring
# --------------------------------------------------------------------------------------------------------------------
def words_bm25(C, k1=1.2, b=0.75):
    """BM25 over unstemmed words: the word-search baseline. C = units × words counts (csr)."""
    from scipy import sparse
    N = C.shape[0]
    dl = np.asarray(C.sum(1)).ravel()
    df = np.diff(C.tocsc().indptr)
    idf = np.log(1 + (N - df + 0.5) / (df + 0.5))
    M = C.tocoo()
    w = M.data * (k1 + 1) / (M.data + k1 * (1 - b + b * dl[M.row] / dl.mean())) * idf[M.col]
    return sparse.csc_matrix((w.astype(np.float32), (M.row, M.col)), shape=C.shape)


def rank_of(s, targets, rankable):
    best = max(s[t] if rankable[t] else -np.inf for t in targets)
    if not np.isfinite(best):
        return 10 ** 9
    return int(((s > best) & rankable).sum()) + 1


def table(ranks, kinds):
    ranks, kinds = np.asarray(ranks), np.asarray(kinds)

    def t(m):
        r = ranks[m]
        return dict(n=int(m.sum()), r1=round(float((r <= 1).mean()), 4), r10=round(float((r <= 10).mean()), 4),
                    r50=round(float((r <= 50).mean()), 4), mrr=round(float((1.0 / r).mean()), 4))
    out = dict(all=t(np.ones(len(ranks), bool)))
    for i, name in enumerate(B.KINDS):
        if (kinds == i).any():
            out[name] = t(kinds == i)
    return out


def top10(s):
    top = np.argpartition(-s, 10)[:10]
    return top[np.argsort(-s[top], kind="stable")]


def bootstrap(a, b, n=2000, seed=0):
    """Paired bootstrap of mean(a) − mean(b): the difference with its 95 % interval, and queries won / lost."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = a - b
    rng = np.random.default_rng(seed)
    m = d[rng.integers(0, len(d), size=(n, len(d)))].mean(1)
    return dict(diff=round(float(d.mean()), 4), lo=round(float(np.percentile(m, 2.5)), 4),
                hi=round(float(np.percentile(m, 97.5)), 4), won=int((d > 0).sum()), lost=int((d < 0).sum()))


def evaluate(d, U, work, C=None, log=log):
    """Every number of the manifest's "eval": question test, paraphrase test, neighbours."""
    U, tests, pairs, para = load(work, U)
    S = Shipped(d)
    T = B.cached(os.path.join(work, "tokens.pkl"), lambda: B.tokenize_all(U))
    if C is None:
        stems, w2s = B.stem_table(T["vocab"], T["cnt"])
        C, _ = B.count_matrices(T, w2s, len(stems))
    Wb = words_bm25(C)
    windex = {w: i for i, w in enumerate(T["vocab"])}
    rk = S.rankable

    def rankers(q):
        lex, cos = S.halves(q)
        ids = sorted({windex[w] for w in B.words(q) if w in windex})
        wb = np.asarray(Wb[:, ids].sum(1)).ravel() if ids else np.zeros(S.N, np.float32)
        return dict(meaning=S.fuse(lex, cos), lexical=lex, dense=cos, words=wb)

    names = ["meaning", "lexical", "dense", "words"]
    ranks = {n: [] for n in names}
    kinds = [k for _, k, _ in tests]
    t = time.time()
    for j, (q, k, targets) in enumerate(tests):
        R = rankers(q)
        for n in names:
            ranks[n].append(rank_of(np.where(rk, R[n], -np.inf), targets, rk))
        if j % 1000 == 999:
            log("  question test %d / %d (%.0fs)" % (j + 1, len(tests), time.time() - t))
    qt = {n: table(ranks[n], kinds) for n in names}
    hit10 = {n: (np.array(ranks[n]) <= 10).astype(float) for n in names}
    rr = {n: 1.0 / np.array(ranks[n]) for n in names}
    question = dict(n=len(tests), by_ranker=qt,
                    meaning_vs_words_r10=bootstrap(hit10["meaning"], hit10["words"]),
                    meaning_vs_lexical_r10=bootstrap(hit10["meaning"], hit10["lexical"]),
                    meaning_vs_words_mrr=bootstrap(rr["meaning"], rr["words"]))
    prec = {n: [] for n in names}
    for pid, q, rel in para:
        R = rankers(q)
        for n in names:
            prec[n].append(float(np.mean([int(x) in rel for x in top10(np.where(rk, R[n], -np.inf))])))
    P = {n: np.array(prec[n]) for n in names}
    paraphrase = dict(n=len(para), by_ranker={n: dict(p10=round(float(P[n].mean()), 4), s10=round(float((P[n] > 0).mean()), 4)) for n in names},
                      meaning_vs_words_p10=bootstrap(P["meaning"], P["words"]),
                      meaning_vs_lexical_p10=bootstrap(P["meaning"], P["lexical"]),
                      per_query={pid: dict(meaning=round(float(P["meaning"][i]), 2), words=round(float(P["words"][i]), 2))
                                 for i, (pid, _, _) in enumerate(para)})
    nb, _ = S.neighbours()
    xr = {}
    ok = (S.flags & 4) > 0
    for kind, name in (("L", "talk segment → cited verse"), ("T", "letter → cited verse"), ("V", "purport → cited verse")):
        ps = [(a, b) for k, a, b in pairs if k == kind]
        if ps:
            h = [b in set(nb[a].tolist()) for a, b in ps]
            xr[kind] = dict(what=name, n=len(ps), hit12=round(float(np.mean(h)), 4))
    xr["chance"] = round(12 / max(1, int(ok.sum())), 6)
    out = dict(question=question, paraphrase=paraphrase, neighbours_xref=xr)
    for n in names:
        a = qt[n]["all"]
        log("  %-8s question R@1 %5.1f R@10 %5.1f R@50 %5.1f MRR %.3f | paraphrase P@10 %5.1f S@10 %5.1f" % (
            n, 100 * a["r1"], 100 * a["r10"], 100 * a["r50"], a["mrr"], 100 * P[n].mean(), 100 * (P[n] > 0).mean()))
    for key in ("meaning_vs_words_r10", "meaning_vs_lexical_r10"):
        v = question[key]
        log("  question %s: %+.1f [%+.1f, %+.1f] won %d lost %d" % (key, 100 * v["diff"], 100 * v["lo"], 100 * v["hi"], v["won"], v["lost"]))
    for key in ("meaning_vs_words_p10", "meaning_vs_lexical_p10"):
        v = paraphrase[key]
        log("  paraphrase %s: %+.1f [%+.1f, %+.1f] won %d lost %d" % (key, 100 * v["diff"], 100 * v["lo"], 100 * v["hi"], v["won"], v["lost"]))
    log("  neighbours (xref, cited verse among the 12): " + "  ".join(
        "%s %.1f%% (n %d)" % (k, 100 * v["hit12"], v["n"]) for k, v in xr.items() if k != "chance") + "  chance %.3f%%" % (100 * xr["chance"]))
    return out


# --------------------------------------------------------------------------------------------------------------------
# the comparison that chose the ranking (float vectors; the work folder of a build)
# --------------------------------------------------------------------------------------------------------------------
def candidates(work):
    from scipy import sparse
    U, tests, pairs, para = load(work)
    T = B.cached(os.path.join(work, "tokens.pkl"), lambda: B.tokenize_all(U))
    kept = B.load_model(B.MODEL_DIR)                       # the word vectors the build uses (scripts/sem/model)
    if not kept:
        raise SystemExit("no kept model in %s — run build_sem.py first" % B.MODEL_DIR)
    kv = kept[0]
    stems, w2s = B.stem_table(T["vocab"], T["cnt"])
    C, CS = B.count_matrices(T, w2s, len(stems))
    windex = {w: i for i, w in enumerate(T["vocab"])}
    N = C.shape[0]
    df = np.diff(CS.tocsc().indptr)
    common = df > B.DROP_DF * N
    plain = words_bm25(C)

    def stemmed(b):
        dl = np.asarray(CS.sum(1)).ravel()
        idf = np.log(1 + (N - df + 0.5) / (df + 0.5))
        M = CS.tocoo()
        w = M.data * (B.BM25_K1 + 1) / (M.data + B.BM25_K1 * (1 - b + b * dl[M.row] / dl.mean())) * idf[M.col]
        return sparse.csc_matrix((w.astype(np.float32), (M.row, M.col)), shape=CS.shape)
    s75, s90 = stemmed(0.75), stemmed(0.9)
    X, has, E, valid, _ = B.meaning_vectors(kv, T, C)
    rk = valid

    def comps(q):
        ws = [windex[w] for w in B.words(q) if w in windex]
        st = sorted({int(w2s[i]) for i in ws})
        st2 = [s for s in st if not common[s]]
        col = lambda M, c: np.asarray(M[:, c].sum(1)).ravel() if c else np.zeros(N, np.float32)
        rows = [i for i in ws if has[i]]
        cos = np.zeros(N, np.float32)
        if rows:
            v = X[rows].sum(0)
            if np.linalg.norm(v) > 1e-12:
                cos = E @ (v / np.linalg.norm(v))
        out = {"BM25 words (b .75)": col(plain, sorted(set(ws))), "BM25 stems (b .75)": col(s75, st),
               "BM25 stems (b .9)": col(s90, st), "BM25 stems (b .9), common dropped": col(s90, st2),
               "SIF word vectors alone": cos}
        lex = out["BM25 stems (b .9), common dropped"]
        mx = lex.max() if lex.max() > 0 else 1.0
        for a in (0.6, 0.7, 0.8, 0.9):
            out["fused %.1f / %.1f" % (a, 1 - a)] = a * lex / mx + (1 - a) * cos
        return out
    ranks, prec = {}, {}
    for j, (q, k, targets) in enumerate(tests):
        for n, s in comps(q).items():
            ranks.setdefault(n, []).append(rank_of(np.where(rk, s, -np.inf), targets, rk))
        if j % 1000 == 999:
            log("  %d / %d" % (j + 1, len(tests)))
    for pid, q, rel in para:
        for n, s in comps(q).items():
            prec.setdefault(n, []).append(float(np.mean([int(x) in rel for x in top10(np.where(rk, s, -np.inf))])))
    kinds = [k for _, k, _ in tests]
    for n in ranks:
        r = table(ranks[n], kinds)
        a = r["all"]
        p = np.array(prec[n])
        print("%-36s question R@1 %5.1f R@10 %5.1f R@50 %5.1f MRR %.3f | R@10 v %4.1f t %4.1f l %4.1f b %4.1f | "
              "paraphrase P@10 %5.1f S@10 %5.1f" % (n, 100 * a["r1"], 100 * a["r10"], 100 * a["r50"], a["mrr"],
                                                     *[100 * r[k]["r10"] for k in B.KINDS], 100 * p.mean(), 100 * (p > 0).mean()), flush=True)
    # neighbours: tf-idf against the passage vectors — rank of the cited verse among all verses
    Xt, _ = B.tfidf(CS, df, common)
    verses = np.flatnonzero(np.array(U["kind"]) == 0)
    pos = {int(u): j for j, u in enumerate(verses)}
    sims = (("tf-idf over stems", lambda A: (Xt[A] @ Xt[verses].T).toarray()), ("SIF passage vectors", lambda A: E[A] @ E[verses].T))
    for name, sim in sims:
        res = []
        for kind in ("L", "T", "V"):
            ps = [(a, b) for k, a, b in pairs if k == kind]
            Sm = sim([a for a, _ in ps])
            hit = Sm[np.arange(len(ps)), [pos[b] for _, b in ps]]
            r = (Sm > hit[:, None]).sum(1) + 1
            res.append("%s top10 %4.1f top50 %4.1f median %d" % (kind, 100 * (r <= 10).mean(), 100 * (r <= 50).mean(), int(np.median(r))))
        print("xref %-22s %s" % (name, "  ".join(res)), flush=True)


# --------------------------------------------------------------------------------------------------------------------
# what the page does with the ranking (twins: arrange in src/features/sem/core.ts, search() in src/features/sem/engine.ts)
# --------------------------------------------------------------------------------------------------------------------
def arrange(order, scores, card, kind, close=None):
    """[[head unit, score, [units folded under it]]]: one card per work, in the order of the ranking; with `close`, the
       collections take turns while the best remaining card of a collection is within `close` of the best remaining
       card of all (the collection that has had fewest cards goes first; equal: the better card)."""
    groups, at = [], {}
    for i, s in zip(order, scores):
        c = card[i]
        if c in at:
            groups[at[c]][2].append(i)
        else:
            at[c] = len(groups)
            groups.append([i, s, []])
    if close is None:
        return groups
    q = [[g for g in groups if kind[g[0]] == k] for k in range(len(B.KINDS))]
    dealt, out = [0] * len(B.KINDS), []
    while any(q):
        best = max(x[0][1] for x in q if x)
        cand = [k for k in range(len(B.KINDS)) if q[k] and q[k][0][1] >= close * best]
        k = min(cand, key=lambda k: (dealt[k], -q[k][0][1]))
        out.append(q[k].pop(0))
        dealt[k] += 1
    return out


def page_measures(d, work, closes=(0.95, 0.9, 0.85, 0.8), floors=(0.3, 0.4, 0.5, 0.6)):
    U, tests, pairs, para = load(work)
    S = Shipped(d)
    L = B.read_json(os.path.join(d, "labels.json"))
    units = B.label_units(L)
    works = B.label_works(L, units)
    kind = [k for k, _, _ in units]
    card = [works[i] if k in (1, 3) else "u%d" % i for i, k in enumerate(kind)]       # a talk, a chapter; else the unit

    def top(q, k=50):
        s = S.scores(q)
        o = np.argsort(-s, kind="stable")[:k].tolist()
        return o, [float(s[i]) for i in o]
    t0 = time.time()
    tq = [(top(q), {int(x) for x in t}) for q, _, t in tests]
    tp = [(top(q), rel) for _, q, rel in para]
    log("ranked %d questions and %d thoughts in %.0f s" % (len(tq), len(tp), time.time() - t0))
    print("one card per work, the collections in turn — %d questions: is the passage on the first screen of ten ('with "
          "folded': also when it is listed under its work's card); %d paraphrase thoughts: P@10 of the cards" % (len(tq), len(tp)))
    for name, cards, close in [("as ranked, no cards", False, None), ("one card per work", True, None)] + [
            ("… and in turn at %.2f" % c, True, c) for c in closes]:
        r10, fold10, kinds10, p10 = [], [], [], []
        for (o, sc), tg in tq:
            if not cards:
                r10.append(any(i in tg for i in o[:10]))
                fold10.append(r10[-1])
                kinds10.append(len({kind[i] for i in o[:10]}))
                continue
            g = arrange(o, sc, card, kind, close)[:10]
            r10.append(any(x[0] in tg for x in g))
            fold10.append(any(x[0] in tg or tg & set(x[2]) for x in g))
            kinds10.append(len({kind[x[0]] for x in g}))
        for (o, sc), rel in tp:
            heads = o[:10] if not cards else [x[0] for x in arrange(o, sc, card, kind, close)[:10]]
            p10.append(np.mean([i in rel for i in heads]))
        print("  %-24s R@10 %5.2f%%  with folded %5.2f%%  collections on the first screen %.2f  paraphrase P@10 %5.2f%%" % (
            name, 100 * np.mean(r10), 100 * np.mean(fold10), np.mean(kinds10), 100 * np.mean(p10)), flush=True)
    # the floor: how much of the thought's weight the best of the first three passages holds (engine.ts: cover, close)
    Lc = S.L.tocsc()
    colmax = np.array([Lc.data[Lc.indptr[j]:Lc.indptr[j + 1]].max() if Lc.indptr[j + 1] > Lc.indptr[j] else 0.0
                       for j in range(S.n_stems)])                                   # = scale × 255, the stem's weight
    Lr = S.L.tocsr()

    def cover(q, hits):
        stems, _, unknown = S.parse(q)
        w = [float(colmax[s]) for s in stems]
        terms = [(s, x) for s, x in zip(stems, w) if x > 0]
        every = sum(x for _, x in terms)
        whole = every + (every / len(terms) if terms else 1.0) * len(set(unknown))
        out = []
        for i in hits:
            row = set(Lr.indices[Lr.indptr[i]:Lr.indptr[i + 1]].tolist())
            out.append(sum(x for s, x in terms if s in row) / whole if whole > 0 else 0.0)
        return out
    rows = np.array([(max(cover(q, o[:3]) or [0.0]), float(np.mean([i in rel for i in o[:10]])))
                     for (_, q, rel), ((o, _), _) in zip(para, tp)])
    print("the floor — the share of the thought's weight held by the best of its first three passages; %d paraphrase thoughts" % len(rows))
    for f in floors:
        low = rows[:, 0] < f
        print("  below %.1f: %2d thoughts, P@10 %s · at or above: %2d thoughts, P@10 %5.1f%%" % (
            f, low.sum(), ("%5.1f%%" % (100 * rows[low, 1].mean())) if low.any() else "    —", (~low).sum(), 100 * rows[~low, 1].mean()))
    for q in ("how do I configure my wifi router and install printer drivers", "quantum computing error correction",
              "best pizza toppings for a birthday party", "how to control the mind", "why should we not eat meat"):
        o, _ = top(q, 3)
        print("  %-64s best of three %.2f" % (q, max(cover(q, o) or [0.0])))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["shipped", "candidates", "read", "twin", "testset", "page"])
    ap.add_argument("--work", required=True)
    ap.add_argument("--dir", default=os.path.join(B.INDEX, "sem"))
    ap.add_argument("--out", default=None)
    a = ap.parse_args()
    if a.mode == "shipped":
        r = evaluate(a.dir, None, a.work)
    elif a.mode == "candidates":
        candidates(a.work)
    elif a.mode == "page":
        page_measures(a.dir, a.work)
    elif a.mode == "testset":
        from collections import Counter
        U, tests, pairs, para = load(a.work)
        print(len(tests), Counter(B.KINDS[k] for _, k, _ in tests), "xref pairs", Counter(k for k, _, _ in pairs),
              "paraphrase", len(para), "queries,", sum(len(r) for _, _, r in para), "relevant")
        for q, k, t in tests[:5] + tests[1500:1505] + tests[3000:3005] + tests[-5:]:
            print(B.KINDS[k], t[:3], q)
    elif a.mode == "read":
        U, tests, pairs, para = load(a.work)
        S = Shipped(a.dir)
        keys = B.unit_keys(U)
        for pid, q, rel in para:
            top = top10(S.scores(q))
            print("\n%s  %s   P@10 %.1f" % (pid, q, np.mean([int(x) in rel for x in top])))
            for x in top:
                t = " ".join(U["text"][x].split())
                print("   %s %-44s %s" % ("+" if int(x) in rel else " ", keys[x][:44], t[:110]))
    elif a.mode == "twin":
        U = B.cached(os.path.join(a.work, "units.pkl"), B.read_units)
        rnd = random.Random(5)
        pick = rnd.sample(range(len(U["text"])), 500)
        extra = ["Kṛṣṇa’s ātmā — Śrī Caitanya-caritāmṛta (Ādi 1.2), 1966–77!", "ﬁre ﬂow Æon ŒUVRE ß straße İstanbul",
                 "धर्मक्षेत्रे कुरुक्षेत्रे dharma-kṣetre kuru-kṣetre", "a I x y Z 42nd 1st ok’s can't", "Ṛṣabhadeva ṝ ḹ Ḷ m̐ ṁ ḥ ñ ṅ",
                 "é́ ȫ ẛ̣ Å ångström", "tab\tnew\nline\r\nend nbsp thin", ""]
        rows = [dict(i=int(i), text=U["text"][i], tokens=B.words(U["text"][i])) for i in pick]
        rows += [dict(i=-1, text=t, tokens=B.words(t)) for t in extra]
        out = a.out or os.path.join(a.work, "twin.json")
        with open(out, "w", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False)
        print("wrote %d passages (%d tokens) to %s" % (len(rows), sum(len(r["tokens"]) for r in rows), out))
