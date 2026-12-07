#!/usr/bin/env python3
"""build_coverage.py — link every stage 3 file to its stage 4 knowledge-graph file(s) and measure the coverage.

    python3 scripts/build_coverage.py [--stage3 DIR] [--stage4 DIR] [--out public/index/stage4] [--jobs 3]
                                      [--cache FILE] [--commit SHA] [--quarantine FILE] [--limit N] [--quiet]

Stage 3 = the unaltered source corpus mirrored in public/corpus/stage3/ (never written to).
Stage 4 = AI-extracted knowledge-graph files ("pending review") in data/stage4/ (never written to):
    kg_extracted_v8/{VERSE_ID}_kg_v8_claude.json                 one per verse file
    kg_extracted_v9_lectures/{SEGMENT_ID}_kg_v9_claude.json      one per lecture segment
    kg_extracted_v10_letters/{LETTER_ID}_kg_v10_claude.json      one per letter
    kg_extracted_v10_prose/{CHUNK_ID}_kg_v10_claude.json         one per prose chunk
A stage 3 file is linked to stage 4 through the ids it declares itself (lecture `segments[].segment_id`, prose/song
`chunks[].chunk_id`, verse / letter file stem) — NOT through its file name alone: 138 lecture files are alias twins of
another file and split chapters keep one chunk numbering across their part files. Each stage 4 file is read and the
source it names in its own JSON is compared with its file name; disagreements are reported.

Writes ONLY under --out (default public/index/stage4/), the contract of src/lib/stage4.ts:
    summary.json                       totals, per-collection numbers, breakdowns, groups, machine-readable report
    verses|lectures|letters|prose|songs.json   one column-oriented row per stage 3 file
    detail/{kind}/{shard}.json         one record per stage 3 file with every part (segment / chunk) and its counts
    missing.json                       stage 3 ids with no or partial stage 4
    orphans.json                       stage 4 files without a stage 3 counterpart, unexpected files, quarantined files
Pure stdlib, multiprocessing (default 3 jobs), idempotent (unchanged input -> byte-identical output, nothing rewritten),
defensive (a bad file is counted and listed, never fatal).  See docs/STAGE4_LINKS.md.
"""
import argparse, hashlib, json, os, re, sys, time
from collections import Counter, defaultdict
from multiprocessing import Pool

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_STAGE3 = os.path.join(ROOT, "public", "corpus", "stage3")
DEFAULT_STAGE4 = os.path.join(ROOT, "data", "stage4")
# a second copy of the stage 4 tree (a clone of the source), used only when KCKE_STAGE4_FALLBACK names one and data/stage4 is
# missing or incomplete. No default: the output is made from the repository alone (audit A10c-01).
FALLBACK_STAGE4 = os.environ.get("KCKE_STAGE4_FALLBACK", "")
# the sync's record of upstream's _quarantine/ (names, sizes and reasons; the folder itself is not mirrored) — scripts/mirror_tool.py
QUARANTINE_RECORD = os.path.join(ROOT, "data", "stage4_quarantine.json")
DEFAULT_OUT = os.path.join(ROOT, "public", "index", "stage4")
SOURCE_REPO = "zelarhq/kkce-kg-poc"
SOURCE_PATH = "data/stage4"
NOTICE = ("AI-extracted, pending review. Stage 4 files are machine-made knowledge-graph drafts of the stage 3 texts; "
          "none has been approved by a human reviewer yet. They are study aids, not the words of Śrīla Prabhupāda — "
          "always read the stage 3 source text.")
SCHEMA = 1

# key, kind, stage 3 folder, label, what one stage 4 file covers, folder-name test for stage 4 folders
COLLECTIONS = [
    {"key": "verses", "kind": "v", "dir": "verses", "label": "Verses & purports", "part": "verse", "partPlural": "verses"},
    {"key": "lectures", "kind": "l", "dir": "lectures", "label": "Lectures & conversations", "part": "segment", "partPlural": "segments"},
    {"key": "letters", "kind": "t", "dir": "letters", "label": "Letters", "part": "letter", "partPlural": "letters"},
    {"key": "prose", "kind": "b", "dir": "other_texts", "label": "Prose books", "part": "chunk", "partPlural": "chunks"},
    {"key": "songs", "kind": "s", "dir": "songs", "label": "Vaiṣṇava songs", "part": "chunk", "partPlural": "chunks"},
]
COLL = {c["key"]: c for c in COLLECTIONS}
BY_DIR = {c["dir"]: c["key"] for c in COLLECTIONS}

# countable things in one stage 4 file: key -> top-level JSON arrays whose lengths are summed
COUNT_SPEC = [
    ("chunks", ["semantic_chunks"]), ("concepts", ["concept_nodes"]), ("claims", ["claim_nodes"]),
    ("rels", ["relationship_records"]), ("cites", ["scriptural_source_nodes"]), ("questions", ["question_nodes"]),
    ("analogies", ["analogies"]), ("refuted", ["refuted_views"]), ("instructions", ["instructions"]),
    ("stories", ["stories_or_events"]), ("chains", ["process_chains"]), ("terms", ["sanskrit_terms"]),
    # ---- the keys above are the "main" ones carried by the rows files; all of them are in the detail shards
    ("answers", ["answer_nodes"]), ("answered", []), ("evidence", ["evidence_records"]),
    ("structure", ["source_structure_nodes"]), ("tags", ["domain_tags"]), ("flags", ["siddhanta_validation_flags"]),
    ("gaps", ["source_gap_report"]), ("warnings", ["validation_warnings"]),
    ("links", ["cross_segment_link_candidates", "cross_letter_link_candidates", "cross_chunk_link_candidates"]),
    ("repairs", ["repair_log"]),
]
COUNT_KEYS = [k for k, _ in COUNT_SPEC]
MAIN_KEYS = COUNT_KEYS[:12]
COUNT_LABELS = {
    "chunks": "Semantic chunks", "concepts": "Concept nodes", "claims": "Claim nodes", "rels": "Relationship records",
    "cites": "Scripture citations", "questions": "Question nodes", "analogies": "Analogies", "refuted": "Refuted views",
    "instructions": "Instructions", "stories": "Stories & events", "chains": "Process chains", "terms": "Sanskrit terms",
    "answers": "Answer nodes", "answered": "Questions answered (per chunk)", "evidence": "Evidence records",
    "structure": "Source-structure nodes", "tags": "Domain tags", "flags": "Siddhānta validation flags",
    "gaps": "Source-gap notes", "warnings": "Validation warnings", "links": "Cross-unit link candidates", "repairs": "Repair-log entries",
}
BASE_SECTIONS = [
    "extraction_metadata", "source_record", "source_hierarchy", "source_structure_nodes", "semantic_chunks", "sanskrit_terms",
    "concept_nodes", "claim_nodes", "relationship_records", "evidence_records", "scriptural_source_nodes", "analogies",
    "refuted_views", "process_chains", "instructions", "stories_or_events", "domain_tags", "siddhanta_validation_flags",
    "source_gap_report", "validation_warnings", "postprocessing", "quality_report",
]
VERDICTS = ["PASS", "PASS_WITH_WARNINGS", "NEEDS_REVIEW", "NON_EXTRACTABLE_SOURCE", "FAIL", "UNKNOWN"]
VERDICT_RANK = {"PASS": 0, "PASS_WITH_WARNINGS": 1, "UNKNOWN": 2, "NEEDS_REVIEW": 3, "NON_EXTRACTABLE_SOURCE": 4, "FAIL": 5}
NODE_STATUS = ["AI_EXTRACTED_PENDING_REVIEW", "NEEDS_SENIOR_REVIEW", "NEEDS_SOURCE_VERIFICATION", "REJECTED"]
PRIORITIES = ["P0_CRITICAL", "P1_HIGH", "P2_MEDIUM", "P3_LOW"]
RISKS = ["none", "low", "medium", "high", "critical"]
# part states
MISSING, PRESENT, EMPTY, UNREADABLE = 0, 1, 2, 3
# row flags
F_ALIAS, F_EMPTY, F_EXPLICIT, F_EXCLUDED, F_QUARANTINED, F_UNREADABLE, F_EXTRA, F_IRREGULAR = 1, 2, 4, 8, 16, 32, 64, 128
FLAG_NAMES = [("alias", F_ALIAS), ("empty", F_EMPTY), ("explicit", F_EXPLICIT), ("excluded", F_EXCLUDED), ("quarantined", F_QUARANTINED),
              ("unreadable", F_UNREADABLE), ("extra", F_EXTRA), ("irregular", F_IRREGULAR)]
# anything shaped like an e-mail address (also with the full-width at signs): never written out (audit A8b-02) —
# 378 stage 4 files name the person who supplied their input; this index never needs that field, and a new one is masked
EMAIL_RE = re.compile(r"[^\s\"'<>()\[\],;:@\uff20\ufe6b]+[@\uff20\ufe6b][^\s\"'<>()\[\],;:@\uff20\ufe6b]*?\.[^\W\d_][^\s\"'<>()\[\],;:@\uff20\ufe6b]*")
EMAIL_WITHHELD = "[e-mail address withheld]"
# the fields in which a stage 4 file names its stage 3 source, most specific first (key in rec["ids"], JSON path)
ID_FIELDS = {
    "verses": [("input", "source_record.input_file_trace.input_file_name"), ("src", "source_record.source_id"),
               ("ext", "extraction_metadata.extraction_id"), ("canon", "id_validation.canonical_source_id"), ("verse", "source_hierarchy.verse_id")],
    "lectures": [("segment", "source_record.segment_id"), ("h_segment", "source_hierarchy.segment_id"),
                 ("target", "extraction_metadata.context_window_trace.target_segment_id"), ("ext", "extraction_metadata.extraction_id"),
                 ("canon", "id_validation.canonical_source_id"), ("src", "source_record.source_id")],
    "letters": [("letter", "source_record.letter_id"), ("h_letter", "source_hierarchy.letter_id"), ("unit", "extraction_metadata.unit_id"),
                ("target", "extraction_metadata.context_window_trace.target_letter_id"), ("ext", "extraction_metadata.extraction_id"),
                ("canon", "id_validation.canonical_source_id"), ("src", "source_record.source_id")],
    "prose": [("chunk", "source_record.chunk_id"), ("h_chunk", "source_hierarchy.chunk_id"), ("unit", "extraction_metadata.unit_id"),
              ("target", "extraction_metadata.context_window_trace.target_chunk_id"), ("ext", "extraction_metadata.extraction_id"),
              ("canon", "id_validation.canonical_source_id"), ("src", "source_record.source_id")],
}
ID_FIELDS["songs"] = ID_FIELDS["prose"]

NAME_RE = re.compile(r"^(?P<id>.+)_kg_(?P<tag>v\d+)_claude\.json$")
TAG_RE = re.compile(r"^kg_extracted_(v\d+)(?:_(.+))?$")
MODEL_RE = re.compile(r"claude-[a-z]+-\d+(?:-\d+)*")
DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})")
_ENUM = re.compile(r"[^A-Z0-9_]")
MONTHS = ["?", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
VERSE_BOOKS = ["BG", "SB", "CC", "ISO", "NOI"]
VERSE_TITLES = {"BG": "Bhagavad-gītā As It Is", "SB": "Śrīmad-Bhāgavatam", "CC": "Śrī Caitanya-caritāmṛta", "ISO": "Śrī Īśopaniṣad", "NOI": "The Nectar of Instruction"}
LILA = {"ADI": "Ādi", "MADHYA": "Madhya", "ANTYA": "Antya"}
LILA_ORDER = {"ADI": 0, "MADHYA": 1, "ANTYA": 2}
LECTURE_FOLDERS = {"BG_v2": "Bhagavad-gītā classes", "SB_v2": "Śrīmad-Bhāgavatam classes", "CC_v2": "Caitanya-caritāmṛta classes", "CONV_v2": "Conversations, walks & other talks"}

S3_ROOT = DEFAULT_STAGE3
S4_ROOT = DEFAULT_STAGE4


# ----------------------------------------------------------------------------------------------- helpers
def enum(v, allowed, other="OTHER", missing="UNKNOWN", upper=True):
    """normalise a model-written enum value: stray back-ticks and typos are common ("P1_HIG`H")"""
    if not isinstance(v, str) or not v.strip():
        return missing
    s = v.strip().upper() if upper else v.strip().lower()
    s = _ENUM.sub("", s) if upper else re.sub(r"[^a-z_]", "", s)
    return s if s in allowed else other


def strip_lecture(v):
    return v[8:] if isinstance(v, str) and v.startswith("LECTURE_") else v


def stem_of(v):
    """'BG_2_13.json' -> 'BG_2_13' (declared input-file names)"""
    if not isinstance(v, str):
        return None
    v = v.rsplit("/", 1)[-1]
    return v[:-5] if v.endswith(".json") else v


def stated_id(v):
    """a source id as a stage 4 file writes it -> comparable form ('LECTURE_x' and 'x.json' both mean x)"""
    if not isinstance(v, str) or not v:
        return None
    return stem_of(strip_lecture(v))


def day_of(v):
    if isinstance(v, str):
        m = DATE_RE.match(v)
        if m:
            return v[:10]
    return None


def g(d, *path):
    for p in path:
        if not isinstance(d, dict):
            return None
        d = d.get(p)
    return d


def shard_of(kind, id_):
    """detail shard of a stage 3 id — MUST stay identical to s4Shard() in src/lib/stage4.ts"""
    if kind == "v":
        p = id_.split("_")
        if p[0] in ("ISO", "NOI") or len(p) < 3:
            return p[0]
        return "_".join(p[:-1])                       # division key: BG_2, SB_1_02, CC_ADI_01
    if kind == "l":
        return id_[:4] if re.match(r"^\d{4}", id_) else "misc"   # YYMM
    if kind == "t":
        m = re.match(r"^LTR_(\d{4})", id_)
        return m.group(1) if m else "undated"
    if kind == "b":
        return id_.split("_")[0]
    m = re.match(r"^SONG_([A-Za-z0-9])", id_)
    return m.group(1).upper() if m else "misc"


def verse_sort_key(id_):
    p = id_.split("_")
    b = VERSE_BOOKS.index(p[0]) if p[0] in VERSE_BOOKS else 9
    nums = []
    for x in p[1:]:
        if x in LILA_ORDER:
            nums.append(LILA_ORDER[x])
        else:
            m = re.match(r"\d+", x)
            nums.append(int(m.group(0)) if m else 0)
    return (b, nums, id_)


def verse_division(id_):
    p = id_.split("_")
    if p[0] in ("ISO", "NOI") or len(p) < 3:
        return p[0]
    return "_".join(p[:-1])


def verse_section(div):
    p = div.split("_")
    if p[0] in ("SB", "CC") and len(p) >= 2:
        return p[0] + "_" + p[1]
    return p[0]


def section_label(sec):
    p = sec.split("_")
    if p[0] == "SB" and len(p) > 1:
        return "Śrīmad-Bhāgavatam · Canto %d" % int(p[1])
    if p[0] == "CC" and len(p) > 1:
        return "Caitanya-caritāmṛta · %s-līlā" % LILA.get(p[1], p[1])
    return VERSE_TITLES.get(p[0], sec)


def month_key(date, id_hint=None):
    """'1975-06-12' -> ('1975-06', '1975'); unknown month -> 'YYYY-00'; undated -> ('undated', 'undated')"""
    if isinstance(date, str):
        m = DATE_RE.match(date)
        if m:
            mo = m.group(2) if "01" <= m.group(2) <= "12" else "00"
            return "%s-%s" % (m.group(1), mo), m.group(1)
        m = re.match(r"^(\d{4})", date)
        if m:
            return m.group(1) + "-00", m.group(1)
    return "undated", "undated"


# ----------------------------------------------------------------------------------------------- stage 3 scan (worker)
def scan3(rel):
    """one stage 3 file -> small record. Never raises."""
    parts = rel.split("/")
    key = BY_DIR.get(parts[0])
    stem = parts[-1][:-5]
    rec = {"c": key, "id": stem, "rel": rel}
    path = os.path.join(S3_ROOT, rel)
    try:
        rec["b"] = os.path.getsize(path)
        with open(path, "rb") as fh:
            d = json.loads(fh.read())
        if not isinstance(d, dict):
            raise ValueError("top level is %s" % type(d).__name__)
    except Exception as e:  # noqa: BLE001 — a bad stage 3 file is reported, never fatal
        rec["err"] = "%s: %s" % (type(e).__name__, str(e)[:160])
        return rec
    try:
        if key == "verses":
            rec["decl"] = d.get("verse_id")
            # a file that holds several verses (SB 5.16.13–14): the last one, as the reading page names it (src/features/reader/lib.ts verseEnd)
            vr = d.get("verse_range") if isinstance(d.get("verse_range"), dict) else {}
            e = vr.get("end_verse_num") if isinstance(vr.get("end_verse_num"), int) else d.get("verse_num_end")
            vn = d.get("verse_num")
            n = vn if isinstance(vn, int) else (int(vn) if isinstance(vn, str) and vn.isdigit() else None)
            if isinstance(e, int) and not isinstance(e, bool) and n is not None and e > n:
                rec["e"] = e
        elif key == "lectures":
            rec["decl"] = d.get("lecture_id")
            rec["d"] = d.get("date_iso") if isinstance(d.get("date_iso"), str) else None
            rec["t"] = d.get("lecture_title") if isinstance(d.get("lecture_title"), str) else ""
            rec["cat"] = d.get("lecture_category_type") if isinstance(d.get("lecture_category_type"), str) else ""
            rec["folder"] = parts[1] if len(parts) > 2 else ""
            segs = d.get("segments")
            rec["parts"] = [[s.get("segment_id"), s.get("word_count") if isinstance(s.get("word_count"), int) else 0]
                            for s in (segs if isinstance(segs, list) else []) if isinstance(s, dict) and isinstance(s.get("segment_id"), str)]
        elif key == "letters":
            md = d.get("metadata") if isinstance(d.get("metadata"), dict) else {}
            rec["decl"] = d.get("letter_id")
            rec["d"] = md.get("date_written") if isinstance(md.get("date_written"), str) else None
            rec["t"] = md.get("recipient_name") if isinstance(md.get("recipient_name"), str) else ""
            rec["w"] = d.get("word_count") if isinstance(d.get("word_count"), int) else 0
        elif key in ("prose", "songs"):
            ch = d.get("chunks")
            rec["parts"] = [[c.get("chunk_id"), c.get("word_count") if isinstance(c.get("word_count"), int) else 0]
                            for c in (ch if isinstance(ch, list) else []) if isinstance(c, dict) and isinstance(c.get("chunk_id"), str)]
            rec["bt"] = d.get("book_title") if isinstance(d.get("book_title"), str) else ""
            if key == "prose":
                rec["book"] = parts[1] if len(parts) > 2 else (d.get("book_code") or "")
                rec["n"] = d.get("chapter_number") if isinstance(d.get("chapter_number"), int) else None
                rec["t"] = d.get("chapter_title") if isinstance(d.get("chapter_title"), str) else ""
                rec["sec"] = d.get("section") if isinstance(d.get("section"), str) else ""
                pm = d.get("processing_metadata") if isinstance(d.get("processing_metadata"), dict) else {}
                if isinstance(pm.get("part"), int):
                    rec["split"] = [pm.get("part"), pm.get("total_parts")]
            else:
                sp = d.get("song_profile") if isinstance(d.get("song_profile"), dict) else {}
                rec["decl"] = d.get("song_id")
                rec["book"] = d.get("book_code") if isinstance(d.get("book_code"), str) else ""
                rec["t"] = sp.get("title") if isinstance(sp.get("title"), str) else (d.get("chapter_title") or "")
                rec["es"] = d.get("extraction_status") if isinstance(d.get("extraction_status"), str) else ""
                rec["dup"] = d.get("content_duplicate_of") if isinstance(d.get("content_duplicate_of"), str) else None
    except Exception as e:  # noqa: BLE001
        rec["err"] = "shape: %s" % str(e)[:160]
    return rec


# ----------------------------------------------------------------------------------------------- stage 4 scan (worker)
def scan4(task):
    """one stage 4 file -> compact record (ids it states, metadata, counts). Never raises."""
    folder, name = task
    rec = {"f": folder, "n": name, "b": 0}
    path = os.path.join(S4_ROOT, folder, name)
    try:
        st = os.stat(path)
        rec["b"] = st.st_size
        rec["mt"] = st.st_mtime_ns
        with open(path, "rb") as fh:
            raw = fh.read()
    except OSError as e:
        rec["err"] = "io: %s" % str(e)[:160]
        return rec
    try:
        d = json.loads(raw)
    except Exception as e:  # noqa: BLE001 — invalid JSON is counted, never fatal
        rec["err"] = "json: %s" % str(e)[:160]
        return rec
    if not isinstance(d, dict):
        rec["err"] = "json: top level is %s, not an object" % type(d).__name__
        return rec
    try:
        em = d.get("extraction_metadata") if isinstance(d.get("extraction_metadata"), dict) else {}
        sr = d.get("source_record") if isinstance(d.get("source_record"), dict) else {}
        sh = d.get("source_hierarchy") if isinstance(d.get("source_hierarchy"), dict) else {}
        iv = d.get("independent_validation") if isinstance(d.get("independent_validation"), dict) else None
        vr = d.get("validation_report") if isinstance(d.get("validation_report"), dict) else {}
        qr = d.get("quality_report") if isinstance(d.get("quality_report"), dict) else {}
        srv = d.get("siddhanta_risk_validation") if isinstance(d.get("siddhanta_risk_validation"), dict) else {}
        cwt = em.get("context_window_trace") if isinstance(em.get("context_window_trace"), dict) else {}
        ift = sr.get("input_file_trace") if isinstance(sr.get("input_file_trace"), dict) else {}

        counts = []
        for key, fields in COUNT_SPEC:
            n = 0
            for f in fields:
                v = d.get(f)
                if isinstance(v, list):
                    n += len(v)
            counts.append(n)
        answered = 0
        nodes = Counter()
        prio = Counter()
        for k, v in d.items():
            if not isinstance(v, list):
                continue
            for it in v:
                if not isinstance(it, dict):
                    continue
                x = it.get("review_status")
                if x is not None:
                    nodes[enum(x, NODE_STATUS)] += 1
                x = it.get("review_priority")
                if x is not None:
                    prio[enum(x, PRIORITIES)] += 1
                if k == "semantic_chunks":
                    aq = it.get("answers_questions")
                    if isinstance(aq, list):
                        answered += len(aq)
        counts[COUNT_KEYS.index("answered")] = answered
        rec["k"] = counts
        rec["nodes"] = dict(nodes)
        rec["prio"] = dict(prio)

        # what the file says about its own source
        rec["ids"] = {
            "ext": em.get("extraction_id"), "unit": em.get("unit_id"), "manifest": em.get("source_manifest"),
            "target": cwt.get("target_segment_id") or cwt.get("target_chunk_id") or cwt.get("target_letter_id"),
            "src": sr.get("source_id"), "lecture": sr.get("lecture_id"), "segment": sr.get("segment_id"),
            "letter": sr.get("letter_id"), "chunk": sr.get("chunk_id"), "input": ift.get("input_file_name"),
            "verse": sh.get("verse_id"), "h_segment": sh.get("segment_id"), "h_chunk": sh.get("chunk_id"), "h_letter": sh.get("letter_id"),
            "canon": g(d, "id_validation", "canonical_source_id"),
            "seg_index": sr.get("segment_index"), "total_segments": sr.get("total_segments"), "chunk_index": sr.get("chunk_index"),
        }
        rec["ids"] = {k: v for k, v in rec["ids"].items() if isinstance(v, (str, int)) and not isinstance(v, bool) and v != ""}

        cb = em.get("created_by")
        model = None
        if isinstance(cb, str) and cb.strip():
            m = MODEL_RE.search(cb)
            model = m.group(0) if m else cb.strip()[:60]
        claimed = em.get("created_by_model_claimed") or em.get("created_by_original")
        rec["model"] = model
        rec["claimed"] = claimed[:60] if isinstance(claimed, str) and claimed.strip() and claimed.strip() != model else None
        rec["ver"] = em.get("extraction_version")[:80] if isinstance(em.get("extraction_version"), str) else None
        rec["prompt"] = em.get("prompt_version")[:80] if isinstance(em.get("prompt_version"), str) else None
        rec["effort"] = em.get("extraction_effort")[:20] if isinstance(em.get("extraction_effort"), str) else None
        rec["stype"] = em.get("source_type")[:40] if isinstance(em.get("source_type"), str) else None
        rec["rr"] = em.get("requires_review") if isinstance(em.get("requires_review"), bool) else None
        rec["x_at"] = day_of(em.get("extracted_at"))
        rec["v_at"] = day_of(iv.get("validated_at")) if iv else None
        if iv is not None:
            rec["verdict"] = enum(iv.get("overall_status"), VERDICTS, other="UNKNOWN")
            rec["vsrc"] = "iv"
            ch = iv.get("checks") if isinstance(iv.get("checks"), dict) else {}
            rec["checks"] = {k: enum(v.get("status"), ["PASS", "WARN", "FAIL"]) for k, v in ch.items() if isinstance(v, dict)}
        else:
            rec["verdict"] = enum(d.get("overall_status"), VERDICTS, other="UNKNOWN")
            rec["vsrc"] = "self"
        rec["post"] = enum(d.get("postprocessing_status"), ["PASSED_SELF_VALIDATION", "AUTO_REPAIRS_APPLIED_NEEDS_REVIEW", "PASSED_SELF_VALIDATION_WITH_WARNINGS"])
        rec["action"] = enum(vr.get("recommended_action"), ["approve_for_staging", "human_review_required", "rerun_extraction", "reject"], other="other", missing="unknown", upper=False) if vr else "unknown"
        rec["risk"] = enum(srv.get("risk_level"), RISKS, other="unknown", missing="unknown", upper=False)
        rec["senior"] = bool(sr.get("senior_review_required") is True or srv.get("senior_review_required") is True)
        rec["verif"] = enum(sr.get("verification_status"), ["needs_review", "unverified", "verified", "source_file_uploaded_and_parsed"], other="other", missing="unknown", upper=False)
        rec["auth"] = sr.get("authority_code")[:12] if isinstance(sr.get("authority_code"), str) else None
        rs = qr.get("ready_for_staging_graph_import")
        rc = qr.get("ready_for_canonical_graph_import")
        if rs is None:
            rs = d.get("ready_for_staging_graph_import")
        if rc is None:
            rc = d.get("ready_for_canonical_graph_import")
        rec["staging"] = rs if isinstance(rs, bool) else None
        rec["canonical"] = rc if isinstance(rc, bool) else None
        rec["lackSections"] = [s for s in BASE_SECTIONS if s not in d]
        rec["reason"] = d.get("reason")[:240] if isinstance(d.get("reason"), str) else None
    except Exception as e:  # noqa: BLE001
        rec["err"] = "shape: %s: %s" % (type(e).__name__, str(e)[:160])
    return rec


def _init(s3, s4):
    global S3_ROOT, S4_ROOT
    S3_ROOT, S4_ROOT = s3, s4


# ----------------------------------------------------------------------------------------------- listing
def list_stage3(root):
    rels = []
    skipped = []
    for c in COLLECTIONS:
        base = os.path.join(root, c["dir"])
        if not os.path.isdir(base):
            continue
        for dp, dns, fns in os.walk(base):
            dns[:] = sorted(x for x in dns if not x.startswith("_") and not x.startswith("."))
            for fn in sorted(fns):
                rel = os.path.relpath(os.path.join(dp, fn), root).replace(os.sep, "/")
                if fn.endswith(".json") and not fn.startswith("."):
                    rels.append(rel)
                else:
                    skipped.append(rel)
    return rels, skipped


def folder_collection(name):
    """which collection a stage 4 folder belongs to, and its version tag"""
    m = TAG_RE.match(name)
    if not m:
        return None, None
    tag, rest = m.group(1), (m.group(2) or "").lower()
    if "lecture" in rest or "conv" in rest:
        return "lectures", tag
    if "letter" in rest:
        return "letters", tag
    if "prose" in rest or "book" in rest:
        return "prose", tag
    if "song" in rest:
        return "songs", tag
    if rest in ("", "verses", "verse"):
        return "verses", tag
    return None, tag


def list_stage4(root):
    """-> {folder: [names]}, quarantine folder names are skipped"""
    out = {}
    stray = []
    if not os.path.isdir(root):
        return out, stray
    for e in sorted(os.scandir(root), key=lambda x: x.name):
        if e.name.startswith("_") or e.name.startswith("."):
            continue
        if e.is_dir():
            with os.scandir(e.path) as it:
                out[e.name] = sorted(x.name for x in it if x.is_file() and not x.name.startswith("."))
        elif e.is_file():
            stray.append(e.name)
    return out, stray


def count_json(root):
    n = 0
    if not root or not os.path.isdir(root):
        return -1
    for e in os.scandir(root):
        if e.is_dir() and not e.name.startswith("_") and not e.name.startswith("."):
            with os.scandir(e.path) as it:
                n += sum(1 for x in it if x.name.endswith(".json"))
    return n


def resolve_stage4(arg):
    """default: data/stage4, unless it is missing or holds fewer files than the copy KCKE_STAGE4_FALLBACK names (if any)"""
    if arg:
        return os.path.abspath(arg), False, "given with --stage4"
    a, b = count_json(DEFAULT_STAGE4), count_json(FALLBACK_STAGE4)
    if a < 0 and b < 0:
        return DEFAULT_STAGE4, False, "data/stage4 does not exist (and neither does the fallback)"
    if a < 0:
        return FALLBACK_STAGE4, True, "data/stage4 is missing — using the fallback"
    if b > a:
        return FALLBACK_STAGE4, True, "data/stage4 is incomplete (%d of %d files) — using the fallback" % (a, b)
    return DEFAULT_STAGE4, False, "data/stage4 (%d files)" % a


def guess_collection(part_id, tag):
    """collection of a stage 4 file from its id alone (used for quarantined files, whose folder is gone)"""
    if not isinstance(part_id, str):
        return None
    if part_id.startswith("LTR_"):
        return "letters"
    if re.search(r"_IC_\d+$", part_id):
        return "songs" if part_id.startswith("SONG_") else "prose"
    if re.search(r"_S\d+$", part_id) and re.match(r"^\d{6}_", part_id):
        return "lectures"
    if part_id.split("_")[0] in VERSE_BOOKS:
        return "verses"
    return None


def _quarantine_folder(base):
    """names, sizes and reasons of the files in one _quarantine/ folder (never their content; README lines such as "orphan <id>")"""
    files, notes, reasons = [], [], {}
    for dp, dns, fns in os.walk(base):
        dns.sort()
        batch = os.path.relpath(dp, base).replace(os.sep, "/")
        for fn in sorted(fns):
            p = os.path.join(dp, fn)
            if fn.endswith(".json"):
                m = NAME_RE.match(fn)
                files.append({"file": fn, "batch": "" if batch == "." else batch, "bytes": os.path.getsize(p), "part": m.group("id") if m else None,
                              "collection": guess_collection(m.group("id"), m.group("tag")) if m else None})
            else:
                try:
                    with open(p, encoding="utf-8", errors="replace") as fh:
                        text = fh.read(20000)
                except OSError:
                    text = ""
                notes.append({"file": fn, "batch": "" if batch == "." else batch, "text": text.strip()[:4000]})
                for line in text.splitlines():
                    mm = re.match(r"^\s*([a-z_]+)\s+(\S+)\s*$", line)
                    if mm:
                        reasons[mm.group(2)] = mm.group(1)
    for f in files:
        f["reason"] = reasons.get(f["part"] or "")
    return {"source": "folder", "path": SOURCE_PATH + "/_quarantine", "files": files, "notes": notes}


def _quarantine_record(path):
    """the sync's record of upstream's _quarantine/ (scripts/mirror_tool.py), in the shape of orphans.json; None when absent or unreadable"""
    try:
        with open(path, encoding="utf-8") as fh:
            rec = json.load(fh)
    except (OSError, ValueError):
        return None
    if not isinstance(rec, dict) or not isinstance(rec.get("files"), list):
        return None
    files, notes = [], []
    for f in rec["files"]:
        if not isinstance(f, dict) or not isinstance(f.get("file"), str):
            continue
        m = NAME_RE.match(f["file"])
        files.append({"file": f["file"], "batch": f.get("folder") if isinstance(f.get("folder"), str) else "",
                      "bytes": f.get("bytes") if isinstance(f.get("bytes"), int) else 0, "part": m.group("id") if m else None,
                      "collection": guess_collection(m.group("id"), m.group("tag")) if m else None,
                      "reason": f.get("reason") if isinstance(f.get("reason"), str) else None})
    for n in rec.get("notes") if isinstance(rec.get("notes"), list) else []:
        if isinstance(n, dict) and isinstance(n.get("file"), str):
            notes.append({"file": n["file"], "batch": n.get("folder") if isinstance(n.get("folder"), str) else "",
                          "text": (n.get("text") if isinstance(n.get("text"), str) else "").strip()[:4000]})
    q = {"source": "record", "path": rec.get("path") if isinstance(rec.get("path"), str) else SOURCE_PATH + "/_quarantine", "files": files, "notes": notes}
    if isinstance(rec.get("commit"), str) and rec["commit"]:
        q["commit"] = rec["commit"]
    return q


def read_quarantine(stage4, prev, record=QUARANTINE_RECORD):
    """files upstream set aside under _quarantine/ (not mirrored into data/stage4). In this order: the folder itself when the
    stage 4 tree given holds it (a clone), the sync's record beside the mirror, the copy KCKE_STAGE4_FALLBACK names, else the
    list of the previous run, carried over unchanged (marked "carried"), so that unchanged input gives unchanged output."""
    base = os.path.join(stage4, "_quarantine")
    if os.path.isdir(base):
        return _quarantine_folder(base), "the _quarantine folder of %s" % stage4
    q = _quarantine_record(record) if record else None
    if q is not None:
        return q, "the sync's record %s" % (os.path.relpath(record, ROOT) if record.startswith(ROOT) else record)
    if FALLBACK_STAGE4 and os.path.isdir(os.path.join(FALLBACK_STAGE4, "_quarantine")):
        return _quarantine_folder(os.path.join(FALLBACK_STAGE4, "_quarantine")), "the _quarantine folder of KCKE_STAGE4_FALLBACK"
    if isinstance(prev, dict) and isinstance(prev.get("files"), list):
        q = dict(prev)
        # older runs wrote where they had read it ("stage4", "fallback", "carried over …"): every such list was read from a folder
        if q.get("source") not in ("record", "folder"):
            q["source"] = "folder"
        q["carried"] = True
        for f in q["files"]:
            f.pop("stage3", None)          # recomputed below from this run's stage 3 files
        return q, "carried over from the previous run (neither the folder nor the sync's record was found)"
    return {"source": "not available", "path": SOURCE_PATH + "/_quarantine", "files": [], "notes": []}, "not available"


# ----------------------------------------------------------------------------------------------- output
def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(",", ":"), sort_keys=False)


class Writer:
    def __init__(self, out, dry):
        self.out, self.dry = out, dry
        self.written, self.unchanged, self.bytes, self.paths = 0, 0, 0, set()
        self.sizes, self.hashes = {}, {}
        self.masked = Counter()                         # output file -> e-mail-like strings masked in it

    def put(self, rel, obj):
        text = dumps(obj)
        if ("@" in text or "\uff20" in text or "\ufe6b" in text) and EMAIL_RE.search(text):
            obj = _mask_emails(obj, self.masked, rel)
            text = dumps(obj)
        data = (text + "\n").encode("utf-8")
        path = os.path.join(self.out, rel)
        self.paths.add(os.path.normpath(path))
        self.bytes += len(data)
        self.sizes[rel] = len(data)
        self.hashes[rel] = hashlib.sha1(data).hexdigest()
        if self.dry:
            return
        try:
            with open(path, "rb") as fh:
                if fh.read() == data:
                    self.unchanged += 1
                    return
        except OSError:
            pass
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + ".tmp%d" % os.getpid()
        with open(tmp, "wb") as fh:
            fh.write(data)
        os.replace(tmp, path)
        self.written += 1

    def prune(self):
        """drop detail shards of an earlier run that this run no longer produces (only inside out/detail)"""
        removed = 0
        base = os.path.join(self.out, "detail")
        if self.dry or not os.path.isdir(base):
            return 0
        for dp, dns, fns in os.walk(base, topdown=False):
            for fn in fns:
                p = os.path.normpath(os.path.join(dp, fn))
                if fn.endswith(".json") and p not in self.paths:
                    os.remove(p)
                    removed += 1
            if dp != base and not os.listdir(dp):
                os.rmdir(dp)
        return removed


def _mask_emails(o, masked, rel):
    """a copy of o with every e-mail-like part of a key or string replaced by EMAIL_WITHHELD"""
    if isinstance(o, str):
        if EMAIL_RE.search(o):
            masked[rel] += 1
            return EMAIL_RE.sub(EMAIL_WITHHELD, o)
        return o
    if isinstance(o, list):
        return [_mask_emails(x, masked, rel) for x in o]
    if isinstance(o, dict):
        return {_mask_emails(k, masked, rel): _mask_emails(v, masked, rel) for k, v in o.items()}
    return o


def zero_counts():
    return [0] * len(COUNT_KEYS)


def add_counts(a, b):
    for i, v in enumerate(b):
        a[i] += v


# ----------------------------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--stage3", default=DEFAULT_STAGE3, help="stage 3 mirror (default public/corpus/stage3)")
    ap.add_argument("--stage4", default=None, help="stage 4 folder (default data/stage4; KCKE_STAGE4_FALLBACK may name a clone to use when that is missing or incomplete)")
    ap.add_argument("--out", default=None, help="output folder (default public/index/stage4)")
    ap.add_argument("--jobs", type=int, default=3, help="worker processes (default 3)")
    ap.add_argument("--cache", default=None, help="optional JSON file that remembers per-file results (keyed by name, size, mtime) so a re-run only reads new or changed stage 4 files")
    ap.add_argument("--commit", default=None, help="commit of the source repository the stage 4 files come from (default: the one recorded in data/SOURCE_stage4.json, else public/corpus/SOURCE.json)")
    ap.add_argument("--quarantine", default=None, help="the sync's record of upstream's _quarantine/ (default data/stage4_quarantine.json)")
    ap.add_argument("--limit", type=int, default=0, help="debug: only read the first N stage 4 files of each folder (nothing is written unless --out is given)")
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    t0 = time.time()
    log = (lambda *x: None) if a.quiet else (lambda *x: print(*x, flush=True))

    stage3 = os.path.abspath(a.stage3)
    stage4, used_fallback, why4 = resolve_stage4(a.stage4)
    out = os.path.abspath(a.out or DEFAULT_OUT)
    dry = bool(a.limit and not a.out)
    jobs = max(1, a.jobs)
    warnings = []
    if not os.path.isdir(stage3):
        print("stage 3 mirror not found: %s" % stage3, file=sys.stderr)
        return 2
    if not os.path.isdir(stage4):
        warnings.append("stage 4 folder not found (%s): every stage 3 file is reported as not extracted" % stage4)
    log("stage 3: %s" % stage3)
    log("stage 4: %s  [%s]" % (stage4, why4))
    log("out:     %s%s" % (out, "  (dry run: --limit without --out)" if dry else ""))

    commit = a.commit
    if not commit:
        # the provenance record the sync writes beside the stage 4 mirror, else the one of the stage 3 mirror
        for rec in (os.path.join(os.path.dirname(stage4), "SOURCE_stage4.json"), os.path.join(ROOT, "public", "corpus", "SOURCE.json")):
            try:
                with open(rec, encoding="utf-8") as fh:
                    src = json.load(fh)
                commit = src.get("head") or src.get("commit") or ""
            except Exception:  # noqa: BLE001
                commit = ""
            if commit:
                break

    # What the source holds that the mirrors leave out (audit A6b-14): the sync's records list each left-out folder with its
    # file count and, when every size is known, its bytes ("excludedFolders"; an older record without it gives nothing).
    not_mirrored = []
    for stage_, rec in (("stage3", os.path.join(ROOT, "public", "corpus", "SOURCE.json")),
                        ("stage4", os.path.join(os.path.dirname(stage4), "SOURCE_stage4.json"))):
        try:
            with open(rec, encoding="utf-8") as fh:
                src = json.load(fh)
        except Exception:  # noqa: BLE001
            continue
        for x in src.get("excludedFolders") or []:
            if not isinstance(x, dict) or not isinstance(x.get("folder"), str) or not isinstance(x.get("files"), int):
                continue
            e = {"stage": stage_, "folder": x["folder"], "files": x["files"]}
            if isinstance(x.get("bytes"), int):
                e["bytes"] = x["bytes"]
            if isinstance(src.get("commit"), str):
                e["commit"] = src["commit"]
            not_mirrored.append(e)

    prev_summary, prev_orphans = None, None
    try:
        with open(os.path.join(out, "summary.json"), encoding="utf-8") as fh:
            prev_summary = json.load(fh)
        with open(os.path.join(out, "orphans.json"), encoding="utf-8") as fh:
            prev_orphans = json.load(fh)
    except Exception:  # noqa: BLE001
        pass

    # ---------------------------------------------------------------- listings
    rels, skipped3 = list_stage3(stage3)
    folders4, stray4 = list_stage4(stage4)
    tasks4 = []
    folder_info = {}
    for folder, names in folders4.items():
        ck, tag = folder_collection(folder)
        folder_info[folder] = {"collection": ck, "tag": tag, "files": len(names), "bytes": 0, "suffix": "_kg_%s_claude.json" % tag if tag else None}
        if ck is None:
            warnings.append("stage 4 folder '%s' is not recognised (%d files) — its files are listed as orphans" % (folder, len(names)))
        use = names[: a.limit] if a.limit else names
        tasks4.extend((folder, n) for n in use)
    log("found %d stage 3 files, %d stage 4 files in %d folders" % (len(rels), sum(len(v) for v in folders4.values()), len(folders4)))

    # ---------------------------------------------------------------- cache (optional)
    cache, cache_hits = {}, 0
    if a.cache and os.path.isfile(a.cache):
        try:
            with open(a.cache, encoding="utf-8") as fh:
                cj = json.load(fh)
            if cj.get("schema") == SCHEMA and cj.get("stage4") == stage4:
                cache = cj.get("files", {})
        except Exception as e:  # noqa: BLE001
            warnings.append("cache ignored (%s)" % str(e)[:80])
    recs4 = []
    todo = []
    if cache:
        for folder, name in tasks4:
            c = cache.get(folder + "/" + name)
            if c is not None:
                try:
                    st = os.stat(os.path.join(stage4, folder, name))
                    if st.st_size == c.get("b") and st.st_mtime_ns == c.get("mt") and "err" not in c:
                        recs4.append(c)
                        cache_hits += 1
                        continue
                except OSError:
                    pass
            todo.append((folder, name))
    else:
        todo = tasks4

    # ---------------------------------------------------------------- map
    recs3 = []
    with Pool(jobs, initializer=_init, initargs=(stage3, stage4)) as pool:
        for i, r in enumerate(pool.imap_unordered(scan3, rels, chunksize=128)):
            recs3.append(r)
        log("read %d stage 3 files  (%.0fs)" % (len(recs3), time.time() - t0))
        t1 = time.time()
        step = max(2000, len(todo) // 12)
        for i, r in enumerate(pool.imap_unordered(scan4, todo, chunksize=24)):
            recs4.append(r)
            if (i + 1) % step == 0:
                log("  stage 4: %d / %d  (%.0fs)" % (i + 1, len(todo), time.time() - t1))
    log("read %d stage 4 files  (%d from cache)  (%.0fs)" % (len(recs4), cache_hits, time.time() - t0))
    if a.cache:
        try:
            os.makedirs(os.path.dirname(os.path.abspath(a.cache)), exist_ok=True)
            tmp = a.cache + ".tmp"
            with open(tmp, "w", encoding="utf-8") as fh:
                json.dump({"schema": SCHEMA, "stage4": stage4, "files": {r["f"] + "/" + r["n"]: r for r in recs4}}, fh, ensure_ascii=False)
            os.replace(tmp, a.cache)
        except OSError as e:
            warnings.append("cache not written (%s)" % str(e)[:80])
    recs3.sort(key=lambda r: r["rel"])
    recs4.sort(key=lambda r: (r["f"], r["n"]))

    # ---------------------------------------------------------------- stage 3 items and their expected parts
    items = {c["key"]: {} for c in COLLECTIONS}          # collection -> id -> item
    part_owner = {c["key"]: defaultdict(list) for c in COLLECTIONS}   # collection -> part id -> [stage 3 ids]
    bad3, id_mismatch3, dup3 = [], [], []
    for r in recs3:
        ck = r["c"]
        if ck is None:
            continue
        if "err" in r:
            bad3.append({"path": r["rel"], "error": r["err"]})
        if r["id"] in items[ck]:
            dup3.append(r["rel"])
            continue
        decl = r.get("decl")
        if isinstance(decl, str) and decl != r["id"]:
            id_mismatch3.append({"path": r["rel"], "stated": decl})
        if ck in ("verses", "letters"):
            parts = [[r["id"], r.get("w", 0)]]
        else:
            parts = r.get("parts") or []
        it = {"id": r["id"], "rel": r["rel"], "parts": [{"pid": p[0], "w": p[1], "rec": None} for p in parts], "extras": [], "r": r}
        items[ck][r["id"]] = it
        for p in parts:
            if r["id"] not in part_owner[ck][p[0]]:
                part_owner[ck][p[0]].append(r["id"])

    # ---------------------------------------------------------------- join: stage 4 file -> stage 3 part
    orphans, unexpected, unreadable4, disagreements = [], [], [], []
    dis_count = Counter()
    id_stats = {c["key"]: defaultdict(Counter) for c in COLLECTIONS}   # collection -> JSON path -> same / differs / missing
    primary = {c["key"]: {} for c in COLLECTIONS}        # collection -> part id -> stage 4 record
    files_by_coll = {c["key"]: [] for c in COLLECTIONS}

    def disagree(kind, r, stated, expected):
        dis_count[kind] += 1
        if len(disagreements) < 400:
            disagreements.append({"type": kind, "folder": r["f"], "file": r["n"], "stated": stated, "expected": expected})

    for r in recs4:
        info = folder_info.get(r["f"]) or {}
        info["bytes"] = info.get("bytes", 0) + r.get("b", 0)
        ck = info.get("collection")
        m = NAME_RE.match(r["n"])
        name_id = m.group("id") if m and m.group("tag") == info.get("tag") else None
        ids = r.get("ids") or {}
        if "err" in r:
            unreadable4.append({"folder": r["f"], "file": r["n"], "bytes": r.get("b", 0), "error": r["err"]})
        if ck is None:
            orphans.append({"folder": r["f"], "file": r["n"], "bytes": r.get("b", 0), "reason": "folder not recognised", "stated": ids})
            continue
        files_by_coll[ck].append(r)
        owners = part_owner[ck]
        # what the JSON itself states about its source (most specific field first)
        fields = ID_FIELDS[ck]
        stated = []
        for fkey, fpath in fields:
            v = stated_id(ids.get(fkey))
            if "err" not in r and name_id is not None:
                id_stats[ck][fpath]["missing" if v is None else ("same" if v == name_id else "differs")] += 1
            if v is not None:
                stated.append(v)
        stated_hit = next((s_ for s_ in stated if s_ in owners), None)
        if name_id is not None and name_id in owners:
            pid = name_id
            if stated and stated[0] != name_id:
                if stated[0] in owners:
                    # the JSON names another existing stage 3 unit than its file name: the JSON wins, the file is listed explicitly
                    disagree("json-names-another-stage3-unit", r, stated[0], name_id)
                    pid = stated[0]
                else:
                    disagree("json-id-differs-from-file-name", r, stated[0], name_id)
        elif stated_hit is not None:
            pid = stated_hit
            if name_id is None:
                unexpected.append({"folder": r["f"], "file": r["n"], "bytes": r.get("b", 0), "part": pid, "stage3": owners[pid],
                                   "note": "file name does not follow {id}%s" % (info.get("suffix") or "")})
            else:
                disagree("file-name-id-unknown-json-id-used", r, stated_hit, name_id)
        else:
            orphans.append({"folder": r["f"], "file": r["n"], "bytes": r.get("b", 0), "reason": "no stage 3 file declares this id", "nameId": name_id, "stated": ids})
            continue
        r["pid"] = pid
        r["conform"] = name_id == pid
        cur = primary[ck].get(pid)
        if cur is None:
            primary[ck][pid] = r
        else:
            # two files for one part: keep the one that follows the naming rule (else the larger one)
            keep, drop = (cur, r) if (cur.get("conform"), cur.get("b", 0)) >= (r.get("conform"), r.get("b", 0)) else (r, cur)
            primary[ck][pid] = keep
            if drop.get("conform") or not any(u["file"] == drop["n"] and u["folder"] == drop["f"] for u in unexpected):
                unexpected.append({"folder": drop["f"], "file": drop["n"], "bytes": drop.get("b", 0), "part": pid, "stage3": owners[pid], "note": "second file for the same part"})
            drop["extra"] = True
        # cross-checks of secondary statements
        if ck == "lectures" and "err" not in r:
            lec = ids.get("lecture")
            man = stem_of(ids.get("manifest"))
            own = owners[pid]
            if isinstance(lec, str) and lec not in own:
                disagree("lecture-id-not-the-stage3-file", r, lec, own[0])
            if isinstance(man, str) and man not in own:
                disagree("source-manifest-not-the-stage3-file", r, man, own[0])
            ts = ids.get("total_segments")
            exp = len(items[ck][own[0]]["parts"])
            if isinstance(ts, int) and ts != exp:
                disagree("total-segments-differs-from-stage3", r, ts, exp)

    # notes for unexpected files that were dropped in favour of a rule-named one
    for u in unexpected:
        if u["file"].endswith("_rejected_empty.json"):
            u["note"] = "rejected (empty) extraction kept beside the regular file"

    quarantine, quarantine_from = read_quarantine(stage4, (prev_orphans or {}).get("quarantined"), os.path.abspath(a.quarantine) if a.quarantine else QUARANTINE_RECORD)
    q_parts = defaultdict(list)
    for f in quarantine["files"]:
        if f.get("part"):
            q_parts[f["part"]].append(f)
            f["stage3"] = []
            for ck in ([f["collection"]] if f.get("collection") in part_owner else []) + ["lectures", "prose", "letters", "verses", "songs"]:
                if f["part"] in part_owner[ck]:
                    f["stage3"] = list(part_owner[ck][f["part"]])
                    f["collection"] = ck
                    break

    # ---------------------------------------------------------------- per collection: rows, detail, groups, totals
    W = Writer(out, dry)
    summary_colls = {}
    missing_out = {}
    alias_pairs = []
    grand = {"stage3Files": 0, "complete": 0, "partial": 0, "none": 0, "excluded": 0, "partsExpected": 0, "partsFound": 0,
             "stage4Files": 0, "stage4Bytes": 0, "counts": zero_counts(), "empty": 0, "emptyParts": 0, "unreadable": 0}

    for c in COLLECTIONS:
        ck, kind = c["key"], c["kind"]
        its = items[ck]
        prim = primary[ck]
        owners = part_owner[ck]
        s4recs = files_by_coll[ck]
        cfolders = sorted(f for f, i in folder_info.items() if i["collection"] == ck)
        main_folder = cfolders[-1] if cfolders else None
        suffix = folder_info[main_folder]["suffix"] if main_folder else None
        tag = folder_info[main_folder]["tag"] if main_folder else None

        # order of rows
        if ck == "verses":
            order = sorted(its, key=verse_sort_key)
        elif ck == "prose":
            def pkey(i):
                r = its[i]["r"]
                n = r.get("n")
                sp = r.get("split") or [0, 0]
                front = 0 if n in (None, 0) else 1
                return (r.get("book", ""), front, n if isinstance(n, int) else 0, re.sub(r"_P\d+$", "", i), sp[0] or 0, i)
            order = sorted(its, key=pkey)
        elif ck == "letters":
            order = sorted(its, key=lambda i: (1 if "UNDATED" in i else 0, i))
        else:
            order = sorted(its)

        # alias twins: stage 3 files that declare exactly the same parts as another file
        sig = defaultdict(list)
        for i in order:
            p = tuple(x["pid"] for x in its[i]["parts"])
            if p:
                sig[p].append(i)
        same_as = {}
        for p, group in sig.items():
            if len(group) > 1:
                prefix = re.sub(r"_S\d+$", "", p[0]) if ck == "lectures" else None
                owner = prefix if prefix in group else group[0]
                for i in group:
                    if i != owner:
                        same_as[i] = owner
                        alias_pairs.append({"collection": ck, "alias": i, "sameAs": owner, "parts": len(p)})

        # --- rows + detail
        cols = {"id": [], "st": [], "found": [], "exp": [], "bytes": [], "fl": [], "v": []}
        ccols = {k: [] for k in MAIN_KEYS}
        labels, dates = [], []
        explicit, missing_map, kg_ids = {}, {}, {}
        detail = defaultdict(dict)
        none_ids, partial_map = [], {}
        st_count = Counter()
        row_group = {}                                   # id -> {set: key}
        row_stat = {}
        coll_counts = zero_counts()
        exp_total = found_total = 0
        empty_n = 0
        empty_parts = set()                              # counted parts (segments, chunks …) whose file is empty, each once

        def rule_name(i, n):
            if suffix is None:
                return None
            if ck in ("verses", "letters"):
                return i + suffix
            if ck == "lectures":
                return "%s_S%02d%s" % (i, n, suffix)
            return "%s_IC_%03d%s" % (i, n, suffix)

        for i in order:
            it = its[i]
            r3 = it["r"]
            parts = it["parts"]
            rows_parts, names, miss = [], [], []
            found = 0
            b = 0
            k = zero_counts()
            fl = 0
            worst = None
            rule_ok = True
            seen_files = set()
            for n, p in enumerate(parts, 1):
                rec = prim.get(p["pid"])
                if rec is None:
                    q = p["pid"] in q_parts
                    if q:
                        fl |= F_QUARANTINED
                    rows_parts.append([p["pid"], MISSING, 0, p["w"], None, None, None, None, None, 0, 1 if q else 0])
                    names.append(None)
                    miss.append(n)
                    if rule_name(i, n) is not None and rule_name(i, n) != p["pid"] + (suffix or ""):
                        rule_ok = False
                    continue
                fsuffix = folder_info[rec["f"]]["suffix"]
                fname = rec["n"]
                lack_n = len(rec.get("lackSections") or [])
                if lack_n:
                    fl |= F_IRREGULAR
                if "err" in rec:
                    state = UNREADABLE
                    fl |= F_UNREADABLE
                    kk = zero_counts()
                else:
                    kk = rec["k"]
                    ci, cl = COUNT_KEYS.index("concepts"), COUNT_KEYS.index("claims")
                    state = EMPTY if (kk[ci] == 0 and kk[cl] == 0) else PRESENT
                    if state == EMPTY:
                        fl |= F_EMPTY
                        empty_parts.add(p["pid"])
                    found += 1
                    v = rec.get("verdict") or "UNKNOWN"
                    if worst is None or VERDICT_RANK.get(v, 2) > VERDICT_RANK.get(worst, 2):
                        worst = v
                if fname not in seen_files:
                    seen_files.add(fname)
                    b += rec.get("b", 0)
                    add_counts(k, kk)
                if fname != rule_name(i, n) or rec["f"] != main_folder:
                    rule_ok = False
                names.append(fname)
                rows_parts.append([p["pid"], state, rec.get("b", 0), p["w"], rec.get("verdict"), rec.get("ver"), rec.get("model"),
                                   rec.get("x_at") or rec.get("v_at"),
                                   None if (fname == p["pid"] + (fsuffix or "") and rec["f"] == main_folder) else (fname if rec["f"] == main_folder else rec["f"] + "/" + fname),
                                   lack_n] + list(kk))
            exp = len(parts)
            excluded = exp == 0
            if excluded:
                fl |= F_EXCLUDED
            st = 0 if found == 0 else (2 if found == exp else 1)
            if i in same_as:
                fl |= F_ALIAS
            # extras: unexpected files attached to one of this item's parts
            pids = {p["pid"] for p in parts}
            extras = [{"file": u["file"], "bytes": u["bytes"], "part": u["part"], "note": u["note"]} for u in unexpected if u["part"] in pids and i in u["stage3"]]
            if extras:
                fl |= F_EXTRA
            if not rule_ok and exp:
                fl |= F_EXPLICIT
                explicit[i] = names
            if st == 1:
                missing_map[i] = miss
                partial_map[i] = miss
            elif st == 0:
                none_ids.append(i)
            st_count[st] += 1
            exp_total += exp
            found_total += found
            cols["id"].append(i)
            cols["st"].append(st)
            cols["found"].append(found)
            cols["exp"].append(exp)
            cols["bytes"].append(b)
            cols["fl"].append(fl)
            cols["v"].append(VERDICTS.index(worst) if worst in VERDICTS else -1)
            for mk in MAIN_KEYS:
                ccols[mk].append(k[COUNT_KEYS.index(mk)])
            row_stat[i] = (st, exp, found, b, k)

            # labels / dates / groups
            gk = {}
            label = ""
            if ck == "verses":
                div = verse_division(i)
                gk = {"division": div, "book": i.split("_")[0]}
            elif ck == "lectures":
                mk_, yk = month_key(r3.get("d"))
                if mk_ == "undated" and re.match(r"^\d{4}", i):
                    yk = "19" + i[:2]
                    mk_ = "%s-%s" % (yk, i[2:4] if "01" <= i[2:4] <= "12" else "00")
                gk = {"month": mk_, "year": yk, "folder": r3.get("folder", ""), "category": r3.get("cat", "") or "unknown"}
                label = r3.get("t", "")
                dates.append(r3.get("d"))
            elif ck == "letters":
                mk_, yk = month_key(r3.get("d"))
                gk = {"month": mk_, "year": yk}
                label = r3.get("t", "")
                dates.append(r3.get("d"))
            elif ck == "prose":
                gk = {"book": r3.get("book", ""), "chapter": i}
                sec = (r3.get("sec") or "").strip()
                label = r3.get("t", "").strip() or (sec[:1].upper() + sec[1:])
            elif ck == "songs":
                gk = {"songbook": r3.get("book", "") or "none", "plan": r3.get("es", "") or "unknown"}
                label = r3.get("t", "")
            labels.append(label)
            row_group[i] = gk

            d_item = {"p": rows_parts}
            if ck == "verses" and r3.get("e"):
                d_item["e"] = r3["e"]               # last verse of a file that holds several (the title reads "SB 5.16.13–14")
            if i in same_as:
                d_item["same"] = same_as[i]
            if extras:
                d_item["x"] = extras
            if ck == "lectures":
                d_item["folder"] = r3.get("folder", "")
            elif ck == "prose":
                d_item["book"] = r3.get("book", "")
                if r3.get("split"):
                    d_item["split"] = r3["split"]
            elif ck == "songs":
                d_item["plan"] = r3.get("es", "")
                if r3.get("dup"):
                    d_item["dup"] = r3["dup"]
            if label:
                d_item["t"] = label                 # title, so an item page needs nothing but its detail shard
            if ck in ("lectures", "letters") and r3.get("d"):
                d_item["d"] = r3.get("d")
            d_item["rel"] = it["rel"]
            detail[shard_of(kind, i)][i] = d_item

        # twins the other way round (owner -> aliases) for the UI
        twins = defaultdict(list)
        for al, ow in same_as.items():
            twins[ow].append(al)

        # --- collection totals over stage 4 files (each file once)
        s4_bytes = sum(r.get("b", 0) for r in s4recs)
        models, versions, prompts, efforts, claimed = Counter(), Counter(), Counter(), Counter(), Counter()
        verdicts, nodes, prio, risk, verif, post, action, auth = Counter(), Counter(), Counter(), Counter(), Counter(), Counter(), Counter(), Counter()
        checks = defaultdict(Counter)
        by_day = Counter()
        rr = staging = canonical = senior = lack = 0
        date_field = None
        for r in s4recs:
            if "err" in r:
                continue
            add_counts(coll_counts, r["k"])
            models[r.get("model") or "unknown"] += 1
            versions[r.get("ver") or "unknown"] += 1
            if r.get("prompt"):
                prompts[r["prompt"]] += 1
            efforts[r.get("effort") or "not recorded"] += 1
            if r.get("claimed"):
                claimed[r["claimed"]] += 1
            verdicts[r.get("verdict") or "UNKNOWN"] += 1
            for k_, v_ in (r.get("nodes") or {}).items():
                nodes[k_] += v_
            for k_, v_ in (r.get("prio") or {}).items():
                prio[k_] += v_
            risk[r.get("risk") or "unknown"] += 1
            verif[r.get("verif") or "unknown"] += 1
            post[r.get("post") or "UNKNOWN"] += 1
            action[r.get("action") or "unknown"] += 1
            auth[r.get("auth") or "unknown"] += 1
            for k_, v_ in (r.get("checks") or {}).items():
                checks[k_][v_] += 1
            rr += 1 if r.get("rr") is True else 0
            staging += 1 if r.get("staging") is True else 0
            canonical += 1 if r.get("canonical") is True else 0
            senior += 1 if r.get("senior") else 0
            lack += 1 if r.get("lackSections") else 0
            if r.get("x_at"):
                by_day[r["x_at"]] += 1
            ci, cl = COUNT_KEYS.index("concepts"), COUNT_KEYS.index("claims")
            if r["k"][ci] == 0 and r["k"][cl] == 0:
                empty_n += 1
        date_kind = None
        if by_day:
            date_field, date_kind = "extraction_metadata.extracted_at", "extracted"
        if sum(by_day.values()) < 0.5 * max(1, len(s4recs)):
            vd = Counter(r["v_at"] for r in s4recs if r.get("v_at"))
            if sum(vd.values()) > sum(by_day.values()):
                by_day, date_field, date_kind = vd, "independent_validation.validated_at", "validated"
        known_dates = sum(by_day.values())
        if s4recs and known_dates < 0.5 * len(s4recs):
            # too few files carry a timestamp to draw a timeline from them
            partial_dates = {"field": date_field, "known": known_dates}
            by_day, date_field, date_kind = Counter(), None, None
        else:
            partial_dates = None
        days = sorted(by_day.items())

        # --- groups
        def group_set(by, label, cell, section_of=None, label_of=None, section_label_of=None, sort_key=None):
            agg = {}
            seen = defaultdict(set)
            for i in order:
                key = row_group[i].get(by)
                if key is None:
                    continue
                st, exp, found, b, k = row_stat[i]
                a_ = agg.setdefault(key, [0, 0, 0, 0, 0, 0, 0] + [0] * len(MAIN_KEYS))
                a_[0] += 1
                a_[1 + (2 - st)] += 1                    # complete, partial, none
                a_[4] += exp
                a_[5] += found
                # bytes and counts: every stage 4 file once per group (alias twins share files)
                for p in its[i]["parts"]:
                    rec = prim.get(p["pid"])
                    if rec is None or rec["n"] in seen[key]:
                        continue
                    seen[key].add(rec["n"])
                    a_[6] += rec.get("b", 0)
                    if "err" not in rec:
                        for j, mk in enumerate(MAIN_KEYS):
                            a_[7 + j] += rec["k"][COUNT_KEYS.index(mk)]
            keys = sorted(agg, key=sort_key) if sort_key else list(agg)
            sections = []
            rows_ = []
            for key in keys:
                sec = section_of(key) if section_of else ""
                if section_of and (not sections or sections[-1][0] != sec) and sec not in [s[0] for s in sections]:
                    sections.append([sec, section_label_of(sec) if section_label_of else sec])
                rows_.append([key, label_of(key) if label_of else key, sec] + agg[key])
            out_ = {"by": by, "label": label, "cols": ["key", "label", "section", "files", "complete", "partial", "none", "expected", "found", "bytes"] + MAIN_KEYS, "items": rows_}
            if cell:
                out_["cell"] = True
            if sections:
                out_["sections"] = sections
            return out_

        groups = []
        gi = {}
        if ck == "verses":
            def dkey(k_):
                return verse_sort_key(k_ + "_0")[:2]
            def dlabel(k_):
                p = k_.split("_")
                return str(int(p[-1])) if p[-1].isdigit() and len(p) > 1 else VERSE_TITLES.get(k_, k_)
            groups.append(group_set("division", "Chapter", True, verse_section, dlabel, section_label, dkey))
            groups.append(group_set("book", "Book", False, None, lambda k_: VERSE_TITLES.get(k_, k_), None, lambda k_: VERSE_BOOKS.index(k_) if k_ in VERSE_BOOKS else 9))
        elif ck in ("lectures", "letters"):
            def mlabel(k_):
                if k_ == "undated":
                    return "Undated"
                y, m_ = k_.split("-")
                return MONTHS[int(m_)] if m_.isdigit() and int(m_) <= 12 else "?"
            groups.append(group_set("month", "Month", True, lambda k_: k_.split("-")[0], mlabel, lambda s: "Undated" if s == "undated" else s, lambda k_: (k_ == "undated", k_)))
            groups.append(group_set("year", "Year", False, None, lambda k_: "Undated" if k_ == "undated" else k_, None, lambda k_: (k_ == "undated", k_)))
            if ck == "lectures":
                groups.append(group_set("folder", "Collection folder", False, None, lambda k_: LECTURE_FOLDERS.get(k_, k_), None, lambda k_: k_))
                groups.append(group_set("category", "Kind of talk", False, None, lambda k_: k_.replace("_", " ").capitalize(), None, lambda k_: k_))
        elif ck == "prose":
            titles = {}
            for i in order:
                r3 = its[i]["r"]
                bk = r3.get("book", "")
                if bk not in titles and r3.get("bt"):
                    titles[bk] = r3["bt"] + (" — Front Matter" if bk.endswith("FRONT_MATTER") else "")
            idx = {i: n for n, i in enumerate(order)}
            def clabel(k_):
                r3 = its[k_]["r"]
                n = r3.get("n")
                sp = r3.get("split")
                base = str(n) if isinstance(n, int) and n > 0 else re.sub(r"^[A-Z]+_", "", k_).replace("_", " ").title()[:14]
                return base + ("·%d" % sp[0] if sp else "")
            groups.append(group_set("chapter", "Chapter", True, lambda k_: its[k_]["r"].get("book", ""), clabel, lambda s: titles.get(s, s), lambda k_: idx[k_]))
            groups.append(group_set("book", "Book", False, None, lambda k_: titles.get(k_, k_), None, lambda k_: k_))
        elif ck == "songs":
            titles = {}
            for i in order:
                r3 = its[i]["r"]
                if r3.get("book") and r3.get("bt"):
                    titles.setdefault(r3["book"], r3["bt"])
            groups.append(group_set("songbook", "Songbook", True, None, lambda k_: titles.get(k_, "No songbook" if k_ == "none" else k_), None, lambda k_: titles.get(k_, k_)))
            groups.append(group_set("plan", "Upstream extraction plan", False, None, lambda k_: k_.replace("_", " ").capitalize(), None, lambda k_: k_))
        for gs in groups:
            pos = {row[0]: n for n, row in enumerate(gs["items"])}
            gi[gs["by"]] = [pos.get(row_group[i].get(gs["by"]), -1) for i in order]

        # --- write rows
        n_rows = len(order)
        excluded_n = sum(1 for e in cols["exp"] if e == 0)
        rows_obj = {
            "collection": ck, "kind": kind, "n": n_rows, "folder": main_folder, "suffix": suffix,
            "countKeys": MAIN_KEYS, "verdicts": VERDICTS,
            "cols": cols, "counts": ccols, "gi": gi,
        }
        if any(labels):
            rows_obj["label"] = labels
        if dates:
            rows_obj["date"] = dates
        if ck == "lectures":
            fl_ = sorted({its[i]["r"].get("folder", "") for i in order})
            rows_obj["folders"] = fl_
            rows_obj["fo"] = [fl_.index(its[i]["r"].get("folder", "")) for i in order]
        if ck == "prose":
            bl = sorted({its[i]["r"].get("book", "") for i in order})
            rows_obj["books"] = bl
            rows_obj["bo"] = [bl.index(its[i]["r"].get("book", "")) for i in order]
        rows_obj["missing"] = missing_map
        rows_obj["files"] = explicit
        if same_as:
            rows_obj["sameAs"] = same_as
        W.put("%s.json" % ck, rows_obj)

        # --- write detail shards
        ver_dict = sorted(versions)
        for shard, recs_ in sorted(detail.items()):
            dv, dm, dd = [], [], []

            def ix(lst, v):
                if v is None:
                    return -1
                if v not in lst:
                    lst.append(v)
                return lst.index(v)
            o_items = {}
            for i, d_item in recs_.items():
                packed = []
                for p in d_item["p"]:
                    if p[1] == MISSING:
                        packed.append([p[0], MISSING, 0, p[3]] + ([1] if p[10] else []))
                    else:
                        packed.append([p[0], p[1], p[2], p[3], VERDICTS.index(p[4]) if p[4] in VERDICTS else -1, ix(dv, p[5]), ix(dm, p[6]), ix(dd, p[7]), p[8], p[9]] + p[10:])
                o = dict(d_item)
                o["p"] = packed
                o_items[i] = o
            W.put("detail/%s/%s.json" % (kind, shard), {
                "kind": kind, "shard": shard, "folder": main_folder, "suffix": suffix,
                "partCols": ["part", "state", "bytes", "words", "verdict", "version", "model", "date", "file", "lack"] + COUNT_KEYS,
                "verdicts": VERDICTS, "versions": dv, "models": dm, "dates": dd, "items": o_items,
            })

        # --- summary block
        distinct_expected = len(owners)
        distinct_found = sum(1 for p in owners if p in prim and "err" not in prim[p])
        coll_orphans = [o for o in orphans if folder_info.get(o["folder"], {}).get("collection") == ck]
        coll_unexpected = [u for u in unexpected if folder_info.get(u["folder"], {}).get("collection") == ck]
        coll_unreadable = [u for u in unreadable4 if folder_info.get(u["folder"], {}).get("collection") == ck]
        coll_q = [f for f in quarantine["files"] if f.get("collection") == ck]
        notes = []
        if ck == "songs" and not s4recs:
            notes.append("Not extracted yet: no stage 4 folder for songs exists in the source repository.")
            if excluded_n:
                notes.append("%d songs are marked upstream as not to be extracted (link only, duplicate or without translation) and have no chunks." % excluded_n)
        if same_as:
            notes.append("%d files are alias twins of another stage 3 file (identical segments): they share that file's stage 4 files." % len(same_as))
        if ck == "lectures" and not date_field:
            notes.append("The v9 lecture files do not record when they were extracted.")
        if date_kind == "validated":
            notes.append("These files carry no extraction time; the date shown is the run of the independent validator.")
        summary_colls[ck] = {
            "key": ck, "kind": kind, "label": c["label"], "part": c["part"], "partPlural": c["partPlural"],
            "folders": cfolders, "folder": main_folder, "suffix": suffix, "extractor": tag,
            "stage3Files": n_rows, "complete": st_count[2], "partial": st_count[1], "none": st_count[0], "excluded": excluded_n,
            "parts": {"expected": exp_total, "found": found_total, "distinctExpected": distinct_expected, "distinctFound": distinct_found},
            "stage4Files": len(s4recs), "stage4Bytes": s4_bytes,
            "orphans": len(coll_orphans), "unexpected": len(coll_unexpected), "unreadable": len(coll_unreadable), "quarantined": len(coll_q),
            "empty": empty_n, "emptyParts": len(empty_parts), "aliases": len(same_as), "explicitNames": len(explicit), "structureIssues": lack,
            # stage 3 files (texts) that carry each flag: the lists the links open (a file shared by alias twins is one file, two texts)
            "flagged": {nm: sum(1 for f_ in cols["fl"] if f_ & bit) for nm, bit in FLAG_NAMES if any(f_ & bit for f_ in cols["fl"])},
            "counts": dict(zip(COUNT_KEYS, coll_counts)),
            "versions": dict(versions.most_common()), "prompts": dict(prompts.most_common()), "models": dict(models.most_common()),
            "efforts": dict(efforts.most_common()), "modelSelfReports": len(claimed) and sum(claimed.values()),
            "review": {
                "requiresReview": rr, "readyForStaging": staging, "readyForCanonical": canonical, "seniorReview": senior,
                "verdictSource": ("independent_validation.overall_status (independent validator)" if any(r.get("vsrc") == "iv" for r in s4recs) else "overall_status (self-reported by the extraction)") if s4recs else None,
                "verdicts": {k_: verdicts[k_] for k_ in VERDICTS if verdicts[k_]},
                "nodes": {k_: nodes[k_] for k_ in NODE_STATUS + ["OTHER", "UNKNOWN"] if nodes[k_]},
                "priority": {k_: prio[k_] for k_ in PRIORITIES + ["OTHER", "UNKNOWN"] if prio[k_]},
                "risk": {k_: risk[k_] for k_ in RISKS + ["unknown"] if risk[k_]},
                "verification": dict(verif.most_common()), "postprocessing": dict(post.most_common()), "action": dict(action.most_common()),
                "authority": dict(auth.most_common()),
                "checks": {k_: dict(v_) for k_, v_ in sorted(checks.items())},
            },
            "dates": {"field": date_field, "kind": date_kind, "first": days[0][0] if days else None, "last": days[-1][0] if days else None,
                      "known": sum(n for _, n in days), "byDay": [[d_, n] for d_, n in days], "partial": partial_dates},
            "groups": groups,
            "notes": notes,
            "rowsFile": "%s.json" % ck, "rowsBytes": W.sizes.get("%s.json" % ck, 0),
        }
        missing_out[ck] = {"none": none_ids, "partial": partial_map,
                           "excluded": [i for i, e in zip(cols["id"], cols["exp"]) if e == 0]}
        grand["stage3Files"] += n_rows
        grand["complete"] += st_count[2]
        grand["partial"] += st_count[1]
        grand["none"] += st_count[0]
        grand["excluded"] += excluded_n
        grand["partsExpected"] += exp_total
        grand["partsFound"] += found_total
        grand["stage4Files"] += len(s4recs)
        grand["stage4Bytes"] += s4_bytes
        grand["empty"] += empty_n
        grand["emptyParts"] += len(empty_parts)
        grand["unreadable"] += len(coll_unreadable)
        add_counts(grand["counts"], coll_counts)

    # files in folders that belong to no collection still count as stage 4 files
    for folder, info in folder_info.items():
        if info["collection"] is None:
            grand["stage4Files"] += info["files"]
            grand["stage4Bytes"] += info["bytes"]

    # ---------------------------------------------------------------- summary / missing / orphans
    naming = {
        "pattern": "{STAGE4_BASE}/{folder}/{partId}{suffix}",
        "rules": {
            "verses": "partId = the verse file stem (BG_2_13)",
            "lectures": "partId = segment id; by default {lectureId}_S{nn} with nn = 01…number of segments (2 digits). Files whose segments carry other ids are listed under `files` in lectures.json",
            "letters": "partId = the letter file stem",
            "prose": "partId = chunk id; by default {chapterStem}_IC_{nnn} with nnn = 001…number of chunks (3 digits). Chapters split into _P1, _P2… keep one numbering: they are listed under `files` in prose.json",
            "songs": "no stage 4 files yet; expected partId = chunk id {songId}_IC_{nnn}",
        },
    }
    report = {
        "stage3": {"path": os.path.relpath(stage3, ROOT) if stage3.startswith(ROOT) else stage3, "files": len(recs3), "unreadable": bad3[:50], "unreadableCount": len(bad3),
                   "idDiffersFromFileName": id_mismatch3[:50], "idDiffersCount": len(id_mismatch3), "duplicateStems": dup3[:50], "skippedNonJson": len(skipped3)},
        "stage4": {"path": os.path.relpath(stage4, ROOT) if stage4.startswith(ROOT) else stage4, "usedFallback": used_fallback, "why": why4, "limit": a.limit or None,
                   "folders": {f: {"collection": i["collection"], "files": i["files"], "bytes": i["bytes"], "suffix": i["suffix"]} for f, i in sorted(folder_info.items())},
                   "strayFiles": stray4[:50], "unreadableCount": len(unreadable4), "unexpectedNames": len(unexpected), "orphans": len(orphans)},
        "disagreements": dict(sorted(dis_count.items())),
        "statedIds": {ck_: {path: {"same": cnt["same"], "differs": cnt["differs"], "missing": cnt["missing"]} for path, cnt in sorted(v_.items(), key=lambda kv: [p_ for _, p_ in ID_FIELDS[ck_]].index(kv[0]))}
                      for ck_, v_ in id_stats.items() if v_},
        "aliases": len(alias_pairs),
        "warnings": warnings,
    }
    totals = dict(grand)
    totals["counts"] = dict(zip(COUNT_KEYS, grand["counts"]))
    totals["orphans"] = len(orphans)
    totals["unexpected"] = len(unexpected)
    totals["quarantined"] = len(quarantine["files"])
    totals["aliases"] = len(alias_pairs)
    summary = {
        "schema": SCHEMA, "generatedAt": None,
        "source": dict({"repo": SOURCE_REPO, "commit": commit, "path": SOURCE_PATH}, **({"notMirrored": not_mirrored} if not_mirrored else {})),
        "notice": NOTICE, "naming": naming,
        "countKeys": COUNT_KEYS, "mainKeys": MAIN_KEYS, "countLabels": COUNT_LABELS,
        "verdicts": VERDICTS, "states": ["missing", "present", "empty", "unreadable"],
        "flags": {"alias": F_ALIAS, "empty": F_EMPTY, "explicit": F_EXPLICIT, "excluded": F_EXCLUDED, "quarantined": F_QUARANTINED, "unreadable": F_UNREADABLE, "extra": F_EXTRA, "irregular": F_IRREGULAR},
        "totals": totals,
        "order": [c["key"] for c in COLLECTIONS],
        "collections": summary_colls,
        "report": report,
    }
    W.put("missing.json", {"schema": SCHEMA, "collections": missing_out,
                           "totals": {k_: {"none": len(v_["none"]), "partial": len(v_["partial"]), "excluded": len(v_["excluded"])} for k_, v_ in missing_out.items()}})
    W.put("orphans.json", {"schema": SCHEMA, "orphans": orphans, "unexpected": unexpected, "unreadable": unreadable4,
                           "quarantined": quarantine, "aliases": alias_pairs,
                           "disagreements": {"counts": dict(sorted(dis_count.items())), "examples": disagreements}})

    # idempotence: keep generatedAt (and the timing) of the previous run when nothing else changed
    finger = hashlib.sha256()
    finger.update(dumps(summary).encode("utf-8"))
    for rel in sorted(W.hashes):
        finger.update(("%s:%s;" % (rel, W.hashes[rel])).encode("utf-8"))
    fp = finger.hexdigest()[:20]
    seconds = round(time.time() - t0, 1)
    if prev_summary and prev_summary.get("fingerprint") == fp and not dry:
        summary["generatedAt"] = prev_summary.get("generatedAt")
        summary["report"]["seconds"] = prev_summary.get("report", {}).get("seconds")
    else:
        summary["generatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        summary["report"]["seconds"] = seconds
    summary["fingerprint"] = fp
    summary["report"]["outputFiles"] = len(W.sizes) + 1
    summary["report"]["outputBytes"] = W.bytes
    W.put("summary.json", summary)
    pruned = W.prune() if not a.limit else 0

    # ---------------------------------------------------------------- console summary
    def pct(n, d):
        return "%5.1f%%" % (100.0 * n / d) if d else "    —"
    print("")
    print("STAGE 3 -> STAGE 4 COVERAGE   (%s%s)" % (stage4, ", FALLBACK" if used_fallback else ""))
    print("%-10s %8s %9s %8s %7s %8s   %-22s %9s %10s %7s" % ("collection", "stage 3", "complete", "partial", "none", "covered", "parts found / expected", "s4 files", "s4 MB", "orphans"))
    for c in COLLECTIONS:
        s = summary_colls[c["key"]]
        print("%-10s %8d %9d %8d %7d %8s   %-22s %9d %10.1f %7d" % (
            c["key"], s["stage3Files"], s["complete"], s["partial"], s["none"], pct(s["complete"], s["stage3Files"]),
            "%d / %d %s" % (s["parts"]["found"], s["parts"]["expected"], s["partPlural"]), s["stage4Files"], s["stage4Bytes"] / 1e6, s["orphans"]))
    print("%-10s %8d %9d %8d %7d %8s   %-22s %9d %10.1f %7d" % (
        "TOTAL", grand["stage3Files"], grand["complete"], grand["partial"], grand["none"], pct(grand["complete"], grand["stage3Files"]),
        "%d / %d" % (grand["partsFound"], grand["partsExpected"]), grand["stage4Files"], grand["stage4Bytes"] / 1e6, len(orphans)))
    print("")
    print("orphans (stage 4 without stage 3): %d   unexpected file names: %d   unreadable: %d   quarantined: %d (%s)   alias twins: %d   empty extractions: %d"
          % (len(orphans), len(unexpected), len(unreadable4), len(quarantine["files"]), quarantine_from, len(alias_pairs), grand["empty"]))
    print("contents: " + ", ".join("%s %s" % (format(v_, ","), k_) for k_, v_ in zip(COUNT_KEYS, grand["counts"]) if k_ in MAIN_KEYS))
    if dis_count:
        print("file name vs JSON-stated source: " + ", ".join("%s ×%d" % kv for kv in sorted(dis_count.items())))
    else:
        print("file name vs JSON-stated source: no disagreement")
    for c in COLLECTIONS:
        s = summary_colls[c["key"]]
        if s["stage4Files"]:
            print("  %-9s models %s | versions %s | verdicts %s" % (c["key"], s["models"], s["versions"], s["review"]["verdicts"]))
    for w_ in warnings:
        print("WARNING: " + w_)
    for r_, n_ in sorted(W.masked.items()):
        print("WARNING: %s: %d e-mail-like string(s) masked before writing — find the field and tell the sync (A8b-24)" % (r_, n_))
    if bad3:
        print("WARNING: %d unreadable stage 3 files (see summary.json report)" % len(bad3))
    print("%s %d files (%.1f MB) under %s: %d written, %d unchanged, %d stale removed — %.0fs%s"
          % ("would write" if dry else "wrote", len(W.sizes), W.bytes / 1e6, os.path.relpath(out, ROOT) if out.startswith(ROOT) else out,
             W.written, W.unchanged, pruned, time.time() - t0, "" if not dry else "  [dry run]"))
    big = [(r_, s_) for r_, s_ in W.sizes.items() if s_ > 2.5 * 1024 * 1024]
    for r_, s_ in big:
        print("WARNING: %s is %.1f MB (over the 2.5 MB budget)" % (r_, s_ / 1e6))
    return 0


if __name__ == "__main__":
    sys.exit(main())
