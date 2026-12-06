#!/usr/bin/env python3
"""Writes the final report into docs/audit/ of the working copy.

  python3 final_report.py [--check]

Inputs (all under S/merged unless said otherwise):
  hand/summary.md, hand/lock.md, hand/docs_intro.md, hand/method.md   hand-written parts ({{…}} are filled in here)
  matrix_short_M1..3.jsonl      condensed gap matrix (helpers M1–M3); fallback: the reviewers' lines, cut
  connections_short.jsonl       condensed connection map (helper C1); connections_other.md
  not_checked.md                what could not be checked + owner checks (helper N1)
  OUT/findings.jsonl            written by assemble.py (run first)
  rules_grid.md, fixed.md, counts.json; S/notes/A9d.md, A9b.md, A9c.md, A10d-doc-errors.md; S/recheck/R1_doc_errors.jsonl
Outputs: OUT/AUDIT_REPORT.md, OUT/annex/*.md
"""
import json, os, re, sys, glob, collections, datetime

S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
OUT = os.environ.get("AUDIT_OUT", S + "/audit-repo/docs/audit")
sys.path.insert(0, S + "/tools")
import build_report as B  # noqa: E402
import assemble  # noqa: E402

SEV = ["critical", "high", "medium", "low"]
AREAS = collections.OrderedDict([
    ("A1", "Reading and language"), ("A2", "Talks, letters, people"), ("A3", "Time and place"),
    ("A4", "Search and explore"), ("A5", "Knowledge layer"), ("A6", "Coverage and provenance"),
    ("A7", "Songs and My Atlas"), ("A8", "Lock, security, privacy"), ("A9", "Shell, accessibility, speed, design rules"),
    ("A10", "Connections, data, operations, documents"), ("A11", "The project's test suites"),
    ("A12", "Text fidelity (screen against source)"), ("A13", "Phone and tablet walk-throughs"),
    ("A14", "Locked copy: administrator, waiting, blocked"), ("A15", "Locked copy: approved reader"),
    ("O", "Orchestrator's own checks"),
])


def rd(path, default=""):
    try:
        return open(path, encoding="utf-8").read()
    except Exception:
        return default


def jl(path):
    out = []
    for line in rd(path).splitlines():
        line = line.strip()
        if not line or line.startswith("```"):
            continue
        try:
            o = json.loads(line)
        except Exception:
            continue
        if isinstance(o, dict):
            out.append(o)
    return out


def cell(s, n=None):
    if isinstance(s, (list, tuple)):
        s = "; ".join(str(x) for x in s)
    s = assemble.scrub("" if s is None else str(s)).replace("|", "\\|").replace("\n", " ").strip()
    s = re.sub(r"\s+", " ", s)
    if n and len(s) > n:
        cut = s[:n]
        cut = cut[:cut.rfind(" ")] if " " in cut[n - 40:] else cut
        s = cut.rstrip(" ,;:(") + " …"
    return s


def section_slice(text, start_re, stop_re=r"^## "):
    """lines from the heading matching start_re (exclusive) to the next heading matching stop_re"""
    out, on = [], False
    for line in text.splitlines():
        if on and re.match(stop_re, line):
            break
        if on:
            out.append(line)
        elif re.match(start_re, line):
            on = True
    return "\n".join(out).strip()


# ------------------------------------------------------------------ gap matrix
def matrix():
    rows = B.tracker_rows()
    short = {}
    for p in sorted(glob.glob(S + "/merged/matrix_short_M*.jsonl")):
        for o in jl(p):
            if o.get("row"):
                short[str(o["row"]).strip()] = o
    # the orchestrator's own decisions on single rows (after the helpers' questions): merged/matrix_overrides.json
    try:
        for r, ch in json.load(open(S + "/merged/matrix_overrides.json", encoding="utf-8")).items():
            if r in short:
                short[r] = dict(short[r], **ch)
    except Exception:
        pass
    lines = B.load("matrix")
    by = collections.defaultdict(list)
    for o in lines:
        m = re.match(r"^(\d+\.\d+)(?:[-–_ ]?(.*))?$", str(o.get("row", "")).strip())
        if m:
            o["_part"] = (m.group(2) or "").strip()
            by[m.group(1)].append(o)
    out, counts, cur = [], collections.Counter(), None
    counts49 = collections.Counter()
    for t in rows:
        if t["section"] != cur:
            cur = t["section"]
            out.append(f"\n#### {cur}\n")
            out.append("| # | Feature | Claimed | Observed | Evidence: what was seen working | Gap between claim and reality | Findings |")
            out.append("|---|---|---|---|---|---|---|")
        parts = by.get(t["row"], [])
        s = short.get(t["row"])
        revs = sorted({p["_agent"] for p in parts})
        if s:
            obs = str(s.get("observed", "")).strip().lower()
            ev = cell(s.get("works", ""), 260)
            nc = cell(s.get("not_checked", ""), 160)
            if nc:
                ev += f" *Not checked: {nc}*"
            gap = cell(s.get("gap", ""), 400)
            fnd = ", ".join(str(x) for x in (s.get("findings") or [])[:8] if str(x) not in assemble.load_decisions().get("drop", {}))
        elif parts:
            o = sorted((str(p.get("observed", "")).strip().lower() for p in parts), key=lambda x: B.ORDER.get(x, 2))
            obs = o[0]
            ev = cell(" · ".join(str(p.get("checked", "")) for p in parts), 260)
            gap = cell(" · ".join(str(p.get("gap", "")) for p in parts if str(p.get("gap", "")).strip().lower() not in ("", "none")), 400) or "none"
            fnd = ", ".join(sorted({str(f) for p in parts for f in (p.get("findings") or []) if f})[:8])
        else:
            obs, ev, gap, fnd = "not checked", "—", "—", ""
        if obs not in ("works", "partly", "broken", "missing", "not checkable", "not checked"):
            obs = "partly"
        counts[obs] += 1
        if int(t["row"].split(".")[0]) <= 10:
            counts49[obs] += 1
        ev += f" <sub>[{', '.join(revs)}]</sub>" if revs else ""
        out.append(f"| {t['row']} | {cell(t['title'])} | {cell(t['claimed'])} | **{obs}** | {ev} | {gap} | {fnd} |")
    return "\n".join(out) + "\n", counts, counts49, len(rows), len(short)


# ------------------------------------------------------------------ connection map
def connections():
    global GONE
    try:
        GONE = set(assemble.load_decisions().get("drop", {}))
    except Exception:
        GONE = set()
    short = jl(S + "/merged/connections_short.jsonl")
    yn = lambda v: "—" if v is None else ("yes" if v is True or str(v).lower() in ("true", "yes") else "no")
    out = []
    n_unc = n_nolink = 0
    if short:
        out.append("| Route | How a reader reaches it | What it links to | Unconnected ends | Smoke / flows |")
        out.append("|---|---|---|---|---|")
        for o in short:
            # the claim of the withdrawn finding A10b-40 (the asker's name is not a link) is corrected here
            o["unconnected"] = re.sub(r"The asker's name is not a link to the person page \(A10b-40\)[;.]?",
                                      "The asker's name is a link to the person page only where the asker is identified (9,905 of 16,901 questions);",
                                      str(o.get("unconnected", "")))
            unc = cell(o.get("unconnected", ""), 420)
            fnd = ", ".join(str(x) for x in (o.get("findings") or [])[:6] if str(x) not in unc and str(x) not in GONE)
            if unc and not re.match(r"^none", unc, re.I):
                n_unc += 1
            if re.search(r"no link|address only", str(o.get("reached_from", "")), re.I):
                n_nolink += 1
            out.append(f"| `{cell(o.get('route'))}` | {cell(o.get('reached_from', ''), 230)} | {cell(o.get('links_to', ''), 230)} | {unc}{(' (' + fnd + ')') if fnd else ''} | {yn(o.get('in_smoke'))} / {yn(o.get('in_flows'))} |")
    else:
        out.append(rd(S + "/merged/connections.md").split("\n\n| From | To |")[0])
    other = rd(S + "/merged/connections_other.md").strip()
    return "\n".join(out) + "\n", other, len(short), n_unc, n_nolink


# ------------------------------------------------------------------ defects
def load_findings():
    return jl(OUT + "/findings.jsonl")


def area_of(o):
    a = str(o.get("area", "")).strip().upper()
    m = re.match(r"^(A\d+|O)", a)
    a = m.group(1) if m else re.match(r"^(A\d+|O)", str(o.get("id", "")).upper()).group(1)
    return a if a in AREAS else "O"


def defects(lines):
    real = [o for o in lines if o["kind"] != "idea"]
    ideas = [o for o in lines if o["kind"] == "idea"]
    md = []
    cap = lambda s, n: cell(s, n).replace("\\|", "|")
    for sev in ("critical", "high"):
        group = [o for o in real if o["severity"] == sev]
        md.append(f"\n### 4.{1 if sev == 'critical' else 2} {sev.capitalize()} ({len(group)})\n")
        for o in group:
            also = (" · also reported as " + ", ".join(o["also_reported_by"])) if o.get("also_reported_by") else ""
            md.append(f"#### {o['id']} — {cap(o['title'], 400)}\n")
            md.append(f"- **Where:** `{cap(o['route'], 200) or '—'}` · tracker row {o['tracker_row'] or '—'} · kind: {o['kind']} · effort: {o['effort'] or '—'}{also}")
            crit = sev == "critical"
            md.append(f"- **Steps:** {cap(o['steps'], 1500 if crit else 800)}")
            md.append(f"- **Expected:** {cap(o['expected'], 700 if crit else 450)}")
            md.append(f"- **Actual:** {cap(o['actual'], 2200 if crit else 1100)}")
            md.append(f"- **Evidence:** {cap(o['evidence'], 700 if crit else 500)}")
            if o.get("recheck"):
                md.append(f"- **Newest commit:** {cap(o['recheck'], 500)}")
            if o.get("second_look"):
                md.append(f"- **Second look:** {cap(o['second_look'], 1500 if crit else 900)}")
            if o.get("severity_note"):
                md.append(f"- **Grading:** {cap(o['severity_note'], 400)}")
            md.append(f"- **Probable file:** {cap(o['probable_file'], 400) or '—'}")
            md.append(f"- **Suggested fix:** {cap(o['suggested_fix'], 1300 if crit else 800)}\n")
    group = [o for o in real if o["severity"] == "medium"]
    md.append(f"\n### 4.3 Medium ({len(group)})\n")
    md.append("Steps, what happens, evidence and the suggested fix of each: `annex/DEFECTS_MEDIUM.md` and `findings.jsonl`. Fields of the critical and high findings above are shortened where they are long; `findings.jsonl` has them whole.\n")
    md.append("| Id | Where | Kind | Finding | Effort |")
    md.append("|---|---|---|---|---|")
    for o in group:
        md.append(f"| {o['id']} | `{cell(o['route'], 44)}` | {o['kind']} | {cell(o['title'], 190)} | {o['effort']} |")
    group = [o for o in real if o["severity"] == "low"]
    md.append(f"\n### 4.4 Low ({len(group)})\n")
    md.append("Listed one by one in `annex/DEFECTS_LOW.md` (and in full in `findings.jsonl`). By area:\n")
    md.append("| Area | Low findings | Kinds |")
    md.append("|---|---|---|")
    for a, name in AREAS.items():
        g = [o for o in group if area_of(o) == a]
        if g:
            kinds = ", ".join(f"{k} {n}" for k, n in collections.Counter(o["kind"] for o in g).most_common())
            md.append(f"| {a} {name} | {len(g)} | {kinds} |")
    # annexes
    ann_m = ["# Annex — medium findings in full table form\n", "Ranked list: see `AUDIT_REPORT.md` §4.3. Every field in full: `findings.jsonl`.\n",
             "| Id | Where | Kind | Finding | What happens | Evidence | Suggested fix | Effort | Newest commit |", "|---|---|---|---|---|---|---|---|---|"]
    for o in [x for x in real if x["severity"] == "medium"]:
        ann_m.append(f"| {o['id']} | `{cell(o['route'], 60)}` | {o['kind']} | {cell(o['title'], 260)} | {cell(o['actual'], 420)} | {cell(o['evidence'], 160)} | {cell(o['suggested_fix'], 300)} | {o['effort']} | {cell(o.get('recheck', ''), 120)} |")
    ann_l = ["# Annex — low findings\n", "Every field in full: `findings.jsonl`.\n",
             "| Id | Where | Kind | Finding | What happens | Suggested fix | Effort |", "|---|---|---|---|---|---|---|"]
    for o in [x for x in real if x["severity"] == "low"]:
        ann_l.append(f"| {o['id']} | `{cell(o['route'], 50)}` | {o['kind']} | {cell(o['title'], 220)} | {cell(o['actual'], 260)} | {cell(o['suggested_fix'], 200)} | {o['effort']} |")
    return "\n".join(md) + "\n", "\n".join(ann_m) + "\n", "\n".join(ann_l) + "\n", real, ideas


def counts_tables(real, ideas):
    out = ["| Area | Critical | High | Medium | Low | All | Upgrade ideas |", "|---|---|---|---|---|---|---|"]
    tot = collections.Counter()
    for a, name in AREAS.items():
        g = [o for o in real if area_of(o) == a]
        i = sum(1 for o in ideas if area_of(o) == a)
        if not g and not i:
            continue
        c = collections.Counter(o["severity"] for o in g)
        tot.update(c)
        out.append(f"| {a} {name} | {c['critical'] or ''} | {c['high'] or ''} | {c['medium'] or ''} | {c['low'] or ''} | {len(g)} | {i or ''} |")
    out.append(f"| **All** | **{tot['critical']}** | **{tot['high']}** | **{tot['medium']}** | **{tot['low']}** | **{len(real)}** | **{len(ideas)}** |")
    kinds = collections.Counter(o["kind"] for o in real)
    k = "By kind: " + ", ".join(f"{name} {n}" for name, n in kinds.most_common()) + "."
    return "\n".join(out) + "\n\n" + k + "\n", tot


# ------------------------------------------------------------------ rules, accessibility, speed, documents
def rules():
    grid = [l for l in rd(S + "/merged/rules_grid.md").splitlines() if "Accessibility sweep (A9b)" not in l]
    a9d = rd(S + "/notes/A9d.md")
    site = section_slice(a9d, r"^## Summary table — rules R1–R12, site-wide")
    freq = section_slice(a9d, r"^### \(b2\)", r"^### |^## ")
    a9b = rd(S + "/notes/A9b.md")
    per_area = section_slice(a9b, r"^## Accessibility result per area")
    wcag = section_slice(a9b, r"^## \(c\) Accessibility notes", r"^## ")
    return "\n".join(grid).strip(), site, freq, per_area, wcag


def speed():
    a9c = rd(S + "/notes/A9c.md")
    figs = section_slice(a9c, r"^## 2\. Speed figures per main route")
    means = section_slice(a9c, r"^## 3\. What the figures mean")
    return figs, means


def doc_errors():
    text = rd(S + "/notes/A10d-doc-errors.md")
    state = {int(o["n"]): o for o in jl(S + "/recheck/R1_doc_errors.jsonl") if str(o.get("n", "")).isdigit() or isinstance(o.get("n"), int)}
    out, counts = [], collections.Counter()
    group = None
    names = {"A": "A. Statements that stop or misdirect an operation", "B": "B. Statements that give a wrong picture of the state", "C": "C. Wrong numbers and small inconsistencies"}
    for line in text.splitlines():
        m = re.match(r"^## ([A-D])\. ", line)
        if m:
            group = m.group(1)
            if group in names:
                out.append(f"\n**{names[group]}**\n")
                out.append("| # | Document · where | The statement | The reality | At the newest commit | Finding |")
                out.append("|---|---|---|---|---|---|")
            continue
        if line.startswith("## "):
            group = None
        if group in names and line.startswith("|") and not line.startswith("|---") and not line.startswith("| #"):
            c = [x.strip() for x in re.split(r"(?<!\\)\|", line.strip().strip("|"))]
            if len(c) < 8 or not c[0].isdigit():
                continue
            n = int(c[0])
            st = state.get(n)
            if st:
                s = str(st.get("state", "")).strip().lower()
                now = ("**fixed** — " if s.startswith("fixed") else "changed — " if s.startswith("changed") else "still present — ") + cell(st.get("text", ""), 200)
                counts["fixed" if s.startswith("fixed") else "changed" if s.startswith("changed") else "still present"] += 1
            else:
                now = cell(c[6], 160) + " *(state at release 13; not looked at again)*"
                counts["not looked at again"] += 1
            out.append(f"| {n} | {cell(c[1], 80)} · {cell(c[2], 70)} | {cell(c[3], 260)} | {cell(c[4], 300)} | {now} | {cell(c[7], 40)} |")
    return "\n".join(out) + "\n", counts


GONE = set()
ID_RE = re.compile(r"\b((?:A\d{1,2}[a-e]?|O)-\d{1,2}b?)\b")


def canon_map():
    d = assemble.load_decisions()
    return {x: k for k, v in d.get("merge", {}).items() for x in v}


def canon(text, cm=None):
    """finding ids that were merged into another finding → the id that was kept (and no id twice in one list)"""
    cm = canon_map() if cm is None else cm
    if not cm:
        return text
    text = ID_RE.sub(lambda m: cm.get(m.group(1), m.group(1)), text)
    text = re.sub(r"\b((?:A\d{1,2}[a-e]?|O)-\d{1,2})\b = \1\b", r"\1", text)      # "A5a-05 = A5a-05" → "A5a-05"
    def uniq_cell(m):                         # a table cell that holds only ids: every id once, order kept
        seen, out = set(), []
        for x in m.group(1).split(", "):
            if x not in seen:
                seen.add(x); out.append(x)
        return "| " + ", ".join(out) + " |"
    text = re.sub(r"\| ((?:(?:A\d{1,2}[a-e]?|O)-\d{1,2}b?)(?:, (?:A\d{1,2}[a-e]?|O)-\d{1,2}b?)+) \|(?=\s*$)", uniq_cell, text, flags=re.M)
    prev = None
    while prev != text:                       # "A12-02, A12-02" → "A12-02"; also `A12-02`, `A12-02`
        prev = text
        text = re.sub(r"(`?)\b((?:A\d{1,2}[a-e]?|O)-\d{1,2})\b(`?)((?:, |/| and |, and )`?\2\b`?)+", r"\1\2\3", text)
    return text


def fill(text, vals):
    def rep(m):
        k = m.group(1)
        return str(vals.get(k, "{{" + k + "}}"))
    return re.sub(r"\{\{([A-Z0-9_]+)\}\}", rep, text)


def main():
    check = "--check" in sys.argv
    lines = load_findings()
    mtx, mcounts, m49, nrows, nshort = matrix()
    con, con_other, ncon, n_unc, n_nolink = connections()
    dfx, ann_m, ann_l, real, ideas = defects(lines)
    ctab, tot = counts_tables(real, ideas)
    grid, site, freq, per_area, wcag = rules()
    figs, means = speed()
    docs, dcounts = doc_errors()
    counts = json.loads(rd(S + "/merged/counts.json", "{}") or "{}")
    fixed = rd(S + "/merged/fixed.md").strip()
    nfixed = max(0, len(fixed.splitlines()) - 2)
    vals = {
        "N_ALL": len(lines), "N_DEFECTS": len(real), "N_IDEAS": len(ideas),
        "N_CRIT": tot["critical"], "N_HIGH": tot["high"], "N_MED": tot["medium"], "N_LOW": tot["low"],
        "N_RAW": counts.get("raw", "?"), "N_MERGED": counts.get("merged_duplicates", "?"), "N_FIXED": nfixed, "N_DROPPED": counts.get("dropped", 0),
        "M_ROWS": nrows, "M_WORKS": mcounts["works"], "M_PARTLY": mcounts["partly"], "M_BROKEN": mcounts["broken"], "M_MISSING": mcounts["missing"],
        "M_NC": mcounts["not checkable"], "M49_WORKS": m49["works"], "M49_PARTLY": m49["partly"], "M49_BROKEN": m49["broken"], "M49_MISSING": m49["missing"], "M49_NC": m49["not checkable"],
        "C_ROUTES": ncon, "C_UNC": n_unc, "C_NOLINK": n_nolink,
        "COUNTS_TABLE": ctab,
        "D_STILL": dcounts["still present"] + dcounts["not looked at again"], "D_CHANGED": dcounts["changed"], "D_FIXED": dcounts["fixed"],
        "TOP_TEN": rd(S + "/merged/hand/top_ten.md", "*(not written yet)*").strip(),
        "FINAL_FETCH": rd(S + "/merged/hand/final_fetch.txt", "(to be filled in at the end)").strip(),
    }
    cm = canon_map()
    hand = lambda name: canon(fill(rd(f"{S}/merged/hand/{name}", f"*(section `{name}` not written yet)*\n"), vals), cm)
    mtx, con, con_other, docs = canon(mtx, cm), canon(con, cm), canon(con_other, cm), canon(docs, cm)
    vals["TOP_TEN"] = canon(vals["TOP_TEN"], cm)
    parts = []
    parts.append(hand("summary.md"))
    parts.append(f"""
## 2. Gap matrix — every row of `docs/FEATURE_TRACKER.md`

All {nrows} rows, in the tracker's order: the original 49 ideas first (sections 1–10), then the rows added since
(sections 11–17). **Claimed** is the tracker's own mark at the newest commit (✅ built and checked, 🟡 built in part or
not fully checked, 🔨 being built, ⏳ planned, ⛔ blocked — the tracker's legend). **Observed** is this review's verdict:
*works* (what the row claims was seen working), *partly* (a real gap between the claim and what was seen), *broken*,
*missing*, *not checkable* (nobody could check the main claim from where this review stood — see §9).
Result: works {mcounts['works']}, partly {mcounts['partly']}, broken {mcounts['broken']}, missing {mcounts['missing']}, not checkable {mcounts['not checkable']}
(of the original 49: works {m49['works']}, partly {m49['partly']}, broken {m49['broken']}, missing {m49['missing']}, not checkable {m49['not checkable']}).
The reviewers who checked a row are named in brackets; their complete lines (what was done at which widths and themes,
with the paths of the evidence) are in `reviewers/matrix/<reviewer>.jsonl`, and a longer form of this table in
`annex/GAP_MATRIX_FULL.md`.
{mtx}
## 3. Connection map — every route

How a reader reaches each page, what it links to, and the ends that are not connected. {ncon} rows — the
application's route patterns, with the not-found page; for {n_unc} of them the reviewers name at least one missing way in
or way on — some of them small, such as a page the search palette does not offer. By the stricter count of the
reviewer of connections, 34 patterns have an unconnected end and 14 cannot be reached from the home page by links.
"Smoke / flows" says whether the release's two automatic tests open the route at all. The complete lines of every reviewer are in `annex/CONNECTION_MAP_FULL.md` and
`reviewers/connections/`.

{con}
{con_other}

## 4. Defects, ranked by severity

{len(real)} findings after merging duplicates ({tot['critical']} critical, {tot['high']} high, {tot['medium']} medium, {tot['low']} low), plus {len(ideas)}
upgrade ideas, which are listed in `ROADMAP.md` and not here. Every finding is one line of `findings.jsonl` with its
steps, evidence, probable file and suggested fix; ids are stable (reviewer + number). Severity scale: **critical** —
the lock or privacy is breached, data is lost or corrupted, a whole section is unusable, or sacred text is shown
wrongly, attributed wrongly, or AI text is shown as a quotation; **high** — a claimed feature does not work, a main
flow is blocked, a page crashes, wrong numbers are shown; **medium** — works only partly, a notable usability or
accessibility failure, a broken link in a secondary place, a document that would mislead the next session; **low** —
polish, wording, small inconsistencies. Every critical and high finding was tried a second time by another reviewer
on the newest build; the result is the line "Second look". "Newest commit" says how the finding stands at
`1814c1f3c` (release 14).

{ctab}
{dfx}
## 5. Design rules R1–R12 and accessibility

### 5.1 Rules by area (each reviewer's verdict for the own area)

`pass` / `FAIL` / `partly` / `n.a.` as each area's reviewer judged it; the reasons, with evidence, are in each
reviewer's notes (`reviewers/notes/<reviewer>.md`, part b) and in the design findings of §4.

{grid}

### 5.2 Rules site-wide (the design-rule sweep, 95 addresses)

{site}

**The fifteen most frequent violations** (one pass by a builder would clear most of them):

{freq}

### 5.3 Accessibility by area

Numbers in brackets are findings of the accessibility sweep (`A9b-…`). Method and counts: `reviewers/notes/A9b.md`.
A screen reader was not used by any reviewer — that needs a person (§9).

{per_area}

**By WCAG guideline group:**

{wcag}

## 6. Speed per main route

{figs}

**Against the project's own claims** (tracker row 10.2, HANDOFF §9):

{means}

## 7. Lock and privacy verdict

{hand('lock.md')}

## 8. Documentation — where the documents say something that is not true

{hand('docs_intro.md')}
{docs}
## 9. What could not be checked, and the owner checks

{canon(rd(S + '/merged/not_checked.md', '*(not written yet)*').strip(), cm)}

## 10. Findings the builders fixed while the review ran

{nfixed} findings made at the reviewed commit were fixed by releases 11–14 and are not in the lists above.

{fixed}

{hand('method.md')}
""")
    report = assemble.scrub("\n".join(parts))
    size = len(report.encode("utf-8"))
    left = sorted(set(re.findall(r"\{\{[A-Z0-9_]+\}\}", report)))
    print(f"AUDIT_REPORT.md: {size:,} bytes · matrix rows {nrows} (condensed {nshort}) · routes {ncon} · findings {len(lines)} (defects {len(real)}, ideas {len(ideas)}) · unfilled {left}")
    if check:
        return
    os.makedirs(OUT + "/annex", exist_ok=True)
    w = lambda p, t: open(p, "w", encoding="utf-8").write(assemble.scrub(t))
    w(OUT + "/AUDIT_REPORT.md", report)
    w(OUT + "/annex/DEFECTS_MEDIUM.md", ann_m)
    w(OUT + "/annex/DEFECTS_LOW.md", ann_l)
    note = ("\nIds of findings that were merged into another finding are replaced by the id that was kept "
            "(`annex/MERGED_IDS.md`). The cells are the reviewers' own lines, written before the merge and the second look; "
            "where a line disagrees with `AUDIT_REPORT.md`, the report holds.\n")
    w(OUT + "/annex/GAP_MATRIX_FULL.md", "# Annex — gap matrix, longer form\n\nEvery tracker row with what each reviewer checked and found (cells cut at 700–900 characters; the complete lines are in `reviewers/matrix/`).\n" + note + canon(rd(S + "/merged/matrix.md"), cm))
    w(OUT + "/annex/CONNECTION_MAP_FULL.md", "# Annex — connection map, every reviewer's lines\n" + note + "One claim in these lines was withdrawn after a check of the code: the asker's name in the Question atlas *is* a link to the person page where the asker is identified (finding A10b-40, withdrawn).\n\n" + canon(rd(S + "/merged/connections.md"), cm))
    # every id that is not in findings.jsonl any more, and where it went
    dec = assemble.load_decisions()
    allf, _ = assemble.merge.all_findings()
    title = {f["id"]: f["title"] for f in allf}
    kept_ids = {o["id"] for o in lines}
    mi = ["# Annex — ids that are not in `findings.jsonl`\n",
          "A finding id named in a text of this folder and not found in `findings.jsonl` is in one of the three lists below.\n",
          "## Merged into another finding (the same fault reported twice)\n", "| Id | Kept as | Title of the merged finding |", "|---|---|---|"]
    for k in sorted(dec.get("merge", {}), key=lambda x: (re.sub(r"\d+$", "", x), int(re.search(r"(\d+)$", x).group(1)))):
        for x in dec["merge"][k]:
            mi.append(f"| {x} | {k} | {cell(title.get(x, ''), 160)} |")
    mi += ["\n## Fixed by the builders while the review ran (§10 of the report)\n", "| Id | Title |", "|---|---|"]
    for x in sorted(i for i in title if i not in kept_ids and i not in cm and i not in dec.get("drop", {})):
        mi.append(f"| {x} | {cell(title.get(x, ''), 180)} |")
    mi += ["\n## Withdrawn\n", "| Id | Title | Why |", "|---|---|---|"]
    for x, why in dec.get("drop", {}).items():
        mi.append(f"| {x} | {cell(title.get(x, ''), 160)} | {cell(why, 400)} |")
    w(OUT + "/annex/MERGED_IDS.md", "\n".join(mi) + "\n")
    for name in ("DEFECTS_MEDIUM.md", "DEFECTS_LOW.md", "GAP_MATRIX_FULL.md", "CONNECTION_MAP_FULL.md"):
        print(f"  annex/{name}: {os.path.getsize(OUT + '/annex/' + name):,} bytes")


if __name__ == "__main__":
    main()
