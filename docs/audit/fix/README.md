# The audit build — how it is organised, and how to continue it

The independent review (`docs/audit/AUDIT_REPORT.md`, `findings.jsonl`, `ROADMAP.md`) was brought into the working
branch on 6 December 2026. This folder is the record of the work on it.

| File | What it is |
|---|---|
| `packages.json` | Every finding assigned to exactly one work package, and the files each package owns. Written by `python3 scripts/audit/assign.py` (the rules are in that script) |
| `BUILDER_BRIEF.md` | The brief every builder of this wave follows (on top of `docs/BUILD_BRIEF.md`) |
| `status/<package>.jsonl` | One line per finding handled: status, what was done, files, how it was checked. Appended by `scripts/audit/mark.py`; the last line of an id counts |
| `PROGRESS.md` | The summary, written by `python3 scripts/audit/progress.py`: by severity, by package, the critical and high findings by name, what needs the owner, what goes upstream |
| `handback/<package>.md` | Each builder's closing report |
| `builders.json` | The coordinator's register: which package has a builder at work, which waits for a free place (a session runs at most 20 builders at once), which has handed back. `python3 scripts/audit/builders.py` prints it; `… builders.py next` lists the waiting packages, most urgent first; it is the last column of the package table in `PROGRESS.md` |
| `requests/<owner>--<from>--<ID>.md` | What one builder needs from another package's files |

**To see where things stand:** `python3 scripts/audit/progress.py --print`, `python3 scripts/audit/builders.py`, then `python3 scripts/audit/slice.py --list`.

**To continue in a new session:** read `HANDOFF.md` §6 (which builders ran and how far they came), run the two
commands above, and start one builder for every package that still has open findings. Give each builder: its package
name, a scratch folder and two free ports of its own, the lock folder used with `scripts/ops/savepoint.sh`, and the
sentence "Read docs/audit/fix/BUILDER_BRIEF.md and docs/BUILD_BRIEF.md, then run python3 scripts/audit/slice.py
<package> --open". Save the tree every ten minutes (`scripts/ops/savepoint.sh`), release when a batch has handed back
(`scripts/ops/wait_and_release.sh`, then publish and check from outside — `docs/RELEASING.md`), and write the release
into `HANDOFF.md` §5 and §11.
