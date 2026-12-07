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
import argparse, bisect, heapq, json, math, os, random, re, shutil, sys, time, unicodedata, zlib
from collections import Counter, defaultdict
from multiprocessing import get_context

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SRC = os.path.join(ROOT, "data", "stage4")          # in-repo mirror of the POC repo's data/stage4 (read-only; the files the
                                                            # source set aside are not mirrored — data/stage4_quarantine.json names them)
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
# Every family of files has an allowance of its own (MiB as `du -sh` counts them: 4 KB blocks). The unit files of a
# collection are sized by the collection's own rule (UNIT_BLOCKS, PART_BUDGET) — never by what the other families leave
# over — so a new collection brings its own rule and allowance and takes nothing from the others. The folder may take the
# sum; a run that needs more does not replace the digest and ends with an error: the limit is then a decision to review.
ALLOW_MB = {
    "unit_v": 140,      # verses: as many 4 KB blocks as the part needs whole, up to UNIT_BLOCKS
    "unit_l": 112,      # talks: PART_BUDGET["l"] bytes per segment
    "unit_t": 56,      # letters: as the verses
    "unit_b": 14,      # book chapters: PART_BUDGET["b"] bytes per chunk
    "concepts": 48,  # concept records (shards) with search.json, top.json, links.json, redirects.json
    "catalog": 50,    # the six catalogues
    "extra": 32,       # asked/ and timeline.json
    "rest": 4,         # domains/, manifest.json, review.json, review_critical.json, SOURCE.json, build_report.json
}
CONCEPT_SIDE = int(3.5 * 1048576)      # of the concepts allowance: what search.json, top.json, links.json and redirects.json take
EXTRA_NAMES = ("asked", "timeline.json")
OWN_NAMES = ("unit", "concepts", "catalog", "domains", "asked", "manifest.json", "review.json", "review_critical.json", "SOURCE.json",
             "build_report.json", "timeline.json", "gone.json")           # everything this script writes at the top of its output folder
READERS = ("kg_extracted_v8", "kg_extracted_v9_lectures", "kg_extracted_v10_letters", "kg_extracted_v10_prose")    # stage-4 folders that are read
KNOWN_UNREAD = {}                # stage-4 folder -> why it is deliberately not read (none today); any other folder is reported loudly
UNIT_BLOCKS = {"v": 3, "t": 3}   # 4 KB disk blocks a verse or letter file may take: as many as its part needs whole, up to this many
PART_BUDGET = {"l": 4300, "b": 12000}   # bytes per part for multi-part units (lecture segments, prose chunks)
MAX_FILE = 5 * 1024 * 1024
CAT_SPLIT = 4 * 1024 * 1024
CONCEPT_SHARD_MAX = int(4.6 * 1024 * 1024)
CONCEPT_MIN_MB, CONCEPT_MAX_MB = 18, 40
TOP_N = 4000
SEARCH_ALT_MIN = 20              # concepts/search.json: concepts with at least this many mentions carry their other names (5th element)
SEARCH_ALT_MAX = 8               # … at most this many of them
ASKED_Q_LEN = 400                # question text: cut at a word boundary beyond this (hardly any is that long)
ASKED_LEVELS = ((6, 260), (4, 260), (3, 200), (2, 160), (1, 120))    # (answering claims shown, characters each): the first level that fits the "extra" allowance is used
ASKED_NCON = 5
ASKED_NTAG = 4
ASKED_SHARD = 1400 * 1000        # bytes: a year with more than this is split at talk boundaries (the contract promises < ~1.5 MB)
TIMELINE_TOP = 400
MAX_LINKS = 12000
BLOCK = 4096
CAT_SHARE = {"questions": 0.23, "analogies": 0.20, "refuted": 0.20, "stories": 0.15, "instructions": 0.12, "chains": 0.10}
CAT_HARD_MAX = {"analogies": 60000, "refuted": 60000, "chains": 60000, "instructions": 120000, "stories": 80000, "questions": 150000}
CAT_KEEP = {"analogies": 22000, "refuted": 20000, "chains": 13000, "instructions": 22000, "stories": 17000, "questions": 48000}  # in-memory candidates (scaled by budget)
CAT_TEXT = {"analogies": 480, "refuted": 480, "chains": 0, "instructions": 160, "stories": 480, "questions": 400}   # cut at a sentence end where one is near
CAT_TITLE = {"analogies": 110, "refuted": 130, "chains": 110, "instructions": 300, "stories": 110, "questions": 160}
CAT_STEP = 260                   # characters of one step of a process in the catalogue (up to 10 steps; `more` counts the rest)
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


_ABBR = re.compile(r"(?:\b(?:Mr|Mrs|Ms|Dr|St|Prof|vs|etc|No|Vol|pp|cf|viz|Bg|Cc|SB|ed|Rev|Jr|Sr|Co|Ltd|Inc|[A-Z])|\b(?:i\.e|e\.g|a\.m|p\.m))\.$")
_SENT_END = re.compile(r"[.!?][\"”’')\]]*(?=\s)")


def cut(s, n):
    """shorten to n characters: at the end of a sentence when one closes in the last 45 % (a complete thought, no mark), else
    at a word, marked …"""
    if n <= 0:
        return ""
    if len(s) <= n:
        return s
    best = -1
    for m in _SENT_END.finditer(s, int(n * 0.55), n):
        best = m.end()
    if best > 0 and not _ABBR.search(s[max(0, best - 7):best]):
        return s[:best]
    return cut_marked(s, n)


def cut_marked(s, n):
    """shorten to n characters at a word, the cut marked … — for words of the source (a quotation never loses words
    without a mark)"""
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


# ----------------------------------------------------------------------------- the words of the source (workers)
# Every extracted item is traced back to the passage of the stage-3 text it rests on, by program: the wordings the
# extraction quotes (the original sentence, the evidence phrase, the quoted part of its reference) are looked up in the
# text of the same part, ignoring case, diacritics and punctuation; what is carried is the passage as the text has it.
CORPUS = ""        # stage-3 mirror; set in main() and inherited by the forked workers
BOOK_OF = {}       # unit id -> book / collection code (the folder of a prose chapter in the mirror)
AUTHORSHIP = {}    # prose unit id -> {"author", "tier", "note"}: pieces somebody else wrote (scripts/overrides/authorship.json)
MERGES = {}        # concept id -> the id it is one idea with (scripts/overrides/concept_merges.json, reviewed by a person)
PASSAGE_CAP = 220  # characters of a passage: whole sentences when they fit, else the wording found, cut at a word and marked …
_OTHERS = re.compile(r"^(?:A|D|G|M|CULT)\d")       # tiers of words that are not Śrīla Prabhupāda's (academics, disciples, guests, modern writers …)
PRIO = {"P0": 0, "P1": 1, "P2": 2, "P3": 3}


class _FoldMap(dict):
    """str.translate table, filled as characters are met: combining marks vanish, letters and digits become their base
    letter in lower case, everything else a space"""
    def __missing__(self, o):
        ch = chr(o)
        if unicodedata.combining(ch):
            r = None
        elif ch.isalnum():
            r = "".join(c for c in unicodedata.normalize("NFD", ch) if not unicodedata.combining(c)).lower() or " "
            if len(r) != 1 or not r.isalnum():
                r = " "
        else:
            r = " "
        self[o] = r
        return r


class _ClassMap(dict):
    """the same characters as classes: w = part of a word, c = vanishes, space = separates"""
    def __missing__(self, o):
        r = _T[o]
        c = "c" if r is None else " " if r == " " else "w"
        self[o] = c
        return c


_T, _C = _FoldMap(), _ClassMap()
_TOK = re.compile(r"c*w[wc]*")
_WIKI = re.compile(r"\[\[[^\]|]*\|([^\]]*)\]\]|\[\[[^\]]*\]\]")
_MDLINK = re.compile(r"\[([^\]\n]{1,160})\]\((?:https?://|/)[^)\s]{1,300}\)")
_HTML = re.compile(r"</?[A-Za-z][^>\n]{0,200}>")
_SPEAKER = re.compile(r"^\s*\*\*[^*\n]{1,60}:\*\*\s*")
_SENT = re.compile(r"[.!?…]+[\"”’')\]]*(?:\s+|$)|\n+")
_ELLIPSIS = re.compile(r"\s*(?:\.{3,}|…|\[\.{3}\]|\(\.{3}\))\s*")
_QSPAN = re.compile(r"[\"“]([^\"“”]{12,400})[\"”]|(?<![A-Za-z0-9])['‘]([^'‘’\n]{12,400}?)['’](?![A-Za-z])")
_PARA = re.compile(r"\n\s*\n")
_CLOSE = re.compile(r"[?!.…]{0,3}")          # the closing mark of the words found (never a quotation mark: its opening is not part of them)


def wnorm(s):
    return " ".join(s.translate(_T).split())


def readable(s):
    """a stage-3 text as a reader sees it: link code gives way to its label, emphasis marks and tags go"""
    if "[" in s:
        s = _WIKI.sub(lambda m: m.group(1) or "", s)
        s = _MDLINK.sub(r"\1", s)
    if "<" in s:
        s = _HTML.sub("", s)
    return s.replace("*", "")


def sentence_starts(text):
    out = [0]
    for m in _SENT.finditer(text):
        e = m.end()
        if e >= len(text):
            break
        if text[m.start()] == "." and _ABBR.search(text[max(0, m.start() - 6):m.start() + 1]):
            continue
        if text[e:e + 1].islower():                 # "…" or an abbreviation inside a sentence
            continue
        out.append(e)
    return out


class Passages(object):
    """the text of one part of a unit as passages in reading order — rows [where, speaker other than Śrīla Prabhupāda, text] —
    with what is needed to find a wording in them and to give back the words exactly as they stand"""
    __slots__ = ("rows", "hay", "starts", "norms", "toks", "sents")

    def __init__(self, rows):
        self.rows = rows
        self.hay = None

    def _prep(self):
        norms, starts, pos = [], [], 1
        for r in self.rows:
            n = wnorm(r[2])
            starts.append(pos)
            norms.append(n)
            pos += len(n) + 3
        self.hay = " " + " \x00 ".join(norms) + " "
        self.starts, self.norms = starts, norms
        self.toks = [None] * len(norms)
        self.sents = [None] * len(norms)

    def has(self, n):
        if self.hay is None:
            self._prep()
        return (" " + n + " ") in self.hay

    def find(self, n):
        """-> (row, first character, end character) of the first place where the folded wording n stands, or None"""
        if self.hay is None:
            self._prep()
        p = self.hay.find(" " + n + " ")
        if p < 0:
            return None
        i = bisect.bisect_right(self.starts, p + 1) - 1
        w0 = self.norms[i].count(" ", 0, p + 1 - self.starts[i])
        tk = self.toks[i]
        if tk is None:
            tk = [(m.start(), m.end()) for m in _TOK.finditer(self.rows[i][2].translate(_C))]
            if len(tk) != (self.norms[i].count(" ") + 1 if self.norms[i] else 0):
                tk = ()                              # the two views of the text disagree (never seen): no passage rather than a wrong one
            self.toks[i] = tk
        w1 = w0 + n.count(" ")
        if w1 >= len(tk):
            return None
        return i, tk[w0][0], tk[w1][1]

    def words(self, i, a, b, whole=True):
        """the passage around the characters [a, b) of row i: the whole sentence(s) when they fit PASSAGE_CAP, else from the
        wording found, cut at a word; a cut is marked with … (whole=False: exactly the words found, with their closing mark)"""
        text = self.rows[i][2]
        if not whole:
            m = _CLOSE.match(text, b)
            return " ".join(text[a:m.end() if m else b].split())
        st = self.sents[i]
        if st is None:
            st = self.sents[i] = sentence_starts(text)
        sa = st[bisect.bisect_right(st, a) - 1]
        k = bisect.bisect_left(st, b)
        eb = st[k] if k < len(st) else len(text)
        lead = tail = False
        if eb - sa > PASSAGE_CAP:
            if b - sa > PASSAGE_CAP:
                lead, sa = a > sa, a
            if eb - sa > PASSAGE_CAP:
                e2 = sa + PASSAGE_CAP
                sp = max(text.rfind(" ", sa, e2), text.rfind("\n", sa, e2))
                if sp > sa + PASSAGE_CAP * 0.6:
                    e2 = sp
                if e2 < b <= sa + PASSAGE_CAP:
                    e2 = b
                tail, eb = True, e2
        w = " ".join(text[sa:eb].split())
        if tail:
            w = w.rstrip(" ,;:—–-(")
        if len(w) < 12:
            return None
        return ("… " if lead else "") + w + (" …" if tail else "")


_SRC_CACHE = [None, None]


def stage3_file(kind, uid):
    """the stage-3 file of a unit (a talk is read once for its passages and for the speakers of the asked family)"""
    if _SRC_CACHE[0] == (kind, uid):
        return _SRC_CACHE[1]
    try:
        if kind == "l":
            path = TALK_PATH.get(uid)
        elif kind == "v":
            path = os.path.join(CORPUS, "verses", uid.split("_")[0], uid + ".json")
        elif kind == "t":
            path = os.path.join(CORPUS, "letters", uid + ".json")
        else:
            path = os.path.join(CORPUS, "other_texts", str(BOOK_OF.get(uid) or ""), uid + ".json")
        with open(path, "rb") as f:
            raw = json.loads(f.read())
        if not isinstance(raw, dict):
            raw = None
    except Exception:
        raw = None
    _SRC_CACHE[0], _SRC_CACHE[1] = (kind, uid), raw
    return raw


_SPK_RULE = []      # [(label_kind, clean_label) of scripts/build_index.py, or None]: loaded at the first talk
_MARKLIKE = re.compile(r"(?:^|\n)[ \t]*\**[^\s*:\n][^:\n]{0,48}:")     # a paragraph that opens with "Words:" — perhaps a speaker mark


def index_speaker_rule():
    """The index's reading of a transcript's speaker marks (scripts/build_index.py: label_kind, clean_label — index-b's rule,
    which the talk pages follow): the digest names the speaker of a passage by the same rule. None when that file cannot be
    read; then every label of the stage-3 turns counts as a speaker (build_report says so)."""
    if not _SPK_RULE:
        rule = None
        try:
            import importlib.util
            spec = importlib.util.spec_from_file_location("_vani_build_index", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_index.py"))
            m_ = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(m_)
            rule = (m_.label_kind, m_.clean_label)
        except Exception:
            rule = None
        _SPK_RULE.append(rule)
    return _SPK_RULE[0]


def is_speaker_mark(label, seg_text):
    """Is the label of a stage-3 turn a speaker mark of the transcript? Not when it is an italic word of the talk followed by a
    colon ("*Māyā-balena*: …", "*Tapasya*: …"), nor when the index's rule finds no speaker in it — a sentence opening ("But just
    see", "Kṛṣṇa says"), a number ("Twenty-three"), a line of a verse: the stage-3 parser took those for speakers."""
    if seg_text and ("*" + label + "*") in seg_text and ("**" + label) not in seg_text and re.search(
            r"(?<!\*)\*" + re.escape(label) + r"\*\s*:", seg_text):
        return False
    rule = index_speaker_rule()
    return True if rule is None else bool(rule[0](rule[1](label)))


def text_before_turn(seg_text, turn_text, label):
    """the words of a segment that stand before its first turn (the stage-3 turns of 4,760 segments begin after the segment
    does): without the mark that opens the turn; "" when there are none or the turn cannot be found in the segment"""
    h = turn_text.lstrip()[:50]
    if len(h) < 20 or not seg_text:
        return ""
    pos = seg_text.find(h)
    if pos <= 0:
        return ""
    pre = seg_text[:pos].rstrip()
    lab = (label or "").strip().strip("*: ")
    if lab:
        i = pre.rfind(lab)
        if i >= 0 and len(pre) - i <= len(lab) + 8:
            pre = pre[:i]
    pre = pre.rstrip()
    return pre if len(pre) >= 40 else ""


_BOLDMARK = re.compile(r"(?:^|\n[ \t]*\n)[ \t]*\*\*([^*\n]{1,60}?)[ \t]*(?::[ \t]*\*\*|\*\*[ \t]*:)[ \t]*")


def split_at_marks(text):
    """[(label of the bold speaker mark that opens the piece, or None, the piece)]: text cut where a paragraph opens with
    "**Name:**" (the marks of the transcript that the stage-3 turns left out)"""
    out, last, lab = [], 0, None
    for m in _BOLDMARK.finditer(text):
        out.append((lab, text[last:m.start()]))
        lab, last = _WS.sub(" ", m.group(1)).strip(" '\"“‘"), m.end()
    out.append((lab, text[last:]))
    return [(l_, t_) for l_, t_ in out if len(t_.strip()) >= 2]


def source_passages(kind, uid, st=None):
    """-> ({part: Passages}, authority code of the file, author the file names) from the stage-3 text of the unit; the part
    key is None for verses and letters, the segment number for talks, the chunk number for book chapters"""
    raw = stage3_file(kind, uid)
    if raw is None:
        return {}, None, None
    ap = raw.get("authority_profile") if isinstance(raw.get("authority_profile"), dict) else {}
    code = ap.get("authority_code") if isinstance(ap.get("authority_code"), str) else None
    author = ap.get("author_attribution") if isinstance(ap.get("author_attribution"), str) else None
    S = lambda v: readable(v) if isinstance(v, str) else ""
    out = {}
    if kind == "v":
        rows = [["t", "", S(raw.get("translation"))]]
        pp = raw.get("purport_paragraphs")
        if isinstance(pp, list) and pp:
            for n_, p in enumerate(pp, 1):
                if isinstance(p, dict):
                    ix = p.get("paragraph_index")
                    rows.append(["p%d" % (ix if isinstance(ix, int) and not isinstance(ix, bool) else n_), "", S(p.get("text"))])
        elif isinstance(raw.get("purport_full"), str):
            rows.extend(["p%d" % n_, "", S(x)] for n_, x in enumerate(_PARA.split(raw["purport_full"]), 1))
        rows.append(["s", "", S(raw.get("synonyms_text"))])
        rows.append(["v", "", S(raw.get("verse_text"))])
        out[None] = Passages([r for r in rows if r[2].strip()])
    elif kind == "t":
        rows = [["b%d" % n_, "", S(x)] for n_, x in enumerate(_PARA.split(raw.get("body_text") or ""), 1)]
        rows.append(["ps", "", S(raw.get("postscript"))])
        out[None] = Passages([r for r in rows if r[2].strip()])
    elif kind == "l":
        # the speaker of every passage: "" Śrīla Prabhupāda · a label · "?" not recorded. A label that is no speaker mark (see
        # is_speaker_mark) continues the speech of the passage before it, across segments, as the transcript's own rule has it;
        # the words before a segment's first turn are his only where the passage before them is his and no paragraph of
        # them opens with a mark-like "Words:" — otherwise "?": his words are never given to somebody else's name, and
        # nobody's words are given to him by a guess
        prev = None
        for sg in raw.get("segments") or []:
            if not isinstance(sg, dict):
                continue
            rows, seg = [], None
            stext = sg.get("text") if isinstance(sg.get("text"), str) else ""
            for t in sg.get("speaker_turns") or []:
                k = turn_key(t.get("turn_id")) if isinstance(t, dict) else None
                if k is None or not isinstance(t.get("text"), str):
                    continue
                sp = _WS.sub(" ", t.get("speaker") or "").strip().strip("*: ") if isinstance(t.get("speaker"), str) else ""
                if seg is None:
                    seg = k[0]
                    pre = text_before_turn(stext, t["text"], t.get("speaker") if isinstance(t.get("speaker"), str) else "")
                    for lab0, piece in split_at_marks(pre):      # bold speaker marks the stage-3 turns left out
                        plain_mark = bool(_MARKLIKE.search(piece))
                        if lab0 is None or not is_speaker_mark(lab0, stext):
                            prev = "" if prev == "" and not plain_mark else (prev if lab0 is not None and prev and not plain_mark else "?")
                        elif _NONALNUM.sub("", fold(lab0)) in _SP_NAMES:
                            prev = "" if not plain_mark else "?"
                        else:
                            prev = lab0
                        rows.append(["", prev, readable(piece)])
                        if st is not None:
                            st["passages:text_before_first_turn" + ("" if prev == "" else ":speaker_not_known" if prev == "?" else ":other_speaker")] += 1
                his = t.get("speaker_role") == "primary_lecturer" or _NONALNUM.sub("", fold(sp)) in _SP_NAMES
                if his:
                    who = ""
                elif not sp:
                    who = "?"
                elif is_speaker_mark(sp, stext):
                    who = sp
                else:
                    who = prev if prev is not None else "?"
                    if st is not None:
                        st["passages:turn_label_is_no_speaker" + ("" if who == "" else ":speaker_not_known" if who == "?" else ":speaker_before")] += 1
                rows.append(["T" + k[1], who, readable(_SPEAKER.sub("", t["text"]))])
                prev = who
            if seg is None:
                si = sg.get("segment_index")
                seg = si if isinstance(si, int) and not isinstance(si, bool) else None
                if isinstance(sg.get("text"), str):
                    rows.append(["", "", S(sg["text"])])
            if seg is not None and seg not in out:
                out[seg] = Passages([r for r in rows if r[2].strip()])
    else:
        for ch in raw.get("chunks") or []:
            m = re.search(r"_IC_(\d+)$", ch.get("chunk_id") or "") if isinstance(ch, dict) and isinstance(ch.get("chunk_id"), str) else None
            if m and isinstance(ch.get("text"), str):
                out[int(m.group(1))] = Passages([["c", "", S(x)] for x in _PARA.split(ch["text"]) if x.strip()])
    return out, code, author


def locate(P, wordings):
    """the first place in the part where one of the wordings stands: whole, or — where the extraction joined fragments with
    "..." or put the words in quotation marks — its first fragment of at least four words"""
    for raw in wordings:
        n = wnorm(raw)
        if len(n) >= 16 and n.count(" ") >= 2:
            hit = P.find(n)
            if hit:
                return hit
        pieces = []
        if "..." in raw or "…" in raw:
            pieces.extend(_ELLIPSIS.split(raw))
        if '"' in raw or "'" in raw or "“" in raw or "‘" in raw:
            pieces.extend(m.group(1) or m.group(2) for m in _QSPAN.finditer(raw))
        for pc in pieces:
            pn = wnorm(pc)
            if len(pn) >= 20 and pn.count(" ") >= 3 and pn != n:
                hit = P.find(pn)
                if hit:
                    return hit
    return None


# ---- wording of the machine-written text
_PRABHU = re.compile(r"(?:(\b[\w'’.-]+)(\s+))?\bPrabhup[aā]da(?![a-zāīū])")
_PR_TITLES = frozenset(("srila", "swami", "svami", "gosvami", "goswami", "thakura", "thakur", "sarasvati", "saraswati", "maharaja", "maharaj",
                        "sripada", "sri", "srimad", "bhaktivedanta", "bhaktisiddhanta", "divine", "jagad-guru", "jagadguru", "prabhu"))


def _prabhu_sub(m):
    prev, gap = m.group(1), m.group(2)
    if prev is None:
        return "Śrīla Prabhupāda"
    k = fold(prev).strip(".'’")
    if k == "srila":
        return "Śrīla" + gap + "Prabhupāda"
    if k in _PR_TITLES:
        return prev + gap + "Prabhupāda"
    return prev + gap + "Śrīla Prabhupāda"


def name_fix(s, st):
    """house wording for the machine-written text: “Śrīla Prabhupāda”, with its diacritics — never bare, unless the name is
    part of another title (… Swami Prabhupāda, … Sarasvatī Ṭhākura Prabhupāda). Never applied to words of the source."""
    if "rabhup" not in s:
        return s
    r = _PRABHU.sub(_prabhu_sub, s)
    if r != s:
        st["wording:srila_prabhupada"] += 1
    return r


def quote_fix(s, P, st):
    """A stretch between quotation marks in machine-written text must be the words of the source. Stretches of at least
    three words are looked up in the part; where they do not stand there, the marks are dropped and the words stay. The
    house wording of the name (name_fix) is applied to everything else — never inside a stretch found in the source."""
    if not ('"' in s or "'" in s or "“" in s or "‘" in s):
        return name_fix(s, st)
    out, last = [], 0
    for m in _QSPAN.finditer(s):
        q = m.group(1) or m.group(2)
        n = wnorm(q)
        if len(n) < 15 or n.count(" ") < 2:
            continue
        st["quoted:checked"] += 1
        out.append(name_fix(s[last:m.start()], st))
        last = m.end()
        if P is not None and P.has(n):
            st["quoted:verbatim"] += 1
            out.append(m.group(0))                   # the words of the source: kept as they stand, marks and all
            continue
        if P is None:
            st["quoted:no_source_text"] += 1
        st["quoted:marks_dropped"] += 1
        out.append(name_fix(q, st))
    out.append(name_fix(s[last:], st))
    return "".join(out)


_PLACEHOLDER = re.compile(r"placeholder|duplicate[ _-]?guard|duplicate marker|do[ _]not[ _]use|^not[ _]applicable|^(?:no|none|not)_[a-z_]+$|^n/?a$|"
                          r"^no (?:genuine |explicit |clear |real |distinct )?(?:analog(?:y|ies)|stor(?:y|ies)|events?|refuted views?|process chains?|instructions?) "
                          r"(?:in|found|present|identified|here|for this)\b", re.I)
_CODELIKE = re.compile(r"^[A-Z0-9]+(?:_[A-Z0-9]+)+$")


def unusable(x, *texts):
    """a node the extraction itself rejected, or one that only records that there is nothing (a machine placeholder)"""
    rs = x.get("review_status")
    if isinstance(rs, str) and rs.replace("`", "").replace(" ", "").upper() == "REJECTED":
        return "rejected"
    for t in texts:
        if t and (_PLACEHOLDER.search(t) or _CODELIKE.match(t)):
            return "placeholder"
    return None


_PLACEHOLDER_TEXT = re.compile(r"\bplaceholder\b", re.I)
_IDLIKE = re.compile(r"^[A-Za-z0-9]+(?:_[A-Za-z0-9.-]+)+$")       # an identifier where a wording should be (the test the catalogue pages use)
_NODEID = re.compile(r"^[A-Z][A-Za-z]+_[A-Za-z0-9_]+$")          # a node id where a name should be
_PAREN_TAIL = re.compile(r"\s*[(\[][^()\[\]]*[)\]]?\s*$")         # "Bhaktisiddhānta Sarasvatī (guru of …" -> the name
ASKED_REVIEW = {"own": {}, "not_a_question": {}}    # scripts/overrides/asked.json: question id -> the node's text, which says so itself
MERGE_LABEL = {}   # concept id -> the name a reviewed merge gives it (scripts/overrides/concept_merges.json)


_ID_FAMILY = {"claim_id": "claims", "instruction_id": "instructions", "process_chain_id": "chains", "analogy_id": "analogies",
              "refuted_view_id": "refuted", "story_id": "stories"}


def item_id(x, *keys):
    for k in keys:
        v = x.get(k)
        if isinstance(v, str) and v.strip():
            return v.replace("`", "").strip()
    return ""


def prio(x):
    v = x.get("review_priority")
    return PRIO.get(v.replace("`", "").strip()[:2].upper()) if isinstance(v, str) else None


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
            "question_nodes", "answer_nodes",          # these two exist in the talks only: the audience's questions (family "asked")
            "evidence_records")                        # the wordings of the source the claims rest on (read for the passages, not carried as a list)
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


def reduce_file(kind, uid, seg, d, out, P=None, ptier="", his=True):
    """P: the passages of this part in the stage-3 text (None when the text could not be read); ptier: the authority code the
    part is shown under; his: False when the part is not Śrīla Prabhupāda's own words (another author, a disciples' translation)"""
    st = out["st"]
    fam = gather(d, st)
    sr = d.get("source_record") if isinstance(d.get("source_record"), dict) else {}
    kb = 0
    plist, pkey = [], {}                         # passages of the source this part's items rest on: [where, words, speaker?]

    def passage(hit, whole=True):
        if hit is None:
            return -1
        k_ = (hit, whole)
        i_ = pkey.get(k_)
        if i_ is None:
            w = P.words(hit[0], hit[1], hit[2], whole)
            if not w:
                i_ = -1
            else:
                r_ = P.rows[hit[0]]
                i_ = len(plist)
                plist.append([r_[0], w, r_[1]] if r_[1] else [r_[0], w])
            pkey[k_] = i_
        return i_

    def ai(v, n=0):
        """a machine-written text: clean, quotation marks only around words of the source, house wording of the name, then cut"""
        s = clean(v)
        if not s:
            return ""
        s = quote_fix(s, P, st)
        return cut(s, n) if n else s

    def ais(v, n=0, lim=0):
        res = []
        for x in strs(v):
            s = ai(x, n)
            if s and s not in res:
                res.append(s)
                if lim and len(res) >= lim:
                    break
        return res

    def skip(x, family, label, text=""):
        why = unusable(x, label) or ("placeholder" if text and _PLACEHOLDER_TEXT.search(text) else None)
        if why:
            st["skip:%s_node:%s" % (why, family)] += 1
        return why

    def tier_of(x):
        """the item's own authority code where it is not one of Śrīla Prabhupāda's (a verse of scripture, a disciple, a guest)"""
        c = x.get("authority_code")
        if not his or not isinstance(c, str):
            return ""
        c = c.replace("`", "").strip()
        return "" if (not c or c.startswith("P0") or c == ptier or len(c) > 8) else c

    def trace(x, tier, *idkeys):
        iid = item_id(x, *idkeys)
        pr = prio(x)
        if iid:
            st["trace:items_with_id"] += 1
        st["trace:items"] += 1
        st["prio:%s:%s" % (_ID_FAMILY[idkeys[0]], "none" if pr is None else pr)] += 1
        if tier:
            st["trace:items_with_own_tier:" + tier] += 1
        return iid, pr, tier

    # ---- chunks
    qnode = {}                                   # talks: question node id -> its wording (a chunk may name the node instead of the question)
    for q_ in fam["question_nodes"]:
        k_ = nid(q_.get("question_id"))
        t_ = clean(g(q_, "question_text_or_pointer", "question_text", "question", "text"))
        if k_ and t_ and k_ not in qnode and not unusable(q_):
            m_ = _Q_NOTE.match(t_)
            qnode[k_] = m_.group(1).strip() if m_ else t_

    def asks(v):
        """the questions a chunk answers; an entry that is the id of a question node gives way to that node's wording, and is
        left out when there is none (a reader cannot use "760620_MW_TORONTO_S03_Q_002" as a question)"""
        res = []
        for x in strs(v):
            if _IDLIKE.match(x):
                t_ = qnode.get(nid(x))
                if not t_ or _IDLIKE.match(t_):
                    st["skip:question_title_is_id"] += 1
                    continue
                st["questions_worded_from_their_node"] += 1
                x = t_
            s = ai(x, 160)
            if s and s not in res:
                res.append(s)
                if len(res) >= 6:
                    break
        return res

    chunks = []
    for i, c in enumerate(fam["semantic_chunks"]):
        seqn = c.get("chunk_sequence_number")
        chunks.append((seqn if isinstance(seqn, int) else 10 ** 6 + i, i, c))
    chunks.sort(key=lambda x: (x[0], x[1]))
    summaries, chunk_rows = [], []
    for _, _, c in chunks:
        s = ai(g(c, "summary", "english_rendering_for_retrieval"), 240)
        if s:
            summaries.append(s)
        chunk_rows.append((clean(c.get("chunk_id")), s, asks(c.get("answers_questions")), canon_tags(c.get("domain_tags"), st, 4), conf_of(c),
                           clean(c.get("chunk_type"), 30).upper(), prio(c)))
    ptags = canon_tags(d.get("domain_tags"), st, 8)
    if not ptags:
        cnt = Counter(t for r in chunk_rows for t in r[3])
        ptags = [t for t, _ in cnt.most_common(8)]
    first_tag = ptags[0] if ptags else ""

    # ---- evidence records: the wordings of the source the extraction quotes for its claims
    ev_by_id = {}
    for e in fam["evidence_records"]:
        k_ = e.get("evidence_id")
        if isinstance(k_, str) and k_ not in ev_by_id:
            ev_by_id[k_] = e
    st["evidence_records"] += len(fam["evidence_records"])

    # ---- claims
    cl_x = {} if kind == "l" else None          # talks: claim id -> (text, raw tags, basis chunks, review) for the answers of the asked family
    claims, claim_by_id, claim_p = [], {}, {}
    for c in fam["claim_nodes"]:
        raw_t = clean(g(c, "claim_text", "english_rendering_for_retrieval", "original_claim_text_or_pointer"))
        if not raw_t:
            st["shape:claim_without_text"] += 1
            continue
        if skip(c, "claim_nodes", raw_t if len(raw_t) < 60 else ""):
            continue
        cf = conf_of(c)
        ctype = (clean(c.get("claim_type"), 28).lower().replace(" ", "_") or "other")
        ev = clean(c.get("evidence_type"), 32).upper().replace(" ", "_")
        rv = bool(c.get("senior_review_required") is True)
        # where it stands in the text: the claim itself when it is the wording of the source, else what the extraction quotes
        pi, vb = -1, 0
        if P is not None:
            st["trace:claims"] += 1
            tn = wnorm(raw_t)
            hit = P.find(tn) if (len(tn) >= 24 and tn.count(" ") >= 4) else None
            if hit is not None:
                vb = 1
                st["trace:claims_in_the_words_of_the_source"] += 1
            else:
                cands = []
                oc = c.get("original_claim_text_or_pointer")
                if isinstance(oc, str):
                    cands.append(oc)
                evs = [ev_by_id[e] for e in (c.get("evidence_ids") if isinstance(c.get("evidence_ids"), list) else ()) if isinstance(e, str) and e in ev_by_id]
                cands.extend(e["short_evidence_phrase"] for e in evs if isinstance(e.get("short_evidence_phrase"), str))
                sref = c.get("source_text_reference")
                if isinstance(sref, str) and len(sref) > 30:
                    cands.append(sref)
                cands.extend(e["raw_text_pointer"] for e in evs if isinstance(e.get("raw_text_pointer"), str) and len(e["raw_text_pointer"]) > 40 and " " in e["raw_text_pointer"])
                hit = locate(P, cands)
            pi = passage(hit)
            if pi >= 0:
                st["trace:claims_with_passage"] += 1
        t = raw_t if vb else quote_fix(raw_t, P, st)
        t = cut_marked(t, 260) if vb else cut(t, 260)
        tier = tier_of(c)
        iid, pr, tier = trace(c, tier, "claim_id")
        claims.append((t, ctype, ev, cf, rv, iid, pr, tier, pi, vb))
        if pr == 0:                               # P0_CRITICAL: listed for the reviewers (review_critical.json)
            out["p0"].append((seg, iid, cut(t, 200), cf, tier or ("" if his else ptier), plist[pi] if pi >= 0 else None))
        cid_ = c.get("claim_id")
        if isinstance(cid_, str):
            claim_by_id[cid_] = (t, cf, iid, pi, vb, tier)
            claim_p[cid_] = pi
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

    def rests_on(x):
        """the passage of the first claim the item names as its basis, else of a wording its own reference quotes"""
        for k_ in ("basis_claim_ids", "related_claim_ids", "refuted_by_claim_ids", "corrected_view_claim_ids", "supporting_claim_ids", "central_claim_id", "claim_id"):
            v = x.get(k_)
            for c_ in ([v] if isinstance(v, str) else v if isinstance(v, list) else ()):
                if isinstance(c_, str) and claim_p.get(c_, -1) >= 0:
                    return claim_p[c_]
        if P is not None:
            sref = x.get("source_text_reference")
            if isinstance(sref, str) and len(sref) > 30:
                return passage(locate(P, [sref]))
        return -1

    def at_of(pi):
        return tuple(plist[pi]) if pi >= 0 else None

    # ---- concepts
    local, concepts, seen = {}, [], set()
    clabel, cid_by_label = {}, {}
    chunk_con = defaultdict(list)
    claim_con, defs_of = defaultdict(list), {}
    rows = []
    for c in fam["concept_nodes"]:
        raw = c.get("concept_id")
        label = clean(g(c, "label", "name", "title"), 90)
        if skip(c, "concept_nodes", label):
            continue
        cid = canon_cid(raw, label)
        if not cid:
            st["shape:concept_without_id"] += 1
            continue
        if cid in MERGES:
            cid = MERGES[cid]
            st["concept_mentions_merged"] += 1
        if cid in MERGE_LABEL:
            label = MERGE_LABEL[cid]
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
        cdef = ai(c.get("canonical_definition"), 400)
        desc = cdef or ai(c.get("description"), 400)
        dq = (0 if _CONTEXTUAL.search(desc) else 2) + (1 if cdef else 0)      # 3 = canonical & context-free … 0 = contextual description
        score = cf + 4 * len(defs) + 2 * len(occ) + (10 if cdef else 0)
        ccode = c.get("authority_code") if isinstance(c.get("authority_code"), str) else ""
        theirs = (not his) or bool(_OTHERS.match(ccode))                       # not Śrīla Prabhupāda's words: counted, never ranked as his
        dcl = []
        if not theirs:
            for x in defs:
                if isinstance(x, str) and x in claim_by_id and not _OTHERS.match(claim_by_id[x][5] or ""):
                    cb = claim_by_id[x]
                    dcl.append((cb[0], cb[1], cb[2], at_of(cb[3]), cb[4], cb[5]))
                    if len(dcl) >= 2:
                        break
        auth = 0 if theirs else (AUTH.get(ccode, 0) or KIND_AUTH[kind] - 1)
        rows.append((score, len(rows), cid, label, ctype, "" if theirs else desc, tuple(strs(c.get("aliases"), 60, 6)), tuple(strs(g(c, "sanskrit_labels", "sacred_labels"), 50, 6)),
                     tuple(canon_tags(c.get("domain_tags"), st, 4)), cf, 1 if (defs or cdef) else 0, auth, tuple(dcl), occ, dq, theirs))
    rows.sort(key=lambda r: (-r[0], r[1]))
    for rank, r in enumerate(rows):
        (_, _, cid, label, ctype, desc, aliases, sanskrit, ctags, cf, defined, auth, dcl, occ, dq, theirs) = r
        concepts.append([cid, cut(label, 60), ctype, 1])
        clabel.setdefault(cid, label)
        cid_by_label.setdefault(label, cid)
        out["cm"].append((cid, label, ctype, desc, aliases, sanskrit, ctags, cf, defined, auth, dcl, seg, 1 if rank < 3 else 0, dq, theirs))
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
                c = MERGES.get(c, c) if c else c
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
        if unusable(r):
            st["skip:rejected_node:relationship_records"] += 1
            continue
        ca = local.get(a) or (canon_cid(a) if _KNOWNPFX.match(a) else None)
        cb = local.get(b) or (canon_cid(b) if _KNOWNPFX.match(b) else None)
        ca, cb = MERGES.get(ca, ca), MERGES.get(cb, cb)
        if not ca or not cb or ca == cb:
            continue
        t = re.sub(r"[^A-Z0-9]+", "_", clean(r.get("relationship_type"), 40).upper()).strip("_") or "RELATED_TO"
        out["rel"].append((ca, cb, REL_SYN.get(t, t)))
    st["relationships"] += len(fam["relationship_records"])

    def item_tag(x):
        t = canon_tags(x.get("domain_tags"), st, 1)
        return t[0] if t else first_tag

    def to_cat(name, x, tag, title, text, extra, cids, score, iid, pr, tier, pi, more=0, xids=None):
        """a candidate for a catalogue — only what is presented as Śrīla Prabhupāda's teaching"""
        if not his or _OTHERS.match(tier or ""):
            st["cat_left_out_not_his_words:" + name] += 1
            return
        out["cat"].append((name, tag, title, text, extra, seg, cids, score, iid, pr, tier, at_of(pi), more, xids))

    def names(v, lim, longest, family):
        """persons or places by name: the id of a node gives way to the node's label; a description in brackets after the name
        is dropped; a name is never cut — what is longer than a name is a description and is left out.
        -> (names, the concept id of each where this part's own concept list has exactly this name, else None)"""
        res, ids_ = [], []
        for x_ in strs(v):
            cid_ = None
            if _NODEID.match(x_):
                c_ = local.get(x_) or canon_cid(x_)
                cid_ = MERGES.get(c_, c_) if c_ else None
                nm = clabel.get(cid_) if cid_ else None
                if not nm:
                    st["skip:%s_id_without_label" % family] += 1
                    continue
                st["%s:id_replaced_by_label" % family] += 1
            else:
                nm = x_
                while "(" in nm or "[" in nm:
                    n2 = _PAREN_TAIL.sub("", nm).strip(" ,;:—–-")
                    if n2 == nm or len(n2) < 2:
                        break
                    nm = n2
                if len(nm) > longest or len(nm.split()) > 10 or re.search(r"[!?;:…(\[]", nm) or len(nm) < 2:
                    st["skip:%s_description_left_out" % family] += 1
                    continue
                nm = name_fix(nm, st)
                cid_ = cid_by_label.get(nm)
            if nm not in res:
                res.append(nm)
                ids_.append(cid_)
                if len(res) >= lim:
                    break
        return res, ids_

    # ---- instructions
    instr = []
    for x in fam["instructions"]:
        t = ai(g(x, "instruction", "instruction_text", "text"), 300)
        if not t or skip(x, "instructions", t if len(t) < 60 else ""):
            continue
        cf = conf_of(x)
        ity = clean(x.get("instruction_type"), 40).lower().replace(" ", "_")
        dom = strs(x.get("application_domains"), 32, 4)
        iid, pr, tier = trace(x, tier_of(x), "instruction_id")
        pi = rests_on(x)
        instr.append((t, ity, dom, cf, iid, pr, tier, pi))
        sit = ai(g(x, "applies_to_situation", "conditionality"), 160) if isinstance(g(x, "applies_to_situation", "conditionality"), str) else ""
        # general teachings first; applications next; person-specific directives of the letters (organisational, financial,
        # "other" ...) last
        gen = 0 if ity in GENERAL_INSTR else (-30 if ity.endswith("application") else -120)
        to_cat("instructions", x, first_tag, t, sit if sit != t else "", dom[:3], rel_cids(x.get("related_concept_ids"), 3), cf * 10 + kb + gen, iid, pr, tier, pi)
    instr.sort(key=lambda x: -x[3])

    # ---- process chains
    chains = []
    for x in fam["process_chains"]:
        title = ai(g(x, "title", "label", "name"), 110)
        if skip(x, "process_chains", title):
            continue
        steps_raw = x.get("steps") if isinstance(x.get("steps"), list) else []
        srt = []
        for i, s_ in enumerate(steps_raw):
            if isinstance(s_, dict):
                lab = ai(g(s_, "step_label", "label", "title"), 64).rstrip(":. ")
                des = ai(g(s_, "step_description", "description", "text"), 320)
                if lab and des and not fold(des).startswith(fold(lab)[:40]):
                    txt = lab + ": " + des                       # the catalogue UI splits "Label: description"
                else:
                    txt = des or lab
                sn = s_.get("step_number")
                srt.append((sn if isinstance(sn, (int, float)) and not isinstance(sn, bool) else i + 1, i, txt))
            elif isinstance(s_, str):
                srt.append((i + 1, i, ai(s_, 320)))
        srt.sort()
        steps_all = [t for _, _, t in srt if t]
        steps = steps_all[:10]
        if not title or not steps:
            continue
        cf = conf_of(x)
        pty = clean(x.get("process_type"), 64).lower().replace(" ", "_").rstrip("…")
        iid, pr, tier = trace(x, tier_of(x), "process_chain_id", "chain_id")
        pi = rests_on(x)
        chains.append((title, pty, [step_cut(s, 120) for s in steps], cf, iid, pr, tier, pi, len(steps_all)))
        # catalogue `text` = the type token only when it is a short machine label (the chains page shows it as a chip, anything
        # longer would be rendered as a paragraph)
        pty_cat = pty if (pty and len(pty) <= 48 and len(re.split(r"[\s_-]+", pty)) <= 4 and not re.search(r"[.!?,;:…]", pty)) else ""
        to_cat("chains", x, item_tag(x), title, pty_cat, [step_cut(s, CAT_STEP) for s in steps], rel_cids(x.get("related_concept_ids"), 4), cf * 10 + kb + min(len(steps), 6),
               iid, pr, tier, pi, len(steps_all) - len(steps))
    chains.sort(key=lambda x: -x[3])

    # ---- analogies
    analogies = []
    for x in fam["analogies"]:
        title = ai(g(x, "title_or_label", "title", "label"), 110)
        text = ai(g(x, "analogy_summary", "summary", "description"), CAT_TEXT["analogies"])
        if not title and not text:
            continue
        if skip(x, "analogies", title, text):
            continue
        ill = ai(g(x, "target_domain", "illustrates"), 160)
        cf = conf_of(x)
        iid, pr, tier = trace(x, tier_of(x), "analogy_id")
        pi = rests_on(x)
        analogies.append((title or cut(text, 80), text, ill, cf, iid, pr, tier, pi))
        to_cat("analogies", x, item_tag(x), title or cut(text, 80), text, [ill] if ill else [], rel_cids(x.get("related_concept_ids"), 4) or top_cids[:2], cf * 10 + kb, iid, pr, tier, pi)
    analogies.sort(key=lambda x: -x[3])

    # ---- refuted views
    refuted = []
    for x in fam["refuted_views"]:
        label = ai(g(x, "view_label", "label", "title"), 130)
        text = ai(g(x, "view_summary", "summary"), 320)
        if not label and not text:
            continue
        if skip(x, "refuted_views", label, text):
            continue
        holder = ai(x.get("who_or_what_holds_view"), 80)
        reply = ai(g(x, "refutation_reason", "refutation", "reply"), CAT_TEXT["refuted"])
        cf = conf_of(x)
        iid, pr, tier = trace(x, tier_of(x), "refuted_view_id", "view_id")
        pi = rests_on(x)
        refuted.append((label or cut(text, 90), text, holder, reply, cf, iid, pr, tier, pi))
        # extra = [who holds the view (<= 80 chars), the view in a sentence (> 90 chars, so the UI can tell them apart)]
        note = text if (reply and label and len(text) > 90) else ""
        to_cat("refuted", x, item_tag(x), label or cut(text, 90), reply or text, ([holder] if holder else []) + ([note] if note else []), top_cids[:3], cf * 10 + kb, iid, pr, tier, pi)
    refuted.sort(key=lambda x: -x[4])

    # ---- stories
    stories = []
    for x in fam["stories_or_events"]:
        title = ai(g(x, "title_or_short_label", "title", "label"), 110)
        text = ai(g(x, "story_summary", "summary", "description"), CAT_TEXT["stories"])
        if not title and not text:
            continue
        if skip(x, "stories_or_events", title, text):
            continue
        who, who_ids = names(x.get("characters_or_persons"), 6, 90, "cast")
        where = names(x.get("places"), 4, 60, "place")[0]
        cf = conf_of(x)
        iid, pr, tier = trace(x, tier_of(x), "story_id", "event_id")
        pi = rests_on(x)
        stories.append((title or cut(text, 80), text, who, where, cf, iid, pr, tier, pi))
        to_cat("stories", x, item_tag(x), title or cut(text, 80), text, who[:5], rel_cids(x.get("related_concept_ids"), 4), cf * 10 + kb, iid, pr, tier, pi, 0, tuple(who_ids[:5]))
    stories.sort(key=lambda x: -x[4])

    # ---- scriptural citations
    cites, seen_c = [], set()
    for x in fam["scriptural_source_nodes"]:
        ref = clean(g(x, "source_reference", "citation_marker_text", "normalized_reference_candidate", "source_name"), 80)
        cands = [x.get("canonical_passage_candidate_id"), x.get("normalized_reference_candidate"), x.get("source_reference"), x.get("citation_marker_text")]
        vid, bookish = resolve_verse(cands)
        quote = clean(g(x, "quoted_text_as_appears", "quoted_text_iast", "citation_text_or_pointer"))
        if not ref and not vid:
            continue
        if quote:                                    # "the quotation as it appears": kept only when the part really has these words
            st["cite_quotes"] += 1
            qn = wnorm(quote)
            hit = P.find(qn) if (P is not None and len(qn) >= 8) else None
            if hit is not None:
                st["cite_quotes_verbatim"] += 1
                quote = cut_marked(P.words(hit[0], hit[1], hit[2], False), 160)
            else:
                st["cite_quotes_not_in_the_text"] += 1
                quote = ""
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
    nq_all = 0
    for (chid, summ, qs, ctags, cf, chtype, cpr) in sorted(chunk_rows, key=lambda r: -r[4]):
        first = True
        for qi_, q in enumerate(qs, 1):
            st["questions"] += 1
            k = _NONALNUM.sub("", fold(q))
            if len(k) < 8 or k in qseen:
                continue
            qseen.add(k)
            nq_all += 1
            if len(questions) < 8:
                questions.append(q)
            if first and summ:                     # catalogue: one question per chunk, answered by that chunk's summary
                first = False
                pen = (15 if chtype in LOW_VALUE_CHUNKS else 0) + (40 if _CONTEXTUAL.search(q) else 0) + (10 if len(q) < 25 else 0)
                to_cat("questions", None, (ctags[0] if ctags else first_tag), q, summ, None, chunk_con.get(chid, [])[:3] or top_cids[:2], (cf - pen) * 10,
                       (chid.replace("`", "") + "#q%d" % qi_) if chid else "", cpr, "", -1)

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

    # ---- what the extraction notes about the text itself (review.json): gaps by type, the stage-4 authority code against stage 3's
    for x_ in (d.get("source_gap_report") if isinstance(d.get("source_gap_report"), list) else ()):
        if isinstance(x_, dict):
            gt = re.sub(r"[^a-z0-9]+", "_", clean(x_.get("gap_type"), 60).lower()).strip("_") or "unspecified"
            gp = prio(x_)
            st["gap:%s\t%s\t%s" % (gt, kind, "" if gp is None else gp)] += 1
            st["gaps"] += 1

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
              for pos, q in enumerate(fam["question_nodes"], 1) if not unusable(q)]
        an = [(nid(a.get("answer_id")), nids(a.get("answers_question_ids")), nids(a.get("basis_claim_ids"))) for a in fam["answer_nodes"] if not unusable(a)]
        chcon = {}
        for k_, v_ in chunk_con.items():
            if v_:
                chcon.setdefault(nid(k_), v_)
        clab = [(" " + textkey(c[1]) + " ", c[0]) for c in concepts] if qn else ()       # to find the part's concepts named in a question or its answer
        out["_aq"].append({"seg": seg, "q": qn, "a": an, "cl": cl_x, "ccon": claim_con, "chcon": chcon, "tags": ptags, "clab": clab})
    # the prefix the ids of this part's items share (…_CL_001 → …_): written once per part, the items keep what follows
    ids_ = [c[5] for c in claims if c[5]] or [x[4] for x in instr if x[4]]
    idp = ""
    if ids_:
        idp = os.path.commonprefix(ids_) if len(ids_) > 1 else ids_[0]
        cutp = re.search(r"_(?:CL|CLAIM|INS|IN)_?[0-9A-Za-z]*$", idp)
        idp = idp[:cutp.start() + 1] if cutp else idp[:idp.rfind("_") + 1]
    return {"seg": seg, "tags": ptags, "summary": summaries, "concepts": concepts, "claims": claims, "instr": instr, "chains": chains,
            "analogies": analogies, "refuted": refuted, "stories": stories, "cites": cites, "questions": questions, "flags": flags, "status": status,
            "ps": plist, "idp": idp, "tier": ptier, "nq": nq_all}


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
    raw = stage3_file("l", uid)
    if raw is None:
        return None
    try:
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


_Q_NOTE = re.compile(r"^(.{8,}?)\s*[\[(]([^\[\]()]{3,300})[\])][\s.]*$", re.S)
_TURN_CODE = re.compile(r"\s*\(?\b(?:(?:in|at|of|see|cf\.?|turns?)\s+)*(?:S\d{1,2}[_ ]?)?T\d{2,3}(?:\s*(?:[-–,/&]|and|to)\s*(?:S\d{1,2}[_ ]?)?T\d{2,3})*\b\)?")


def question_wording(text, P, st):
    """-> (question, note, w). w = 2: the question stands in the transcript of its segment in exactly these words (and is given
    as the transcript has it); 1: most of its wording does; 0: the extraction's own summary of what was asked. A remark of the
    extraction in brackets at the end ("(clarified by … in T007)") is not part of the question: it becomes `note`, without
    internal turn codes."""
    q, note = text, ""
    m = _Q_NOTE.match(text)
    if m:
        inner = wnorm(m.group(2))
        if not (P is not None and inner and P.has(inner)):       # words in brackets that the speaker did not say
            q, note = m.group(1).strip(), _WS.sub(" ", _TURN_CODE.sub("", m.group(2))).strip(" ,;:—–-")
            st["asked:note_split_off"] += 1
    if P is None:
        return name_fix(_WS.sub(" ", _TURN_CODE.sub("", q)).strip(), st), name_fix(note, st), 0
    qn = wnorm(q)
    hit = P.find(qn) if len(qn) >= 8 else None
    if hit is not None:
        return P.words(hit[0], hit[1], hit[2], False) or q, name_fix(note, st), 2
    w = 0
    ws = qn.split()
    if len(ws) >= 5:
        grams = [" ".join(ws[i:i + 3]) for i in range(len(ws) - 2)]
        if sum(1 for g_ in grams if P.has(g_)) >= 0.6 * len(grams):
            w = 1
    if _TURN_CODE.search(q):
        st["asked:turn_code_removed"] += 1
        q = _WS.sub(" ", _TURN_CODE.sub("", q)).strip()
    return name_fix(q, st), name_fix(note, st), w


def asked_of_talk(uid, files, st, src=None):
    """The audience's questions of one talk. `files`: what reduce_file kept of each segment file, in segment order; `src`: the
    passages of the talk's transcript by segment.
    -> [(seg, pos, text, type, who, whoSlug, answering claim texts, number of answering claims, concept ids, tags, review,
    wording 0|1|2, note, his own question 0|1)], exact repeats dropped."""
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
            pub = nfc("%s_S%02d_Q%02d" % (uid, seg, pos))            # the id the question is published under

            def listed(what):
                """the reviewed list names this node — and the node still has the text the entry was made for"""
                ev = ASKED_REVIEW[what].get(pub)
                if ev is None:
                    return False
                if wnorm(ev) != wnorm(text):
                    st["asked:reviewed_entry_text_changed"] += 1
                    return False
                return True

            if listed("not_a_question"):                   # the node's own note: a reply of the audience to something he asked
                st["asked:dropped_not_a_question"] += 1
                continue
            own, own_listed = 0, listed("own")
            m_ = re.match(r"[a-z_]+", qtype)              # one polluted value in the data: objection`objection`
            r = {"seg": seg, "pos": pos, "type": (m_.group(0).strip("_") if m_ else "") or "other", "review": review, "flags": []}
            text, r["note"], r["w"] = question_wording(text, (src or {}).get(seg), st)
            if not text:
                st["asked:dropped_no_text"] += 1
                continue
            r["flags"].append("wording_%d" % r["w"])
            r["text"] = (cut_marked if r["w"] == 2 else cut)(text, ASKED_Q_LEN)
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
                        if tr[5] and not tr[2]:
                            # The pointer names a turn of Śrīla Prabhupāda and the wording stands in it. He often repeats a
                            # question before he answers it: where exactly one other speaker's turn of the segment has the
                            # wording too (and it is long enough to be told apart), that speaker asked. Where no other
                            # speaker has it, the question MAY be his own — but the transcripts often put a devotee's or a
                            # guest's words inside a turn labelled with his name ("Should I go on, Śrīla Prabhupāda?"), so
                            # this is only counted: `own` is set by the reviewed list alone (scripts/overrides/asked.json).
                            others = [x for x in trs if x is not tr and x[2] and has(x)]
                            if len(others) == 1 and len(k) >= 20:
                                tr = others[0]
                                r["flags"].append("turn_corrected_from_lecturer")
                            elif not others:
                                r["flags"].append("wording_only_in_his_turn")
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
            if own_listed:                               # the node's own note says that he asked it (read by a person)
                r["flags"].append("own_by_review")
                own, who = 1, ""
            if own:
                r["flags"].append("own_question")
            r["own"] = own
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
        res.append((r["seg"], r["pos"], r["text"], r["type"], r["who"], slug, tuple(r["a"][:ASKED_LEVELS[0][0]]), len(r["a"]), tuple(r["cids"]), tuple(r["tags"]), r["review"],
                    r["w"], cut(r["note"], 200), r["own"]))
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
    idp, src_ps = p["idp"], p["ps"]
    ps, used = [], {}

    def tr(o, x, k, vb=0):
        """what a reviewer needs of an item: its id in the source (without the part's prefix), the review priority the
        extraction gave it, its tier where that is not the part's, and the passage of the text it rests on"""
        iid, pr, tier, pi = x[k], x[k + 1], x[k + 2], x[k + 3]
        if iid:
            o["id"] = iid[len(idp):] if (idp and iid.startswith(idp) and len(iid) > len(idp)) else "=" + iid
        if pr is not None:
            o["pr"] = pr
        if tier:
            o["tier"] = tier
        if pi >= 0:
            j = used.get(pi)
            if j is None:
                j = used[pi] = len(ps)
                ps.append(src_ps[pi])
            o["p"] = j
        if vb:
            o["vb"] = 1
        return o

    def chain(c):
        o = {"title": cut(c[0], 90), "type": c[1], "steps": [step_cut(s, lst) for s in c[2][:nst]]}
        if c[8] > len(o["steps"]):
            o["more"] = c[8] - len(o["steps"])
        return tr(o, c, 4)

    o = {
        "seg": p["seg"], "tags": p["tags"][:6 if li < 12 else 4],
        "summary": [cut(s, lsum) for s in p["summary"][:nsum]],
        "concepts": p["concepts"][:ncon],
        "claims": [tr({"t": (cut_marked if c[9] else cut)(c[0], lcl), "type": c[1], "ev": c[2], "conf": c[3], "review": c[4]}, c, 5, c[9]) for c in p["claims"][:ncl]],
        "instr": [tr({"t": cut(i[0], lin), "type": i[1], "dom": i[2][:3]}, i, 4) for i in p["instr"][:nin]],
        "chains": [chain(c) for c in p["chains"][:nch]],
        "analogies": [tr({"title": cut(a[0], 90), "text": cut(a[1], lan), "illustrates": cut(a[2], 90)}, a, 4) for a in p["analogies"][:nan]],
        "refuted": [tr({"label": cut(r[0], 100), "text": "" if (deep and r[3]) else cut(r[1], lrf), "holder": cut(r[2], 70),
                        "reply": cut(r[3], lrf + 30 if deep else lrf)}, r, 5) for r in p["refuted"][:nrf]],
        "stories": [tr({"title": cut(s[0], 90), "text": cut(s[1], lsto), "who": s[2][:5 if lsto else 3], "where": s[3][:3 if lsto else 2]}, s, 5) for s in p["stories"][:nsto]],
        "cites": [{"ref": c[0], "id": c[1], "quote": cut_marked(c[2], lqu)} for c in p["cites"][:nci]],
        "questions": p["questions"][:nq], "flags": [cut(f, 70) for f in p["flags"][:nfl]], "status": p["status"],
    }
    more = {}
    for k, total in (("summary", len(p["summary"])), ("concepts", len(p["concepts"])), ("claims", len(p["claims"])), ("instr", len(p["instr"])),
                     ("chains", len(p["chains"])), ("analogies", len(p["analogies"])), ("refuted", len(p["refuted"])), ("stories", len(p["stories"])),
                     ("cites", len(p["cites"])), ("questions", p["nq"]), ("flags", len(p["flags"]))):
        if total > len(o[k]):
            more[k] = total - len(o[k])
    if more:
        o["more"] = more               # what the extraction holds of each family beyond what is shown here
    if idp:
        o["idp"] = idp
    if p["tier"]:
        o["tier"] = p["tier"]
    if ps:
        o["ps"] = ps
    return o


def fit(p, budget, first=0):
    """-> (the part as JSON at the first level that fits, the level, what the part holds beyond what is shown)"""
    for li in range(first, len(LEVELS)):
        o = shape(p, LEVELS[li], li)
        s = dumps(o)
        if len(s.encode("utf-8")) <= budget:
            return s, li, o.get("more") or {}
    return s, len(LEVELS) - 1, o.get("more") or {}


def process_unit(task):
    kind, uid, files = task
    out = {"k": kind, "u": uid, "cm": [], "rel": [], "co": [], "cat": [], "st": Counter(), "dom": [], "status": [], "unres": [], "bad": [], "n": 0, "bytes": 0,
           "asked": [], "_aq": [], "auth": [], "p0": []}
    st = out["st"]
    # ---- the stage-3 text of the unit, and whose words it is
    try:
        src, code3, author3 = source_passages(kind, uid, st)
    except Exception as e:
        src, code3, author3 = {}, None, None
        out["bad"].append(uid + " (stage-3 text): " + type(e).__name__ + " " + str(e)[:80])
    if not src:
        st["trace:units_without_stage3_text"] += 1
    ov = AUTHORSHIP.get(uid) if kind == "b" else None
    by = byn = ""
    tier = code3 or ""
    if ov:
        tier, by, byn = str(ov.get("tier") or ""), str(ov.get("author") or ""), str(ov.get("note") or "")
        out["auth"].append(("listed", uid, code3, tier))
    elif tier and not tier.startswith("P0"):
        by = clean(author3, 120)                    # the file itself names another author (the disciples' translation of SB 10.13.35–12)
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
        sr = d.get("source_record") if isinstance(d.get("source_record"), dict) else {}
        code4 = sr.get("authority_code") if isinstance(sr.get("authority_code"), str) else None
        ptier = tier or code4 or ""
        his = (not ov) and (not ptier or ptier.startswith("P0"))
        if code3 and code4 and code3 != code4:
            st["authority:stage4_differs:%s\t%s\t%s" % (kind, code3, code4)] += 1
            if not (code3.startswith("P0") and code4.startswith("P0")) and len(out["auth"]) < 40:
                out["auth"].append(("differs", uid, code3, code4))
        if not his:
            st["parts_not_his_words:" + kind] += 1
        try:
            p_ = reduce_file(kind, uid, seg, d, out, src.get(seg), ptier, his)
            if tier:
                p_["tier"] = ""                     # the unit's tier, written once in the head of the file
            parts.append(p_)
        except Exception as e:  # never crash on one bad file
            st["skip:reduce_error"] += 1
            out["bad"].append(os.path.basename(path) + ": " + type(e).__name__ + " " + str(e)[:80])
        del d
    st["held:%s:claims" % kind] += sum(len(p_["claims"]) for p_ in parts)
    aq = out.pop("_aq")
    if not parts:
        st["skip:unit_without_usable_parts"] += 1
        return out
    if aq:
        try:
            out["asked"] = asked_of_talk(uid, aq, st, src)
        except Exception as e:                    # the unit file must not be lost over the asked family
            st["skip:asked_error"] += 1
            out["bad"].append(uid + " (asked): " + type(e).__name__ + " " + str(e)[:80])
    del aq
    head = '{"id":%s,"kind":"%s"' % (json.dumps(uid, ensure_ascii=False), kind)
    if tier:
        head += ',"tier":%s' % json.dumps(tier, ensure_ascii=False)
    if by:
        head += ',"by":%s' % json.dumps(by, ensure_ascii=False)
    if byn:
        head += ',"byNote":%s' % json.dumps(byn, ensure_ascii=False)
    over = len(head.encode("utf-8")) + 12
    strs_ = []
    if kind in ("v", "t") and len(parts) == 1:
        # one 4 KB block when the part fits it whole; else as many blocks as the collection allows, filled as richly as they take
        # the part whole (level 0) in as few 4 KB blocks as it needs, up to what the collection allows; only a part that is
        # larger still is trimmed, into the largest file allowed
        o0 = shape(parts[0], LEVELS[0], 0)
        s, li, more = dumps(o0), 0, o0.get("more") or {}
        if len(s.encode("utf-8")) > UNIT_BLOCKS.get(kind, 1) * BLOCK - over - 40:
            s, li, more = fit(parts[0], UNIT_BLOCKS.get(kind, 1) * BLOCK - over - 40, 1)
        st["fit_level:%s:%02d" % (kind, li)] += 1
        for k_, v_ in more.items():
            st["more:%s:%s" % (kind, k_)] += v_
        strs_.append(s)
    else:
        budget = PART_BUDGET.get(kind, 2300)
        for p in parts:
            s, li, more = fit(p, budget)
            st["fit_level:%s:%02d" % (kind, li)] += 1
            for k_, v_ in more.items():
                st["more:%s:%s" % (kind, k_)] += v_
            strs_.append(s)
    body = head + ',"parts":[%s]}' % ",".join(strs_)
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

    # every folder of the mirror must have a reader: one that has none is a collection the knowledge layer would silently lack
    not_read = []
    for name in sorted(os.listdir(src)) if os.path.isdir(src) else []:
        p_ = os.path.join(src, name)
        if os.path.isdir(p_) and name not in READERS:
            n_ = sum(1 for _dp, _ds, fs_ in os.walk(p_) for f_ in fs_ if f_.endswith(".json"))
            not_read.append({"folder": name, "files": n_, "known": KNOWN_UNREAD.get(name)})
    rep["folders_read"] = [name for name in READERS if os.path.isdir(os.path.join(src, name))]
    rep["folders_not_read"] = not_read
    for x_ in not_read:
        print("%s stage-4 folder NOT READ: %s (%d files)%s" % ("note:" if x_["known"] else "WARNING", x_["folder"], x_["files"],
                                                             " — " + x_["known"] if x_["known"] else " — the knowledge layer lacks this collection until build_kg.py has a reader for it"), flush=True)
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
        if slug not in names or not os.path.isfile(os.path.join(index_dir, "people", slug + ".json")):
            continue                                    # a person link only to a person the index lists and has a page for;
                                                        # any other speaker keeps the name as plain text (whoSlug null)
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
        self.claims = None       # source kind -> [(not central, -confidence, stable hash of the source id, text, unit, part, confidence, id, passage, verbatim, tier)]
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
        self.spell = defaultdict(Counter)      # name key -> spelling -> mentions in the whole corpus (one spelling per name: see finish)
        self.auth_notes = []                   # authorship: units of the reviewed list, stage-4 codes that contradict stage 3
        self.p0 = []                           # the statements the extraction itself marked P0_CRITICAL for review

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


def label_key(s):
    return _NONALNUM.sub(" ", fold(s)).strip()


def apply_mention(A, i, m, kind, uid, year, book):
    (cid, label, ctype, desc, aliases, sanskrit, ctags, cf, defined, auth, dcl, seg, central, dq, theirs) = m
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
    if theirs:
        return                    # counted as a mention; a text by another author gives no statement, description or source
    if dcl:
        D = R.claims
        if D is None:
            D = R.claims = {}
        L = D.get(kind)
        if L is None:
            L = D[kind] = []
        for (t, ccf, iid, at, vb, tier) in dcl:
            # ranked by what the extraction says of the statement, never by its wording: central to its part, then
            # confidence, then a stable hash of where it comes from
            tie = zlib.crc32(("%s|%s|%s" % (uid, seg, iid or t[:48])).encode("utf-8"))
            L.append((1 - central, -ccf, tie, t, uid, seg, ccf, iid, at, vb, tier))
        if len(L) > 70:
            L.sort(key=lambda x: x[:3])
            del L[36:]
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
    if r.get("auth"):
        A.auth_notes.extend(r["auth"])
    for x in r.get("p0") or ():
        A.p0.append((kind, uid) + tuple(x))
    for m in r["cm"]:
        i = A.ci(m[0])
        A.n[i] += 1
        A.spell[label_key(m[1])][m[1]] += 1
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
    for (name, tag, title, text, extra, seg, cids, sc, iid, pr, tier, at, more, xids) in r["cat"]:
        A.cat_seen[name] += 1
        A.cat_kind[name][kind] += 1
        tb = zlib.crc32((uid + "|" + title).encode("utf-8"))
        item = (sc, tb, tag, title, text, extra, kind, uid, seg, cids, d, iid, pr, tier, at, more, xids)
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


REPORT_OF_THE_RUN = ("generatedAt", "runtime_seconds", "output", "budget", "fingerprint", "gone")   # time of the run, sizes measured from the
                                                                                                # files, what this run found against the previous build


def fingerprint(out_dir, rep):
    """SHA-256 over every file written (its path and its bytes; SOURCE.json and manifest.json without their time stamp) and over
    the build report without the time of the run and the sizes measured from the files. Equal fingerprints = the same digest."""
    import hashlib
    h = hashlib.sha256()
    for dp, dns, fs in os.walk(out_dir):
        dns.sort()
        for f in sorted(fs):
            p = os.path.join(dp, f)
            rel = os.path.relpath(p, out_dir).replace(os.sep, "/")
            if rel == "build_report.json":
                continue
            if rel in ("SOURCE.json", "manifest.json"):
                j = load_json(p, {})
                if isinstance(j, dict):
                    j.pop("generatedAt", None)
                data = json.dumps(j, ensure_ascii=False, sort_keys=True).encode("utf-8")
            else:
                with open(p, "rb") as fh:
                    data = fh.read()
            h.update(rel.encode("utf-8") + b"\0" + hashlib.sha256(data).digest())
    h.update(json.dumps({k: v for k, v in rep.items() if k not in REPORT_OF_THE_RUN}, ensure_ascii=False, sort_keys=True, default=str).encode("utf-8"))
    return h.hexdigest()


GONE_ABOUT = ("Ids an earlier build of the knowledge digest published and a later one does not — concept records, source units and the "
              "questions put to Śrīla Prabhupāda — so that a saved item or an old link can say what became of it. ids: kind (concept, "
              "v verse, l talk, t letter, b book chapter, question), label (concepts only, as last built), unit (questions: the talk), "
              "gone (the day of the build that no longer had it), replacedBy (the id that took its place: an approved merge, or a "
              "renaming the sync recorded; null when none is known). Kept from build to build; an id that comes back leaves the list. "
              "reassigned: ids the sync recorded as now standing for something else (since: the day of that sync; heldBefore: the id "
              "whose content it now holds, or null) that the digest still publishes — a saved entry with such an id may now show "
              "another item.")


def built_ids(d):
    """the ids a digest folder publishes: concept id -> label, unit id -> kind, question id -> talk, catalogue entry ids"""
    concepts, units, questions, entries = {}, {}, {}, set()
    sd = os.path.join(d, "concepts", "shard")
    for f in sorted(os.listdir(sd)) if os.path.isdir(sd) else []:
        j = load_json(os.path.join(sd, f), {})
        for k, v in (j.items() if isinstance(j, dict) else ()):
            concepts[k] = v.get("label") if isinstance(v, dict) else None
    for k in "vltb":
        ud = os.path.join(d, "unit", k)
        for f in sorted(os.listdir(ud)) if os.path.isdir(ud) else []:
            if f.endswith(".json"):
                units[f[:-5]] = k
    a = load_json(os.path.join(d, "asked", "all.json"), {})
    for r in (a.get("rows") or []) if isinstance(a, dict) else []:
        if isinstance(r, list) and len(r) > 3 and isinstance(r[0], str):
            questions[r[0]] = r[3]
    cd = os.path.join(d, "catalog")
    for name in sorted(os.listdir(cd)) if os.path.isdir(cd) else []:
        for f in sorted(os.listdir(os.path.join(cd, name))) if os.path.isdir(os.path.join(cd, name)) else []:
            if f.endswith(".json") and f != "index.json":
                j = load_json(os.path.join(cd, name, f), [])
                for it in (j.get("items", []) if isinstance(j, dict) else j) or []:
                    if isinstance(it, dict) and isinstance(it.get("id"), str):
                        entries.add(it["id"])
    return concepts, units, questions, entries


def sync_id_changes(index_dir, since):
    """the sync's records of ids inside changed stage 4 files (changelog_stage4.json -> detail files), for syncs after `since`:
    renamed {old id: new id (the most frequent)}, reassigned {id: (day, heldBefore)}"""
    log = load_json(os.path.join(index_dir, "changelog_stage4.json"), [])
    ren, rea = defaultdict(Counter), {}
    for e in sorted((x for x in log if isinstance(x, dict)), key=lambda x: str(x.get("syncedAt") or "")) if isinstance(log, list) else []:
        if not e.get("detail") or str(e.get("syncedAt") or "") <= since:
            continue
        det = load_json(os.path.join(index_dir, str(e["detail"])), {})
        files = ((det.get("ids") or {}).get("files") or {}) if isinstance(det, dict) else {}
        for rel in sorted(files):
            for kp, d in sorted((files[rel] or {}).items()):
                if not isinstance(d, dict):
                    continue
                for r in d.get("renamedIds") or []:
                    if isinstance(r, dict) and isinstance(r.get("from"), str) and isinstance(r.get("to"), str):
                        ren[r["from"]][r["to"]] += 1
                for r in d.get("reassignedIds") or []:
                    if isinstance(r, dict) and isinstance(r.get("id"), str):
                        rea[r["id"]] = (str(e["syncedAt"])[:10], r.get("heldBefore") if isinstance(r.get("heldBefore"), str) else None)
    return {k: sorted(c.items(), key=lambda t: (-t[1], t[0]))[0][0] for k, c in ren.items()}, rea


def write_gone(out_dir, final_dir, index_dir, limit, rep):
    """gone.json (A10e-04): what became of the ids the previous build published and this one does not (see GONE_ABOUT). Compared
    only with a previous build of the same scope (a --limit test is not compared with a full digest); the list of earlier builds is
    always kept. Never fails the build: a problem is counted in the report."""
    prev_rep = load_json(os.path.join(final_dir, "build_report.json"), {}) if os.path.isdir(final_dir) else {}
    prev_rep = prev_rep if isinstance(prev_rep, dict) else {}
    old = load_json(os.path.join(final_dir, "gone.json"), {}) if os.path.isdir(final_dir) else {}
    old = old if isinstance(old, dict) else {}
    gone = {k: v for k, v in (old.get("ids") or {}).items() if isinstance(v, dict)}
    reassigned = {k: v for k, v in (old.get("reassigned") or {}).items() if isinstance(v, dict)}
    st = {"compared": False, "new": 0, "withSuccessor": 0, "cameBack": 0}
    try:
        if prev_rep and int(prev_rep.get("limit") or 0) == int(limit or 0):
            pc, pu, pq, _pe = built_ids(final_dir)
            nc, nu, nq, ne = built_ids(out_dir)
            day = str(rep.get("generatedAt") or time.strftime("%Y-%m-%d", time.gmtime()))[:10]
            renamed, rea = sync_id_changes(index_dir, str(prev_rep.get("generatedAt") or ""))

            def successor(i):
                j, seen = MERGES.get(i) or renamed.get(i), set()
                while j and j not in nc and j not in seen:
                    seen.add(j)
                    j = MERGES.get(j) or renamed.get(j)
                return j if j in nc else None
            for i in sorted(set(pc) - set(nc)):
                gone[i] = {"kind": "concept", "label": pc[i], "gone": day, "replacedBy": successor(i)}
            for i in sorted(set(pu) - set(nu)):
                gone[i] = {"kind": pu[i], "gone": day, "replacedBy": None}
            for i in sorted(set(pq) - set(nq)):
                gone[i] = {"kind": "question", "unit": pq[i], "gone": day, "replacedBy": None}
            st["new"] = len(set(pc) - set(nc)) + len(set(pu) - set(nu)) + len(set(pq) - set(nq))
            back = [i for i in gone if i in nc or i in nu or i in nq]
            for i in back:
                del gone[i]
            st["cameBack"] = len(back)
            built = set(nc) | ne | {e.split("#", 1)[0] for e in ne}
            for i, (since, held) in sorted(rea.items()):
                if i in built:
                    reassigned[i] = {"since": since, "heldBefore": held}
            st["compared"] = True
    except Exception as e:                                 # never fatal: the list of earlier builds is kept as it was
        st["error"] = "%s: %s" % (type(e).__name__, e)
    st["withSuccessor"] = sum(1 for v in gone.values() if v.get("replacedBy"))
    write(os.path.join(out_dir, "gone.json"), {"about": GONE_ABOUT, "ids": dict(sorted(gone.items())), "reassigned": dict(sorted(reassigned.items()))})
    st.update(ids=len(gone), reassigned=len(reassigned))
    return st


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


_DEVA = re.compile(r"[\u0900-\u097F]")
_CONS = "bcdfghjklmnpqrstvxyz"


def spell_key(s):
    """the spelling key of the concept search on the pages (src/features/kg/atlas/search.ts: spellKey(plainKey(s))): sh→s,
    ch→c, w→v, ee→i, oo→u, aa→a, ri between consonants→r, a final a dropped"""
    p = _NONALNUM.sub(" ", fold(s)).strip()
    for a, b in (("sh", "s"), ("ch", "c"), ("w", "v"), ("ee", "i"), ("oo", "u"), ("aa", "a")):
        p = p.replace(a, b)
    p = re.sub("([%s])ri(?=[%s])" % (_CONS, _CONS), r"\1r", p)
    p = re.sub("(^| )ri(?=[%s])" % _CONS, r"\1r", p)
    return re.sub(r"([a-z]{2}[^aeiou ])a(?= |$)", r"\1", p)


def other_names(label, names):
    """the names a concept is also known by, for the search box: aliases and Sanskrit labels in order of use, without
    Devanagari (the pages read it as IAST), without names of fewer than three letters and without names the search finds
    already (same spelling key as the label, the label without its gloss in brackets, or the gloss) -> "a|b|c" or """""
    gloss = re.search(r"\(([^()]*)\)\s*$", label)
    bare = re.sub(r"\s*\([^()]*\)\s*$", "", label)
    seen = {spell_key(label), spell_key(bare)} | ({spell_key(gloss.group(1))} if gloss else set())
    out = []
    for nm in names:
        if not isinstance(nm, str) or _DEVA.search(nm) or "|" in nm:
            continue
        nm = " ".join(nm.split())
        k = spell_key(nm)
        if len(k.replace(" ", "")) < 3 or k in seen:
            continue
        seen.add(k)
        out.append(nm)
        if len(out) >= SEARCH_ALT_MAX:
            break
    return "|".join(out)


def sample_idx(n, k=12):
    """k entries spread evenly over a list of n (all of them when there are no more than k)"""
    return list(range(n)) if n <= k else [i * n // k for i in range(k)]


def cat_year(d):
    y = d[:4] if isinstance(d, str) else ""
    return y if (len(y) == 4 and y.isdigit() and y.isascii() and y != "0000") else ""


def write_catalog(out_dir, name, items, tag_of, extracted):
    """items: (shard slug, item already serialised as compact JSON, kind of its source, year of its date or ""), best first.
    Shards by domain slug, split above 4 MB. index.json says what a first screen needs without reading a shard: the entries
    by kind of source and by year, and — for the questions — twelve entries of every shard as they stand in its file.
    -> (n items, bytes, disk, n shards)"""
    by = defaultdict(list)
    kinds, years = Counter(), Counter()
    for sk, it, kd, yr in items:
        by[sk].append(it)
        kinds[kd] += 1
        if yr:
            years[yr] += 1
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
            row = {"key": key, "label": lab if pi == 0 else "%s (%d)" % (lab, pi + 1), "n": len(chunk)}
            if name == "questions":
                row["sample"] = [json.loads(chunk[j]) for j in sample_idx(len(chunk))]
            shards_out.append(row)
    n = sum(s_["n"] for s_ in shards_out)
    b = write(os.path.join(cdir, "index.json"), {"total": n, "extracted": extracted, "kinds": {k: kinds.get(k, 0) for k in ("v", "l", "t", "b")},
                                                 "years": dict(sorted(years.items())), "shards": shards_out})
    return n, total_bytes + b, total_disk + disk(b), len(shards_out)


def trim_catalogs(out_dir, factor):
    """post-hoc safety valve: keep the best `factor` share of every catalogue shard (items are stored best first)"""
    for name in CAT_SHARE:
        cdir = os.path.join(out_dir, "catalog", name)
        idx = load_json(os.path.join(cdir, "index.json"))
        if not idx:
            continue
        kinds, years = Counter(), Counter()
        for sh in idx["shards"]:
            p = os.path.join(cdir, sh["key"] + ".json")
            items = load_json(p, [])
            items = items[:max(1, int(len(items) * factor))]
            write(p, items)
            sh["n"] = len(items)
            if "sample" in sh:
                sh["sample"] = [items[j] for j in sample_idx(len(items))]
            for it in items:
                kinds[it["src"][0]] += 1
                y = cat_year(it.get("d"))
                if y:
                    years[y] += 1
        idx["total"] = sum(sh["n"] for sh in idx["shards"])
        idx["kinds"] = {k: kinds.get(k, 0) for k in ("v", "l", "t", "b")}
        idx["years"] = dict(sorted(years.items()))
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
        for (_, y, d, dp, (uid, seg, pos, text, qtype, who, slug, a, na, cids, tags, review, wording, note, own)) in recs:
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
            it["w"] = wording
            if note:
                it["note"] = note
            if own:
                it["own"] = True
                stat["own"] += 1
            stat["wording_%d" % wording] += 1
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
        types = [t for t, _ in sorted(by_type.items(), key=lambda kv: (-kv[1], kv[0]))]
        yix = {t: x for x, t in enumerate(types)}
        spell, per_person = defaultdict(Counter), Counter()        # person slug -> spelling of the name -> how often; questions per person
        for x in items:
            if x[4]["whoSlug"]:
                spell[x[4]["whoSlug"]][x[4]["who"]] += 1
                per_person[x[4]["whoSlug"]] += 1
        people, pix = [], {}
        files, rows, shard_rows = {}, [], []
        for (sid, idx) in shards:
            files[sid + ".json"] = b"[" + b",".join(items[x][3] for x in idx) + b"]"
            dates = [items[x][2] for x in idx if items[x][2]]
            first = items[idx[0]][4]
            shard_rows.append({"id": sid, "year": first["y"], "n": len(idx), "from": min(dates) if dates else None, "to": max(dates) if dates else None})
            for x in idx:
                it = items[x][4]
                slug = it["whoSlug"]
                if slug and slug not in pix:
                    pix[slug] = len(people)
                    people.append([slug, max(spell[slug].items(), key=lambda kv: kv[1])[0]])     # the spelling seen most often; ties: the first seen
                # who asked: >= 0 a person with a page · -1 a label without a page · -2 no asker recorded · -3 Śrīla Prabhupāda's own question
                wi = pix[slug] if slug else (-3 if it.get("own") else -1 if it["who"] else -2)
                rows.append([it["id"], it["q"], it["y"], it["talk"], sid, 1 if it["a"] else 0, cix[it["cat"]], [tix[t] for t in it["tags"]],
                             yix[it["type"]], wi, it["w"]])
        n_ans = sum(ans_year.values())
        order = sorted(by_year, key=lambda k: (k == "undated", k))
        index = {
            "total": n, "answered": n_ans, "unanswered": n - n_ans, "named": stat["named"], "withPerson": stat["with_person"], "talks": len(talks),
            "byYear": {k: by_year[k] for k in order}, "answeredByYear": {k: ans_year.get(k, 0) for k in order},
            "byCat": {c: by_cat[c] for c in cats}, "byType": dict(sorted(by_type.items(), key=lambda kv: (-kv[1], kv[0]))),
            "byTag": [[t, by_tag[t]] for t in tags],
            "wording": [stat["wording_0"], stat["wording_1"], stat["wording_2"]],
            "own": stat["own"],
            "people": dict(sorted(per_person.items(), key=lambda kv: (-kv[1], kv[0]))),
            "shards": shard_rows,
            "caps": {"q": ASKED_Q_LEN, "a": ncap, "aLen": alen, "concepts": ASKED_NCON, "tags": ASKED_NTAG},
            "notice": NOTICE,
        }
        files["all.json"] = dumps({"tags": tags, "cats": cats, "types": types, "people": people, "rows": rows}).encode("utf-8")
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
        "dropped": {"without_text": drop["dropped_no_text"], "exact_repeat_in_talk": drop["dropped_repeat"],
                    "not_a_question_by_the_reviewed_list": st["asked:dropped_not_a_question"]},
        "answered": n_ans,
        "no_resolvable_answer": dict(una, total=n - n_ans, of_which_with_cross_segment_candidates=st["asked:unanswered_but_cross_segment_candidates"]),
        "pointers": {k: st["asked:" + k] for k in ("answer_pointer_unresolved", "claim_pointer_unresolved", "answer_by_reverse_pointer_only", "answer_in_other_segment")},
        "answers_capped": stat["answers_capped"], "question_text_cut": st["asked:text_cut"],
        "asker": dict({"named": stat["named"], "with_person_page": stat["with_person"]},
                      **{k: st["asked:" + k] for k in ("turn_text_verbatim", "turn_text_paraphrased", "turn_corrected_by_text", "turn_corrected_from_lecturer",
                                                       "turn_not_in_transcript", "turn_id_unparsable", "no_turn_id", "turn_is_lecturer", "turn_without_speaker",
                                                       "speaker_label_not_usable", "own_question", "own_by_review", "wording_only_in_his_turn")}),
        "people_with_questions": len(per_person),
        "talks_without_transcript_turns": st["asked:talks_without_transcript_turns"],
        "no_date": stat["no_date"], "partial_date": stat["partial_date"], "talk_not_in_index": stat["talk_not_in_index"],
        "in_duplicate_recordings": stat["in_duplicate_recordings"], "without_concepts": stat["without_concepts"], "without_tags": stat["without_tags"],
        "tags_from_part": st["asked:tags_from_part"],
        "wording": {"in_the_words_of_the_transcript": stat["wording_2"], "mostly": stat["wording_1"], "summary": stat["wording_0"],
                    "notes_split_off": st["asked:note_split_off"], "turn_codes_removed": st["asked:turn_code_removed"]},
        "flagged_for_review": stat["review"], "talks": len(talks), "by_year": index["byYear"], "unnamed_by_year": {k: unnamed.get(k, 0) for k in order},
        "level": lv, "levels": [list(x) for x in ASKED_LEVELS], "caps": index["caps"], "shard_target_bytes": ASKED_SHARD,
        "shards": [[sid, len(idx), len(files[sid + ".json"])] for (sid, idx) in shards],
        "all_bytes": len(files["all.json"]), "bytes": sum(len(b) for b in files.values()), "used": used, "errors": st["skip:asked_error"],
    }


def elect_label(labels, spell, st):
    """The name of a concept among the spellings it was mentioned under. The name is the most used one (case, diacritics and
    punctuation ignored); its spelling is chosen so that one name has one spelling in the whole digest: with diacritics where
    this concept's own mentions have them; where they have none, with the diacritics most of the corpus writes for the name
    (at least 60 % of its mentions) — otherwise as the mentions have it; the letter case most of the corpus uses; a capital
    first letter. A legal or place name written without diacritics (ISKCON's full name, New Vrindaban) has no such
    spelling in the corpus and stays as it is."""
    groups = defaultdict(Counter)
    for lab, n in labels.items():
        groups[label_key(lab)][lab] += n
    key, own = max(groups.items(), key=lambda kv: (sum(kv[1].values()), -len(kv[0]), kv[0]))
    G = spell.get(key) or own
    dia = lambda s: s != deaccent(s)
    cand = {s: n for s, n in own.items() if dia(s)}
    if not cand:
        gd = {s: n for s, n in G.items() if dia(s)}
        if gd and sum(gd.values()) >= 0.6 * sum(G.values()):
            cand = gd
            st["label:diacritics_from_corpus"] += 1
        else:
            cand = own
    best = max(cand.items(), key=lambda kv: (kv[1], G.get(kv[0], 0), kv[0]))[0]
    low = best.lower()
    case = [(n, s[:1].isupper(), s) for s, n in G.items() if s.lower() == low]
    lab = max(case)[2] if case else best
    if lab != max(labels.items(), key=lambda kv: (kv[1], -len(kv[0]), kv[0]))[0]:
        st["label:spelling_changed"] += 1
    if lab[:1].islower():
        lab = lab[:1].upper() + lab[1:]
        st["label:capitalised"] += 1
    return lab


def mark_chips(out_dir, solo):
    """Second pass over the unit files: a concept chip was written as [id, label, type, 1]; where the concept is named only
    once in the whole extraction and so has no record, the 1 becomes 0 (same length: the size accounting stays true).
    -> (files changed, chips marked 0)"""
    nfiles = nchips = 0
    for (kind, uid), cids in sorted(solo.items()):
        path = os.path.join(out_dir, "unit", kind, uid + ".json")
        try:
            with open(path, "rb") as f:
                raw = f.read()
            u = json.loads(raw)
        except Exception:
            continue
        cset, hit = set(cids), 0
        for p in u.get("parts") or []:
            for c in p.get("concepts") or []:
                if len(c) > 3 and c[0] in cset and c[3] == 1:
                    c[3] = 0
                    hit += 1
        if hit:
            data = dumps(u).encode("utf-8")
            if len(data) != len(raw):
                print("  WARNING mark_chips: %s/%s changes length (%d -> %d)" % (kind, uid, len(raw), len(data)), flush=True)
            with open(path, "wb") as f:
                f.write(data)
            nfiles += 1
            nchips += hit
    return nfiles, nchips


def finish(A, meta, out_dir, rep, t0, limits, mode):
    N = len(A.cids)
    nn = A.n
    st = A.st
    keep = [A.full[i] is not None and nn[i] >= 2 for i in range(N)]
    label = [""] * N
    ctype = ["other"] * N
    for i in range(N):
        R = A.full[i]
        if R is not None:
            label[i] = elect_label(R.labels, A.spell, st) if R.labels else ""
            ctype[i] = max(R.types.items(), key=lambda kv: (kv[1], kv[0]))[0] if R.types else "other"
            if not label[i]:
                label[i] = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", A.cids[i].split("_", 1)[-1])
    # ---- chips whose concept has no record (named once in the whole extraction): marked in the unit files
    solo = defaultdict(list)
    for i, f in enumerate(A.first):
        if f is not None and not keep[i]:
            solo[(f[1], f[2])].append(A.cids[i])
    rep["chips"] = dict(zip(("unit_files_changed", "chips_without_record"), mark_chips(out_dir, solo)))
    rep["chips"]["concepts_named_once"] = sum(len(v) for v in solo.values())
    solo = None
    A.first = None
    A.spell = None
    # ---- the same name under several ids (ids are merged only by a reviewed decision): every record names the others
    by_name = defaultdict(list)
    for i in range(N):
        if keep[i]:
            by_name[label_key(label[i])].append(i)
    same_of = {}
    for k_, lst in by_name.items():
        if k_ and len(lst) > 1:
            lst.sort(key=lambda i: (-nn[i], A.cids[i]))
            for i in lst:
                same_of[i] = [[A.cids[j], nn[j]] for j in lst if j != i][:8]
    rep["same_name"] = {"names": sum(1 for l_ in by_name.values() if len(l_) > 1), "records": len(same_of)}
    by_name = None
    print("  labels elected; %d chips without a record marked in %d unit files; %d records share their name with another  (%.0fs)" % (
        rep["chips"]["chips_without_record"], rep["chips"]["unit_files_changed"], len(same_of), time.time() - t0), flush=True)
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
        """one statement per source kind in turn (verse, book, talk, letter); inside a kind the statements central to their
        part first, then by confidence, then by a stable hash of their source — and one per unit before a second from it"""
        lists = []
        seen = set()
        for kind in ("v", "b", "l", "t"):
            first, later, units = [], [], set()
            for c in sorted((R.claims or {}).get(kind, ()), key=lambda x: x[:3]):
                (_, _, _, t, uid, seg, cf, iid, at, vb, tier) = c
                kk = fold(t)[:80]
                if kk in seen:
                    continue
                seen.add(kk)
                o = {"t": t, "src": [kind, uid, seg], "conf": cf}
                if iid:
                    o["id"] = iid
                if at:
                    o["at"] = list(at)
                if vb:
                    o["vb"] = 1
                if tier:
                    o["tier"] = tier
                if uid in units:
                    later.append(o)
                else:
                    units.add(uid)
                    first.append(o)
            lists.append((first + later)[:k])
        res, r_ = [], 0
        while len(res) < k and any(r_ < len(l) for l in lists):
            for l in lists:
                if r_ < len(l) and len(res) < k:
                    res.append(l[r_])
            r_ += 1
        return res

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
        if i in same_of:
            base[i]["same"] = same_of[i]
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

    # ---- budget: concept records and catalogues have allowances of their own (limits), whatever the unit files take
    unit_used = sum(A.unit_disk.values()) if mode == "disk" else sum(A.unit_bytes.values())
    cbudget = limits["concepts"] - CONCEPT_SIDE
    ids = sorted(base, key=lambda i: A.cids[i])
    sample = ids[::7] or ids
    size_at = lambda t_: sum(len(dumps(record(i, t_)).encode("utf-8")) + len(A.cids[i]) + 4 for i in sample) * (len(ids) / float(len(sample)))
    tight = 0
    while tight < FLOOR_AT:
        est = size_at(tight)
        if est <= cbudget * 0.985:
            break
        tight += 1
    est_levels = {str(t_): int(size_at(t_)) for t_ in (0, 4, 8, LEAN_AT, 14, 16, FLOOR_AT)} if ids else {}     # what the records would take: full … floor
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
    rep["concept_shards"] = {"files": len(shards), "bytes": shard_bytes, "budget_bytes": cbudget, "tight_level": tight, "bytes_by_tight_level_estimated": est_levels, "caps_by_min_mentions": {str(t_[0]): caps_for(t_[0], tight) for t_ in TIERS}, "lean_at": LEAN_AT, "floor_at": FLOOR_AT,
                             "concepts_by_min_mentions": {str(k): v for k, v in sorted(tiers.items(), reverse=True)}, "shards_tightened_further": extra_tight}
    print("  concept shards: %d records in %d files, %.1f MB (budget %.1f, tight level %d)  (%.0fs)" % (len(ids), len(shards), shard_bytes / 1e6, cbudget / 1e6, tight, time.time() - t0), flush=True)

    # ---- search / top / links
    alt = {}
    for i in order:
        if nn[i] >= SEARCH_ALT_MIN:
            a_ = other_names(label[i], base[i]["aliases"] + base[i]["sanskrit"])
            if a_:
                alt[i] = a_
    for lab_len in (70, 48, 36):
        rows = [[A.cids[i], cut(label[i], lab_len), ctype[i], nn[i]] + ([alt[i]] if i in alt else []) for i in order]
        if len(dumps(rows).encode("utf-8")) < MAX_FILE - 200000:
            break
    write(os.path.join(out_dir, "concepts", "search.json"), rows)
    rep["search_other_names"] = {"rows": len(alt), "names": sum(a_.count("|") + 1 for a_ in alt.values()), "min_mentions": SEARCH_ALT_MIN, "at_most": SEARCH_ALT_MAX}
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

    # ---- old addresses of merged concepts
    red = {a_: b_ for a_, b_ in sorted(MERGES.items()) if b_ in A.cidx and keep[A.cidx[b_]]}
    write(os.path.join(out_dir, "concepts", "redirects.json"), red)
    rep["merges"] = {"reviewed_table_entries": len(MERGES), "redirects": len(red), "mentions_moved": st["concept_mentions_merged"]}

    # ---- review
    gen = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    pick = lambda pfx, k=60: dict(sorted(((key[len(pfx):], v) for key, v in st.items() if key.startswith(pfx)), key=lambda kv: (-kv[1], kv[0]))[:k])
    buckets = ["<50", "50-59", "60-69", "70-79", "80-89", "90-94", "95-100"]
    warnings = [[k, v] for k, v in pick("warn:", 40).items()]
    warnings += [["PIPELINE:" + k, st[k]] for k in sorted(st) if k.startswith(("skip:", "shape:")) and st[k]]
    warnings += [["PIPELINE:cites_unresolved_corpus_book", st["cites_unresolved_corpus_book"]], ["PIPELINE:cites_other_scripture", st["cites_other_scripture"]]]
    warnings += [["PIPELINE:stage4_folder_not_read:" + x["folder"], x["files"]] for x in rep.get("folders_not_read") or () if not x.get("known")]
    if A.coll and index_speaker_rule() is None:
        warnings.append(["PIPELINE:speaker_rule_of_build_index_not_loaded", 1])     # every label of the stage-3 turns was taken as a speaker
    status = dict(sorted(A.status_units.items(), key=lambda kv: (-kv[1], kv[0])))
    fl = defaultdict(Counter)                      # review topics: spelling variants (case, diacritics, Krishna/Kṛṣṇa) are one topic
    for key, v in st.items():
        if key.startswith("flag:"):
            fl[tagkey(key[5:]).replace("krishna", "krsna")][key[5:]] += v
    flags_by_topic = sorted(([max(c.items(), key=lambda kv: (kv[1], kv[0]))[0], sum(c.values())] for c in fl.values()), key=lambda x: (-x[1], x[0]))[:80]
    # what the extraction notes about the texts themselves (source_gap_report): by type, by collection, by the priority it gave
    gt, gk, gp, gname = {}, Counter(), [0, 0, 0, 0, 0], defaultdict(Counter)
    for key, v in st.items():
        if key.startswith("gap:"):
            raw_t, kd, pr_ = key[4:].split("\t")
            # one type under the names the extraction gives it (timestamps, timestamp_missing, missing_timestamps …)
            typ = "_".join((w[:-1] if (len(w) > 3 and w.endswith("s") and not w.endswith("ss")) else w)
                           for w in raw_t.split("_") if w and w not in ("missing", "absent", "unavailable")) or raw_t
            gname[typ][raw_t] += v
            e = gt.setdefault(typ, [0, {"v": 0, "l": 0, "t": 0, "b": 0}, [0, 0, 0, 0, 0]])
            e[0] += v
            e[1][kd] += v
            e[2][int(pr_) if pr_ else 4] += v
            gk[kd] += v
            gp[int(pr_) if pr_ else 4] += v
    gap_rows = sorted(([max(gname[t_].items(), key=lambda kv: (kv[1], kv[0]))[0], e[0], e[1], e[2]] for t_, e in gt.items()), key=lambda r_: (-r_[1], r_[0]))
    gaps = {"total": st["gaps"], "types": len(gap_rows), "byKind": {k: gk.get(k, 0) for k in ("v", "l", "t", "b")}, "byPriority": gp,
            "byType": gap_rows[:60], "otherTypes": [max(0, len(gap_rows) - 60), sum(r_[1] for r_ in gap_rows[60:])]}
    # the priority for review the extraction gave every item: [P0 critical, P1 high, P2 medium, P3 low, none]
    prios = {f_: [st["prio:%s:%d" % (f_, p_)] for p_ in range(4)] + [st["prio:%s:none" % f_]] for f_ in ("claims", "instructions", "chains", "analogies", "refuted", "stories")}
    korder = {"v": 0, "b": 1, "l": 2, "t": 3}
    crit = sorted(A.p0, key=lambda x: (korder[x[0]], x[1], x[2] or 0, x[3]))
    write(os.path.join(out_dir, "review_critical.json"), {
        "notice": NOTICE, "total": len(crit),
        "claims": [dict({"src": [k_, u_, s_], "id": i_, "t": t_, "conf": c_}, **dict(([("tier", tr_)] if tr_ else []) + ([("at", at_)] if at_ else [])))
                   for (k_, u_, s_, i_, t_, c_, tr_, at_) in crit]})
    A.p0 = None
    # whose words: the reviewed list of pieces by other authors, and where stage 4 and stage 3 name different authority codes
    listed = sorted({(u_, c3 or "", t_) for (w_, u_, c3, t_) in A.auth_notes if w_ == "listed"})
    differs = sorted({(u_, c3 or "", c4 or "") for (w_, u_, c3, c4) in A.auth_notes if w_ == "differs"})
    code_pairs = []
    for key, v in st.items():
        if key.startswith("authority:stage4_differs:"):
            code_pairs.append(key[len("authority:stage4_differs:"):].split("\t") + [v])
    code_pairs.sort(key=lambda r_: (-r_[3], r_[0], r_[1], r_[2]))
    rep["authorship"] = {
        "reviewed_list_entries": len(AUTHORSHIP), "listed_units_in_the_extraction": [list(x) for x in listed],
        "listed_but_not_in_the_extraction": sorted(set(AUTHORSHIP) - {x[0] for x in listed}),
        "listed_but_stage3_already_says_so": [x[0] for x in listed if x[1] == x[2]],          # the entry is no longer needed
        "parts_not_his_words": {k: st["parts_not_his_words:" + k] for k in ("v", "l", "t", "b")},
        "items_with_another_tier": pick("trace:items_with_own_tier:", 30),
        "left_out_of_catalogues": pick("cat_left_out_not_his_words:", 10),
        "stage4_code_differs_from_stage3": code_pairs,                                         # [kind, stage-3 code, stage-4 code, files]
        "units_where_only_one_stage_names_another_author": [list(x) for x in differs[:400]],
    }
    trace = {"items": st["trace:items"], "itemsWithId": st["trace:items_with_id"], "claims": st["claims"], "claimsWithPassage": st["trace:claims_with_passage"],
             "claimsInSourceWords": st["trace:claims_in_the_words_of_the_source"]}
    rep["trace"] = dict(trace, claims_in_parts_with_text=st["trace:claims"], units_without_stage3_text=st["trace:units_without_stage3_text"],
                        evidence_records_read=st["evidence_records"],
                        talk_speakers=dict(pick("passages:", 10), rule="label_kind of scripts/build_index.py" if index_speaker_rule() else "not loaded"))
    rep["wording"] = {"quoted_stretches_checked": st["quoted:checked"], "in_the_source": st["quoted:verbatim"], "marks_dropped": st["quoted:marks_dropped"],
                      "of_which_no_source_text": st["quoted:no_source_text"], "citation_quotes": st["cite_quotes"], "citation_quotes_in_the_source": st["cite_quotes_verbatim"],
                      "citation_quotes_left_out": st["cite_quotes_not_in_the_text"], "texts_given_the_name_srila_prabhupada": st["wording:srila_prabhupada"],
                      "labels": pick("label:", 10), "questions_worded_from_their_node": st["questions_worded_from_their_node"],
                      "cast": dict(pick("cast:", 5), **pick("place:", 5))}
    write(os.path.join(out_dir, "review.json"), {
        "status": status,
        "confidence": [[b, st["conf:" + b]] for b in buckets],
        "flagsByTopic": flags_by_topic,
        "byCollection": {k: {"units": v[0], "claims": v[1], "flagged": v[2], "avgConf": round(v[3] / v[1], 1) if v[1] else 0} for k, v in sorted(A.coll.items())},
        "warnings": warnings,
        "gaps": gaps,
        "priorities": prios,
        "critical": {"claims": len(crit), "file": "review_critical.json"},
        "trace": trace,
        "notHisWords": {"units": len(listed), "parts": sum(rep["authorship"]["parts_not_his_words"].values())},
        "notRead": [[x["folder"], x["files"]] for x in rep.get("folders_not_read") or () if not x.get("known")],
    })
    write(os.path.join(out_dir, "SOURCE.json"), dict(rep["source"], generatedAt=gen))

    # ---- catalogues: an allowance of their own, shared out by water-filling over the catalogue shares; inside a catalogue
    #      every source kind gets a quota (weight x items extracted from it) and items compete within their kind
    cat_left = limits["catalog"] - int(0.4 * 1048576)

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

    has_rec = lambda c: bool(c) and c in A.cidx and keep[A.cidx[c]]
    prepared, demand = {}, {}
    for name in CAT_SHARE:
        pools = A.q if name == "questions" else A.cat[name]
        by_kind, seen_q, seen_it, seen_id = {}, set(), set(), set()
        for kind in KINDS:
            items = list(pools[kind].items()) if name == "questions" else [(None, x) for x in pools[kind]]
            items.sort(key=lambda kx: (-kx[1][0], kx[1][1]))
            lst = []
            for qk, (sc, tb_, tag, title, text, extra, kind_, uid, seg, cids, d, iid, pr, tier, at, more, xids) in items[:CAT_HARD_MAX[name]]:
                if qk is not None:
                    if qk in seen_q:                      # the same question already taken from a more primary kind
                        continue
                    seen_q.add(qk)
                ttl = cut(title, CAT_TITLE[name])
                if _IDLIKE.match(ttl.strip()):            # an identifier where the wording should be: nothing a reader can use
                    st["cat_left_out:title_is_an_id:" + name] += 1
                    continue
                k_ = (kind_, uid, seg, ttl)
                if k_ in seen_it:                         # one node written twice in the extraction
                    st["cat_left_out:written_twice:" + name] += 1
                    continue
                seen_it.add(k_)
                it = {"title": ttl, "text": cut(text or "", CAT_TEXT[name]) if CAT_TEXT[name] else (text or "")}
                if extra is not None:
                    it["extra"] = extra
                    if xids:                              # stories: the concept record of a person of the cast, where there is one
                        xi = [x if has_rec(x) else None for x in xids][:len(extra)]
                        if any(xi):
                            it["extraIds"] = xi + [None] * (len(extra) - len(xi))
                it["src"] = [kind_, uid, seg]
                it["d"] = d
                it["concepts"] = [c for c in cids if c in A.cidx and keep[A.cidx[c]] and nn[A.cidx[c]] >= 3][:CAT_NCON[name]]   # resolvable in search.json
                if iid:
                    if iid in seen_id:                    # an id may stand for one entry only
                        st["cat_id_repeated:" + name] += 1
                    else:
                        seen_id.add(iid)
                        it["id"] = iid
                if pr is not None:
                    it["pr"] = pr
                if tier:
                    it["tier"] = tier
                if at:
                    it["at"] = list(at)
                if more:
                    it["more"] = more
                enc = dumps(it)
                lst.append((slug_of.get(tag) or "general", enc, len(enc.encode("utf-8")) + 1, kind_, cat_year(d)))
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
        quota = water(max(0, alloc[name] - 40 * 3000 - (110000 if name == "questions" else 0)), want, {k: KIND_WEIGHT[k] * A.cat_kind[name][k] for k in KINDS})
        merged, n_kind = [], {}
        for k in KINDS:
            acc, sel_k = 0, []
            for e in by_kind[k]:
                if acc + e[2] > quota[k]:
                    break
                acc += e[2]
                sel_k.append(e)
            n_kind[k] = len(sel_k)
            m = float(len(sel_k)) or 1.0
            merged.extend(((j + 0.5) / m, KINDS.index(k), e) for j, e in enumerate(sel_k))    # interleave the kinds, best first
        merged.sort(key=lambda x: (x[0], x[1]))
        sel = [(e[0], e[1], e[3], e[4]) for _, _, e in merged]
        n, b, dsk, nsh = write_catalog(out_dir, name, sel, tag_of, A.cat_seen[name] if name != "questions" else len(A.qseen))
        cat_rep[name] = {"items": n, "extracted": A.cat_seen[name], "unique": len(A.qseen) if name == "questions" else A.cat_seen[name],
                         "candidates_in_memory": sum(len(l_) for l_ in by_kind.values()), "shards": nsh, "bytes": b,
                         "items_by_kind": n_kind, "extracted_by_kind": {k: A.cat_kind[name][k] for k in KINDS},
                         "demand_bytes": demand[name], "allotted_bytes": alloc[name],
                         "left_out": {"title_is_an_id": st["cat_left_out:title_is_an_id:" + name], "written_twice": st["cat_left_out:written_twice:" + name],
                                      "not_his_words": st["cat_left_out_not_his_words:" + name], "id_repeated": st["cat_id_repeated:" + name]}}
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
        "chipsWithoutRecord": rep["chips"]["chips_without_record"],        # concept chips of the unit files marked 0: named once, no page
        "trace": trace,                                                    # how many items carry their source id / the passage they rest on
        "notHisWords": {"units": len(listed), "parts": sum(rep["authorship"]["parts_not_his_words"].values())},
        "domains": [{"tag": t, "slug": s, "n": n} for t, s, n in domains],
        "conceptTypes": pick("conceptType:", 40), "claimTypes": pick("claimType:", 40),
        "review": status, "notice": NOTICE,
    }
    write(os.path.join(out_dir, "manifest.json"), manifest)

    # ---- the families with their own allowance: knowledge over time, and the questions the audience asked
    rep["timeline"] = write_timeline(A, out_dir, keep, nn, label, ctype, domains)
    tl_used = disk(rep["timeline"]["bytes"]) if mode == "disk" else rep["timeline"]["bytes"]
    rep["asked"] = write_asked(A, meta, out_dir, lambda c: c in A.cidx and keep[A.cidx[c]] and nn[A.cidx[c]] >= 3, set(slug_of), limits["extra"] - tl_used, mode)
    known_q = {nfc("%s_S%02d_Q%02d" % (q[0], q[1], q[2])) for q in A.asked}
    rep["asked"]["reviewed_list"] = {"own": len(ASKED_REVIEW["own"]), "not_a_question": len(ASKED_REVIEW["not_a_question"]),
                                     "own_applied": st["asked:own_by_review"],
                                     "not_a_question_applied": st["asked:dropped_not_a_question"],
                                     "entries_whose_node_text_changed": st["asked:reviewed_entry_text_changed"],
                                     "own_ids_not_in_the_extraction": sorted(set(ASKED_REVIEW["own"]) - known_q)[:50]}
    print("  timeline: %d concepts, years %s, %.0f KB;  asked: %d questions (%d answered) in %d shards + all.json, %.1f MB  (%.0fs)" % (
        rep["timeline"]["concepts"], rep["timeline"]["years"], rep["timeline"]["bytes"] / 1e3, rep["asked"]["published"], rep["asked"]["answered"],
        len(rep["asked"]["shards"]), rep["asked"]["bytes"] / 1e6, time.time() - t0), flush=True)

    rep["generatedAt"] = gen
    total_allowed = sum(limits.values())
    rep["budget"] = {"mode": mode, "allowances": dict(limits), "total_allowed": total_allowed,
                     # the keys of the earlier model, for whoever reads an old and a new report side by side
                     "budget_bytes": total_allowed - limits["extra"], "unit_files_used": unit_used, "concept_budget": cbudget, "catalog_budget": max(0, cat_left),
                     "extra_budget_bytes": limits["extra"], "extra_used": tl_used + rep["asked"]["used"], "total_budget_bytes": total_allowed,
                     "unit_rules": {"blocks_per_file": dict(UNIT_BLOCKS), "bytes_per_part": dict(PART_BUDGET)}}
    rep["units"] = manifest["units"]
    rep["parts"] = st["parts"]
    rep["unit_bytes"] = dict(A.unit_bytes)
    rep["unit_disk"] = dict(A.unit_disk)
    rep["counts"] = manifest["counts"]
    rep["concepts"] = {"distinct": N, "with_record(n>=2)": len(ids), "searchable(n>=3)": len(order), "top": len(top), "links": len(chosen),
                       "raw_ids_normalised": st["cid_normalised"], "relationship_records": st["relationships"], "relationship_types": len(A.rtypes)}
    rep["skips"] = {k: v for k, v in sorted(st.items()) if k.startswith("skip:")}
    rep["gaps"] = {"total": gaps["total"], "types": gaps["types"], "by_kind": gaps["byKind"], "by_priority": gaps["byPriority"]}
    rep["review_priorities"] = prios
    rep["critical_claims"] = len(crit)
    more_ = defaultdict(dict)
    for k, v in st.items():
        if k.startswith("more:"):
            _, kd_, fam_ = k.split(":")
            more_[kd_][fam_] = v
    rep["left_out_of_unit_files"] = {k: dict(sorted(v.items())) for k, v in sorted(more_.items())}     # items the parts hold beyond what is shown (their `more`)
    rep["claims_in_unit_files"] = {k: {"shown": st["held:%s:claims" % k] - more_.get(k, {}).get("claims", 0), "extracted": st["held:%s:claims" % k]} for k in ("v", "l", "t", "b")}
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


def load_overrides(folder):
    """The reviewed lists (scripts/overrides): who wrote a piece that is not Śrīla Prabhupāda's, which concept ids are one idea,
    which "questions" of the talks are his own or no question at all. A missing file changes nothing."""
    global AUTHORSHIP, MERGES, MERGE_LABEL, ASKED_REVIEW
    # the folder relative to the repository: an absolute path names the machine (and its user) that built the digest (A8b-24)
    rel = os.path.relpath(os.path.abspath(folder), ROOT)
    info = {"folder": rel if not rel.startswith("..") else os.path.basename(os.path.normpath(folder))}
    a = load_json(os.path.join(folder, "authorship.json"))
    AUTHORSHIP = {nfc(k): v for k, v in a.items() if isinstance(k, str) and isinstance(v, dict) and isinstance(v.get("tier"), str) and v["tier"].strip()} if isinstance(a, dict) else {}
    info["authorship_units"] = len(AUTHORSHIP)
    m = load_json(os.path.join(folder, "concept_merges.json"))
    merges, labels, problems, waiting = {}, {}, [], 0
    for g_ in (m.get("groups") if isinstance(m, dict) and isinstance(m.get("groups"), list) else []):
        to = g_.get("to") if isinstance(g_, dict) else None
        if not isinstance(to, str) or not isinstance(g_.get("from"), list):
            problems.append("a group without `to` or `from`")
            continue
        if not (isinstance(g_.get("approved"), str) and g_["approved"].strip()):
            waiting += 1                                      # a proposal: nothing is merged until a person has approved the group
            continue
        if isinstance(g_.get("label"), str) and g_["label"].strip():
            labels[to] = g_["label"].strip()
        for f in g_["from"]:
            if not isinstance(f, str) or f == to:
                continue
            if merges.get(f, to) != to:
                problems.append("%s stands in two groups" % f)
                continue
            merges[f] = to
    for f, to in sorted(merges.items()):
        if to in merges:                                      # no chains: a target is never itself merged away
            problems.append("%s is merged into %s, which is itself merged away" % (f, to))
            del merges[f]
    MERGES, MERGE_LABEL = merges, labels
    info["concept_merges"] = {"groups_approved": len(set(merges.values())), "ids_merged": len(merges), "groups_waiting_for_approval": waiting, "problems": problems}
    q = load_json(os.path.join(folder, "asked.json"))
    ids = lambda v: {nfc(k): x for k, x in (v.items() if isinstance(v, dict) else ()) if isinstance(k, str) and isinstance(x, str) and not k.startswith("_")}
    ASKED_REVIEW = {"own": ids(q.get("own")), "not_a_question": ids(q.get("not_a_question"))} if isinstance(q, dict) else {"own": {}, "not_a_question": {}}
    info["asked"] = {k: len(v) for k, v in ASKED_REVIEW.items()}
    return info


def family_sizes(out, mode):
    """what every family takes (bytes, or disk as `du` counts it) -> {allowance name: n}, total"""
    pick = (lambda t: t[1]) if mode == "disk" else (lambda t: t[0])
    used = {}
    for k in "vltb":
        used["unit_" + k] = pick(du_tree(os.path.join(out, "unit", k)))
    used["concepts"] = pick(du_tree(os.path.join(out, "concepts")))
    used["catalog"] = pick(du_tree(os.path.join(out, "catalog")))
    total = pick(du_tree(out))
    core = pick(du_tree(out, EXTRA_NAMES))
    used["extra"] = total - core
    used["rest"] = total - sum(used.values())
    return used, total


def main():
    global OUT, VMAP, VIDS, TALK_PATH, TALK_SP, PEOPLE, GENERIC, CORPUS, BOOK_OF
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--src", default=DEFAULT_SRC)
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "kg"))
    ap.add_argument("--limit", type=int, default=0, help="only N units per kind (evenly spread) — for quick tests")
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--index", default=os.path.join(ROOT, "public", "index"))
    ap.add_argument("--corpus", default=os.path.join(ROOT, "public", "corpus", "stage3"))
    ap.add_argument("--overrides", default=os.path.join(ROOT, "scripts", "overrides"), help="folder of the reviewed lists (authorship.json, concept_merges.json, asked.json)")
    ap.add_argument("--allow", action="append", default=[], metavar="FAMILY=MiB",
                    help="change one allowance for this run, e.g. --allow catalog=60 (families: %s)" % ", ".join(ALLOW_MB))
    ap.add_argument("--commit", default=None, help="commit of the source repository the stage-4 files come from (default: the one recorded in SOURCE_stage4.json beside --src)")
    ap.add_argument("--budget-mode", choices=("disk", "bytes"), default="disk",
                    help="disk = as `du -sh` counts it (4 KB blocks; ~31k small unit files round up); bytes = sum of file sizes (deploy payload)")
    args = ap.parse_args()
    if not os.path.isdir(args.src):
        sys.exit("build_kg.py: the stage 4 folder %s is missing. The mirror comes in only through scripts/ops/sync_source.sh; "
                 "to build from another copy, give --src." % args.src)
    t0 = time.time()
    FINAL = os.path.abspath(args.out)
    OUT = FINAL + ".tmp"                                  # built beside the output and swapped in at the end: a run that fails or is
    OLD = FINAL + ".old"                                  # interrupted leaves the digest that was there untouched
    allow = dict(ALLOW_MB)
    for a in args.allow:
        k, _, v = a.partition("=")
        if k not in allow:
            ap.error("--allow: unknown family %r" % k)
        allow[k] = float(v)
    limits = {k: int(v * 1048576) for k, v in allow.items()}
    mode = args.budget_mode
    rep = {"notes": [], "skipped_names": defaultdict(list), "units_not_in_mirror": defaultdict(list), "units_remapped": defaultdict(list)}
    rep["source"] = read_source(args.src, args.commit)
    print("source: %(repo)s@%(commit)s:%(path)s" % rep["source"], flush=True)
    rep["overrides"] = load_overrides(args.overrides)
    print("reviewed lists: %d pieces by other authors; %d concept ids merged into %d (%d groups wait for approval); %d questions that are his own, %d that are no questions" % (
        len(AUTHORSHIP), len(MERGES), len(set(MERGES.values())), rep["overrides"]["concept_merges"]["groups_waiting_for_approval"],
        len(ASKED_REVIEW["own"]), len(ASKED_REVIEW["not_a_question"])), flush=True)
    for p_ in rep["overrides"]["concept_merges"]["problems"]:
        print("WARNING concept_merges.json: " + p_, flush=True)
    CORPUS = args.corpus
    VMAP, VIDS = build_verse_map(args.corpus, args.index)
    print("verse resolver: %d files, %d divisions" % (len(VIDS), len(VMAP)), flush=True)
    tasks, meta = discover(args.src, args.index, args.corpus, args.limit, rep)
    TALK_PATH, TALK_SP, PEOPLE, GENERIC = meta.pop("paths"), meta.pop("sp"), meta.pop("people"), meta.pop("generic")
    BOOK_OF = meta["book"]
    nfiles = sum(len(t[2]) for t in tasks)
    print("units: %d (%s)  files: %d" % (len(tasks), dict(Counter(t[0] for t in tasks)), nfiles), flush=True)
    shutil.rmtree(OUT, ignore_errors=True)
    shutil.rmtree(OLD, ignore_errors=True)
    for k in "vltb":
        os.makedirs(os.path.join(OUT, "unit", k), exist_ok=True)
    tasks.sort(key=lambda t: (-len(t[2]), t[0], t[1]))   # big units first so the pool stays balanced; a total order, so that
                                                          # two runs on the same input absorb the units in the same sequence
    A = Agg(1.0 if args.limit else max(1.0, allow["catalog"] / 50.0))
    done = 0
    with get_context("fork").Pool(args.jobs) as pool:      # fork: the workers inherit OUT, the verse resolver, the talk tables, the reviewed lists
        for r in pool.imap(process_unit, tasks, chunksize=8):    # ordered on purpose: every tie-break downstream (pool pruning,
                                                                 # question de-duplication, equal scores) is then reproducible
            absorb(A, r, meta)
            done += 1
            if done % 2500 == 0:
                print("  %6d / %d units  (%.0fs)  concepts=%d pairs=%d" % (done, len(tasks), time.time() - t0, len(A.cids), len(A.co)), flush=True)
    rep["input"] = {"units": len(tasks), "files": nfiles}
    rep["limit"] = args.limit                              # 0 = the full digest (gone.json compares only builds of the same scope)
    t_map = time.time() - t0
    print("map phase done in %.0fs" % t_map, flush=True)
    rep = finish(A, meta, OUT, rep, t0, limits, mode)
    # ---- the catalogues are planned from the sizes of their entries; if the files overshoot their allowance, trim the tails
    for _ in range(4):
        cb, cd, _n = du_tree(os.path.join(OUT, "catalog"))
        used = cd if mode == "disk" else cb
        if used <= limits["catalog"] or args.limit:
            break
        factor = max(0.5, 1.0 - 1.15 * (used - limits["catalog"]) / float(cb or 1))
        print("  catalogues over their allowance by %.1f MB -> trimmed to %.0f%%" % ((used - limits["catalog"]) / 1e6, factor * 100), flush=True)
        trim_catalogs(OUT, factor)
        for name in rep["catalogs"]:
            idx = load_json(os.path.join(OUT, "catalog", name, "index.json"), {})
            rep["catalogs"][name]["items"] = idx.get("total", 0)
            rep["catalogs"][name].pop("items_by_kind", None)          # no longer exact after the trim
            rep["catalogs"][name]["bytes"] = sum(os.path.getsize(os.path.join(OUT, "catalog", name, f)) for f in os.listdir(os.path.join(OUT, "catalog", name)))
        man = load_json(os.path.join(OUT, "manifest.json"))
        man["catalogued"] = {k: v["items"] for k, v in rep["catalogs"].items()}
        write(os.path.join(OUT, "manifest.json"), man)
    rep["gone"] = write_gone(OUT, FINAL, args.index, args.limit, rep)
    print("gone.json: %s" % json.dumps(rep["gone"]), flush=True)
    tm = os.times()                                     # CPU seconds of the parent and of the (joined) worker processes
    rep["runtime_seconds"] = {"map": round(t_map, 1), "total": round(time.time() - t0, 1), "cpu_parent": round(tm[0] + tm[1], 1),
                              "cpu_workers": round(tm[2] + tm[3], 1), "jobs": args.jobs, "load_avg_1m": round(os.getloadavg()[0], 1)}
    try:                                                # peak resident memory (Linux: ru_maxrss is in KiB)
        import resource
        rep["runtime_seconds"]["peak_rss_mib"] = {"parent": int(round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0)),
                                                  "largest_worker": int(round(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss / 1024.0))}
    except Exception:
        pass
    rep["skipped_names"] = {k: v[:50] for k, v in rep["skipped_names"].items()}
    rep["units_not_in_mirror"] = {k: {"n": len(v), "sample": v[:30]} for k, v in rep["units_not_in_mirror"].items()}
    rep["units_remapped"] = {k: v[:60] for k, v in rep["units_remapped"].items()}
    # anything in the old folder that this script does not write is carried over, never lost by the swap
    carried = []
    if os.path.isdir(FINAL):
        for name in sorted(os.listdir(FINAL)):
            if name not in OWN_NAMES and not os.path.exists(os.path.join(OUT, name)):
                carried.append(name)
    rep["carried_over"] = carried
    # ---- a rebuild from unchanged sources leaves the digest byte-identical (A10c-04): when everything written is what the
    # previous build wrote, that build's time stamp and timings are kept and this run's timings go to the console only
    rep["fingerprint"] = fingerprint(OUT, rep)
    prev = load_json(os.path.join(FINAL, "build_report.json"), {}) if os.path.isdir(FINAL) else {}
    if (isinstance(prev, dict) and prev.get("fingerprint") == rep["fingerprint"] and isinstance(prev.get("generatedAt"), str)
            and isinstance(prev.get("runtime_seconds"), dict)):
        print("unchanged: every file is what the build of %s wrote — its time stamp, timings and comparison are kept (this run: %s)"
              % (prev["generatedAt"], json.dumps(rep["runtime_seconds"])), flush=True)
        rep["generatedAt"], rep["runtime_seconds"] = prev["generatedAt"], prev["runtime_seconds"]
        rep["gone"] = prev.get("gone", rep.get("gone"))
        for name in ("SOURCE.json", "manifest.json"):
            j = load_json(os.path.join(OUT, name))
            if isinstance(j, dict) and "generatedAt" in j:
                j["generatedAt"] = prev["generatedAt"]
                write(os.path.join(OUT, name), j)
    over, ok = [], True
    for attempt in (0, 1):                              # the report counts itself: written, measured, written again
        write(os.path.join(OUT, "build_report.json"), rep)
        biggest = []
        for dp, _, fs in os.walk(OUT):
            for f in fs:
                p = os.path.join(dp, f)
                biggest.append((os.path.getsize(p), os.path.relpath(p, OUT)))
        biggest.sort(reverse=True)
        tb, td, nf = du_tree(OUT)
        ctb, ctd, _ = du_tree(OUT, EXTRA_NAMES)
        used, total_used = family_sizes(OUT, mode)
        over = sorted(k for k in used if used[k] > limits[k])
        ok = total_used <= sum(limits.values())
        rep["output"] = {"files": nf, "bytes": tb, "disk_bytes": td, "core_bytes": ctb, "core_disk_bytes": ctd, "extra_bytes": tb - ctb, "extra_disk_bytes": td - ctd,
                         "largest": [[b, a] for a, b in biggest[:12]], "over_5MB": [b for a, b in biggest if a > MAX_FILE], "within_total_budget": bool(ok)}
        rep["budget"].update({"used": used, "total_used": total_used, "families_over_their_allowance": over})
    print(json.dumps({k: rep[k] for k in ("units", "parts", "counts", "concepts", "skips", "shape_issues", "questions", "catalogs", "timeline", "asked", "budget",
                                          "trace", "wording", "chips", "same_name", "merges", "authorship", "gaps", "review_priorities", "left_out_of_unit_files",
                                          "fit_levels", "runtime_seconds")}, ensure_ascii=False, indent=1))
    print("output: %d files, %.1f MB sum of bytes, %.1f MiB on disk (du); largest: %s" % (nf, tb / 1e6, td / 1048576.0, ", ".join("%s %.2fMB" % (b, a / 1e6) for a, b in biggest[:6])))
    print("allowances (MiB, %s): %s   total %.1f of %.1f" % (mode, "  ".join("%s %.1f/%.0f" % (k, used[k] / 1048576.0, limits[k] / 1048576.0) for k in limits),
                                                       total_used / 1048576.0, sum(limits.values()) / 1048576.0))
    if rep["output"]["over_5MB"]:
        print("WARNING files over 5 MB:", rep["output"]["over_5MB"])
    if over:
        print("WARNING over their own allowance: %s (the total decides whether the run counts)" % ", ".join(over))
    if not ok and not args.limit:
        print("ERROR over the total allowance: %.1f MiB used, %.1f MiB allowed. The digest in %s was NOT replaced; what this run wrote is in %s."
              % (total_used / 1048576.0, sum(limits.values()) / 1048576.0, FINAL, OUT))
        print("      Decide: raise the allowance of the family that grew (ALLOW_MB in scripts/build_kg.py) or lower its rule (UNIT_BLOCKS, PART_BUDGET).")
        sys.exit(2)
    # ---- swap: the finished folder takes the place of the old one
    for name in carried:
        os.rename(os.path.join(FINAL, name), os.path.join(OUT, name))
    if os.path.isdir(FINAL):
        os.rename(FINAL, OLD)
    os.rename(OUT, FINAL)
    shutil.rmtree(OLD, ignore_errors=True)
    print("written: %s" % FINAL)


if __name__ == "__main__":
    main()
