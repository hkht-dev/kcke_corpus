#!/usr/bin/env python3
"""Build every file of the INDEX CONTRACT (src/lib/types.ts) into public/index/
from the untouched stage-3 mirror in public/corpus/stage3/.

    python3 scripts/build_index.py

Pure standard library. The mirror is only ever READ. Inside public/index/ this script deletes nothing but files it
wrote itself in an earlier run (they are listed in build_report.json → ownFiles); everything else there — changelog.json,
songs/, related/, network/, stage4/, build_state.json … — belongs to other tools and is left alone.
"""
import datetime
import hashlib
import heapq
import json
import math
import os
import re
import sys
import time
import unicodedata
import zlib
from collections import Counter, defaultdict
from multiprocessing import Pool

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
MIRROR = os.environ.get("MIRROR_DIR") or os.path.join(ROOT, "public", "corpus", "stage3")
OUT = os.environ.get("INDEX_DIR") or os.path.join(ROOT, "public", "index")
SOURCE_JSON = os.environ.get("SOURCE_JSON") or os.path.join(os.path.dirname(MIRROR), "SOURCE.json")
# Reviewed lists that put right what a source file says wrongly (who wrote a foreword, the title of a chapter). They are
# read here and checked against the mirror at every build; the mirror itself is never changed.
OVERRIDES = os.environ.get("OVERRIDES_DIR") or os.path.join(ROOT, "scripts", "overrides")
DEFAULT_REPO = "zelarhq/kkce-kg-poc"
DEFAULT_PATH = "data/stage3"
OWNED_DIRS = ["verses", "xref", "people", "qa", "dict", "slokas", "files"]
# The collections of the mirror, by top-level folder. A file in any other folder is not read, not counted and not listed
# in the source browser, and the build says so loudly: a new kind of text enters the library only when somebody adds its
# folder here on purpose (and says how it is labelled) — never because it turned up in a sync.
KNOWN_FOLDERS = ("verses", "lectures", "letters", "other_texts", "songs")

BOOK_ORDER = ["BG", "SB", "CC", "ISO", "NOI"]
BOOK_TITLES = {
    "BG": "Bhagavad-gītā As It Is", "SB": "Śrīmad-Bhāgavatam", "CC": "Śrī Caitanya-caritāmṛta",
    "ISO": "Śrī Īśopaniṣad", "NOI": "The Nectar of Instruction",
}
BOOK_PLAIN = {"BG": "Bhagavad-gītā", "SB": "Śrīmad-Bhāgavatam", "CC": "Śrī Caitanya-caritāmṛta",
              "ISO": "Śrī Īśopaniṣad", "NOI": "The Nectar of Instruction"}
LILAS = ["ADI", "MADHYA", "ANTYA"]
LILA_LABEL = {"ADI": "Ādi", "MADHYA": "Madhya", "ANTYA": "Antya"}
LECTURE_COLS = ["BG", "SB", "CC", "CONV"]
# Chapters of each book as printed (Śrīmad-Bhāgavatam: its twelve cantos, 335 chapters) — only to say why a reference
# finds no text: "that canto is not in the library yet" is one thing, "the book has no such chapter" another.
BOOK_CHAPTERS = {("BG",): 18, ("CC", "ADI"): 17, ("CC", "MADHYA"): 25, ("CC", "ANTYA"): 20}
BOOK_CHAPTERS.update({("SB", c): n for c, n in enumerate((19, 10, 33, 31, 26, 19, 15, 24, 24, 90, 31, 13), 1)})
UNRESOLVED_REASONS = {
    "canto": "The canto is not in the library yet (the source holds Śrīmad-Bhāgavatam up to canto %d, chapter %d).",  # filled in at the build
    "chapter": "The chapter is not in the library yet.",
    "verse": "The chapter is in the library but has no text with this number — a slip of the reference in the source, or a numbering that differs between editions.",
    "book": "The book has no such canto or chapter — a slip of the reference in the source.",
}
COL_LABEL = {"BG": "Bhagavad-gītā lectures", "SB": "Śrīmad-Bhāgavatam lectures",
             "CC": "Caitanya-caritāmṛta lectures", "CONV": "Conversations & other talks"}

Q_MAX, A_MAX, SNIPPET_MAX = 500, 700, 160
DICT_LISTED = 60    # dictionary: verses listed in a letter file for one word (a word with more has its own file, with all)
DICT_MEANINGS = 12  # … and renderings listed for one word
Q_MIN = 12          # questions shorter than this ("What?", "Hmm?") are noise
RANGE_CAP = 30      # a cited range wider than this only counts its first verse
STAY_GAP_DAYS = 45  # journey: a stay ends when no record places Prabhupāda there for longer than this
SKETCH_K = 64       # duplicate recordings: size of the text sketch (bottom-k of hashed 5-word shingles)
DUP_SIM = 0.30      # … two talks of the same day whose sketches overlap at least this much are one recording
Q_TAIL_MAX = 120    # Q&A: a turn that goes on for longer than this after its last "?" is a statement, not a question
Q_LONG = 700        # Q&A: of a turn longer than this only the end can be the question, and only when the turn ends with it
QUOTE_READ = 200    # Q&A: a "?" this far inside a quotation belongs to a text that is being read aloud, not to a question

# --------------------------------------------------------------------------- text helpers
_COMB = re.compile("[̀-ͯ]")
_WS = re.compile(r"\s+")


def fold(s):
    """Same as fold() in src/lib/refs.ts: NFD, strip combining marks, lowercase."""
    return _COMB.sub("", unicodedata.normalize("NFD", s)).lower()


def dict_letter(w):
    """Same as dictLetter() in src/lib/data.ts."""
    c = fold(w)[:1]
    return c if "a" <= c <= "z" else "_"


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", fold(s)).strip("-")


def compact(s):
    return re.sub(r"[^a-z0-9]+", "", fold(s))


def wc(s):
    return len(s.split()) if s else 0


def squash(s):
    return _WS.sub(" ", s or "").strip()


# ---- word-for-word: the same cut as the verse page makes (src/features/reader/wordforword.ts, ported line by line).
# Compared by program on 6 Dec 2026 over every verse file of the mirror: the page links 242,778 terms to the dictionary
# and every one is a headword here. A change to the page's parser has to be made here as well.
# JavaScript's white space (what its \s and trim() take) is not Python's, so it is spelled out.
_JS_WS = "\t\n\x0b\x0c\r \xa0%s%s-%s%s" % (chr(0x1680), chr(0x2000), chr(0x200A), "".join(map(chr, (0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF))))
_JS_TRIM = re.compile("^[%s]+|[%s]+$" % (_JS_WS, _JS_WS))
_JS_RUN = re.compile("[%s]+" % _JS_WS)
_SYN_DASH = re.compile("[%s]*(?:—|–|--)+[%s]*" % (_JS_WS, _JS_WS))
_SYN_MARKED = re.compile(r"(\*[^*]+\*)([%s]*(?:—|–|--)+[%s]*)" % (_JS_WS, _JS_WS))
_SYN_SEP = re.compile(";[%s]*" % _JS_WS)
_SYN_ETC = re.compile(r"\betc\.$", re.ASCII)


def js_trim(s):
    return _JS_TRIM.sub("", s)


def plain_term(s):
    """plainTerm(): a term without its emphasis marks, single-spaced — "*ātman* (*ātmani*)" → "ātman (ātmani)"."""
    return js_trim(_JS_RUN.sub(" ", s.replace("*", "")))


def split_synonyms(text, known=()):
    """splitSynonyms(): `synonyms_text` cut into its pairs → [[term, dash, gloss, end], …]. Nothing is dropped, added
    or moved: the pieces joined again are the text. `known`: the terms the file's own list of pairs names."""
    t = js_trim(text)
    out = []

    def place(part, end):
        last = out[-1] if out else None
        if not part:
            if last:
                last[3] += end
            elif end:
                out.append(["", "", "", end])
            return
        m = _SYN_MARKED.match(part)
        if m:
            out.append([m.group(1), m.group(2), part[m.end():], end])
            return
        d = _SYN_DASH.search(part)
        if d and (not last or plain_term(part[:d.start()]) in known):
            out.append([part[:d.start()], d.group(0), part[d.end():], end])
            return
        if last:
            last[2] += last[3] + part
            last[3] = end
        else:
            out.append(["", "", part, end])

    at = 0
    while True:
        m = _SYN_SEP.search(t, at)
        place(t[at:m.start() if m else len(t)], m.group(0) if m else "")
        if not m:
            break
        at = m.end()
    last = out[-1] if out else None
    if last and not last[3] and last[2].endswith(".") and not _SYN_ETC.search(last[2]):
        last[2] = last[2][:-1]
        last[3] = "."
    return out


def synonym_pairs(d):
    """The word-for-word pairs of a verse file as the verse page sets them (parseSynonyms()) → [[word, gloss], …]:
    `word` is what the page's "Dictionary" link asks for (plainTerm of the term), so every such link finds its entry;
    the gloss is the file's, with the marks of emphasis taken off (a dictionary line is set in one face) and nothing else."""
    text = js_trim(d.get("synonyms_text") or "")
    syn = d.get("synonyms") if isinstance(d.get("synonyms"), dict) else {}
    if text:
        pieces = split_synonyms(text, {plain_term(str(k)) for k in syn})
    else:
        pieces = [[k if "*" in str(k) else "*%s*" % k, "—", "" if g is None else str(g), ""] for k, g in syn.items()]
    out = []
    for term, _, gloss, _ in pieces:
        w = plain_term(str(term))
        if w:
            out.append([w, squash(gloss.replace("*", ""))])
    return out


def trim(s, n):
    s = squash(s)
    if len(s) <= n:
        return s
    cut = s[:n]
    sp = cut.rfind(" ")
    if sp > n * 0.6:
        cut = cut[:sp]
    return cut.rstrip(" ,;:—-") + "…"


def trim_question(s, n):
    """Like trim(), but when the "?" lies beyond the limit keep the end of the turn (where the question is)."""
    s = squash(s)
    if len(s) <= n:
        return s
    last = s.rfind("?")
    if last < n:
        return trim(s[:last + 1], n) if last > n * 0.5 else trim(s, n)
    start = last + 1 - (n - 1)
    sp = s.find(" ", start)
    if 0 <= sp < start + 60:
        start = sp + 1
    return "…" + s[start:last + 1]


def valid_date(d):
    if not isinstance(d, str) or not re.match(r"^\d{4}-\d{2}-\d{2}$", d):
        return None
    try:
        datetime.date.fromisoformat(d)
    except ValueError:
        return None
    return d


def partial_date(d):
    """'1949' or '1972-02' when only the year, or the year and month, of a date is known ('1949-00-00', '1972-02-00')."""
    if not isinstance(d, str):
        return None
    m = re.match(r"^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$", d.strip())
    if not m or not 1890 <= int(m.group(1)) <= 1980:
        return None
    mo = m.group(2) or "00"
    return "%s-%s" % (m.group(1), mo) if "01" <= mo <= "12" else m.group(1)


_TAIL_NOISE = re.compile(r"(?:\s*\[[^\]]{0,40}\])+\s*$")
_QUOTED_Q = re.compile(r"\b(?:say|says|said|saying|ask|asks|asked|asking|think|thinks|thinking|question is|inquire|inquires)[,:]?\s*"
                       r"[\"“'‘][^\"”]*\?[\"”'’]?$")


_ASKS = set("""what what's why how who who's whom whose which when where is isn't are aren't am was wasn't were weren't do don't
does doesn't did didn't can can't cannot could couldn't should shouldn't shall would wouldn't will won't may might must have
haven't has hasn't had so and but then or if suppose swamiji prabhupada srila""".split())


def question_text(q):
    """The question in a turn that contains "?", or None when the turn does not really ask something: an echo
    ("The building? It's stone."), a statement that quotes a question, an editorial "[?]", or a long statement after a
    two-word question. A long remark after a real question is cut off, so that the text ends with the question."""
    t = _TAIL_NOISE.sub("", q).rstrip()
    last = t.rfind("?")
    if last < 0:
        return None
    head, after = t[:last + 1], t[last + 1:]
    tail = after.strip(" \"'”’).")
    start = max(head.rfind(". ", 0, last), head.rfind("? ", 0, last), head.rfind("! ", 0, last), head.rfind("] ", 0, last))
    sent = head[start + 2 if start >= 0 else 0:]
    words = re.findall(r"[a-z']+", fold(sent))
    if len(words) < 1 or not re.search(r"[A-Za-z]{2}", sent):
        return None
    if tail:
        if after[:1] in "\"”’'" or head.endswith("[?"):
            return None                       # … "What was before that?" that's not a sensible question. / brahma[?].
        if len(words) <= 3 and head.count("?") == 1:
            return None                       # an echo, then the speaker's own statement
        if len(tail) > Q_TAIL_MAX:
            if len(words) >= 4 and words[0] in _ASKS:
                return head                   # a real question followed by a long remark: keep the question
            return None
    elif head.count("?") == 1 and _QUOTED_Q.search(head) and len(head) - len(sent) > 20:
        return None
    return t


def sketch(texts):
    """Bottom-k sketch of the folded 5-word shingles of a talk: two transcriptions of one recording share most of it."""
    words = re.findall(r"[a-z]{2,}", fold(" ".join(texts)))
    if len(words) < 80:
        return []
    cache, hs = {}, set()
    for i in range(len(words) - 4):
        w = words[i]
        h = cache.get(w)
        if h is None:
            h = cache[w] = zlib.crc32(w.encode())
        if h & 7:
            continue  # content-defined sampling: about one shingle in eight, the same ones in every transcription
        hs.add(zlib.crc32(" ".join(words[i:i + 5]).encode()))
    return heapq.nsmallest(SKETCH_K, hs)


def sketch_sim(a, b):
    if not a or not b:
        return 0.0
    sa, sb = set(a), set(b)
    union = heapq.nsmallest(SKETCH_K, sa | sb)
    return sum(1 for h in union if h in sa and h in sb) / float(len(union))


def infer_category(title, col):
    """Category of a talk whose upstream category is missing, from its title ("Arrival Lecture …", "Lecture BG 2.7 …")."""
    t = fold(title)
    for pat, cat in (("arrival", "arrival_address"), ("initiation", "initiation"), ("morning walk", "morning_walk"),
                     ("press conference", "press_conference"), ("interview", "interview"), ("room conversation", "room_conversation"),
                     ("conversation", "general_conversation")):
        if pat in t:
            return cat
    if "lecture" in t or "class" in t or col in ("BG", "SB", "CC"):
        return "regular_class"
    return None


# The kind of a talk where the source gives only its default: every file of the conversation collection is a
# "regular_class" unless the source says otherwise. The title says what it is ("Evening Darśana", "Purport to Bhajahū Re
# Mana", "Paṇḍāl Lecture"), else the code of the file name (RC room conversation, MW morning walk, …). Never the mirror.
KIND_BY_TITLE = [(re.compile(rx), kind) for rx, kind in (
    (r"\bpress conference\b", "press_conference"), (r"\binterview", "interview"), (r"\bmorning walk", "morning_walk"),
    (r"\broom co(?:n)?versation", "room_conversation"), (r"\bdarsan", "darsana"), (r"\bdiscussion", "discussion"),
    (r"^purport\b|\bpurport (?:to|of|on)\b", "song_purport"), (r"\binitiation|\bsannyasa\b", "initiation"),
    (r"\barrival\b", "arrival_address"), (r"\bdeparture\b", "departure_address"),
    (r"\bwedding\b|\bmarriage\b|\bceremony\b|\binstallation\b", "ceremony"), (r"\bpand(?:a|e)l\b", "public_lecture"))]
KIND_BY_CODE = {"RC": "room_conversation", "MW": "morning_walk", "IV": "interview", "PC": "press_conference",
                "AR": "arrival_address", "PU": "song_purport", "IN": "initiation"}
_CONVERSATION = re.compile(r"\bconversations?\b|\btalk with\b|\bmeeting\b|\bquestions? and answers?\b")


# … and after the file code (A2a-08): an engagement is a public lecture; the rest only where the title names no lecture —
# walks, car rides, tours, visits, inspections, parikramās, vigils, "Talk", "… Speak", "GBC Meets", letter dictation
# (conversations), a questionnaire answered (interview), a temple opening (ceremony), Nṛsiṁha-caturdaśī (festival), a
# song "and Purport" (song purport; a title with a number is a verse of scripture, a class)
KIND_BY_TITLE_ANY = [(re.compile(r"\bengagement\b"), "public_lecture")]
KIND_BY_TITLE_LATE = [(re.compile(rx), kind) for rx, kind in (
    (r"\bwalk\b", "morning_walk"),
    (r"\bcar ride\b|^tour$|\bvisits?\b|\binspect|\bparikrama\b|\bvigil\b|^talk\b|\bspeak$|\bgbc meets\b|\bletter dictation\b",
     "general_conversation"),
    (r"\bquestionnaire\b", "interview"), (r"\btemple opening\b", "ceremony"), (r"caturdasi\b", "festival"),
    (r"^[^0-9]*(?:\band\b|&|\bwith\b) purport$", "song_purport"))]
# the kinds a talk may be given: those the pages name (CAT_LABEL in src/lib/refs.ts)
TALK_KINDS = {"regular_class", "room_conversation", "morning_walk", "initiation", "interview", "arrival_address", "festival",
              "university_talk", "song_purport", "press_conference", "general_conversation", "discussion", "ceremony",
              "departure_address", "public_lecture", "darsana", "song", "kirtana"}


def default_kind_repair(stem, title):
    """The kind a conversation-collection file whose source kind is the default should have, or None (it is a class)."""
    t = fold(title or "")
    for rx, kind in KIND_BY_TITLE:
        if rx.search(t):
            return kind
    m = re.match(r"^\d{6}[A-Z]?_([A-Z]+)\d*_", stem)
    if m and m.group(1) in KIND_BY_CODE:
        return KIND_BY_CODE[m.group(1)]
    if _CONVERSATION.search(t) and "lecture" not in t:
        return "general_conversation"
    for rx, kind in KIND_BY_TITLE_ANY:
        if rx.search(t):
            return kind
    if "lecture" not in t and "class" not in t:
        for rx, kind in KIND_BY_TITLE_LATE:
            if rx.search(t):
                return kind
    return None


def to_int(*vals):
    for v in vals:
        if isinstance(v, bool):
            continue
        if isinstance(v, int):
            return v
        if isinstance(v, str):
            m = re.match(r"\s*(\d+)", v)
            if m:
                return int(m.group(1))
    return None


# --------------------------------------------------------------------------- ids (mirror of refs.ts)
def division_key(vid):
    p = vid.split("_")
    if p[0] in ("ISO", "NOI"):
        return p[0]
    return "_".join(p[:-1])


def xref_shard(vid):
    p = vid.split("_")
    if p[0] in ("SB", "CC"):
        return p[0] + "_" + p[1]
    return p[0]


def num(s):
    m = re.match(r"\d+", s)
    return int(m.group()) if m else 0


def order_key(vid):
    """Sort key for verse ids and division keys (book order, then numerically)."""
    p = vid.split("_")
    b = BOOK_ORDER.index(p[0]) if p[0] in BOOK_ORDER else 9
    if p[0] == "CC" and len(p) > 1:
        return (b, LILAS.index(p[1]) if p[1] in LILAS else 9) + tuple(num(x) for x in p[2:])
    return (b,) + tuple(num(x) for x in p[1:])


def div_tuple(vid):
    """Resolver key of the division a verse id (or a parsed reference) belongs to."""
    p = vid.split("_")
    if p[0] in ("ISO", "NOI"):
        return (p[0],)
    if p[0] == "CC":
        return ("CC", p[1], num(p[2]))
    return (p[0],) + tuple(num(x) for x in p[1:-1])


# --------------------------------------------------------------------------- citation detection in prose
_ORD_WORDS = ("first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth "
              "fourteenth fifteenth sixteenth seventeenth eighteenth").split()
ORD = {w: i + 1 for i, w in enumerate(_ORD_WORDS)}
_O = r"(%s|\d{1,2}(?:st|nd|rd|th))" % "|".join(_ORD_WORDS)
_CH = r"(?:(\d{1,2})(?:st|nd|rd|th)\s+chapter|chapter\s+(\d{1,2}))"
_VS = r"(?:(\d{1,3})(?:st|nd|rd|th)\s+(?:verse|text)|(?:verses?|texts?)\s+(\d{1,3}))"
_SBN = r"(?:srimad[- ]?)?bhag(?:ava|wa)tam"

RE_LINK = re.compile(r"\[\[\s*(bg|sb|bhag\.?|cc|iso|noi)/(?:(adi|madhya|antya)/)?(\d{1,3})(?:/(\d{1,3}))?(?:/(\d{1,3}))?")
RE_BG = re.compile(r"\b(?:bg\.?|bhagavad[- ]?gita(?: as it is)?|gita)[,:]?\s*[\[(]?\s*(\d{1,2})[.:](\d{1,2})"
                   r"(?:\s*[-–]\s*(\d{1,2}))?(?![.:]?\d)")
RE_SB = re.compile(r"\b(?:sb|s\.b\.|bhag\.|" + _SBN + r"|bhagavata)[,:]?\s*[\[(]?\s*(\d{1,2})[./](\d{1,2})[./](\d{1,3})"
                   r"(?:\s*[-–]\s*(\d{1,3}))?(?!\d)")
RE_CC = re.compile(r"(?<![a-z])(adi|madhya|antya)(?:[- ]?lila)?[,:]?\s*[\[(]?\s*(\d{1,2})[.:](\d{1,3})"
                   r"(?:\s*[-–]\s*(\d{1,3}))?(?![.:]?\d)")
RE_ISO = re.compile(r"\biso(?:panisad)?[,.]?\s*[\[(]?\s*(?:mantras?\s*)?(\d{1,2})\b(?!\s*[./:,]?\d)")
RE_NOI = re.compile(r"\b(?:noi|nectar of instruction|upadesamrta)[,.]?\s*[\[(]?\s*(?:text|verse)?\s*(\d{1,2})\b(?!\s*[./:,]?\d)")
RE_SB_L1 = re.compile(_SBN + r",?\s+" + _O + r"\s+canto,?\s+" + _CH + r",?\s+" + _VS)
RE_SB_L2 = re.compile(_O + r"\s+canto\s+of\s+(?:the\s+)?" + _SBN + r",?\s+" + _CH + r",?\s+" + _VS)
RE_SB_L3 = re.compile(_SBN + r",?\s+canto\s+(\d{1,2}),?\s+chapter\s+(\d{1,2}),?\s+(?:verse|text)\s+(\d{1,3})")
RE_BG_L = re.compile(r"(?:bhagavad[- ]?gita|gita),?\s+" + _O + r"\s+chapter,?\s+" + _VS)


def _ordv(s):
    return ORD.get(s) or int(re.match(r"\d+", s).group())


def find_cites(text, cc_ctx=False):
    """Scripture citations in free text -> list of [divisionTuple, v1, v2|None] (not yet resolved)."""
    if not text or not re.search(r"\d", text):
        return []
    t = fold(text).replace("*", "")
    out = set()

    def add(key, v1, v2=None):
        v1 = int(v1)
        v2 = int(v2) if v2 else None
        if v2 is not None and v2 <= v1:
            v2 = None
        out.add((key, v1, v2))

    for m in RE_LINK.finditer(t):
        b, lila, a, c, d = m.groups()
        if b == "bg" and c and not d:
            add(("BG", int(a)), c)
        elif b in ("sb", "bhag", "bhag.") and c and d:
            add(("SB", int(a), int(c)), d)
        elif b == "cc" and lila and c:
            add(("CC", lila.upper(), int(a)), c)
        elif b in ("iso", "noi") and not c:
            add((b.upper(),), a)
    for m in RE_BG.finditer(t):
        add(("BG", int(m.group(1))), m.group(2), m.group(3))
    for m in RE_SB.finditer(t):
        add(("SB", int(m.group(1)), int(m.group(2))), m.group(3), m.group(4))
    for m in RE_CC.finditer(t):
        ctx = t[max(0, m.start() - 48):m.start()]
        if "bhagavata" in ctx or "mahabharata" in ctx or "ramayana" in ctx:
            continue
        near = ctx[-28:]
        if not (cc_ctx or "cc" in near or "caritamrta" in ctx or near.rstrip()[-1:] in ("(", "[")):
            continue
        add(("CC", m.group(1).upper(), int(m.group(2))), m.group(3), m.group(4))
    for m in RE_ISO.finditer(t):
        add(("ISO",), m.group(1))
    for m in RE_NOI.finditer(t):
        add(("NOI",), m.group(1))
    for rx in (RE_SB_L1, RE_SB_L2):
        for m in rx.finditer(t):
            g = m.groups()
            add(("SB", _ordv(g[0]), int(g[1] or g[2])), g[3] or g[4])
    for m in RE_SB_L3.finditer(t):
        add(("SB", int(m.group(1)), int(m.group(2))), m.group(3))
    for m in RE_BG_L.finditer(t):
        g = m.groups()
        add(("BG", _ordv(g[0])), g[1] or g[2])
    return [[k, a, b] for (k, a, b) in sorted(out, key=lambda x: (x[0], x[1], x[2] or 0))]


def parse_ref(r):
    """Structured lecture reference ("BG_3_21", "SB_1_2_6", "CC_MADHYA_20_108", "ISO_7") ->
    (divisionTuple, v1, v2|None), "other" for scriptures outside the five books, None when malformed."""
    if not isinstance(r, str):
        return None
    p = r.strip().upper().split("_")
    b = p[0]
    if b not in BOOK_ORDER:
        return "other"
    last = re.match(r"^(\d+)(?:[-–](\d+))?$", p[-1]) if len(p) > 1 else None
    if not last:
        return None
    v1 = int(last.group(1))
    v2 = int(last.group(2)) if last.group(2) else None
    mid = p[1:-1]
    try:
        if b == "BG" and len(mid) == 1:
            return (("BG", int(mid[0])), v1, v2)
        if b == "SB" and len(mid) == 2:
            return (("SB", int(mid[0]), int(mid[1])), v1, v2)
        if b == "CC" and len(mid) == 2 and mid[0] in LILAS:
            return (("CC", mid[0], int(mid[1])), v1, v2)
        if b in ("ISO", "NOI") and not mid:
            return ((b,), v1, v2)
    except ValueError:
        return None
    return None


# --------------------------------------------------------------------------- per-file parsers (run in workers)
# Who speaks in a talk. A talk file carries its transcript twice: `segments[].text`, as it was typed — with the
# transcriber's own speaker marks, "**Prabhupāda:** …" or "Prabhupāda: …" at the head of a paragraph — and
# `speaker_turns`, a list the source pipeline derived from it. That list ends a turn with its paragraph (the second
# paragraph of a guest's long question is then given to Śrīla Prabhupāda: the turns marked INFERRED_NO_EXPLICIT_MARKER),
# keeps the lines of several speakers in one turn where the marks are bold, and takes words before a colon for a
# speaker ("*Tapasya*: you have to …", "Always: …", a paragraph of the lecture that begins "Jagadīśa: …" in a talk
# whose speakers are marked in bold). The index therefore reads the transcript itself, by the transcript's own rule:
# a turn runs from one speaker mark to the next — across paragraphs and across segments — and where the transcript
# names nobody, nobody is named. `speaker_turns` is used for one thing only: to keep the ids of the Q&A entries.
_PREFIX1 = re.compile(r"^\s*\*\*[^*\n]{1,60}:\*\*\s*")
_PREFIX2 = re.compile(r"^\s*\*\*[^*\n]{1,60}\*\*\s*:\s*")
_PAREN_N = re.compile(r"\s*\(\d+\)\s*$")
_CAP = "A-ZĀĪŪṚṜḶṄÑṬḌṆŚṢḤṀ"
_INNER = re.compile(r"(?<=[.?!…\]\"”’'—)-])\s+['‘’]?((?:[%s][\w'’.-]*)(?:\s+[\w(][\w'’.()-]*){0,3}):['’]?\s" % _CAP)
_DEVA = re.compile("[ऀ-ॿ]")
_MARK_BOLD = re.compile(r"\*\*[ \t]*['\"“‘]?([^*\n:]{1,60}?)[ \t]*(?::[ \t]*\*\*|\*\*[ \t]*:)[ \t]*")
_LABEL_NOTE = re.compile(r"\s*\[[^\]]*\]\??|\s*\((?!\d+\))[^)]*\)")
_PARA = re.compile(r"\n[ \t]*\n\s*")
_JOINT = re.compile(r"\s+(?:and|&)\s+")
_INLINE_P = re.compile(r"[.?!…\])\"”’'—-] +(?:Śrīla )?Prabhupāda: ")
_TITLE_ABBR = set("dr mr mrs ms prof m mme mlle lt st rev fr sri shri smt col gen capt hon sr jr".split())
_SENT_END = re.compile(r"([^\s.]+)\.\s+")
# The rules below are the talk page's own (parseTalk in src/features/lectures/lib.ts), so that a question, an answer and
# a speaker stand in the index exactly as they stand on the page.
# · words that open a sentence or a reading are never a speaker ("And another: …", "Translation: …", "Purport = …")
_NOT_A_SPEAKER = set("""and but so just that then now it there this these those he she they you we i therefore exactly because if
when what here again otherwise similarly or in as for not no yes verse text test chapter page note translation purport synonyms
answer anyone mostly why how who where""".split())
# · "Name = …": the source sometimes has " = " where the transcript had a colon; it counts for a name the same talk also
#   marks with a colon, and for two names reviewed by hand
_EQ_MARK = re.compile(r"^(\*\*\s*)?([^\W\d_][^:\n*\"“”=]{0,58}?)\s=\s+(?=\S)")
EQ_NAMES = {"harisauri", "sastriji"}
# · "**Tamāla Kṛṣṇa**. …": counts for a name the same talk marks with a colon (never for his own name)
_BOLD_DOT = re.compile(r"^\*\*([^*\n:]{1,40})\*\*\.\s+(?=\S)")
# · single words that stand in a transcript like a speaker mark but are words of the text ("**Yogarddhim:** here is …")
_NOT_A_NAME = {"god", "knowledge", "renunciation", "nonviolence", "negation", "eating", "sleeping", "mating", "defending", "yogarddhim"}
# · markup of the source that carries no word — the talk page's clean() in src/features/lectures/lib.ts, every rule in
#   its order, so that paragraphs and speaker marks are the page's: "\r"; a line-break tag with the line break after it
#   (one line break); the colour tags of a web page (their words stay); the wiki's switches ("__NOTOC__"); the damaged
#   bold marks ("**Prabhupāda*****: ***", "***Prabhupāda:****", "De**votees: **"); "****" (an empty bold run); the
#   heading over a Hindi rendering set apart when the text runs on after it on the same line. JavaScript's \s, \S, \b,
#   \p{Lu} and \p{Ll} are spelt out below (_JS_WS, a lookahead, the Unicode categories).


def _category_class(cat):
    """The characters of one Unicode category as the body of a character class (\\p{Lu} of JavaScript)."""
    out, start, prev = [], None, None
    for c in range(0x1F000):        # no letter of a cased category lies beyond
        if unicodedata.category(chr(c)) == cat:
            if start is None:
                start = c
            prev = c
        elif start is not None:
            out.append(re.escape(chr(start)) + ("-" + re.escape(chr(prev)) if prev > start else ""))
            start = None
    return "".join(out)


_LU, _LL = _category_class("Lu"), _category_class("Ll")
_MARK_REPAIR = (
    (re.compile(r"\r"), ""),
    (re.compile(r"<br[%s]*/?>[ \t]*\n?" % _JS_WS, re.I), "\n"),
    (re.compile(r"</?(?:span|font|p|div|i|b|u|em|strong|sup|sub|small)(?![A-Za-z0-9_])[^<>\n]{0,200}>", re.I), ""),
    (re.compile(r"__[A-Z]{3,}__"), ""),
    (re.compile(r"(\*\*[^*\n:]{1,60})\*{5}:[%s]?\*{3}" % _JS_WS), r"\1:** "),
    (re.compile(r"(^|\n)\*{3}([^*\n:]{1,60}:)\*{4}[%s]?" % _JS_WS), r"\1**\2** *"),
    (re.compile(r"(^|\n)([%s][%s]{0,3})\*\*([%s]+:)[%s]*\*\*" % (_LU, _LL, _LL, _JS_WS)), r"\1**\2\3** "),
    (re.compile(r"\*{4}"), ""),
    (re.compile(r"(^|\n)([ \t]*[*=]{2,}[ \t]*hindi[%s]+trans(?:a?lation|cript(?:ion)?)[ \t]*[*=]{2,})[ \t]+(?=[^%s])"
                % (_JS_WS, _JS_WS), re.I), "\\1\\2\n\n"),
)
# · a crowd answers in one breath ("Devotees: Jaya!"): its mark holds for its own paragraph only
_CROWD = re.compile(r"(?:^|\s)(?:devotees|audience|all|everyone|everybody|guests|children|students|reporters|indians|boys|girls|men|"
                    r"women|ladies|crowd|people|others|congregation|golfers|pastors|professors|interviewers|members|passers-by|several|"
                    r"various|भक्तगण|डेवोटीस)(?:\s|$)")
# · the heading of the Hindi rendering of a talk: what follows begins anew, with no speaker marked yet
_INLINE_HIS_HINDI = re.compile(r"(?<=\s)((?:श्रील )?प्रभुपाद)\s?:(?=\s|$)")
_RESTART = re.compile(r"^[*=\s]*hindi\s+trans(?:a?lation|cript(?:ion)?)[*=\s]*$", re.I)
# · a Hindi transcript marks speakers in Devanagari without bold, and a visarga is often typed as a colon there
#   ("ईश्वर: परम: कृष्ण:"): a plain mark in Devanagari counts only from this reviewed list
HINDI_LABELS = {"प्रभुपाद", "श्रील प्रभुपाद", "अतिथि", "महिला अतिथि", "श्रोता", "भक्त", "भक्तगण", "प्रश्न", "ऑर्गनाइज़र", "डेवोटीस", "डिवोटी",
                "प्रद्युम्न", "आयोजक", "संयोजक", "गेस्ट", "भक्त कहता है", "श्रोतागण उत्तर देते हैं"}
# · places where the transcript lacks the mark that shows who speaks, found by reading (key: segment id; the opening
#   words of the paragraph; "his": his name opens the paragraph without the colon, "none": he speaks again after another
#   speaker's mark — from there the words stand without a name)
REVIEWED_MARKS = {
    "710807_RC1_LONDON_S06": [("No. They were *brāhmaṇas*, but because", "none")],
    "760904_RC1_VṚNDĀVANA_S05": [("Because the animal cannot derive spiritual happiness.", "none")],
    "710322_CC_MADHYA_20_124_BOMBAY_S01": [("abhidheya-nāma 'bhakti', 'prema'", "none")],
    "710222_SB_6_3_30_GORAKHPUR_S13": [("Prabhupāda Kṛṣṇa says,", "his")],
    "720511_SB_2_7_2_HONOLULU_S09": [("Prabhupāda *parama karuṇa,", "his")],
}


def clean_turn(text):
    t = text or ""
    t = _PREFIX1.sub("", t)
    t = _PREFIX2.sub("", t)
    return squash(t.replace("*", ""))


def plain(text):
    """The words of a passage without the transcript's emphasis marks."""
    return squash((text or "").replace("*", ""))


def _near(a, b):
    """True when a and b differ by at most one letter typed wrongly, left out, doubled or swapped with its neighbour."""
    if a == b:
        return True
    la, lb = len(a), len(b)
    if abs(la - lb) > 1:
        return False
    i = 0
    while i < min(la, lb) and a[i] == b[i]:
        i += 1
    if la == lb:
        return a[i + 1:] == b[i + 1:] or (a[i + 2:] == b[i + 2:] and a[i:i + 2] == b[i:i + 2][::-1])
    if la > lb:
        a, b = b, a
    return a[i:] == b[i + 1:]


def is_p_label(label):
    """A speaker mark that names Śrīla Prabhupāda — also where it is typed wrongly ("Prabhuapda", "PPrabhupāda")."""
    if "प्रभुपाद" in label:
        return True
    c = compact(_PAREN_N.sub("", label))
    if c.startswith("srila"):
        c = c[5:]
    return c in ("prabhupada", "prabhupad") or (9 <= len(c) <= 11 and _near(c, "prabhupada"))


def shown_label(raw):
    """A speaker mark as the transcript has it, with the transcriber's notes ("Guest (1) [Indian man]", "Viśvambhara[?]")."""
    return squash(raw.replace("*", "")).strip(" '\"“”‘’")


def clean_label(raw):
    """… and the name in it, without the notes."""
    return squash(_LABEL_NOTE.sub("", shown_label(raw)))


def _inner_label(raw):
    """Where the speaker label begins in the capitalised words that stand before a colon inside a paragraph: a sentence
    that ends there ("Hare Kṛṣṇa. Madhudviṣa: …") belongs to the turn before; "Dr. Patel: …" is one label."""
    cut = 0
    for m in _SENT_END.finditer(raw):
        w = fold(m.group(1))
        if len(w) > 1 and w not in _TITLE_ABBR:
            cut = m.end()
    return cut


def label_kind(label):
    """What a speaker mark names: 'P' Śrīla Prabhupāda · 'generic' (Devotee, Indian man (2), Reporter) · 'cand' (looks like
    a person's name) · 'joint' (two speakers together) · 'mixed' (Prabhupāda together with others) · 'hindi' (a label
    in Devanagari) · None: the words before the colon are not a speaker mark."""
    if not label or len(label) > 48:
        return None
    if is_p_label(label):
        return "P"
    first = re.sub(r"[^a-z-]", "", fold(label.split()[0]))
    if first in _NOT_A_SPEAKER or first.split("-")[0] in _NOT_A_SPEAKER or (first in _NOT_A_NAME and len(label.split()) == 1):
        return None
    if _DEVA.search(label):
        return "hindi" if len(label.split()) <= 3 else None
    parts = _JOINT.split(label)
    if len(parts) > 1:
        kinds = ["P" if is_p_label(p) else speaker_class(p) for p in parts]
        if "junk" in kinds:
            return None
        return "mixed" if "P" in kinds else "joint"
    c = speaker_class(label)
    return c if c in ("generic", "cand") else None


def _para_mark(p, bold_mode):
    """(label, kind, where the words begin, the mark as typed) when the paragraph opens with a speaker mark."""
    colon = p.find(":", 1, 100)
    if colon < 0:
        return None
    raw = p[:colon]
    if "\n" in raw:
        return None
    rest = p[colon + 1:]
    lead = len(rest) - len(rest.lstrip())    # the words may begin on the next line ("प्रभुपाद:\nॐ अज्ञान-तिमिरान्धस्य …")
    bold_after = rest[lead:lead + 2] == "**"
    bold = "**" in raw or bold_after
    if bold_mode and not bold:
        return None                     # where the speakers are marked in bold, a plain "Word: …" is a line of the talk
    if "*" in raw.replace("**", ""):
        return None                     # an italic word and a colon ("*Tapasya*: you have to …") is a line of the talk
    if raw.lstrip("* \t")[:1] in "\"“'‘([":
        return None
    if not bold and lead == 0 and rest:
        return None                     # "10:30", "http://…": a mark is followed by a space
    label = clean_label(raw)
    kind = label_kind(label)
    if not kind or (kind == "hindi" and not bold and _PAREN_N.sub("", label).strip() not in HINDI_LABELS):
        return None
    return label, kind, colon + 1 + lead + (2 if bold_after else 0), shown_label(raw)


def _eq_mark(p, colon_names):
    """(label, kind, where the words begin, the mark as typed) when the paragraph opens with "Name = " for a speaker."""
    m = _EQ_MARK.match(p)
    if not m or not (m.group(2)[:1].isupper() or _DEVA.match(m.group(2))):
        return None
    label = clean_label(m.group(2))
    kind = label_kind(label)
    if m.group(1):                              # "**Pradyumna = Translation = …**": the reader named at the head of a bold paragraph
        if kind not in ("P", "generic", "cand"):
            return None
    elif kind != "P":
        base = compact(_PAREN_N.sub("", label))
        words = label.split()
        if kind not in ("generic", "cand") or not (base in colon_names or base in EQ_NAMES
                                                   or (len(words) > 1 and compact(words[0]) in colon_names)):
            return None
    return label, kind, m.end(), shown_label(m.group(2))


def is_crowd(label):
    return bool(_CROWD.search(fold(re.sub(r"\s*[\[(].*$", "", label or ""))))


def repair_marks(text):
    for rx, to in _MARK_REPAIR:
        text = rx.sub(to, text)
    return text


def de_overlap(texts):
    """Six talk files repeat the end of a segment at the head of the next one; the repeated head is left out, so that
    no word is read twice."""
    out, prev = [], ""
    for t in texts:
        t = t or ""
        head = t[:40]
        if len(head) == 40 and prev:
            pos = prev.rfind(head, max(0, len(prev) - 1200))
            if pos >= 0 and t.startswith(prev[pos:]):
                t = t[len(prev) - pos:]
        out.append(t)
        prev = (prev + "\n\n" + t)[-2400:] if t else prev
    return out


def talk_turns(texts, idxs, sids=None):
    """The turns of a talk, read from the transcript's own speaker marks: a list of
    {seg: segment the turn begins in, label (the name), who (the mark as typed), kind (see label_kind; None where the
    transcript marks no speaker), text}. `sids`: the segment ids (for REVIEWED_MARKS)."""
    paras_by_seg = [[p for p in _PARA.split(t.replace("\r", "").strip()) if p.strip()] for t in texts]
    # how this transcript marks its speakers: in bold ("**Name:**") or plainly ("Name:") — by the count of each, as the
    # talk page decides it; and the names it marks with a colon (for "Name = …")
    n_bold = n_plain = 0
    bold_names, colon_names = set(), set()

    def note(label, bold):
        k = compact(_PAREN_N.sub("", label))
        colon_names.add(k)
        colon_names.add(compact(label.split()[0]))
        if bold:
            bold_names.add(k)
            bold_names.add(re.sub(r"\d+$", "", k))
    for ps in paras_by_seg:
        for p in ps:
            mk = _para_mark(p, False)
            rest = p
            if mk:
                b = "**" in p[:mk[2]]
                if mk[1] != "hindi":
                    n_bold += b
                    n_plain += not b
                note(mk[0], b)
                rest = p[mk[2]:]
            for m in _MARK_BOLD.finditer(rest):
                label = clean_label(m.group(1))
                if label_kind(label):
                    n_bold += 1
                    note(label, True)
    bold_mode = n_bold > 0 and n_bold >= n_plain
    known = {"Prabhupāda"}
    if not bold_mode:
        for ps in paras_by_seg:
            for p in ps:
                mk = _para_mark(p, False)
                if mk:
                    known.add(_PAREN_N.sub("", mk[0]).strip())
    flat = all("\n" not in t for t in texts) and sum(wc(t) for t in texts) > 200   # a transcript typed without line breaks
    if not bold_mode and (flat or sum(len(_INLINE_P.findall(t)) for t in texts) >= 3):
        # some files are typed without paragraphs: there a name that marks two passages or more is a speaker
        inline = Counter()
        for ps in paras_by_seg:
            for p in ps:
                for m in _INNER.finditer(p):
                    label = clean_label(m.group(1)[_inner_label(m.group(1)):])
                    if label_kind(label) == "cand":
                        inline[_PAREN_N.sub("", label).strip()] += 1
        known.update(k for k, n in inline.items() if n >= 2)
    turns = []
    cur = [None]

    def start(seg, label, kind, who):
        cur[0] = {"seg": seg, "label": label, "who": who, "kind": kind, "parts": [], "crowd": kind == "generic" and is_crowd(label)}
        turns.append(cur[0])

    def add(seg, text):
        text = text.strip()
        if not text:
            return
        if cur[0] is None:
            start(seg, None, None, None)
        cur[0]["parts"].append(text)

    for n, (idx, ps) in enumerate(zip(idxs, paras_by_seg)):
        reviewed = REVIEWED_MARKS.get(sids[n] if sids and n < len(sids) else None) or []
        for p in ps:
            if _RESTART.match(p):
                start(idx, None, None, None)
                add(idx, p)
                continue
            rule = next((how for opening, how in reviewed if p.startswith(opening)), None)
            if rule == "none":
                start(idx, None, None, None)
            mk = ("Prabhupāda", "P", len("Prabhupāda"), "Prabhupāda") if rule == "his" else _para_mark(p, False)
            if mk and bold_mode and mk[1] not in ("P", "hindi") and "**" not in p[:mk[2]]:
                k = compact(_PAREN_N.sub("", mk[0]))
                if k not in bold_names and re.sub(r"\d+$", "", k) not in bold_names:
                    mk = None                       # where the speakers are marked in bold, a plain "Word: …" is a line of the talk
            if not mk:
                mk = _eq_mark(p, colon_names)
            if not mk:
                m = _BOLD_DOT.match(p)
                if m and not is_p_label(m.group(1)) and compact(_PAREN_N.sub("", clean_label(m.group(1)))) in colon_names \
                        and label_kind(clean_label(m.group(1))) in ("generic", "cand"):
                    mk = (clean_label(m.group(1)), label_kind(clean_label(m.group(1))), m.end(), shown_label(m.group(1)))
            if mk:
                start(idx, mk[0], mk[1], mk[3])
                p = p[mk[2]:]
            elif cur[0] is not None and cur[0]["crowd"] and cur[0]["parts"]:
                start(idx, None, None, None)        # the crowd's paragraph is over and no new mark stands here
            cuts = []                                       # marks inside the paragraph
            if bold_mode:
                for m in _MARK_BOLD.finditer(p):
                    label = clean_label(m.group(1))
                    kind = label_kind(label)
                    if kind:
                        cuts.append((m.start(), m.end(), label, kind, shown_label(m.group(1))))
            else:
                for m in _INNER.finditer(p):
                    cut = _inner_label(m.group(1))
                    label = clean_label(m.group(1)[cut:])
                    kind = label_kind(label)
                    if not kind:
                        continue
                    base = _PAREN_N.sub("", label).strip()
                    if not (kind in ("P", "generic") or base in known or _PAREN_N.search(label)):
                        continue                            # … only a speaker the transcript also marks at the head of a paragraph
                    cuts.append((m.start(1) + cut, m.end(), label, kind, shown_label(m.group(1)[cut:])))
            for m in _INLINE_HIS_HINDI.finditer(p):         # his mark in Devanagari, anywhere
                cuts.append((m.start(1), m.end(), m.group(1), "P", m.group(1)))
            pos = 0
            for a, b, label, kind, who in sorted(cuts):
                if a < pos:
                    continue
                add(idx, p[pos:a])
                start(idx, label, kind, who)
                pos = b
            add(idx, p[pos:])
    for t in turns:
        t["text"] = "\n\n".join(t.pop("parts"))
        t.pop("crowd")
    return [t for t in turns if t["text"] or t["label"]], bold_mode


# Questions and answers: a turn of somebody the transcript names, which asks something, directly followed by a turn
# the transcript marks as Śrīla Prabhupāda's.
_BREAK = re.compile(r"[\[(]\s*(?:break|end|cut|tape ends?|end of (?:tape|recording))\s*[\])]", re.I)
_READ_MARK = re.compile(r"(?:^|[.?!\])”\"]\s+|\n\s*)[\[(]?(?:translation|purport|synonyms)\b[\])]?\s*(?:[=:—–-]|\.?\s*[\"“])", re.I)
_WORDS_READ = re.compile(r"(?:[^\s;]+\s?(?:---|—)\s?[^;]{1,80};\s*){3}")       # "yat---which; anudhyā---remembrance; …"
_TO_ROOM = re.compile(r"^(?:(?:are|is|was) there |(?:do|does) (?:any(?:body|one)|you) have )?(?:any|some)?\s*(?:other |more |further )?questions?"
                      r"(?: (?:from|for|about|on|of|to) [^?]{0,40})?$")
_NOTE = re.compile(r"\[[^\]]*\]|\([^)]*\)")
_ADDRESS = re.compile(r"\b(?:srila|sri|prabhupada|swamiji|swami|maharaja|maharaj|guru|gurudeva|sir|your divine grace)\b")
_NO_QUESTION = re.compile(r"^(?:(?:i )?beg your pardon|pardon(?: me)?|sorry|excuse me|what|yes|h+m+|eh|huh)?$")
_ASKED_BACK = re.compile(r"^(?:(?:h+m+|eh|huh|hah|ah)\?+\s*)+$", re.I)


def _open_quote(t, end):
    """Length of the quotation that is open at position `end` of t (0 when none is): “ opens and ” closes; a straight
    quotation mark does both in turn."""
    start = -1
    for i, ch in enumerate(t[:end]):
        if ch == "“":
            start = i
        elif ch == "”":
            start = -1
        elif ch == '"':
            start = i if start < 0 else -1
    return end - start if start >= 0 else 0


def question_of(raw):
    """(the question a turn asks, None) or (None, why the turn is not taken as a question)."""
    t = raw
    last = None
    for m in _BREAK.finditer(t):
        last = m
    if last is not None:
        t = t[last.end():]                  # the recording stopped: only what was said after it is answered by the next turn
    q = plain(t)
    if "?" not in q or len(q) < Q_MIN:
        return None, ("break" if last is not None and "?" in raw else "none")
    qm = q.rfind("?")
    bare = t.replace("*", "")
    if (_READ_MARK.search(bare) or _WORDS_READ.search(bare) or _open_quote(q, qm) > QUOTE_READ
            or (q[:1] in "\"“" and (len(q) > Q_MAX or _open_quote(q, len(q))))):
        # a translation, purport or letter is being read aloud: only what the reader adds after it can be a question
        cut = max(q.rfind("”"), q.rfind('"'))
        rest = q[cut + 1:].strip(" .)]") if cut >= 0 and not _open_quote(q, len(q)) else ""
        if "?" not in rest or len(rest) < Q_MIN:
            return None, "reading"
        q = rest
    q2 = question_text(q)
    if not q2:
        return None, "statement"
    if len(q) > Q_LONG and _TAIL_NOISE.sub("", q).rstrip().rstrip("\"'”’) ")[-1:] != "?":
        return None, "long"
    last_q = q2[:q2.rfind("?")]
    sent = last_q[max(last_q.rfind(". "), last_q.rfind("? "), last_q.rfind("! ")) + 1:]
    if _TO_ROOM.match(squash(re.sub(r"[^a-z ]+", " ", fold(sent)))):
        return None, "room"                 # "Are there any questions?" is said to the audience
    if _NO_QUESTION.match(squash(re.sub(r"[^a-z ]+", " ", _ADDRESS.sub(" ", fold(_NOTE.sub(" ", q2)))))):
        return None, "none"                 # "Śrīla Prabhupāda?", "I beg your pardon?", "[indistinct]?"
    return q2, None


def answer_of(raw):
    """(Śrīla Prabhupāda's words up to the first break of the recording, None) or (None, why they are not an answer)."""
    m = _BREAK.search(raw)
    a = plain(raw[:m.start()] if m else raw)
    if not a:
        return None, "break"
    if _ASKED_BACK.match(a):
        return None, "askedBack"            # "Hmm?" — he did not hear; the question is asked again in the next turn
    if not re.search(r"\w", _NOTE.sub(" ", a)):
        return None, "noWords"              # "[Hindi]", "[indistinct]": the answer is not in the transcript
    return a, None


def authority(d):
    ap = d.get("authority_profile") or {}
    return ap.get("authority_code") or "unknown", ap.get("verification_status") or "unknown"


def read_override(name):
    """One reviewed list of scripts/overrides/ as a dict ({} when the file is not there or cannot be read)."""
    try:
        with open(os.path.join(OVERRIDES, name), encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def prose_text_of(d):
    return d.get("full_chapter_text") or d.get("full_text") or "\n\n".join((c.get("text") or "") for c in (d.get("chunks") or []))


def prose_unit_text(code, stem):
    """The text of one prose unit, read again from the mirror ("" when the file is not there)."""
    try:
        with open(os.path.join(MIRROR, "other_texts", code, stem + ".json"), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return ""
    return prose_text_of(d) if isinstance(d, dict) else ""


EVIDENCE_END, EVIDENCE_START = 600, 300   # "at": "end" / "start" — how far from the end / the start a signature may stand


def authorship(prose):
    """scripts/overrides/authorship.json: pieces printed in a book of Śrīla Prabhupāda's that somebody else wrote (a
    foreword signed by the publishers, a newspaper article, a prologue by Bhaktivinoda Ṭhākura), while the source file
    carries his authorship and the first authority code for the whole book.  →  ({unit id: entry to apply}, report)

    Every entry is checked against the mirror at every build:
      · the unit exists, and the entry names an author and a tier;
      · the file still carries the code the entry corrects (`filed`) — when the source has been put right the entry
        is not applied any more (the file's own code rules again) and is listed under noLongerNeeded;
      · every piece of evidence — the signature at the end of the text, a heading at its start, a sentence of the
        editors anywhere in it (or in the unit named) — is still found where the entry says. A piece that is not
        found is listed under problems; the entry stays applied (it was reviewed by a person), the build warns."""
    table = read_override("authorship.json")
    by_id = {r["id"]: r for r in prose}
    apply = {}
    report = {"list": "scripts/overrides/authorship.json", "entries": len(table), "applied": 0, "words": 0, "byTier": {},
              "noLongerNeeded": [], "problems": []}
    texts = {}

    def text_of(uid):
        if uid not in texts:
            r = by_id.get(uid)
            texts[uid] = prose_unit_text(r["code"], uid).strip() if r else None
        return texts[uid]

    for uid in sorted(table):
        e = table[uid]
        if not isinstance(e, dict) or not squash(str(e.get("author") or "")) or not squash(str(e.get("tier") or "")):
            report["problems"].append({"unit": uid, "problem": "the entry names no author or no tier — not applied"})
            continue
        r = by_id.get(uid)
        if not r:
            report["problems"].append({"unit": uid, "problem": "no such prose unit in the mirror — not applied"})
            continue
        filed = e.get("filed")
        if filed and r["au"] != filed:
            report["noLongerNeeded"].append({"unit": uid, "corrects": filed, "fileSaysNow": r["au"]})
            continue
        evidence = e.get("evidence") if isinstance(e.get("evidence"), list) else []
        if not evidence:
            report["problems"].append({"unit": uid, "problem": "the entry gives no evidence from the text"})
        for ev in evidence:
            src = ev.get("unit") or uid
            want = ev.get("text") or ""
            t = text_of(src)
            if t is None:
                report["problems"].append({"unit": uid, "problem": "evidence names a unit that is not in the mirror: %s" % src})
                continue
            at = ev.get("at") or "any"
            where = t[-EVIDENCE_END:] if at == "end" else t[:EVIDENCE_START] if at == "start" else t
            if not want or want not in where:
                report["problems"].append({"unit": uid, "problem": "evidence not found %s of %s: %s" % (
                    {"end": "at the end", "start": "at the start"}.get(at, "in the text"), src, trim(want, 80))})
        apply[uid] = {"by": squash(str(e["author"])), "tier": squash(str(e["tier"])), "byNote": squash(str(e.get("note") or "")),
                      "filed": r["au"]}
        report["applied"] += 1
        report["words"] += r["wc"]
        report["byTier"][apply[uid]["tier"]] = report["byTier"].get(apply[uid]["tier"], 0) + 1
    return apply, report


# The line that closes a chapter, in the purport to its last text:
#   Thus end the Bhaktivedanta purports of the Ninth Canto, Seventh Chapter, of the Śrīmad-Bhāgavatam, entitled "The
#   Descendants of King Māndhātā."                                   (Śrīmad-Bhāgavatam: the chapter's title)
#   Thus end the Bhaktivedanta purports to Śrī Caitanya-caritāmṛta, Antya-līlā, Third Chapter, describing the glories of
#   Śrīla Haridāsa Ṭhākura.                                          (Caitanya-caritāmṛta: what the chapter describes)
_CLOSING = re.compile(r"Thus ends?\s+the\s+Bhaktivedanta\s+[Pp]urports?\b[^\n]{0,600}")
_CLOSING_TITLE = re.compile(r"[\"“*]+\s*([^\"“”*]+?)\s*[.,]?\s*[\"”*]+")
_CLOSING_TITLE_END = re.compile(r"[\"“]\s*([^\"“”]+?)\s*[.,]?\s*[\"”]\s*$")


def closing_title(line):
    """The title a closing line states ('entitled "…"', or a quoted title that ends the line), "" when it states none."""
    at = line.find("entitled")
    m = _CLOSING_TITLE.search(line, at) if at >= 0 else _CLOSING_TITLE_END.search(line)
    return squash(m.group(1)) if m else ""


def title_words(t):
    return re.sub(r"[^a-z0-9 ]+", " ", fold(t).replace("'", "").replace("’", "")).split()


def chapter_titles(divisions, verse_by_id):
    """scripts/overrides/chapter_titles.json: chapters whose source files carry a title that is not the chapter's own
    (another chapter's, or one that has nothing to do with it).  →  ({division key: entry to apply}, report)

    Every entry is checked against the mirror at every build: the chapter exists; its files still carry the title the
    entry corrects (`filed`) — when the source has been put right the entry is not applied any more and is listed
    under noLongerNeeded; the evidence (the chapter's own closing line) still stands in the purport of the verse named.
    An entry gives the title to show, or "" with `describes` (the closing line's own words) where the title is not
    stated anywhere in the source: no title is then shown rather than a wrong one."""
    table = read_override("chapter_titles.json")
    apply = {}
    report = {"list": "scripts/overrides/chapter_titles.json", "entries": len(table), "applied": 0, "verseFiles": 0,
              "noLongerNeeded": [], "problems": []}
    for dk in sorted(table):
        e = table[dk]
        dv = divisions.get(dk)
        if not isinstance(e, dict) or not isinstance(e.get("title"), str):
            report["problems"].append({"chapter": dk, "problem": "the entry gives no title (\"\" for none) — not applied"})
            continue
        if not dv:
            report["problems"].append({"chapter": dk, "problem": "no such chapter in the mirror — not applied"})
            continue
        if not squash(e["title"]) and not squash(str(e.get("describes") or "")):
            report["problems"].append({"chapter": dk, "problem": "the entry gives neither a title nor what the chapter describes — not applied"})
            continue
        if e.get("filed") is not None and dv["title"] != squash(e["filed"]):
            report["noLongerNeeded"].append({"chapter": dk, "corrects": e["filed"], "filesSayNow": dv["title"]})
            continue
        evidence = e.get("evidence") if isinstance(e.get("evidence"), list) else []
        if not evidence:
            report["problems"].append({"chapter": dk, "problem": "the entry gives no evidence from the text"})
        for ev in evidence:
            v = verse_by_id.get(ev.get("unit") or "")
            want = squash(ev.get("text") or "")
            if not v or division_key(v["id"]) != dk:
                report["problems"].append({"chapter": dk, "problem": "evidence names a verse that is not of this chapter: %s" % ev.get("unit")})
            elif not want or want not in v["end"]:
                report["problems"].append({"chapter": dk, "problem": "evidence not found in the closing line of %s: %s" % (v["id"], trim(want, 80))})
        apply[dk] = {"title": squash(e["title"]), "describes": squash(str(e.get("describes") or "")), "filed": dv["title"]}
        report["applied"] += 1
        report["verseFiles"] += len(dv["verses"])
    return apply, report


def source_notes(known):
    """scripts/overrides/source_errata.json (kept by the upstream package): source files known to be wrong — shown as
    they are — with one plain sentence per unit that a page may set beside the text until the source is corrected
    (docs/UPSTREAM_REPORT.md lists them all; scripts/overrides/check_source_errata.py checks every place against the
    mirror).  →  ({unit id: note}, report). An entry with no note ("") is not written; `known`: the units of the index."""
    table = read_override("source_errata.json")
    notes, unknown = {}, []
    for u in sorted(table):
        e = table[u]
        note = (e.get("note") or "").strip() if isinstance(e, dict) and isinstance(e.get("note"), str) else ""
        if not note:
            continue
        if u in known:
            notes[u] = note
        else:
            unknown.append(u)
    return notes, {"list": "scripts/overrides/source_errata.json", "entries": len(table), "notes": len(notes),
                   "unknownUnits": unknown}


def parse_verse(d, parts):
    stem = parts[-1][:-5]
    book = parts[1]
    vr = d.get("verse_range") or {}
    tail = num(stem.split("_")[-1])
    v1 = to_int(vr.get("start_verse_num"), d.get("verse_num_start"), d.get("verse_num"), tail)
    v2 = to_int(vr.get("end_verse_num"), d.get("verse_num_end"), v1)
    if v1 is None:
        v1 = tail
    if v2 is None or v2 < v1:
        v2 = v1
    iast = (d.get("verse_text_iast") or d.get("verse_text") or "").strip()
    tr = (d.get("translation") or "").strip()
    purport = d.get("purport_full") or "\n\n".join((p.get("text") or "") for p in (d.get("purport_paragraphs") or []))
    pairs = synonym_pairs(d)
    # first line of every stanza (range files hold several verses separated by blank lines)
    firsts = []
    stanzas = re.split(r"\n\s*\n", iast) if v2 > v1 else [iast]
    for st in stanzas:
        line = st.strip().split("\n")[0].strip().lstrip("*\"'“‘([ ").rstrip("* ")
        if line and line not in firsts:
            firsts.append(line[:140])
    au, ve = authority(d)
    end = None
    for end in _CLOSING.finditer(purport):   # the last one, should a purport hold two
        pass
    return {
        "k": "V", "id": stem, "book": book, "v1": v1, "v2": v2, "ct": squash(d.get("chapter_title") or ""),
        "iast": iast, "tr": tr, "w": wc(iast) + wc(d.get("synonyms_text") or "") + wc(tr) + wc(purport),
        "syn": pairs, "cites": find_cites(purport, cc_ctx=(book == "CC")), "first": firsts, "au": au, "ve": ve,
        "end": squash(end.group(0)) if end else "",
    }


# A2a-09: titles that the source left in the form of a file name ("Lecture BG 02.07-11 - New York", "Lecture SB 05.05.01
# (Hindi)") or with a transcriber's placeholder ("Lecture -- [Hindi--final proofreading pending]") are given the form of
# the other 5,272 titles; the source's title is kept beside it (`ts` in lectures.json). Never the mirror.
_RAW_TITLE = re.compile(r"^(Arrival )?Lecture (BG|SB|CC (?:Adi|Madhya|Antya)) (\d{1,3}(?:\.\d{1,3}){0,2})(?:-(\d{1,3}))?"
                        r"( Hindi| \(Hindi\))?(?: - [^\d()\[\]]+)?$")
_PLACEHOLDER = re.compile(r"^(.*?)\s*(?:--\s*|\bin\s+)?\[(Hindi|Bengali|Hindi and English)--final proofreading pending\]$")


_NOTE_LINE_HEAD = re.compile(r"^[ \t]*[^\n:\[\]()]{1,40}:[ \t]*", re.M)
_BRACKETED = re.compile(r"\[[^\[\]]*\]|\([^()]*\)")


def transcript_note(segs):
    """transcriptNote() of src/features/timeplace/shared.tsx: the source's note when a talk file holds no transcript
    ("" when it holds a speaker's name and nothing else); None when the file holds words outside brackets."""
    text = "\n\n".join(s.get("text") if isinstance(s, dict) and isinstance(s.get("text"), str) else "" for s in segs).replace("*", "")
    body = _NOTE_LINE_HEAD.sub("", text)
    if any(ch.isalpha() for ch in _BRACKETED.sub("", body)):
        return None
    return " ".join(js_trim(n) for n in _BRACKETED.findall(body))


def talk_title(title):
    """The title in the form of the other titles, or None when it has that form already."""
    m = _RAW_TITLE.match(title or "")
    if m:
        book = m.group(2).split()
        name = BOOK_PLAIN[book[0]] + (", %s-līlā" % LILA_LABEL[book[1].upper()] if len(book) > 1 else "")
        nums = ".".join(str(int(x)) for x in m.group(3).split("."))
        if m.group(4):
            nums += "–" + str(int(m.group(4)))
        return "%s %s%s%s" % (name, nums, " in Hindi" if m.group(5) else "", ", Arrival Address" if m.group(1) else "")
    m = _PLACEHOLDER.match(title or "")
    if m and m.group(1):
        return "%s in %s (final proofreading pending)" % (m.group(1), m.group(2))
    return None


def parse_lecture(d, parts):
    stem = parts[-1][:-5]
    m = re.match(r"^(BG|SB|CC|CONV)_v2$", parts[1])
    if not m:
        return None
    segs = d.get("segments") or []
    words = 0
    seg_refs = []
    seg_cites = []
    qa_flag = False
    no_ts = 0
    texts = de_overlap([repair_marks(s.get("text")) if isinstance(s.get("text"), str) else "" for s in segs])
    idxs = []
    src_ids = {}
    for i, s in enumerate(segs):
        idx = s.get("segment_index") if isinstance(s.get("segment_index"), int) else i + 1
        idxs.append(idx)
        w = s.get("word_count")
        words += w if isinstance(w, int) else wc(s.get("text") or "")
        refs = []
        for fld in ("verse_refs", "segment_discussed_refs"):
            for r in s.get(fld) or []:
                if isinstance(r, str) and r not in refs:
                    refs.append(r)
        if refs:
            seg_refs.append([idx, refs])
        # the references written in the transcript itself ("… *dehino 'smin yathā dehe* Bg. 2.13 …"): the two fields
        # above hold about a fifth of the Bhagavad-gītā references of the talks
        cites = find_cites(texts[i], cc_ctx=(m.group(1) == "CC"))
        if cites:
            seg_cites.append([idx, cites])
        if s.get("has_audience_qa"):
            qa_flag = True
        if s.get("timestamp_start") is None:
            no_ts += 1
        for t in s.get("speaker_turns") or []:
            if isinstance(t, dict) and isinstance(t.get("turn_id"), str):
                src_ids.setdefault((idx, compact(clean_turn(t.get("text")))[:40]), t["turn_id"])
    turns, bold_mode = talk_turns(texts, idxs, [s.get("segment_id") for s in segs])
    speakers = Counter()
    qa = []
    stat = Counter()
    whole = None
    used = set()
    nth = Counter()
    for i, t in enumerate(turns):
        kind = t["kind"]
        nth[t["seg"]] += 1
        if kind is None:
            stat["wordsWithoutAMark"] += wc(t["text"])
            continue
        stat["marks"] += 1
        if kind == "P":
            continue
        if kind in ("generic", "cand"):
            speakers[t["label"]] += 1
        else:
            stat[{"hindi": "marksInDevanagari", "joint": "marksOfTwoSpeakers", "mixed": "marksOfPrabhupadaWithOthers"}[kind]] += 1
        if kind not in ("generic", "cand", "joint") or "?" not in t["text"]:
            continue
        if i + 1 >= len(turns) or turns[i + 1]["kind"] != "P":
            continue
        stat["askedAndAnswered"] += 1
        q, why = question_of(t["text"])
        if not q:
            stat["not:" + why] += 1
            continue
        a, why = answer_of(turns[i + 1]["text"])
        if not a:
            stat["not:" + why] += 1
            continue
        q, a = trim_question(q, Q_MAX), trim(a, A_MAX)
        if whole is None:
            whole = plain(" ".join(texts))
        if q.strip("… ") not in whole or a.rstrip("… ") not in whole:
            stat["notOnePieceOfTheTranscript"] += 1   # never expected: a card must be a continuous piece of the talk
            continue
        qid = src_ids.get((t["seg"], compact(plain(t["text"]))[:40]))
        if not qid or qid in used:
            qid = "%s_S%02d_Q%03d" % (stem, t["seg"], nth[t["seg"]])
            stat["idsNew"] += 1
        used.add(qid)
        qa.append([qid, t["seg"], t["who"], q, a, t["label"], plain(t["text"])[:1].islower()])
    llr = d.get("lecture_level_refs") or {}
    ll = []
    for fld in ("lecture_topic_refs", "detected_cited_refs"):
        for r in llr.get(fld) or []:
            if isinstance(r, str) and r not in ll:
                ll.append(r)
    tl = [r for r in (llr.get("lecture_topic_refs") or []) if isinstance(r, str)]
    title = squash(d.get("lecture_title") or d.get("raw_title") or stem)
    title = re.sub(r"\.txt$", "", re.sub(r"^\d{6}[a-z]?\s*-\s*", "", title)) or title  # raw file names used as titles
    shown = talk_title(title)
    au, ve = authority(d)
    return {
        "k": "L", "id": stem, "col": m.group(1), "t": shown or title, "ts": title if shown else None,
        "d": d.get("date_iso"), "loc": d.get("location"), "cat": d.get("lecture_category_type") or "unknown",
        "wc": words, "ns": len(segs), "seg_refs": seg_refs, "seg_cites": seg_cites, "ll": ll, "tl": tl, "qa": qa_flag,
        "speakers": dict(speakers), "bold": bold_mode, "qa_items": qa, "qa_stat": dict(stat), "no_ts": no_ts, "au": au, "ve": ve,
        "sk": sketch([s.get("text") or "" for s in segs if isinstance(s, dict)]), "nt": transcript_note(segs),
        "iid": (segs[0].get("lecture_id") if segs and isinstance(segs[0], dict) else None) or d.get("lecture_id") or stem,
    }


_SALUT = re.compile(r"^(?:my\s+)?(?:dear|dearest|respected|beloved|to\s+whom)\b[^\n]{0,80}$", re.I)


def parse_letter(d, parts):
    stem = parts[-1][:-5]
    md = d.get("metadata") or {}
    body = d.get("body_text") or ""
    ps = d.get("postscript") or ""
    rest = body.lstrip()
    sal = (md.get("salutation") or "").strip()
    if sal and rest.startswith(sal):
        rest = rest[len(sal):]
    else:
        first, _, tail = rest.partition("\n")
        if _SALUT.match(first.strip()) and tail.strip():
            rest = tail
    w = d.get("word_count")
    au, ve = authority(d)
    return {
        "k": "T", "id": stem, "d": md.get("date_written"), "loc": md.get("place_written"),
        # the words of the postscript count: 1,270 letters have one, and in 67 the source filed the letter itself there
        "to": md.get("recipient_name"), "wc": (w if isinstance(w, int) else wc(body)) + wc(ps),
        "addr": md.get("recipient_address") if isinstance(md.get("recipient_address"), str) else "",
        "sn": trim(rest.replace("*", ""), SNIPPET_MAX), "cites": find_cites(body + "\n" + ps),
        "unres": md.get("is_reply_to") == "UNRESOLVED_REPLY", "au": au, "ve": ve,
    }


def parse_prose(d, parts):
    stem = parts[-1][:-5]
    code = parts[1]
    text = prose_text_of(d)
    n = d.get("chapter_number")
    if not isinstance(n, int) or isinstance(n, bool) or n <= 0:
        m = re.search(r"_(?:CH|TEXT_?|CHAPTER_?)(\d+)", stem)
        n = int(m.group(1)) if m else None
    title = squash(d.get("chapter_title") or d.get("section") or "")
    if title.islower():
        title = title.capitalize()
    if not title:
        title = stem[len(code) + 1:].replace("_", " ").title() if stem.startswith(code + "_") else stem.replace("_", " ").title()
    w = d.get("word_count")
    au, ve = authority(d)
    return {
        "k": "B", "id": stem, "code": code, "bt": squash(d.get("book_title") or code), "n": n, "title": title,
        "wc": w if isinstance(w, int) else wc(text), "cites": find_cites(text), "au": au, "ve": ve,
    }


def parse_song(d, parts):
    """A song file, for the totals only (the song pages have their own index: scripts/build_songs.py)."""
    stem = parts[-1][:-5]
    au, ve = authority(d)
    sp = d.get("song_profile") if isinstance(d.get("song_profile"), dict) else {}
    lp = d.get("lyric_authority_profile") if isinstance(d.get("lyric_authority_profile"), dict) else {}
    w = d.get("word_count")
    books = [m.get("work_id") for m in (sp.get("book_memberships") or []) if isinstance(m, dict) and m.get("work_id")]
    return {
        "k": "S", "id": stem, "wc": w if isinstance(w, int) else wc(d.get("full_chapter_text") or ""), "au": au, "ve": ve,
        "lyric": lp.get("authority_code") or "unknown", "ext": d.get("extraction_status") or "unknown",
        "n": len(d.get("stanza_index") or []), "aid": sp.get("author_id") or lp.get("author_id") or "",
        "books": books or ([d["book_code"]] if d.get("book_code") else []),
    }


def parse_file(rel):
    with open(os.path.join(MIRROR, rel), "rb") as f:
        raw = f.read()
    sha = hashlib.sha256(raw).hexdigest()
    rec = None
    parts = rel.split("/")
    if rel.endswith(".json") and len(parts) >= 2:
        try:
            d = json.loads(raw)
            if not isinstance(d, dict):
                raise ValueError("top level is not an object")
            top = parts[0]
            if top == "verses" and len(parts) == 3 and parts[1] in BOOK_ORDER:
                rec = parse_verse(d, parts)
            elif top == "lectures" and len(parts) == 3:
                rec = parse_lecture(d, parts)
            elif top == "letters" and len(parts) == 2:
                rec = parse_letter(d, parts)
            elif top == "other_texts" and len(parts) == 3:
                rec = parse_prose(d, parts)
            elif top == "songs" and len(parts) == 2:
                rec = parse_song(d, parts)
        except Exception as e:  # noqa: BLE001 - a broken file must not stop the build
            rec = {"k": "ERR", "id": rel, "err": "%s: %s" % (type(e).__name__, e)}
    return rel, sha, len(raw), rec


# --------------------------------------------------------------------------- places
# name, country, lat, lng, aliases
PLACES = [
    ("Los Angeles", "USA", 34.0522, -118.2437, ["LA", "L.A.", "Los Angeles, California"]),
    ("Vṛndāvana", "India", 27.5650, 77.6593, ["Vrindaban", "Vrindavan", "Vrndavana", "Vrndavan", "Vrindavana", "Brindaban", "Brindavan", "Krishna Balaram Mandir", "Krsna Balarama Mandir", "Raman Reti",
                                             "Shanti Kutir"]),  # the 1956 letter headed "Shanti Kutir" continues ", Vrindaban"
    ("Bombay", "India", 19.0760, 72.8777, ["Mumbai", "Juhu", "Juhu Beach", "Hare Krsna Land", "Hare Krishna Land"]),
    ("New York", "USA", 40.7128, -74.0060, ["New York City", "NYC", "N.Y.", "Brooklyn"]),
    ("Māyāpur", "India", 23.4232, 88.3883, ["Mayapur", "Mayapura", "Sridhama Mayapur", "Sridham Mayapur", "Sri Mayapur", "Sri Mayapura"]),
    ("London", "UK", 51.5074, -0.1278, []),
    ("Bhaktivedanta Manor", "UK", 51.6686, -0.3306, ["Letchmore Heath", "Herts", "Hertfordshire", "The Manor"]),
    ("Tittenhurst", "UK", 51.3936, -0.6481, ["Tittenhurst Park", "Tittenhurst House", "Ascot", "Ascott"]),
    ("Calcutta", "India", 22.5726, 88.3639, ["Kolkata"]),
    ("Honolulu", "USA", 21.3069, -157.8583, ["Hawaii"]),
    ("Hyderabad", "India", 17.3850, 78.4867, []),
    ("San Francisco", "USA", 37.7749, -122.4194, ["San Francisco Calif."]),
    ("New Vrindaban", "USA", 39.9653, -80.6078, ["New Vrindavan", "New Vrndavana", "New Vrindavana", "New Vrndavan", "Moundsville", "West Virginia"]),
    ("Montreal", "Canada", 45.5017, -73.5673, []),
    ("Delhi", "India", 28.6139, 77.2090, ["New Delhi"]),
    ("Tokyo", "Japan", 35.6762, 139.6503, []),
    ("Seattle", "USA", 47.6062, -122.3321, []),
    ("Boston", "USA", 42.3601, -71.0589, ["Allston"]),
    ("Nairobi", "Kenya", -1.2921, 36.8219, []),
    ("Melbourne", "Australia", -37.8136, 144.9631, []),
    ("Allahabad", "India", 25.4358, 81.8463, ["Prayaga", "Prayag", "Kumbha Mela", "Kumbha-mela"]),
    ("Paris", "France", 48.8566, 2.3522, []),
    ("Sydney", "Australia", -33.8688, 151.2093, []),
    ("Dallas", "USA", 32.7767, -96.7970, []),
    ("Arlington", "USA", 32.7357, -97.1081, ["Arlington, Texas"]),  # 1972-09-13, between two Dallas days
    ("Ahmedabad", "India", 23.0225, 72.5714, []),
    ("Hamburg", "Germany", 53.5511, 9.9937, []),
    ("Perth", "Australia", -31.9505, 115.8605, []),
    ("Johannesburg", "South Africa", -26.2041, 28.0473, []),
    ("Surat", "India", 21.1702, 72.8311, []),
    ("Columbus", "USA", 39.9612, -82.9988, ["Colombus"]),
    ("Gorakhpur", "India", 26.7606, 83.3732, ["Gorakphur"]),
    ("Tehran", "Iran", 35.6892, 51.3890, ["Teheran"]),
    ("Denver", "USA", 39.7392, -104.9903, []),
    ("India", "India", 22.0, 79.0, []),
    ("Mexico City", "Mexico", 19.4326, -99.1332, ["Mexico"]),
    ("Chicago", "USA", 41.8781, -87.6298, ["Evanston"]),
    ("Nellore", "India", 14.4426, 79.9865, []),
    ("Bhubaneswar", "India", 20.2961, 85.8245, ["Bhuvane", "Bhuvanesvara", "Bhavanesvara", "Bhubaneshwar", "Bhuvaneswar", "Bhuvaneshwar"]),
    ("Detroit", "USA", 42.3314, -83.0458, []),
    ("Philadelphia", "USA", 39.9526, -75.1652, []),
    ("Chandigarh", "India", 30.7333, 76.7794, []),
    ("Navadvīpa", "India", 23.4070, 88.3650, ["Navadvipa", "Nabadwip", "Navadwip"]),
    ("Auckland", "New Zealand", -36.8485, 174.7633, []),
    ("Amritsar", "India", 31.6340, 74.8723, []),
    ("Mombasa", "Kenya", -4.0435, 39.6682, ["Mombassa"]),
    ("Jaipur", "India", 26.9124, 75.7873, []),
    ("Amsterdam", "Netherlands", 52.3676, 4.9041, []),
    ("Geneva", "Switzerland", 46.2044, 6.1432, []),
    ("Rome", "Italy", 41.9028, 12.4964, []),
    ("Toronto", "Canada", 43.6532, -79.3832, []),
    ("Mauritius", "Mauritius", -20.2000, 57.5000, []),
    ("Buffalo", "USA", 42.8864, -78.8784, []),
    ("Indore", "India", 22.7196, 75.8577, []),
    ("Berkeley", "USA", 37.8715, -122.2730, []),
    ("Madras", "India", 13.0827, 80.2707, ["Chennai"]),
    ("West Bengal", "India", 22.9868, 87.8550, []),
    ("Frankfurt", "Germany", 50.1109, 8.6821, []),
    ("Hong Kong", "Hong Kong", 22.3193, 114.1694, []),
    ("Tirupati", "India", 13.6288, 79.4192, []),
    ("Washington, D.C.", "USA", 38.9072, -77.0369, ["Washington D.C.", "Washington DC", "Washington"]),
    ("Malaysia", "Malaysia", 4.2105, 101.9758, []),
    ("Kuala Lumpur", "Malaysia", 3.1390, 101.6869, []),
    ("Caracas", "Venezuela", 10.4806, -66.9036, []),
    ("New Māyāpur", "France", 47.1300, 1.4400, ["New Mayapur", "New Mayapura", "Indre", "Valencay"]),
    ("Durban", "South Africa", -29.8587, 31.0218, []),
    ("England", "UK", 52.3555, -1.1743, ["U.K.", "UK", "United Kingdom"]),
    ("Moscow", "Russia", 55.7558, 37.6173, []),
    ("Mathura", "India", 27.4924, 77.6737, []),
    ("Kanpur", "India", 26.4499, 80.3319, ["Cawnpore"]),
    ("Stinson Beach", "USA", 37.9005, -122.6444, []),
    ("Kenya", "Kenya", -0.0236, 37.9062, []),
    ("Manila", "Philippines", 14.5995, 120.9842, []),
    ("Miami", "USA", 25.7617, -80.1918, []),
    ("Orissa", "India", 20.9517, 85.0985, []),
    ("Jhansi", "India", 25.4484, 78.5685, []),
    ("Cuttack", "India", 20.4625, 85.8830, []),
    ("Long Branch", "USA", 40.3043, -73.9924, []),
    ("Santa Fe", "USA", 35.6870, -105.9378, []),
    ("Nasik", "India", 19.9975, 73.7898, []),
    ("Japan", "Japan", 36.2048, 138.2529, []),
    ("Australia", "Australia", -25.2744, 133.7751, []),
    ("Jakarta", "Indonesia", -6.2088, 106.8456, []),
    ("Zurich", "Switzerland", 47.3769, 8.5417, []),
    ("Stockholm", "Sweden", 59.3293, 18.0686, []),
    ("Uppsala", "Sweden", 59.8586, 17.6389, ["Uppsala University", "Uppsala University, Stockholm"]),
    ("Laguna Beach", "USA", 33.5427, -117.7854, []),
    ("France", "France", 46.2276, 2.2137, []),
    ("Nadia", "India", 23.4700, 88.5500, []),
    ("Rishikesh", "India", 30.0869, 78.2676, ["Hrsikesa", "Hrishikesh", "Hrsikesh"]),
    ("Germany", "Germany", 51.1657, 10.4515, []),
    ("Sanand", "India", 22.9922, 72.3817, []),
    ("Visakhapatnam", "India", 17.6868, 83.2185, ["Vizag", "Vishakhapatnam"]),
    ("Fiji", "Fiji", -17.7134, 178.0650, []),
    ("Lautoka", "Fiji", -17.6169, 177.4505, []),
    ("Jagannātha Purī", "India", 19.8135, 85.8312, ["Jagannatha Puri", "Puri"]),
    ("Aligarh", "India", 27.8974, 78.0880, []),
    ("Gainesville", "USA", 29.6516, -82.3248, []),
    ("Pittsburgh", "USA", 40.4406, -79.9959, []),
    ("Glasgow", "UK", 55.8642, -4.2518, []),
    ("Baltimore", "USA", 39.2904, -76.6122, []),
    ("New Orleans", "USA", 29.9511, -90.0715, []),
    ("Wheeling", "USA", 40.0640, -80.7209, []),
    ("Wardha", "India", 20.7453, 78.6022, []),
    ("Poona", "India", 18.5204, 73.8567, ["Pune"]),
    ("Bad Homburg", "Germany", 50.2268, 8.6182, []),
    ("Birnagar", "India", 23.2410, 88.5590, []),
    ("Kyoto", "Japan", 35.0116, 135.7681, []),
    ("Haridaspur", "India", 23.0400, 88.8800, []),
    ("Port Royal", "USA", 40.5334, -77.3886, []),
    ("San Diego", "USA", 32.7157, -117.1611, []),
    ("Atlanta", "USA", 33.7490, -84.3880, []),
    ("Hamilton", "Canada", 43.2557, -79.8711, []),
    ("Vancouver", "Canada", 49.2827, -123.1207, []),
    ("Ottawa", "Canada", 45.4215, -75.6972, []),
    ("Portland", "USA", 45.5152, -122.6784, []),
    ("Houston", "USA", 29.7604, -95.3698, []),
    ("St. Louis", "USA", 38.6270, -90.1994, ["Saint Louis", "St Louis"]),
    ("Santa Cruz", "USA", 36.9741, -122.0308, []),
    ("Lusaka", "Zambia", -15.3875, 28.3228, []),
    ("Singapore", "Singapore", 1.3521, 103.8198, []),
    ("Bangkok", "Thailand", 13.7563, 100.5018, []),
    ("Colombo", "Sri Lanka", 6.9271, 79.8612, []),
    ("Kathmandu", "Nepal", 27.7172, 85.3240, []),
    ("Dacca", "Bangladesh", 23.8103, 90.4125, ["Dhaka"]),
    ("Lucknow", "India", 26.8467, 80.9462, []),
    ("Benares", "India", 25.3176, 82.9739, ["Varanasi", "Banaras", "Kasi"]),
    ("Agra", "India", 27.1767, 78.0081, []),
    ("Bangalore", "India", 12.9716, 77.5946, []),
    ("Baroda", "India", 22.3072, 73.1812, ["Vadodara"]),
    ("Hardwar", "India", 29.9457, 78.1642, ["Haridwar", "Hardwar"]),
    ("Kurukṣetra", "India", 29.9695, 76.8783, ["Kuruksetra", "Kurukshetra"]),
    ("Dvārakā", "India", 22.2442, 68.9685, ["Dvaraka", "Dwarka"]),
    ("Berlin", "Germany", 52.5200, 13.4050, []),
    ("Heidelberg", "Germany", 49.3988, 8.6724, []),
    ("Copenhagen", "Denmark", 55.6761, 12.5683, []),
    ("Edinburgh", "UK", 55.9533, -3.1883, []),
    ("Oxford", "UK", 51.7520, -1.2577, []),
    ("Birmingham", "UK", 52.4862, -1.8904, []),
    ("Manchester", "UK", 53.4808, -2.2426, []),
    ("Brisbane", "Australia", -27.4698, 153.0251, []),
    ("Christchurch", "New Zealand", -43.5321, 172.6362, []),
    ("Suva", "Fiji", -18.1248, 178.4501, []),
    ("Dar es Salaam", "Tanzania", -6.7924, 39.2083, []),
    ("Cape Town", "South Africa", -33.9249, 18.4241, []),
    ("Buenos Aires", "Argentina", -34.6037, -58.3816, []),
    ("Rio de Janeiro", "Brazil", -22.9068, -43.1729, []),
    ("Sao Paulo", "Brazil", -23.5505, -46.6333, []),
]
JUNK_PLACES = {"", "unknown", "unknownplace", "unknownlocation", "na", "none", "null", "from", "camp", "newsletter", "iskcon",
               "iskconinc", "themacmillancompany", "railwaycircularroad", "iskconfort", "tbd", "undated"}

# Names that say only in which country, state or district a talk was given or a letter written — no town. The record says
# no more, so each stays a "place" with its talks and letters; but it is not a point on the map (the middle of India or of
# Australia is not where anything happened): places.json gives it `region: true`, its `kind` and no coordinates. On the
# journey a day known only so belongs to the stay around it when a town of that country stands before or after it
# (Māyāpur · "West Bengal" · Māyāpur is one stay in Māyāpur, not two journeys); it is a stop of its own only where no
# such town is near (Melbourne · "Fiji" · Honolulu). Hong Kong and Mauritius are one town and one small island: points.
REGION_PLACES = {**{c: "country" for c in ("India", "Germany", "England", "Australia", "France", "Japan", "Kenya", "Malaysia", "Fiji")},
                 "Orissa": "state", "West Bengal": "state", "Nadia": "district"}
_PLACE_BY_ALIAS = {}
_PREFIX_ALIASES = []
for _row in PLACES:
    for _a in [_row[0]] + _row[4]:
        _PLACE_BY_ALIAS[compact(_a)] = _row
        _f = squash(re.sub(r"[^a-z0-9 ]+", " ", fold(_a)))
        if len(_f) >= 5:
            _PREFIX_ALIASES.append((_f, _row))
_PREFIX_ALIASES.sort(key=lambda x: -len(x[0]))


def _match_place(s):
    row = _PLACE_BY_ALIAS.get(compact(s))
    if row:
        return row
    f = fold(s)
    f_sp = re.sub(r"[^a-z0-9 ]", " ", f)
    for alias, row in _PREFIX_ALIASES:
        if f_sp.startswith(alias):
            nxt = s[len(alias):len(alias) + 1]
            if len(alias) >= 6 or not nxt or not nxt.islower():
                return row
    return None


def norm_place(raw):
    """raw location string -> (slug, name, country, lat, lng) or None when unknown."""
    if not isinstance(raw, str):
        return None
    s = squash(raw).strip(" ,.;:-—")
    if compact(s) in JUNK_PLACES or fold(s).startswith("unknown"):
        return None
    s2 = re.sub(r"^iskcon\s+", "", s, flags=re.I).strip()
    if compact(s2) in JUNK_PLACES:
        return None
    row = _match_place(s2)
    if not row and "," in s2:
        head, tail = s2.split(",", 1)[0].strip(), s2.rsplit(",", 1)[1].strip()
        row = _PLACE_BY_ALIAS.get(compact(head)) or _PLACE_BY_ALIAS.get(compact(tail))
    if row:
        return (slugify(row[0]), row[0], row[1], row[2], row[3])
    name = s2.title() if s2.isupper() else s2
    slug = slugify(name)
    if not slug:
        return None
    return (slug, name, "", None, None)


def haversine(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371.0 * 2 * math.asin(min(1.0, math.sqrt(h)))


# --------------------------------------------------------------------------- people
_HONORIFIC = re.compile(r"^(?:mr|mrs|ms|miss|sriman|srimati|shriman|shrimati|sm)\b\.?\s+")
_SUFFIX = re.compile(r"\s+(?:dasa|das|dasadhikari|dasa adhikari|das adhikari|adhikari|adhikary|das adhikary|brahmacari|brahmachari|brahmachary|das brahmachary|dasa brahmacari|prabhu)$")
PERSON_ALIAS = {"hansadutta": "hamsaduta", "hansadutt": "hamsaduta", "hamsadutta": "hamsaduta",
                "kirtananandamaharaja": "kirtanananda"}
# Addresses of people's pages that were published before the talks were read from the transcript text: the name now
# shown has another spelling ("Nanda-kiśora" for "Nandakisora"), the address of the page stays.
PERSON_SLUG = {"nandakisora": "nandakisora", "kirtima": "kirti-ma", "harivallabha": "hari-vallabha", "srutikirti": "sruti-kirti"}
_ORG_WORDS = set("manager bank agent company corporation president presidents secretary ministry sons daughters boys girls others "
                 "devotees party trustees associates of unknown date place mr mrs dr sir messrs the all whom concern editor "
                 "director office officer department temple iskcon society members students friends prabhus library".split())
GENERIC_WORDS = set("""a an the another other others young old elderly american english british indian german french italian japanese
african australian swedish dutch spanish mexican russian chinese iranian persian canadian black white hindi bengali first second
third woman women lady ladies male female man men gentleman gentlemen boy boys girl girls child children kid kids student students
devotee devotees guest guests reporter reporters interviewer interviewers journalist journalists press pressman professor professors
doctor doctors dr scholar scholars ambassador mother father priest priests jesuit monk nun visitor visitors audience all everyone
crowd people person someone somebody unknown unidentified voice voices speaker questioner passerby policeman police officer driver
pilot stewardess waiter secretary translator interpreter host hostess announcer narrator moderator chairman president principal
teacher lawyer judge mayor minister governor engineer scientist psychologist psychiatrist philosopher poet author editor
photographer cameraman pandit pujari brahmana sannyasi swami yogi sadhu hippie tourist neighbor neighbour farmer worker servant
cook nurse dentist chemist artist musician singer member members life disciple disciples brahmacari brahmacaris couple husband
wife son daughter brother sister friend friends uncle aunt tv radio news newspaper television tape background off camera mic in of
and mr mrs sir madam christian muslim hindu catholic cardinal bishop reverend rev public school gurukula temple commander general
captain colonel major inspector commissioner official clerk manager director advocate landlord devotees' lady's man's with
translating translation hindi kid passers by onlooker onlookers shopkeeper customer airport immigration customs tourist-guide guide
several many some two three group everybody together chorus congregation lecturer karmi mayavadi indians americans
question questions translated translator translating
caller callers passer frenchman banker bicyclist golfers impersonalist organizer spokesman leader assistant baby local locals
representative rep councillor city chief cid church theology yoga mensa guild new older irish malaysian mauritius scottish swiss
indonesian south sankirtana initiate various or mataji bhakta bhaktin buddhist jain muni pastor pastors introduction
follower distance from foreman coordinator event vendor on boat resident responds recites""".split())
_FEMALE_TITLE = re.compile(r"^(?:mrs|ms|miss|srimati|shrimati|smt|madame|mme|mlle|lady)\b\.?\s+")


_PARENS = re.compile(r"\s*\([^)]*\)?")
_FILLER = {"others", "other", "etc", "all others", "other trustees", "friends", "boys", "girls", "all", "company", "associates"}


# a title before a name ("Mr. Kimmel, Mrs. Kimmel" is a list of two people); a title alone, or the letters after a name
# ("Mr.", "M.A.", "Ph.D."), is no name
_LIST_TITLE = re.compile(r"^(?:mr|mrs|ms|miss|dr|prof|sri|srimati|sriman|smt)\.?\s+(?=\S)")
_LETTERS_ONLY = re.compile(r"^(?:[a-z]{1,3}\.){1,3}$|^(?:mr|mrs|ms|miss|dr|prof|sri|srimati|sriman|smt|esq|jr|sr)\.?$")


def _name_like(p):
    f = fold(p).strip()
    if _LETTERS_ONLY.match(f) or re.fullmatch(r"(?:[A-Z]{1,5}\.?\s*)+", p.strip()):
        return False
    f = _LIST_TITLE.sub("", f)
    return (1 <= len(p.split()) <= 3 and len(p) >= 3 and not re.search(r"\d|\.\.\.|…", p)
            and not (set(re.findall(r"[a-z]+", f)) & _ORG_WORDS))


def _cut_tail(raw):
    """(the recipient string is cut by "...", the cut last name without the dots or "" when the cut fell inside its
    brackets or after a comma) — the source cuts recipient_name at 242 characters."""
    s = squash(raw or "").rstrip()
    if not (s.endswith("...") or s.endswith("…")):
        return False, ""
    last = re.split(r"\s*(?:,|\band\b|&)\s*", s)[-1]
    if "(" in last:
        return True, ""                  # "Lilasakti (Linda Forkas...": the name stands whole before the brackets
    return True, last.rstrip(".… ").strip()


def person_parts(raw, known=None):
    """Split a recipient string into individual names when it is clearly a list of people. With `known` (identity keys
    of people named elsewhere): a line that also holds an office, a group or an address ("ISKCON Calcutta, Subala,
    Madhudvisa, …", "Name, 1234 Street, Los Angeles") gives the names of the people it lists, if any. A list cut by
    "..." is read without the cut last name (cut_list_more() completes it from the address)."""
    s = squash(raw or "")
    s = re.split(r"\s+[—–]\s+", s)[0].strip(" ,;")
    if not s:
        return ["Unknown"]
    plain = squash(_PARENS.sub(" ", s)).strip(" ,;")
    if plain and re.search(r",|\band\b|&", plain):
        parts = [p.strip() for p in re.split(r"\s*(?:,|\band\b|&)\s*", plain) if p.strip()]
        if _cut_tail(s)[0] and len(parts) > 2 and re.search(r"(?:\.\.\.|…)$", parts[-1]):
            parts = parts[:-1]
        names = [p for p in parts if fold(p).strip(". ") not in _FILLER]
        if names and len(parts) >= 2 and all(_name_like(p) for p in names):
            return names
        if known is not None and len(parts) >= 2:
            listed = [p for p in names if _name_like(p) and compact(person_base(p)) in known]
            if len(listed) >= 2 or (listed and listed[0] == names[0]):
                return listed
            if _name_like(parts[0]) and any(re.search(r"\d", p) for p in parts[1:]):
                return [parts[0]]                  # a name, then the address
    return [s]


_ADDR_TITLE = re.compile(r"^(?:(?:sri|srimati|sriman|prabhu|mr|mrs|dr)\.?\s+)+", re.I)


def cut_list_more(raw, addr, parts, known):
    """The names of a recipient list cut by "..." that go on in the address (A2b-25): the cut name completed from it
    ("Dhru..." → Dhruvananda, "Debaki Dulal ..." → Debaki Dulal Datta); where the address repeats the list after
    "TO:", the names after the cut one; in a list of "Name (legal name)", the names before the brackets that go on at
    the head of the address; else the names of the address known elsewhere (`known`)."""
    cut, tail = _cut_tail(raw)
    if not cut or not addr:
        return []
    have = {compact(person_base(p)) for p in parts}
    more = []

    def add(nm):
        nm = squash(_ADDR_TITLE.sub("", nm.strip(" ,;:")))
        k = compact(person_base(nm))
        if nm and k and k not in have and _name_like(nm):
            have.add(k)
            more.append(nm)
    head, again = (re.split(r"\bTO\b:?", addr, maxsplit=1) + [""])[:2]
    again_parts = [squash(x) for x in re.split(r"\s*,\s*", squash(_PARENS.sub(" ", again))) if squash(x)]
    pieces = [squash(_ADDR_TITLE.sub("", x)) for x in re.split(r"\s*,\s*", squash(_PARENS.sub(" ", addr))) if squash(x)]
    done = False
    if len(tail) >= 3:
        ft = fold(tail)
        hit = next((j for j, x in enumerate(again_parts) if fold(x).startswith(ft) and len(x) > len(tail)), None)
        if hit is not None and again_parts and compact(person_base(again_parts[0])) == compact(person_base(parts[0])):
            for x in again_parts[hit:]:          # the address repeats the list: the cut name and those after it
                add(x)
            done = True
        else:
            m = re.search(r"(?<![\w-])%s[\w-]*(?:\s+[A-Z][\w-]*)?" % re.escape(tail), addr)
            if m and len(m.group(0).rstrip()) > len(tail):
                add(m.group(0))                  # the cut name, completed
    if not done and "(" in raw:
        named = re.findall(r"([A-Z][\w-]*(?:\s+[A-Z][\w-]*)?)\s*\(", head)
        if named:
            for nm in named:                     # "Santanandi (Stephani Swartz), Vikramini (…)": the names before the brackets
                add(nm)
            done = True
    if not done:
        for x in pieces:
            if _name_like(x) and compact(person_base(x)) in known:
                add(x)
    return more


def person_base(name):
    """Normalised (folded) form used to build the identity key and the slug."""
    f = fold(_PARENS.sub(" ", name))
    f = squash(re.sub(r"[^a-z0-9.' -]+", " ", f))
    f = re.sub(r"\s+\d+$", "", f)
    if " and " not in f:
        for _ in range(2):
            f = _HONORIFIC.sub("", f)
    return f.strip(" .,-")


_STARTERS = set("""just that this the there and but so it he she we you they then now here because or if in as only one another
simply whatever somebody exactly therefore text next these those his her their our my your i is are was were what when where why
how who which not no yes any some every everything similarly also even still such at by for from on to with without after before
again always never sometimes suppose try let do don't does can cannot should would will may must have has had either neither both
each many much more most same actually generally unfortunately however although though unless until while since thus hence
otherwise anyway anyone anything nobody nothing something whether like real begin clear inquiring mind sleeping initiate take
see come give make say says said tell ask chant hear read know think understand example question answer verse purport
translation synonyms note point first second third fourth fifth sixth seventh last finally everywhere nowhere whoever whenever
wherever everyone someone somehow instead indeed certainly naturally practically especially similarly originally formerly later
today tomorrow yesterday nowadays once twice thrice kindly please thank thanks sorry well okay ok oh ah hmm""".split())
_NUMBER_WORDS = set("""zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen
eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand""".split())
_LOWER_OK = set("""dasa dasi devi das de van von der la le di da del bin al mataji prabhu maharaja maharaj swami gosvami goswami or
and of the""".split())
CONV_CATS = {"room_conversation", "morning_walk", "interview", "press_conference", "general_conversation", "discussion"}


def speaker_class(name):
    """'generic' (Devotee, Indian man, Reporter (2)…), 'cand' (looks like a person's name) or 'junk'
    (a sentence fragment that the upstream parser mistook for a speaker label, e.g. "Just like this body")."""
    n = _PAREN_N.sub("", name).strip()
    words = re.findall(r"[a-z']+", fold(n))
    if not words:
        return "junk"
    if all(w in GENERIC_WORDS for w in words) and len(n.split()) <= 5:
        return "generic"
    if len(n) > 40 or len(n.split()) > 4 or re.search(r"[,;:!?\"“”()\[\]0-9]|\.\.\.", n):
        return "junk"
    toks = n.split()
    if fold(toks[0]).strip(".'") in _STARTERS or not toks[0][:1].isupper():
        return "junk"
    for w in toks[1:]:
        if w[:1].islower() and fold(w).strip(".'") not in _LOWER_OK and fold(w).strip(".'") not in GENERIC_WORDS:
            return "junk"
    if all(w in _NUMBER_WORDS for w in re.split(r"[\s-]+", fold(n))):
        return "junk"
    if any(w[:1].islower() and fold(w).strip(".'") not in _LOWER_OK for w in toks[1:]):
        return "generic"    # somebody described by a role ("Kavirāja assistant", "Rukmiṇī's father", "Guest from Germany"): no person page
    return "cand"


def spread_by_book(vids, limit):
    """At most `limit` of the verse ids (they come in corpus order), chosen across the books: each book in which the
    word occurs gets its share of the places (at least one), and inside a book the verses are taken at even steps —
    so that the list shows where the word lives, not merely where the corpus begins."""
    if len(vids) <= limit:
        return list(vids)
    by_book = defaultdict(list)
    for vid in vids:
        by_book[vid.split("_")[0]].append(vid)
    books = [bk for bk in BOOK_ORDER if by_book.get(bk)] + sorted(bk for bk in by_book if bk not in BOOK_ORDER)
    exact = {bk: limit * len(by_book[bk]) / len(vids) for bk in books}
    quota = {bk: max(1, int(exact[bk])) for bk in books}
    rest = limit - sum(quota.values())
    for bk in sorted(books, key=lambda x: (-(exact[x] - int(exact[x])), books.index(x))):   # largest remainder first
        if rest <= 0:
            break
        if quota[bk] < len(by_book[bk]):
            quota[bk] += 1
            rest -= 1
    while rest < 0:                                   # the "at least one" of small books is taken from the largest
        big = max(books, key=lambda x: (quota[x], -books.index(x)))
        quota[big] -= 1
        rest += 1
    out = []
    for bk in books:
        ids, q = by_book[bk], min(quota[bk], len(by_book[bk]))
        out.extend(ids[(i * len(ids)) // q] for i in range(q))
    return out


# --------------------------------------------------------------------------- output
WRITTEN = set()
DIGESTS = {}      # file → SHA-256 of what this run wrote: together they are the fingerprint of the index
REWRITTEN = []    # files whose bytes this run changed (a rebuild from unchanged sources changes none)


def _put(rel, data):
    """Write the bytes — unless the file already holds exactly them: an unchanged file is not touched, so a rebuild
    from unchanged sources leaves the folder as it was (nothing for git to see, no release data pin moved)."""
    path = os.path.join(OUT, rel)
    WRITTEN.add(rel)
    DIGESTS[rel] = hashlib.sha256(data).hexdigest()
    try:
        with open(path, "rb") as f:
            if f.read() == data:
                return
    except OSError:
        pass
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp%d" % os.getpid()
    with open(tmp, "wb") as f:
        f.write(data)
    os.replace(tmp, path)
    REWRITTEN.append(rel)


# manifest.json counts.<key> → the figure of figures.json it is (same value; build_index stops when they differ)
MANIFEST_COUNTS = {"verses": "verseFiles", "lectures": "talkFiles", "letters": "letters", "bookChapters": "bookFiles",
                   "files": "sourceFiles", "words": "words", "qa": "questions", "dictWords": "dictionaryWords",
                   "places": "places", "people": "people", "songs": "songs", "songWords": "wordsSongs"}


def write_json(rel, obj):
    _put(rel, json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))


def write_text(rel, text):
    _put(rel, text.encode("utf-8"))


def list_mirror():
    files = []
    for base, dirs, names in os.walk(MIRROR):
        dirs.sort()
        for n in names:
            rel = os.path.relpath(os.path.join(base, n), MIRROR).replace(os.sep, "/")
            files.append(rel)
    files.sort()
    return files


# --------------------------------------------------------------------------- small files for the time and reading pages
FIRST_YEAR, LAST_YEAR = 1947, 1977      # a file for every year of the collection (dayData.ts FIRST_YEAR / LAST_YEAR)
_CONVO_LANE = {"room_conversation", "interview", "general_conversation", "discussion", "press_conference"}
_PARTIAL = re.compile(r"^\d{4}(-\d{2})?$")


def lane_of_cat(cat):
    """laneOfCat() of src/features/timeplace/shared.tsx: 1 classes, 2 morning walks, 3 conversations, 4 other talks."""
    if cat == "regular_class":
        return 1
    if cat == "morning_walk":
        return 2
    return 3 if cat in _CONVO_LANE else 4


def partial_of(row):
    """partialDate() of src/features/timeplace/shared.tsx: "yyyy" / "yyyy-mm" of a record dated so far only, else None."""
    dp = row.get("dp")
    return dp if not row.get("d") and isinstance(dp, str) and _PARTIAL.match(dp) else None


def time_files(lecture_rows, letter_rows, days_out):
    """A9c-08 (shapes agreed in docs/audit/fix/requests/index-a--timeplace-days--A9c-08.md; read by
    src/features/timeplace/dayData.ts when manifest.json says timeFiles: 1): days/<yyyy>.json, onthisday/<mm-dd>.json,
    counts.json and timeline.json. Every record in them is its row of lectures.json / letters.json exactly."""
    lrow = {r["id"]: r for r in lecture_rows}
    trow = {r["id"]: r for r in letter_rows}
    years = {str(y): {} for y in range(FIRST_YEAR, LAST_YEAR + 1)}
    by_md = defaultdict(dict)
    by_day, by_md_n, by_year = {}, defaultdict(lambda: [0, 0]), {y: [0, 0, 0, 0, 0] for y in years}
    for d, e in days_out.items():                  # every full date, in order
        o = {}
        if e.get("L"):
            o["L"] = [lrow[i] for i in e["L"]]
        if e.get("T"):
            o["T"] = [trow[i] for i in e["T"]]
        if e.get("place"):
            o["place"] = e["place"]
        years.setdefault(d[:4], {})[d] = o
        by_md[d[5:]][d[:4]] = o
        ids = set(e.get("L") or [])
        talks = sum(1 for i in e.get("L") or [] if lrow[i].get("dupOf") not in ids)   # a second file of a recording listed the same day: once
        by_day[d] = [talks, len(e.get("T") or [])]
        c = by_md_n[d[5:]]
        c[0] += talks + by_day[d][1]
        c[1] += 1
    partial = defaultdict(lambda: {"L": [], "T": []})
    for kind, rows in (("L", lecture_rows), ("T", letter_rows)):
        for r in rows:
            p = partial_of(r)
            if p:
                partial[p][kind].append(r)
    for p in sorted(partial):
        o = {k: sorted(v, key=lambda r: r["id"]) for k, v in partial[p].items() if v}
        years.setdefault(p[:4], {})[p] = o
    # the timeline: one row per letter and recording (no second file of a recording) with a full date of the years of
    # the collection, or a date of a month or a year only; byYear counts the full dates by lane
    timeline, undated = [], [0, 0]
    for kind, rows in (("L", lecture_rows), ("T", letter_rows)):
        for r in rows:
            if kind == "L" and r.get("dupOf"):
                continue
            date = r["d"] or partial_of(r)
            if not date:
                if not r.get("dp"):
                    undated[0 if kind == "L" else 1] += 1
                continue
            if not (FIRST_YEAR <= int(date[:4]) <= LAST_YEAR):
                continue
            lane = 0 if kind == "T" else lane_of_cat(r["cat"])
            if r["d"]:
                by_year[date[:4]][lane] += 1
            row = [r["id"], date, lane, r["to"] if kind == "T" else r["t"], r["loc"]]
            if kind == "L" and r.get("nt") is not None:
                row.append(r["nt"])
            timeline.append(row)
    timeline.sort(key=lambda x: (x[1], x[2], x[0]))
    for y in sorted(years):
        write_json("days/%s.json" % y, years[y])
    md_all = [d.strftime("%m-%d") for d in (datetime.date(2000, 1, 1) + datetime.timedelta(days=i) for i in range(366))]
    for md in md_all:
        write_json("onthisday/%s.json" % md, {y: by_md[md][y] for y in sorted(by_md.get(md, {}))})
    write_json("counts.json", {"byDay": by_day, "byMonthDay": {md: by_md_n[md] for md in sorted(by_md_n)},
                               "byYear": {y: by_year[y] for y in sorted(by_year)}, "undated": undated})
    write_json("timeline.json", timeline)
    return {"yearFiles": len(years), "onThisDayFiles": len(md_all), "days": len(by_day),
            "datedToAMonthOrAYearOnly": sum(len(v["L"]) + len(v["T"]) for v in partial.values()),
            "timelineRows": len(timeline), "undated": undated,
            "withoutATranscript": sum(1 for r in lecture_rows if r.get("nt") is not None)}


_STUB_L = ("t", "d", "dp", "loc", "cat", "dupOf")
_STUB_T = ("to", "d", "dp", "loc", "sn")


def reading_files(lecture_rows, letter_rows, shards):
    """A9c-02 (docs/audit/fix/requests/index-a--shared-text--A9c-02.md): xrefstubs/<shard>.json beside every xref shard —
    the talks and letters it cites, once, with the fields a citation shows, copied from their rows (a field the row
    lacks is absent) — and lectures/y/<yyyy>.json, letters/y/<yyyy>.json (+ undated.json): the rows of one year exactly
    as in the lists, in their order. The year is that of `d`, else `dp`; it is the year the id begins with (any record
    where it is not is reported)."""
    lrow = {r["id"]: r for r in lecture_rows}
    trow = {r["id"]: r for r in letter_rows}
    for name in sorted(shards):
        cited = {"L": set(), "T": set()}
        for es in shards[name].values():
            for e in es:
                if e[0] in cited:
                    cited[e[0]].add(e[1])
        write_json("xrefstubs/%s.json" % name, {
            "L": {i: {k: lrow[i][k] for k in _STUB_L if k in lrow[i]} for i in sorted(cited["L"]) if i in lrow},
            "T": {i: {k: trow[i][k] for k in _STUB_T if k in trow[i]} for i in sorted(cited["T"]) if i in trow}})
    report = {"xrefStubFiles": len(shards)}
    for kind, rows, folder in (("lectures", lecture_rows, "lectures/y"), ("letters", letter_rows, "letters/y")):
        files = {str(y): [] for y in range(FIRST_YEAR, LAST_YEAR + 1)}
        files["undated"] = []
        off = []
        for r in rows:
            when = r["d"] or r.get("dp") or ""
            y = when[:4] if re.match(r"^\d{4}", when) else "undated"
            files.setdefault(y, []).append(r)
            m = re.match(r"^(\d{2})\d{4}", r["id"]) if kind == "lectures" else re.match(r"^LTR_(\d{4})", r["id"])
            id_year = (("19" + m.group(1)) if kind == "lectures" else m.group(1)) if m else "undated"
            if id_year != y:
                off.append([r["id"], y, id_year])
        for y in sorted(files):
            write_json("%s/%s.json" % (folder, y), files[y])
        report[kind] = {"files": len(files), "yearNotTheIdsYear": off}
    return report


def main():
    t0 = time.time()
    if not os.path.isdir(MIRROR):
        sys.exit("mirror not found: %s" % MIRROR)
    files = list_mirror()
    prev_own, prev_fingerprint, prev_generated = None, None, None
    try:
        with open(os.path.join(OUT, "build_report.json"), encoding="utf-8") as f:
            prev_report = json.load(f)
        prev_own = prev_report.get("ownFiles")
        prev_fingerprint = (prev_report.get("output") or {}).get("fingerprint")
        with open(os.path.join(OUT, "manifest.json"), encoding="utf-8") as f:
            prev_generated = json.load(f).get("generatedAt")
    except (OSError, ValueError, AttributeError):
        pass
    procs = int(os.environ.get("INDEX_JOBS") or 0) or min(8, os.cpu_count() or 2)
    with Pool(procs) as pool:
        results = pool.map(parse_file, files, chunksize=96)
    print("parsed %d files in %.1fs (%d procs)" % (len(files), time.time() - t0, procs), flush=True)

    verses, lectures, letters, prose, songs, errors = [], [], [], [], [], []
    sums, sizes = [], {}
    not_items = []          # files of a known folder that are no verse, talk, letter, book section or song
    for rel, sha, size, rec in results:
        sums.append((sha, rel))
        sizes[rel] = size
        if not rec or rec["k"] == "ERR":
            if rel.split("/")[0] in KNOWN_FOLDERS and "/" in rel:
                not_items.append(rel)
            if not rec:
                continue
        k = rec["k"]
        if k == "V":
            verses.append(rec)
        elif k == "L":
            lectures.append(rec)
        elif k == "T":
            letters.append(rec)
        elif k == "B":
            prose.append(rec)
        elif k == "S":
            songs.append(rec)
        else:
            errors.append(rec)
    del results
    # every file of the mirror is accounted for: a known folder (shown, counted) or an unknown one (held back, reported)
    unknown_folders = Counter(rel.split("/")[0] if "/" in rel else "(top level)" for rel in files
                              if "/" not in rel or rel.split("/")[0] not in KNOWN_FOLDERS)
    mirror_files = len(files)
    files = [rel for rel in files if "/" in rel and rel.split("/")[0] in KNOWN_FOLDERS]
    verses.sort(key=lambda v: order_key(v["id"]))
    lectures.sort(key=lambda r: (r["id"]))
    letters.sort(key=lambda r: (r["id"]))
    notes = {"parseErrors": errors[:50]}

    # ------------------------------------------------------------------ verse resolver
    vmap = {}
    verse_by_id = {}
    for v in verses:
        verse_by_id[v["id"]] = v
        m = vmap.setdefault(div_tuple(v["id"]), {})
        for n in range(v["v1"], v["v2"] + 1):
            m.setdefault(n, v["id"])

    def resolve(key, v1, v2=None):
        m = vmap.get(tuple(key))
        if not m:
            return []
        if v2 is None or v2 <= v1 or v2 - v1 > RANGE_CAP:
            r = m.get(v1)
            return [r] if r else []
        out = []
        for n in range(v1, v2 + 1):
            r = m.get(n)
            if r and r not in out:
                out.append(r)
        return out

    # ------------------------------------------------------------------ dates / places
    places = {}

    def place_of(raw, kind, d, year=None):
        p = norm_place(raw)
        if not p:
            return None, None
        slug, name, country, lat, lng = p
        pl = places.get(slug)
        if not pl:
            pl = places[slug] = {"slug": slug, "name": name, "country": country, "lat": lat, "lng": lng, "lectures": 0,
                                 "letters": 0, "first": None, "last": None, "byYear": {}, "_raw": Counter(), "_as": set()}
        pl["_raw"][squash(raw)] += 1
        if isinstance(raw, str):
            pl["_as"].add(raw)      # the string as the file writes it (places.json `as`)
        pl["lectures" if kind == "L" else "letters"] += 1
        if d:
            if not pl["first"] or d < pl["first"]:
                pl["first"] = d
            if not pl["last"] or d > pl["last"]:
                pl["last"] = d
        if d or year:
            by = pl["byYear"].setdefault(d[:4] if d else year, [0, 0])
            by[0 if kind == "L" else 1] += 1
        return slug, name

    # ------------------------------------------------------------------ xref
    xref = defaultdict(set)
    flows = Counter()
    unresolved = {"L": Counter(), "T": Counter(), "B": Counter(), "V": Counter()}
    other_scripture = Counter()
    malformed = Counter()
    resolved_n = Counter()

    def label_of(key, v1):
        return "_".join(str(x) for x in key) + "_" + str(v1)

    # every reference that finds no text: where it stands and why (→ unresolved.json, a work list for the source)
    missed = defaultdict(list)       # (division tuple, first verse) → [[kind, source id, segment or None], …]

    def miss(kind, key, v1, src, seg=None):
        missed[(tuple(key), v1)].append([kind, src, seg])

    def why_unresolved(key):
        if key in vmap:
            return "verse"
        if key[0] in ("ISO", "NOI"):
            return "verse"
        group, ch = key[:-1], key[-1]
        if group not in BOOK_CHAPTERS or not (1 <= ch <= BOOK_CHAPTERS[group]):
            return "book"
        if key[0] == "SB" and not any(k[:2] == group for k in vmap):
            return "canto"
        return "chapter"

    def add_xref(vid, kind, src, seg, flow_from):
        e = (kind, src, seg)
        s = xref[vid]
        if e in s:
            return
        s.add(e)
        book = vid.split("_")[0]
        flows[(flow_from, book)] += 1
        if book in ("SB", "CC"):
            flows[(flow_from, xref_shard(vid))] += 1

    # lectures -------------------------------------------------------------
    lecture_rows = []
    people = {}

    def person(name):
        base = person_base(name)
        m = _SUFFIX.search(base)
        return base, (base[:m.start()] if m else None)

    # first pass over names so that "X dasa" merges into "X" only when "X" exists on its own
    raw_names = Counter()
    for r in letters:
        for nm in person_parts(r["to"] if isinstance(r["to"], str) else ""):
            raw_names[compact(person_base(nm))] += 1
    # A speaker mark becomes a person with a page only when it looks like a name AND is corroborated: it speaks in a
    # conversation-type recording, or in 2+ recordings, or 3+ times in one, or is also a letter recipient. A name the
    # transcript gives once, in a class ("Kate: Kate." at an initiation), has no page; a question under it is listed.
    sp_class = {}
    sp_lectures, sp_conv = Counter(), set()
    for r in lectures:
        for nm in r["speakers"]:
            c = sp_class.get(nm)
            if c is None:
                c = sp_class[nm] = speaker_class(nm)
            if c == "cand":
                k = compact(person_base(_PAREN_N.sub("", nm).strip()))
                sp_lectures[k] += 1
                if r["cat"] in CONV_CATS or r["speakers"][nm] >= 3:
                    sp_conv.add(k)
    sp_ok = {k for k in sp_lectures if k and (k in sp_conv or sp_lectures[k] >= 2 or k in raw_names)}
    titled = defaultdict(set)       # family names that come with a woman's title and with another one, or none
    for nm in [x for r in letters for x in person_parts(r["to"] if isinstance(r["to"], str) else "")] + list(sp_class):
        titled[compact(person_base(_PAREN_N.sub("", nm).strip()))].add(bool(_FEMALE_TITLE.match(fold(_PARENS.sub(" ", nm)).strip())))
    both_titles = {k for k, v in titled.items() if len(v) == 2}
    junk_speakers = Counter()
    for k in sp_ok:
        raw_names[k] += sp_lectures[k]

    def speaker_kind(nm):
        c = sp_class.get(nm) or speaker_class(nm)
        if c == "cand" and compact(person_base(_PAREN_N.sub("", nm).strip())) not in sp_ok:
            return "weak"   # name-like but uncorroborated (mostly one-word parser artefacts): no person page, no Q&A
        return c

    def person_key(name):
        base, stripped = person(name)
        key = compact(base)
        if stripped:
            sk = compact(stripped)
            if (len(stripped.split()) >= 2 or len(sk) >= 7) and sk in raw_names:
                key, base = sk, stripped
        if key in both_titles and _FEMALE_TITLE.match(fold(_PARENS.sub(" ", name)).strip()):
            key, base = "mrs" + key, "mrs " + base      # "Mr. Williams" and "Mrs. Williams" are two people
        return PERSON_ALIAS.get(key, key), base

    def person_add(name, kind, item_id, d):
        key, base = person_key(name)
        if not key:
            key, base = "unknown", "unknown"
        p = people.get(key)
        if not p:
            p = people[key] = {"names": Counter(), "bases": {}, "L": [], "T": [], "first": None, "last": None}
        disp = squash(name)
        p["names"][disp] += 1
        p["bases"].setdefault(disp, base)
        if item_id not in p[kind]:
            p[kind].append(item_id)
        if d:
            if not p["first"] or d < p["first"]:
                p["first"] = d
            if not p["last"] or d > p["last"]:
                p["last"] = d
        return key

    # The same recording is sometimes there twice: transcribed from two sources (660302_BG_2_7_NEW_YORK from Vanisource,
    # 660302_BG_2_7_UNKNOWN from the Vedabase repository) or filed under two codes (750305_CONV_… / 750305_IV_…).
    # Talks of one day whose texts overlap are grouped; the best-described file of a group is the canonical one and the
    # others point to it with dupOf. Nothing is dropped.
    dup_of, dup_pairs = {}, []
    by_day = defaultdict(list)
    for r in lectures:
        by_day[(r["d"] if isinstance(r["d"], str) else None) or r["id"][:6]].append(r)
    for group in by_day.values():
        if len(group) < 2:
            continue
        parent = {r["id"]: r["id"] for r in group}

        def find(x):
            while parent[x] != x:
                x = parent[x]
            return x
        for i, a_ in enumerate(group):
            for b_ in group[i + 1:]:
                sim = sketch_sim(a_["sk"], b_["sk"])
                if sim >= DUP_SIM or (a_["iid"] == b_["iid"] and min(a_["wc"], b_["wc"]) >= 0.8 * max(a_["wc"], b_["wc"])):
                    parent[find(a_["id"])] = find(b_["id"])
                    dup_pairs.append([a_["id"], b_["id"], round(sim, 2)])
        sets = defaultdict(list)
        for r in group:
            sets[find(r["id"])].append(r)
        for members in sets.values():
            if len(members) < 2:
                continue
            members.sort(key=lambda r: (not norm_place(r["loc"]), not valid_date(r["d"]), -r["wc"],
                                        bool(re.search(r"_UNKNOWN(_|$)", r["id"])), r["id"]))
            for r in members[1:]:
                dup_of[r["id"]] = members[0]["id"]
    lec_by_id = {r["id"]: r for r in lectures}
    cat_inferred = {}
    for r in lectures:
        if r["cat"] != "unknown":
            continue
        twins = [lec_by_id[i] for i, c in dup_of.items() if c == r["id"]] + ([lec_by_id[dup_of[r["id"]]]] if r["id"] in dup_of else [])
        cat = next((t["cat"] for t in twins if t["cat"] != "unknown"), None) or infer_category(r["t"], r["col"])
        if cat:
            cat_inferred[r["id"]] = cat
    for i, cat in cat_inferred.items():
        lec_by_id[i]["cat"] = cat
    cat_repaired = {}
    for r in lectures:
        if r["col"] != "CONV" or r["cat"] != "regular_class":
            continue
        twins = [lec_by_id[i] for i, c in dup_of.items() if c == r["id"]] + ([lec_by_id[dup_of[r["id"]]]] if r["id"] in dup_of else [])
        cat = next((t["cat"] for t in twins if t["cat"] not in ("regular_class", "unknown")), None) or default_kind_repair(r["id"], r["t"])
        if cat:
            cat_repaired[r["id"]] = cat
    for i, cat in cat_repaired.items():
        lec_by_id[i]["cat"] = cat
    # … and the files no rule can tell (two plays told, a spelling dictation, songs sung without a purport, kīrtanas
    # without a spoken transcript …): the reviewed list scripts/overrides/talk_kinds.json, applied only while the file
    # still has the default kind and the title it was reviewed under, and only with a kind the pages name
    kinds_list = read_override("talk_kinds.json").get("files") or {}
    kinds_report = {"entries": len(kinds_list), "applied": 0, "problems": []}
    for i, e in sorted(kinds_list.items()):
        r = lec_by_id.get(i)
        problem = ("no such talk file" if r is None else "not a dict with kind and title" if not isinstance(e, dict)
                   else "kind not named by the pages (CAT_LABEL): %s" % e.get("kind") if e.get("kind") not in TALK_KINDS
                   else "title is now “%s”" % r["t"] if e.get("title") != r["t"]
                   else "kind is now %s" % r["cat"] if r["cat"] != "regular_class" or r["col"] != "CONV" else None)
        if problem:
            kinds_report["problems"].append({"file": i, "problem": problem})
            continue
        r["cat"] = cat_repaired[i] = e["kind"]
        kinds_report["applied"] += 1

    qa_all = []
    qa_weak = 0
    qa_read = 0
    tr_cache = {}

    def tr_words(vid):
        w = tr_cache.get(vid)
        if w is None:
            w = tr_cache[vid] = frozenset(re.findall(r"[a-z]{4,}", fold(verse_by_id[vid]["tr"])))
        return w
    qa_stat = Counter()
    text_refs = Counter()
    unresolved_text = Counter()
    partial_dates = {"lectures": [], "letters": []}
    bad_dates = {"lectures": 0, "letters": 0}
    seg_no_ts = 0
    unknown_loc = 0
    by_year = {}
    categories = Counter()
    authority_c, verification_c = Counter(), Counter()
    words_col = Counter()
    days = {}

    def year_row(y):
        return by_year.setdefault(y, {"lectures": 0, "letters": 0, "words": 0, "byCat": {}})

    def day_add(d, kind, item_id, slug):
        if not d:
            return
        e = days.setdefault(d, {"L": [], "T": [], "_p": Counter(), "_pl": Counter()})
        e[kind].append(item_id)
        if slug:
            e["_p"][slug] += 1
            if kind == "L":
                e["_pl"][slug] += 1

    for r in lectures:
        d = valid_date(r["d"])
        dp = None if d else partial_date(r["d"])
        if r["d"] and not d:
            bad_dates["lectures"] += 1
        if dp:
            partial_dates["lectures"].append([r["id"], dp])
        year = d[:4] if d else (dp[:4] if dp else None)
        slug, name = place_of(r["loc"], "L", d, year)
        if not slug:
            unknown_loc += 1
        cat = r["cat"]
        categories[cat] += 1
        seg_no_ts += r["no_ts"]
        words_col["lectures"] += r["wc"]
        authority_c[r["au"]] += 1
        verification_c[r["ve"]] += 1
        if year:
            yr = year_row(year)
            yr["lectures"] += 1
            yr["words"] += r["wc"]
            yr["byCat"][cat] = yr["byCat"].get(cat, 0) + 1
        day_add(d, "L", r["id"], slug)
        refs = []
        seen_in_seg = set()
        for idx, rr in r["seg_refs"]:
            for ref in rr:
                pr = parse_ref(ref)
                if pr == "other":
                    other_scripture[ref] += 1
                    continue
                if pr is None:
                    malformed[ref] += 1
                    continue
                ids = resolve(*pr)
                if not ids:
                    unresolved["L"][ref] += 1
                    miss("L", pr[0], pr[1], r["id"], idx)
                    continue
                resolved_n["L"] += 1
                for vid in ids:
                    add_xref(vid, "L", r["id"], idx, cat)
                    seen_in_seg.add(vid)
                    if vid not in refs:
                        refs.append(vid)
        in_fields = len(refs)
        for idx, cc in r["seg_cites"]:      # the references written in the transcript itself
            for key, v1, v2 in cc:
                ids = resolve(key, v1, v2)
                if not ids:
                    unresolved_text[label_of(key, v1)] += 1
                    miss("L", key, v1, r["id"], idx)
                    continue
                text_refs["resolved"] += 1
                for vid in ids:
                    n_before = len(xref[vid])
                    add_xref(vid, "L", r["id"], idx, cat)
                    text_refs["passagesAlsoInTheFields" if len(xref[vid]) == n_before else "passagesOnlyInTheText"] += 1
                    seen_in_seg.add(vid)
                    if vid not in refs:
                        refs.append(vid)
                        text_refs["talkVersePairsOnlyInTheText"] += 1
        text_refs["talkVersePairsInTheFields"] += in_fields
        for ref in r["ll"]:
            pr = parse_ref(ref)
            if pr == "other":
                other_scripture[ref] += 1
                continue
            if pr is None:
                malformed[ref] += 1
                continue
            ids = resolve(*pr)
            if not ids:
                unresolved["L"][ref] += 1
                miss("L", pr[0], pr[1], r["id"])
                continue
            resolved_n["L"] += 1
            for vid in ids:
                if vid not in seen_in_seg:
                    add_xref(vid, "L", r["id"], None, cat)
                if vid not in refs:
                    refs.append(vid)
        refs.sort(key=order_key)
        tv = []
        for ref in r["tl"]:
            pr = parse_ref(ref)
            if pr and pr != "other":
                for vid in resolve(*pr) or []:
                    if vid not in tv:
                        tv.append(vid)
        sp_keys = []
        sp_slug_by_name = {}
        kinds = {}
        for nm in r["speakers"]:
            kind = kinds[nm] = speaker_kind(nm)
            if kind in ("junk", "weak"):
                junk_speakers[nm] += r["speakers"][nm]
            if kind != "cand":
                continue
            key = person_add(_PAREN_N.sub("", nm).strip(), "L", r["id"], d)
            sp_slug_by_name[nm] = key
            if key not in sp_keys:
                sp_keys.append(key)
        n_qa = 0
        tr_of_refs = None
        for q in r["qa_items"]:
            # the translation of a verse of the talk, read aloud without the word "Translation": its question mark is the verse's
            cut = q[3].rfind("?")
            sent = q[3][:cut]
            sent = sent[max(sent.rfind(". "), sent.rfind("? "), sent.rfind("! "), sent.rfind('" '), sent.rfind("” ")) + 1:]
            sw = re.findall(r"[a-z]{4,}", fold(sent))
            if len(sw) >= 6 and re.search("[\"“]", q[3][:cut]):
                if tr_of_refs is None:
                    tr_of_refs = [tr_words(vid) for vid in refs]
                if any(sum(1 for w in sw if w in tw) >= 0.8 * len(sw) for tw in tr_of_refs):
                    qa_read += 1
                    continue
            # a name the transcript gives once only has no person page; its question is listed all the same, unless
            # the words under it begin like the middle of a sentence ("**Yogarddhim:** here is the speciality of …")
            if kinds.get(q[5], "generic") == "weak" and q[6]:
                qa_weak += 1
                continue
            n_qa += 1
            qa_all.append({"id": q[0], "lec": r["id"], "seg": q[1], "d": d, "_y": year, "loc": name, "cat": cat, "who": q[2],
                           "_k": sp_slug_by_name.get(q[5]), "q": q[3], "a": q[4]})
        qa_stat.update(r["qa_stat"])
        row = {"id": r["id"], "col": r["col"], "t": r["t"], "d": d, "loc": name, "place": slug, "cat": cat,
               "wc": r["wc"], "ns": r["ns"], "refs": refs, "qa": n_qa > 0, "sp": sp_keys}
        if dp:
            row["dp"] = dp
        if tv:
            row["tv"] = tv
        if r["id"] in dup_of:
            row["dupOf"] = dup_of[r["id"]]
        if r.get("ts"):
            row["ts"] = r["ts"]          # the source's title, where `t` gives it the form of the other titles (A2a-09)
        if r.get("nt") is not None:
            row["nt"] = r["nt"]          # a file without a transcript (a recording): the source's note (A9c-08)
        lecture_rows.append(row)

    # letters --------------------------------------------------------------
    letter_rows = []
    letters_cut = []
    undated_letters = 0
    unresolved_replies = 0
    for r in letters:
        d = valid_date(r["d"])
        dp = None if d else partial_date(r["d"])
        if r["d"] and not d:
            bad_dates["letters"] += 1
        if dp:
            partial_dates["letters"].append([r["id"], dp])
        year = d[:4] if d else (dp[:4] if dp else None)
        if not d:
            undated_letters += 1
        if r["unres"]:
            unresolved_replies += 1
        slug, name = place_of(r["loc"], "T", d, year)
        if not slug:
            unknown_loc += 1
        words_col["letters"] += r["wc"]
        authority_c[r["au"]] += 1
        verification_c[r["ve"]] += 1
        if year:
            yr = year_row(year)
            yr["letters"] += 1
            yr["words"] += r["wc"]
        day_add(d, "T", r["id"], slug)
        refs = []
        for key, v1, v2 in r["cites"]:
            ids = resolve(key, v1, v2)
            if not ids:
                unresolved["T"][label_of(key, v1)] += 1
                miss("T", key, v1, r["id"])
                continue
            resolved_n["T"] += 1
            for vid in ids:
                add_xref(vid, "T", r["id"], None, "letter")
                if vid not in refs:
                    refs.append(vid)
        refs.sort(key=order_key)
        raw_to = r["to"] if isinstance(r["to"], str) else ""
        parts = person_parts(raw_to, raw_names)
        if _cut_tail(raw_to)[0] and len(parts) > 1:
            # the source cuts recipient_name at 242 characters: the names that go on in the address are read from there
            parts += cut_list_more(raw_to, r["addr"], parts, raw_names)
            letters_cut.append(r["id"])
        keys = [person_add(nm, "T", r["id"], d) for nm in parts]
        to_disp = squash(re.split(r"\s+[—–]\s+", raw_to)[0]) or "Unknown"
        row = {"id": r["id"], "d": d, "loc": name, "place": slug, "to": to_disp, "_k": keys[0], "_ks": keys, "wc": r["wc"],
               "sn": r["sn"], "refs": refs}
        if dp:
            row["dp"] = dp
        letter_rows.append(row)

    # prose books ----------------------------------------------------------
    books = {}
    for r in prose:
        b = books.setdefault(r["code"], {"code": r["code"], "titles": Counter(), "chapters": []})
        b["titles"][r["bt"]] += 1
        b["chapters"].append(r)
        words_col["books"] += r["wc"]
        authority_c[r["au"]] += 1
        verification_c[r["ve"]] += 1
        for key, v1, v2 in r["cites"]:
            ids = resolve(key, v1, v2)
            if not ids:
                unresolved["B"][label_of(key, v1)] += 1
                miss("B", key, v1, r["id"])
                continue
            resolved_n["B"] += 1
            for vid in ids:
                add_xref(vid, "B", r["id"], None, "book")

    _FRONT = ["TITLE", "DEDICATION", "FOREWORD", "PREFACE", "INTRO", "WORDS_FROM"]

    def chapter_sort(r):
        tail = r["id"][len(r["code"]) + 1:] if r["id"].startswith(r["code"] + "_") else r["id"]
        for i, f in enumerate(_FRONT):
            if tail.startswith(f) or ("_" + f) in ("_" + tail):
                return (0, i, 0, tail)
        if r["n"] is not None:
            pm = re.search(r"_P(\d+)$", tail)
            return (1, r["n"], int(pm.group(1)) if pm else 0, tail)
        return (2, 0, 0, tail)

    # pieces somebody else wrote (reviewed list, checked against the text): the chapter entry says who, and under which code
    by_others, authorship_report = authorship(prose)
    notes["authorship"] = authorship_report

    def chapter_row(c):
        row = {"id": c["id"], "n": c["n"], "title": c["title"], "wc": c["wc"]}
        o = by_others.get(c["id"])
        if o:
            row["by"], row["tier"] = o["by"], o["tier"]
            if o["byNote"]:
                row["byNote"] = o["byNote"]
        return row

    book_rows = []
    book_title = {}
    for code in sorted(books):
        b = books[code]
        chs = sorted(b["chapters"], key=chapter_sort)
        title = b["titles"].most_common(1)[0][0]
        if code.endswith("_FRONT_MATTER"):
            title += " — Front Matter"
        book_title[code] = title
        book_rows.append({"code": code, "title": title, "words": sum(c["wc"] for c in chs),
                          "chapters": [chapter_row(c) for c in chs]})
    by_others_rows = [{"id": c["id"], "code": c["code"], "book": book_title[c["code"]], "title": c["title"], "wc": c["wc"],
                       "by": by_others[c["id"]]["by"], "tier": by_others[c["id"]]["tier"], "filed": by_others[c["id"]]["filed"]}
                      for code in sorted(books) for c in sorted(books[code]["chapters"], key=chapter_sort) if c["id"] in by_others]

    # verse purports -------------------------------------------------------
    for v in verses:
        words_col["verses"] += v["w"]
        authority_c[v["au"]] += 1
        verification_c[v["ve"]] += 1
        for key, v1, v2 in v["cites"]:
            ids = resolve(key, v1, v2)
            if not ids:
                unresolved["V"][label_of(key, v1)] += 1
                miss("V", key, v1, v["id"])
                continue
            resolved_n["V"] += 1
            for vid in ids:
                if vid != v["id"]:
                    add_xref(vid, "V", v["id"], None, "purport")

    # A recording kept in two transcript files (dupOf names the first file on the second) is cited once, as the talks
    # pages count it: where both files cite a verse, the passages of the second leave that verse's references (with the
    # first file absent, those of the earliest file stay). The talk pages still list every verse their own file cites.
    dup_fold, folded_files = {"verses": 0, "passages": 0}, set()
    for vid, es in xref.items():
        by_rec = defaultdict(set)
        for e in es:
            if e[0] == "L":
                by_rec[dup_of.get(e[1], e[1])].add(e[1])
        drop = set()
        for rec, fs in by_rec.items():
            if len(fs) > 1:
                keep = rec if rec in fs else min(fs)
                drop |= {e for e in es if e[0] == "L" and e[1] in fs and e[1] != keep}
        if not drop:
            continue
        es -= drop
        dup_fold["verses"] += 1
        dup_fold["passages"] += len(drop)
        book = vid.split("_")[0]
        for e in drop:
            folded_files.add(e[1])
            flows[(lec_by_id[e[1]]["cat"], book)] -= 1
            if book in ("SB", "CC"):
                flows[(lec_by_id[e[1]]["cat"], xref_shard(vid))] -= 1
    flows = Counter({k: n for k, n in flows.items() if n > 0})
    dup_fold["talkFiles"] = len(folded_files)

    cites = {vid: len(es) for vid, es in xref.items() if es}

    # ------------------------------------------------------------------ people -> slugs
    used = {}
    for key in sorted(people, key=lambda k: (-(len(people[k]["L"]) + len(people[k]["T"])), k)):
        p = people[key]

        def weight(item):
            nm, c = item
            return (c * (3 if any(ord(ch) > 127 for ch in nm) else 1), c, nm)
        name = max(p["names"].items(), key=weight)[0]
        base_name = p["bases"].get(name, name)
        if not p["T"]:
            # a speaker's page keeps the address it had when the source's speaker field had lost an abbreviated title
            # ("Dr. Wolfe" → wolfe, "Prof. Olivier" → olivier; "Professor Lacombe" kept it: professor-lacombe)
            base_name = re.sub(r"^(?:dr|prof|lt|capt|col)\.?\s+", "", base_name)
        slug = PERSON_SLUG.get(key) or slugify(base_name) or slugify(name) or key or "unknown"
        base_slug, i = slug, 2
        while slug in used:
            slug = "%s-%d" % (base_slug, i)
            i += 1
        used[slug] = key
        p["slug"], p["name"] = slug, name
    key_slug = {k: p["slug"] for k, p in people.items()}
    for row in lecture_rows:
        row["sp"] = [key_slug[k] for k in row["sp"]]
    for row in letter_rows:
        row["toSlug"] = key_slug[row.pop("_k")]
        all_slugs = list(dict.fromkeys(key_slug[k] for k in row.pop("_ks")))
        if all_slugs != [row["toSlug"]]:
            row["toSlugs"] = all_slugs      # every person the letter is listed under, the first-named first
    for q in qa_all:
        k = q.pop("_k")
        q["whoSlug"] = key_slug.get(k) if k else None
    lecture_date = {r["id"]: r["d"] for r in lecture_rows}
    letter_date = {r["id"]: r["d"] for r in letter_rows}
    # pages that are not one person's (A2b-14): the reviewed list scripts/overrides/recipient_kinds.json, applied only
    # while the page still has the name it was reviewed under
    page_kinds = read_override("recipient_kinds.json").get("pages") or {}
    page_names = {p["slug"]: p["name"] for p in people.values()}
    not_persons = {"entries": len(page_kinds), "applied": Counter(), "problems": []}
    kind_of_page = {}
    for slug, e in sorted(page_kinds.items()):
        problem = ("no such page" if slug not in page_names else "not a dict with kind and name" if not isinstance(e, dict)
                   else "kind not one of office, group, document, unknown: %s" % e.get("kind")
                   if e.get("kind") not in ("office", "group", "document", "unknown")
                   else "the page is now “%s”" % page_names[slug] if e.get("name") != page_names[slug] else None)
        if problem:
            not_persons["problems"].append({"page": slug, "problem": problem})
            continue
        kind_of_page[slug] = e["kind"]
        not_persons["applied"][e["kind"]] += 1
    people_rows = []
    for key, p in people.items():
        p["T"].sort(key=lambda i: (letter_date.get(i) or "9999", i))
        p["L"].sort(key=lambda i: (lecture_date.get(i) or "9999", i))
        # talks are recordings: the second file of a recording the source holds twice (dupOf) is not counted again
        stub = {"slug": p["slug"], "name": p["name"], "letters": len(p["T"]), "talks": len({dup_of.get(i, i) for i in p["L"]}),
                "first": p["first"], "last": p["last"]}
        if p["slug"] in kind_of_page:
            stub["kind"] = kind_of_page[p["slug"]]
        people_rows.append(stub)
        detail = dict(stub)
        detail.update({"letterIds": p["T"], "lectureIds": p["L"],
                       "aliases": [n for n, _ in p["names"].most_common() if n != p["name"]]})
        write_json("people/%s.json" % p["slug"], detail)
    people_rows.sort(key=lambda r: (-(r["letters"] + r["talks"]), r["slug"]))
    write_json("people.json", people_rows)

    # ------------------------------------------------------------------ verses: toc, chapters, slokas, dictionary
    divisions = {}
    for v in verses:
        dk = division_key(v["id"])
        dv = divisions.get(dk)
        if not dv:
            dv = divisions[dk] = {"key": dk, "book": v["book"], "title": "", "verses": [], "words": 0, "cites": 0}
        if not dv["title"] and v["ct"]:
            dv["title"] = v["ct"]
        dv["verses"].append(v)
        dv["words"] += v["w"]
        dv["cites"] += cites.get(v["id"], 0)
    div_keys = sorted(divisions, key=order_key)

    # Chapter titles. The title is the one the verse files carry (`chapter_title`) — except for the chapters of the
    # reviewed list, whose files carry a title that is not theirs. And a standing guard, written into build_report.json
    # and printed: every chapter's title is held against the chapter's own closing line (the Bhāgavatam's states the
    # title), and no two chapters of one canto / līlā / book may share a title.
    retitled, titles_report = chapter_titles(divisions, verse_by_id)
    for dk, o in retitled.items():
        divisions[dk]["title"] = o["title"]
        if o["describes"]:
            divisions[dk]["describes"] = o["describes"]
    closing = {"with": 0, "statingATitle": 0, "same": 0}
    title_conflicts, title_variants, closing_elsewhere, without_closing = [], [], [], []
    for dk in div_keys:
        dv = divisions[dk]
        ends = [(v["id"], v["end"]) for v in dv["verses"] if v["end"]]
        if not ends:
            if dv["book"] in ("BG", "SB", "CC"):
                without_closing.append(dk)
            continue
        closing["with"] += 1
        if ends[-1][0] != dv["verses"][-1]["id"] or len(ends) > 1:
            closing_elsewhere.append({"chapter": dk, "in": [e[0] for e in ends], "lastFile": dv["verses"][-1]["id"]})
        stated = closing_title(ends[-1][1])
        if not stated:
            continue
        closing["statingATitle"] += 1
        a_w, b_w = title_words(dv["title"]), title_words(stated)
        if a_w == b_w:
            closing["same"] += 1
            continue
        both = len(set(a_w) & set(b_w)) / max(1, len(set(a_w) | set(b_w)))
        row = {"chapter": dk, "title": dv["title"], "closingLine": stated, "in": ends[-1][0], "verseFiles": len(dv["verses"])}
        # the same words but for an article, "Śrī", "King", a subtitle …: listed, not a fault (the books differ so themselves)
        (title_variants if both >= 0.5 or set(b_w) <= set(a_w) or (dv["title"] and set(a_w) <= set(b_w)) else title_conflicts).append(row)
    title_groups = defaultdict(list)
    for dk in div_keys:
        if divisions[dk]["title"] and divisions[dk]["book"] in ("BG", "SB", "CC"):
            p = dk.split("_")
            title_groups[("_".join(p[:2]) if p[0] in ("SB", "CC") else p[0], " ".join(title_words(divisions[dk]["title"])))].append(dk)
    title_duplicates = [{"in": g, "title": divisions[ks[0]]["title"], "chapters": ks} for (g, _), ks in sorted(title_groups.items()) if len(ks) > 1]
    titles_report.update({
        "closingLines": dict(closing, chapters=len(div_keys)),
        "conflicts": title_conflicts, "duplicates": title_duplicates, "variants": title_variants,
        "closingLineNotOnlyInTheLastFile": closing_elsewhere, "withoutClosingLine": without_closing,
        "withoutTitle": [dk for dk in div_keys if not divisions[dk]["title"] and divisions[dk]["book"] in ("BG", "SB", "CC")],
    })
    notes["chapterTitles"] = titles_report

    def div_label(dk):
        p = dk.split("_")
        if p[0] == "BG":
            return "Chapter %d" % num(p[1])
        if p[0] == "SB":
            return "Canto %d · Chapter %d" % (num(p[1]), num(p[2]))
        if p[0] == "CC":
            return "%s-līlā · Chapter %d" % (LILA_LABEL.get(p[1], p[1].title()), num(p[2]))
        return BOOK_TITLES.get(p[0], dk)

    def div_chapter(dk):
        p = dk.split("_")
        return num(p[-1]) if len(p) > 1 else 1

    def verse_label(v):
        p = v["id"].split("_")
        b = p[0]
        rng = "%d–%d" % (v["v1"], v["v2"]) if v["v2"] > v["v1"] else str(v["v1"])
        if v["v1"] == 0 and v["v2"] <= 0:
            return "Invocation"      # SB_2_01_000 and ISO_00: the invocation before the first verse — there is no verse 0
        if b == "BG":
            return "%d.%s" % (num(p[1]), rng)
        if b == "SB":
            return "%d.%d.%s" % (num(p[1]), num(p[2]), rng)
        if b == "CC":
            return "%d.%s" % (num(p[2]), rng)
        return rng

    toc = {}
    for i, dk in enumerate(div_keys):
        dv = divisions[dk]
        book = dv["book"]
        if not dv["title"] and book in ("ISO", "NOI"):
            dv["title"] = BOOK_TITLES[book]
        prev = div_keys[i - 1] if i > 0 and divisions[div_keys[i - 1]]["book"] == book else None
        nxt = div_keys[i + 1] if i + 1 < len(div_keys) and divisions[div_keys[i + 1]]["book"] == book else None
        label = BOOK_PLAIN[book] if book in ("ISO", "NOI") else "%s · %s" % (BOOK_PLAIN[book], div_label(dk))
        ch_file = {
            "key": dk, "book": book, "title": dv["title"], "label": label, "prev": prev, "next": nxt,
            "verses": [{"id": v["id"], "label": verse_label(v), "iast": v["iast"], "tr": v["tr"], "cites": cites.get(v["id"], 0)}
                       for v in dv["verses"]]}
        if dv.get("describes"):
            ch_file["describes"] = dv["describes"]
        write_json("verses/ch/%s.json" % dk, ch_file)
        p = dk.split("_")
        if book == "SB":
            gkey, glabel = "SB_" + p[1], "Canto %d" % num(p[1])
        elif book == "CC":
            gkey, glabel = "CC_" + p[1], "%s-līlā" % LILA_LABEL.get(p[1], p[1].title())
        else:
            gkey, glabel = book, BOOK_TITLES[book]
        t = toc.setdefault(book, {"book": book, "title": BOOK_TITLES[book], "groups": []})
        if not t["groups"] or t["groups"][-1]["key"] != gkey:
            t["groups"].append({"key": gkey, "label": glabel, "divisions": []})
        t["groups"][-1]["divisions"].append({"key": dk, "chapter": div_chapter(dk), "title": dv["title"],
                                             "count": len(dv["verses"]), "words": dv["words"], "cites": dv["cites"]})
        if dv.get("describes"):
            t["groups"][-1]["divisions"][-1]["describes"] = dv["describes"]
    for book in BOOK_ORDER:
        write_json("verses/toc/%s.json" % book, toc.get(book) or {"book": book, "title": BOOK_TITLES[book], "groups": []})

    slokas = defaultdict(list)
    for v in verses:
        for line in v["first"]:
            slokas[dict_letter(line)].append([line, v["id"]])
    for letter, rows in slokas.items():
        rows.sort(key=lambda r: (fold(r[0]), order_key(r[1])))
        write_json("slokas/%s.json" % letter, rows)
    sloka_total = sum(len(r) for r in slokas.values())

    # Dictionary: one entry for each headword of the word-for-word lists.
    #   n  verse files in which the word is given          u  times it is given (only when more than n: twice in a verse)
    #   m  its renderings with the number of uses, the 12 most frequent      mn  how many renderings there are (when more)
    #   b  verse files per book — the whole count, whatever is listed below
    #   v  verse ids: all of them up to DICT_LISTED; of a word with more, DICT_LISTED chosen across the books
    #   f  (words with more) the file dict/w/<f>.json holds every verse, with the rendering used in each
    dic = {}
    for v in verses:
        here = {}
        for w, meaning in v["syn"]:
            e = dic.get(w)
            if not e:
                e = dic[w] = [0, Counter(), [], []]   # uses, renderings, verse ids, the rendering in each verse (the first)
            e[0] += 1
            if meaning:
                e[1][meaning] += 1
            if w not in here:
                here[w] = 1
                e[2].append(v["id"])
                e[3].append(meaning)
    dict_shards = defaultdict(dict)
    dict_files = {}
    dict_stats = {"uses": 0, "links": 0, "listed": 0, "withAsterisk": []}
    for w in sorted(dic, key=lambda x: (fold(x), x)):
        uses, meanings, vids, glosses = dic[w]
        n = len(vids)
        ranked = meanings.most_common()
        per_book = Counter(vid.split("_")[0] for vid in vids)
        e = {"n": n, "m": [[m, c] for m, c in ranked[:DICT_MEANINGS]], "v": spread_by_book(vids, DICT_LISTED),
             "b": {bk: per_book[bk] for bk in BOOK_ORDER if per_book[bk]}}
        if uses != n:
            e["u"] = uses
        if len(ranked) > DICT_MEANINGS:
            e["mn"] = len(ranked)
        if n > DICT_LISTED:
            base = slugify(w) or "word"
            name, k = base, 1
            while name in dict_files:
                k += 1
                name = "%s-%d" % (base, k)
            dict_files[name] = w
            e["f"] = name
            at = {m: i for i, (m, _) in enumerate(ranked)}
            write_json("dict/w/%s.json" % name, {"w": w, "n": n, "u": uses, "b": e["b"], "m": [[m, c] for m, c in ranked],
                                                 "v": vids, "g": [at.get(g, -1) for g in glosses]})
        dict_stats["uses"] += uses
        dict_stats["links"] += n
        dict_stats["listed"] += len(e["v"])
        if "*" in w or any("*" in m for m in meanings):
            dict_stats["withAsterisk"].append(w)
        dict_shards[dict_letter(w)][w] = e
    for letter, shard in dict_shards.items():
        write_json("dict/%s.json" % letter, shard)
    write_json("dict/index.json", {
        "total": len(dic), "letters": {k: len(dict_shards[k]) for k in sorted(dict_shards)},
        "top": [[w, len(e[2])] for w, e in sorted(dic.items(), key=lambda kv: (-len(kv[1][2]), kv[0]))[:300]],
        # the whole dictionary in figures: times a word is given · word-to-verse links · how many verses a shard lists
        # for one word at most · words with more (each has its own file dict/w/…)
        "uses": dict_stats["uses"], "links": dict_stats["links"], "listed": DICT_LISTED, "files": len(dict_files)})

    # ------------------------------------------------------------------ xref shards, citecounts
    kind_order = {"L": 0, "T": 1, "B": 2, "V": 3}
    shards = defaultdict(dict)
    for vid in sorted(xref, key=order_key):
        es = sorted(xref[vid], key=lambda e: (kind_order[e[0]], e[1], e[2] or 0))
        shards[xref_shard(vid)][vid] = [[e[0], e[1], e[2]] for e in es]
    for name in sorted({xref_shard(v["id"]) for v in verses} | set(shards)):
        write_json("xref/%s.json" % name, shards.get(name, {}))
    write_json("citecounts.json", {vid: cites[vid] for vid in sorted(cites, key=order_key)})

    # ------------------------------------------------------------------ lists
    iid_count = Counter(r["iid"] for r in lectures)
    dup_lecture_files = sum(c for c in iid_count.values() if c > 1)
    lecture_rows.sort(key=lambda r: (r["d"] or r.get("dp") or "9999", r["id"]))
    letter_rows.sort(key=lambda r: (r["d"] or r.get("dp") or "9999", r["id"]))
    write_json("lectures.json", lecture_rows)
    write_json("letters.json", letter_rows)
    write_json("books.json", book_rows)

    # ------------------------------------------------------------------ places, days, journey
    # talks of a place count recordings, as every page does: the second file of a recording (dupOf) is not counted
    # again — in `lectures` and in the first number of each `byYear` pair (`talkFiles`: the files, where they differ)
    second_at = defaultdict(Counter)
    for r in lecture_rows:
        if r["place"] and r.get("dupOf"):
            second_at[r["place"]][(r["d"] or r.get("dp") or "")[:4]] += 1
    place_rows = []
    for pl in places.values():
        row = {k: pl[k] for k in ("slug", "name", "country", "lat", "lng", "lectures", "letters", "first", "last")}
        row["byYear"] = {y: list(pl["byYear"][y]) for y in sorted(pl["byYear"])}
        twice = second_at.get(pl["slug"])
        if twice:
            row["talkFiles"] = row["lectures"]
            row["lectures"] -= sum(twice.values())
            for y, n in twice.items():
                if y in row["byYear"]:               # an undated file is in no year
                    row["byYear"][y][0] -= n
        if pl["name"] in REGION_PLACES:          # a country, state or district: listed, not drawn (see REGION_PLACES)
            row["lat"] = row["lng"] = None
            row["region"] = True
            row["kind"] = REGION_PLACES[pl["name"]]
        # every way the source files write this place (`location` of a talk, `place_written` of a letter), character
        # for character: the search table holds the same strings and finds the place by them
        row["as"] = sorted(pl["_as"])
        place_rows.append(row)
    place_rows.sort(key=lambda r: (-(r["lectures"] + r["letters"]), r["slug"]))
    write_json("places.json", place_rows)
    geo = {r["slug"]: (r["lat"], r["lng"]) for r in place_rows if r["lat"] is not None}
    region_slugs = {r["slug"] for r in place_rows if r.get("region")}
    country_of = {r["slug"]: r["country"] for r in place_rows}

    days_out = {}
    seq = []
    for d in sorted(days):
        e = days[d]
        o = {}
        if e["L"]:
            o["L"] = sorted(e["L"])
        if e["T"]:
            o["T"] = sorted(e["T"])
        pick = None
        if e["_p"]:
            # the place of the day: where most of its records are — a town before a name that gives only the country
            named = {s: c for s, c in e["_p"].items() if s not in region_slugs} or e["_p"]
            top = max(named.values())
            cands = sorted(s for s, c in named.items() if c == top)
            pick = max(cands, key=lambda s: (e["_pl"].get(s, 0), s)) if len(cands) > 1 else cands[0]
            o["place"] = pick
        days_out[d] = o
        if pick:
            seq.append((d, pick, e["_p"][pick]))
    write_json("days.json", days_out)
    time_report = time_files(lecture_rows, letter_rows, days_out)
    reading_report = reading_files(lecture_rows, letter_rows,
                                   {n: shards.get(n, {}) for n in {xref_shard(v["id"]) for v in verses} | set(shards)})

    # A stay = consecutive days with records at one place. It ends when the next record is somewhere else — or when
    # nothing at all is recorded for more than STAY_GAP_DAYS (sparse early years would otherwise look like one long stay).
    def day_gap(a, b):
        return (datetime.date.fromisoformat(b) - datetime.date.fromisoformat(a)).days

    stays = []
    gap_splits = 0
    for d, slug, n in seq:
        if stays and stays[-1]["place"] == slug and day_gap(stays[-1]["to"], d) <= STAY_GAP_DAYS:
            stays[-1]["to"] = d
            stays[-1]["n"] += n
            stays[-1]["days"] += 1
        else:
            if stays and stays[-1]["place"] == slug:
                gap_splits += 1
            stays.append({"from": d, "to": d, "place": slug, "n": n, "days": 1})
    # days known only by a country, state or district (REGION_PLACES): no stop of their own when a town of that country
    # stands before or after them — the stays around them are joined again where they are one stay
    region_days = {"stays": 0, "keptAsStops": [], "foldedAway": []}
    if region_slugs:
        towns = [i for i, st in enumerate(stays) if st["place"] not in region_slugs]
        kept = []
        for i, st in enumerate(stays):
            if st["place"] not in region_slugs:
                kept.append(st)
                continue
            region_days["stays"] += 1
            before = max((j for j in towns if j < i), default=None)
            after = min((j for j in towns if j > i), default=None)
            near = [stays[j]["place"] for j in (before, after) if j is not None]
            row = [st["place"], st["from"], st["to"], st["n"]] + near
            if any(country_of.get(pl) == country_of.get(st["place"]) for pl in near):
                region_days["foldedAway"].append(row)
            else:
                region_days["keptAsStops"].append(row)
                kept.append(st)
        stays = []
        for st in kept:
            if stays and stays[-1]["place"] == st["place"] and day_gap(stays[-1]["to"], st["from"]) <= STAY_GAP_DAYS:
                stays[-1]["to"] = st["to"]
                stays[-1]["n"] += st["n"]
                stays[-1]["days"] += st["days"]
            else:
                stays.append(st)
    # absorb single-item outliers: A, X(1 item), A within 4 days where X is > 1000 km from A (a mis-dated item)
    smoothed = 0
    changed = True
    while changed:
        changed = False
        for i in range(1, len(stays) - 1):
            a, x, b = stays[i - 1], stays[i], stays[i + 1]
            if x["n"] != 1 or a["place"] != b["place"] or a["place"] not in geo or x["place"] not in geo:
                continue
            gap = (datetime.date.fromisoformat(b["from"]) - datetime.date.fromisoformat(a["to"])).days
            if gap <= 4 and haversine(geo[a["place"]], geo[x["place"]]) > 1000:
                a["to"] = b["to"]
                a["n"] += b["n"]
                a["days"] += b["days"]
                del stays[i:i + 2]
                smoothed += 1
                changed = True
                break
    write_json("journey.json", stays)

    # ------------------------------------------------------------------ Q&A
    # The same recording sometimes exists under two file names (e.g. 750305_CONV_NEW_YORK and 750305_IV_NEW_YORK): the turn
    # ids and texts are identical. Keep one Q&A item per (turn id, question), preferring the file the turn id is named after.
    # … and when a recording was transcribed twice, the same question appears in both files with slightly different
    # wording: of the items of a group of duplicate recordings only one per question (same first words) is kept, the
    # canonical file's first.
    uniq = {}
    for q in qa_all:
        k = (q["id"], q["q"])
        cur = uniq.get(k)
        if cur is None or (not cur["id"].startswith(cur["lec"] + "_S") and q["id"].startswith(q["lec"] + "_S")):
            uniq[k] = q
    seen_q = set()
    kept = []
    for q in sorted(uniq.values(), key=lambda q: (q["lec"] in dup_of, q["d"] or "9999", q["lec"], q["seg"], q["id"])):
        canon = dup_of.get(q["lec"], q["lec"])
        k = (canon, re.sub(r"[^a-z0-9]+", "", fold(q["q"].lstrip("…")))[:48])
        if k in seen_q and q["lec"] in dup_of:
            continue
        seen_q.add(k)
        kept.append(q)
    qa_dupes = len(qa_all) - len(kept)
    qa_all = sorted(kept, key=lambda q: (q["d"] or q["_y"] or "9999", q["lec"], q["seg"], q["id"]))
    seen_ids = Counter()
    for q in qa_all:  # a turn id reused for a different text (not seen so far) still gets a unique id
        seen_ids[q["id"]] += 1
        if seen_ids[q["id"]] > 1:
            q["id"] = "%s@%s" % (q["id"], q["lec"])
    # an asker with a person page stands under one spelling in every row: the one the transcripts use most for that
    # person (with diacritics before without, then the first in order) — not the page name, which for some is taken
    # from a letter's address without diacritics (letters-people, A10b-07)
    spellings = defaultdict(Counter)
    for q in qa_all:
        if q["whoSlug"]:
            spellings[q["whoSlug"]][q["who"]] += 1
    one_who = {k: min(c.items(), key=lambda kv: (-kv[1], not any(ord(ch) > 127 for ch in kv[0]), kv[0]))[0]
               for k, c in spellings.items()}
    who_unified = 0
    for q in qa_all:
        if q["whoSlug"] and q["who"] != one_who[q["whoSlug"]]:
            q["who"] = one_who[q["whoSlug"]]
            who_unified += 1
    qa_by_year = defaultdict(list)
    for q in qa_all:
        qa_by_year[q["d"][:4] if q["d"] else (q["_y"] or "unknown")].append(
            {"id": q["id"], "lec": q["lec"], "seg": q["seg"], "d": q["d"], "loc": q["loc"], "cat": q["cat"], "who": q["who"],
             "whoSlug": q["whoSlug"], "q": q["q"], "a": q["a"]})
    for y, rows in qa_by_year.items():
        rows.sort(key=lambda r: (r["d"] or "9999", r["lec"], r["seg"], r["id"]))
        write_json("qa/%s.json" % y, rows)
    asked_by = Counter(q["whoSlug"] for q in qa_all if q["whoSlug"])
    write_json("qa/index.json", {"total": len(qa_all), "years": {y: len(qa_by_year[y]) for y in sorted(qa_by_year)},
                                 "people": {k: n for k, n in sorted(asked_by.items(), key=lambda kv: (-kv[1], kv[0]))}})

    # ------------------------------------------------------------------ SHA256SUMS + raw file browser
    write_text("SHA256SUMS.txt", "".join("%s  %s\n" % (sha, rel) for sha, rel in sums))
    tree = defaultdict(lambda: {"dirs": set(), "files": []})
    tree[""]
    for rel in files:
        parts = rel.split("/")
        for i in range(len(parts) - 1):
            tree["/".join(parts[:i])]["dirs"].add(parts[i])
        tree["/".join(parts[:-1])]["files"].append([parts[-1], sizes[rel]])
    dir_rows = []
    for dpath in sorted(tree):
        node = tree[dpath]
        shard = "files/%s.json" % (dpath.replace("/", "__") if dpath else "_root")
        below = [r for r in files if not dpath or r.startswith(dpath + "/")]
        write_json(shard, {"path": dpath, "dirs": sorted(node["dirs"]), "files": sorted(node["files"])})
        dir_rows.append({"path": dpath, "dirs": sorted(node["dirs"]), "files": len(node["files"]),
                         "bytes": sum(s for _, s in node["files"]), "totalFiles": len(below),
                         "totalBytes": sum(sizes[r] for r in below), "shard": shard})
    write_json("files.json", {"base": "corpus/stage3", "files": len(files), "bytes": sum(sizes[r] for r in files), "dirs": dir_rows})

    # ------------------------------------------------------------------ stats (+ atlas)
    def node(name, key, href, words, items, children=None):
        n = {"name": name, "key": key, "href": href, "words": words, "items": items}
        if children is not None:
            n["children"] = children
        return n

    verse_children = []
    verse_books = []
    for book in BOOK_ORDER:
        t = toc.get(book)
        if not t:
            continue
        groups = []
        for g in t["groups"]:
            chs = [node(("Chapter %d" % dv["chapter"]) + (" · " + dv["title"] if dv["title"] and book not in ("ISO", "NOI") else "")
                        if book not in ("ISO", "NOI") else BOOK_TITLES[book],
                        dv["key"], "/read/%s/%s" % (book, dv["key"]), dv["words"], dv["count"]) for dv in g["divisions"]]
            groups.append(node(g["label"], g["key"], "/read/%s" % book, sum(c["words"] for c in chs), sum(c["items"] for c in chs), chs))
        kids = groups if book in ("SB", "CC") else groups[0]["children"]
        bw, bi = sum(g["words"] for g in groups), sum(g["items"] for g in groups)
        verse_children.append(node(BOOK_TITLES[book], book, "/read/%s" % book, bw, bi, kids))
        verse_books.append({"book": book, "title": BOOK_TITLES[book], "verses": bi,
                            "divisions": sum(len(g["divisions"]) for g in t["groups"]), "words": bw})
    lec_children = []
    for col in LECTURE_COLS:
        rows = [r for r in lecture_rows if r["col"] == col]
        if not rows:
            continue
        yrs = defaultdict(lambda: [0, 0])
        for r in rows:
            y = (r["d"] or r.get("dp") or "Undated")[:4] if (r["d"] or r.get("dp")) else "Undated"
            yrs[y][0] += r["wc"]
            yrs[y][1] += 1
        kids = [node(y, "lectures/%s/%s" % (col, y), "/lectures?col=%s&year=%s" % (col, y), yrs[y][0], yrs[y][1]) for y in sorted(yrs)]
        lec_children.append(node(COL_LABEL[col], "lectures/" + col, "/lectures?col=" + col,
                                 sum(k["words"] for k in kids), sum(k["items"] for k in kids), kids))
    yrs = defaultdict(lambda: [0, 0])
    for r in letter_rows:
        y = (r["d"] or r.get("dp"))[:4] if (r["d"] or r.get("dp")) else "Undated"
        yrs[y][0] += r["wc"]
        yrs[y][1] += 1
    let_children = [node(y, "letters/" + y, "/letters?year=" + y, yrs[y][0], yrs[y][1]) for y in sorted(yrs)]
    book_children = [node(b["title"], "books/" + b["code"], "/books/" + b["code"], b["words"], len(b["chapters"]),
                          [node(c["title"], c["id"], "/books/%s/%s" % (b["code"], c["id"]), c["wc"], 1) for c in b["chapters"]])
                     for b in book_rows]
    tops = [
        node("Verses", "verses", "/read", sum(c["words"] for c in verse_children), sum(c["items"] for c in verse_children), verse_children),
        node("Lectures & conversations", "lectures", "/lectures", sum(c["words"] for c in lec_children), sum(c["items"] for c in lec_children), lec_children),
        node("Letters", "letters", "/letters", sum(c["words"] for c in let_children), sum(c["items"] for c in let_children), let_children),
        node("Books", "books", "/books", sum(c["words"] for c in book_children), sum(c["items"] for c in book_children), book_children),
    ]
    atlas = node("Vāṇī Atlas", "root", "/", sum(c["words"] for c in tops), sum(c["items"] for c in tops), tops)

    top_cited = sorted(cites.items(), key=lambda kv: (-kv[1], order_key(kv[0])))[:200]
    ungeocoded = [r for r in place_rows if r["lat"] is None and not r.get("region")]
    stats = {
        "byYear": {y: by_year[y] for y in sorted(by_year)},
        "wordsByCollection": {k: words_col.get(k, 0) for k in ("verses", "lectures", "letters", "books")},
        "topCited": [[k, n] for k, n in top_cited],
        "flows": [{"from": f, "to": t, "n": n} for (f, t), n in sorted(flows.items(), key=lambda kv: (-kv[1], kv[0]))],
        "authority": dict(authority_c.most_common()),
        # Files whose own authority code says "Śrīla Prabhupāda" although somebody else wrote the piece — counted inside
        # `authority` under the code the file carries (`filed`); here: who wrote each, and the code to show instead.
        "authorship": {"files": len(by_others_rows), "words": sum(r["wc"] for r in by_others_rows),
                       "byTier": dict(sorted(Counter(r["tier"] for r in by_others_rows).items())), "units": by_others_rows},
        "verification": dict(verification_c.most_common()),
        "categories": dict(categories.most_common()),
        "quality": {"undatedLetters": undated_letters, "unresolvedReplies": unresolved_replies,
                    "segmentsWithoutTimestamps": seg_no_ts, "unknownLocations": unknown_loc, "ungeocodedPlaces": len(ungeocoded),
                    "partialDates": len(partial_dates["lectures"]) + len(partial_dates["letters"]),
                    "duplicateRecordings": len(dup_of)},
        "atlas": atlas,
    }

    # The songs have their own index (scripts/build_songs.py); here they are counted, so that the library's totals name them.
    # All of them carry the code of their English rendering (S5: a translator who is not named); the code of the lyric
    # itself — an ācārya's song, a song of Śrīla Prabhupāda's own … — is counted beside it.
    def tally(key):
        return dict(sorted(Counter(sg[key] for sg in songs).items(), key=lambda kv: (-kv[1], kv[0])))

    stats["songs"] = {
        "files": len(songs), "stanzas": sum(sg["n"] for sg in songs), "words": sum(sg["wc"] for sg in songs),
        "authors": len({sg["aid"] for sg in songs if sg["aid"]}), "noAuthorNamed": sum(1 for sg in songs if not sg["aid"]),
        "songbooks": len({bk for sg in songs for bk in sg["books"]}),
        "authority": tally("au"), "lyricAuthority": tally("lyric"), "verification": tally("ve"), "extraction": tally("ext"),
    }
    write_json("stats.json", stats)

    # The prose books counted once, for every page — the rule of the Books page (src/features/reader/proseText.ts:
    # census, headingOnly): a file that holds nothing but its own heading is a heading; of the others, those with a
    # chapter number are chapter files (a chapter stored in parts is one chapter) and the rest are other sections.
    def prose_census(chapters):
        def bare(t):
            return re.sub(r"^(?:\d+|[IVXL]+)\s*[.:)]\s*", "", re.sub(r"[\x00-\x1f]", "", t).strip())
        readable = [c for c in chapters if c["wc"] > max(1, len(bare(c["title"]).split()))]
        numbered = [c for c in readable if c["n"] is not None]
        return {"files": len(chapters), "chapters": len({c["n"] for c in numbered}), "chapterFiles": len(numbered),
                "sections": len(readable) - len(numbered), "headings": len(chapters) - len(readable)}

    census = {b["code"]: prose_census(b["chapters"]) for b in book_rows}
    prose_totals = {"books": len(book_rows)}
    for k in ("files", "chapters", "chapterFiles", "sections", "headings"):
        prose_totals[k] = sum(c[k] for c in census.values())
    # ---- references that find no text: a work list for the source, and the reason a page can give the reader
    def ref_label(key, v1):
        if key[0] == "BG":
            return "Bg. %d.%d" % (key[1], v1)
        if key[0] == "SB":
            return "SB %d.%d.%d" % (key[1], key[2], v1)
        if key[0] == "CC":
            return "Cc. %s %d.%d" % (LILA_LABEL.get(key[1], key[1].title()), key[2], v1)
        return "%s %d" % ("Īśo" if key[0] == "ISO" else "NOI", v1)

    kind_order = {"L": 0, "T": 1, "B": 2, "V": 3}
    unresolved_rows = []
    for (key, v1), at in missed.items():
        # a talk lists its references once for the whole talk and again in the segment where each stands: the segment
        # is the place; the entry for the whole talk is kept only when no segment names the reference
        in_segment = {x[1] for x in at if x[0] == "L" and x[2] is not None}
        at = sorted({(k, src, seg) for k, src, seg in at if not (k == "L" and seg is None and src in in_segment)},
                    key=lambda x: (kind_order[x[0]], x[1], x[2] or 0))
        kinds = Counter(x[0] for x in at)
        unresolved_rows.append({
            "ref": label_of(key, v1), "label": ref_label(key, v1), "reason": why_unresolved(key), "n": len(at),
            "in": {k: kinds[k] for k in "LTBV" if kinds[k]},
            # every place it stands: [kind, source id] or, in a talk, [kind, talk id, segment]
            "at": [[k, src] + ([seg] if seg is not None else []) for k, src, seg in at]})
    unresolved_rows.sort(key=lambda r: (-r["n"], r["ref"]))
    last_sb = max((k for k in vmap if k[0] == "SB"), default=("SB", 0, 0))
    reasons = dict(UNRESOLVED_REASONS, canto=UNRESOLVED_REASONS["canto"] % (last_sb[1], last_sb[2]))
    by_reason = {}
    for r in unresolved_rows:
        e = by_reason.setdefault(r["reason"], {"refs": 0, "occurrences": 0})
        e["refs"] += 1
        e["occurrences"] += r["n"]
    write_json("unresolved.json", {
        "about": "References to a verse that find no text in the library, each with every place it stands (L a talk — "
                 "with the segment, where the transcript names one —, T a letter, B a section of a prose book, V a "
                 "purport) and the reason. References to scriptures outside the five books are not listed here.",
        "occurrences": sum(r["n"] for r in unresolved_rows), "refs": len(unresolved_rows),
        "reasons": reasons, "byReason": {k: by_reason[k] for k in UNRESOLVED_REASONS if k in by_reason},
        "list": unresolved_rows})
    # a quiet note beside a text whose source file is known to be wrong (verse page, prose chapter page)
    source_note, notes["sourceNotes"] = source_notes(set(verse_by_id) | {r["id"] for r in prose})
    write_json("source_notes.json", source_note)

    # ------------------------------------------------------------------ manifest
    src = {}
    try:
        with open(SOURCE_JSON, encoding="utf-8") as f:
            src = json.load(f)
    except (OSError, ValueError):
        src = {}
    all_dates = [r["d"] for r in lecture_rows if r["d"]] + [r["d"] for r in letter_rows if r["d"]]
    total_words = sum(words_col.values())

    # ---- the headline figures, each with what it counts: one place for every page that states a number
    def fig(value, counts):
        return {"value": value, "counts": counts}

    second_files = [r for r in lecture_rows if r.get("dupOf")]
    song_words = stats["songs"]["words"]
    figures = {
        "sourceFiles": fig(len(files), "files of the source: verse files, talk files, letters, files of the prose books and songs (the five add up to it)"),
        "verseFiles": fig(len(verses), "verse files of the five books of scripture; verses the book prints together are one file"),
        "verses": fig(sum(v["v2"] - v["v1"] + 1 for v in verses), "single verses: every verse of a file that holds several is counted"),
        "talkFiles": fig(len(lecture_rows), "transcript files of talks and conversations"),
        "talks": fig(len(lecture_rows) - len(second_files), "talks and conversations; a recording the source holds in two files is counted once"),
        "letters": fig(len(letter_rows), "letters"),
        "letterRecipients": fig(sum(1 for r in people_rows if r["letters"]), "people and bodies to whom at least one letter is addressed"),
        "letterPlaces": fig(sum(1 for r in place_rows if r["letters"]), "places from which at least one letter is headed"),
        "people": fig(len(people_rows), "everyone with a page: recipients of letters and speakers in talks; who is both is counted once"),
        "persons": fig(sum(1 for r in people_rows if not r.get("kind")), "pages of persons: the people pages less those of offices and firms, groups addressed together, documents and recipients not recorded (reviewed list)"),
        "speakers": fig(sum(1 for r in people_rows if r["talks"]), "people who speak in at least one talk (transcript files)"),
        "books": fig(len(book_rows), "prose books"),
        "bookFiles": fig(prose_totals["files"], "files of the prose books = chapter files + other sections + files that hold only a heading"),
        "bookChapters": fig(prose_totals["chapters"], "numbered chapters of the prose books; a chapter stored in several files is counted once"),
        "bookSections": fig(prose_totals["sections"], "prefaces, introductions, forewords, dedications and appendix pieces of the prose books (texts without a chapter number)"),
        "bookHeadings": fig(prose_totals["headings"], "files of the prose books that hold nothing but their own heading (title pages)"),
        "songs": fig(len(songs), "songs, one file each"),
        "songStanzas": fig(stats["songs"]["stanzas"], "stanzas of the songs"),
        "words": fig(total_words, "words of the verse files (verse, word-for-word, translation, purport), the talk files, the letters and the prose books — the songs are not in it, and a recording held in two files is counted twice"),
        "wordsVerses": fig(words_col.get("verses", 0), "words of the verse files: verse, word-for-word, translation and purport"),
        "wordsTalks": fig(words_col.get("lectures", 0), "words of all transcript files of talks and conversations"),
        "wordsTalksOnce": fig(words_col.get("lectures", 0) - sum(r["wc"] for r in second_files), "words of the talks and conversations, each recording counted once"),
        "wordsLetters": fig(words_col.get("letters", 0), "words of the letters"),
        "wordsBooks": fig(words_col.get("books", 0), "words of all files of the prose books"),
        "wordsSongs": fig(song_words, "words of the song files (lyrics and their English renderings)"),
        "wordsAll": fig(total_words + song_words, "words of every source file, songs included"),
        "questions": fig(len(qa_all), "entries of the questions index (questions put to Śrīla Prabhupāda in the talks)"),
        "dictionaryWords": fig(len(dic), "headwords of the word-for-word lists"),
        "firstLines": fig(sloka_total, "first lines in the śloka index (a file that holds several verses gives one for each)"),
        "places": fig(len(place_rows), "names of places in the headings of talks and letters = towns + names that give only a country, state or district"),
        "towns": fig(sum(1 for r in place_rows if not r.get("region")), "cities, towns, villages and farms named in the headings of talks and letters"),
        "regionNames": fig(sum(1 for r in place_rows if r.get("region")), "names that give only a country, a state or a district (no point on the map)"),
        "countries": fig(len({r["country"] for r in place_rows if r["country"]}), "countries of the places named"),
        "stays": fig(len(stays), "stays on the journey: consecutive days with records at one place"),
        "versesCited": fig(len(cites), "verse files cited at least once in a talk, a letter, a prose book or another purport"),
        "citations": fig(sum(cites.values()), "places where a verse of the library is cited"),
        "referencesWithoutText": fig(sum(r["n"] for r in unresolved_rows), "references to a verse that find no text in the library (unresolved.json lists them)"),
        "textsByOthers": fig(len(by_others_rows), "files of the prose books written by somebody else (forewords by the publishers, newspaper articles …), from the reviewed list"),
        "wordsByOthers": fig(sum(r["wc"] for r in by_others_rows), "words of those files (they are inside wordsBooks and words)"),
        "firstYear": fig(int(min(all_dates)[:4]) if all_dates else 0, "year of the earliest dated talk or letter"),
        "lastYear": fig(int(max(all_dates)[:4]) if all_dates else 0, "year of the latest dated talk or letter"),
    }
    write_json("figures.json", {
        "about": "Every headline number of the library with what exactly it counts. A page that states a number takes "
                 "it from here (or from the list it shows), so that one thing has one number.",
        # manifest.json → counts.<key> is the figure named here (same value, checked at every build): its meaning is the
        # figure's `counts` line (review idea A10c-22: pages that still read manifest.counts state the same numbers)
        "manifestCounts": MANIFEST_COUNTS,
        "figures": figures})
    # manifest.counts (below) must state exactly the figures it stands for: one thing, one number (A10c-22)
    manifest_counts = {"verses": len(verses), "lectures": len(lecture_rows), "letters": len(letter_rows), "bookChapters": len(prose),
                       "files": len(files), "words": total_words, "qa": len(qa_all), "dictWords": len(dic), "places": len(place_rows),
                       "people": len(people_rows), "songs": len(songs), "songWords": stats["songs"]["words"]}
    differ = ["counts.%s=%s but figures.%s=%s" % (k, manifest_counts[k], f, figures[f]["value"])
              for k, f in MANIFEST_COUNTS.items() if manifest_counts[k] != figures[f]["value"]]
    if set(manifest_counts) != set(MANIFEST_COUNTS) or differ:
        sys.exit("build_index: manifest.counts and figures.json disagree (%s) — one thing must have one number"
                 % ("; ".join(differ) or "keys differ"))

    manifest = {
        "generatedAt": None,   # set below: the time this content was first built, not the time of this run
        "source": {"repo": src.get("repo") or DEFAULT_REPO, "commit": src.get("commit") or "", "commitDate": src.get("commitDate") or "",
                   "path": src.get("path") or DEFAULT_PATH},
        # files = verses + lectures + letters + bookChapters + songs (each a count of source files); `words` are those
        # of the first four — the songs' words are counts.songWords
        "counts": manifest_counts,
        "verseBooks": verse_books,
        # chapters = files of the book (as before); numbered = its chapters, sections = prefaces, introductions, appendix pieces
        "proseBooks": [{"code": b["code"], "title": b["title"], "chapters": len(b["chapters"]), "numbered": census[b["code"]]["chapters"],
                        "sections": census[b["code"]]["sections"], "words": b["words"]} for b in book_rows],
        "prose": prose_totals,
        "slokaLetters": {k: len(slokas[k]) for k in sorted(slokas)},   # first lines per letter file of the śloka index
        # the chapters whose title is NOT the one their verse files carry (reviewed list, see chapter_titles()): a place
        # that shows one verse (side panel, verse page, card) reads the file's title unless the chapter stands here
        "chapterTitles": {dk: retitled[dk]["title"] for dk in div_keys if dk in retitled},
        "years": [int(min(all_dates)[:4]), int(max(all_dates)[:4])] if all_dates else [0, 0],
        # the small files of the time pages (A9c-08) and of the reading pages (A9c-02): the pages read them only when
        # these say so, and the complete lists before
        "timeFiles": 1, "xrefStubs": 1, "yearFiles": 1,
    }
    # generatedAt says when the index last CHANGED. The fingerprint covers every file written above and the manifest
    # itself; when it is the one of the previous run, the previous time stands — so a rebuild from unchanged sources
    # leaves manifest.json (and with it the date the About page shows) exactly as it was.
    fingerprint = hashlib.sha256(json.dumps(
        [{k: v for k, v in manifest.items() if k != "generatedAt"}, sorted(DIGESTS.items())],
        ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:32]
    unchanged = bool(prev_generated) and prev_fingerprint == fingerprint
    manifest["generatedAt"] = prev_generated if unchanged else datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    write_json("manifest.json", manifest)

    # ------------------------------------------------------------------ build report (numbers quoted in docs/INDEX_NOTES.md)
    geo_items = sum(r["lectures"] + r["letters"] for r in place_rows if r["lat"] is not None)
    all_items = sum(r["lectures"] + r["letters"] for r in place_rows)
    multi = [r for r in place_rows if r["lectures"] + r["letters"] >= 2]
    notes.update({
        "refs": {
            "resolved": dict(resolved_n),
            "unresolved": {k: {"distinct": len(c), "occurrences": sum(c.values()), "top": c.most_common(25)} for k, c in unresolved.items()},
            "malformedLectureRefs": {"distinct": len(malformed), "occurrences": sum(malformed.values()), "top": malformed.most_common(25)},
            "otherScriptureLectureRefs": {"distinct": len(other_scripture), "occurrences": sum(other_scripture.values()), "top": other_scripture.most_common(25)},
        },
        "talkTextRefs": dict(text_refs, unresolved={"distinct": len(unresolved_text), "occurrences": sum(unresolved_text.values()),
                                                    "top": unresolved_text.most_common(25)}),
        "xref": {"versesCited": len(cites), "entries": sum(cites.values()), "secondFilesOfARecordingFolded": dup_fold,
                 "byKind": dict(sorted(Counter(e[0] for es in xref.values() for e in es).items()))},
        "dates": {"invalidLectureDatesSetToNull": bad_dates["lectures"], "invalidLetterDatesSetToNull": bad_dates["letters"],
                  "undatedLetters": undated_letters, "partial": partial_dates},
        "places": {"total": len(place_rows), "geocoded": sum(1 for r in place_rows if r["lat"] is not None),
                   "regions": [[r["name"], r["lectures"] + r["letters"]] for r in place_rows if r.get("region")], "itemsWithPlace": all_items,
                   "itemsGeocoded": geo_items, "placesWith2PlusItems": len(multi),
                   "placesWith2PlusItemsGeocoded": sum(1 for r in multi if r["lat"] is not None),
                   "ungeocoded": [[r["name"], r["lectures"] + r["letters"]] for r in ungeocoded],
                   "itemsWithoutPlace": unknown_loc,
                   "rawVariants": {pl["name"]: sorted(pl["_raw"]) for pl in places.values() if len(pl["_raw"]) > 1}},
        "journey": {"stays": len(stays), "smoothedOutliers": smoothed, "splitOnGaps": gap_splits, "gapDays": STAY_GAP_DAYS,
                    "longest": sorted(([day_gap(st["from"], st["to"]) + 1, st["place"], st["from"], st["to"], st["n"], st["days"]] for st in stays),
                                      reverse=True)[:8],
                    "daysKnownOnlyByCountryOrState": region_days},
        "people": {"total": len(people_rows), "recipients": sum(1 for r in people_rows if r["letters"]),
                   "speakers": sum(1 for r in people_rows if r["talks"]), "both": sum(1 for r in people_rows if r["letters"] and r["talks"]),
                   "lettersUnderSeveralPeople": sum(1 for r in letter_rows if r.get("toSlugs")),
                   "recipientListCutInSource": letters_cut,
                   "notPersons": dict(not_persons, applied=dict(sorted(not_persons["applied"].items())))},
        "qa": {"total": len(qa_all), "withPersonPage": sum(1 for q in qa_all if q["whoSlug"]), "duplicatesDropped": qa_dupes,
               "askerSpellingUnified": who_unified,
               "talksWithQa": sum(1 for r in lecture_rows if r["qa"]),
               "endingWithQuestionMark": sum(1 for q in qa_all if q["q"].rstrip(" \"'”’)").endswith("?")),
               "readFrom": "segments[].text: a turn runs from one speaker mark of the transcript to the next",
               "speakerMarksRead": qa_stat["marks"], "wordsWithoutAMark": qa_stat["wordsWithoutAMark"],
               "marksInDevanagari": qa_stat["marksInDevanagari"], "marksOfTwoSpeakers": qa_stat["marksOfTwoSpeakers"],
               "marksOfPrabhupadaWithOthers": qa_stat["marksOfPrabhupadaWithOthers"],
               "turnsWithQuestionMarkAnsweredByPrabhupada": qa_stat["askedAndAnswered"],
               "notTaken": {"aStatementOrAnEcho": qa_stat["not:statement"], "aTextReadAloud": qa_stat["not:reading"] + qa_read,
                            "aLongTurnThatDoesNotEndWithTheQuestion": qa_stat["not:long"],
                            "theRecordingBreaksBetweenQuestionAndAnswer": qa_stat["not:break"],
                            "saidToTheAudience": qa_stat["not:room"], "tooShort": qa_stat["not:none"],
                            "prabhupadaAsksBackHmm": qa_stat["not:askedBack"], "answerNotTranscribed": qa_stat["not:noWords"],
                            "notASpeakerMark": qa_weak},
               "idsKeptFromTheSource": sum(1 for q in qa_all if not re.search(r"_S\d+_Q\d+", q["id"])),
               "notOnePieceOfTheTranscript": qa_stat["notOnePieceOfTheTranscript"]},
        "lectures": {"files": len(lecture_rows), "filesSharingAnInternalIdWithAnotherFile": dup_lecture_files,
                     "duplicateRecordings": len(dup_of), "duplicatePairs": sorted(dup_pairs)[:400],
                     "categoryInferred": cat_inferred,
                     "categoryRepaired": {"note": "conversation-collection files whose source kind is the default regular_class: "
                                                  "kind of the other file of the recording, else from the title or the file code",
                                          "count": len(cat_repaired), "byKind": dict(Counter(cat_repaired.values())), "files": cat_repaired},
                     "kindsReviewedList": kinds_report,
                     "titlesRestored": {r["id"]: [r["ts"], r["t"]] for r in lecture_rows if r.get("ts")},
                     "withoutATranscript": {r["id"]: r["nt"] for r in lecture_rows if r.get("nt") is not None},
                     "withTopicVerses": sum(1 for r in lecture_rows if r.get("tv"))},
        "speakers": {"distinctLabels": len(sp_class), "generic": sum(1 for c in sp_class.values() if c == "generic"),
                     "namedOnceWithoutAPage": {"distinct": len(junk_speakers), "turns": sum(junk_speakers.values()),
                                               "top": junk_speakers.most_common(25)}},
        "timeFiles": time_report, "readingFiles": reading_report,
        "slokas": sloka_total, "dictWords": len(dic),
        "unresolvedByReason": by_reason,
        # every file of the mirror: the five collections add up to the files shown; nothing is left over
        "files": {"inTheMirror": mirror_files, "shown": len(files),
                  "byCollection": {"verses": len(verses), "lectures": len(lecture_rows), "letters": len(letter_rows),
                                   "bookChapters": len(prose), "songs": len(songs)},
                  "ofAKnownFolderButNoItem": not_items[:100], "inUnknownFoldersHeldBack": dict(sorted(unknown_folders.items()))},
        "prose": dict(prose_totals, perBook=census),
        "dict": {"words": len(dic), "uses": dict_stats["uses"], "wordToVerseLinks": dict_stats["links"],
                 "linksListedInTheLetterFiles": dict_stats["listed"], "wordsWithAFileOfTheirOwn": len(dict_files),
                 "listedPerWord": DICT_LISTED, "headwordsOrMeaningsWithAnAsterisk": dict_stats["withAsterisk"][:50]},
    })

    # ------------------------------------------------------------------ prune stale files in owned directories
    # Delete only files a previous run of THIS script wrote and this run did not write again (build_report.json keeps the
    # list). An index built before that list existed is cleaned once the old way: by folder, inside OWNED_DIRS only.
    removed = 0
    if isinstance(prev_own, list):
        stale = [rel for rel in prev_own if isinstance(rel, str) and rel not in WRITTEN and rel != "build_report.json"]
    else:
        stale = []
        for d in OWNED_DIRS:
            for b, _, names in os.walk(os.path.join(OUT, d)):
                for n in names:
                    rel = os.path.relpath(os.path.join(b, n), OUT).replace(os.sep, "/")
                    if rel not in WRITTEN:
                        stale.append(rel)
    out_root = os.path.abspath(OUT)
    for rel in stale:
        path = os.path.abspath(os.path.join(out_root, *rel.split("/")))
        if not path.startswith(out_root + os.sep) or not os.path.isfile(path):
            continue
        os.remove(path)
        removed += 1
        parent_dir = os.path.dirname(path)
        while parent_dir != out_root:  # folders emptied by these deletions, nothing else
            try:
                os.rmdir(parent_dir)
            except OSError:
                break
            parent_dir = os.path.dirname(parent_dir)
    sizes_out = {}
    total_out, biggest = 0, []
    for b, _, names in os.walk(OUT):
        for n in names:
            p = os.path.join(b, n)
            rel = os.path.relpath(p, OUT).replace(os.sep, "/")
            s = os.path.getsize(p)
            if rel in WRITTEN:
                total_out += s
                top = rel.split("/")[0]
                sizes_out[top] = sizes_out.get(top, 0) + s
                biggest.append((s, rel))
    biggest.sort(reverse=True)
    # nothing of the run itself (how long it took, what it removed) goes into the file: it is committed, and a rebuild
    # from unchanged sources must leave it byte for byte as it was. Those facts are printed below.
    notes["output"] = {"files": len(WRITTEN) + 1, "bytes": total_out, "byTopLevel": dict(sorted(sizes_out.items(), key=lambda kv: (-kv[1], kv[0]))),
                       "largest": [[rel, s] for s, rel in biggest[:15]], "fingerprint": fingerprint}
    notes["ownFiles"] = sorted(WRITTEN | {"build_report.json"})
    write_json("build_report.json", notes)

    print("verses %d · lectures %d · letters %d · book chapters %d · files %d · words %d" % (
        len(verses), len(lecture_rows), len(letter_rows), len(prose), len(files), total_words))
    print("xref: %d verses cited, %d entries · qa %d · dict %d · slokas %d · places %d (%d geocoded) · people %d · stays %d" % (
        len(cites), sum(cites.values()), len(qa_all), len(dic), sloka_total, len(place_rows), sum(1 for r in place_rows if r["lat"] is not None),
        len(people_rows), len(stays)))
    print("talks with Q&A %d · duplicate recordings flagged %d · partial dates %d · categories inferred %d · stale files removed %d" % (
        sum(1 for r in lecture_rows if r["qa"]), len(dup_of), len(partial_dates["lectures"]) + len(partial_dates["letters"]),
        len(cat_inferred), removed))
    print("unresolved refs: " + ", ".join("%s %d" % (k, sum(c.values())) for k, c in unresolved.items()) +
          " · other-scripture lecture refs %d · malformed %d" % (sum(other_scripture.values()), sum(malformed.values())))
    print("chapter titles: %d of %d entries of the list applied (%d verse files) · closing lines %d of %d chapters, %d state a title, %d as the files have it, %d small variants" % (
        titles_report["applied"], titles_report["entries"], titles_report["verseFiles"], closing["with"], len(div_keys),
        closing["statingATitle"], closing["same"], len(title_variants)))
    for pr in titles_report["problems"]:
        print("WARNING: chapter title list, %s: %s" % (pr["chapter"], pr["problem"]), file=sys.stderr)
    for pr in titles_report["noLongerNeeded"]:
        print("NOTE: chapter title list, %s: the files now carry “%s” — entry not applied, remove it" % (pr["chapter"], pr["filesSayNow"]), file=sys.stderr)
    for row in title_conflicts:
        print("WARNING: chapter %s is titled “%s” but its closing line (%s) says “%s” — add it to scripts/overrides/chapter_titles.json" % (
            row["chapter"], row["title"], row["in"], row["closingLine"]), file=sys.stderr)
    for row in title_duplicates:
        print("WARNING: one title for several chapters of %s: “%s” (%s)" % (row["in"], row["title"], ", ".join(row["chapters"])), file=sys.stderr)
    parts_sum = len(verses) + len(lecture_rows) + len(letter_rows) + len(prose) + len(songs)
    print("files: %d in the mirror = verses %d + talks %d + letters %d + book files %d + songs %d%s" % (
        mirror_files, len(verses), len(lecture_rows), len(letter_rows), len(prose), len(songs),
        "" if parts_sum == mirror_files else " + %d that are none of these" % (mirror_files - parts_sum)))
    if parts_sum != len(files):
        print("WARNING: %d files of the known folders are no verse, talk, letter, book section or song, e.g. %s" % (
            len(files) - parts_sum, ", ".join(not_items[:3])), file=sys.stderr)
    for top, n in sorted(unknown_folders.items()):
        print("WARNING: %d files in the folder “%s”, which is not a collection this index knows (KNOWN_FOLDERS) — "
              "held back: not read, not counted, not in the source browser" % (n, top), file=sys.stderr)
    if prose_totals["files"] != prose_totals["chapterFiles"] + prose_totals["sections"] + prose_totals["headings"]:
        print("WARNING: the prose books do not add up: %s" % prose_totals, file=sys.stderr)
    print("dictionary: %d words · given %d times in %d verse entries · %d words with more than %d verses have a file of their own" % (
        len(dic), dict_stats["uses"], dict_stats["links"], len(dict_files), DICT_LISTED))
    if dict_stats["withAsterisk"]:
        print("WARNING: %d dictionary entries still carry an asterisk, e.g. %s" % (
            len(dict_stats["withAsterisk"]), ", ".join(dict_stats["withAsterisk"][:5])), file=sys.stderr)
    print("authorship list: %d of %d entries applied (%d words by other authors: %s)" % (
        authorship_report["applied"], authorship_report["entries"], authorship_report["words"],
        ", ".join("%s %d" % kv for kv in sorted(authorship_report["byTier"].items())) or "none"))
    for pr in authorship_report["problems"]:
        print("WARNING: authorship list, %s: %s" % (pr["unit"], pr["problem"]), file=sys.stderr)
    for pr in authorship_report["noLongerNeeded"]:
        print("NOTE: authorship list, %s: the file now carries %s (the entry corrected %s) — entry not applied, remove it" % (
            pr["unit"], pr["fileSaysNow"], pr["corrects"]), file=sys.stderr)
    for pr in not_persons["problems"]:
        print("WARNING: recipient kinds list, %s: %s — entry not applied" % (pr["page"], pr["problem"]), file=sys.stderr)
    for pr in kinds_report["problems"]:
        print("WARNING: talk kinds list, %s: %s — entry not applied" % (pr["file"], pr["problem"]), file=sys.stderr)
    if errors:
        print("WARNING: %d files could not be parsed, e.g. %s" % (len(errors), errors[0]), file=sys.stderr)
    print("%d files, %.1f MB in %s — %s · %.1fs (largest: %s %.2f MB)" % (
        len(WRITTEN), total_out / 1e6, os.path.relpath(OUT, ROOT),
        "nothing changed (index of %s)" % manifest["generatedAt"] if not REWRITTEN and not removed else
        "%d files written anew, %d stale files removed" % (len(REWRITTEN), removed),
        time.time() - t0, biggest[0][1], biggest[0][0] / 1e6))


if __name__ == "__main__":
    main()
