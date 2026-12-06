#!/usr/bin/env python3
"""Check the reviewed list of known faults in the stage 3 source files against the mirror (read only).

    python3 scripts/overrides/check_source_errata.py            every listed place still in the mirror?
    python3 scripts/overrides/check_source_errata.py --scan     also look for new faults of the listed kinds
    python3 scripts/overrides/check_source_errata.py --scan --all   … including the 3,854 talk files (slower)
    python3 scripts/overrides/check_source_errata.py --status   the audit findings marked `upstream`, as a table
    python3 scripts/overrides/check_source_errata.py --status --missing   … only those docs/UPSTREAM_REPORT.md does not name

The list is `scripts/overrides/source_errata.json`, one entry per unit (verse id, prose chapter id or talk id):
`file` (relative to data/stage3 of zelarhq/kkce-kg-poc = public/corpus/stage3 here), `findings` (audit ids),
`kinds`, `note` (one plain sentence a page may show beside the text; "" = no note) and `places`: `field` (a path
such as `translation` or `chunks[0].text`), `found` (the text exactly as the file has it), `meant` (what is meant —
to be confirmed against the printed book by the source team), optional `line`, `ref`, `what`.
The report for the source team is `docs/UPSTREAM_REPORT.md`. The mirror is never written to.
Kinds: `scan`, `structure`, `markup`, `word-for-word` (sections 1-4 of the report), `reference` (a reference that names
the wrong verse or none, § 6.8; not scanned for: telling a wrong number from a right one needs a reader) and
`link-code` (broken `[[target|label]]` link code of the conversion, § 6.9; scanned for in the verse, prose, letter and
song texts — an editor's bracket inside a bracket, such as `[sac-cid-ānanda-vigraha [Bs. 5.1]]`, is the book's and is
left alone).

Exit status 1 when a listed place is no longer in the mirror (the source corrected it: take the entry out of the
list and the report) or when --scan finds a fault of a listed kind that the list does not hold (add it).
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
S3 = ROOT / "public/corpus/stage3"
LIST = pathlib.Path(__file__).resolve().parent / "source_errata.json"
LET = "A-Za-zĀāĪīŪūṚṛṜṝḶḷṀṁṂṃṄṅÑñṆṇṬṭḌḍŚśṢṣḤḥ"
LOW = "a-zāīūṛṝḷṁṃṅñṇṭḍśṣḥ"
LINK = re.compile(r"\[\[[^\[\]|\s]+\|(?:[^\[\]]|\[[^\[\]]*\]|\](?!\]))*?\]\]")   # [[target|label]]; the label may hold [..] and a lone ]
LINK_OPEN = re.compile(r"\[\[[^\[\]|\s]+\|")


def get(d, field):
    o = d
    for part in re.findall(r"[^.\[\]]+|\[\d+\]", field):
        o = o[int(part[1:-1])] if part.startswith("[") else o[part]
    return o


def walk(o, path=""):
    if isinstance(o, str):
        yield path, o
    elif isinstance(o, dict):
        for k, v in o.items():
            yield from walk(v, f"{path}.{k}" if path else k)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from walk(v, f"{path}[{i}]")


def check_list(errata):
    missing = []
    places = 0
    for unit, e in errata.items():
        p = S3 / e["file"]
        if not p.exists():
            missing.append((unit, e["file"], "(file not in the mirror)"))
            continue
        d = json.loads(p.read_text("utf-8"))
        for pl in e["places"]:
            places += 1
            try:
                s = get(d, pl["field"])
            except (KeyError, IndexError, TypeError):
                missing.append((unit, pl["field"], "(field not in the file)"))
                continue
            if not isinstance(s, str) or pl["found"] not in s:
                missing.append((unit, pl["field"], pl["found"]))
            elif "line" in pl and pl["found"] not in s.split("\n")[pl["line"] - 1]:
                missing.append((unit, f'{pl["field"]} line {pl["line"]}', pl["found"]))
    return places, missing


def scan(errata, with_talks):
    """Faults of the kinds the list holds, found by program; returns [(unit, kind, token, file)]."""
    verses = sorted((S3 / "verses").rglob("*.json"))
    vocab_sa = set()      # Sanskrit words of every verse line
    vocab_en = {}         # words of every translation and purport, with counts
    docs = []
    tok = re.compile(f"[{LET}']+")
    for p in verses:
        d = json.loads(p.read_text("utf-8"))
        docs.append((p, d))
        for f in ("verse_text", "verse_text_iast"):
            for t in tok.findall(d.get(f) or ""):
                vocab_sa.add(t.strip("'").lower())
        for k in d.get("synonyms") or {}:
            for t in tok.findall(k):
                vocab_sa.add(t.strip("'").lower())
        for f in ("translation", "purport_full"):
            for w in re.findall(f"[{LET}]+", d.get(f) or ""):
                vocab_en[w] = vocab_en.get(w, 0) + 1
    vocab_sa.discard("")
    hits = []

    def as_of(unit, rel, text):            # 'as' printed as 'of' inside a Sanskrit word (A1a-15)
        for m in re.finditer(f"[{LET}'\\-]+", text):
            for part in m.group(0).split("-"):
                low = part.strip("'").lower()
                if "of" not in low or low == "of" or low in vocab_sa:
                    continue
                cands = {low[:i] + "as" + low[i + 2:] for i in [x.start() for x in re.finditer("of", low)]}
                cands.add(low.replace("of", "as"))
                if any(c in vocab_sa for c in cands):
                    hits.append((unit, "of-for-as", part.strip("'"), rel))

    def capital_i(unit, rel, text):        # capital I for l (scanning error)
        for m in re.finditer(f"\\b[{LET}]*[{LOW}]I[{LOW}][{LET}]*\\b|\\b[{LET}]*[{LOW}]I\\b|\\b[A-Z]I[{LOW}]+\\b", text):
            w = m.group(0)
            if w in ("NoI",):            # Nectar of Instruction, an abbreviation
                continue
            hits.append((unit, "capital-I", w, rel))
        for m in re.finditer(r"\bI([a-z]{2,})\b", text):
            w = m.group(0)
            if vocab_en.get(w, 0) <= 3 and vocab_en.get("l" + m.group(1), 0) >= 20:
                hits.append((unit, "capital-I", w, rel))

    for p, d in docs:
        unit = d.get("verse_id") or p.stem
        rel = str(p.relative_to(S3))
        t = d.get("translation") or ""
        for f in ("translation", "purport_full"):
            capital_i(unit, rel, d.get(f) or "")
        for m in re.finditer(f"(?<![{LET}])ḷ(?![{LET}])", t):
            hits.append((unit, "lone-ḷ", "ḷ", rel))
        if re.search(r"Thus end the Bhaktivedanta purports", t, re.I):
            hits.append((unit, "colophon-in-translation", "Thus end the Bhaktivedanta purports", rel))
        m = re.match(r"\s*(TEXTS? \d+[^A-Za-z]*)", t)
        if m:
            hits.append((unit, "heading-residue", m.group(1).strip(), rel))
        m = re.search(r"(PURPORT|\\\\)\s*$", t)
        if m:
            hits.append((unit, "heading-residue", m.group(1), rel))
        for m in re.finditer(f"[{LOW}\\]\\)]\\.[A-Z][a-z]", t):
            hits.append((unit, "run-on", t[m.start() - 1:m.start() + 3], rel))
        # the end of a sentence given twice; a whole sentence said twice ("Go on speaking! Go on speaking!") is the book's
        m = re.search(r"[\w,’'] ([\w ,'’-]{12,}[.!?]) \1\s*$", t)
        if m:
            hits.append((unit, "words-twice", m.group(1), rel))
    for sub in ("other_texts", "songs", "letters") + (("lectures",) if with_talks else ()):
        for p in sorted((S3 / sub).rglob("*.json")):
            s = p.read_text("utf-8")
            d = json.loads(s)
            unit = p.stem
            rel = str(p.relative_to(S3))
            for path, text in walk(d):
                if path.startswith(("source_paths", "processing_metadata")) or path.endswith(("_hash", "_id")):
                    continue
                if "of" in text:
                    as_of(unit, rel, text)
                if sub == "other_texts" and not path.startswith("chunks"):
                    capital_i(unit, rel, text)
    def link_code(unit, rel, text):        # broken [[target|label]] link code (A4a-31, U16)
        if "[[" not in text and "]]" not in text:
            return
        masked = LINK.sub(lambda m: "\0" * len(m.group(0)), text)   # well-formed links blanked, same length
        depth, i = 0, 0
        while i < len(masked):
            c = masked[i]
            stray = None
            if masked.startswith("[[", i) and LINK_OPEN.match(masked, i):
                stray = i                                  # a link opened and never closed (or a link in a link)
            elif masked.startswith("]]", i) and depth < 2:
                stray = i                                  # a link closed that was never opened
            if stray is not None:
                e = errata.get(unit) or {}
                token = next((pl["found"] for pl in e.get("places", [])
                              if any(s <= stray < s + len(pl["found"]) for s in
                                     (m.start() for m in re.finditer(re.escape(pl["found"]), text)))),
                             text[max(0, stray - 20):stray + 20].replace("\n", " "))
                hits.append((unit, "link-code", token, rel))
                return                                     # one hit per text
            depth += 1 if c == "[" else -1 if c == "]" else 0
            depth = max(depth, 0)
            i += 1

    for p, d in docs:
        for f in ("translation", "purport_full"):
            link_code(d.get("verse_id") or p.stem, str(p.relative_to(S3)), d.get(f) or "")
    for sub in ("other_texts", "songs", "letters"):
        for p in sorted((S3 / sub).rglob("*.json")):
            d = json.loads(p.read_text("utf-8"))
            for path, text in walk(d):
                if path.startswith(("source_paths", "processing_metadata", "chunks")) or path.endswith(("_hash", "_id")):
                    continue
                link_code(p.stem, str(p.relative_to(S3)), text)
    for p, d in docs:              # purports quote other verses too (the verse lines are the vocabulary itself)
        as_of(d.get("verse_id") or p.stem, str(p.relative_to(S3)), d.get("purport_full") or "")
    new = []
    for unit, kind, token, rel in hits:
        e = errata.get(unit)
        if e and any(token in pl["found"] or pl["found"] in token for pl in e["places"]):
            continue
        new.append((unit, kind, token, rel))
    return hits, new


def status_upstream(only_missing=False):
    """The audit findings whose last status line says `upstream` (docs/audit/fix/status/*.jsonl), as a Markdown table;
    with only_missing, only those whose id docs/UPSTREAM_REPORT.md does not name (exit 1 when there is one)."""
    last = {}
    for f in sorted((ROOT / "docs/audit/fix/status").glob("*.jsonl")):
        for line in f.read_text("utf-8").splitlines():
            if line.strip():
                r = json.loads(line)
                last[r["id"]] = r
    rows = [r for r in last.values() if r["status"] == "upstream"]
    if only_missing:
        report = (ROOT / "docs/UPSTREAM_REPORT.md").read_text("utf-8")
        rows = [r for r in rows if not re.search(rf"(?<![\w-]){re.escape(r['id'])}(?![\w-])", report)]
    print("| Finding | Package | What the builder wrote | Files |")
    print("|---|---|---|---|")
    for r in sorted(rows, key=lambda r: (r["package"], r["id"])):
        files = ", ".join(f"`{x}`" for x in r.get("files", []))
        print(f'| {r["id"]} | {r["package"]} | {r["summary"].replace("|", "/")} | {files} |')
    print(f"\n{len(rows)} findings marked upstream" + (" that the report does not name" if only_missing else ""),
          file=sys.stderr)
    return len(rows)


def main():
    args = sys.argv[1:]
    if "--status" in args:
        n = status_upstream("--missing" in args)
        sys.exit(1 if "--missing" in args and n else 0)
    errata = json.loads(LIST.read_text("utf-8"))
    places, missing = check_list(errata)
    print(f"reviewed list: {len(errata)} units, {places} places")
    if missing:
        print(f"{len(missing)} places are no longer in the mirror (corrected upstream? take them out of the list and the report):")
        for m in missing:
            print("   ", *m)
    else:
        print("every listed place is still in the mirror (still to be corrected upstream)")
    new = []
    if "--scan" in args:
        hits, new = scan(errata, "--all" in args)
        print(f"scan: {len(hits)} faults of the listed kinds found by program, {len(new)} not in the list")
        for n in new:
            print("    NEW", *n)
    sys.exit(1 if missing or new else 0)


if __name__ == "__main__":
    main()
