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

Besides the song files it reads, from the same mirror: the verse files the songs link to (their first line and
their own authority_profile) and the talk files named in PURPORT_TALKS (title, date, place, transcript).

Files written (contract mirrored in src/features/songs/lib.ts):
    index.json            { total, stanzas, words, songs: [SongStub] }  sorted by folded title
        SongStub = { id, t, th, a, aid, books, n, wc, first, moods, raga, dup }
                   + optional: att (attribution marked "(attributed)"), sub (subtitle, without the file-name
                     prefix "Song_" that 123 files carry), aka (alternative names),
                     x ("link" | "dup" | "none": text not in this file)
                   first = the first sung line; where that line has fewer than three words (an opening call:
                   "hari he", "rādhe") the next line is joined to it with " / "
    authors.json          [{ id, name, nameHi?, songs, books, family, code, attributed }]  ("UNKNOWN" = no author named)
    books.json            [{ id, title, songs: [[songNumber|null, songId], ...] in book order,
                             chapters: [title], ch: [chapter index per song, -1 = none] }]
    moods.json            [{ id, name, nameHi, songs }]            (ids are what SongStub.moods holds)
    ragas.json            [{ id, name, songs }]                     (names are what SongStub.raga holds; id = slug)
    canon.json            { unitId as written in stanza_index.canonical_links -> canonical verse id | null }
                          + the verse a lyric names on a line of its own, "(ŚB 2.1.11)" -> { "SB_2_01_011": id | null }
    verse_authority.json  { codes: { code: { family, by } }, verses: { verseId: code } } — for every verse a song
                          links to, the authority code of the verse file itself (whose translation it holds)
    by_verse.json         { songs: [[songId, title]], verses: { verseId: [[index into songs, stanza, m]] } }
                          m = "b" the stanza is the verse (lyric and translation), "l" its lyric is the verse,
                          "t" the stanza shows the verse's translation under a lyric of its own
    purports.json         { talks: { talkId: { t, d, loc, songs: [[songId, stanza | 0]] } },
                            twins: { second transcript file of a recording: talkId },
                            songs: { songId: { t, talks: [talkId] in date order } } }   (from PURPORT_TALKS)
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

_COMB = re.compile("[\u0300-\u036f]")
_WS = re.compile(r"\s+")
_DEVA = re.compile("[\u0900-\u097f]")
HDR = re.compile(r"^Stanza (\d+)(?:\s+—\s+\[(.*)\])?\s*$", re.M)
LABEL = re.compile(r"^(Lyric|Word for word|Translation|Extended translation|Note)(?:\s*\(([^)\n]*)\))?:[ \t]*(.*)$")
RAGA = re.compile(r"r[aā]ga|r[aā]gi[nṇ][iī]", re.I)
REFRAIN = re.compile(r"^\(\s*(?:(?:first|second|third|fourth)\s+)?refrain\s*\)$", re.I)   # the file's own label line
CITE = re.compile(r"^\(\s*(ŚB|SB|Bg\.?|BG|Cc\.?|CC)\s+([^)]*)\)$")                          # "(ŚB 12.3.51)" on a line of its own
PREFIX = re.compile(r"^Song_\s*")                                                              # file-name prefix in 123 subtitles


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


def cite_unit(line):
    """"(ŚB 12.3.51)" -> "SB_12_03_051" — the verse a lyric names on a line of its own, written as a verse file stem
    (the same reading as citeRef in src/features/songs/parse.ts); None when the line names no single verse."""
    m = CITE.match(line)
    if not m:
        return None
    book, rest = fold(m.group(1)).replace(".", ""), m.group(2).strip()
    if book == "sb":
        x = re.match(r"^(\d{1,2})\.(\d{1,2})\.(\d{1,3})$", rest)
        return "SB_%d_%02d_%03d" % tuple(int(g) for g in x.groups()) if x else None
    if book == "bg":
        x = re.match(r"^(\d{1,2})\.(\d{1,2})$", rest)
        return "BG_%d_%02d" % tuple(int(g) for g in x.groups()) if x else None
    x = re.match(r"^(Ādi|Adi|Madhya|Antya)(?:-l[īi]l[āa])?\s+(\d{1,2})\.(\d{1,3})$", rest)
    return "CC_%s_%02d_%03d" % (fold(x.group(1)).upper(), int(x.group(2)), int(x.group(3))) if x else None


def stanza_lyrics(text, cites=None):
    """[(stanza number, [sung line, ...])] in file order: the lines under "Lyric:", each as the file has it (escapes
    undone; the wide gaps between half-lines kept), without the file's own "(Refrain)" labels and "(ŚB 1.2.3)"
    source lines. The verses those source lines name are added to `cites` (a list) when one is given."""
    out, cur, in_lyric = [], None, False
    for raw in text.split("\n"):
        line = raw.strip()
        h = HDR.match(line)
        if h:
            cur = (int(h.group(1)), [])
            out.append(cur)
            in_lyric = False
            continue
        m = LABEL.match(line)
        if m:
            in_lyric = m.group(1) == "Lyric"
            line = m.group(3).strip()
            if not in_lyric:
                continue
        if in_lyric and cur is not None and line:
            line = unescape(line)
            if CITE.match(squash(line)):
                if cites is not None and cite_unit(squash(line)):
                    cites.append(cite_unit(squash(line)))
            elif not REFRAIN.match(squash(line)):
                cur[1].append(line)
    return out


def first_lyric_line(stanzas):
    """First sung line of the first stanza that has a lyric. A line that is only an opening call ("hari he" opens
    35 songs, "rādhe" 11, "bhāi-re" 7, "gurudev" 4) or names the speaker ("śrī-rudra uvāca") does not tell songs
    apart: the next line of the stanza is joined to it, the line break shown as " / ". A short line here is one of
    fewer than three words and fewer than 16 letters — a full Sanskrit quarter-verse of two long words stays alone."""
    def short(line):
        return (len(line.split()) < 3 and len(letters(line)) < 16) or fold(line).rstrip(" :").endswith("uvaca")
    for _, lines in stanzas:
        if not lines:
            continue
        first, i = squash(lines[0]), 1
        while short(squash(lines[i - 1])) and i < len(lines) and i < 3:
            first += " / " + squash(lines[i])
            i += 1
        return first
    return None


def clean_subtitle(sub, title):
    """The subtitle without the file-name prefix "Song_"; None when nothing but the title (or a stray character) is left."""
    sub = PREFIX.sub("", squash(sub or ""))
    return sub if len(sub) > 1 and fold(sub) != fold(title) else None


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


def load_verse(vid):
    try:
        with open(os.path.join(MIRROR, "verses", vid.split("_")[0], vid + ".json"), encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return None


def verse_first_line(vid):
    d = load_verse(vid) or {}
    for ln in (d.get("verse_text_iast") or d.get("verse_text") or "").split("\n"):
        if ln.strip():
            return squash(ln)
    return None


# --------------------------------------------------------------------------- talks on a song
# Reviewed table (6 December 2026): the talks of Śrīla Prabhupāda whose OWN TITLE names a song — he sings it, spells
# it out word by word, or gives its purport — and the song(s) of this collection that the title means.
#   (talk id, second transcript file of the same recording or None, [song ids])
# How each row was checked: the title of the talk was read; a program then counted the lyric lines of the song that
# stand, letter for letter, in the transcript (the count is printed at every run and written into
# docs/audit/fix/handback/songs.md); the three rows the program cannot confirm that way — the two "Jaya
# Rādhā-Mādhava" talks (the file sets "(jaya)" in brackets) and "Purport to Parama Koruṇa" of 1975 (the recording
# starts inside the first line) — were read. Talks that sing or quote a song under another title (classes,
# initiations, conversations) are not in the table. A row whose talk or song is not in the mirror is left out with
# a warning; nothing here is taken from the knowledge layer.
PURPORT_TALKS = [
    ("660330_CONV_NEW_YORK", "660330_PU_NEW_YORK", ["SONG_BHAJA_HU_RE_MANA"]),
    ("661105_CONV_NEW_YORK", None, ["SONG_ISVARA_PARAMA_KRSNA", "SONG_GOVINDAM_PRAYERS"]),
    ("670316_CONV_SAN_FRANCISCO", "670316_PU_SAN_FRANCISCO", ["SONG_BHAJA_HU_RE_MANA"]),
    ("680717_CONV_MONTREAL", "680717_PU_MONTREAL", ["SONG_SRI_KRSNA_CAITANYA_PRABHU_DOYA_KORO_MORE"]),
    ("681113_CONV_LOS_ANGELES", None, ["SONG_HARI_HARI_BIPHALE_JANAMA"]),
    ("681118_CONV_LOS_ANGELES", None, ["SONG_KRSNOTKIRTANA_GANA_NARTANA"]),
    ("681221_CONV_LOS_ANGELES", "681221_PU_LOS_ANGELES", ["SONG_NITAI_PADA_KAMALA"]),
    ("681225_CONV_LOS_ANGELES", "681225_PU_LOS_ANGELES", ["SONG_MUNKUNDA_MALA_STOTRAM"]),
    ("681226_CONV_LOS_ANGELES_B", None, ["SONG_KRSNOTKIRTANA_GANA_NARTANA"]),
    ("681226_CONV_LOS_ANGELES_C", None, ["SONG_HARI_HARI_BIPHALE_JANAMA"]),
    ("681228_CONV_LOS_ANGELES_B", "681228_PU_LOS_ANGELES_B", ["SONG_CETO_DARPANA_MARJANAM"]),
    ("681229_CONV_LOS_ANGELES", "681229_PU_LOS_ANGELES", ["SONG_GAURANGA_BOLITE_HABE"]),
    ("681231_CONV_LOS_ANGELES", "681231_PU_LOS_ANGELES", ["SONG_JAYA_JAYA_GORACANDER_AROTIK"]),
    ("690102_CONV_LOS_ANGELES", None, ["SONG_SAMSARA_DAVANALA_LIDHA_LOKA"]),
    ("690104_CONV_LOS_ANGELES", None, ["SONG_PARAMA_KARUNA_PAHU_DUI_JANA"]),
    ("690106_CONV_LOS_ANGELES", None, ["SONG_GAURANGERA_DUTI_PADA"]),
    ("690107_CONV_LOS_ANGELES", "690107_PU_LOS_ANGELES", ["SONG_BHAJA_HU_RE_MANA"]),
    ("690108_CONV_LOS_ANGELES", None, ["SONG_MANGALACARAN", "SONG_MANGALACARANA_FULL", "SONG_MANGALACARANA_SHORT"]),
    ("690109_CONV_LOS_ANGELES", None, ["SONG_GAURANGA_BOLITE_HABE"]),
    ("690110_CONV_LOS_ANGELES_B", None, ["SONG_GORA_PAHUN"]),
    ("690111_CONV_LOS_ANGELES", None, ["SONG_SRI_KRSNA_CAITANYA_PRABHU_DOYA_KORO_MORE"]),
    ("690116_CONV_LOS_ANGELES", None, ["SONG_PARAMA_KARUNA_PAHU_DUI_JANA"]),
    ("690131_CONV_LOS_ANGELES", None, ["SONG_NITAI_PADA_KAMALA"]),
    ("690315_CONV_HAWAII", None, ["SONG_SRI_KRSNA_CAITANYA_PRABHU_DOYA_KORO_MORE"]),
    ("690520_CONV_COLOMBUS", None, ["SONG_JIV_JAGO_JIV_JAGO"]),
    ("690910_CONV_HAMBURG", None, ["SONG_HARI_HARI_BIPHALE_JANAMA"]),
    ("700218_CONV_LOS_ANGELES", None, ["SONG_PRALAYA_PAYODHI_JALE", "SONG_SRI_DASAVTAR_STOTRA"]),
    ("700704_CONV_SAN_FRANCISCO", None, ["SONG_SAMSARA_DAVANALA_LIDHA_LOKA"]),
    ("700801_SB_2_1_11_LOS_ANGELES", None, ["SONG_NAMASTE_NARASIMHAYA"]),
    ("700802_CONV_LOS_ANGELES", "700802_PU_LOS_ANGELES", ["SONG_NAMASTE_NARASIMHAYA"]),
    ("710214_CONV_GORAKPHUR", None, ["SONG_JAYA_RADHA_MADHAVA"]),
    ("710720_CONV_NEW_YORK_B", None, ["SONG_JAYA_RADHA_MADHAVA"]),
    ("710810_SB_1_2_2_LONDON", None, ["SONG_SAMSARA_DAVANALA_LIDHA_LOKA"]),
    ("710919_CONV_NAIROBI", None, ["SONG_SAMSARA_DAVANALA_LIDHA_LOKA"]),
    ("720402_CONV_SYDNEY_B", None, ["SONG_HARI_HARI_BIPHALE_JANAMA"]),
    ("720527_CONV_LOS_ANGELES_B", "720527_PU_LOS_ANGELES_B", ["SONG_BHAJA_HU_RE_MANA"]),
    ("720922_CONV_LOS_ANGELES", None, ["SONG_MANASA_DEHO_GEHO_JO_KICHU_MOR"]),
    ("720923_CONV_LOS_ANGELES", None, ["SONG_NITAI_GUNA_MANI"]),
    ("720924_CONV_LOS_ANGELES", None, ["SONG_NITAI_GUNA_MANI"]),
    ("720925_CONV_LOS_ANGELES", None, ["SONG_JAYA_RADHE_JAYA_KRSNA_JAYA_VRNDAVANA"]),
    ("720926_CONV_LOS_ANGELES", None, ["SONG_ANADI_KARAMA_PHALE"]),
    ("720927_CONV_LOS_ANGELES", None, ["SONG_SUDDHA_BHAKATA_CARANA_RENU"]),
    ("721002_CONV_LOS_ANGELES", None, ["SONG_AMAR_JIVAN"]),
    ("730909_CONV_STOCKHOLM_B", None, ["SONG_SAMSARA_DAVANALA_LIDHA_LOKA"]),
    ("740317_SB_2_1_2_VṚNDĀVANA", None, ["SONG_KRSNOTKIRTANA_GANA_NARTANA"]),
    ("750228_CONV_ATLANTA", "750228_PU_ATLANTA", ["SONG_PARAMA_KARUNA_PAHU_DUI_JANA"]),
]


def letters(s):
    return re.sub(r"[^a-z]+", "", fold(s))


def load_talks(ids):
    """talk id -> the talk file of the mirror, for the ids asked for (file names compared in one Unicode form)."""
    want = {unicodedata.normalize("NFC", i): i for i in ids}
    out = {}
    ldir = os.path.join(MIRROR, "lectures")
    if not os.path.isdir(ldir):
        return out
    for sub in sorted(os.listdir(ldir)):
        d = os.path.join(ldir, sub)
        if not os.path.isdir(d):
            continue
        for f in os.listdir(d):
            key = unicodedata.normalize("NFC", f[:-5]) if f.endswith(".json") else None
            if key in want:
                try:
                    with open(os.path.join(d, f), encoding="utf-8") as fh:
                        out[want[key]] = json.load(fh)
                except (OSError, ValueError):
                    pass
    return out


def lines_in_talk(stanzas, talk_letters):
    """How many distinct lyric half-lines of a song (12 letters or more; bracketed calls such as "(jaya)" left out)
    stand in a transcript, and in which stanzas -> (found, of, [stanza numbers])."""
    per = {}
    for n, lines in stanzas:
        for ln in lines:
            for part in re.split(r"\s{3,}", ln):
                x = letters(re.sub(r"\([^)]{1,8}\)", " ", part))
                if len(x) >= 12:
                    per.setdefault(x, set()).add(n)
    hit = [x for x in per if x in talk_letters]
    return len(hit), len(per), sorted(set(n for x in hit for n in per[x]))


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
    lyrics, titles = {}, {}        # song id -> stanza_lyrics(...), title
    by_verse = defaultdict(list)   # verse id -> [(song id, stanza number, "b" | "l" | "t")]
    joined = prefixed = n_cited = 0

    for sid, d in raw.items():
        p = d.get("song_profile") or {}
        title = squash(p.get("title") or d.get("chapter_title") or sid)
        name, _, att = split_bilingual(p.get("author_as_found") or "Unknown")
        aid = p.get("author_id") or None
        stanzas = d.get("stanza_index") or []
        text = d.get("full_chapter_text") or ""
        cited = []
        lyrics[sid] = stanza_lyrics(text, cited)
        for u in cited:
            if u not in canon:
                canon[u] = resolve_unit(u, stems)
                n_cited += 1
        titles[sid] = title
        first = first_lyric_line(lyrics[sid])
        joined += 1 if first and " / " in first else 0
        for st in stanzas:
            for ln in st.get("canonical_links") or []:
                u = ln.get("unit_id")
                if u and u not in canon:
                    canon[u] = resolve_unit(u, stems)
                m = {"both": "b", "lyric": "l", "translation": "t"}.get(ln.get("match"))
                row = (sid, st.get("stanza_number"), m)
                if u and canon.get(u) and m and isinstance(row[1], int) and row not in by_verse[canon[u]]:
                    by_verse[canon[u]].append(row)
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
        sub = clean_subtitle(p.get("subtitle"), title)
        prefixed += 1 if PREFIX.match(squash(p.get("subtitle") or "")) else 0
        if sub:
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
    ragas, raga_ids = [], set()
    for r, n in sorted(raga_count.items(), key=lambda kv: (-kv[1], fold(kv[0]))):
        rid = base_id = slugify(r) or "raga"
        k = 2
        while rid in raga_ids:           # two names with one slug: keep both pages apart
            rid = "%s-%d" % (base_id, k)
            k += 1
        raga_ids.add(rid)
        ragas.append({"id": rid, "name": r, "songs": n})
    if ragas:
        dump("ragas.json", ragas, written)
    dump("canon.json", {k: canon[k] for k in sorted(canon)}, written)

    # ---- whose translation each linked verse file holds: the verse file's own authority_profile, nothing inferred
    codes, verse_code, no_profile = {}, {}, []
    for vid in sorted(set(v for v in canon.values() if v)):
        ap = (load_verse(vid) or {}).get("authority_profile") or {}
        code, fam = ap.get("authority_code"), ap.get("authority_family")
        if not code or not fam:
            no_profile.append(vid)
            continue
        entry = {"family": fam, "by": squash(ap.get("author_attribution") or "") or None}
        key = code
        if codes.get(key, entry)["family"] != fam:     # one code, two families: keep them apart
            key = "%s:%s" % (code, fam)
        codes.setdefault(key, entry)
        verse_code[vid] = key
    dump("verse_authority.json", {"codes": {k: codes[k] for k in sorted(codes)}, "verses": verse_code}, written)

    # ---- verse -> the stanzas that are, or stand for, that verse
    bv_songs = sorted(set(sid for rows in by_verse.values() for sid, _, _ in rows), key=lambda sid: (sort_key(titles[sid]), sid))
    bv_at = {sid: i for i, sid in enumerate(bv_songs)}
    dump("by_verse.json", {
        "songs": [[sid, titles[sid]] for sid in bv_songs],
        "verses": {vid: [[bv_at[sid], n, m] for sid, n, m in sorted(by_verse[vid], key=lambda r: (bv_at[r[0]], r[1]))] for vid in sorted(by_verse)},
    }, written)

    # ---- talks on a song (PURPORT_TALKS): what the mirror holds of each row, and the lyric lines found in the transcript
    talk_files = load_talks([t for t, _, _ in PURPORT_TALKS] + [tw for _, tw, _ in PURPORT_TALKS if tw])
    p_talks, p_twins, p_songs, p_missing, p_weak, p_pairs = {}, {}, defaultdict(list), [], [], 0
    for tid, twin, sids in PURPORT_TALKS:
        td = talk_files.get(tid)
        if not td:
            p_missing.append(tid)
            continue
        talk_letters = letters("\n".join((seg.get("text") or "") for seg in (td.get("segments") or [])))
        songs_of = []
        for sid in sids:
            if sid not in raw:
                p_missing.append("%s (of %s)" % (sid, tid))
                continue
            found, of, at = lines_in_talk(lyrics[sid], talk_letters)
            if found < 2:
                p_weak.append("%s ~ %s: %d of %d" % (tid, sid, found, of))
            # the talk is about one stanza of a long song (one verse of the Mukunda-mālā): the link opens that stanza
            stanza = at[0] if len(at) == 1 and at[0] > 1 and len(lyrics[sid]) > 4 else 0
            songs_of.append([sid, stanza])
            p_songs[sid].append(tid)
            p_pairs += 1
        if not songs_of:
            continue
        p_talks[tid] = {"t": squash(td.get("lecture_title") or td.get("raw_title") or tid), "d": td.get("date_iso") or None,
                        "loc": squash(td.get("location") or "") or None, "songs": songs_of}
        if twin and twin in talk_files:
            p_twins[twin] = tid
    dump("purports.json", {
        "talks": {k: p_talks[k] for k in sorted(p_talks)}, "twins": {k: p_twins[k] for k in sorted(p_twins)},
        "songs": {sid: {"t": titles[sid], "talks": sorted(p_songs[sid], key=lambda t: (p_talks[t]["d"] or "9999", t))} for sid in sorted(p_songs)},
    }, written)

    # ---- remove what this run did not produce (files of an earlier contract: the first-line shards no screen read)
    removed = 0
    for base, _, names in os.walk(OUT):
        for n in names:
            rel = os.path.relpath(os.path.join(base, n), OUT).replace(os.sep, "/")
            if rel not in written and (n.endswith(".json") or n.endswith(".tmp")):
                os.remove(os.path.join(base, n))
                removed += 1
    for base, _, _ in os.walk(OUT, topdown=False):
        if base != OUT and not os.listdir(base):
            os.rmdir(base)

    # ---- report
    biggest = max(written.items(), key=lambda kv: kv[1])
    unresolved = sorted(k for k, v in canon.items() if not v)
    print("[songs] source: %s" % SONGS)
    print("[songs] %d songs · %d stanzas · %d words · %d authors (+%d songs with no author named) · %d songbooks"
          % (len(stubs), n_stanzas, n_words, len([a for a in authors if a["id"] != UNKNOWN]), a_songs.get(UNKNOWN, 0), len(book_rows)))
    print("[songs] extraction status: %s" % ", ".join("%s %d" % kv for kv in sorted(status.items())))
    print("[songs] first lines: %d of %d songs (%d begin with a call of one or two words: next line joined) · %d without a lyric in the mirror"
          % (sum(1 for s in stubs if s["first"]), len(stubs), joined, sum(1 for s in stubs if not s["first"])))
    print("[songs] subtitles: %d shown (%d files carry the prefix \"Song_\"; it is not shown)" % (sum(1 for s in stubs if s.get("sub")), prefixed))
    print("[songs] moods: %d (%d songs tagged) · rāgas: %d (%d songs) · duplicates: %d · devanagari titles: %d"
          % (len(moods), sum(1 for s in stubs if s["moods"]), len(ragas), sum(raga_count.values()),
             sum(1 for s in stubs if s["dup"]), sum(1 for s in stubs if s["th"])))
    print("[songs] canonical verse links: %d distinct units (%d of them named only on a line of a lyric), %d not in this library%s"
          % (len(canon), n_cited, len(unresolved), (" (" + ", ".join(unresolved[:8]) + ")") if unresolved else ""))
    print("[songs] linked verses by the verse file's own authority: %s%s"
          % (", ".join("%s (%s) %d" % (k, codes[k]["family"], n) for k, n in sorted(Counter(verse_code.values()).items())) or "none",
             (" · %d verse file(s) without an authority profile: %s" % (len(no_profile), ", ".join(no_profile[:8]))) if no_profile else ""))
    print("[songs] verse -> song: %d verses in %d songs (%s)"
          % (len(by_verse), len(bv_songs), ", ".join("%s %d" % kv for kv in sorted(Counter(m for rows in by_verse.values() for _, _, m in rows).items()))))
    print("[songs] talks on a song: %d talks (+%d second transcript files) · %d songs · %d pairs%s"
          % (len(p_talks), len(p_twins), len(p_songs), p_pairs,
             (" · fewer than two lyric lines found in the transcript (read by hand): " + "; ".join(p_weak)) if p_weak else ""))
    if ragged:
        print("[songs] note: %d songbook(s) have chapters that are not contiguous in song-number order" % ragged)
    print("[songs] wrote %d files, %.1f KB in total; largest %s = %.1f KB; %d stale file(s) removed"
          % (len(written), sum(written.values()) / 1024.0, biggest[0], biggest[1] / 1024.0, removed))
    for b in bad:
        print("[songs] WARNING unreadable file skipped: %s" % b, file=sys.stderr)
    if p_missing:
        print("[songs] WARNING talks-on-a-song table: not in the mirror, row left out: %s" % ", ".join(p_missing), file=sys.stderr)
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
