#!/usr/bin/env python3
"""Search by meaning — evaluation.  Which model, which size?  Decided by measurement (results: docs/SEM_NOTES.md).

    python3 scripts/sem/eval_sem.py --work DIR candidates          train + score every candidate (slow; caches in DIR)
    python3 scripts/sem/eval_sem.py --work DIR shipped [--dir D]   score the files that ship (public/index/sem by default),
                                                                   embedding the questions exactly as the browser does
    python3 scripts/sem/eval_sem.py --work DIR read [--dir D]      print the top 10 for the plain-language queries (to be read)
    python3 scripts/sem/eval_sem.py --work DIR twin                write 500 random passages + their tokens for the tokenizer
                                                                   twin test (node scripts/sem/twin_test.mjs)

The test set is not ours: the knowledge digest (public/kg/unit/**, AI-extracted, pending review) lists for every part of
the corpus the questions that part answers. A question is a query; the part it was extracted from is the passage a good
ranking should bring up. Scored: is that passage among the 1 / 10 / 50 nearest of all ~52,800 units?
    verses   the verse                              talks    that segment of the talk
    letters  the letter                             books    the chunk(s) of ours that overlap the stage 4 chunk
It is a hard, slightly unfair test (many passages answer "What is the soul?" as well as the one the question was written
from), so the numbers are for comparing candidates, not a promise to the reader. A word-search baseline (BM25 over the same
units) is scored next to them for scale.

Second check, from public/index/xref: a talk segment or letter that cites a verse should lie nearer to that verse than to
a random verse (AUC: 0.5 = no better than chance).
"""
import argparse
import json
import math
import os
import random
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_sem as B  # noqa: E402

KG = B._loc("KG_DIR", B.OUT_ROOT, "public", "kg")


def log(msg):
    B.log(msg)


# --------------------------------------------------------------------------------------------------------------------
# the test set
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
    """[(unit index of a talk segment / letter / purport, unit index of the verse it cites)]."""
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


# --------------------------------------------------------------------------------------------------------------------
# scoring
# --------------------------------------------------------------------------------------------------------------------
def score(embed, E, tests, valid=None, block=400):
    """embed(question) → unit-length vector or None.  E: unit-length unit vectors.  → recall table."""
    ranks, kinds, novec = [], [], 0
    Q, meta = [], []
    for q, kind, targets in tests:
        v = embed(q)
        if v is None:
            novec += 1
            ranks.append(10 ** 9); kinds.append(kind)
            continue
        Q.append(v); meta.append((len(ranks), targets))
        ranks.append(None); kinds.append(kind)
    Q = np.asarray(Q, dtype=np.float32)
    for s in range(0, len(Q), block):
        S = Q[s:s + block] @ E.T
        if valid is not None:
            S[:, ~valid] = -2
        for j, (slot, targets) in enumerate(meta[s:s + block]):
            best = max(S[j, t] for t in targets)
            ranks[slot] = int((S[j] > best).sum()) + 1
    ranks, kinds = np.array(ranks), np.array(kinds)

    def table(m):
        r = ranks[m]
        return dict(n=int(m.sum()), r1=round(float((r <= 1).mean()), 4), r10=round(float((r <= 10).mean()), 4),
                    r50=round(float((r <= 50).mean()), 4), mrr=round(float((1.0 / r).mean()), 4),
                    median=int(np.median(r)))
    out = dict(all=table(np.ones(len(ranks), bool)), novec=novec)
    for i, name in enumerate(B.KINDS):
        if (kinds == i).any():
            out[name] = table(kinds == i)
    return out


def score_xref(E, pairs, U, seed=3, n_rand=50):
    """AUC: the cited verse is nearer than a random verse.  Also: how often it is among the 50 nearest verses."""
    rnd = np.random.default_rng(seed)
    verses = np.array([i for i, k in enumerate(U["kind"]) if k == 0])
    EV = E[verses]
    pos = {u: j for j, u in enumerate(verses)}
    res = {}
    for kind in ("L", "T", "V"):
        ps = [(a, b) for k, a, b in pairs if k == kind]
        if not ps:
            continue
        A = E[[a for a, _ in ps]]
        S = A @ EV.T
        hit = np.array([S[j, pos[b]] for j, (_, b) in enumerate(ps)])
        R = S[np.arange(len(ps))[:, None], rnd.integers(0, len(verses), size=(len(ps), n_rand))]
        auc = float((hit[:, None] > R).mean() + 0.5 * (hit[:, None] == R).mean())
        rank = (S > hit[:, None]).sum(1) + 1
        res[kind] = dict(n=len(ps), auc=round(auc, 4), top50=round(float((rank <= 50).mean()), 4), medianRank=int(np.median(rank)))
    return res


# --------------------------------------------------------------------------------------------------------------------
# candidates.  All three end in the same shape — a table of weighted word vectors, a passage = the sum over its tokens,
# common directions removed, unit length — so the browser needs one engine whichever wins.
# --------------------------------------------------------------------------------------------------------------------
def top_vocab(docs, size):
    from collections import Counter
    C = Counter()
    for d in docs:
        C.update(d)
    words = [w for w, _ in sorted(C.items(), key=lambda x: (-x[1], x[0]))[:size]]
    return words, C


def count_matrix(docs, index):
    """Sparse N × V matrix of token counts (tokens outside the vocabulary are ignored)."""
    from scipy import sparse
    rows, cols = [], []
    for i, d in enumerate(docs):
        ids = [index[w] for w in d if w in index]
        rows.append(np.full(len(ids), i, dtype=np.int32)); cols.append(np.asarray(ids, dtype=np.int32))
    rows, cols = np.concatenate(rows), np.concatenate(cols)
    M = sparse.coo_matrix((np.ones(len(rows), dtype=np.float32), (rows, cols)), shape=(len(docs), len(index))).tocsr()
    M.sum_duplicates()
    return M


def finish(Wv, C, npc):
    """Weighted word vectors + count matrix → (unit vectors, common directions, valid mask)."""
    n = np.asarray(C.sum(1)).ravel()
    valid = n >= B.MIN_TOKENS
    X = (C @ Wv) / np.maximum(n, 1)[:, None]
    pcs = np.zeros((0, Wv.shape[1]), dtype=np.float32)
    if npc:
        _, _, vt = np.linalg.svd(X[valid] - 0, full_matrices=False) if False else randomized(X[valid], npc)
        pcs = vt[:npc].astype(np.float32)
        X = X - (X @ pcs.T) @ pcs
    nrm = np.linalg.norm(X, axis=1)
    valid &= nrm > 1e-9
    X = X / np.maximum(nrm, 1e-9)[:, None]
    return X.astype(np.float32), pcs, valid


def randomized(X, k):
    from sklearn.utils.extmath import randomized_svd
    u, s, vt = randomized_svd(X, n_components=k, n_iter=7, random_state=0)
    return u, s, vt


def make_embed(vocab, Wv, pcs, phrases=None, sublinear=False):
    index = {w: i for i, w in enumerate(vocab)}

    def embed(text):
        ids = [index[t] for t in B.tokenize(text, phrases) if t in index]
        if not ids:
            return None
        if sublinear:
            from collections import Counter
            v = sum((1 + math.log(c)) * Wv[i] for i, c in Counter(ids).items())
        else:
            v = Wv[ids].sum(0)
        if len(pcs):
            v = v - (v @ pcs.T) @ pcs
        n = np.linalg.norm(v)
        return (v / n).astype(np.float32) if n > 1e-9 else None
    return embed


def sif_weights(vocab, C, a):
    total = float(sum(C.values()))
    return np.array([a / (a + C[w] / total) for w in vocab], dtype=np.float32)


def cand_w2v(work, docs, name, dim, window, epochs, vocab_size, a=1e-3, npc=1, tokfile=None, sg=1, neg=10, threads=3):
    from gensim.models import KeyedVectors, Word2Vec
    path = os.path.join(work, "w2v_%s.kv" % name)
    if os.path.isfile(path):
        kv = KeyedVectors.load(path)
    else:
        m = Word2Vec(sentences=docs, vector_size=dim, window=window, sg=sg, negative=neg, min_count=5, sample=1e-4,
                     epochs=epochs, workers=threads, seed=1)
        kv = m.wv
        kv.save(path)
    vocab, C = top_vocab(docs, vocab_size)
    vocab = [w for w in vocab if w in kv.key_to_index]
    V = np.stack([kv[w] for w in vocab]).astype(np.float32)
    return vocab, C, V


def cand_lsa(docs, dim, vocab_size, drop_first=False):
    """TF-IDF (sublinear tf) → truncated SVD.  Word table = idf · V; passage = Σ (1 + ln tf) · row."""
    vocab, C = top_vocab(docs, vocab_size)
    index = {w: i for i, w in enumerate(vocab)}
    M = count_matrix(docs, index)
    df = np.asarray((M > 0).sum(0)).ravel()
    idf = np.log((1 + M.shape[0]) / (1 + df)) + 1
    X = M.copy()
    X.data = 1 + np.log(X.data)
    X = X.multiply(idf).tocsr()
    from sklearn.preprocessing import normalize
    Xn = normalize(X)                                       # the SVD is fitted on unit-length rows
    k = dim + (1 if drop_first else 0)
    _, _, vt = randomized(Xn, k)
    Vt = vt[1:] if drop_first else vt
    Wv = (Vt.T * idf[:, None]).astype(np.float32)           # V × dim, idf folded in
    E = X @ Wv
    nrm = np.linalg.norm(E, axis=1)
    valid = (np.asarray(M.sum(1)).ravel() >= B.MIN_TOKENS) & (nrm > 1e-9)
    E = (E / np.maximum(nrm, 1e-9)[:, None]).astype(np.float32)
    return vocab, Wv, E, valid


def cand_ppmi(work, docs, dim, vocab_size, window=5, cds=0.75, name="ppmi"):
    """Word–context counts in a window (weight 1/distance) → positive PMI with context smoothing → SVD → U·√Σ."""
    from scipy import sparse
    vocab, C = top_vocab(docs, vocab_size)
    path = os.path.join(work, "%s_%d_w%d.npz" % (name, vocab_size, window))
    index = {w: i for i, w in enumerate(vocab)}
    if os.path.isfile(path):
        P = sparse.load_npz(path)
    else:
        V = len(vocab)
        ids = np.concatenate([np.array([index.get(w, -1) for w in d] + [-2] * window, dtype=np.int32) for d in docs])
        # -1 = outside the vocabulary (keeps its place in the window), -2 = padding between passages
        acc = sparse.csr_matrix((V, V), dtype=np.float32)
        for d in range(1, window + 1):
            a, b = ids[:-d], ids[d:]
            m = (a >= 0) & (b >= 0)
            # a pair never spans two passages: at least `window` paddings sit between them, and a padding is < 0 … but
            # the pair (a, b) itself can straddle the padding, so cut on the running passage number instead
            m &= _same_doc(ids, d)
            key = a[m].astype(np.int64) * V + b[m]
            uk, cnt = np.unique(key, return_counts=True)
            w = cnt.astype(np.float32) / d
            acc = acc + sparse.coo_matrix((w, (uk // V, uk % V)), shape=(V, V)).tocsr()
        M = acc + acc.T                                     # symmetric window
        row = np.asarray(M.sum(1)).ravel()
        col = np.asarray(M.sum(0)).ravel() ** cds
        tot_r, tot_c = row.sum(), col.sum()
        M = M.tocoo()
        pmi = np.log((M.data / tot_r) / ((row[M.row] / tot_r) * (col[M.col] / tot_c)))
        keep = pmi > 0
        P = sparse.coo_matrix((pmi[keep].astype(np.float32), (M.row[keep], M.col[keep])), shape=M.shape).tocsr()
        sparse.save_npz(path, P)
    u, s, _ = randomized(P, dim)
    Vw = (u * np.sqrt(s)).astype(np.float32)
    return vocab, C, Vw


def _same_doc(ids, d):
    doc = np.cumsum(ids == -2)
    return doc[:-d] == doc[d:]


def bm25_matrix(docs, k1=1.2, b=0.75):
    from scipy import sparse
    vocab, _ = top_vocab(docs, 10 ** 9)
    index = {w: i for i, w in enumerate(vocab)}
    M = count_matrix(docs, index)
    dl = np.asarray(M.sum(1)).ravel()
    df = np.asarray((M > 0).sum(0)).ravel()
    idf = np.log(1 + (M.shape[0] - df + 0.5) / (df + 0.5))
    M = M.tocoo()
    w = M.data * (k1 + 1) / (M.data + k1 * (1 - b + b * dl[M.row] / dl.mean())) * idf[M.col]
    return index, sparse.coo_matrix((w.astype(np.float32), (M.row, M.col)), shape=M.shape).tocsc()


def score_bm25(docs, tests, phrases=None, block=200):
    index, Bm = bm25_matrix(docs)
    ranks, kinds = [], []
    for q, kind, targets in tests:
        ids = sorted({index[t] for t in B.tokenize(q, phrases) if t in index})
        kinds.append(kind)
        if not ids:
            ranks.append(10 ** 9)
            continue
        s = np.asarray(Bm[:, ids].sum(1)).ravel()
        best = max(s[t] for t in targets)
        ranks.append(int((s > best).sum()) + 1 if best > 0 else 10 ** 9)
    ranks, kinds = np.array(ranks), np.array(kinds)

    def table(m):
        r = ranks[m]
        return dict(n=int(m.sum()), r1=round(float((r <= 1).mean()), 4), r10=round(float((r <= 10).mean()), 4),
                    r50=round(float((r <= 50).mean()), 4), mrr=round(float((1.0 / r).mean()), 4), median=int(np.median(r)))
    out = dict(all=table(np.ones(len(ranks), bool)))
    for i, name in enumerate(B.KINDS):
        if (kinds == i).any():
            out[name] = table(kinds == i)
    return out


def fmt(name, r, x=None):
    a = r["all"]
    s = "%-34s all R@1 %5.1f  R@10 %5.1f  R@50 %5.1f  MRR %.3f |" % (name, 100 * a["r1"], 100 * a["r10"], 100 * a["r50"], a["mrr"])
    for k in B.KINDS:
        if k in r:
            s += " %s %4.1f/%4.1f/%4.1f" % (k[0], 100 * r[k]["r1"], 100 * r[k]["r10"], 100 * r[k]["r50"])
    if x:
        s += " | xref AUC " + " ".join("%s %.3f" % (k, v["auc"]) for k, v in x.items())
        s += " top50 " + " ".join("%s %.2f" % (k, v["top50"]) for k, v in x.items())
    return s


def load(work):
    U = B.cached(os.path.join(work, "units.pkl"), B.read_units)
    docs = B.cached(os.path.join(work, "words.pkl"), lambda: [B.words(x) for x in U["text"]])
    tests = B.cached(os.path.join(work, "tests.pkl"), lambda: build_testset(U))
    pairs = B.cached(os.path.join(work, "xref.pkl"), lambda: xref_pairs(U))
    return U, docs, tests, pairs


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["candidates", "shipped", "read", "twin", "testset"])
    ap.add_argument("--work", required=True)
    ap.add_argument("--dir", default=os.path.join(B.INDEX, "sem"))
    a = ap.parse_args()
    U, docs, tests, pairs = load(a.work)
    if a.mode == "testset":
        from collections import Counter
        print(len(tests), Counter(k for _, k, _ in tests), "xref pairs", Counter(k for k, _, _ in pairs))
        for q, k, t in tests[:5] + tests[1500:1505] + tests[3000:3005] + tests[-5:]:
            print(B.KINDS[k], t[:3], q)
