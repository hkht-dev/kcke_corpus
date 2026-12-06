#!/usr/bin/env python3
"""The orchestrator's own late notes on single findings, applied after apply_dedupe.py --write and clean_adds.py.
Idempotent: a note that is already there is not added again."""
import json
S = "/tmp/claude-0/s/691897617006/scratchpad/audit"
dp = S + "/merged/decisions.json"
d = json.load(open(dp, encoding="utf-8"))
aa = d["append_actual"]

def add(k, t):
    cur = aa.get(k, "")
    if t not in cur:
        aa[k] = (cur.rstrip() + " " + t).strip()

GH = "Looked up on GitHub by the orchestrator at 03:05 UTC (6 Dec): "
add("A12-02", "Counted once more by the orchestrator in the source files: the form with the label in square brackets (\"[[bg/6/4|[Bg. 6.4] ]]\"), which the page's cleaner leaves as it is, occurs 293 times in 75 prose chapters; each chapter is stored twice (whole text and passages), which is why a plain search over the files gives a higher figure (530 in the merged finding A4b-36).")
add("A10c-08", GH + "the title's \"has never run\" was not right and has been corrected here. The workflow is active and its schedule has fired once — at 00:12 UTC on the default branch, which is the builders' working branch; the run failed in its first job, at the step \"Has the source changed?\", because the token for the private source is not set. The schedule is 23 minutes past every sixth hour, so it fails four times a day until the token is added, and from then on commits by itself. The rest of the finding stands.")
d["title"]["A10c-08"] = "The scheduled sync has run once and failed for lack of its token; beyond the two things HANDOFF §8.4 already asks of the owner (a default branch, the secret SOURCE_REPO_TOKEN) it would still not do its whole job: no Python packages, neither digest checked, and the two verification workflows are not started by its own commits"
add("A10d-13", GH + "all three workflows are active and have run. \"Verify stage-3 mirror\" ran on at least 83 pushes to the builders' branch (52 passed, 31 cancelled by a newer push), \"Verify stage-4 mirror\" 3 times (all passed), and the scheduled sync once (00:12 UTC, failed: no token). So \"never run on GitHub\" (tracker rows 12.3 and 17.4) is untrue for all three, and nobody records these results.")
add("A8b-15", GH + "still one scheduled sync run, failed; the workflow is active, the next run is due at 06:23 UTC.")
add("A10e-06", GH + "the sync workflow is switched on; its schedule fired once (00:12 UTC) and failed only because the token for the private source is not set. With the token in place the next run mirrors and commits by itself, to a repository that is public.")
add("A10b-07", "Correction by the orchestrator: the sentence of this finding that says the asker's name in the Question atlas is not a link is wrong — the name is a link to the person's page for the 9,905 of 16,901 questions whose asker is identified (src/features/kg/asked/AskedList.tsx:64-65); the finding that claimed it (A10b-40) was withdrawn.")
add("A10c-13", "A third figure, seen by the second look: on /search with nothing typed the Talks tab says 23,773 — it counts passages, under the same word.")

T = d["title"]
T["A12-05"] = "Talks: words of other speakers are printed under \"Śrīla Prabhupāda\" (77 to 94 talks and about 23,000 to 25,600 words, by two independent counts) and his own words under names that are not persons (\"Tapasya\", \"Always\", \"Frog\" …; 72 to 86 talks, about 12,600 to 17,200 words)"
T["A7b-11"] = "Highlights and notes left on a device by one account are shown to, and pushed into, the next account that signs in there (found by reading the code; confirmed by runs of two other reviewers on the locked local copy)"
T["A5a-34"] = "13 chapters of Śrīmad-Bhāgavatam and Śrī Caitanya-caritāmṛta are shown under a chapter title that is not the book's own — 1,008 verses — for example SB 5.18 as 'The Śrī Śuka and Other Cultural Paraphernalia of the Different Islands', SB 9.7 under the title of 9.17, Cc. Madhya 2 under the title of Madhya 12 (source data)"
T["A12-02"] = "Raw link code is printed inside the purports of 811 verses (about 1,230 places) and inside 75 prose chapters (293 places): \"[[bg/4/9|[Bg. 4.9] ]]\""
T["A3b-03"] = "Guided journeys count the second file of one recording as a separate talk: 412 such stops in 39 of the 71 journeys (“Initiations”: 166 stops for 95 recordings; “Prabhupāda in Los Angeles”: 540 talks, the place page says 497)"
T["A9a-01"] = "A new page does not start at the top when the reader comes from a scrolled page — on a phone the Talks tab opens at the foot of the page — and Back from a talk does not return to the place left in the list"
sw = d.setdefault("severity_why", {})
d["severity"]["A4a-04"] = "low"
sw["A4a-04"] = "Lowered to low: the four other reviewers who met the same behaviour on their lists graded it low, and the hand-over lists it as an open suggestion."
sw["A2a-26"] = "By the letter of the scale (words attributed wrongly) this could be graded critical. It is kept at high because it concerns about 30 of 14,549 cards and the reviewer and the second look both graded it so; it belongs with A12-05 (critical) and is named with it among the ten most important findings."
sw.setdefault("A14-04", "Kept at medium: what stays on the device are reading places and the list of recently opened pages, not notes; the related finding about private notes (A7b-11) is graded high. A helper suggested high because tracker row 16.2 claims that sign-out clears the device.")
sw.setdefault("A10c-13", "Kept at medium: 3,854 and 3,705 are both true counts (files and recordings) shown under one word; where the double count gives a wrong figure on a page it is graded high (A3b-03, journeys). A helper suggested high; the second look graded the merged A10b-30 medium.")

d["recheck"]["A8b-01"] = "still present at 03:05 UTC (6 Dec): GitHub reports visibility \"public\" for hkht-dev/kcke_corpus; the publishing repository and the source repository are private"
rel = d.setdefault("related", {})
def link(a, b):
    for x, y in ((a, b), (b, a)):
        cur = rel.setdefault(x, [])
        if y not in cur:
            cur.append(y)
gone = {x for v in d["merge"].values() for x in v}
for a, b in (("A9a-08", "A13-04"), ("A15-08", "A11-04"), ("A10b-01", "A4b-27"), ("O-09", "A9a-26"), ("O-09", "O-03"),
             ("A14-04", "A7b-11"), ("A9a-01", "A13-01"), ("A9a-01", "A13-02"), ("A14-22", "A8a-21"), ("A13-18", "A7b-22")):
    if a not in gone and b not in gone:
        link(a, b)
json.dump(d, open(dp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("my decisions applied")
