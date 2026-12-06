#!/usr/bin/env python3
"""Assign every finding of the independent review (docs/audit/findings.jsonl) to exactly one work package.

    python3 scripts/audit/assign.py            write docs/audit/fix/packages.json and print the table
    python3 scripts/audit/assign.py --check    print the table only

A package is a set of files one builder owns, so that many builders can work at the same time without editing the
same file. The rules below are ordered: for each finding the paths named in `probable_file` are read in order and the
first one that a rule claims decides the package; a few findings are placed by id (PINNED). Pure stdlib.
"""
import collections
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
FINDINGS = ROOT / "docs/audit/findings.jsonl"
OUT = ROOT / "docs/audit/fix/packages.json"

# package -> (what it is, files it owns)
PACKAGES = {
    "talks-text": ("Talk transcripts shown whole and under the right speaker (A12-01, A12-05)",
                   ["src/features/lectures/lib.ts", "src/features/lectures/Transcript.tsx", "scripts/qa/fidelity/talks*"]),
    "talks-ui": ("Talk list, talk page, Q&A page — everything in lectures except the transcript parser",
                 ["src/features/lectures/** except lib.ts and Transcript.tsx"]),
    "letters-people": ("Letters, recipients, people pages", ["src/features/letters/**"]),
    "reader-verse": ("Verse page, verse hub, layers, compare, share card, word-for-word parser",
                     ["src/features/reader/{VersePage,VerseHub,VerseLayers,Compare,ShareCard,bits,lib,Guarded,skeleton}.ts*"]),
    "reader-books": ("Library, book contents, chapter pages, prose chapters",
                     ["src/features/reader/{Library,BookToc,Chapter,Prose,routes}.tsx"]),
    "language": ("Dictionary, word pages, śloka index", ["src/features/language/**"]),
    "timeplace-days": ("Day pages, today, on this day, timeline", ["src/features/timeplace/{DayPage,TodayPage,OnThisDay,TimelinePage,shared,routes}.tsx"]),
    "timeplace-places": ("Globe, places, place pages, mini map", ["src/features/timeplace/{GlobePage,Globe3D,PlacesPage,PlacePage,MiniMap}.tsx"]),
    "home-journeys-network": ("Home page, guided journeys, people network", ["src/features/home/**", "src/features/journeys/**", "src/features/network/**"]),
    "search": ("Search page and the full-text index", ["src/features/search/**", "scripts/build_search.mjs"]),
    "palette": ("Command palette (⌘K)", ["src/components/CommandPalette.tsx"]),
    "sem": ("Search by meaning and Close in meaning", ["src/features/sem/**", "scripts/sem/**"]),
    "explore": ("Explore pages (citations, constellation, charts)", ["src/features/explore/**"]),
    "kg-panel": ("Knowledge panel on reading pages, knowledge view of a text", ["src/features/kg/panel/**"]),
    "kg-atlas": ("Knowledge hub, concept galaxy, concept and subject pages, themes over time", ["src/features/kg/atlas/**", "src/features/kg/time/**"]),
    "kg-catalogs": ("Knowledge catalogues, Question atlas, notice", ["src/features/kg/catalogs/**", "src/features/kg/asked/**", "src/features/kg/{KgNotice,FamilyMark,routes}.tsx"]),
    "kg-generator": ("Knowledge-layer generator and its checks", ["scripts/build_kg.py", "scripts/kg/**", "src/lib/kg.ts", "public/kg/** (through the generator)"]),
    "index-a": ("Index generator: verses, chapters, books, words, references, days, places, statistics",
                ["scripts/build_index.py (those functions)", "scripts/build_all.py", "src/lib/types.ts", "public/index/** (through the generator)"]),
    "index-b": ("Index generator: talks, Q&A, letters, people, graph", ["scripts/build_index.py (those functions)", "scripts/build_graph.py"]),
    "songs": ("Songs pages and their generator", ["src/features/songs/**", "scripts/build_songs.py"]),
    "me-page": ("My Atlas pages: reading time, bookmarks, charts, account page",
                ["src/features/me/{MePage,LoginPage,Ring,charts,routes}.tsx"]),
    "me-data": ("My Atlas data: tracker, statistics, store, offline copies, account sync",
                ["src/features/me/{Tracker.tsx,mydata.ts,offline.ts,paths.ts,stats.ts,store.ts,supabase.ts,sync.ts}"]),
    "gate-client": ("The gate in the browser, administrators' page, browser lock suite",
                    ["src/features/me/{AccessGate,Landing,access,pass,accessAdmin,AdminAccessPage,supabaseClient}.ts*", "scripts/release/{e2e_lock,e2e_lock_nocookie}.cjs", "scripts/release/locktest.sh"]),
    "lock-server": ("The server lock, the data proxy, the database rules, server lock suite",
                    ["lovable/**", "supabase/**", "scripts/release/{test_server_lock.sh,mock_login_backend.mjs,harness.mjs,harness.env.example}"]),
    "highlights": ("Highlights and notes (A7b-01, A7b-11)", ["src/features/highlights/**"]),
    "pipeline": ("Coverage pages, raw-file viewer, coverage tables", ["src/features/pipeline/**", "scripts/build_coverage.py", "scripts/validate_coverage.py", "src/lib/stage4.ts"]),
    "provenance": ("About, provenance, open data, changelog pages", ["src/features/provenance/**", "scripts/changelog.py"]),
    "shell-header": ("Header, menus, mobile navigation, footer, layout frame",
                     ["src/components/shell/**", "src/components/{Layout,Site}.tsx"]),
    "shell-features": ("Shortcuts, time lens, tab title, stale-tab reload, routes, error and not-found pages",
                       ["src/features/shell/**", "src/components/{RouteError,NotFound,Guarded}.tsx", "src/App.tsx", "src/main.tsx"]),
    "design-css": ("Design tokens and global styles: touch targets, focus rings, scroll position, fonts",
                   ["src/index.css", "src/components/fonts/**", "docs/DESIGN_RULES.md"]),
    "design-ui": ("Shared building blocks: page frame, tabs, dialogs, sheets, tooltips, states", ["src/components/ui.tsx"]),
    "shared-text": ("Shared text components and helpers: rich text, verse drawer, authority badge, bookmarks, links, loaders, preferences",
                    ["src/components/{RichText,VerseDrawer,AuthorityBadge,BookmarkButton}.tsx", "src/lib/{store,refs,data,cn}.ts"]),
    "shared-build": ("Embeds, service worker, install manifest, build settings",
                     ["src/features/embed/**", "public/sw.js", "public/embed.js", "public/manifest.webmanifest", "public/robots.txt", "vite.config.ts", "index.html"]),
    "qa-smoke": ("Page test, probes, type-check settings, package scripts",
                 ["scripts/qa/{smoke.mjs,serve.mjs,shots.cjs,phone_overflow.cjs,design_routes.cjs,chunkgraph.py,liveprobe.cjs}", "tsconfig*.json", "package.json"]),
    "qa-flows": ("Behaviour tests: the runner and the existing flow files", ["scripts/qa/flows.mjs", "scripts/qa/flows/** (existing files)"]),
    "release-ops": ("Release script, day-to-day scripts, GitHub workflows for tests, outside watch, way back",
                    ["scripts/release/{release.sh,lib.sh}", "scripts/ops/**", ".github/workflows/** except the sync", "docs/RELEASING.md"]),
    "sync": ("Bringing in the source: mirror tool, sync scripts, sync workflow, privacy check on arrival",
             ["scripts/mirror_tool.py", "scripts/sync_corpus.sh", "scripts/sync_stage3.sh", "scripts/verify_mirror.py", "scripts/ci_commit.py", ".github/workflows/sync-stage3.yml"]),
    "docs-records": ("The record documents where they say something untrue or stale (small edits only: the coordinator writes them too)",
                     ["HANDOFF.md", "CLAUDE.md", "README.md", "docs/FEATURE_TRACKER.md", "docs/STATUS_REPORT.md"]),
    "docs-guides": ("The other documents where they say something untrue or stale",
                    ["docs/** except docs/audit/**, FEATURE_TRACKER.md, STATUS_REPORT.md, DESIGN_RULES.md, RELEASING.md, UPSTREAM_REPORT.md"]),
    "upstream": ("What has to be corrected in the source repository: one report with exact file lists", ["docs/UPSTREAM_REPORT.md", "scripts/overrides/** (reviewed lists read by the generators)"]),
    "fidelity": ("Roadmap U16: every text on the page exactly as in the source, checked by a program at every release (no findings of its own)",
                 ["scripts/qa/fidelity/** except talks*"]),
    # The next wave (started 6 Dec, 08:06 UTC, while the last findings were closing): roadmap items in new folders of
    # their own, no findings; hooks into other packages' files go by request (or by the coordinator once those handed back)
    "ask": ("Roadmap U3, next wave: an Ask page that answers only with passages of the texts (retrieval, never composition)",
            ["src/features/ask/**", "scripts/qa/flows/audit-ask.mjs"]),
    "plans": ("Roadmap U9 parts 2-3, next wave: continue where you stopped on every device; reading plans",
              ["src/features/plans/**", "scripts/qa/flows/audit-plans.mjs"]),
}

# ordered rules: (regex on a path named in probable_file, package)
RULES = [
    (r"^src/features/lectures/(lib\.ts|Transcript)", "talks-text"),
    (r"^src/features/lectures", "talks-ui"),
    (r"^src/features/letters", "letters-people"),
    (r"^src/features/reader/(Library|BookToc|Chapter|Prose|routes)", "reader-books"),
    (r"^src/features/reader", "reader-verse"),
    (r"^src/features/language", "language"),
    (r"^src/features/timeplace/(GlobePage|Globe3D|PlacesPage|PlacePage|MiniMap)", "timeplace-places"),
    (r"^src/features/(timeplace|timeline)", "timeplace-days"),
    (r"^src/features/(home|journeys|network)", "home-journeys-network"),
    (r"^src/components/CommandPalette", "palette"),
    (r"^src/features/search|^scripts/build_search", "search"),
    (r"^src/features/sem|^scripts/sem", "sem"),
    (r"^src/features/explore", "explore"),
    (r"^src/features/kg/panel", "kg-panel"),
    (r"^src/features/kg/(atlas|time)", "kg-atlas"),
    (r"^src/features/kg", "kg-catalogs"),
    (r"^scripts/build_kg|^scripts/kg|^src/lib/kg|^public/kg", "kg-generator"),
    (r"^scripts/build_graph", "index-b"),
    (r"^scripts/build_index|^scripts/build_all|^scripts/build_$|^scripts/build_xref|^src/lib/types", "index-a"),
    (r"^src/features/songs|^scripts/build_songs", "songs"),
    (r"^src/features/me/(AccessGate|Landing|access|pass|accessAdmin|AdminAccessPage|supabaseClient)", "gate-client"),
    (r"^src/features/me/(Tracker|mydata|offline|paths|stats|store|supabase\.|sync)", "me-data"),
    (r"^src/features/me", "me-page"),
    (r"^lovable|^supabase|^scripts/release/(test_server_lock|mock_login_backend|harness)|^src/server\.ts|^src/start\.ts", "lock-server"),
    (r"^scripts/release/(e2e_lock|locktest)", "gate-client"),
    (r"^src/features/highlights", "highlights"),
    (r"^src/features/(pipeline)|^scripts/build_coverage|^scripts/validate_coverage|^src/lib/stage4", "pipeline"),
    (r"^src/features/(provenance|review)|^scripts/changelog", "provenance"),
    (r"^src/components/shell|^src/components/(Layout|Site)", "shell-header"),
    (r"^src/features/shell|^src/components/(RouteError|NotFound|Guarded)|^src/App\.tsx|^src/main\.tsx", "shell-features"),
    (r"^src/index\.css|^src/components/fonts|^docs/DESIGN_RULES", "design-css"),
    (r"^src/components/ui\.tsx|^src/components/$|^src/features/$", "design-ui"),
    (r"^src/features/embed|^public/(sw\.js|embed\.js|manifest|robots)|^vite\.config|^index\.html|^public/corpus", "shared-build"),
    (r"^src/components/|^src/lib/", "shared-text"),
    (r"^scripts/qa/flows", "qa-flows"),
    (r"^scripts/qa|^tsconfig|^package\.json", "qa-smoke"),
    (r"^scripts/mirror_tool|^scripts/sync_|^scripts/verify_mirror|^scripts/ci_commit|^scripts/ops/(sync_source|watch_source)|^\.github/workflows/sync", "sync"),
    (r"^scripts/release|^scripts/ops|^\.github", "release-ops"),
    (r"^HANDOFF\.md|^CLAUDE\.md|^README\.md|^docs/(FEATURE_TRACKER|STATUS_REPORT)", "docs-records"),
    (r"^docs/RELEASING", "release-ops"),
    (r"^docs/", "docs-guides"),
]
PATH = re.compile(r"(src/features/[\w-]+(?:/[\w.$-]+)*|src/components/?[\w./-]*|src/lib/[\w./-]+|src/features/|src/[\w.-]+\.(?:tsx?|css)|scripts/[\w./-]*|lovable/[\w./$-]+|supabase/[\w./-]+|docs/[\w./-]*|\.github/[\w./-]+|public/[\w./-]+|index\.html|HANDOFF\.md|CLAUDE\.md|README\.md|package\.json|tsconfig[\w.]*\.json|vite\.config\.\w+)")

# placed by id: findings whose probable_file names no file of this repository, or that belong with a neighbour
PINNED = {
    "A8b-01": "lock-server",      # GitHub visibility: owner; token path of the data proxy
    "A8b-02": "pipeline",         # e-mail addresses in the raw viewer (source part: upstream)
    "A10e-01": "index-a",         # authorship of ten pieces: reviewed list read by the generators
    "A6b-08": "upstream", "A1a-15": "upstream", "A8b-03": "upstream",
    "A2b-24": "index-b", "A2b-13": "index-b", "A2b-14": "index-b", "A2b-25": "index-b", "A2b-32": "index-b",
    "A2b-33": "index-b", "A2b-34": "index-b", "A2b-35": "index-b", "A2b-37": "index-b",
    "A5b-35": "kg-generator", "A6b-16": "docs-guides",
    "A12-02": "shared-text",      # link code printed in purports: RichText
    "A8b-06": "gate-client",      # "no analytics trackers" wording
}
# build_index.py is shared by two builders: findings of these review areas go to index-b
INDEX_B_AREAS = ("A2",)
INDEX_B_WORDS = re.compile(r"letter|recipient|people|person|talk|lecture|Q&A|/qa|question|speaker|graph|network", re.I)


def package_of(f):
    if f["id"] in PINNED:
        return PINNED[f["id"]]
    pf = str(f.get("probable_file") or "")
    for m in PATH.finditer(pf):
        p = m.group(1)
        for rx, pkg in RULES:
            if re.search(rx, p):
                if pkg == "index-a" and (f.get("area") in INDEX_B_AREAS or INDEX_B_WORDS.search(f.get("title", ""))):
                    return "index-b"
                return pkg
    if re.search(r"upstream|zelarhq|source repository", pf, re.I):
        return "upstream"
    return "docs-guides"


def main():
    F = [json.loads(l) for l in FINDINGS.open(encoding="utf-8")]
    by = collections.defaultdict(list)
    for f in F:
        by[package_of(f)].append(f)
    unknown = set(by) - set(PACKAGES)
    assert not unknown, unknown
    rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    print(f"{'package':24} {'all':>4} {'crit':>4} {'high':>4} {'med':>4} {'low':>4} {'ideas':>5}  S/M/L")
    out = {}
    for pkg in PACKAGES:
        fs = sorted(by.get(pkg, []), key=lambda f: (f["kind"] == "idea", rank[f["severity"]], f["id"]))
        c = collections.Counter(f["severity"] for f in fs if f["kind"] != "idea")
        e = collections.Counter(f["effort"] for f in fs)
        print(f"{pkg:24} {len(fs):4} {c['critical']:4} {c['high']:4} {c['medium']:4} {c['low']:4} {sum(f['kind'] == 'idea' for f in fs):5}  {e['S']}/{e['M']}/{e['L']}")
        out[pkg] = {"about": PACKAGES[pkg][0], "owns": PACKAGES[pkg][1], "findings": [f["id"] for f in fs]}
    print(f"{'total':24} {sum(len(v['findings']) for v in out.values()):4}")
    if "--check" not in sys.argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print("wrote", OUT.relative_to(ROOT))


if __name__ == "__main__":
    main()
