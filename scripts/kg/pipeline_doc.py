#!/usr/bin/env python3
"""pipeline_doc.py — regenerate docs/KG_PIPELINE.md from public/kg/build_report.json (numbers are never typed by hand).

    python3 scripts/kg/pipeline_doc.py [--out public/kg] [--doc docs/KG_PIPELINE.md]
"""
import argparse, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def nf(n):
    return "{:,}".format(int(n))


def mb(n):
    return "%.1f MB" % (n / 1e6)


def mib(n):
    return "%.1f MiB" % (n / 1048576.0)


def dir_size(p):
    t = d = n = 0
    for dp, _, fs in os.walk(p):
        for f in fs:
            s = os.path.getsize(os.path.join(dp, f))
            t += s
            d += (s + 4095) // 4096 * 4096
            n += 1
    return t, d, n


RAW_NOTES = {
    "sanskrit_terms": "glossary entries (`iast`, `english_gloss`, `related_concepts`; in verses mostly the word-for-word synonyms). `Concept.sanskrit` comes from the concept nodes' own `sanskrit_labels` instead",
    "source_structure_nodes": "work / chapter / verse / segment hierarchy nodes — already known from stage 3",
    "evidence_records": "short evidence phrases with pointers into the source text; a claim keeps only its `evidence_type` (`ev`)",
    "source_gap_report": "what the source lacked (no legacy transliteration, indistinct audio …)",
    "cross_segment_link_candidates": "proposed links from a lecture segment to another segment (`topic_continued_in` …)",
    "cross_letter_link_candidates": "proposed links from a letter to other letters (`refers_back_to` …)",
    "cross_chunk_link_candidates": "proposed links from a prose chunk to other chunks",
    "repair_log": "log of the post-processing repairs",
}
KIND_NAMES = (("v", "verses"), ("l", "lectures"), ("t", "letters"), ("b", "prose"))


def raw_census(w):
    """section printed from scripts/kg/raw_census.json (written by scripts/kg/raw_census.py); skipped when that file is absent"""
    p = os.path.join(ROOT, "scripts", "kg", "raw_census.json")
    try:
        C = json.load(open(p, encoding="utf-8"))
        L = C["lists"]
    except Exception:
        return
    tot = lambda v: sum(x[1] for x in v.values())
    main_ = [(k, v) for k, v in L.items() if tot(v) >= 100]
    rest = [(k, v) for k, v in L.items() if tot(v) < 100]
    w("### Raw data the digest does not carry")
    w("")
    w("The builder reads the families the contract has a field for (%s;" % ", ".join("`%s`" % f for f in C.get("families", [])))
    w("also %s). The raw files hold more." % ", ".join("`%s`" % f for f in C.get("read_directly", [])))
    w("`python3 scripts/kg/raw_census.py` measured it on `%s` (%s, %s files; `…_rejected_empty.json` left out): non-empty top-level lists that are **not** in the" % (C.get("src", "data/stage4"), C.get("measuredAt", "")[:10], nf(sum(C["files"].values()))))
    w("digest, as items (files).")
    w("")
    w("| raw list | " + " | ".join(n for _, n in KIND_NAMES) + " | what it is |")
    w("|---|" + "---:|" * len(KIND_NAMES) + "---|")
    for k, v in main_:
        w("| `%s` | %s | %s |" % (k, " | ".join(("%s (%s)" % (nf(v[kd][1]), nf(v[kd][0]))) if kd in v else "—" for kd, _ in KIND_NAMES), RAW_NOTES.get(k, "")))
    w("")
    if rest:
        cont = [k for k, _ in rest if any(k.startswith(m) or ("_" + m) in k for m, _ in main_)]
        other = [k for k, _ in rest if k not in cont]
        show = lambda ks: ", ".join("`%s`" % k.replace("`", "'") for k in ks[:5]) + (" …" if len(ks) > 5 else "")
        w("Besides these, %s other stray list names hold %s items in all: %s continuations of the lists above that a resumed run wrote" % (nf(len(rest)), nf(sum(tot(v) for _, v in rest)), nf(len(cont))))
        w("under another name (%s) and %s fields of a single node that ended up at the top level of a" % (show(cont), nf(len(other))))
        w("resumed file (%s). Pieces of a family the digest *does* carry are folded into it whatever the" % show(other))
        w("name puts first (`concept_nodes_supplement`, `additional_concept_nodes`, `_resume_relationship_records` …).")
        w("")
    B = C.get("blocks", {})
    nfiles = sum(C["files"].values())
    common = [k for k, v in B.items() if sum(v.values()) >= 0.3 * nfiles]
    if common:
        w("Per-file metadata and validation objects that are not read either: " + ", ".join("`%s`" % k for k in common) + ".")
        if "emergent_discoveries" in common:
            w("`emergent_discoveries` holds the extraction's own proposals for new domains, node types and relationship types.")
        w("")
    if "question_nodes" in C.get("families", []):
        w("The talks' `question_nodes` / `answer_nodes` (what the audience asked) are not in this table any more: they are carried as the")
        w("**asked** family, described above.")
        w("")


def pct(a, b):
    return "%.1f %%" % (100.0 * a / b) if b else "—"


def answer_overlap(out_dir):
    """how the answering claims of the asked items relate to the claims the talk's unit file shows for that segment:
    (claims in all, word for word in the unit file, there in a shorter cut, not there)"""
    units, tot, same, shorter = {}, 0, 0, 0
    adir = os.path.join(out_dir, "asked")
    try:
        names = sorted(f for f in os.listdir(adir) if f.endswith(".json") and f not in ("index.json", "all.json"))
    except OSError:
        return None
    for name in names:
        for it in json.load(open(os.path.join(adir, name), encoding="utf-8")):
            if not it["a"]:
                continue
            if it["talk"] not in units:
                try:
                    u = json.load(open(os.path.join(out_dir, "unit", "l", it["talk"] + ".json"), encoding="utf-8"))
                    units[it["talk"]] = {p["seg"]: [c["t"] for c in p["claims"]] for p in u["parts"]}
                except (OSError, ValueError):
                    units[it["talk"]] = {}
            shown = units[it["talk"]].get(it["seg"], [])
            for a in it["a"]:
                tot += 1
                if a in shown:
                    same += 1
                elif any(x.endswith("…") and a.startswith(x[:-1].rstrip()) for x in shown):
                    shorter += 1
    return tot, same, shorter, tot - same - shorter


def asked_texts(out_dir):
    """what the published items look like (measured on the shards), for the section 'What a page has to expect'"""
    import re
    from collections import Counter
    adir = os.path.join(out_dir, "asked")
    items = []
    try:
        for name in sorted(f for f in os.listdir(adir) if f.endswith(".json") and f not in ("index.json", "all.json")):
            items += json.load(open(os.path.join(adir, name), encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if not items:
        return None
    ql = sorted(len(it["q"]) for it in items)
    al = sorted(len(t) for it in items for t in it["a"])
    talks = {it["talk"] for it in items}
    return {
        "n": len(items), "q_median": ql[len(ql) // 2], "q_max": ql[-1], "q_short": sum(1 for x in ql if x <= 15),
        "no_qmark": sum(1 for it in items if not it["q"].rstrip(" )\"'’”]").endswith("?")),
        "end_note": sum(1 for it in items if re.search(r"\([^)]{6,}\)\s*$", it["q"])),
        "square": sum(1 for it in items if "[" in it["q"]),
        "devanagari": sum(1 for it in items if re.search("[\u0900-\u097f]", it["q"])),
        "a_count": sorted(Counter(len(it["a"]) for it in items).items()),
        "a_median": al[len(al) // 2] if al else 0, "a_cut": sum(1 for it in items for t in it["a"] if t.endswith("…")), "a_total": len(al),
        "who": len({it["who"] for it in items if it["who"]}), "slugs": len({it["whoSlug"] for it in items if it["whoSlug"]}),
        "who_top": Counter(it["who"] for it in items if it["who"] and not it["whoSlug"]).most_common(6),
        "titles": len({it["title"] for it in items}), "title_top": Counter(it["title"] for it in items).most_common(3),
        "no_place": sum(1 for it in items if it["place"] is None), "no_loc": sum(1 for it in items if it["loc"] is None),
        "talks": len(talks), "non_ascii": sum(1 for t in talks if not t.isascii()), "dots": sum(1 for t in talks if "." in t),
        "per_talk": Counter(it["talk"] for it in items).most_common(1)[0],
        "dp": sorted({it["talk"] for it in items if "dp" in it}), "dup": sorted({it["talk"] for it in items if "dupOf" in it}),
    }


def asked_section(w, R, out_dir):
    """the asked family: printed from build_report.json and asked/index.json"""
    A = R.get("asked")
    try:
        I = json.load(open(os.path.join(out_dir, "asked", "index.json"), encoding="utf-8"))
    except Exception:
        I = None
    if not A or not I:
        return
    n, caps, ask, una, ptr = A["published"], A["caps"], A["asker"], A["no_resolvable_answer"], A["pointers"]
    big = max(A["shards"], key=lambda x: x[2]) if A["shards"] else ["", 0, 0]
    w("## The questions people asked — `asked/`")
    w("")
    w("`asked/` holds the questions the audience put to Śrīla Prabhupāda in his talks and conversations: the raw family")
    w("`question_nodes`, which exists in the lecture files only (letters, verses and books have none), each question with the claims")
    w("its `answer_nodes` point to. It is not the *questions* catalogue: `catalog/questions` and `KgPart.questions` hold the questions")
    w("a passage *answers*, phrased by the extraction (`answers_questions`); `asked/` holds what somebody in the room actually asked.")
    w("")
    w("> Nothing in it is a quotation. `q` is the question **as the extraction worded it**: the speaker's own words in about half the")
    w("> cases, otherwise a tidied paraphrase, now and then with an editorial note in brackets (“(full text in turn T007)”). `a` holds")
    w("> machine-written claims about what was replied, not Śrīla Prabhupāda's words. A page shows both as study notes under")
    w("> `<KgNotice/>`, never in quotation marks, and links to the talk (`to.lecture(talk, seg)`), where the real exchange can be read.")
    w("")
    w("| file | content | size |")
    w("|---|---|---:|")
    w("| `asked/index.json` | `KgAskedIndex`: totals, counts per year / talk category / question type / domain tag, the shard list, the caps applied | %s bytes |" % nf(os.path.getsize(os.path.join(out_dir, "asked", "index.json"))))
    w("| `asked/{shard}.json` | `KgAskedItem[]`: the full items, %d files — one per year, a year above %s cut at talk boundaries into equal parts (`1975-1`, `1975-2` …) | %s in all; largest `%s.json` %s |" % (
        len(A["shards"]), mb(A.get("shard_target_bytes", 1400 * 1000)), mb(sum(x[2] for x in A["shards"])), big[0], mb(big[2])))
    w("| `asked/all.json` | `KgAskedAll`: one row per question for filtering in the browser — `[id, q, year, talk, shard, answered, cat, tags]` plus the two lookup lists the last two columns index into | %s |" % mb(A["all_bytes"]))
    w("")
    w("**%s questions** from %s talks are published; %s have an answer (%s), %s have none. No file carries a time stamp." % (nf(n), nf(A["talks"]), nf(A["answered"]), pct(A["answered"], n), nf(una["total"])))
    w("")
    w("### How an item is made")
    w("")
    w("1. **Question.** Every `question_nodes` entry with a text becomes an item: %s nodes read, %s without text dropped, %s exact" % (nf(A["question_nodes"]), nf(A["dropped"]["without_text"]), nf(A["dropped"]["exact_repeat_in_talk"])))
    w("   repeats dropped (rule 4). `q` is `question_text_or_pointer` with white space squeezed, cut at a word boundary beyond %s" % nf(caps["q"]))
    w("   characters (%s were that long). It is never rewritten. `type` is the node's `question_type` (%s)." % (nf(A["question_text_cut"]), ", ".join("`%s` %s" % (k, nf(v)) for k, v in I["byType"].items())))
    w("2. **Answer.** `answered_by_answer_ids` → `answer_nodes` → their `basis_claim_ids` → the claims' texts, in the extraction's order,")
    w("   repeated claims dropped. A claim text is prepared as everywhere in the digest: white space squeezed, cut at a word boundary")
    w("   beyond %s characters (the richest form `KgPart.claims[].t` can take). At most %s" % (nf(caps["aLen"]), caps["a"]))
    w("   claims are kept; `more` says how many were left out (%s items have it). An answer that names the question in" % nf(A["answers_capped"]))
    w("   `answers_question_ids` counts too when the forward pointer is missing (%s questions are answered only that way). Node ids are" % nf(ptr["answer_by_reverse_pointer_only"]))
    w("   compared without the `LECTURE_` prefix that some files put on some of their ids, and a pointer is followed inside its own")
    w("   segment file first. Pointers that lead nowhere: %s answer ids, %s claim ids." % (nf(ptr["answer_pointer_unresolved"]), nf(ptr["claim_pointer_unresolved"])))
    w("   **No resolvable answer: %s (%s)** — %s have no answer pointer at all, %s point to an answer node that is not in the talk's" % (nf(una["total"]), pct(una["total"], n), nf(una["no_pointer"]), nf(una["answer_node_missing"])))
    w("   files, %s have an answer node without a usable claim (typically a one-word reply). %s of them name a *cross-segment" % (nf(una["answer_without_claims"]), nf(una["of_which_with_cross_segment_candidates"])))
    w("   candidate*, a later segment where the answer may continue; that is a segment, not a claim, and is not followed.")
    w("3. **Who asked.** The node's `asked_by_turn_id` is looked up in the stage-3 transcript of the talk (`speaker_turns` of that")
    w("   segment). The node's own `narrator_or_speaker` is not used: where present it is a back-filled “Prabhupāda”. `who` is the")
    w("   speaker label of that turn when the turn is spoken by someone other than Śrīla Prabhupāda and the label is either a person who")
    w("   speaks in that talk (`LectureStub.sp` → `whoSlug`; this rule reproduces `whoSlug` of `index/qa` exactly) or an unnamed-speaker")
    w("   label such as “Devotee”, “Guest (2)”, “Indian man” (a label made only of the words `index/qa` uses for unnamed speakers).")
    w("   Result: **%s questions carry a label (%s), %s of them a person page.** In %s the pointed turn holds the question" % (nf(ask["named"]), pct(ask["named"], n), nf(ask["with_person_page"]), nf(ask["turn_text_verbatim"])))
    w("   word for word; in %s it does not (the extraction paraphrased); in %s the wording stood in exactly one *other* turn of" % (nf(ask["turn_text_paraphrased"]), nf(ask["turn_corrected_by_text"])))
    w("   another speaker in that segment and that turn was taken instead. `who` is empty when the turn is not in the transcript (%s:" % nf(ask["turn_not_in_transcript"]))
    w("   the transcript is not split by speaker there and the extraction numbered the exchange itself), when")
    w("   the id cannot be read (%s, e.g. `…_S09_QT001`; %s without any id), when the turn is one of Śrīla Prabhupāda's (%s: unsplit" % (nf(ask["turn_id_unparsable"]), nf(ask["no_turn_id"]), nf(ask["turn_is_lecturer"])))
    w("   dialogue inside his turn, and a few questions he himself put to his listeners, which the extraction filed here as well), or")
    w("   when the label is not usable (%s: a sentence opening that the transcript parser took for a speaker, “Just like the cat”)." % nf(ask["speaker_label_not_usable"]))
    un = A.get("unnamed_by_year") or {}
    early = [y for y in I["byYear"] if un.get(y, 0) * 2 > I["byYear"][y]]
    if early:
        w("   The gaps are concentrated in the early talks: in %s more than half of the questions have no label (%s of the %s" % (
            ", ".join(early), nf(sum(un[y] for y in early)), nf(n - ask["named"])))
        w("   without one); in the other years %s have none." % pct(sum(v for y, v in un.items() if y not in early), sum(v for y, v in I["byYear"].items() if y not in early)))
    w("4. **Repeats.** Only exact repeats inside one talk are removed: the same wording on the same asking turn is one node written")
    w("   twice, and the copy with more answering claims is kept (%s dropped). The same question asked again later in the talk, or in" % nf(A["dropped"]["exact_repeat_in_talk"]))
    w("   another talk, stays. %s questions sit in talks that are a second recording of the same event (`dupOf`); they exist twice." % nf(A["in_duplicate_recordings"]))
    w("5. **Concepts** (≤ %s): the concepts the answering claims define (`defined_by_claim_ids`), then those found in the passages the" % caps["concepts"])
    w("   claims rest on (`basis_chunk_ids` ↔ `source_occurrence_refs`), then the concepts of that part of the talk whose label occurs")
    w("   in the question or the answer. Only ids with a row in `concepts/search.json` are kept, so every chip resolves. Nothing looser")
    w("   is added: %s questions (%s) have no concept." % (nf(A["without_concepts"]), pct(A["without_concepts"], n)))
    w("   **Tags** (≤ %s): the normalised domain tags of the answering claims, most frequent first; when there is no answer, or its" % caps["tags"])
    w("   claims carry no known tag, the first two tags of that part of the talk (%s questions); %s have none." % (nf(A["tags_from_part"]), nf(A["without_tags"])))
    w("6. **Talk.** `talk` is the stage-3 lecture id, `seg` the segment number; `title`, `d` / `dp`, `y`, `loc`, `place`, `cat` and `dupOf`")
    w("   are copied from `index/lectures.json`. Without a date: %s; with a partial date only: %s; talk not in the index: %s." % (nf(A["no_date"]), nf(A["partial_date"]), nf(A["talk_not_in_index"])))
    w("7. **`review`** is true when the extraction set `senior_review_required` on the question or on one of its answering claims (%s" % nf(A["flagged_for_review"]))
    w("   questions, %s)." % pct(A["flagged_for_review"], n))
    w("8. **`id`** = `{talk}_S{seg}_Q{n}`, segment and `n` padded to two digits, `n` being the position of the node in that segment")
    w("   file's question list (dropped nodes keep their number, so ids do not shift).")
    w("")
    w("Items are ordered by date, talk, segment and position, and `all.json` lists them in the same order. The family lives on its own")
    w("allowance (see the size budget): if it ever outgrew it, the answers would be cut to fewer and shorter claims level by level")
    w("(%s claims × characters; this build: level %s) — `index.json.caps` always states what was applied." % (" → ".join("%s × %s" % (a_, l_) for a_, l_ in A.get("levels", [])), A["level"]))
    w("")
    X = asked_texts(out_dir)
    if X:
        w("### What a page has to expect")
        w("")
        w("Measured on the published items:")
        w("")
        w("- **`q`** is %s characters long at the median, %s at most. %s (%s) do not end with a question mark: the extraction often" % (X["q_median"], X["q_max"], nf(X["no_qmark"]), pct(X["no_qmark"], X["n"])))
        w("  describes the question (“Objection that …”, “Confusion about …”) instead of repeating it. %s (%s) end with an editorial" % (nf(X["end_note"]), pct(X["end_note"], X["n"])))
        w("  note in round brackets (“(topic inferred: …)”, “(objection)”), %s hold a note in square brackets (“[Hindi]”," % nf(X["square"]))
        w("  “[indistinct]”). %s are in Devanagari (Hindi questions; a few Indian talks hold an exchange twice, once in Hindi and once" % nf(X["devanagari"]))
        w("  in the translated part of the transcript, both kept). %s are 15 characters or shorter (“What?”, “Mukti?”)." % nf(X["q_short"]))
        w("- **`a`**: claims per item — %s. A claim is %s characters at the median; %s of %s" % (", ".join("%s: %s" % (k, nf(v)) for k, v in X["a_count"]), X["a_median"], nf(X["a_cut"]), nf(X["a_total"])))
        w("  end with “…” because they were cut.")
        w("- **`who`**: %s distinct labels, %s distinct people with a page. The commonest labels without a page: %s." % (nf(X["who"]), nf(X["slugs"]), ", ".join("“%s” (%s)" % (k, nf(v)) for k, v in X["who_top"])))
        w("  Numbered labels (“Guest (2)”) are numbered per talk, as in the transcript.")
        w("- **`title`**: %s distinct titles, and the commonest are generic — %s —" % (nf(X["titles"]), ", ".join("“%s” (%s)" % (k, nf(v)) for k, v in X["title_top"])))
        w("  so a title needs the date and the place beside it. `loc` / `place` are null for %s / %s questions." % (nf(X["no_loc"]), nf(X["no_place"])))
        w("- **ids**: %s of the %s talks have an id with diacritics and %s one with dots (`760706_RC1_WASHINGTON_D.C.`); `id` inherits both, so" % (nf(X["non_ascii"]), nf(X["talks"]), nf(X["dots"])))
        w("  encode it in a URL. The talk with the most questions is `%s` (%s)." % (X["per_talk"][0], nf(X["per_talk"][1])))
        if X["dp"]:
            w("- Partial date only (`d` null, `dp` set, `y` known): %s." % ", ".join("`%s`" % t for t in X["dp"]))
        if X["dup"]:
            w("- Second recordings (`dupOf` set, their questions exist twice): %s." % ", ".join("`%s`" % t for t in X["dup"]))
        w("- A cut inside a year falls between two talks, and two talks of one day can end up on either side of it: `shards[].to` of")
        w("  one file can equal `shards[].from` of the next.")
        w("")
    w("| year | questions | with an answer | files |")
    w("|---|---:|---:|---|")
    for y, c in I["byYear"].items():
        w("| %s | %s | %s | %s |" % (y, nf(c), nf(I["answeredByYear"].get(y, 0)), ", ".join("`%s.json` (%s, %s)" % (x[0], nf(x[1]), mb(x[2])) for x in A["shards"] if x[0].split("-")[0] == y)))
    w("")
    w("By talk category: " + ", ".join("%s %s" % (k, nf(v)) for k, v in I["byCat"].items()) + ".")
    w("")


def timeline_section(w, R, out_dir):
    """timeline.json: printed from build_report.json and the file itself"""
    T = R.get("timeline")
    try:
        J = json.load(open(os.path.join(out_dir, "timeline.json"), encoding="utf-8"))
    except Exception:
        J = None
    if not T or not J or not J.get("years"):
        return
    lo, dt, ys = T["left_out"], T["dated"], J["years"]
    w("## Knowledge over time — `timeline.json`")
    w("")
    w("One file (`KgTimeline`, %s) with mentions per year in the **dated** sources — talks (`l`) and letters (`t`) — for the %s" % (mb(T["bytes"]), nf(T["concepts"])))
    w("concepts most mentioned there and for all %s domains. Verses and book chapters carry no date and are not on the time axis; the" % nf(T["domains"]))
    w("file says so itself (`note`, `leftOut`). It carries no time stamp.")
    w("")
    w("- `years`: every year from %s to %s without gaps (%s entries); all series are arrays aligned with it. Talks begin in %s; before" % (ys[0], ys[-1], len(ys), next((y for y, v in zip(ys, J["units"]["l"]) if v), ys[0])))
    w("  that the axis holds a few early letters. Year = the year of the date in `index/lectures.json` / `letters.json`, else the year")
    w("  of a partial date (`dp`). The same definition now feeds `Concept.byYear` and `DomainDetail.byYear`, so for every concept and")
    w("  domain `l[i] + t[i]` equals its `byYear` entry (`validate_kg.py` checks it).")
    w("- `units`, `parts`, `mentions` (each `{l, t}`): dated talks / letters per year, their parts (talk segments; a letter is one part)")
    w("  and the concept mentions in them, all concepts — the denominators for normalising. A concept counts once per part, so")
    w("  `concept.l[i] / parts.l[i]` is the share of that year's talk segments that mention it.")
    w("  Dated: %s talks (%s segments, %s mentions) and %s letters (%s mentions)." % (nf(dt["l"]["units"]), nf(dt["l"]["parts"]), nf(dt["l"]["mentions"]), nf(dt["t"]["units"]), nf(dt["t"]["mentions"])))
    w("- `concepts`: the %s concepts with the most mentions in dated sources, most first (the last one has %s), each with `id`, `label`," % (nf(T["concepts"]), nf(T["least_dated_mentions"])))
    w("  `type`, `n` (dated mentions = the sum of its two series), `all` (mentions everywhere, as in `concepts/top.json`) and the series")
    w("  `l` and `t`. Label and type are the ones of `concepts/top.json`, so the page needs no second request.")
    w("- `domains`: the %s domains in `manifest.domains` order; the series count the parts tagged with the domain; `n` = dated parts," % nf(T["domains"]))
    w("  `all` = `manifest.domains[].n`.")
    w("- `leftOut`: what is not on the axis — %s verses (%s mentions) and %s book chapters (%s parts, %s mentions), which have no date" % (nf(lo["v"]["units"]), nf(lo["v"]["mentions"]), nf(lo["b"]["units"]), nf(lo["b"]["parts"]), nf(lo["b"]["mentions"])))
    w("  by nature, and the units without a known year: %s talks, %s letters (%s mentions)." % (nf(lo["l"]["units"]), nf(lo["t"]["units"]), nf(lo["t"]["mentions"])))
    w("")
    empty = [str(y) for i, y in enumerate(ys) if not (J["units"]["l"][i] or J["units"]["t"][i])]
    if empty:
        w("The table lists the years that have a dated unit; %s have none and are zeros in every series." % ", ".join(empty))
        w("")
    w("| year | talks | segments | letters | concept mentions (talks) | concept mentions (letters) |")
    w("|---|---:|---:|---:|---:|---:|")
    for i, y in enumerate(ys):
        if J["units"]["l"][i] or J["units"]["t"][i]:
            w("| %s | %s | %s | %s | %s | %s |" % (y, nf(J["units"]["l"][i]), nf(J["parts"]["l"][i]), nf(J["units"]["t"][i]), nf(J["mentions"]["l"][i]), nf(J["mentions"]["t"][i])))
    w("")
    w("Most mentioned in dated sources: " + ", ".join("%s (%s)" % (c["label"], nf(c["n"])) for c in J["concepts"][:12]) + ".")
    w("")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "kg"))
    ap.add_argument("--doc", default=os.path.join(ROOT, "docs", "KG_PIPELINE.md"))
    a = ap.parse_args()
    R = json.load(open(os.path.join(a.out, "build_report.json"), encoding="utf-8"))
    M = json.load(open(os.path.join(a.out, "manifest.json"), encoding="utf-8"))
    RV = json.load(open(os.path.join(a.out, "review.json"), encoding="utf-8"))
    o = []
    w = o.append
    u, c, cs, cat = R["units"], R["counts"], R["concept_shards"], R["catalogs"]
    out = R["output"]
    w("# Knowledge layer pipeline — stage 4 → `public/kg/`")
    w("")
    w("> **Everything under `public/kg/` is machine-extracted and pending review by senior devotees.** It is a study aid derived")
    w("> from the stage-4 knowledge-graph extractions; it is never a quotation of Śrīla Prabhupāda. Every screen that shows it")
    w("> carries `<KgNotice/>` and links back to the source text. Standing notice (also in `manifest.json`): *%s*" % M["notice"])
    w("")
    w("Generated %s by `scripts/build_kg.py` from `%s@%s:%s`. This document is regenerated from `public/kg/build_report.json` by" % (R["generatedAt"], M["source"]["repo"], M["source"]["commit"], M["source"]["path"]))
    w("`python3 scripts/kg/pipeline_doc.py` — the numbers below are the numbers of the build that is on disk.")
    w("")
    w("## Run")
    w("")
    w("```bash")
    w("python3 scripts/build_all.py --only kg      # what the pipeline runs: the builder below with the repository's paths; the run is recorded in public/index/build_state.json")
    w("python3 scripts/build_kg.py                 # the same build by hand: data/stage4 -> public/kg (pure stdlib, 4 worker processes)")
    w("python3 scripts/build_kg.py --limit 200     # quick test: 200 units per kind, evenly spread")
    w("python3 scripts/build_kg.py --src DIR --out DIR --index DIR --corpus DIR --overrides DIR --jobs 4 [--allow FAMILY=MiB] --budget-mode disk|bytes")
    w("python3 scripts/kg/validate_kg.py [--full]  # contract + link-integrity check, exit 1 on any error")
    w("python3 scripts/kg/raw_census.py            # optional, ~1 min: what the raw files hold that the digest leaves out -> scripts/kg/raw_census.json")
    w("python3 scripts/kg/pipeline_doc.py          # rewrite this file from the build report")
    w("```")
    w("")
    rt = R["runtime_seconds"]
    w("Runtime of this build: **%s s wall-clock** in total (map phase %s s, the rest is aggregation, layout and writing) with %s worker" % (rt["total"], rt["map"], rt.get("jobs", 4)))
    if "cpu_workers" in rt:
        w("processes, at a 1-minute load average of %s on the 4 shared cores. The build used **%s s of CPU in the workers and %s s in the" % (rt["load_avg_1m"], rt["cpu_workers"], rt["cpu_parent"]))
        w("parent**. Wall-clock time depends almost entirely on how busy the machine is. Earlier full runs of the same data, for")
        w("reference (measured before the asked family was added, which costs a few seconds more): about one minute on a quiet machine")
        w("(61 s at load ≈ 3), 131 s at load ≈ 16, and 1,195 s (map phase 1,035 s) while ~20 other builders kept the load average near 60.")
    else:
        w("processes on the shared 4-core machine.")
    pk = rt.get("peak_rss_mib")
    if pk:
        w("Peak memory of this build: **%s MiB** resident in the aggregating parent (concept mentions, co-occurrence pairs, catalogue" % nf(pk["parent"]))
        w("candidates) and %s MiB in the largest worker. A worker holds one raw file at a time, reduces it to a compact" % nf(pk["largest_worker"]))
    else:
        w("Peak memory: the aggregating parent of a measured full run reached 949 MiB resident (concept mentions, co-occurrence pairs,")
        w("catalogue candidates). A worker holds one raw file at a time, reduces it to a compact")
    w("part, writes the unit file itself and returns only small tuples; the parent absorbs the results in task order (single-mention")
    w("concepts stay a compact tuple, catalogue candidates are pruned on the fly). For a talk with audience questions the worker also")
    w("reads the talk's stage-3 transcript once, to name who asked.")
    w("")
    w("The build is written beside the output (`public/kg.tmp/`) and swapped in only when it is complete and within the total")
    w("allowance: a run that fails, is interrupted or is over the allowance leaves the digest that was there untouched (and the")
    w("half-written folder for inspection). Files in `public/kg/` that the script does not write are carried over by the swap.")
    w("")
    w("**The build is reproducible.** Two runs on the same input write byte-identical files, time stamps included: the report")
    w("keeps a `fingerprint` (SHA-256 over every file written and the report, without the time of the run), and when a run's")
    w("fingerprint equals the previous build's, that build's `generatedAt` (in `manifest.json`, `SOURCE.json` and the report) and its")
    w("runtime block are kept, and the new timings go to the console only — so a rebuild from unchanged sources does not move the")
    w("release's data pin. `asked/**` and `timeline.json` carry no time stamp at all. Three things make it so: units are")
    w("processed in a fixed total order and their results absorbed in that order (`Pool.imap`, not `imap_unordered`), so every tie")
    w("in a ranking falls the same way; the result does not vary with Python's string-hash seed (random in every run that was")
    w("compared); and the size accounting models")
    w("directory blocks instead of measuring them (a directory's real size depends on the order in which the parallel workers")
    w("happened to create its files, and it used to shift the catalogue budget by a few KB). A scheduled re-run on unchanged data")
    w("therefore changes no file. Checked by building twice into the same folder with different string-hash seeds and comparing")
    w("every file (`diff -r`: byte-identical, report included); `python3 scripts/build_all.py --verify --only kg` checks it too.")
    w("")
    w("## What is read")
    w("")
    try:
        S4 = json.load(open(os.path.join(ROOT, "data", "SOURCE_stage4.json"), encoding="utf-8"))
        s4 = "%.2f GB in %s files at this commit" % (S4["bytes"] / 1e9, nf(S4["files"])) if S4.get("commit") == M["source"]["commit"] else "about 6 GB"
    except (OSError, ValueError, KeyError, TypeError):
        s4 = "about 6 GB"
    w("`data/stage4/` of the POC repo (read-only, %s; mirrored in this repo at `data/stage4/`, which is the default `--src`; if that" % s4)
    w("folder is missing the script stops and asks for `--src`). One task per **unit**:")
    w("")
    w("| folder | file pattern | unit | units | ")
    w("|---|---|---|---:|")
    w("| `kg_extracted_v8` | `{VERSE_ID}_kg_v8_claude.json` | verse file (`v`) | %s |" % nf(u["v"]))
    w("| `kg_extracted_v9_lectures` | `{LECTURE_ID}_S{NN}_kg_v9_claude.json` | lecture (`l`), parts = segments | %s |" % nf(u["l"]))
    w("| `kg_extracted_v10_letters` | `{LETTER_ID}_kg_v10_claude.json` | letter (`t`) | %s |" % nf(u["t"]))
    w("| `kg_extracted_v10_prose` | `{STEM}_IC_{NNN}_kg_v10_claude.json` | prose chapter (`b`), parts = chunks | %s |" % nf(u["b"]))
    w("")
    w("%s files in %s units were queued; **%s parts** (files) were reduced. `_quarantine/` is ignored, and so are files named" % (nf(R["input"]["files"]), nf(R["input"]["units"]), nf(R["parts"])))
    w("`…_rejected_empty.json` (the source's own mark for an extraction it set aside; that is why this count can be lower than the mirror's).")
    w("Also read: `public/index/lectures.json` (lecture ids, dates and partial dates, collection; for the asked family also title,")
    w("location, place, category, `dupOf` and the speakers `sp`), `letters.json` (dates), `books.json` (chapter stems → book code),")
    w("`verses/ch/*.json` (range labels) and the verse file names of the mirror `public/corpus/stage3/verses/**` (canonical ids). When")
    w("an index file is missing the script falls back to the mirror's file names. The asked family reads three more things:")
    w("`people.json` + `people/{slug}.json` (names and aliases of the people who speak in talks), `qa/*.json` (only for the words that")
    w("make up unnamed-speaker labels) and, for each talk that has audience questions, the talk's stage-3 transcript")
    w("`public/corpus/stage3/lectures/{COL}_v2/{id}.json` (the `speaker_turns` of its segments).")
    w("**The digest therefore depends on the stage-3 index as well as on stage 4**: after `build_index.py` changes titles, places,")
    w("people or speakers, the asked items carry the old ones until this builder runs again (`scripts/build_all.py` re-makes the digest when the")
    w("stage-4 mirror, the stage-3 mirror or the reviewed lists of `build_kg.py` and `build_index.py` change, after the index).")
    cov = []
    for name, kind, label in (("lectures", "l", "lectures"), ("letters", "t", "letters")):
        try:
            rows_ = json.load(open(os.path.join(ROOT, "public", "index", name + ".json"), encoding="utf-8"))
            s3 = {r["id"] for r in rows_ if isinstance(r, dict) and r.get("id")}
            kg = {f[:-5] for f in os.listdir(os.path.join(a.out, "unit", kind)) if f.endswith(".json")}
            if s3:
                miss = sorted(s3 - kg)
                cov.append("%s of the %s stage-3 %s (%s without, e.g. `%s`)" % (nf(len(s3 & kg)), nf(len(s3)), label, nf(len(miss)), miss[0]) if miss else "all %s stage-3 %s" % (nf(len(s3)), label))
        except Exception:
            pass
    if cov:
        w("")
        w("**Coverage**: stage 4 holds extractions for all %s verse files and all %s prose chapters, and for %s." % (nf(u["v"]), nf(u["b"]), " and ".join(cov)))
        w("A unit without stage-4 files has no `unit/{kind}/{id}.json` — `useKgUnit` gets a 404 there, which the UI has to treat as “no")
        w("digest for this text”, not as an error. No stage-4 unit is missing from the stage-3 index.")
    w("")
    w("## What is produced")
    w("")
    w("Contract: `src/lib/kg.ts` (paths, field names, `conceptShard`). All JSON is compact UTF-8.")
    w("")
    w("| family | files | size | on disk (4 KB blocks) | content |")
    w("|---|---:|---:|---:|---|")
    rows = [("unit/v", "one per verse file, 1 part, `seg: null`"), ("unit/l", "one per lecture, parts = segments in order, `seg` = segment number"),
            ("unit/t", "one per letter, 1 part, `seg: null`"), ("unit/b", "one per prose chapter stem, parts = chunks in order, `seg` = chunk number"),
            ("concepts/shard", "full `Concept` records (≥ 2 mentions), `{id: Concept}` per two-letter shard"), ("concepts", None),
            ("catalog/analogies", None), ("catalog/refuted", None), ("catalog/chains", None), ("catalog/instructions", None), ("catalog/stories", None), ("catalog/questions", None),
            ("domains", "`DomainDetail` per normalised domain tag")]
    for rel, desc in rows:
        p = os.path.join(a.out, rel)
        if rel == "concepts":
            t = d = n = 0
            for f in ("search.json", "top.json", "links.json"):
                s = os.path.getsize(os.path.join(p, f))
                t += s
                d += (s + 4095) // 4096 * 4096
                n += 1
            desc = "`search.json` (%s rows, ≥ 3 mentions), `top.json` (%s concepts with x/y layout), `links.json` (%s links)" % (nf(R["concepts"]["searchable(n>=3)"]), nf(R["concepts"]["top"]), nf(R["concepts"]["links"]))
        else:
            t, d, n = dir_size(p)
        if rel.startswith("catalog/"):
            k = rel.split("/")[1]
            desc = "%s items in %s domain shards (+ `index.json`); %s extracted in the corpus" % (nf(cat[k]["items"]), cat[k]["shards"], nf(cat[k]["unique"] if k == "questions" else cat[k]["extracted"]))
        w("| `%s/` | %s | %s | %s | %s |" % (rel, nf(n), mib(t), mib(d), desc))
    if R.get("asked") and os.path.isdir(os.path.join(a.out, "asked")):
        t, d, n = dir_size(os.path.join(a.out, "asked"))
        w("| `asked/` | %s | %s | %s | the audience's questions in the talks: `index.json`, %s shards by year, `all.json` (%s questions) — see below |" % (nf(n), mib(t), mib(d), len(R["asked"]["shards"]), nf(R["asked"]["published"])))
    if R.get("timeline") and os.path.isfile(os.path.join(a.out, "timeline.json")):
        t = os.path.getsize(os.path.join(a.out, "timeline.json"))
        w("| `timeline.json` | 1 | %s | %s | mentions per year for %s concepts and %s domains, talks / letters — see below |" % (mib(t), mib((t + 4095) // 4096 * 4096), nf(R["timeline"]["concepts"]), nf(R["timeline"]["domains"])))
    w("| `manifest.json`, `review.json`, `SOURCE.json`, `build_report.json` | 4 | small | small | totals, domains, review/pipeline health, provenance, this report's data |")
    w("| **total** | **%s** | **%s** (= %s) | **%s** | |" % (nf(out["files"]), mib(out["bytes"]), mb(out["bytes"]), mib(out["disk_bytes"])))
    w("")
    w("(1 MiB = 1,048,576 bytes — the unit of `du -sh` and `ls -lh`; “on disk” is what `du -sh public/kg` reports.)")
    w("")
    w("Largest files: " + ", ".join("`%s` %s" % (f, mb(s)) for f, s in out["largest"][:6]) + ". Files over 5 MB: **%d**." % len(out["over_5MB"]))
    w("")
    w("Totals extracted (`manifest.counts`): %s distinct concepts in %s mentions, %s claims, %s questions, %s analogies, %s refuted views," % (nf(c["concepts"]), nf(c["conceptMentions"]), nf(c["claims"]), nf(c["questions"]), nf(c["analogies"]), nf(c["refuted"])))
    w("%s process chains, %s instructions, %s stories/events, %s scriptural citations." % (nf(c["chains"]), nf(c["instructions"]), nf(c["stories"]), nf(c["citations"])))
    w("")
    w("## Size budget and how it is enforced")
    w("")
    b = R["budget"]
    if "allowances" in b:
        al, us = b["allowances"], b.get("used", {})
        names = {"unit_v": "unit files of the verses", "unit_l": "unit files of the talks", "unit_t": "unit files of the letters",
                 "unit_b": "unit files of the book chapters", "concepts": "concept records, search, top, links, redirects",
                 "catalog": "the six catalogues", "extra": "`asked/` and `timeline.json`", "rest": "domains, manifest, review files, report"}
        w("Every family of files has an **allowance of its own** (`ALLOW_MB` in `scripts/build_kg.py`; MiB as `du -sh` counts them). The")
        w("unit files of a collection are sized by that collection's own rule (blocks per file, bytes per part), never by what the other")
        w("families leave over, so a new collection brings its own rule and allowance and takes nothing from the others. The folder may")
        w("take the sum: **%s**. This build uses **%s**." % (mib(b["total_allowed"]), mib(b.get("total_used", out["disk_bytes"]))))
        w("A run that needs more than the sum does not replace the digest: it stops with an error and leaves `public/kg/` as it was —")
        w("the limit is then a decision to review (raise the allowance of the family that grew, or lower its rule).")
        w("")
        w("| family | allowance | used |")
        w("|---|---:|---:|")
        for k in al:
            w("| %s | %s | %s |" % (names.get(k, k), mib(al[k]), mib(us[k]) if k in us else "—"))
        w("")
        ur = b.get("unit_rules", {})
        w("Unit rules of this build: a verse or letter file takes as many 4 KB blocks as its part needs whole, up to %s; a talk segment" % (
            ", ".join("%s %s" % (k, v) for k, v in sorted(ur.get("blocks_per_file", {}).items())) or "—"))
        w("gets %s bytes, a book-chapter chunk %s. The build is written beside the output (`public/kg.tmp/`) and swapped in at the end." % (
            nf(ur.get("bytes_per_part", {}).get("l", 0)), nf(ur.get("bytes_per_part", {}).get("b", 0))))
        w("")
        cu, lo = R.get("claims_in_unit_files") or {}, R.get("left_out_of_unit_files") or {}
        if cu:
            kn = {"v": "verses", "l": "talk segments", "t": "letters", "b": "book chapters"}
            w("**What a reader does not see at these allowances.** A unit file shows the strongest items of each list and says how many it")
            w("leaves out (`more` on the part — the page says \"3 of 9 shown\"). Statements shown of those extracted: " + "; ".join(
                "%s %s of %s (%.0f %%)" % (kn[k], nf(cu[k]["shown"]), nf(cu[k]["extracted"]), 100.0 * cu[k]["shown"] / max(1, cu[k]["extracted"]))
                for k in ("v", "l", "t", "b") if k in cu) + ".")
            if lo:
                w("Left out of the unit files in all (every collection): " + ", ".join("%s %s" % (nf(sum(lo[k].get(f_, 0) for k in lo)), f_) for f_ in
                  ("summary", "concepts", "claims", "instr", "chains", "analogies", "refuted", "stories", "cites", "questions")) + ".")
            w("")
        w("The allowances are counted in mode `%s`. `disk` counts what `du -sh public/kg` shows: every file" % b["mode"])
    elif "total_budget_bytes" in b:
        w("The folder may take **%s** as `du -sh public/kg` prints it. That is two budgets: **%s for the core families** (`--budget-mb`:" % (mib(b["total_budget_bytes"]), mib(b["budget_bytes"])))
        w("units, concepts, catalogues, domains and the small top-level files — everything described in steps 1–4) and an **allowance of")
        w("%s** (`--extra-mb`) for the two families added later, `asked/` and `timeline.json`. They are kept apart on purpose: the core" % mib(b["extra_budget_bytes"]))
        w("is fitted to its own budget exactly as before, so adding or growing the new families cannot push an item out of a catalogue.")
        w("This build uses %s of the core budget and %s of the allowance: **%s in all, %s below the limit.**" % (
            mib(out.get("core_disk_bytes", 0)), mib(out.get("extra_disk_bytes", 0)), mib(out["disk_bytes"]), mib(b["total_budget_bytes"] - out["disk_bytes"])))
        w("(Raising `--budget-mb` would hand that room to the catalogues.)")
        w("")
        w("The budget is counted in mode `%s`. `disk` counts what `du -sh public/kg` shows: every file" % b["mode"])
    else:
        w("Hard budget: **%s** for the whole folder, counted in mode `%s`. `disk` counts what `du -sh public/kg` shows: every file" % (mib(b["budget_bytes"]), b["mode"]))
    w("occupies whole 4 KB blocks, and ~31,000 small unit files make that ~%s more than the plain sum of bytes. `--budget-mode bytes`" % mib(out["disk_bytes"] - out["bytes"]))
    w("counts the sum of file sizes instead (the deploy payload) and leaves that much more room for concept records and catalogues.")
    w("(In `disk` mode directories are counted by a model, about 0.1 MiB above what `du` really reports — on the safe side.)")
    w("No file may exceed 5 MB (the largest is %s)." % mb(out["largest"][0][1]))
    w("")
    w("1. **Unit files** are written first. A verse or letter file is fitted into one 4 KB block (≤ 4,000 bytes): the part is")
    w("   serialised at successive trimming levels (19 of them) and the richest level that fits wins. Level 0 = up to 8 summaries × 240")
    w("   chars, 14 concepts, 10 claims × 260 chars, 6 instructions, 4 chains, 4 analogies, 4 refuted views, 4 stories, 8 citations,")
    w("   8 questions, 6 flags; levels 1–11 shorten every list and text a little; levels 12–18 (small budgets) drop whole families")
    w("   instead of cutting texts down to fragments (first chains, then story texts, analogy texts, instructions, stories, refuted")
    w("   views), keep whole chain-step labels, and give a refuted view its label, holder and reply rather than a truncated summary.")
    w("   Lecture segments get %s bytes per part, prose chunks %s." % tuple(nf(b.get("unit_rules", {}).get("bytes_per_part", {}).get(k, d_)) for k, d_ in (("l", 2300), ("b", 3900))))
    w("   Inside a list the items are ordered by confidence (concepts: by centrality), so trimming drops the weakest first.")
    w("   Every field of `KgPart` is always present (empty array / string), so the UI needs no null checks.")
    w("2. **Concept records** get 60 % of what is left (clamped to 18–40 MiB). Caps on `claims` / `sources` / `related` / `desc` /")
    w("   `aliases` depend on how often a concept is mentioned. A global tightening level moves every tier linearly from its *rich* caps")
    w("   (level 0) to its *lean* caps (level %s; concepts with ≥ 200 mentions always keep the full contract maxima) and, only if that is still" % cs.get("lean_at", 12))
    w("   too much, on to a floor (level %s); the smallest level whose shards fit the budget is used (this build: **level %s**; budget %s," % (cs.get("floor_at", 18), cs["tight_level"], mb(cs["budget_bytes"])))
    w("   used %s). A shard above 4.6 MB would be tightened further on its own, so the two-letter `conceptShard()` of kg.ts stays" % mb(cs["bytes"]))
    w("   valid (no three-letter shards).")
    w("3. **Catalogues** share exactly what remains (water-filling over fixed shares: questions 23 %, analogies 20 %, refuted 20 %,")
    w("   stories 15 %, instructions 12 %, chains 10 %): the best-scored items of every source kind are kept until the catalogue's")
    w("   byte allowance is used (see *Catalogues* under Aggregation rules).")
    w("   `index.json.total` is what is catalogued, the extra field `extracted` is how many exist in the corpus.")
    w("4. After everything is written the core is measured; if the plan overshot, the catalogue tails are trimmed (they are stored")
    w("   best-first) until the budget holds.")
    w("5. **`timeline.json` and `asked/`** are written last, out of their own allowance. The timeline is small and fixed in size;")
    w("   `asked/` is written at the richest of five cap levels that fits what is left (see *The questions people asked*).")
    w("")
    w("Trimming level actually used (level: parts) —")
    w("")
    for kd, nm in (("v", "verses"), ("t", "letters"), ("l", "lecture segments"), ("b", "prose chunks")):
        lv = [(int(k[2:]), v) for k, v in R["fit_levels"].items() if k.startswith(kd + ":")]
        tot_ = sum(v for _, v in lv) or 1
        w("- %s: %s. At level 0 (nothing trimmed): %.0f %%." % (nm, ", ".join("%d: %s" % (l, nf(v)) for l, v in sorted(lv)), 100.0 * dict(lv).get(0, 0) / tot_))
    w("")
    w("Concept caps in this build (minimum mentions → claims, sources, related, description chars, aliases) and how many concepts fall in each tier:")
    w("")
    w("| mentions ≥ | concepts | claims | sources | related | desc | aliases |")
    w("|---:|---:|---:|---:|---:|---:|---:|")
    for k, v in cs["caps_by_min_mentions"].items():
        w("| %s | %s | %s | %s | %s | %s | %s |" % (k if k != "0" else "2", nf(cs["concepts_by_min_mentions"].get(k, 0)), v[0], v[1], v[2], v[3], v[4]))
    if cs.get("shards_tightened_further"):
        w("")
        w("Shards tightened further to stay under 4.6 MB: " + ", ".join("`%s` (level %s)" % kv for kv in cs["shards_tightened_further"].items()) + ".")
    w("")
    w("## Ids")
    w("")
    w("- **Verses**: the unit id is the real mirror file stem (`BG_2_13`, `SB_1_02_006`, `CC_MADHYA_08_128`, `ISO_00`, `NOI_05`). Stage-4 file")
    w("  stems are checked against `public/corpus/stage3/verses/{BOOK}/`; %s of %s matched directly." % (nf(u["v"] - R["units_not_in_mirror"].get("v", {}).get("n", 0)), nf(u["v"])))
    w("- **Citations** (`cites[].id`) are resolved against the same file names: the candidates `canonical_passage_candidate_id`,")
    w("  `normalized_reference_candidate`, `source_reference`, `citation_marker_text` are parsed tolerantly (`BG_4_9`, `BG 4.9`, `Bg. 4.9`,")
    w("  `Bhagavad-gītā 4.9`, `CC_Madhya_8_128`, `SB 1.2.6` …) into (book, division, verse) and looked up; a verse inside a range file")
    w("  (gap before the next file, or the range label in `index/verses/ch`) resolves to that file. Unresolved → `id: null`.")
    w("- **Lectures**: stage-4 ids are matched to `index/lectures.json` ids (NFC, then diacritic-insensitive, then `source_record.lecture_id`,")
    w("  then a fuzzy key). Remapped: %s." % (", ".join("`%s` → `%s`" % (x[0], x[1]) for x in R["units_remapped"].get("l", [])) or "none"))
    w("- **Prose**: the unit id is the chapter stem of the mirror (`POY_CH05`, `BG_INTRO_SP`, `LB_TEXT_22`). Chapters that stage 3 split into")
    w("  parts are written under their real part stems, each chunk going to the part whose `chunks[].chunk_id` lists it: %s." % ("; ".join("`%s` → %s" % (x[0], ", ".join("`%s` (%s chunks)" % (p[0], p[1]) for p in x[1])) for x in R["units_remapped"].get("b", [])) or "none"))
    nm = R["units_not_in_mirror"]
    w("- Units whose id could not be matched to the stage-3 index: %s." % (", ".join("%s `%s`: %s" % (v["n"], k, ", ".join(v["sample"][:5])) for k, v in nm.items() if v["n"]) or "**none**"))
    w("- **Concept ids** are canonicalised per mention: `Prefix_Rest`, prefix ∈ Concept / Person / Place / Org / Work / … (case-insensitive,")
    w("  `CONCEPT_`, `CPT_`, `CON_` → `Concept_`), file-local prefixes are stripped (`LTR_19720121_UPENDRA_001_CONCEPT_DeityWorship`,")
    w("  `KRSNA_CH56_IC_001_CPT_Krishna`, `TLC_CH32_IC_001_CON_…` → `Concept_…`), letter suffixes dropped (`Person_Yamuna_LTR19690313` →")
    w("  `Person_Yamuna`), diacritics folded and separators removed (`Concept_Bhakti_Yoga` → `Concept_BhaktiYoga`); purely numeric local ids")
    w("  take a CamelCase id from the label. %s raw ids were changed by this. Ids are then aggregated verbatim — spelling variants" % nf(R["concepts"]["raw_ids_normalised"]))
    w("  such as `Concept_Krishna` / `Concept_Krsna` / `Concept_KrishnaSupremePersonalityOfGodhead` are **not** merged (that is a review decision).")
    w("- `conceptShard(id)` is ported literally from kg.ts (`validate_kg.py` checks every record sits in the shard the function names).")
    w("")
    w("## Aggregation rules")
    w("")
    w("- **Concept**: `n` = parts (files) that mention it; `label`/`type` = most frequent; `desc` = the best description by (context-free")
    w("  wording, `canonical_definition` present, authority P0A > P0B > P0C > P0D, confidence, length), ≤ 400 chars; aliases / Sanskrit labels")
    w("  merged by frequency (case/diacritic/article variants collapsed), ≤ 8; `byYear` from lecture and letter dates (the year of the")
    w("  date, else of a partial date `dp`; the same year feeds `DomainDetail.byYear`, `timeline.json` and the asked shards); `byBook` = verse")
    w("  book, prose book code or lecture collection; `tags` = its own domain tags with counts.")
    w("- **related**: explicit `relationship_records` whose two ends are concepts (type names upper-cased, a few synonyms folded:")
    w("  IS_DEFINED_BY → DEFINED_BY, IS → IS_A, RESULTS_IN → LEADS_TO …; the most common type of a pair wins) plus co-occurrence among")
    w("  the six most central concepts of the same part (`rel: \"CO\"`). Weight `w = 3 × relationships + co-occurrences`; ranked by")
    w("  `w / n(other)^0.25` so that hubs do not fill every list; top 24. %s relationship records, %s distinct type names." % (nf(R["concepts"]["relationship_records"]), nf(R["concepts"]["relationship_types"])))
    w("- **sources**: per kind the best occurrences (defined there +30, among the 3 most central concepts of the part +12, confidence,")
    w("  authority), one per unit, interleaved verse / book / lecture / letter, ≤ 60. **claims**: the concept's `defined_by_claim_ids`,")
    w("  best authority and confidence first, de-duplicated, one claim per source unit before a second one from the same unit, ≤ 12.")
    w("- **top.json**: the %s most mentioned concepts; `dom` = slug of the concept's most frequent domain tag. Layout: domain clusters" % nf(R["concepts"]["top"]))
    w("  start on a circle (seeded jitter), then 110 rounds of barycentric attraction along links, weak gravity to the cluster centre")
    w("  and grid-based repulsion; scaled into [-0.98, 0.98]. Deterministic. **links.json**: each top concept keeps its 3 strongest links")
    w("  by `w / sqrt(n_s · n_t)`, then the list is filled by global strength up to 12,000.")
    w("- **Catalogues**: shard = slug of the item's first domain tag, else the part's first tag, else `general`; shards above 4 MB are")
    w("  split into `slug-2`, `slug-3` … (labels `\"Bhakti Science (2)\"`). Selection is **stratified by source kind**, because")
    w("  confidence is not comparable between verses, books, talks and letters (in a first build ranked by confidence alone 92 % of the")
    w("  instructions catalogue was person-specific directives from letters): each kind gets a quota of the catalogue's bytes in")
    w("  proportion to weight × items extracted from it (weights: verse 1, book 2, lecture 1, letter 0.7; a kind never gets more than it")
    w("  has), items compete only within their kind by confidence (ties broken by a stable hash, so the cut is spread over the corpus),")
    w("  and the kinds are interleaved best-first inside every shard. `instructions` rank general teachings (practice / understanding /")
    w("  avoidance / authority instructions) before applications and person-specific directives. `questions`: one question per semantic chunk (its first")
    w("  `answers_questions` entry, answered by that chunk's summary), de-duplicated case/diacritic/punctuation-insensitively; questions")
    w("  that only make sense inside their source (“this verse/lecture/letter …”) and recitation/story chunks are down-ranked.")
    w("  `d` = date of the talk / letter, else null. `concepts` = the item's concept ids that have a row in `concepts/search.json`")
    w("  (≥ 3 mentions), so every chip resolves to a label and a record. Field use per catalogue (as the catalogue pages read them):")
    w("")
    w("  | catalogue | `title` | `text` | `extra` |")
    w("  |---|---|---|---|")
    w("  | analogies | analogy title | explanation | what the analogy illustrates (≤ 2) |")
    w("  | refuted | label of the refuted view | the reply / refutation (the view's summary when no reply was extracted) | who holds the view (≤ 80 chars), then the view in a sentence when that is longer than 90 chars |")
    w("  | chains | chain title | the process-type token (`spiritual_progression`, `causal_chain` …) or `\"\"` | the steps, each `Label: description` (≤ 8 steps, ≤ 100 chars each) |")
    w("  | instructions | the instruction | the situation / condition it applies to, or `\"\"` | application domains |")
    w("  | stories | story title | summary | the characters |")
    w("  | questions | the question | the answering chunk's summary | — (omitted) |")
    w("")
    if all("items_by_kind" in v for v in cat.values()):
        w("  Catalogued / extracted items by source kind in this build:")
        w("")
        w("  | catalogue | verses | book chapters | lectures | letters |")
        w("  |---|---:|---:|---:|---:|")
        for k in ("questions", "analogies", "refuted", "stories", "instructions", "chains"):
            ik, ek = cat[k]["items_by_kind"], cat[k]["extracted_by_kind"]
            w("  | %s | %s |" % (k, " | ".join("%s / %s" % (nf(ik.get(x, 0)), nf(ek.get(x, 0))) for x in ("v", "b", "l", "t"))))
        w("")
        w("  (For questions “extracted” counts the one-per-chunk candidates before de-duplication.)")
        w("")
    w("- **review.json**: `status` = units by their most common part status; `confidence` = claims per confidence bucket;")
    w("  `flagsByTopic` = siddhānta-review topics (text before the first bracket/colon; spelling variants such as `jiva-tattva` /")
    w("  `Jīva-tattva` / `jīva-tattva` or `Krishna-tattva` / `Kṛṣṇa-tattva` counted as one topic); `byCollection` = units, claims, claims flagged")
    w("  `senior_review_required`, mean claim confidence; `warnings` = validation warning codes plus `PIPELINE:*` rows of this build.")
    w("")
    asked_section(w, R, a.out)
    timeline_section(w, R, a.out)
    w("## Data-quality observations")
    w("")
    sk = R["skips"]
    w("- **Skipped / malformed files**: %s. Unrecognised file names (not processed): %s." % (
        ", ".join("%s × `%s`" % (nf(v), k[5:]) for k, v in sk.items()) or "none — every queued file parsed and was reduced",
        "; ".join("`%s`: %s" % (k, ", ".join("`%s`" % x for x in v[:4])) for k, v in R["skipped_names"].items() if v) or "none"))
    if R["bad_files"]:
        w("  Files: " + "; ".join("`%s`" % x for x in R["bad_files"][:12]) + ".")
    w("- **Parts with nothing extracted** (title pages, non-extractable sources): %s." % nf(R["parts_empty"]))
    si = R["shape_issues"]
    names = {"domain_tag_object": "domain tags given as objects (`primary_domain` / `secondary_domains`) — flattened",
             "supplemental_list_folded": "stray top-level lists and objects that resumed runs left under other names (`concept_nodes_supplement…`, `relationship_records_final`, `additional_concept_nodes`, `_resume_relationship_records` …) folded into their family",
             "overall_status_missing": "parts without `overall_status` (fallback: `postprocessing_status` → independent validation → validation report → `UNKNOWN`)",
             "claim_without_text": "claims without any text — dropped", "concept_without_id": "concepts with neither a usable id nor a label — dropped",
             "non_object_item": "list items that are not objects (strings / numbers) — ignored", "list_field_not_list": "list fields holding something else — ignored"}
    for k, v in si.items():
        w("- %s × %s." % (nf(v), names.get(k, k)))
    ci = R["citations"]
    w("- **Citations**: %s in total; **%s resolved** to a corpus verse file (%.1f %%); %s name one of the five books but no file matches" % (nf(ci["total"]), nf(ci["resolved_to_corpus_verse"]), 100.0 * ci["resolved_to_corpus_verse"] / max(1, ci["total"]), nf(ci["unresolved_but_corpus_book"])))
    w("  (chapter-level or “general” references, and Śrīmad-Bhāgavatam from 10.14 onwards — cantos 10.14–90, 11 and 12 are not in the")
    w("  stage-3 mirror, which ends at 10.13); %s are other" % nf(ci["other_scripture"]))
    w("  scriptures (Upaniṣads, Brahma-saṁhitā, Purāṇas …) or carry no reference. Most frequent unresolved: " + ", ".join("`%s` ×%s" % (k, v) for k, v in ci["top_unresolved"][:14]) + ".")
    q = R["questions"]
    w("- **Questions**: %s extracted, %s distinct after normalisation among those offered to the catalogue (one per chunk)." % (nf(q["extracted"]), nf(q["unique"])))
    if all("extracted_by_kind" in v for v in cat.values()):
        ek = cat["questions"]["extracted_by_kind"]
        w("  They come almost only from verses and lectures: the v10 extractions (letters, prose) rarely fill `answers_questions`")
        w("  (%s letter chunks and %s prose chunks have one), so letters and book chapters have few questions. These are the questions a" % (nf(ek.get("t", 0)), nf(ek.get("b", 0))))
        w("  passage *answers*, phrased by the extraction; the questions the audience actually *asked* in a talk are a separate raw family")
        w("  (`question_nodes`, lectures only), published as `asked/` — see *The questions people asked* above.")
    w("- **Status values are not uniform** (units by most common part status): " + ", ".join("`%s` %s" % (k, nf(v)) for k, v in list(R["status_units"].items())[:14]) + (" …" if len(R["status_units"]) > 14 else "") + ".")
    w("- **Concept ids are fragmented**: %s distinct ids for %s mentions; only %s occur at least twice and %s at least three times." % (nf(c["concepts"]), nf(c["conceptMentions"]), nf(R["concepts"]["with_record(n>=2)"]), nf(R["concepts"]["searchable(n>=3)"])))
    w("  Each extraction minted its own ids, so one idea often lives under several ids; `merge_candidates` in the raw files could drive a")
    w("  reviewed merge later.")
    try:
        rows_ = json.load(open(os.path.join(a.out, "concepts", "search.json"), encoding="utf-8"))
        low, rest = {}, {}
        for row_ in rows_:                                    # [id, label, type, n, otherNames?]
            cid, n = row_[0], row_[3]
            low.setdefault(cid.lower(), []).append((n, cid))
            rest.setdefault(cid.partition("_")[2].lower(), []).append((n, cid))
        case_tw = sorted((sorted(v, reverse=True) for v in low.values() if len(v) > 1), key=lambda v: -v[1][0])
        pfx_tw = sorted((sorted(v, reverse=True) for v in rest.values() if len({c.split("_")[0] for _, c in v}) > 1), key=lambda v: -v[1][0])
        show = lambda tw: "; ".join(" / ".join("`%s` %s" % (c, nf(n)) for n, c in v[:3]) for v in tw[:6])
        w("  Among the %s searchable ids, **%s groups differ only by letter case** (%s) and **%s names exist under more than one prefix**" % (nf(len(rows_)), nf(len(case_tw)), show(case_tw), nf(len(pfx_tw))))
        w("  (%s). Besides these there are the transliteration variants (`Concept_Krishna` / `Concept_Krsna`, `Concept_CaitanyaMahaprabhu` /" % show(pfx_tw))
        w("  `Concept_SriCaitanyaMahaprabhu` / `Concept_LordCaitanya`). All of them are separate records here; nothing is merged by guesswork.")
    except Exception:
        pass
    sn, mg = R.get("same_name") or {}, R.get("merges") or {}
    if sn:
        w("  Each record names the others that carry the same name (`same`: %s records under %s names), so a page can say \"also recorded" % (nf(sn.get("records", 0)), nf(sn.get("names", 0))))
        w("  as\". Records are merged only by a reviewed decision: `scripts/overrides/concept_merges.json` (a group counts once a person has")
        w("  filled in `approved`; `scripts/kg/merge_candidates.py` proposes groups), and an old id then answers through")
        w("  `concepts/redirects.json` — this build: %s ids merged, %s redirects." % (nf(mg.get("reviewed_table_entries", 0)), nf(mg.get("redirects", 0))))
    gn = R.get("gone") or {}
    if gn:
        w("- **Ids that are no longer published** (`gone.json`, for saved items and old links): every concept record, source unit and")
        w("  question put to Śrīla Prabhupāda that the previous build had and this one has not, with the day and the id that took its")
        w("  place (an approved merge or a renaming the sync recorded in `public/index/changes/`), kept from build to build; ids the sync")
        w("  recorded as now standing for something else are listed under `reassigned`. Now %s ids (%s with a successor), %s re-assigned%s." % (
            nf(gn.get("ids", 0)), nf(gn.get("withSuccessor", 0)), nf(gn.get("reassigned", 0)),
            "" if gn.get("compared") else "; this build was not compared with a previous one of the same scope"))
    w("- **Review load**: " + ", ".join("%s %s" % (k, nf(v)) for k, v in RV["confidence"]) + " claims per confidence bucket.")
    w("")
    raw_census(w)
    w("### Domain-tag normalisation")
    w("")
    w("Tags are folded (case, diacritics, punctuation, CamelCase / snake_case spelling) onto %d canonical domains: the 29 standard ones" % len(M["domains"]))
    w("plus five that the extractions proposed often enough (Karma, Guru-tattva, Management, Avatāra-tattva, Sacred Geography). A fixed")
    w("alias table handles short forms (`Theology`, `Sacred History`, `Krishna-tattva` …); a free-form tag outside the table takes the")
    w("first known half of a compound (`Biography / Sacred History`), else a keyword rule (management / administration / logistics /")
    w("organisation → Management; biography → History / Sacred History; geography / pilgrimage → Sacred Geography; deity worship /")
    w("arcana → Sādhana and Practice; bhakti-tattva → Bhakti Science); anything else is dropped and counted below. `parts` = parts (files)")
    w("carrying the tag; the variant counts are occurrences wherever a tag is read for the core families (part, semantic chunk, concept")
    w("or catalogue item), so they can exceed the part count. (The tags of the claims that answer an audience question are normalised")
    w("the same way for `asked/`, but are not counted here.)")
    w("")
    w("| canonical tag | parts | variants folded into it (occurrences) |")
    w("|---|---:|---|")
    tn = R["tag_normalisation"]
    for d in M["domains"]:
        v = tn.get(d["tag"], [])
        w("| %s | %s | %s |" % (d["tag"], nf(d["n"]), ", ".join("%s (%s)" % (x[0].replace("|", "/"), nf(x[1])) for x in v[:10]) or "—"))
    tot = R["tags_unknown_total"]
    w("")
    w("Free-form tags outside the table are dropped from `tags` (counted here): %s occurrences of %s distinct tags. Most frequent: " % (nf(tot[0]), nf(tot[1])) + ", ".join("%s (%s)" % (k, v) for k, v in R["tags_unknown_dropped"][:30]) + ".")
    w("")
    w("## Contract notes")
    w("")
    w("- No field or path of `src/lib/kg.ts` is missing or renamed. The file `build_report.json` is not part of the contract (it is")
    w("  this report's data). `asked/**` and `timeline.json` were added to the contract without touching an existing export: the types")
    w("  `KgAskedIndex`, `KgAskedItem`, `KgAskedAll`, `KgAskedRow`, `KgSeries`, `KgTimeline` and the hooks `useKgAskedIndex()`,")
    w("  `useKgAsked(shardId)`, `useKgAskedAll()`, `useKgTimeline()`. The manifest does not list them; each carries its own totals.")
    w("- Concepts mentioned only once have **no record** (by design: full records need ≥ 2 mentions). A unit part can therefore list a")
    w("  concept id for which `useConcept(id).data` is `undefined`; the part itself carries the label and type.")
    w("- Catalogues hold the best-scored subset that fits the budget, not every extracted item (see the tables above).")
    w("- The contract maxima of a concept record (`related` ≤ 24, `claims` ≤ 12, `sources` ≤ 60) are reached only by the most mentioned")
    w("  concepts; the rest carry the caps of their tier (table above). All arrays are always present, possibly empty.")
    w("- The size budget is counted the way `du -sh public/kg` counts (4 KB blocks). If the limit were meant for the payload (sum of")
    w("  file sizes), `--budget-mode bytes` would free about %s for richer concept records and larger catalogues (the per-part byte" % mib(out["disk_bytes"] - out["bytes"]))
    w("  budgets `UNIT_FILE_BUDGET` / `PART_BUDGET` at the top of the script could then be raised as well).")
    w("- `rel` in `links.json` and `Concept.related` is the extraction's own relationship vocabulary, upper-cased, with a few synonyms")
    w("  folded; it is free-form (%s distinct names in the raw data) — treat it as a label, not as an enum. `CO` = co-occurrence only." % nf(R["concepts"]["relationship_types"]))
    w("- `KgSrc[2]` / `KgPart.seg`: lecture segment number as in stage 3 (`segment_index`, 1-based → `to.lecture(id, seg)`), prose chunk")
    w("  number (`…_IC_003` → 3); `null` for verses and letters.")
    w("- `Concept.byYear` and `DomainDetail.byYear` count dated units only (lectures and letters); a unit with a partial date counts")
    w("  under its year. `timeline.json` gives the same numbers split into talks and letters.")
    w("- `CatalogItem.extra` is omitted for questions (it is optional in the contract) and present, possibly empty, elsewhere.")
    w("- `KgPart.questions` and the questions catalogue are the chunks' `answers_questions` (questions a passage answers). The lecture")
    w("  files' `question_nodes` / `answer_nodes` (what the audience asked, and which claims answered it) are the `asked/` family; a")
    w("  unit file does not repeat them. `manifest.counts.questions` counts the former only.")
    ov = answer_overlap(a.out) if R.get("asked") else None
    if ov and ov[0]:
        w("- An asked item's `a[i]` comes from the same claim node as the claims of `unit/l/{talk}.json` at that segment, but it cannot be")
        w("  looked up there: a talk segment's unit part keeps only its one or two highest-confidence claims within its byte budget and")
        w("  may show them cut shorter. Of the %s answering claims shown in `asked/`, %s (%s) stand word for word in the unit file, %s" % (nf(ov[0]), nf(ov[1]), pct(ov[1], ov[0]), nf(ov[2])))
        w("  (%s) in a shorter cut and %s (%s) not at all. `asked/` is therefore the only place where most of them can be read." % (pct(ov[2], ov[0]), nf(ov[3]), pct(ov[3], ov[0])))
    w("- `Concept.byBook` mixes verse books and lecture collections under the same codes (`BG`, `SB`, `CC`), as specified; `CONV` and the")
    w("  prose book codes are separate keys. Letters contribute to `byKind` / `byYear` only.")
    w("- `tags` only ever contain the canonical domains of `manifest.domains`; every one has `domains/{slug}.json`, and the slug is")
    w("  `fold(tag)` with non-alphanumerics → `-`.")
    w("")
    with open(a.doc, "w", encoding="utf-8") as f:
        f.write("\n".join(o))
    print("wrote", a.doc, len(o), "lines")


if __name__ == "__main__":
    main()
