#!/usr/bin/env python3
"""Write a release into the records, the same way every time: HANDOFF.md (§5 "What is live now", the "Last updated"
line, and an entry at the end of the session log §11), docs/FEATURE_TRACKER.md (header, the "Locked and published"
line, the list of releases in row 12.6, the change log) and docs/STATUS_REPORT.md (the "As of" line and the release
named in §1). It only rewrites those places; everything else in the three files is left as it is. Run it after the
release is published and checked from outside (docs/RELEASING.md), then read the diff before saving.

    python3 scripts/ops/record_release.py <release.json>

release.json (all values are text; times are UTC):
  n          release number, e.g. "15"
  time       when it was published, "HH:MM:SS"
  deployment the Lovable deployment id (at least its first 8 characters)
  vatlas     the v-atlas commit (7 characters);  app: the app commit;  data: the data pin
  checks     the release run in one sentence ("type check, build, smoke 82/82, …; first try, 4 min")
  probe      what was seen from outside beyond the fixed checks (the signed-out browser, the page head, …)
  new        what is new in this release (one paragraph)
  short      the same in a few words, for the list of releases in tracker row 12.6
  log        the entry for the session log (HANDOFF §11), starting with "- **HH:MM–HH:MM** …"
  tracker_log  the line for the tracker's change log (without the date)
  headline   optional: what follows "release N live; " in HANDOFF's "Last updated" line
  release_json  optional: the WORK_DIR/release.json the release run wrote — vatlas, app, data and checks may then be
             left out (they are taken from it); it must record a run that released
  verify_json   optional: the file scripts/ops/verify_live.sh wrote with VERIFY_JSON=<file> after publishing
It also writes releases/<n>.json: the values above with the run's and the outside check's own records, one file per
release, for scripts and for a later session (docs/RELEASING.md §5).
"""
import datetime
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
ORD = ("zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth "
       "fifteenth sixteenth seventeenth eighteenth nineteenth twentieth twenty-first twenty-second twenty-third "
       "twenty-fourth twenty-fifth twenty-sixth twenty-seventh twenty-eighth twenty-ninth thirtieth thirty-first "
       "thirty-second thirty-third thirty-fourth thirty-fifth thirty-sixth thirty-seventh thirty-eighth thirty-ninth "
       "fortieth").split()


def must(pattern, repl, text, what, flags=0):
    new, n = re.subn(pattern, repl, text, count=1, flags=flags)
    if n != 1:
        sys.exit(f"record_release: could not find the place for {what} — nothing was written")
    return new


def main():
    d = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    run = json.loads(pathlib.Path(d["release_json"]).read_text(encoding="utf-8")) if d.get("release_json") else None
    if run is not None:
        if run.get("outcome") != "released":
            sys.exit(f"record_release: {d['release_json']} records a run that did not release ({run.get('outcome')}) — nothing was written")
        for k in ("vatlas", "app", "data"):
            d.setdefault(k, run.get(k) or "")
        d.setdefault("checks", "; ".join(x for x in (run.get("summary"), run.get("elapsed")) if x))
    verify = json.loads(pathlib.Path(d["verify_json"]).read_text(encoding="utf-8")) if d.get("verify_json") else None
    N, T = str(d["n"]), d["time"]
    dep, va, app, data = d["deployment"], d["vatlas"][:7], d["app"][:7], d["data"][:7]
    ordn = ORD[int(N)]
    today = datetime.datetime.now(datetime.timezone.utc)
    day, long_day, iso = today.strftime("%-d %b %Y"), today.strftime("%-d %B %Y"), today.strftime("%Y-%m-%d")

    # ---- HANDOFF.md
    hp = ROOT / "HANDOFF.md"
    s = hp.read_text(encoding="utf-8")
    a, b = s.index("## 5. What is live now"), s.index("## 6. Work in progress")
    old5 = s[a:b]
    m = re.search(r"\*\*Release (\d+)\*\*, published (\d\d:\d\d)(?::\d\d)? UTC.*?deployment `([0-9a-f]{8})", old5)
    if not m or int(m.group(1)) != int(N) - 1:
        sys.exit(f"record_release: HANDOFF §5 names release {m.group(1) if m else '?'}, not {int(N) - 1} — nothing was written")
    prev = f"{m.group(1)} ({m.group(2)}, `{m.group(3)}`)"
    em = re.search(r"- Earlier releases: (.*?)\.\n\n", old5, re.S)
    earlier = (em.group(1).replace("\n  ", " ") + ", " + prev) if em else prev
    dm = re.search(r"- Data: .*?\n(?=- )", old5, re.S)
    wm = re.search(r"- Source watched.*?\n(?=- )", old5, re.S)
    sec5 = f"""## 5. What is live now

**Release {N}**, published {T} UTC, {day} — Lovable deployment `{dep[:8]}`.
- v-atlas `{va}` ← app `hkht-dev/kcke_corpus@{app}`, data pinned at `{data}`.
- Release run (`scripts/ops/wait_and_release.sh` → `scripts/release/release.sh`): {d['checks']}.
- From outside after publishing (`scripts/ops/verify_live.sh`): `x-deployment-id` matches; `x-robots-tag: noindex,
  nofollow`; session endpoint `{{"ok":true,"enforced":true,"ready":true,"valid":false}}`; 401 on `/index`,
  `/index/stage4`, `/kg`, stage 3 and stage 4 files, the search index and the meaning data; `/pagefind/pagefind.js`
  served (library code, by design). {d['probe']}
- New in release {N}: {d['new']}
{dm.group(0) if dm else ''}{wm.group(0) if wm else ''}- Earlier releases: {earlier}.

"""
    s = s[:a] + sec5 + s[b:]
    head = d.get("headline")
    s = must(r"Last updated: \*\*[^*]+\*\* \(release \d+ live(; [^)]*)?\)",
             lambda m_: f"Last updated: **{long_day}, {T[:5]} UTC** (release {N} live{'; ' + head if head else (m_.group(1) or '')})",
             s, "HANDOFF's Last updated line")
    s = s.rstrip("\n") + "\n" + d["log"].rstrip("\n") + "\n"

    # ---- docs/FEATURE_TRACKER.md
    fp = ROOT / "docs/FEATURE_TRACKER.md"
    t = fp.read_text(encoding="utf-8")
    t = must(r"\*\*Last updated:\*\* 2026-\d\d-\d\d, \d\d:\d\d UTC \(build day \d+\)\. The [\w-]+ release is live \(\d\d:\d\d\)",
             f"**Last updated:** {iso}, {T[:5]} UTC (build day {(today.date() - datetime.date(2026, 12, 5)).days + 1}). "
             f"The {ordn} release is live ({T[:5]})", t, "the tracker's Last updated line")
    t = must(r"- \*\*Locked and published — [\w-]+ release\.\*\* <https://vani-atlas\.lovable\.app>, published [0-9:]+ \(Lovable\n"
             r"  deployment `[0-9a-f]+`; v-atlas `[0-9a-f]+` from app commit `[0-9a-f]+`, data pinned at `[0-9a-f]+`",
             f"- **Locked and published — {ordn} release.** <https://vani-atlas.lovable.app>, published {T} (Lovable\n"
             f"  deployment `{dep[:8]}`; v-atlas `{va}` from app commit `{app}`, data pinned at `{data}`", t,
             "the tracker's Locked and published line")
    t = must(rf"(release {int(N) - 1}: [^|\n]*?\))(\. Each was checked from outside)",
             lambda m_: f"{m_.group(1)}, {T[:5]} (`{dep[:8]}`, release {N}: {d['short']}){m_.group(2)}", t,
             "the list of releases in tracker row 12.6")
    if "## Change log of this tracker\n\n" not in t:
        sys.exit("record_release: the tracker's change log was not found — nothing was written")
    t = t.replace("## Change log of this tracker\n\n", f"## Change log of this tracker\n\n- {iso}, {T[:5]} UTC — {d['tracker_log']}\n", 1)

    # ---- docs/STATUS_REPORT.md
    rp = ROOT / "docs/STATUS_REPORT.md"
    r = rp.read_text(encoding="utf-8")
    r = must(r"\*\*As of \d+ December 2026, \d\d:\d\d UTC\*\*", f"**As of {long_day}, {T[:5]} UTC**", r, "the report's As of line")
    r = must(r"<https://vani-atlas\.lovable\.app>, [\w-]+ release, published \d\d:\d\d UTC\.",
             f"<https://vani-atlas.lovable.app>, {ordn} release, published {T[:5]} UTC.", r, "the release named in the report")

    rec = {k: d.get(k) for k in ("n", "time", "deployment", "vatlas", "app", "data", "checks", "probe", "new", "short")}
    rec.update({"date": iso, "previous": prev, "run": run, "verify": verify})
    (ROOT / "releases").mkdir(exist_ok=True)
    hp.write_text(s, encoding="utf-8")
    fp.write_text(t, encoding="utf-8")
    rp.write_text(r, encoding="utf-8")
    (ROOT / "releases" / f"{int(N)}.json").write_text(json.dumps(rec, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"recorded release {N} ({ordn}) in HANDOFF.md, docs/FEATURE_TRACKER.md, docs/STATUS_REPORT.md and releases/{int(N)}.json — read the diff, then save")


if __name__ == "__main__":
    main()
