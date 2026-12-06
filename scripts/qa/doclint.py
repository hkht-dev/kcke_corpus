#!/usr/bin/env python3
"""Documents check (audit finding A10d-27): statements in the record documents that the repository itself contradicts.

    python3 scripts/qa/doclint.py            report; exit 0 (a warning stage, as the review proposed)
    python3 scripts/qa/doclint.py --strict   exit 1 when anything is reported

Checks, over README.md, CLAUDE.md, HANDOFF.md and docs/*.md (not docs/audit/ or docs/reviews/, which are records of
their day):
  path     every repository path a document names (scripts/…, src/…, docs/…, lovable/…, supabase/…, .github/…,
           public/…, data/…) exists — brace lists ({a,b}) are expanded; globs, <placeholders>, placeholder words
           (…/id.json, …/BOOK/), working folders of a run (*.tmp, _quarantine) are skipped; a path of the Lovable
           project counts when lovable/overlay/ has it; a path that is not here, on a line about another repository
           (the source / upstream, Lovable, its clone), in dated history, under data/stage3 (the source's folder),
           or named as one still to come ("moves the file to …", "will …"), is not reported
  npm      every `npm run <name>` is a script of package.json
  count    "<n> addresses" next to the page test, "<n> flows" next to the behaviour tests: equal to what the scripts
           count today (`smoke.mjs --list`, `flows.mjs --list`), unless the line is dated history (a date, a time or
           "release <n>" on the line or at the start of its list item or paragraph) or the number is quoted output
           inside `code`
  building a 🔨 row in docs/FEATURE_TRACKER.md while HANDOFF.md says that nothing is being built
Prints one line per finding: <file>:<line> <check> <what>.
"""
import json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STRICT = "--strict" in sys.argv
DOCS = ["README.md", "CLAUDE.md", "HANDOFF.md"] + sorted(
    os.path.join("docs", f) for f in os.listdir(os.path.join(ROOT, "docs")) if f.endswith(".md"))
PATH_RE = re.compile(r"(?<![\w./@-])((?:scripts|src|docs|lovable|supabase|\.github|public|data)/[\w./{},@*<>+-]*[\w}/*>])")
PLACEHOLDER = re.compile(r"(^|/)(id|ids|kind|x|n|name|slug|code|stem|file|folder|BOOK|CODE|ID|KIND|COL\w*|partIdsuffix)(\.\w+)?(/|$)")
FUTURE = re.compile(r"\b(moves?|renames?|creates?|will|planned|to be (?:written|added|created))\b[^.]*$", re.I)   # a path that is to come
SOURCE_STAGE = re.compile(r"data/stage(?!4(?:/|$))\d")   # only data/stage4 is mirrored here under data/
OTHER_REPO = re.compile(r"\b(upstream|in the source|the source's|source repository|Lovable|clone|kkce-kg-poc)\b", re.I)
NEW_BLOCK = re.compile(r"^\s{0,1}([-*+] |\d+\. |#|\||$)")
NPM_RE = re.compile(r"npm run ([\w:.-]+)")
DATED = re.compile(r"\b(20\d\d-\d\d-\d\d|\d{1,2} (Dec|Nov|Jan)\w* 20\d\d|\d\d:\d\d( UTC)?|release \d+|releases? \d+[–-]\d+)\b", re.I)

def expand(p):
    m = re.search(r"\{([^{}]*)\}", p)
    if not m:
        return [p]
    out = []
    for alt in m.group(1).split(","):
        out += expand(p[:m.start()] + alt + p[m.end():])
    return out

def exists(p):
    p = p.rstrip(".,;:)")
    if any(c in p for c in "*<>{}") or "…" in p or PLACEHOLDER.search(p) or ".tmp" in p or "_quarantine" in p:
        return True                                   # a pattern, a placeholder or a working folder, not a path
    full = os.path.join(ROOT, p)
    if os.path.exists(full) or os.path.exists(os.path.join(ROOT, "lovable/overlay", p)):
        return True
    # "src/features/me/AccessGate" (no extension): accept a file with any extension
    d, base = os.path.split(full)
    return os.path.isdir(d) and any(f.split(".")[0] == base for f in os.listdir(d))

def count_of(cmd, pattern):
    try:
        out = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=120).stdout
        m = re.search(pattern, out)
        return int(m.group(1)) if m else None
    except Exception:
        return None

scripts = json.load(open(os.path.join(ROOT, "package.json"), encoding="utf-8")).get("scripts", {})
n_addresses = count_of(["node", "scripts/qa/smoke.mjs", "--list"], r"\n(\d+) addresses;")
n_flows = count_of(["node", "scripts/qa/flows.mjs", "--list"], r"\n(\d+) flows covering")
findings = []
for doc in DOCS:
    full = os.path.join(ROOT, doc)
    if not os.path.exists(full):
        continue
    in_code = False
    dated = False                                     # the list item or paragraph this line belongs to is dated
    other = False                                     # … or speaks of another repository
    lovable_doc = os.path.basename(doc).startswith("LOVABLE_")
    for i, line in enumerate(open(full, encoding="utf-8"), 1):
        if line.lstrip().startswith("```"):
            in_code = not in_code
        if NEW_BLOCK.match(line):
            dated = other = False
        if DATED.search(line):
            dated = True
        if lovable_doc or OTHER_REPO.search(line):
            other = True
        for m in PATH_RE.finditer(line):
            if m.group(1).count("{") != m.group(1).count("}"):
                continue                              # a brace list broken over two lines
            for p in expand(m.group(1)):
                # data/stage<N> other than data/stage4 is the source repository's (stage 3 is mirrored under public/corpus)
                if not exists(p) and not other and not dated and not SOURCE_STAGE.match(p) and not FUTURE.search(line[:m.start()]):
                    findings.append((doc, i, "path", f"{p} does not exist"))
        for m in NPM_RE.finditer(line):
            if m.group(1) not in scripts and not lovable_doc:
                findings.append((doc, i, "npm", f"npm run {m.group(1)}: package.json has no such script"))
        if dated:
            continue
        line = re.sub(r"`[^`]*`", "", line)           # quoted output ("`73 of 74 addresses passed`") is an example
        if n_addresses is not None and re.search(r"smoke|page test", line, re.I):
            for m in re.finditer(r"\b(\d{2,3}) addresses\b", line):
                if int(m.group(1)) != n_addresses:
                    findings.append((doc, i, "count", f"says {m.group(1)} addresses; scripts/qa/smoke.mjs has {n_addresses}"))
        if n_flows is not None and re.search(r"flows|behaviour tests", line, re.I):
            for m in re.finditer(r"\b(\d{2,3}) flows\b", line):
                if int(m.group(1)) != n_flows:
                    findings.append((doc, i, "count", f"says {m.group(1)} flows; scripts/qa/flows.mjs has {n_flows}"))

# a row "being built" while the hand-over says nothing is
handoff = open(os.path.join(ROOT, "HANDOFF.md"), encoding="utf-8").read()
tracker = os.path.join(ROOT, "docs/FEATURE_TRACKER.md")
if re.search(r"(being built|at work)[^\n]{0,40}\b(none|nothing)\b", handoff, re.I) and os.path.exists(tracker):
    for i, line in enumerate(open(tracker, encoding="utf-8"), 1):
        if line.startswith("|") and "🔨" in line:
            findings.append(("docs/FEATURE_TRACKER.md", i, "building", "a 🔨 row while HANDOFF.md says nothing is being built"))

for f in findings:
    print(f"{f[0]}:{f[1]} {f[2]:8} {f[3]}")
kinds = {}
for f in findings:
    kinds[f[2]] = kinds.get(f[2], 0) + 1
print(f"doclint: {len(findings)} statement(s) the repository contradicts in {len(DOCS)} documents "
      f"({', '.join(f'{k} {v}' for k, v in sorted(kinds.items())) or 'none'}); "
      f"page test {n_addresses} addresses, behaviour tests {n_flows} flows")
sys.exit(1 if STRICT and findings else 0)
