#!/usr/bin/env python3
"""build_kg.py — condense the stage-4 knowledge-graph extractions (AI-extracted, pending review) into the
compact static files under public/kg/ defined by the contract in src/lib/kg.ts.

    python3 scripts/build_kg.py [--src data/stage4] [--out public/kg] [--index public/index] [--corpus public/corpus/stage3]
                                [--limit N] [--jobs 4] [--budget-mb 228] [--extra-mb 32] [--budget-mode disk|bytes]

Pure stdlib. Map phase (multiprocessing): one task per unit (verse / lecture / letter / prose chapter); the worker
reads the unit's raw files one at a time, reduces each to a compact part, writes unit/{kind}/{id}.json itself and
returns only small aggregation tuples. The parent aggregates concepts, links, catalogues, domains and review stats,
and writes two more families out of their own size allowance: asked/ (the questions the audience put to Śrīla
Prabhupāda in the talks, with the claims that answer them) and timeline.json (mentions per year in the dated sources).
Everything is defensive: a bad file is counted and skipped, never fatal.  See docs/KG_PIPELINE.md.
"""
import argparse, heapq, json, math, os, random, re, shutil, sys, time, unicodedata, zlib
from collections import Counter, defaultdict
from multiprocessing import get_context

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRATCH_SRC = "/tmp/claude-0/s/770239987828/scratchpad/poc-main/data/stage4"
DEFAULT_SRC = os.path.join(ROOT, "data", "stage4")          # in-repo mirror of the POC repo's data/stage4 (read-only)
if not os.path.isdir(DEFAULT_SRC) and os.path.isdir(SCRATCH_SRC):
    DEFAULT_SRC = SCRATCH_SRC
NOTICE = "Machine-extracted study aid, pending review by senior devotees. Always consult the original text."
SOURCE = {"repo": "zelarhq/kkce-kg-poc", "commit": "1bca1210a", "path": "data/stage4"}   # fallback when the mirror has no provenance record


def read_source(src, commit=None):
    """Provenance of the stage-4 mirror that is being digested: the record the sync writes beside it (data/SOURCE_stage4.json,
    or $STAGE4_SOURCE_JSON as scripts/build_all.py exports it), same precedence as scripts/build_coverage.py. --commit overrides."""
    out = dict(SOURCE)
    for rec in (os.environ.get("STAGE4_SOURCE_JSON"), os.path.join(os.path.dirname(os.path.abspath(src)), "SOURCE_stage4.json")):
        if not rec:
            continue
        try:
            with open(rec, encoding="utf-8") as fh:
                j = json.load(fh)
        except Exception:
            continue
        c = j.get("head") or j.get("commit") if isinstance(j, dict) else None
        if isinstance(c, str) and c:
            out = {"repo": str(j.get("repo") or SOURCE["repo"]), "commit": c, "path": str(j.get("path") or SOURCE["path"])}
            break
    if commit:
        out["commit"] = commit
    return out

# ----------------------------------------------------------------------------- size budget knobs
BUDGET_MB = 228                  # default hard budget of the core families — everything except EXTRA_NAMES (MiB, as `du -sh` reports it: 4 KB blocks)
EXTRA_MB = 32                    # allowance on top of it for the families added later (asked/, timeline.json): 228 + 32 = 260 MiB for public/kg
EXTRA_NAMES = ("asked", "timeline.json")
UNIT_FILE_BUDGET = 4000          # bytes: single-part units (verses, letters) are fitted into one 4 KB disk block
PART_BUDGET = {"l": 2300, "b": 3900}   # bytes per part for multi-part units (lecture segments, prose chunks)
MAX_FILE = 5 * 1024 * 1024
CAT_SPLIT = 4 * 1024 * 1024
CONCEPT_SHARD_MAX = int(4.6 * 1024 * 1024)
CONCEPT_SHARE = 0.60             # share of what is left after the unit files that goes to concept records (rest: catalogues)
CONCEPT_MIN_MB, CONCEPT_MAX_MB = 18, 40
TOP_N = 4000
ASKED_Q_LEN = 400                # question text: cut at a word boundary beyond this (hardly any is that long)
ASKED_LEVELS = ((6, 260), (4, 260), (3, 200), (2, 160), (1, 120))    # (answering claims shown, characters each): the first level that fits EXTRA_MB is used
ASKED_NCON = 5
ASKED_NTAG = 4
ASKED_SHARD = 1400 * 1000        # bytes: a year with more than this is split at talk boundaries (the contract promises < ~1.5 MB)
TIMELINE_TOP = 400
MAX_LINKS = 12000
BLOCK = 4096
CAT_SHARE = {"questions": 0.23, "analogies": 0.20, "refuted": 0.20, "stories": 0.15, "instructions": 0.12, "chains": 0.10}
CAT_HARD_MAX = {"analogies": 60000, "refuted": 60000, "chains": 60000, "instructions": 120000, "stories": 80000, "questions": 150000}
CAT_KEEP = {"analogies": 22000, "refuted": 20000, "chains": 13000, "instructions": 22000, "stories": 17000, "questions": 48000}  # in-memory candidates (scaled by budget)
CAT_TEXT = {"analogies": 300, "refuted": 300, "chains": 0, "instructions": 110, "stories": 280, "questions": 200}
CAT_TITLE = {"analogies": 110, "refuted": 130, "chains": 110, "instructions": 220, "stories": 110, "questions": 160}
CAT_NCON = {"analogies": 4, "refuted": 3, "chains": 4, "instructions": 3, "stories": 4, "questions": 3}
# unit part trimming levels (first level that fits the byte budget wins)
#  nsum lsum ncon ncl lcl nin lin nch nst lst nan lan nrf lrf nsto lsto nci lqu nq nfl
LEVELS = [
    (8, 240, 14, 10, 260, 6, 200, 4, 8, 90, 4, 300, 4, 240, 4, 300, 8, 160, 8, 6),
    (7, 230, 13, 9, 250, 5, 190, 3, 7, 85, 3, 280, 3, 220, 3, 270, 7, 140, 8, 5),
    (6, 220, 12, 8, 240, 5, 180, 3, 6, 80, 3, 260, 3, 200, 3, 240, 6, 120, 8, 5),
    (6, 210, 11, 7, 230, 4, 170, 2, 6, 75, 2, 240, 2, 190, 2, 220, 5, 110, 7, 4),
    (5, 200, 10, 6, 220, 4, 160, 2, 6, 70, 2, 220, 2, 180, 2, 200, 5, 100, 6, 4),
    (4, 190, 10, 5, 210, 3, 150, 2, 5, 65, 2, 200, 2, 160, 2, 180, 4, 90, 6, 3),
    (4, 180, 9, 5, 200, 3, 150, 2, 5, 60, 2, 180, 2, 150, 2, 160, 4, 80, 5, 3),
    (4, 170, 8, 4, 190, 2, 140, 1, 5, 60, 1, 170, 1, 140, 1, 150, 3, 70, 5, 3),
    (3, 160, 8, 4, 180, 2, 140, 1, 5, 60, 1, 160, 1, 140, 1, 150, 3, 60, 4, 3),
    (3, 150, 7, 3, 170, 2, 130, 1, 4, 55, 1, 150, 1, 130, 1, 130, 2, 40, 4, 2),
    (3, 140, 6, 3, 160, 2, 120, 1, 4, 50, 1, 140, 1, 120, 1, 120, 2, 0, 3, 2),
    (2, 130, 6, 3, 150, 1, 110, 1, 3, 45, 1, 120, 1, 100, 1, 100, 2, 0, 3, 2),
    # from here on (small budgets: lecture segments) whole families are dropped rather than cutting texts down to fragments
    (2, 130, 5, 2, 150, 1, 110, 1, 3, 40, 1, 110, 1, 100, 1, 100, 2, 0, 2, 1),
    (2, 130, 5, 2, 150, 1, 110, 0, 0, 0, 1, 110, 1, 100, 1, 0, 2, 0, 2, 1),     # no chains; story = title + who
    (2, 120, 4, 2, 140, 1, 100, 0, 0, 0, 1, 0, 1, 100, 1, 0, 1, 0, 2, 1),       # analogy = title + what it illustrates
    (2, 120, 4, 2, 140, 0, 0, 0, 0, 0, 1, 0, 1, 100, 0, 0, 1, 0, 1, 1),         # no instructions, no stories
    (1, 120, 4, 1, 140, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1),           # no refuted views
    (1, 110, 3, 1, 120, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0),
    (1, 90, 2, 1, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0),            # last resort
]

# ----------------------------------------------------------------------------- text helpers
_COMB = re.compile("[̀-ͯ]")
_WS = re.compile(r"\s+")
_NONALNUM = re.compile(r"[^a-z0-9]+")


def fold(s):
    """same as refs.ts fold(): NFD, drop combining marks, lowercase"""
    return _COMB.sub("", unicodedata.normalize("NFD", s)).lower()


def deaccent(s):
    return _COMB.sub("", unicodedata.normalize("NFD", s))


def cut(s, n):
    if n <= 0:
        return ""
    if len(s) <= n:
        return s
    t = s[: n - 1]
    sp = t.rfind(" ")
    if sp > n * 0.6:
        t = t[:sp]
    return t.rstrip(" ,;:—–-(") + "…"


def clean(v, n=0):
    if v is None or isinstance(v, bool):
        return ""
    if not isinstance(v, str):
        if isinstance(v, (int, float)):
            v = str(v)
        else:
            return ""
    s = _WS.sub(" ", v).strip()
    if s in ("None", "null", "N/A", "n/a"):
        return ""
    return cut(s, n) if n else s


def strs(v, n=0, lim=0):
    """list of clean strings from a list / single string / None (dict items contribute their label-ish value)"""
    if v is None:
        return []
    if isinstance(v, str):
        v = [v]
    if not isinstance(v, list):
        return []
    out = []
    for x in v:
        if isinstance(x, dict):
            x = x.get("name") or x.get("label") or x.get("text") or x.get("title") or ""
        s = clean(x, n)
        if s and s not in out:
            out.append(s)
            if lim and len(out) >= lim:
                break
    return out


def num(v, default=0):
    try:
        if isinstance(v, bool):
            return default
        f = float(v)
        if f != f:
            return default
        return int(round(f))
    except Exception:
        return default


def conf_of(d):
    c = num(d.get("confidence_score_percent"), -1)
    if c < 0:
        return 0
    if 0 < c <= 1 and isinstance(d.get("confidence_score_percent"), float):
        c = int(round(d["confidence_score_percent"] * 100))
    return max(0, min(100, c))


def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":"))


def slugify(s):
    return _NONALNUM.sub("-", fold(s)).strip("-")


def concept_shard(cid):
    """port of conceptShard() in src/lib/kg.ts"""
    s = re.sub(r"[^a-z0-9]", "", fold(re.sub(r"^[A-Za-z]+_", "", cid)))
    return (s[:2] or "__").ljust(2, "_")


# ----------------------------------------------------------------------------- domain tags
DOMAINS = [
    "Bhakti Science", "Theology / Bhagavat-tattva", "History / Sacred History", "Preaching and Mission Layer", "Epistemology",
    "Scriptural Citation Layer", "Soteriology", "Ethics and Character", "Sādhana and Practice", "Philology and Sanskrit Semantics",
    "Ontology", "Comparative Philosophy", "Consciousness Studies", "Sociology", "Psychology", "Cosmology",
    "Hermeneutics and Interpretation", "Leadership and Political Science", "Economics", "Spiritual Psychology of Love",
    "Dharma and Duty", "Eschatology", "Modern Commentary Layer", "Aesthetics and Divine Art", "Jīva-tattva", "Education",
    "Anthropology of Life Forms", "Media and Communication", "Genealogy and Dynasties",
    # frequent domains the extractions proposed on top of the 29 standard ones
    "Karma", "Guru-tattva", "Management", "Avatāra-tattva", "Sacred Geography",
]
TAG_ALIASES = {
    "theology": "Theology / Bhagavat-tattva", "bhagavat tattva": "Theology / Bhagavat-tattva", "theology bhagavat tattva": "Theology / Bhagavat-tattva",
    "theology and bhagavat tattva": "Theology / Bhagavat-tattva", "krsna tattva": "Theology / Bhagavat-tattva",
    "history": "History / Sacred History", "sacred history": "History / Sacred History", "history and sacred history": "History / Sacred History",
    "preaching and mission": "Preaching and Mission Layer", "preaching": "Preaching and Mission Layer", "mission": "Preaching and Mission Layer",
    "scriptural citation": "Scriptural Citation Layer", "scriptural citations": "Scriptural Citation Layer",
    "ethics": "Ethics and Character", "ethics character": "Ethics and Character",
    "sadhana": "Sādhana and Practice", "sadhana practice": "Sādhana and Practice", "practice": "Sādhana and Practice",
    "philology": "Philology and Sanskrit Semantics", "sanskrit semantics": "Philology and Sanskrit Semantics",
    "philology sanskrit semantics": "Philology and Sanskrit Semantics",
    "consciousness": "Consciousness Studies", "hermeneutics": "Hermeneutics and Interpretation", "interpretation": "Hermeneutics and Interpretation",
    "leadership": "Leadership and Political Science", "political science": "Leadership and Political Science", "leadership and politics": "Leadership and Political Science",
    "spiritual psychology": "Spiritual Psychology of Love", "dharma": "Dharma and Duty", "duty": "Dharma and Duty",
    "modern commentary": "Modern Commentary Layer", "aesthetics": "Aesthetics and Divine Art", "divine art": "Aesthetics and Divine Art",
    "jiva tattva": "Jīva-tattva", "jivatattva": "Jīva-tattva", "anthropology": "Anthropology of Life Forms", "life forms": "Anthropology of Life Forms",
    "media": "Media and Communication", "communication": "Media and Communication", "genealogy": "Genealogy and Dynasties",
    "dynasties": "Genealogy and Dynasties", "bhakti": "Bhakti Science", "science of bhakti": "Bhakti Science",
    "comparative religion": "Comparative Philosophy", "philosophy": "Comparative Philosophy", "economy": "Economics",
    "political science and leadership": "Leadership and Political Science", "sociology and varnasrama": "Sociology",
    "management and leadership": "Management", "leadership and management": "Management", "organizational management and training": "Management",
    "mission administration": "Management", "management and administration": "Management", "administration": "Management",
    "management and political science": "Leadership and Political Science", "krishna tattva": "Theology / Bhagavat-tattva",
    "guru": "Guru-tattva", "law of karma": "Karma", "karma and reincarnation": "Karma", "avatara": "Avatāra-tattva",
    "administration legal authorization": "Management", "legal": "Management", "financial or legal": "Management",
}


_CAMEL = re.compile(r"(?<=[a-z])(?=[A-Z])")


def tagkey(s):
    """fold key of a domain tag: diacritics, case, punctuation and CamelCase/underscore spelling are ignored"""
    return _NONALNUM.sub(" ", fold(_CAMEL.sub(" ", s))).strip()


TAGMAP = {tagkey(d): d for d in DOMAINS}
TAGMAP.update(TAG_ALIASES)
# free-form tags that are not in the table: a compound "A / B" takes its first known half, then these keyword rules apply
_TAG_RULES = (
    (re.compile(r"\b(?:manage\w*|administrat\w*|logistics?|organi[sz]ation\w*)\b"), "Management"),
    (re.compile(r"\bbiograph\w*\b"), "History / Sacred History"),
    (re.compile(r"\b(?:geograph\w*|pilgrimage|holy places?)\b"), "Sacred Geography"),
    (re.compile(r"\b(?:deity worship|arcana)\b"), "Sādhana and Practice"),
    (re.compile(r"\bbhakti tattva\b"), "Bhakti Science"),
)
_TAG_CACHE = {}


def canon_tag(r):
    """canonical domain of one raw tag, or None"""
    k = tagkey(r)
    c = TAGMAP.get(k)
    if c is None:
        if k in _TAG_CACHE:
            return _TAG_CACHE[k]
        if "/" in r:
            for half in r.split("/"):
                c = TAGMAP.get(tagkey(half))
                if c:
                    break
        if c is None:
            for rx, dom in _TAG_RULES:
                if rx.search(k):
                    c = dom
                    break
        _TAG_CACHE[k] = c
    return c


def canon_tags(v, st, lim=8):
    """ordered unique canonical domain tags; unknown tags are counted and dropped; variants are counted for the report"""
    if v is None:
        return []
    if isinstance(v, (str, dict)):
        v = [v]
    if not isinstance(v, list):
        return []
    flat = []
    for x in v:
        if isinstance(x, str):
            flat.append(x)
        elif isinstance(x, dict):
            st["shape:domain_tag_object"] += 1
            if isinstance(x.get("primary_domain"), str):
                flat.append(x["primary_domain"])
            sec = x.get("secondary_domains")
            if isinstance(sec, list):
                flat.extend(s for s in sec if isinstance(s, str))
            for k in ("tag", "domain", "name", "label"):
                if isinstance(x.get(k), str):
                    flat.append(x[k])
    out = []
    for raw in flat:
        r = _WS.sub(" ", raw).strip()
        if not r or len(r) > 70:
            continue
        c = canon_tag(r)
        if c is None:
            st["tagunk:" + r] += 1
            continue
        if c != r:
            st["tagnorm:" + r + "\t" + c] += 1
        if c not in out:
            out.append(c)
            if len(out) >= lim:
                break
    return out


# ----------------------------------------------------------------------------- concept ids
_MARK = re.compile(r"(?:^|_)(?:(CPT|CON|CN)|(?i:(concepts?|person|place|org|organization|organisation|work|group|collective|refutedview|refuted_view|event|deity)))_")
_PFX = {"cpt": "Concept", "con": "Concept", "cn": "Concept", "concept": "Concept", "concepts": "Concept", "person": "Person", "place": "Place",
        "org": "Org", "organization": "Org", "organisation": "Org", "work": "Work", "group": "Group", "collective": "Collective",
        "refutedview": "RefutedView", "refuted_view": "RefutedView", "event": "Event", "deity": "Deity"}
_SUFFIX = re.compile(r"_(?:LTR|LETTER|LECTURE)_?\d{4,8}(?:_[A-Z0-9]+)*$", re.I)
_FILELOCAL = re.compile(r"^(?:LTR_\d|LECTURE_|\d{6}_)|_IC_\d+|_S\d{2}(?:_|$)|_CH\d+_")
_KNOWNPFX = re.compile(r"^(?:concepts?|person|place|org|work|group|collective|refutedview|event|deity)_", re.I)
_WORD = re.compile(r"[A-Za-z0-9]+")


def _camel_label(label):
    words = _WORD.findall(deaccent((label or "").split("(")[0]))[:6]
    return "".join(w[:1].upper() + w[1:] for w in words)


def canon_cid(raw, label=""):
    """Canonical concept id: Prefix_Rest, Rest = ASCII alphanumerics (diacritics folded, separators dropped).
    File-local prefixes (LTR_…_CONCEPT_X, KRSNA_CH56_IC_001_CPT_X, …) and letter suffixes are stripped so that
    the same concept minted in different files meets under one id."""
    if not isinstance(raw, str):
        raw = ""
    s = raw.strip().strip("`")
    pfx, rest, marked = "Concept", s, False
    last = None
    for m in _MARK.finditer(s):
        last = m
    if last is not None:
        pfx = _PFX.get((last.group(1) or last.group(2)).lower(), "Concept")
        rest = s[last.end():]
        marked = True
    rest = _SUFFIX.sub("", rest)
    rest = re.sub(r"[^A-Za-z0-9]", "", deaccent(rest))
    if not rest or rest.isdigit() or (not marked and _FILELOCAL.search(s)):
        rest = _camel_label(label)
        if not rest:
            return None
    return pfx + "_" + (rest[:1].upper() + rest[1:])[:72]


# ----------------------------------------------------------------------------- verse resolver
_RX_CC = re.compile(r"(?:\bCC|CAITANYA[- ]?CARITAMRTA)[\s._/:,]*(ADI|MADHYA|ANTYA)(?:[- ]?LILA)?[\s._/:,]*(\d{1,2})[\s._/:]+(\d{1,3})")
_RX_SB = re.compile(r"(?:\bSB|SRIMAD[- ]?BHAGAVATAM|\bBHAG)[\s._/:,]*(\d{1,2})[\s._/:]+(\d{1,3})[\s._/:]+(\d{1,3})")
_RX_BG = re.compile(r"(?:\bBG|BHAGAVAD[- ]?GITA(?: AS IT IS)?)[\s._/:,]*(\d{1,2})[\s._/:]+(\d{1,3})")
_RX_ISO = re.compile(r"(?:\bISO|ISOPANISAD)[\s._/:,]*(?:MANTRA\s*)?(\d{1,2})\b")
_RX_NOI = re.compile(r"(?:\bNOI|NECTAR OF INSTRUCTION|UPADESAMRTA)[\s._/:,]*(?:TEXT\s*|VERSE\s*)?(\d{1,2})\b")
_RX_BOOKISH = re.compile(r"\b(?:BG|SB|CC|ISO|NOI)\b|BHAGAVAD[- ]?GITA|BHAGAVATAM|CARITAMRTA|ISOPANISAD|NECTAR OF INSTRUCTION")
VMAP = {}          # division tuple -> {verse number: canonical file id}
VIDS = set()


def parse_verse(s):
    u = fold(s).upper().replace("_", " ")
    m = _RX_CC.search(u)
    if m:
        return ("CC", m.group(1), int(m.group(2))), int(m.group(3))
    m = _RX_SB.search(u)
    if m:
        return ("SB", int(m.group(1)), int(m.group(2))), int(m.group(3))
    m = _RX_BG.search(u)
    if m:
        return ("BG", int(m.group(1))), int(m.group(2))
    m = _RX_ISO.search(u)
    if m:
        return ("ISO",), int(m.group(1))
    m = _RX_NOI.search(u)
    if m:
        return ("NOI",), int(m.group(1))
    if "ISOPANISAD" in u and "INVOCATION" in u:
        return ("ISO",), 0
    return None


def resolve_verse(cands):
    """-> (canonical id | None, looked_like_corpus_book)"""
    bookish = False
    for s in cands:
        if not isinstance(s, str) or not s:
            continue
        if s in VIDS:
            return s, True
        p = parse_verse(s)
        if p:
            bookish = True
            r = VMAP.get(p[0], {}).get(p[1])
            if r:
                return r, True
        elif _RX_BOOKISH.search(fold(s).upper().replace("_", " ")):
            bookish = True
    return None, bookish


def build_verse_map(corpus_dir, index_dir):
    vmap, ids = {}, set()
    vdir = os.path.join(corpus_dir, "verses")
    starts = defaultdict(list)
    if os.path.isdir(vdir):
        for book in sorted(os.listdir(vdir)):
            bdir = os.path.join(vdir, book)
            if not os.path.isdir(bdir):
                continue
            for f in os.listdir(bdir):
                if not f.endswith(".json"):
                    continue
                stem = f[:-5]
                p = stem.split("_")
                try:
                    if p[0] == "BG" and len(p) == 3:
                        key = ("BG", int(p[1]))
                    elif p[0] == "SB" and len(p) == 4:
                        key = ("SB", int(p[1]), int(p[2]))
                    elif p[0] == "CC" and len(p) == 4:
                        key = ("CC", p[1].upper(), int(p[2]))
                    elif p[0] in ("ISO", "NOI") and len(p) == 2:
                        key = (p[0],)
                    else:
                        continue
                    v1 = int(p[-1])
                except ValueError:
                    continue
                ids.add(stem)
                starts[key].append((v1, stem))
    for key, lst in starts.items():
        lst.sort()
        m = vmap.setdefault(key, {})
        for i, (v1, stem) in enumerate(lst):
            m[v1] = stem
            if i + 1 < len(lst):                      # a gap before the next file = this file covers a verse range
                nxt = lst[i + 1][0]
                if 1 < nxt - v1 <= 30:
                    for n in range(v1 + 1, nxt):
                        m.setdefault(n, stem)
    # range ends from the stage-3 index labels ("1.16–18") when available (covers a range that ends a chapter)
    chdir = os.path.join(index_dir, "verses", "ch")
    if os.path.isdir(chdir):
        for f in os.listdir(chdir):
            try:
                with open(os.path.join(chdir, f), encoding="utf-8") as fh:
                    ch = json.load(fh)
                for v in ch.get("verses") or []:
                    vid, lab = v.get("id"), str(v.get("label") or "")
                    mm = re.search(r"(\d+)\s*[–-]\s*(\d+)$", lab)
                    if not (vid in ids and mm):
                        continue
                    p = vid.split("_")
                    key = ("BG", int(p[1])) if p[0] == "BG" else ("SB", int(p[1]), int(p[2])) if p[0] == "SB" else ("CC", p[1], int(p[2])) if p[0] == "CC" else (p[0],)
                    a, b = int(mm.group(1)), int(mm.group(2))
                    if a <= b <= a + 40:
                        for n in range(a, b + 1):
                            vmap.setdefault(key, {}).setdefault(n, vid)
            except Exception:
                continue
    return vmap, ids


# ----------------------------------------------------------------------------- per-file reduction (workers)
OUT = ""
AUTH = {"P0A": 4, "P0B": 3, "P0C": 2, "P0D": 1}
KIND_AUTH = {"v": 4, "b": 4, "l": 3, "t": 1}
KIND_BONUS = {"v": 6, "b": 5, "l": 3, "t": 1}
REL_SYN = {"IS_DEFINED_BY": "DEFINED_BY", "IS": "IS_A", "IS_PART_OF": "PART_OF", "RESULTS_IN": "LEADS_TO", "LEAD_TO": "LEADS_TO",
           "CONTRAST_WITH": "CONTRASTS_WITH", "CONTRASTED_WITH": "CONTRASTS_WITH", "CONTRASTS": "CONTRASTS_WITH", "OPPOSED_TO": "OPPOSES",
           "IS_DISTINCT_FROM": "DISTINCT_FROM", "DIFFERENT_FROM": "DISTINCT_FROM", "MANIFESTS": "MANIFESTS_AS", "CAUSE": "CAUSES",
           "IS_SUBORDINATE_TO": "SUBORDINATE_TO", "RELATED_TO": "ASSOCIATED_WITH", "IS_ASSOCIATED_WITH": "ASSOCIATED_WITH",
           "IS_SOURCE_OF": "SOURCE_OF", "ENABLE": "ENABLES", "REQUIRE": "REQUIRES", "DEPEND_ON": "DEPENDS_ON", "IS_TYPE_OF": "IS_A",
           "TYPE_OF": "IS_A", "INSTANCE_OF": "IS_A", "IS_INSTANCE_OF": "IS_A", "IS_LOCATED_IN": "LOCATED_IN", "EXEMPLIFIED_BY": "EXEMPLIFIES"}
FAMILIES = ("semantic_chunks", "concept_nodes", "claim_nodes", "relationship_records", "scriptural_source_nodes", "analogies",
            "refuted_views", "process_chains", "instructions", "stories_or_events", "siddhanta_validation_flags", "validation_warnings",
            "question_nodes", "answer_nodes")          # the last two exist in the talks only: the audience's questions (family "asked")
_BAD_SUFFIX = ("_reason", "_note", "_status", "_notes", "_count")


LOW_VALUE_CHUNKS = {"CITATION", "SCRIPTURAL_CITATION", "OTHER", "STORY"}
_CONTEXTUAL = re.compile(r"\b(?:this|these|the present|the current|here)\b[^?]{0,40}\b(?:class|lecture|letter|segment|verses?|purport|chapter|passage|conversation|talk|section|text|chunk|recit\w*)\b|^(?:which|what) verses?\b", re.I)


def fold_family(k):
    """the family a stray top-level key belongs to: pieces of resumed runs are named {family}_… (concept_nodes_supplement,
    relationship_records_final, process_chains_PC_002) or …_{family}[_…] (additional_concept_nodes, _resume_relationship_records)"""
    if k.endswith(_BAD_SUFFIX):
        return None
    for f in FAMILIES:
        if k.startswith(f + "_") or k.endswith("_" + f) or ("_" + f + "_") in k:
            return f
    return None


def gather(d, st):
    """family -> list of dict items, folding in the pieces that resumed runs left under other names (see fold_family)"""
    fam = {f: [] for f in FAMILIES}
    for k, v in d.items():
        if not isinstance(k, str):
            continue
        base = None
        if k in fam:
            base = k
        elif v and isinstance(v, (list, dict)):       # notes about a family (strings) are not part of it
            base = fold_family(k)
            if base:
                st["shape:supplemental_list_folded"] += 1
        if base is None:
            continue
        if isinstance(v, dict):
            v = [v] if any(isinstance(x, (str, int, float)) for x in v.values()) and not all(isinstance(x, dict) for x in v.values()) else list(v.values())
        if not isinstance(v, list):
            if v is not None and k in fam:
                st["shape:list_field_not_list"] += 1
            continue
        for it in v:
            if isinstance(it, dict):
                fam[base].append(it)
            elif it is not None:
                st["shape:non_object_item"] += 1
    return fam


def g(d, *keys):
    """first non-empty value among keys (tolerates keys polluted with stray back-ticks)"""
    for k in keys:
        v = d.get(k)
        if v not in (None, "", [], {}):
            return v
    return None


def reduce_file(kind, uid, seg, d, out):
    st = out["st"]
    fam = gather(d, st)
    sr = d.get("source_record") if isinstance(d.get("source_record"), dict) else {}
    kb = 0

    # ---- chunks
    chunks = []
    for i, c in enumerate(fam["semantic_chunks"]):
        seqn = c.get("chunk_sequence_number")
        chunks.append((seqn if isinstance(seqn, int) else 10 ** 6 + i, i, c))
    chunks.sort(key=lambda x: (x[0], x[1]))
    summaries, chunk_rows = [], []
    for _, _, c in chunks:
        s = clean(g(c, "summary", "english_rendering_for_retrieval"), 240)
        if s:
            summaries.append(s)
        chunk_rows.append((clean(c.get("chunk_id")), s, strs(c.get("answers_questions"), 160, 6), canon_tags(c.get("domain_tags"), st, 4), conf_of(c),
                           clean(c.get("chunk_type"), 30).upper()))
    ptags = canon_tags(d.get("domain_tags"), st, 8)
    if not ptags:
        cnt = Counter(t for r in chunk_rows for t in r[3])
        ptags = [t for t, _ in cnt.most_common(8)]
    first_tag = ptags[0] if ptags else ""

    # ---- claims
    cl_x = {} if kind == "l" else None          # talks: claim id -> (text, raw tags, basis chunks, review) for the answers of the asked family
    claims, claim_by_id = [], {}
    for c in fam["claim_nodes"]:
        t = clean(g(c, "claim_text", "english_rendering_for_retrieval", "original_claim_text_or_pointer"), 260)
        if not t:
            st["shape:claim_without_text"] += 1
            continue
        cf = conf_of(c)
        ctype = (clean(c.get("claim_type"), 28).lower().replace(" ", "_") or "other")
        ev = clean(c.get("evidence_type"), 32).upper().replace(" ", "_")
        rv = bool(c.get("senior_review_required") is True)
        claims.append((t, ctype, ev, cf, rv))
        cid_ = c.get("claim_id")
        if isinstance(cid_, str):
            claim_by_id[cid_] = (t, cf)
            if cl_x is not None:
                k_ = nid(cid_)
                if k_ and k_ not in cl_x:
                    cl_x[k_] = (t, c.get("domain_tags"), c.get("basis_chunk_ids"), rv)
        st["claimType:" + ctype] += 1
        st["conf:" + ("<50" if cf < 50 else "50-59" if cf < 60 else "60-69" if cf < 70 else "70-79" if cf < 80 else "80-89" if cf < 90 else "90-94" if cf < 95 else "95-100")] += 1
        if rv:
            st["claims_flagged"] += 1
        st["conf_sum"] += cf
    st["claims"] += len(claims)
    claims.sort(key=lambda x: -x[3])

    # ---- concepts
    local, concepts, seen = {}, [], set()
    chunk_con = defaultdict(list)
    claim_con, defs_of = defaultdict(list), {}
    rows = []
    for c in fam["concept_nodes"]:
        raw = c.get("concept_id")
        label = clean(g(c, "label", "name", "title"), 90)
        cid = canon_cid(raw, label)
        if not cid:
            st["shape:concept_without_id"] += 1
            continue
        if isinstance(raw, str):
            local[raw] = cid
            if raw != cid:
                st["cid_normalised"] += 1
        if cid in seen:
            continue
        seen.add(cid)
        if not label:
            label = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", cid.split("_", 1)[1])
        ctype = clean(c.get("type"), 30).lower().replace(" ", "_") or "other"
        defs = c.get("defined_by_claim_ids") if isinstance(c.get("defined_by_claim_ids"), list) else []
        occ = c.get("source_occurrence_refs") if isinstance(c.get("source_occurrence_refs"), list) else []
        if cl_x is not None and defs:
            defs_of[cid] = defs
        cf = conf_of(c)
        cdef = clean(c.get("canonical_definition"), 400)
        desc = cdef or clean(c.get("description"), 400)
        dq = (0 if _CONTEXTUAL.search(desc) else 2) + (1 if cdef else 0)      # 3 = canonical & context-free … 0 = contextual description
        score = cf + 4 * len(defs) + 2 * len(occ) + (10 if cdef else 0)
        dcl = []
        for x in defs:
            if isinstance(x, str) and x in claim_by_id:
                dcl.append(claim_by_id[x])
                if len(dcl) >= 2:
                    break
        rows.append((score, len(rows), cid, label, ctype, desc, tuple(strs(c.get("aliases"), 60, 6)), tuple(strs(g(c, "sanskrit_labels", "sacred_labels"), 50, 6)),
                     tuple(canon_tags(c.get("domain_tags"), st, 4)), cf, 1 if (defs or cdef) else 0, AUTH.get(c.get("authority_code"), 0) or KIND_AUTH[kind] - 1, tuple(dcl), occ, dq))
    rows.sort(key=lambda r: (-r[0], r[1]))
    for rank, r in enumerate(rows):
        (_, _, cid, label, ctype, desc, aliases, sanskrit, ctags, cf, defined, auth, dcl, occ, dq) = r
        concepts.append([cid, cut(label, 60), ctype])
        out["cm"].append((cid, label, ctype, desc, aliases, sanskrit, ctags, cf, defined, auth, dcl, seg, 1 if rank < 3 else 0, dq))
        for x in occ:
            if isinstance(x, str) and len(chunk_con[x]) < 4:
                chunk_con[x].append(cid)
        for x in defs_of.get(cid, ()):
            k_ = nid(x)
            if k_ and len(claim_con[k_]) < 4:
                claim_con[k_].append(cid)
    out["co"].append([c[0] for c in concepts[:6]])
    top_cids = [c[0] for c in concepts[:3]]

    def rel_cids(v, lim=5):
        res = []
        if isinstance(v, list):
            for x in v:
                if not isinstance(x, str):
                    continue
                c = local.get(x) or (canon_cid(x) if _KNOWNPFX.match(x) else None)
                if c and c not in res:
                    res.append(c)
                    if len(res) >= lim:
                        break
        return res

    # ---- concept <-> concept relationships
    for r in fam["relationship_records"]:
        a, b = r.get("source_node_id"), r.get("target_node_id")
        if not (isinstance(a, str) and isinstance(b, str)):
            continue
        ca = local.get(a) or (canon_cid(a) if _KNOWNPFX.match(a) else None)
        cb = local.get(b) or (canon_cid(b) if _KNOWNPFX.match(b) else None)
        if not ca or not cb or ca == cb:
            continue
        t = re.sub(r"[^A-Z0-9]+", "_", clean(r.get("relationship_type"), 40).upper()).strip("_") or "RELATED_TO"
        out["rel"].append((ca, cb, REL_SYN.get(t, t)))
    st["relationships"] += len(fam["relationship_records"])

    def item_tag(x):
        t = canon_tags(x.get("domain_tags"), st, 1)
        return t[0] if t else first_tag

    # ---- instructions
    instr = []
    for x in fam["instructions"]:
        t = clean(g(x, "instruction", "instruction_text", "text"), 220)
        if not t:
            continue
        cf = conf_of(x)
        ity = clean(x.get("instruction_type"), 40).lower().replace(" ", "_")
        dom = strs(x.get("application_domains"), 32, 4)
        instr.append((t, ity, dom, cf))
        sit = clean(g(x, "applies_to_situation", "conditionality"), 110) if isinstance(g(x, "applies_to_situation", "conditionality"), str) else ""
        # general teachings first; applications next; person-specific directives of the letters (organisational, financial,
        # "other" ...) last
        gen = 0 if ity in GENERAL_INSTR else (-30 if ity.endswith("application") else -120)
        out["cat"].append(("instructions", first_tag, t, sit if sit != t else "", dom[:3], seg, rel_cids(x.get("related_concept_ids"), 3), cf * 10 + kb + gen))
    instr.sort(key=lambda x: -x[3])

    # ---- process chains
    chains = []
    for x in fam["process_chains"]:
        title = clean(g(x, "title", "label", "name"), 110)
        steps_raw = x.get("steps") if isinstance(x.get("steps"), list) else []
        srt = []
        for i, s_ in enumerate(steps_raw):
            if isinstance(s_, dict):
                lab = clean(g(s_, "step_label", "label", "title"), 64).rstrip(":. ")
                des = clean(g(s_, "step_description", "description", "text"), 200)
                if lab and des and not fold(des).startswith(fold(lab)[:40]):
                    txt = lab + ": " + des                       # the catalogue UI splits "Label: description"
                else:
                    txt = des or lab
                sn = s_.get("step_number")
                srt.append((sn if isinstance(sn, (int, float)) and not isinstance(sn, bool) else i + 1, i, cut(txt, 120)))
            elif isinstance(s_, str):
                srt.append((i + 1, i, clean(s_, 120)))
        srt.sort()
        steps = [t for _, _, t in srt if t][:10]
        if not title or not steps:
            continue
        cf = conf_of(x)
        pty = clean(x.get("process_type"), 64).lower().replace(" ", "_").rstrip("…")
        chains.append((title, pty, steps, cf))
        # catalogue `text` = the type token only when it is a short machine label (the chains page shows it as a chip, anything
        # longer would be rendered as a paragraph)
        pty_cat = pty if (pty and len(pty) <= 48 and len(re.split(r"[\s_-]+", pty)) <= 4 and not re.search(r"[.!?,;:…]", pty)) else ""
        out["cat"].append(("chains", item_tag(x), title, pty_cat, [cut(s, 100) for s in steps[:8]], seg, rel_cids(x.get("related_concept_ids"), 4), cf * 10 + kb + min(len(steps), 6)))
    chains.sort(key=lambda x: -x[3])

    # ---- analogies
    analogies = []
    for x in fam["analogies"]:
        title = clean(g(x, "title_or_label", "title", "label"), 110)
        text = clean(g(x, "analogy_summary", "summary", "description"), 300)
        if not title and not text:
            continue
        ill = clean(g(x, "target_domain", "illustrates"), 110)
        cf = conf_of(x)
        analogies.append((title or cut(text, 80), text, ill, cf))
        out["cat"].append(("analogies", item_tag(x), title or cut(text, 80), text, [ill] if ill else [], seg, rel_cids(x.get("related_concept_ids"), 4) or top_cids[:2], cf * 10 + kb))
    analogies.sort(key=lambda x: -x[3])

    # ---- refuted views
    refuted = []
    for x in fam["refuted_views"]:
        label = clean(g(x, "view_label", "label", "title"), 130)
        text = clean(g(x, "view_summary", "summary"), 240)
        if not label and not text:
            continue
        holder = clean(x.get("who_or_what_holds_view"), 80)
        reply = clean(g(x, "refutation_reason", "refutation", "reply"), 300)
        cf = conf_of(x)
        refuted.append((label or cut(text, 90), text, holder, reply, cf))
        # extra = [who holds the view (<= 80 chars), the view in a sentence (> 90 chars, so the UI can tell them apart)]
        note = cut(text, 220) if (reply and label and len(text) > 90) else ""
        out["cat"].append(("refuted", item_tag(x), label or cut(text, 90), reply or text, ([holder] if holder else []) + ([note] if note else []), seg, top_cids[:3], cf * 10 + kb))
    refuted.sort(key=lambda x: -x[4])

    # ---- stories
    stories = []
    for x in fam["stories_or_events"]:
        title = clean(g(x, "title_or_short_label", "title", "label"), 110)
        text = clean(g(x, "story_summary", "summary", "description"), 300)
        if not title and not text:
            continue
        who = strs(x.get("characters_or_persons"), 40, 6)
        where = strs(x.get("places"), 40, 4)
        cf = conf_of(x)
        stories.append((title or cut(text, 80), text, who, where, cf))
        out["cat"].append(("stories", item_tag(x), title or cut(text, 80), text, who[:5], seg, rel_cids(x.get("related_concept_ids"), 4), cf * 10 + kb))
    stories.sort(key=lambda x: -x[4])

    # ---- scriptural citations
    cites, seen_c = [], set()
    for x in fam["scriptural_source_nodes"]:
        ref = clean(g(x, "source_reference", "citation_marker_text", "normalized_reference_candidate", "source_name"), 80)
        cands = [x.get("canonical_passage_candidate_id"), x.get("normalized_reference_candidate"), x.get("source_reference"), x.get("citation_marker_text")]
        vid, bookish = resolve_verse(cands)
        quote = clean(g(x, "quoted_text_as_appears", "quoted_text_iast", "citation_text_or_pointer"), 160)
        if not ref and not vid:
            continue
        st["cites"] += 1
        if vid:
            st["cites_resolved"] += 1
        elif bookish:
            st["cites_unresolved_corpus_book"] += 1
            if len(out["unres"]) < 2:
                out["unres"].append(clean(x.get("canonical_passage_candidate_id") or ref, 60))
        else:
            st["cites_other_scripture"] += 1
        key = vid or fold(ref)
        if key in seen_c:
            continue
        seen_c.add(key)
        cites.append((ref, vid, quote))
    cites.sort(key=lambda c: 0 if c[1] else 1)

    # ---- questions (from the chunks' answers_questions)
    questions, qseen = [], set()
    for (chid, summ, qs, ctags, cf, chtype) in sorted(chunk_rows, key=lambda r: -r[4]):
        first = True
        for q in qs:
            st["questions"] += 1
            k = _NONALNUM.sub("", fold(q))
            if len(k) < 8 or k in qseen:
                continue
            qseen.add(k)
            if len(questions) < 8:
                questions.append(q)
            if first and summ:                     # catalogue: one question per chunk, answered by that chunk's summary
                first = False
                pen = (15 if chtype in LOW_VALUE_CHUNKS else 0) + (40 if _CONTEXTUAL.search(q) else 0) + (10 if len(q) < 25 else 0)
                out["cat"].append(("questions", (ctags[0] if ctags else first_tag), q, summ, None, seg, chunk_con.get(chid, [])[:3] or top_cids[:2], (cf - pen) * 10))

    # ---- flags, status, warnings
    flags = []
    for x in fam["siddhanta_validation_flags"]:
        t = clean(g(x, "topic", "flag_topic", "sensitivity_topic", "flag_type", "flag", "concern", "issue"), 90)
        if t and t not in flags:
            flags.append(t)
            short = re.split(r"\s*[(:;—–/]\s*|\s+-\s+", t)[0].strip()
            st["flag:" + cut(short, 48)] += 1
    for x in fam["validation_warnings"]:
        w = clean(g(x, "code", "warning_type", "type"), 48)
        if w:
            st["warn:" + w.upper().replace(" ", "_")] += 1
    status = clean(d.get("overall_status"), 48)
    if not status:
        iv = d.get("independent_validation") if isinstance(d.get("independent_validation"), dict) else {}
        vr = d.get("validation_report") if isinstance(d.get("validation_report"), dict) else {}
        status = clean(d.get("postprocessing_status"), 48) or clean(iv.get("overall_status"), 48) or clean(vr.get("validation_status"), 48) or "UNKNOWN"
        st["shape:overall_status_missing"] += 1
    status = status.upper().replace(" ", "_")

    for k_, n_ in (("analogies", len(analogies)), ("refuted", len(refuted)), ("chains", len(chains)), ("instructions", len(instr)), ("stories", len(stories)), ("mentions", len(concepts)), ("chunks", len(chunk_rows))):
        st[k_] += n_
    for c in concepts:
        st["conceptType:" + c[2]] += 1
    st["parts"] += 1
    if not (chunk_rows or concepts or claims):
        st["parts_empty"] += 1
    cs = [c[3] for c in claims]
    out["dom"].append((ptags, seg, len(claims), (sum(cs) / len(cs)) if cs else 0))
    out["status"].append(status)
    if cl_x is not None:                         # the audience's questions and the answers pointing at claims: resolved per talk in asked_of_talk
        qn = [(pos, nid(q.get("question_id")), clean(g(q, "question_text_or_pointer", "question_text", "question", "text")),
               clean(q.get("question_type"), 40).lower().replace(" ", "_"), q.get("asked_by_turn_id"), nids(q.get("answered_by_answer_ids")),
               q.get("senior_review_required") is True, len(nids(q.get("cross_segment_answer_candidate_ids"))))
              for pos, q in enumerate(fam["question_nodes"], 1)]
        an = [(nid(a.get("answer_id")), nids(a.get("answers_question_ids")), nids(a.get("basis_claim_ids"))) for a in fam["answer_nodes"]]
        chcon = {}
        for k_, v_ in chunk_con.items():
            if v_:
                chcon.setdefault(nid(k_), v_)
        clab = [(" " + textkey(c[1]) + " ", c[0]) for c in concepts] if qn else ()       # to find the part's concepts named in a question or its answer
        out["_aq"].append({"seg": seg, "q": qn, "a": an, "cl": cl_x, "ccon": claim_con, "chcon": chcon, "tags": ptags, "clab": clab})
    return {"seg": seg, "tags": ptags, "summary": summaries, "concepts": concepts, "claims": claims, "instr": instr, "chains": chains,
            "analogies": analogies, "refuted": refuted, "stories": stories, "cites": cites, "questions": questions, "flags": flags, "status": status}


# ----------------------------------------------------------------------------- asked: the audience's questions in the talks
TALK_PATH = {}     # lecture id -> stage-3 file of the talk; filled in main() and inherited by the forked workers
TALK_SP = {}       # lecture id -> person slugs of its other speakers (LectureStub.sp)
PEOPLE = {}        # person slug -> compact spellings of the name and its aliases (index/people)
GENERIC = set()    # words of the labels index/qa uses for unnamed speakers (devotee, guest, indian, man, reporter …)
_TURN = re.compile(r"_S(\d+)_T([A-Za-z0-9]+)$")
_PAREN_N = re.compile(r"\s*\(\d+\)\s*$")
_LEC_PFX = re.compile(r"^LECTURE_", re.I)
_SP_NAMES = ("prabhupada", "srilaprabhupada")


def nid(x):
    """node ids are written with and without a LECTURE_ prefix, sometimes inside one file — they are compared without it"""
    if not isinstance(x, str):
        return None
    return _LEC_PFX.sub("", x.strip()) or None


def nids(v):
    if isinstance(v, str):
        v = [v]
    if not isinstance(v, list):
        return []
    res = []
    for x in v:
        k = nid(x)
        if k and k not in res:
            res.append(k)
    return res


def turn_key(tid):
    """(segment, turn number) of a turn id such as 760502_RC1_FIJI_S01_T002 — the same in stage 3 and in the extraction's pointers"""
    m = _TURN.search(tid) if isinstance(tid, str) else None
    if not m:
        return None
    t = m.group(2)
    return (int(m.group(1)), str(int(t)) if t.isdigit() and t.isascii() else t.upper())


def textkey(s):
    return _NONALNUM.sub(" ", fold(s)).strip()


def talk_turns(uid):
    """segment -> [[turn number, speaker label, spoken by someone other than Śrīla Prabhupāda?, text, folded text | None, one of
    Śrīla Prabhupāda's turns?]] from the stage-3 transcript; None when the talk has no transcript file"""
    path = TALK_PATH.get(uid)
    if not path:
        return None
    try:
        with open(path, "rb") as f:
            raw = json.loads(f.read())
        segs = {}
        for sg in raw.get("segments") or []:
            for t in (sg.get("speaker_turns") or []) if isinstance(sg, dict) else []:
                k = turn_key(t.get("turn_id")) if isinstance(t, dict) else None
                if k is None:
                    continue
                sp = _WS.sub(" ", t.get("speaker") or "").strip().strip("*: ") if isinstance(t.get("speaker"), str) else ""    # as build_index.py names speakers
                his = t.get("speaker_role") == "primary_lecturer" or _NONALNUM.sub("", fold(sp)) in _SP_NAMES
                segs.setdefault(k[0], []).append([k[1], sp, bool(sp) and not his, t.get("text") if isinstance(t.get("text"), str) else "", None, his])
        return segs
    except Exception:
        return None


def person_slug(uid, who):
    """the person page of a speaker label: a person who speaks in this talk (LectureStub.sp) and bears the name — the rule that
    reproduces whoSlug of index/qa exactly"""
    k = _NONALNUM.sub("", fold(_PAREN_N.sub("", who)))
    if k:
        for s in TALK_SP.get(uid, ()):
            if k in PEOPLE.get(s, ()):
                return s
    return None


def generic_label(who):
    """Devotee, Guest (2), Indian man, Reporter …: a label made only of the words the stage-3 Q&A index uses for unnamed speakers"""
    n = _PAREN_N.sub("", who).strip()
    words = re.findall(r"[a-z']+", fold(n))
    return bool(words) and len(n.split()) <= 5 and all(w in GENERIC for w in words)


def asked_of_talk(uid, files, st):
    """The audience's questions of one talk. `files`: what reduce_file kept of each segment file, in segment order.
    -> [(seg, pos, text, type, who, whoSlug, answering claim texts, number of answering claims, concept ids, tags, review)],
    exact repeats dropped."""
    st["asked:answer_nodes"] += sum(len(f["a"]) for f in files)
    if not any(f["q"] for f in files):
        return []
    # where every answer, claim and question id occurs: a pointer is followed inside its own segment file first, and into
    # another file only when the id occurs in exactly one
    ans_at, cl_at, q_at = defaultdict(list), defaultdict(list), defaultdict(list)
    for fi, f in enumerate(files):
        for ai, a in enumerate(f["a"]):
            if a[0]:
                ans_at[a[0]].append((fi, ai))
        for cid in f["cl"]:
            cl_at[cid].append((fi, cid))
        for qi, q in enumerate(f["q"]):
            if q[1]:
                q_at[q[1]].append((fi, qi))

    def pick(at, key, fi):
        occ = at.get(key)
        if not occ:
            return None
        for o in occ:
            if o[0] == fi:
                return o
        return occ[0] if len(occ) == 1 else None

    rev = defaultdict(list)                       # question -> answers that name it (the pointer may exist in one direction only)
    for fi, f in enumerate(files):
        for ai, a in enumerate(f["a"]):
            for qid in a[1]:
                o = pick(q_at, qid, fi)
                if o is not None:
                    rev[o].append((fi, ai))
    turns, sink = None, Counter()
    recs = []
    for fi, f in enumerate(files):
        seg = f["seg"]
        for qi, (pos, qid, text, qtype, tid, aids, review, ncross) in enumerate(f["q"]):
            st["asked:extracted"] += 1
            if not text:
                st["asked:dropped_no_text"] += 1
                continue
            m_ = re.match(r"[a-z_]+", qtype)              # one polluted value in the data: objection`objection`
            r = {"seg": seg, "pos": pos, "type": (m_.group(0).strip("_") if m_ else "") or "other", "review": review, "flags": []}
            r["text"] = cut(text, ASKED_Q_LEN)
            if len(text) > ASKED_Q_LEN:
                r["flags"].append("text_cut")
            # ---- the answer: answer nodes -> their basis claims, in the extraction's order
            answers = []
            for aid in aids:
                o = pick(ans_at, aid, fi)
                if o is None:
                    r["flags"].append("answer_pointer_unresolved")
                elif o not in answers:
                    answers.append(o)
            nfwd = len(answers)
            for o in rev.get((fi, qi), ()):
                if o not in answers:
                    answers.append(o)
            if answers and not nfwd:
                r["flags"].append("answer_by_reverse_pointer_only")
            texts, tkeys, cids, tags, seen_c = [], set(), [], Counter(), set()
            for (fa, ai) in answers:
                if fa != fi:
                    r["flags"].append("answer_in_other_segment")
                for cid in files[fa]["a"][ai][2]:
                    o = pick(cl_at, cid, fa)
                    if o is None:
                        r["flags"].append("claim_pointer_unresolved")
                        continue
                    if o in seen_c:
                        continue
                    seen_c.add(o)
                    fc = files[o[0]]
                    (t, rtags, chunks, rv) = fc["cl"][cid]
                    tk = textkey(t)
                    if tk in tkeys:
                        continue
                    tkeys.add(tk)
                    texts.append(t)
                    if rv:
                        r["review"] = True
                    for tg in canon_tags(rtags, sink, 3):
                        tags[tg] += 1
                    for c in fc["ccon"].get(cid, ()):
                        if c not in cids:
                            cids.append(c)
                    for ch in nids(chunks):
                        for c in fc["chcon"].get(ch, ()):
                            if c not in cids:
                                cids.append(c)
            if not texts:
                r["flags"].append("unanswered:" + ("no_pointer" if not (aids or answers) else "answer_node_missing" if not answers else "answer_without_claims"))
                if ncross:
                    r["flags"].append("unanswered_but_cross_segment_candidates")
            # concepts: those the answering claims define, those found in the passages the claims rest on, then the concepts of
            # this part of the talk that the question or its answer names. Nothing looser: a question may have none
            hay = " " + textkey(" ".join([text] + texts)) + " "
            for (lab, c) in f["clab"]:
                if len(lab) > 4 and c not in cids and lab in hay:
                    cids.append(c)
            first = {t_: i_ for i_, t_ in enumerate(tags)}              # most frequent among the answering claims, then first seen
            tg_ = sorted(tags, key=lambda t_: (-tags[t_], first[t_]))[:ASKED_NTAG]
            if not tg_:
                r["flags"].append("tags_from_part")
                tg_ = list(f["tags"][:2])                               # no answer (or untagged claims): what this part of the talk is about
            r["a"], r["cids"], r["tags"] = texts, cids[:8], tg_
            # ---- who asked: the speaker of the turn the extraction points to, read in the stage-3 transcript
            key = turn_key(tid)
            r["tkey"] = key if key else (seg, "?" + tid.strip()) if isinstance(tid, str) and tid.strip() else (seg, "")
            who = ""
            if key is None:
                r["flags"].append("turn_id_unparsable" if isinstance(tid, str) and tid.strip() else "no_turn_id")
            else:
                if turns is None:
                    turns = talk_turns(uid) or {}
                    if not turns:
                        st["asked:talks_without_transcript_turns"] += 1
                trs = turns.get(key[0], ())
                tr = next((x for x in trs if x[0] == key[1]), None)
                if tr is None:
                    r["flags"].append("turn_not_in_transcript")
                else:
                    k = textkey(text)
                    pre = k[:30] if len(k) > 30 else None

                    def has(x):
                        if x[4] is None:
                            x[4] = textkey(x[3])
                        return bool(k) and (k in x[4] or (pre is not None and pre in x[4]))

                    if has(tr):
                        r["flags"].append("turn_text_verbatim")
                    else:
                        # mis-pointed: the wording stands in exactly one other turn of the segment. Only turns of other speakers
                        # count — Śrīla Prabhupāda often repeats the question before he answers it
                        others = [x for x in trs if x is not tr and x[2] and has(x)]
                        if len(others) == 1:
                            tr = others[0]
                            r["flags"].append("turn_corrected_by_text")
                        else:
                            r["flags"].append("turn_text_paraphrased")
                    if tr[2]:
                        who = tr[1]
                    else:
                        r["flags"].append("turn_is_lecturer" if tr[5] else "turn_without_speaker")
            r["who"] = cut(who, 60)
            recs.append(r)
    # ---- exact repeats inside the talk: the same wording on the same asking turn is one node written twice
    best = {}
    for i, r in enumerate(recs):
        k = (textkey(r["text"]), r["tkey"])
        j = best.get(k)
        if j is None or len(recs[j]["a"]) < len(r["a"]):
            best[k] = i
    keep_ = set(best.values())
    res = []
    for i, r in enumerate(recs):
        if i not in keep_:
            st["asked:dropped_repeat"] += 1
            continue
        for fl in set(r["flags"]):
            st["asked:" + fl] += 1
        slug = person_slug(uid, r["who"]) if r["who"] else None
        if r["who"] and slug is None and not generic_label(r["who"]):
            r["who"] = ""                          # neither a person of this talk nor a generic label: mostly a sentence opening that
            st["asked:speaker_label_not_usable"] += 1                  # the transcript parser took for a speaker ("Just like the cat")
        res.append((r["seg"], r["pos"], r["text"], r["type"], r["who"], slug, tuple(r["a"][:ASKED_LEVELS[0][0]]), len(r["a"]), tuple(r["cids"]), tuple(r["tags"]), r["review"]))
    return res


def step_cut(s, n):
    """A chain step is "Label: description". When it has to be cut short, the whole label is worth more than the label plus
    the first words of the description."""
    if len(s) <= n:
        return s
    i = s.find(": ")
    if 3 <= i <= 64 and i <= n and (n < 70 or i > n - 14):
        return s[:i]
    return cut(s, n)


def shape(p, lv, li=0):
    (nsum, lsum, ncon, ncl, lcl, nin, lin, nch, nst, lst, nan, lan, nrf, lrf, nsto, lsto, nci, lqu, nq, nfl) = lv
    deep = lrf <= 110            # small budget: the label already names the refuted view, so the bytes go to the reply
    return {
        "seg": p["seg"], "tags": p["tags"][:6 if li < 12 else 4],
        "summary": [cut(s, lsum) for s in p["summary"][:nsum]],
        "concepts": p["concepts"][:ncon],
        "claims": [{"t": cut(c[0], lcl), "type": c[1], "ev": c[2], "conf": c[3], "review": c[4]} for c in p["claims"][:ncl]],
        "instr": [{"t": cut(i[0], lin), "type": i[1], "dom": i[2][:3]} for i in p["instr"][:nin]],
        "chains": [{"title": cut(c[0], 90), "type": c[1], "steps": [step_cut(s, lst) for s in c[2][:nst]]} for c in p["chains"][:nch]],
        "analogies": [{"title": cut(a[0], 90), "text": cut(a[1], lan), "illustrates": cut(a[2], 90)} for a in p["analogies"][:nan]],
        "refuted": [{"label": cut(r[0], 100), "text": "" if (deep and r[3]) else cut(r[1], lrf), "holder": cut(r[2], 70),
                     "reply": cut(r[3], lrf + 30 if deep else lrf)} for r in p["refuted"][:nrf]],
        "stories": [{"title": cut(s[0], 90), "text": cut(s[1], lsto), "who": s[2][:5 if lsto else 3], "where": s[3][:3 if lsto else 2]} for s in p["stories"][:nsto]],
        "cites": [{"ref": c[0], "id": c[1], "quote": cut(c[2], lqu)} for c in p["cites"][:nci]],
        "questions": p["questions"][:nq], "flags": [cut(f, 70) for f in p["flags"][:nfl]], "status": p["status"],
    }


def fit(p, budget):
    for li, lv in enumerate(LEVELS):
        o = shape(p, lv, li)
        s = dumps(o)
        if len(s.encode("utf-8")) <= budget:
            return s, li
    return s, len(LEVELS) - 1


def process_unit(task):
    kind, uid, files = task
    out = {"k": kind, "u": uid, "cm": [], "rel": [], "co": [], "cat": [], "st": Counter(), "dom": [], "status": [], "unres": [], "bad": [], "n": 0, "bytes": 0,
           "asked": [], "_aq": []}
    st = out["st"]
    parts = []
    for seg, path in files:
        try:
            with open(path, "rb") as f:
                d = json.loads(f.read())
            if not isinstance(d, dict):
                raise ValueError("top level is not an object")
        except Exception as e:
            st["skip:malformed_json"] += 1
            out["bad"].append(os.path.basename(path) + ": " + str(e)[:80])
            continue
        try:
            parts.append(reduce_file(kind, uid, seg, d, out))
        except Exception as e:  # never crash on one bad file
            st["skip:reduce_error"] += 1
            out["bad"].append(os.path.basename(path) + ": " + type(e).__name__ + " " + str(e)[:80])
        del d
    aq = out.pop("_aq")
    if not parts:
        st["skip:unit_without_usable_parts"] += 1
        return out
    if aq:
        try:
            out["asked"] = asked_of_talk(uid, aq, st)
        except Exception as e:                    # the unit file must not be lost over the asked family
            st["skip:asked_error"] += 1
            out["bad"].append(uid + " (asked): " + type(e).__name__ + " " + str(e)[:80])
    del aq
    budget = (UNIT_FILE_BUDGET - 40 - len(uid.encode("utf-8"))) if (kind in ("v", "t") and len(parts) == 1) else PART_BUDGET.get(kind, 2300)
    strs_ = []
    for p in parts:
        s, li = fit(p, budget)
        st["fit_level:%s:%02d" % (kind, li)] += 1
        strs_.append(s)
    body = '{"id":%s,"kind":"%s","parts":[%s]}' % (json.dumps(uid, ensure_ascii=False), kind, ",".join(strs_))
    data = body.encode("utf-8")
    with open(os.path.join(OUT, "unit", kind, uid + ".json"), "wb") as f:
        f.write(data)
    out["n"] = len(parts)
    out["bytes"] = len(data)
    return out


# ----------------------------------------------------------------------------- task discovery
def nfc(s):
    return unicodedata.normalize("NFC", s)


def load_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def lecture_fuzzy_key(i):
    """date + book + numbers without zero padding + first 6 letters of the place: 660302_BG_02_07_NEWYOR == 660302_BG_2_7_NEW_YORK"""
    p = fold(i).upper().split("_")
    nums = [str(int(t)) for t in p[1:] if t.isdigit()]
    words = [t for t in p[1:] if not t.isdigit()]
    return "|".join([p[0], words[0] if words else "", ".".join(nums), "".join(words[1:])[:6]])


def discover(src, index_dir, corpus_dir, limit, rep):
    """-> tasks, meta (dates, books …). Unit ids are mapped onto the ids used by the stage-3 index / mirror."""
    lect = load_json(os.path.join(index_dir, "lectures.json"), None)
    lett = load_json(os.path.join(index_dir, "letters.json"), None)
    books = load_json(os.path.join(index_dir, "books.json"), None)
    date_of, col_of, book_of = {}, {}, {}
    dp_of, talk_of = {}, {}
    lect_ids, lect_fold = {}, {}
    if isinstance(lect, list):
        for r in lect:
            if isinstance(r, dict) and isinstance(r.get("id"), str):
                lect_ids[nfc(r["id"])] = r["id"]
                lect_fold[fold(r["id"])] = r["id"]
                date_of[r["id"]] = r.get("d") if isinstance(r.get("d"), str) else None
                col_of[r["id"]] = r.get("col") or "CONV"
                talk_of[r["id"]] = r
                if isinstance(r.get("dp"), str):
                    dp_of[r["id"]] = r["dp"]
    else:  # fall back to the mirror's file names
        rep["notes"].append("index/lectures.json missing: lecture ids/dates taken from mirror file names")
        ld = os.path.join(corpus_dir, "lectures")
        if os.path.isdir(ld):
            for c in os.listdir(ld):
                for f in os.listdir(os.path.join(ld, c)):
                    if f.endswith(".json"):
                        i = f[:-5]
                        lect_ids[nfc(i)] = i
                        lect_fold[fold(i)] = i
                        col_of[i] = c.replace("_v2", "")
                        date_of[i] = ("19%s-%s-%s" % (i[0:2], i[2:4], i[4:6])) if re.match(r"^\d{6}_", i) else None
    lett_ids = {}
    if isinstance(lett, list):
        for r in lett:
            if isinstance(r, dict) and isinstance(r.get("id"), str):
                lett_ids[nfc(r["id"])] = r["id"]
                date_of[r["id"]] = r.get("d") if isinstance(r.get("d"), str) else None
                if isinstance(r.get("dp"), str):
                    dp_of[r["id"]] = r["dp"]
    stem_code = {}
    if isinstance(books, list):
        for b in books:
            for ch in (b.get("chapters") or []) if isinstance(b, dict) else []:
                if isinstance(ch, dict) and isinstance(ch.get("id"), str):
                    stem_code[ch["id"]] = b.get("code")
    else:
        od = os.path.join(corpus_dir, "other_texts")
        if os.path.isdir(od):
            for c in os.listdir(od):
                for f in os.listdir(os.path.join(od, c)):
                    if f.endswith(".json"):
                        stem_code[f[:-5]] = c

    tasks = []
    # verses
    d = os.path.join(src, "kg_extracted_v8")
    vt = []
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        m = re.match(r"^(.+)_kg_v8_claude\.json$", f)
        if not m:
            rep["skipped_names"]["kg_extracted_v8"].append(f)
            continue
        stem = m.group(1)
        uid = stem if stem in VIDS else None
        if uid is None:
            p = parse_verse(stem)
            uid = VMAP.get(p[0], {}).get(p[1]) if p else None
            if uid is None:
                uid = stem
                rep["units_not_in_mirror"]["v"].append(stem)
        vt.append(("v", uid, [(None, os.path.join(d, f))]))
        book_of[uid] = uid.split("_")[0]
    # lectures
    d = os.path.join(src, "kg_extracted_v9_lectures")
    groups = defaultdict(list)
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        m = re.match(r"^(.+)_S(\d+)_kg_v9_claude\.json$", f)
        if not m:
            rep["skipped_names"]["kg_extracted_v9_lectures"].append(f)
            continue
        groups[nfc(m.group(1))].append((int(m.group(2)), os.path.join(d, f)))
    lt_map = {}
    fuzzy = defaultdict(list)
    for i in lect_ids.values():
        fuzzy[lecture_fuzzy_key(i)].append(i)
    for lid, files in sorted(groups.items()):
        uid = lect_ids.get(lid) or lect_fold.get(fold(lid))
        if uid is None:
            # older id spelling in stage 4 (e.g. 660302_BG_02_07_NEWYOR): trust source_record.lecture_id, then a fuzzy key
            cand = None
            try:
                with open(sorted(files)[0][1], "rb") as fh:
                    sr = json.loads(fh.read()).get("source_record") or {}
                cand = sr.get("lecture_id") if isinstance(sr, dict) else None
            except Exception:
                pass
            if isinstance(cand, str):
                uid = lect_ids.get(nfc(cand)) or lect_fold.get(fold(cand))
            if uid is None:
                fz = fuzzy.get(lecture_fuzzy_key(lid)) or []
                uid = fz[0] if len(fz) == 1 else None
            if uid is not None:
                rep["units_remapped"]["l"].append([lid, uid])
        if uid is None:
            uid = lid
            rep["units_not_in_mirror"]["l"].append(lid)
            col_of.setdefault(uid, next((c for c in ("BG", "SB", "CC") if "_%s_" % c in uid), "CONV"))
            date_of.setdefault(uid, ("19%s-%s-%s" % (uid[0:2], uid[2:4], uid[4:6])) if re.match(r"^\d{6}_", uid) else None)
        if uid in lt_map:
            rep["notes"].append("two stage-4 lecture groups map to %s; kept the larger" % uid)
            if len(files) <= len(lt_map[uid]):
                continue
        lt_map[uid] = sorted(files)
        book_of[uid] = col_of.get(uid) or "CONV"
    lt = [("l", uid, files) for uid, files in sorted(lt_map.items())]
    # letters
    d = os.path.join(src, "kg_extracted_v10_letters")
    tt = []
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        m = re.match(r"^(.+)_kg_v10_claude\.json$", f)
        if not m:
            rep["skipped_names"]["kg_extracted_v10_letters"].append(f)
            continue
        stem = nfc(m.group(1))
        uid = lett_ids.get(stem)
        if uid is None:
            uid = stem
            rep["units_not_in_mirror"]["t"].append(stem)
            mm = re.match(r"^LTR_(\d{4})(\d{2})(\d{2})_", stem)
            date_of.setdefault(uid, "%s-%s-%s" % mm.groups() if mm else None)
        tt.append(("t", uid, [(None, os.path.join(d, f))]))
    # prose
    d = os.path.join(src, "kg_extracted_v10_prose")
    groups = defaultdict(list)
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        m = re.match(r"^(.+)_IC_(\d+)_kg_v10_claude\.json$", f)
        if not m:
            rep["skipped_names"]["kg_extracted_v10_prose"].append(f)
            continue
        groups[nfc(m.group(1))].append((int(m.group(2)), os.path.join(d, f)))
    bt = []
    for stem, files in sorted(groups.items()):
        if stem in stem_code or not stem_code:
            book_of[stem] = stem_code.get(stem) or (stem.split("_CH")[0] if "_CH" in stem else stem.split("_")[0])
            bt.append(("b", stem, sorted(files)))
            continue
        # stage 3 split a long chapter into {stem}_P1.._Pn: send every chunk to the part file that holds its chunk_id
        pstems = sorted((x for x in stem_code if re.match("^" + re.escape(stem) + r"_P\d+$", x)), key=lambda x: int(x.rsplit("_P", 1)[1]))
        if not pstems:
            rep["units_not_in_mirror"]["b"].append(stem)
            book_of[stem] = stem.split("_CH")[0] if "_CH" in stem else stem.split("_")[0]
            bt.append(("b", stem, sorted(files)))
            continue
        chunk_part = {}
        for ps in pstems:
            raw = load_json(os.path.join(corpus_dir, "other_texts", str(stem_code[ps]), ps + ".json"), {})
            for ch in (raw.get("chunks") or []) if isinstance(raw, dict) else []:
                if isinstance(ch, dict) and isinstance(ch.get("chunk_id"), str):
                    chunk_part[ch["chunk_id"]] = ps
        by_part, last = defaultdict(list), pstems[0]
        for seg, path in sorted(files):
            last = chunk_part.get("%s_IC_%03d" % (stem, seg), last)
            by_part[last].append((seg, path))
        for ps in pstems:
            if by_part.get(ps):
                book_of[ps] = stem_code[ps]
                bt.append(("b", ps, by_part[ps]))
        rep["units_remapped"]["b"].append([stem, [[ps, len(by_part.get(ps, []))] for ps in pstems]])
    for lst in (vt, lt, tt, bt):
        if limit and len(lst) > limit:
            step = len(lst) / float(limit)
            lst = [lst[int(i * step)] for i in range(limit)]
        tasks.extend(lst)
    # one definition of "year" for every family: the year of the date, else of the partial date (dp: "YYYY" | "YYYY-MM")
    year_of = {}
    for uid in set(date_of) | set(dp_of):
        for x in (date_of.get(uid), dp_of.get(uid)):
            if isinstance(x, str) and x[:4].isdigit() and x[:4].isascii() and x[:4] != "0000":
                year_of[uid] = x[:4]
                break
    # the asked family reads the asking turn's speaker in the stage-3 transcript and names the person as index/qa does
    paths, sp_of, people = {}, {}, {}
    for (_, uid, _) in lt:
        paths[uid] = os.path.join(corpus_dir, "lectures", (col_of.get(uid) or "CONV") + "_v2", uid + ".json")
        r = talk_of.get(uid)
        sp = [x for x in (r.get("sp") or []) if isinstance(x, str)] if r else []
        if sp:
            sp_of[uid] = sp
    names = {r.get("slug"): r.get("name") for r in load_json(os.path.join(index_dir, "people.json"), []) or [] if isinstance(r, dict)}
    for slug in sorted({x for v in sp_of.values() for x in v}):
        det = load_json(os.path.join(index_dir, "people", slug + ".json"), {}) or {}
        nm = [names.get(slug) or det.get("name") or ""] + [a for a in det.get("aliases") or [] if isinstance(a, str)]
        people[slug] = frozenset(k for k in (_NONALNUM.sub("", fold(x)) for x in nm if isinstance(x, str)) if k)
    generic = set()
    qdir = os.path.join(index_dir, "qa")
    for f in sorted(os.listdir(qdir)) if os.path.isdir(qdir) else []:
        if f.endswith(".json") and f != "index.json":
            for q in load_json(os.path.join(qdir, f), []) or []:
                if isinstance(q, dict) and q.get("whoSlug") is None and isinstance(q.get("who"), str):
                    generic.update(re.findall(r"[a-z']+", fold(_PAREN_N.sub("", q["who"]))))
    if lt and not generic:
        rep["notes"].append("index/qa missing: unnamed speakers (Devotee, Guest …) cannot be told from parser artefacts; asked.who is given for persons only")
    return tasks, {"date": date_of, "book": book_of, "year": year_of, "dp": dp_of, "talk": talk_of, "paths": paths, "sp": sp_of, "people": people,
                   "generic": generic}


# ----------------------------------------------------------------------------- aggregation (parent)
KIDX = {"v": 0, "l": 1, "t": 2, "b": 3}
PAIR = 1 << 22
RT = 1 << 16
KINDS = ("v", "b", "l", "t")
# Catalogues are stratified by source kind: a kind's quota is its weight x the number of items extracted from it, and
# items compete only within their kind (confidence is not comparable between verses, books, talks and letters).
KIND_WEIGHT = {"v": 1.0, "b": 2.0, "l": 1.0, "t": 0.7}
KIND_POOL = {"l": 0.75, "v": 0.45, "t": 0.35, "b": 0.25}      # in-memory candidate pool per kind, as a share of CAT_KEEP
GENERAL_INSTR = {"practice_instruction", "understanding_instruction", "avoidance_instruction", "authority_instruction"}


class CRec(object):
    """full aggregate of one concept (allocated on its 2nd mention; single mentions stay a compact tuple)"""
    __slots__ = ("labels", "types", "byKind", "byYear", "byYearT", "byBook", "tags", "dsc", "desc", "aliases", "sanskrit", "claims", "srcs")

    def __init__(self):
        self.labels = Counter()
        self.types = Counter()
        self.byKind = [0, 0, 0, 0]
        self.byYear = None
        self.byYearT = None      # of byYear, the mentions in letters (the timeline splits talks / letters)
        self.byBook = None
        self.tags = None
        self.dsc = (-1, -1, -1, -1)
        self.desc = ""
        self.aliases = None
        self.sanskrit = None
        self.claims = None
        self.srcs = {}


class Agg(object):
    def __init__(self, scale=1.0):
        self.st = Counter()
        self.units = Counter()
        self.unit_bytes = Counter()
        self.unit_disk = Counter()
        self.cidx = {}            # concept id -> int
        self.cids = []
        self.n = []
        self.first = []           # first mention (compact) until a second one arrives
        self.full = []            # CRec | None
        self.co = Counter()       # pair key -> co-occurrence count
        self.relk = Counter()     # pair key * RT + relationship type index -> count
        self.rtype = {"RELATED_TO": 0}
        self.rtypes = ["RELATED_TO"]
        self.cat = {k: {kd: [] for kd in KINDS} for k in CAT_SHARE if k != "questions"}     # name -> kind -> candidates
        self.q = {kd: {} for kd in KINDS}                                                  # kind -> dedupe key -> best item
        self.qseen = set()
        self.cat_seen = Counter()
        self.cat_kind = {k: Counter() for k in CAT_SHARE}                                  # name -> kind -> items extracted
        self.keep = {k: max(2000, int(v * scale)) for k, v in CAT_KEEP.items()}
        self.dom_n = Counter()
        self.dom_kind = defaultdict(Counter)
        self.dom_year = defaultdict(Counter)
        self.dom_year_t = defaultdict(Counter)                                             # of dom_year, the letters
        self.tl = {k: {"units": Counter(), "parts": Counter(), "mentions": Counter()} for k in KINDS}   # per kind: year ("" = none) -> n
        self.asked = []                                                                    # the audience's questions (see asked_of_talk)
        self.dom_con = defaultdict(Counter)
        self.dom_src = defaultdict(dict)
        self.status_units = Counter()
        self.coll = defaultdict(lambda: [0, 0, 0, 0.0])   # units, claims, flagged, conf sum
        self.bad = []
        self.unres = Counter()

    def ci(self, cid):
        i = self.cidx.get(cid)
        if i is None:
            i = len(self.cids)
            self.cidx[cid] = i
            self.cids.append(cid)
            self.n.append(0)
            self.first.append(None)
            self.full.append(None)
        return i


def coll_key(kind, uid, book):
    return ("Verses · " + book) if kind == "v" else ("Lectures · " + book) if kind == "l" else "Letters" if kind == "t" else ("Books · " + book)


def disk(n):
    return (n + BLOCK - 1) // BLOCK * BLOCK


def apply_mention(A, i, m, kind, uid, year, book):
    (cid, label, ctype, desc, aliases, sanskrit, ctags, cf, defined, auth, dcl, seg, central, dq) = m
    R = A.full[i]
    R.labels[label] += 1
    R.types[ctype] += 1
    R.byKind[KIDX[kind]] += 1
    if year:
        if R.byYear is None:
            R.byYear = Counter()
        R.byYear[year] += 1
        if kind == "t":
            if R.byYearT is None:
                R.byYearT = Counter()
            R.byYearT[year] += 1
    if book:
        if R.byBook is None:
            R.byBook = Counter()
        R.byBook[book] += 1
    if ctags:
        if R.tags is None:
            R.tags = Counter()
        for t in ctags:
            R.tags[t] += 1
            A.dom_con[t][i] += 1
    if desc:
        sc = (dq, auth, cf, len(desc))
        if sc > R.dsc:
            R.dsc, R.desc = sc, desc
    if aliases:
        if R.aliases is None:
            R.aliases = Counter()
        R.aliases.update(aliases)
    if sanskrit:
        if R.sanskrit is None:
            R.sanskrit = Counter()
        R.sanskrit.update(sanskrit)
    if dcl:
        L = R.claims
        if L is None:
            L = R.claims = []
        for (t, ccf) in dcl:
            L.append((auth * 100 + ccf, t, kind, uid, seg, ccf))
        if len(L) > 90:
            L.sort(key=lambda x: (-x[0], x[1]))
            del L[40:]
    L = R.srcs.get(kind)
    if L is None:
        L = R.srcs[kind] = []
    L.append((cf + 30 * defined + 12 * central + 2 * auth, uid, seg))
    if len(L) > 160:
        L.sort(key=lambda x: (-x[0], x[1], x[2] or 0))
        del L[60:]


def absorb(A, r, meta):
    kind, uid = r["k"], r["u"]
    A.st.update(r["st"])
    if r["bad"]:
        A.bad.extend(r["bad"])
    for u in r["unres"]:
        A.unres[u] += 1
    if not r["n"]:
        return
    A.units[kind] += 1
    A.unit_bytes[kind] += r["bytes"]
    A.unit_disk[kind] += disk(r["bytes"])
    d = meta["date"].get(uid) if kind in ("l", "t") else None
    year = meta["year"].get(uid) if kind in ("l", "t") else None      # the year of the date, else of a partial date
    tl = A.tl[kind]
    tl["units"][year or ""] += 1
    tl["parts"][year or ""] += r["n"]
    tl["mentions"][year or ""] += len(r["cm"])
    if r["asked"]:
        A.asked.extend((uid,) + q for q in r["asked"])
    book = meta["book"].get(uid) if kind != "t" else None
    stc = Counter(r["status"])
    A.status_units[stc.most_common(1)[0][0]] += 1
    c = A.coll[coll_key(kind, uid, book or "")]
    c[0] += 1
    c[1] += r["st"].get("claims", 0)
    c[2] += r["st"].get("claims_flagged", 0)
    c[3] += r["st"].get("conf_sum", 0)
    for m in r["cm"]:
        i = A.ci(m[0])
        A.n[i] += 1
        if A.full[i] is None:
            if A.first[i] is None and A.n[i] == 1:
                A.first[i] = (m, kind, uid, year, book)
                continue
            A.full[i] = CRec()
            f = A.first[i]
            A.first[i] = None
            if f is not None:
                apply_mention(A, i, f[0], f[1], f[2], f[3], f[4])
        apply_mention(A, i, m, kind, uid, year, book)
    for lst in r["co"]:
        ids = sorted(A.ci(c_) for c_ in lst)
        for x in range(len(ids)):
            a = ids[x] * PAIR
            for y in range(x + 1, len(ids)):
                A.co[a + ids[y]] += 1
    for (a, b, t) in r["rel"]:
        ia, ib = A.ci(a), A.ci(b)
        ti = A.rtype.get(t)
        if ti is None:
            if len(A.rtypes) < RT - 1:
                ti = A.rtype[t] = len(A.rtypes)
                A.rtypes.append(t)
            else:
                ti = 0
        key = (ia * PAIR + ib) if ia < ib else (ib * PAIR + ia)
        A.relk[key * RT + ti] += 1
    for (name, tag, title, text, extra, seg, cids, sc) in r["cat"]:
        A.cat_seen[name] += 1
        A.cat_kind[name][kind] += 1
        tb = zlib.crc32((uid + "|" + title).encode("utf-8"))
        item = (sc, tb, tag, title, text, extra, kind, uid, seg, cids, d)
        cap = max(400, int(A.keep[name] * KIND_POOL[kind]))
        if name == "questions":
            k = _NONALNUM.sub("", fold(title))
            A.qseen.add(hash(k))
            Q = A.q[kind]
            old = Q.get(k)
            if old is None or (old[0], -old[1]) < (sc, -tb):
                Q[k] = item
            if len(Q) > cap * 1.4:
                A.q[kind] = dict(sorted(Q.items(), key=lambda kv: (-kv[1][0], kv[1][1]))[:cap])
        else:
            L = A.cat[name][kind]
            L.append(item)
            if len(L) > cap * 1.4:
                L.sort(key=lambda x: (-x[0], x[1]))
                del L[cap:]
    for (ptags, seg, ncl, avg) in r["dom"]:
        for pos, t in enumerate(ptags):
            A.dom_n[t] += 1
            A.dom_kind[t][kind] += 1
            if year:
                A.dom_year[t][year] += 1
                if kind == "t":
                    A.dom_year_t[t][year] += 1
            if pos < 3:
                L = A.dom_src[t].get(kind)
                if L is None:
                    L = A.dom_src[t][kind] = []
                L.append(((50, 25, 10)[pos] + 2 * ncl + avg / 10.0, uid, seg))
                if len(L) > 200:
                    L.sort(key=lambda x: (-x[0], x[1], x[2] or 0))
                    del L[60:]


# ----------------------------------------------------------------------------- outputs
def write(path, obj):
    s = dumps(obj).encode("utf-8")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(s)
    return len(s)


def du_tree(path, skip=()):
    """(sum of file bytes, disk usage the way `du` counts it, number of files). A file counts as whole 4 KB blocks. Directories
    are MODELLED (ext4: per entry an 8-byte header + the name padded to 4 bytes, blocks about 5/8 full) rather than measured:
    the real size of a directory depends on the order in which the parallel workers created its files, and measuring it made
    the catalogue budget — and with it the catalogue contents — differ slightly between two runs on the same input."""
    tb = td = nf = 0
    for dp, ds, fs in os.walk(path):
        if skip and dp == path:                       # top-level names to leave out (the families with their own allowance)
            ds[:] = [n for n in ds if n not in skip]
            fs = [n for n in fs if n not in skip]
        td += disk(max(1, int(1.6 * sum(8 + (len(n.encode("utf-8", "surrogateescape")) + 3) // 4 * 4 for n in ds + fs))))
        for f in fs:
            sz = os.lstat(os.path.join(dp, f)).st_size
            tb += sz
            td += disk(sz)
            nf += 1
    return tb, td, nf


def layout(n_nodes, links, dom_of):
    """deterministic 2-D layout: domain clusters on a circle, then barycentric attraction along links +
    grid repulsion + weak gravity to the cluster centre. links: (i, j, strength 0..1)"""
    rnd = random.Random(108)
    doms = [d for d, _ in Counter(dom_of).most_common()]
    D = max(1, len(doms))
    centre = {}
    for i, dn in enumerate(doms):
        a = 2 * math.pi * i / D
        centre[dn] = (0.58 * math.cos(a), 0.58 * math.sin(a)) if D > 1 else (0.0, 0.0)
    X, Y = [0.0] * n_nodes, [0.0] * n_nodes
    for i in range(n_nodes):
        cx, cy = centre[dom_of[i]]
        a = rnd.random() * 2 * math.pi
        r = 0.2 * math.sqrt(rnd.random())
        X[i], Y[i] = cx + r * math.cos(a), cy + r * math.sin(a)
    nb = [[] for _ in range(n_nodes)]
    for i, j, s in links:
        nb[i].append((j, s))
        nb[j].append((i, s))
    r0 = 0.021
    T = 110
    for it in range(T):
        cool = 1.0 - it / float(T)
        ka = 0.30 * cool + 0.04
        NX, NY = X[:], Y[:]
        for i in range(n_nodes):
            l = nb[i]
            cx, cy = centre[dom_of[i]]
            if l:
                sw = sx = sy = 0.0
                for j, s in l:
                    sw += s
                    sx += s * X[j]
                    sy += s * Y[j]
                tx, ty = sx / sw, sy / sw
                NX[i] += ka * (tx - X[i]) + 0.035 * (cx - X[i])
                NY[i] += ka * (ty - Y[i]) + 0.035 * (cy - Y[i])
            else:
                NX[i] += 0.05 * (cx - X[i])
                NY[i] += 0.05 * (cy - Y[i])
        X, Y = NX, NY
        for _rep in range(2):
            grid = defaultdict(list)
            for i in range(n_nodes):
                grid[(int(X[i] // r0), int(Y[i] // r0))].append(i)
            for (gx, gy), mem in list(grid.items()):
                for ox, oy in ((0, 0), (1, -1), (1, 0), (1, 1), (0, 1)):
                    oth = mem if (ox == 0 and oy == 0) else grid.get((gx + ox, gy + oy))
                    if not oth:
                        continue
                    for ai, i in enumerate(mem):
                        for j in (mem[ai + 1:] if oth is mem else oth):
                            dx, dy = X[j] - X[i], Y[j] - Y[i]
                            d2 = dx * dx + dy * dy
                            if d2 >= r0 * r0:
                                continue
                            if d2 < 1e-12:
                                a = ((i * 7919 + j * 104729) % 628) / 100.0
                                dx, dy, d2 = 1e-4 * math.cos(a), 1e-4 * math.sin(a), 1e-8
                            dd = math.sqrt(d2)
                            push = 0.5 * (r0 - dd) / dd * 0.9
                            X[i] -= dx * push
                            Y[i] -= dy * push
                            X[j] += dx * push
                            Y[j] += dy * push
    # robust frame: the few stragglers (concepts without a kept link stay at their cluster centre while the linked cloud
    # contracts) are pulled back to the rim of the cloud, so that one outlier cannot shrink the whole picture
    mx, my = sorted(X)[n_nodes // 2], sorted(Y)[n_nodes // 2]
    rad = sorted(math.hypot(x - mx, y - my) for x, y in zip(X, Y))
    rim = rad[min(n_nodes - 1, int(n_nodes * 0.985))] * 1.05 or 1.0
    for i in range(n_nodes):
        dx, dy = X[i] - mx, Y[i] - my
        d = math.hypot(dx, dy)
        if d > rim:
            X[i], Y[i] = mx + dx / d * rim, my + dy / d * rim
    mx = (max(X) + min(X)) / 2.0
    my = (max(Y) + min(Y)) / 2.0
    sc = max(max(abs(x - mx) for x in X), max(abs(y - my) for y in Y)) or 1.0
    return [round((x - mx) / sc * 0.98, 4) for x in X], [round((y - my) / sc * 0.98, 4) for y in Y]


# concept record caps (claims, sources, related, description chars, aliases) by mention count:
#   mentions >=   rich (tight 0)            lean (tight LEAN_AT)       floor (tight FLOOR_AT)
TIERS = (
    (200, (12, 60, 24, 400, 8), (12, 60, 24, 400, 8), (12, 60, 24, 400, 8)),   # the most mentioned concepts always keep the contract maxima
    (50,  (10, 48, 24, 400, 8), (6, 24, 16, 300, 6),  (3, 8, 8, 200, 3)),
    (15,  (6, 30, 18, 360, 8),  (3, 10, 10, 240, 4),  (2, 4, 5, 150, 2)),
    (6,   (4, 14, 12, 300, 6),  (2, 5, 6, 180, 3),    (1, 3, 4, 120, 1)),
    (4,   (3, 8, 10, 260, 5),   (1, 3, 4, 140, 2),    (1, 2, 3, 110, 0)),
    (3,   (2, 4, 8, 220, 4),    (1, 3, 3, 130, 1),    (1, 2, 2, 100, 0)),
    (0,   (2, 4, 8, 220, 4),    (0, 2, 3, 140, 0),    (0, 2, 2, 100, 0)),      # exactly 2 mentions (the bulk of the records)
)
LEAN_AT, FLOOR_AT = 12, 18


def caps_for(n, tight=0):
    """(n claims, n sources, n related, desc length, n aliases) by mention count. `tight` 0 = rich caps; they shrink linearly to
    the lean caps at LEAN_AT (the most mentioned concepts are not touched) and, only if the budget still does not hold, on to
    the floor at FLOOR_AT."""
    for lim, rich, lean, floor in TIERS:
        if n >= lim:
            break
    if tight <= 0:
        return rich
    if tight <= LEAN_AT:
        f, a, b = tight / float(LEAN_AT), rich, lean
    else:
        f, a, b = min(1.0, (tight - LEAN_AT) / float(FLOOR_AT - LEAN_AT)), lean, floor
    return tuple(int(round(x + (y - x) * f)) for x, y in zip(a, b))


def uniq_names(counter, label, k=8):
    """most frequent spellings first; variants differing only by case, diacritics or a leading article are merged"""
    if not counter:
        return []
    keyf = lambda a: re.sub(r"^(?:the|a|an|lord|sri|srila) ", "", _NONALNUM.sub(" ", fold(a)).strip())
    seen = {keyf(label)} if label else set()
    out = []
    for a, _ in sorted(counter.items(), key=lambda kv: (-kv[1], kv[0])):
        kk = keyf(a)
        if not kk or kk in seen:
            continue
        seen.add(kk)
        out.append(a)
        if len(out) >= k:
            break
    return out


def write_catalog(out_dir, name, items, tag_of, extracted):
    """items: (shard slug, item already serialised as compact JSON), best first. Shards by domain slug, split above 4 MB.
    -> (n items, bytes, disk, n shards)"""
    by = defaultdict(list)
    for sk, it in items:
        by[sk].append(it)
    cdir = os.path.join(out_dir, "catalog", name)
    shutil.rmtree(cdir, ignore_errors=True)
    os.makedirs(cdir, exist_ok=True)
    shards_out, total_bytes, total_disk = [], 0, 0
    for sk, lst in sorted(by.items(), key=lambda kv: (-len(kv[1]), kv[0])):
        lab = tag_of.get(sk, "General")
        enc = lst
        total = sum(len(e.encode("utf-8")) + 1 for e in enc) + 2
        nparts = max(1, int(math.ceil(total / float(CAT_SPLIT))))
        per_part = int(math.ceil(len(lst) / float(nparts)))
        for pi in range(nparts):
            chunk = enc[pi * per_part:(pi + 1) * per_part]
            if not chunk:
                continue
            key = sk if pi == 0 else "%s-%d" % (sk, pi + 1)
            data = ("[" + ",".join(chunk) + "]").encode("utf-8")
            with open(os.path.join(cdir, key + ".json"), "wb") as f:
                f.write(data)
            total_bytes += len(data)
            total_disk += disk(len(data))
            shards_out.append({"key": key, "label": lab if pi == 0 else "%s (%d)" % (lab, pi + 1), "n": len(chunk)})
    n = sum(s_["n"] for s_ in shards_out)
    b = write(os.path.join(cdir, "index.json"), {"total": n, "extracted": extracted, "shards": shards_out})
    return n, total_bytes + b, total_disk + disk(b), len(shards_out)


def trim_catalogs(out_dir, factor):
    """post-hoc safety valve: keep the best `factor` share of every catalogue shard (items are stored best first)"""
    for name in CAT_SHARE:
        cdir = os.path.join(out_dir, "catalog", name)
        idx = load_json(os.path.join(cdir, "index.json"))
        if not idx:
            continue
        for sh in idx["shards"]:
            p = os.path.join(cdir, sh["key"] + ".json")
            items = load_json(p, [])
            items = items[:max(1, int(len(items) * factor))]
            write(p, items)
            sh["n"] = len(items)
        idx["total"] = sum(sh["n"] for sh in idx["shards"])
        write(os.path.join(cdir, "index.json"), idx)


def write_timeline(A, out_dir, keep, nn, label, ctype, domains):
    """timeline.json — mentions per year in the dated sources (talks and letters), for the most-mentioned concepts and every
    domain, with the per-year totals needed to normalise them. No time stamp: the file is byte-stable for the same input."""
    ys = sorted(int(y) for k in ("l", "t") for y in A.tl[k]["units"] if y)
    years = list(range(ys[0], ys[-1] + 1)) if ys else []
    keys = [str(y) for y in years]

    def ser(c):
        return [c.get(k, 0) for k in keys]

    def split(both, letters):
        return {"l": [both.get(k, 0) - letters.get(k, 0) for k in keys], "t": ser(letters)}

    cands = sorted((-sum(R.byYear.values()), A.cids[i], i) for i, R in enumerate(A.full) if R is not None and R.byYear and keep[i] and nn[i] >= 3)
    concepts = []
    for (neg, cid, i) in cands[:TIMELINE_TOP]:
        R = A.full[i]
        concepts.append(dict({"id": cid, "label": cut(label[i], 70), "type": ctype[i], "n": -neg, "all": nn[i]}, **split(R.byYear, R.byYearT or {})))
    doms = [dict({"tag": t, "slug": sl, "n": sum(A.dom_year[t].values()), "all": n}, **split(A.dom_year[t], A.dom_year_t[t])) for (t, sl, n) in domains]
    obj = {
        "years": years,
        "units": {k: ser(A.tl[k]["units"]) for k in ("l", "t")},
        "parts": {k: ser(A.tl[k]["parts"]) for k in ("l", "t")},
        "mentions": {k: ser(A.tl[k]["mentions"]) for k in ("l", "t")},
        "concepts": concepts,
        "domains": doms,
        "leftOut": {k: {m: A.tl[k][m].get("", 0) for m in ("units", "parts", "mentions")} for k in ("v", "l", "t", "b")},
        "note": "Counts per year in the dated sources only: talks (l) and letters (t), by the year of their date; a partial date counts "
                "when its year is known. Verses and book chapters (v, b) carry no date and are left out, and so are the talks and letters "
                "without a known year: leftOut says how much that is. A concept is counted once per part (talk segment, letter) that "
                "mentions it; a domain series counts the parts tagged with the domain. " + NOTICE,
    }
    size = write(os.path.join(out_dir, "timeline.json"), obj)
    return {"years": [years[0], years[-1]] if years else [], "concepts": len(concepts), "least_dated_mentions": concepts[-1]["n"] if concepts else 0,
            "domains": len(doms), "dated": {k: {m: sum(obj[m][k]) for m in ("units", "parts", "mentions")} for k in ("l", "t")},
            "left_out": obj["leftOut"], "bytes": size}


def write_asked(A, meta, out_dir, searchable, tag_ok, allowance, mode):
    """asked/ — the questions the audience put to Śrīla Prabhupāda in the talks (question_nodes), each with the claims its
    answer nodes point to. index.json, one shard per year (split at talk boundaries when a year is larger than ASKED_SHARD) and
    all.json, a compact table of every question for filtering in the browser. No time stamps."""
    st = A.st
    talk, year_of, date_of, dp_of = meta["talk"], meta["year"], meta["date"], meta["dp"]
    size_of = disk if mode == "disk" else (lambda n: n)
    recs = []
    for q in A.asked:
        uid = q[0]
        d = date_of.get(uid)
        dp = dp_of.get(uid) if not d else None
        y = year_of.get(uid)
        recs.append(((y or "9999", d or dp or "9999", uid, q[1], q[2]), y, d, dp, q))
    recs.sort(key=lambda x: x[0])
    stat = Counter()
    for lv, (ncap, alen) in enumerate(ASKED_LEVELS):
        items = []                                    # (year key, talk, date, encoded item, row for all.json)
        stat.clear()
        by_year, ans_year, by_cat, by_type, by_tag, talks, unnamed = Counter(), Counter(), Counter(), Counter(), Counter(), set(), Counter()
        for (_, y, d, dp, (uid, seg, pos, text, qtype, who, slug, a, na, cids, tags, review)) in recs:
            r = talk.get(uid) or {}
            shown = [cut(t, alen) for t in a[:ncap]]
            it = {"id": "%s_S%02d_Q%02d" % (uid, seg, pos), "q": text, "type": qtype, "who": who, "whoSlug": slug, "talk": uid, "seg": seg, "d": d}
            if dp:
                it["dp"] = dp
            it.update({"y": int(y) if y else None, "loc": r.get("loc"), "place": r.get("place"), "title": clean(r.get("t")), "cat": clean(r.get("cat")) or "unknown", "a": shown})
            if na > len(shown):
                it["more"] = na - len(shown)
                stat["answers_capped"] += 1
            it["concepts"] = [c for c in cids if searchable(c)][:ASKED_NCON]
            it["tags"] = [t for t in tags if t in tag_ok][:ASKED_NTAG]
            it["review"] = bool(review)
            if isinstance(r.get("dupOf"), str):
                it["dupOf"] = r["dupOf"]
                stat["in_duplicate_recordings"] += 1
            yk = y or "undated"
            by_year[yk] += 1
            by_cat[it["cat"]] += 1
            by_type[qtype] += 1
            talks.add(uid)
            for t in it["tags"]:
                by_tag[t] += 1
            if shown:
                ans_year[yk] += 1
            stat["named"] += 1 if who else 0
            unnamed[yk] += 0 if who else 1
            stat["with_person"] += 1 if slug else 0
            stat["no_date"] += 0 if y else 1
            stat["partial_date"] += 1 if (dp and y) else 0
            stat["talk_not_in_index"] += 0 if r else 1
            stat["without_concepts"] += 0 if it["concepts"] else 1
            stat["without_tags"] += 0 if it["tags"] else 1
            stat["review"] += 1 if review else 0
            items.append((yk, uid, d or dp, dumps(it).encode("utf-8"), it))
        # ---- shards: a year, cut at talk boundaries into equal parts when it is larger than ASKED_SHARD
        shards, i, n = [], 0, len(items)
        while i < n:
            j = i
            while j < n and items[j][0] == items[i][0]:
                j += 1
            groups, k = [], i
            while k < j:
                m = k
                while m < j and items[m][1] == items[k][1]:
                    m += 1
                w = sum(len(items[x][3]) + 1 for x in range(k, m))
                if w > ASKED_SHARD // 3:               # one talk as large as a third of a shard (never seen): cut inside it
                    groups.extend((x, x + 1, len(items[x][3]) + 1) for x in range(k, m))
                else:
                    groups.append((k, m, w))
                k = m
            total = sum(g_[2] for g_ in groups) + 1
            parts = max(1, -(-total // ASKED_SHARD))
            while True:
                target, cuts, cur, acc = total / float(parts), [], [], 0
                for (k0, k1, w) in groups:
                    if cur and len(cuts) < parts - 1 and acc + w / 2.0 > target:
                        cuts.append(cur)
                        cur, acc = [], 0
                    cur.append((k0, k1))
                    acc += w
                cuts.append(cur)
                if max(sum(len(items[x][3]) + 1 for (k0, k1) in c for x in range(k0, k1)) for c in cuts) + 1 <= ASKED_SHARD + 80000 or parts >= len(groups):
                    break
                parts += 1
            for ci, c in enumerate(cuts):
                idx = [x for (k0, k1) in c for x in range(k0, k1)]
                shards.append((items[i][0] if len(cuts) == 1 else "%s-%d" % (items[i][0], ci + 1), idx))
            i = j
        tags = [t for t, _ in sorted(by_tag.items(), key=lambda kv: (-kv[1], kv[0]))]
        cats = [c for c, _ in sorted(by_cat.items(), key=lambda kv: (-kv[1], kv[0]))]
        tix, cix = {t: x for x, t in enumerate(tags)}, {c: x for x, c in enumerate(cats)}
        files, rows, shard_rows = {}, [], []
        for (sid, idx) in shards:
            files[sid + ".json"] = b"[" + b",".join(items[x][3] for x in idx) + b"]"
            dates = [items[x][2] for x in idx if items[x][2]]
            first = items[idx[0]][4]
            shard_rows.append({"id": sid, "year": first["y"], "n": len(idx), "from": min(dates) if dates else None, "to": max(dates) if dates else None})
            for x in idx:
                it = items[x][4]
                rows.append([it["id"], it["q"], it["y"], it["talk"], sid, 1 if it["a"] else 0, cix[it["cat"]], [tix[t] for t in it["tags"]]])
        n_ans = sum(ans_year.values())
        order = sorted(by_year, key=lambda k: (k == "undated", k))
        index = {
            "total": n, "answered": n_ans, "unanswered": n - n_ans, "named": stat["named"], "withPerson": stat["with_person"], "talks": len(talks),
            "byYear": {k: by_year[k] for k in order}, "answeredByYear": {k: ans_year.get(k, 0) for k in order},
            "byCat": {c: by_cat[c] for c in cats}, "byType": dict(sorted(by_type.items(), key=lambda kv: (-kv[1], kv[0]))),
            "byTag": [[t, by_tag[t]] for t in tags],
            "shards": shard_rows,
            "caps": {"q": ASKED_Q_LEN, "a": ncap, "aLen": alen, "concepts": ASKED_NCON, "tags": ASKED_NTAG},
            "notice": NOTICE,
        }
        files["all.json"] = dumps({"tags": tags, "cats": cats, "rows": rows}).encode("utf-8")
        files["index.json"] = dumps(index).encode("utf-8")
        used = sum(size_of(len(b)) for b in files.values()) + (BLOCK if mode == "disk" else 0)
        if used <= allowance or lv == len(ASKED_LEVELS) - 1:
            break
    adir = os.path.join(out_dir, "asked")
    shutil.rmtree(adir, ignore_errors=True)
    os.makedirs(adir, exist_ok=True)
    for name, b in sorted(files.items()):
        with open(os.path.join(adir, name), "wb") as f:
            f.write(b)
    drop = {k: st["asked:" + k] for k in ("dropped_no_text", "dropped_repeat")}
    una = {k: st["asked:unanswered:" + k] for k in ("no_pointer", "answer_node_missing", "answer_without_claims")}
    return {
        "question_nodes": st["asked:extracted"], "answer_nodes": st["asked:answer_nodes"], "published": n,
        "dropped": {"without_text": drop["dropped_no_text"], "exact_repeat_in_talk": drop["dropped_repeat"]},
        "answered": n_ans,
        "no_resolvable_answer": dict(una, total=n - n_ans, of_which_with_cross_segment_candidates=st["asked:unanswered_but_cross_segment_candidates"]),
        "pointers": {k: st["asked:" + k] for k in ("answer_pointer_unresolved", "claim_pointer_unresolved", "answer_by_reverse_pointer_only", "answer_in_other_segment")},
        "answers_capped": stat["answers_capped"], "question_text_cut": st["asked:text_cut"],
        "asker": dict({"named": stat["named"], "with_person_page": stat["with_person"]},
                      **{k: st["asked:" + k] for k in ("turn_text_verbatim", "turn_text_paraphrased", "turn_corrected_by_text", "turn_not_in_transcript",
                                                       "turn_id_unparsable", "no_turn_id", "turn_is_lecturer", "turn_without_speaker", "speaker_label_not_usable")}),
        "talks_without_transcript_turns": st["asked:talks_without_transcript_turns"],
        "no_date": stat["no_date"], "partial_date": stat["partial_date"], "talk_not_in_index": stat["talk_not_in_index"],
        "in_duplicate_recordings": stat["in_duplicate_recordings"], "without_concepts": stat["without_concepts"], "without_tags": stat["without_tags"],
        "tags_from_part": st["asked:tags_from_part"],
        "flagged_for_review": stat["review"], "talks": len(talks), "by_year": index["byYear"], "unnamed_by_year": {k: unnamed.get(k, 0) for k in order},
        "level": lv, "levels": [list(x) for x in ASKED_LEVELS], "caps": index["caps"], "shard_target_bytes": ASKED_SHARD,
        "shards": [[sid, len(idx), len(files[sid + ".json"])] for (sid, idx) in shards],
        "all_bytes": len(files["all.json"]), "bytes": sum(len(b) for b in files.values()), "used": used, "errors": st["skip:asked_error"],
    }


def finish(A, meta, out_dir, rep, t0, budget, mode, extra_budget=0):
    N = len(A.cids)
    nn = A.n
    keep = [A.full[i] is not None and nn[i] >= 2 for i in range(N)]
    label = [""] * N
    ctype = ["other"] * N
    for i in range(N):
        R = A.full[i]
        if R is not None:
            label[i] = max(R.labels.items(), key=lambda kv: (kv[1], -len(kv[0]), kv[0]))[0] if R.labels else ""
            ctype[i] = max(R.types.items(), key=lambda kv: (kv[1], kv[0]))[0] if R.types else "other"
            if not label[i]:
                label[i] = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", A.cids[i].split("_", 1)[-1])
    A.first = None
    domains = [(t, slugify(t), n) for t, n in sorted(A.dom_n.items(), key=lambda kv: (-kv[1], kv[0]))]
    slug_of = {t: s for t, s, _ in domains}
    tag_of = {s: t for t, s, _ in domains}

    # ---- adjacency among concepts that get a record: explicit relationships (x3) + co-occurrence in the same part
    relbest = {}
    for key, c in A.relk.items():
        pair, ti = divmod(key, RT)
        e = relbest.get(pair)
        if e is None:
            relbest[pair] = [c, c, ti]
        else:
            e[0] += c
            if c > e[1] or (c == e[1] and A.rtypes[ti] < A.rtypes[e[2]]):
                e[1], e[2] = c, ti
    A.relk = None
    adj = defaultdict(list)
    npairs = 0
    for key in set(A.co) | set(relbest):
        a, b = divmod(key, PAIR)
        if not (keep[a] and keep[b]):
            continue
        rb = relbest.get(key)
        co = A.co.get(key, 0)
        nrel = rb[0] if rb else 0
        w = co + 3 * nrel
        if w < 2 and nn[a] > 5 and nn[b] > 5:
            continue                                   # one co-occurrence between two established concepts = noise
        rel = A.rtypes[rb[2]] if rb else "CO"
        adj[a].append((w, b, rel))
        adj[b].append((w, a, rel))
        npairs += 1
    A.co = None
    relbest = None
    print("  adjacency: %d concepts with neighbours, %d pairs  (%.0fs)" % (len(adj), npairs, time.time() - t0), flush=True)

    # top concepts + links (needs the full adjacency)
    order = sorted((i for i in range(N) if keep[i] and nn[i] >= 3), key=lambda i: (-nn[i], A.cids[i]))
    top = order[:TOP_N]
    tpos = {i: p for p, i in enumerate(top)}
    cand = []
    for a in top:
        for (w, b, rel) in adj.get(a, ()):
            if b in tpos and a < b and w >= 2:
                cand.append((w / math.sqrt(nn[a] * nn[b]), w, a, b, rel))
    cand.sort(key=lambda x: (-x[0], A.cids[x[2]], A.cids[x[3]]))
    per, chosen, rest_l = Counter(), [], []
    for c in cand:                       # every node keeps its 3 strongest links, then fill up by global strength
        if per[c[2]] < 3 or per[c[3]] < 3:
            chosen.append(c)
            per[c[2]] += 1
            per[c[3]] += 1
        else:
            rest_l.append(c)
    chosen = (chosen + rest_l)[:MAX_LINKS]
    cand = rest_l = None

    rel_sorted = {}
    for i, l in adj.items():
        l2 = heapq.nsmallest(24, l, key=lambda x: (-(x[0] / (nn[x[1]] ** 0.25)), A.cids[x[1]]))
        rel_sorted[i] = [[A.cids[j], cut(label[j], 60), rel, w] for (w, j, rel) in l2]
    adj = None

    def sources_of(R, k=60):
        lists = []
        for kind in ("v", "b", "l", "t"):
            l = sorted(R.srcs.get(kind, ()), key=lambda x: (-x[0], x[1], x[2] or 0))
            seen, l2 = set(), []
            for (_, uid, seg) in l:
                if uid in seen:
                    continue
                seen.add(uid)
                l2.append([kind, uid, seg])
            lists.append(l2)
        res, r_ = [], 0
        while len(res) < k and any(r_ < len(l) for l in lists):
            for l in lists:
                if r_ < len(l) and len(res) < k:
                    res.append(l[r_])
            r_ += 1
        return res

    def claims_of(R, k=12):
        """best authority and confidence first; one claim per source unit before a second one from the same unit"""
        res, rest, seen, units = [], [], set(), set()
        for (_, t, kind, uid, seg, cf) in sorted(R.claims or (), key=lambda x: (-x[0], x[1])):
            kk = fold(t)[:80]
            if kk in seen:
                continue
            seen.add(kk)
            c = {"t": t, "src": [kind, uid, seg], "conf": cf}
            if uid in units:
                if len(rest) < k:
                    rest.append(c)
                continue
            units.add(uid)
            res.append(c)
            if len(res) >= k:
                break
        return (res + rest)[:k]

    base = {}
    for i in range(N):
        if not keep[i]:
            continue
        R = A.full[i]
        bk = R.byKind
        lab = label[i]
        base[i] = {
            "id": A.cids[i], "label": lab, "type": ctype[i],
            "aliases": uniq_names(R.aliases, lab), "sanskrit": uniq_names(R.sanskrit, None),
            "desc": R.desc, "n": nn[i],
            "byKind": {"v": bk[0], "l": bk[1], "t": bk[2], "b": bk[3]},
            "byYear": dict(sorted(R.byYear.items())) if R.byYear else {},
            "byBook": dict(sorted(R.byBook.items(), key=lambda kv: (-kv[1], kv[0]))[:24]) if R.byBook else {},
            "tags": [[t, c] for t, c in sorted(R.tags.items(), key=lambda kv: (-kv[1], kv[0]))[:8]] if R.tags else [],
            "related": rel_sorted.get(i, []), "claims": claims_of(R), "sources": sources_of(R),
        }
        R.claims = None
        R.srcs = None
    rel_sorted = None

    def record(i, tight):
        ncl, nsrc, nrel, ldesc, nal = caps_for(nn[i], tight)
        b = base[i]
        r = dict(b)
        r["aliases"] = b["aliases"][:nal]
        r["sanskrit"] = b["sanskrit"][:max(nal, 2)]
        r["desc"] = cut(b["desc"], ldesc)
        r["related"] = b["related"][:nrel]
        r["claims"] = b["claims"][:ncl]
        r["sources"] = b["sources"][:nsrc]
        return r

    # ---- budget: what the unit files left over is split between concept records and catalogues
    unit_used = sum(A.unit_disk.values()) if mode == "disk" else sum(A.unit_bytes.values())
    n_units = sum(A.units.values())
    dir_overhead = (n_units * 56 + 3 * 1024 * 1024) if mode == "disk" else 0      # directory blocks + small-file rounding of shards
    left = budget - unit_used - dir_overhead - 5 * 1024 * 1024                     # 5 MiB: search/top/links/domains/manifest/review
    cbudget = int(min(max(CONCEPT_SHARE * left, CONCEPT_MIN_MB * 1048576), CONCEPT_MAX_MB * 1048576))
    ids = sorted(base, key=lambda i: A.cids[i])
    sample = ids[::7] or ids
    tight = 0
    while tight < FLOOR_AT:
        est = sum(len(dumps(record(i, tight)).encode("utf-8")) + len(A.cids[i]) + 4 for i in sample) * (len(ids) / float(len(sample)))
        if est <= cbudget * 0.985:
            break
        tight += 1
    shards = defaultdict(list)
    for i in ids:
        shards[concept_shard(A.cids[i])].append(i)
    sdir = os.path.join(out_dir, "concepts", "shard")
    shutil.rmtree(os.path.join(out_dir, "concepts"), ignore_errors=True)
    os.makedirs(sdir, exist_ok=True)
    shard_bytes, extra_tight = 0, {}
    for sk, idxs in sorted(shards.items()):
        t_ = tight
        while True:
            data = dumps({A.cids[i]: record(i, t_) for i in idxs}).encode("utf-8")
            if len(data) <= CONCEPT_SHARD_MAX or t_ >= FLOOR_AT:
                break
            t_ += 1
        if t_ != tight:
            extra_tight[sk] = t_
        with open(os.path.join(sdir, sk + ".json"), "wb") as f:
            f.write(data)
        shard_bytes += len(data)
    tiers = Counter()
    for i in ids:
        tiers[next(t_[0] for t_ in TIERS if nn[i] >= t_[0])] += 1
    rep["concept_shards"] = {"files": len(shards), "bytes": shard_bytes, "budget_bytes": cbudget, "tight_level": tight, "caps_by_min_mentions": {str(t_[0]): caps_for(t_[0], tight) for t_ in TIERS}, "lean_at": LEAN_AT, "floor_at": FLOOR_AT,
                             "concepts_by_min_mentions": {str(k): v for k, v in sorted(tiers.items(), reverse=True)}, "shards_tightened_further": extra_tight}
    print("  concept shards: %d records in %d files, %.1f MB (budget %.1f, tight level %d)  (%.0fs)" % (len(ids), len(shards), shard_bytes / 1e6, cbudget / 1e6, tight, time.time() - t0), flush=True)

    # ---- search / top / links
    for lab_len in (70, 48, 36):
        rows = [[A.cids[i], cut(label[i], lab_len), ctype[i], nn[i]] for i in order]
        if len(dumps(rows).encode("utf-8")) < MAX_FILE - 200000:
            break
    write(os.path.join(out_dir, "concepts", "search.json"), rows)
    dom_of = []
    for i in top:
        tg = base[i]["tags"]
        dom_of.append(slug_of.get(tg[0][0], "general") if tg else "general")
    smax = max((c[0] for c in chosen), default=1.0) or 1.0
    X, Y = layout(len(top), [(tpos[c[2]], tpos[c[3]], max(0.05, c[0] / smax)) for c in chosen], dom_of) if top else ([], [])
    write(os.path.join(out_dir, "concepts", "top.json"), [{"id": A.cids[i], "label": cut(label[i], 70), "type": ctype[i], "n": nn[i], "x": X[p], "y": Y[p], "dom": dom_of[p]} for p, i in enumerate(top)])
    write(os.path.join(out_dir, "concepts", "links.json"), [{"s": A.cids[c[2]], "t": A.cids[c[3]], "w": c[1], "rel": c[4]} for c in sorted(chosen, key=lambda c: (-c[1], A.cids[c[2]], A.cids[c[3]]))])
    print("  search/top/links/layout: %d searchable, %d nodes, %d links  (%.0fs)" % (len(order), len(top), len(chosen), time.time() - t0), flush=True)

    # ---- domains
    shutil.rmtree(os.path.join(out_dir, "domains"), ignore_errors=True)
    for (t, s, n) in domains:
        lists = []
        for kind in ("v", "b", "l", "t"):
            l = sorted(A.dom_src[t].get(kind, ()), key=lambda x: (-x[0], x[1], x[2] or 0))
            seen, l2 = set(), []
            for (_, uid, seg) in l:
                if uid not in seen:
                    seen.add(uid)
                    l2.append([kind, uid, seg])
            lists.append(l2)
        srcs, r_ = [], 0
        while len(srcs) < 40 and any(r_ < len(l) for l in lists):
            for l in lists:
                if r_ < len(l) and len(srcs) < 40:
                    srcs.append(l[r_])
            r_ += 1
        tc = [[A.cids[i], cut(label[i], 60), c] for i, c in sorted(A.dom_con[t].items(), key=lambda kv: (-kv[1], A.cids[kv[0]])) if keep[i]][:40]
        dk = A.dom_kind[t]
        write(os.path.join(out_dir, "domains", s + ".json"), {"tag": t, "slug": s, "n": n, "byKind": {k: dk.get(k, 0) for k in ("v", "l", "t", "b")},
                                                             "byYear": dict(sorted(A.dom_year[t].items())), "topConcepts": tc, "topSources": srcs})

    # ---- review
    st = A.st
    gen = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    pick = lambda pfx, k=60: dict(sorted(((key[len(pfx):], v) for key, v in st.items() if key.startswith(pfx)), key=lambda kv: (-kv[1], kv[0]))[:k])
    buckets = ["<50", "50-59", "60-69", "70-79", "80-89", "90-94", "95-100"]
    warnings = [[k, v] for k, v in pick("warn:", 40).items()]
    warnings += [["PIPELINE:" + k, st[k]] for k in sorted(st) if k.startswith(("skip:", "shape:")) and st[k]]
    warnings += [["PIPELINE:cites_unresolved_corpus_book", st["cites_unresolved_corpus_book"]], ["PIPELINE:cites_other_scripture", st["cites_other_scripture"]]]
    status = dict(sorted(A.status_units.items(), key=lambda kv: (-kv[1], kv[0])))
    fl = defaultdict(Counter)                      # review topics: spelling variants (case, diacritics, Krishna/Kṛṣṇa) are one topic
    for key, v in st.items():
        if key.startswith("flag:"):
            fl[tagkey(key[5:]).replace("krishna", "krsna")][key[5:]] += v
    flags_by_topic = sorted(([max(c.items(), key=lambda kv: (kv[1], kv[0]))[0], sum(c.values())] for c in fl.values()), key=lambda x: (-x[1], x[0]))[:80]
    write(os.path.join(out_dir, "review.json"), {
        "status": status,
        "confidence": [[b, st["conf:" + b]] for b in buckets],
        "flagsByTopic": flags_by_topic,
        "byCollection": {k: {"units": v[0], "claims": v[1], "flagged": v[2], "avgConf": round(v[3] / v[1], 1) if v[1] else 0} for k, v in sorted(A.coll.items())},
        "warnings": warnings,
    })
    write(os.path.join(out_dir, "SOURCE.json"), dict(rep["source"], generatedAt=gen))

    # ---- catalogues: share out exactly what is left of the budget (water-filling over the catalogue shares); inside a
    #      catalogue every source kind gets a quota (weight x items extracted from it) and items compete within their kind
    tb, td, _ = du_tree(out_dir, EXTRA_NAMES)
    cat_left = budget - (td if mode == "disk" else tb) - int(1.2 * 1048576)

    def water(total, want, weight):
        """split `total` over the keys of `want` in proportion to `weight`, never giving a key more than it wants"""
        got, pool_, live = {}, max(0, total), {k: weight[k] for k in want if weight.get(k, 0) > 0}
        for k in want:
            got[k] = 0
        while live:
            tot = float(sum(live.values()))
            done = [k for k in live if want[k] <= pool_ * live[k] / tot]
            if not done:
                for k in live:
                    got[k] = int(pool_ * live[k] / tot)
                break
            for k in done:
                got[k] = want[k]
                pool_ -= want[k]
                del live[k]
        return got

    prepared, demand = {}, {}
    for name in CAT_SHARE:
        pools = A.q if name == "questions" else A.cat[name]
        by_kind, seen_q = {}, set()
        for kind in KINDS:
            items = list(pools[kind].items()) if name == "questions" else [(None, x) for x in pools[kind]]
            items.sort(key=lambda kx: (-kx[1][0], kx[1][1]))
            lst = []
            for qk, (sc, tb_, tag, title, text, extra, kind_, uid, seg, cids, d) in items[:CAT_HARD_MAX[name]]:
                if qk is not None:
                    if qk in seen_q:                      # the same question already taken from a more primary kind
                        continue
                    seen_q.add(qk)
                it = {"title": cut(title, CAT_TITLE[name]), "text": cut(text or "", CAT_TEXT[name]) if CAT_TEXT[name] else (text or "")}
                if extra is not None:
                    it["extra"] = extra
                it["src"] = [kind_, uid, seg]
                it["d"] = d
                it["concepts"] = [c for c in cids if c in A.cidx and keep[A.cidx[c]] and nn[A.cidx[c]] >= 3][:CAT_NCON[name]]   # resolvable in search.json
                enc = dumps(it)
                lst.append((slug_of.get(tag) or "general", enc, len(enc.encode("utf-8")) + 1))
            by_kind[kind] = lst
            pools[kind] = None
        prepared[name] = by_kind
        demand[name] = sum(x[2] for l_ in by_kind.values() for x in l_) + 40 * 3000           # + index and block rounding of ~40 shard files
    A.q = A.cat = None
    alloc = water(cat_left, demand, CAT_SHARE)
    cat_rep = {}
    for name in CAT_SHARE:
        by_kind = prepared[name]
        want = {k: sum(x[2] for x in by_kind[k]) for k in KINDS}
        quota = water(max(0, alloc[name] - 40 * 3000), want, {k: KIND_WEIGHT[k] * A.cat_kind[name][k] for k in KINDS})
        merged, n_kind = [], {}
        for k in KINDS:
            acc, sel_k = 0, []
            for (sk, it, sz) in by_kind[k]:
                if acc + sz > quota[k]:
                    break
                acc += sz
                sel_k.append((sk, it))
            n_kind[k] = len(sel_k)
            m = float(len(sel_k)) or 1.0
            merged.extend(((j + 0.5) / m, KINDS.index(k), sk, it) for j, (sk, it) in enumerate(sel_k))    # interleave the kinds, best first
        merged.sort(key=lambda x: (x[0], x[1]))
        sel = [(sk, it) for _, _, sk, it in merged]
        n, b, dsk, nsh = write_catalog(out_dir, name, sel, tag_of, A.cat_seen[name] if name != "questions" else len(A.qseen))
        cat_rep[name] = {"items": n, "extracted": A.cat_seen[name], "unique": len(A.qseen) if name == "questions" else A.cat_seen[name],
                         "candidates_in_memory": sum(len(l_) for l_ in by_kind.values()), "shards": nsh, "bytes": b,
                         "items_by_kind": n_kind, "extracted_by_kind": {k: A.cat_kind[name][k] for k in KINDS}}
        print("  catalog %-12s %7d items (of %d extracted)  %3d shards  %.1f MB   by kind %s" % (name, n, A.cat_seen[name], nsh, b / 1e6, n_kind), flush=True)
        prepared[name] = None
    rep["catalogs"] = cat_rep

    # ---- manifest
    manifest = {
        "generatedAt": gen, "source": rep["source"],
        "units": {k: A.units.get(k, 0) for k in ("v", "l", "t", "b")},
        "counts": {"concepts": N, "conceptMentions": st["mentions"], "claims": st["claims"], "questions": st["questions"], "analogies": st["analogies"],
                   "refuted": st["refuted"], "chains": st["chains"], "instructions": st["instructions"], "stories": st["stories"], "citations": st["cites"]},
        "catalogued": {k: v["items"] for k, v in cat_rep.items()},
        "parts": st["parts"], "conceptsWithRecord": len(ids), "conceptsSearchable": len(order),
        "domains": [{"tag": t, "slug": s, "n": n} for t, s, n in domains],
        "conceptTypes": pick("conceptType:", 40), "claimTypes": pick("claimType:", 40),
        "review": status, "notice": NOTICE,
    }
    write(os.path.join(out_dir, "manifest.json"), manifest)

    # ---- the families with their own allowance: knowledge over time, and the questions the audience asked
    rep["timeline"] = write_timeline(A, out_dir, keep, nn, label, ctype, domains)
    tl_used = disk(rep["timeline"]["bytes"]) if mode == "disk" else rep["timeline"]["bytes"]
    rep["asked"] = write_asked(A, meta, out_dir, lambda c: c in A.cidx and keep[A.cidx[c]] and nn[A.cidx[c]] >= 3, set(slug_of), extra_budget - tl_used, mode)
    print("  timeline: %d concepts, years %s, %.0f KB;  asked: %d questions (%d answered) in %d shards + all.json, %.1f MB  (%.0fs)" % (
        rep["timeline"]["concepts"], rep["timeline"]["years"], rep["timeline"]["bytes"] / 1e3, rep["asked"]["published"], rep["asked"]["answered"],
        len(rep["asked"]["shards"]), rep["asked"]["bytes"] / 1e6, time.time() - t0), flush=True)

    rep["generatedAt"] = gen
    rep["budget"] = {"mode": mode, "budget_bytes": budget, "unit_files_used": unit_used, "concept_budget": cbudget, "catalog_budget": max(0, cat_left),
                     "extra_budget_bytes": extra_budget, "extra_used": tl_used + rep["asked"]["used"], "total_budget_bytes": budget + extra_budget}
    rep["units"] = manifest["units"]
    rep["parts"] = st["parts"]
    rep["unit_bytes"] = dict(A.unit_bytes)
    rep["unit_disk"] = dict(A.unit_disk)
    rep["counts"] = manifest["counts"]
    rep["concepts"] = {"distinct": N, "with_record(n>=2)": len(ids), "searchable(n>=3)": len(order), "top": len(top), "links": len(chosen),
                       "raw_ids_normalised": st["cid_normalised"], "relationship_records": st["relationships"], "relationship_types": len(A.rtypes)}
    rep["skips"] = {k: v for k, v in st.items() if k.startswith("skip:")}
    rep["shape_issues"] = {k[6:]: v for k, v in sorted(st.items()) if k.startswith("shape:")}
    rep["bad_files"] = A.bad[:200]
    rep["citations"] = {"total": st["cites"], "resolved_to_corpus_verse": st["cites_resolved"], "unresolved_but_corpus_book": st["cites_unresolved_corpus_book"],
                        "other_scripture": st["cites_other_scripture"], "top_unresolved": sorted(A.unres.items(), key=lambda kv: (-kv[1], kv[0]))[:40]}
    rep["questions"] = {"extracted": st["questions"], "kept_for_units(<=8/part)": A.cat_seen["questions"], "unique": len(A.qseen)}
    rep["parts_empty"] = st["parts_empty"]
    rep["fit_levels"] = {k[10:]: v for k, v in sorted(st.items()) if k.startswith("fit_level:")}
    norm = defaultdict(list)
    for k, v in st.items():
        if k.startswith("tagnorm:"):
            raw, c = k[8:].split("\t")
            norm[c].append([raw, v])
    rep["tag_normalisation"] = {c: sorted(l, key=lambda x: (-x[1], x[0]))[:14] for c, l in sorted(norm.items())}
    rep["tags_unknown_dropped"] = sorted(((k[7:], v) for k, v in st.items() if k.startswith("tagunk:")), key=lambda kv: (-kv[1], kv[0]))[:80]
    rep["tags_unknown_total"] = [sum(v for k, v in st.items() if k.startswith("tagunk:")), sum(1 for k in st if k.startswith("tagunk:"))]
    rep["status_units"] = status
    return rep


def main():
    global OUT, VMAP, VIDS, TALK_PATH, TALK_SP, PEOPLE, GENERIC
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--src", default=DEFAULT_SRC)
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "kg"))
    ap.add_argument("--limit", type=int, default=0, help="only N units per kind (evenly spread) — for quick tests")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--index", default=os.path.join(ROOT, "public", "index"))
    ap.add_argument("--corpus", default=os.path.join(ROOT, "public", "corpus", "stage3"))
    ap.add_argument("--budget-mb", type=float, default=BUDGET_MB, help="hard size budget of the core families (unit, concepts, catalog, domains …), MiB (default %d)" % BUDGET_MB)
    ap.add_argument("--extra-mb", type=float, default=EXTRA_MB, help="allowance on top of it for asked/ and timeline.json, MiB (default %d; the folder may reach the sum)" % EXTRA_MB)
    ap.add_argument("--commit", default=None, help="commit of the source repository the stage-4 files come from (default: the one recorded in SOURCE_stage4.json beside --src)")
    ap.add_argument("--budget-mode", choices=("disk", "bytes"), default="disk",
                    help="disk = as `du -sh` counts it (4 KB blocks; ~31k small unit files round up); bytes = sum of file sizes (deploy payload)")
    args = ap.parse_args()
    t0 = time.time()
    OUT = os.path.abspath(args.out)
    budget = int(args.budget_mb * 1048576)
    extra = int(args.extra_mb * 1048576)
    rep = {"notes": [], "skipped_names": defaultdict(list), "units_not_in_mirror": defaultdict(list), "units_remapped": defaultdict(list)}
    rep["source"] = read_source(args.src, args.commit)
    print("source: %(repo)s@%(commit)s:%(path)s" % rep["source"], flush=True)
    VMAP, VIDS = build_verse_map(args.corpus, args.index)
    print("verse resolver: %d files, %d divisions" % (len(VIDS), len(VMAP)), flush=True)
    tasks, meta = discover(args.src, args.index, args.corpus, args.limit, rep)
    TALK_PATH, TALK_SP, PEOPLE, GENERIC = meta.pop("paths"), meta.pop("sp"), meta.pop("people"), meta.pop("generic")
    nfiles = sum(len(t[2]) for t in tasks)
    print("units: %d (%s)  files: %d" % (len(tasks), dict(Counter(t[0] for t in tasks)), nfiles), flush=True)
    if os.path.isdir(OUT):
        for sub in ("unit", "concepts", "catalog", "domains", "asked"):
            shutil.rmtree(os.path.join(OUT, sub), ignore_errors=True)
        for f in ("manifest.json", "review.json", "SOURCE.json", "build_report.json", "timeline.json"):
            try:                                         # all four are rewritten below; a leftover would count against the
                os.remove(os.path.join(OUT, f))          # catalogue budget and make a rebuild in place differ from a fresh one
            except OSError:
                pass
    for k in "vltb":
        os.makedirs(os.path.join(OUT, "unit", k), exist_ok=True)
    tasks.sort(key=lambda t: (-len(t[2]), t[0], t[1]))   # big units first so the pool stays balanced; a total order, so that
                                                          # two runs on the same input absorb the units in the same sequence
    scale = (args.budget_mb / float(BUDGET_MB)) * (1.6 if args.budget_mode == "bytes" else 1.0)
    A = Agg(1.0 if args.limit else scale)
    done = 0
    with get_context("fork").Pool(args.jobs) as pool:      # fork: the workers inherit OUT, the verse resolver and the talk tables
        for r in pool.imap(process_unit, tasks, chunksize=8):    # ordered on purpose: every tie-break downstream (pool pruning,
                                                                 # question de-duplication, equal scores) is then reproducible
            absorb(A, r, meta)
            done += 1
            if done % 2500 == 0:
                print("  %6d / %d units  (%.0fs)  concepts=%d pairs=%d" % (done, len(tasks), time.time() - t0, len(A.cids), len(A.co)), flush=True)
    rep["input"] = {"units": len(tasks), "files": nfiles}
    t_map = time.time() - t0
    print("map phase done in %.0fs" % t_map, flush=True)
    rep = finish(A, meta, OUT, rep, t0, budget, args.budget_mode, extra)
    # ---- hard budget guard: measure what is really on disk; trim the catalogue tails if the plan overshot. (asked/ and
    #      timeline.json live on their own allowance — they are not part of this budget and are never trimmed here)
    for _ in range(4):
        tb, td, nf = du_tree(OUT, EXTRA_NAMES)
        used = td if args.budget_mode == "disk" else tb
        if used <= budget or args.limit:
            break
        cat_bytes = sum(v["bytes"] for v in rep["catalogs"].values()) or 1
        factor = max(0.5, 1.0 - 1.15 * (used - budget) / float(cat_bytes))
        print("  over budget by %.1f MB -> trimming catalogues to %.0f%%" % ((used - budget) / 1e6, factor * 100), flush=True)
        trim_catalogs(OUT, factor)
        for name in rep["catalogs"]:
            idx = load_json(os.path.join(OUT, "catalog", name, "index.json"), {})
            rep["catalogs"][name]["items"] = idx.get("total", 0)
            rep["catalogs"][name].pop("items_by_kind", None)          # no longer exact after the trim
            rep["catalogs"][name]["bytes"] = sum(os.path.getsize(os.path.join(OUT, "catalog", name, f)) for f in os.listdir(os.path.join(OUT, "catalog", name)))
        man = load_json(os.path.join(OUT, "manifest.json"))
        man["catalogued"] = {k: v["items"] for k, v in rep["catalogs"].items()}
        write(os.path.join(OUT, "manifest.json"), man)
    tm = os.times()                                     # CPU seconds of the parent and of the (joined) worker processes
    rep["runtime_seconds"] = {"map": round(t_map, 1), "total": round(time.time() - t0, 1), "cpu_parent": round(tm[0] + tm[1], 1),
                              "cpu_workers": round(tm[2] + tm[3], 1), "jobs": args.jobs, "load_avg_1m": round(os.getloadavg()[0], 1)}
    try:                                                # peak resident memory (Linux: ru_maxrss is in KiB)
        import resource
        rep["runtime_seconds"]["peak_rss_mib"] = {"parent": int(round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0)),
                                                  "largest_worker": int(round(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss / 1024.0))}
    except Exception:
        pass
    biggest = []
    for dp, _, fs in os.walk(OUT):
        for f in fs:
            p = os.path.join(dp, f)
            biggest.append((os.path.getsize(p), os.path.relpath(p, OUT)))
    biggest.sort(reverse=True)
    tb, td, nf = du_tree(OUT)
    ctb, ctd, _ = du_tree(OUT, EXTRA_NAMES)
    rep["output"] = {"files": nf + 1, "bytes": tb, "disk_bytes": td, "core_bytes": ctb, "core_disk_bytes": ctd, "extra_bytes": tb - ctb, "extra_disk_bytes": td - ctd,
                     "largest": [[b, a] for a, b in biggest[:12]], "over_5MB": [b for a, b in biggest if a > MAX_FILE]}
    total_used = td if args.budget_mode == "disk" else tb
    rep["output"]["within_total_budget"] = bool(total_used <= budget + extra)
    rep["skipped_names"] = {k: v[:50] for k, v in rep["skipped_names"].items()}
    rep["units_not_in_mirror"] = {k: {"n": len(v), "sample": v[:30]} for k, v in rep["units_not_in_mirror"].items()}
    rep["units_remapped"] = {k: v[:60] for k, v in rep["units_remapped"].items()}
    write(os.path.join(OUT, "build_report.json"), rep)
    print(json.dumps({k: rep[k] for k in ("units", "parts", "counts", "concepts", "skips", "shape_issues", "questions", "catalogs", "timeline", "asked", "budget", "runtime_seconds")}, ensure_ascii=False, indent=1))
    print("output: %d files, %.1f MB sum of bytes, %.1f MiB on disk (du); largest: %s" % (nf + 1, tb / 1e6, td / 1048576.0, ", ".join("%s %.2fMB" % (b, a / 1e6) for a, b in biggest[:6])))
    if rep["output"]["over_5MB"]:
        print("WARNING files over 5 MB:", rep["output"]["over_5MB"])
    if not rep["output"]["within_total_budget"] and not args.limit:
        print("WARNING over the total budget: %.1f MiB used, %.1f MiB allowed" % (total_used / 1048576.0, (budget + extra) / 1048576.0))


if __name__ == "__main__":
    main()
