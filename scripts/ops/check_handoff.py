#!/usr/bin/env python3
"""Does the hand-over still work? Every file, folder and command that HANDOFF.md (and the other guides given) names
must exist here, and every script it tells a session to run must at least parse. A guide that names a script which
was renamed or removed is found here, not by the next session at the moment it needs it.

    python3 scripts/ops/check_handoff.py [HANDOFF.md docs/RELEASING.md …] [--quiet]

Read-only: it runs nothing named in the guides, it only looks — paths in `backticks` that start with a folder of this
repository (scripts/, docs/, src/, lovable/, supabase/, public/, data/, .github/); commands in backticks or code
blocks (`bash scripts/…`, `python3 scripts/…`, `node scripts/…`, `npm run <name>`); a script must parse: bash -n,
Python's compile(), node --check. Names with placeholders (<…>, *, {a,b}, …) are skipped. Exit code 0 = everything
named exists (and parses), 1 = something is missing or does not parse, 2 = cannot run. The last line starts with
"RESULT:". scripts/ops/doctor.sh runs it.
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOP = ("scripts/", "docs/", "src/", "lovable/", "supabase/", "public/", "data/", ".github/")
PLACEHOLDER = re.compile(r"[<>*{}…–]|\.\.\.|\$|\.tmp\b|\.old\b")      # placeholders, ranges, a generator's temporary folders
PLANNED = re.compile(r"not done|to do|next|waiting|plan", re.I)    # a section that names files still to be made
# the other two clones a session has side by side (HANDOFF.md §3): a name may be a file of theirs
CLONES = {"the source clone": os.environ.get("SOURCE_DIR") or os.path.join(ROOT, "..", "kkce-kg-poc"),
          "the Lovable clone": os.environ.get("LOVABLE_DIR") or os.path.join(ROOT, "..", "v-atlas")}
CMD = re.compile(r"(?:^|[\s;&|(])(bash|sh|python3|python|node)\s+(?:-[\w-]+\s+)*((?:\./)?(?:scripts|lovable|docs)/[^\s`'\"|;&)]+)")
NPM = re.compile(r"\bnpm run ([\w:.-]+)")


def code_spans(text):
    """Text inside `backticks` and inside ``` blocks."""
    out = []
    for block in re.findall(r"```[^\n]*\n(.*?)```", text, re.S):
        out.extend(block.splitlines())
    text = re.sub(r"```[^\n]*\n.*?```", "", text, flags=re.S)
    out.extend(re.findall(r"`([^`\n]+)`", text))
    return out


def parses(path):
    """None when the script parses, else the first line of the complaint."""
    try:
        if path.endswith(".sh"):
            r = subprocess.run(["bash", "-n", path], capture_output=True, text=True, timeout=30)
        elif path.endswith(".py"):
            with open(path, encoding="utf-8") as fh:
                compile(fh.read(), path, "exec")
            return None
        elif path.endswith((".mjs", ".cjs", ".js")):
            r = subprocess.run(["node", "--check", path], capture_output=True, text=True, timeout=60)
        else:
            return None
    except SyntaxError as e:
        return f"{e.msg} (line {e.lineno})"
    except (OSError, subprocess.SubprocessError) as e:
        return f"could not check: {e}"
    if r.returncode != 0:
        lines = [x for x in (r.stderr or r.stdout).splitlines() if x.strip()]
        return lines[0] if lines else f"exit {r.returncode}"
    return None


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    quiet = "--quiet" in sys.argv
    guides = args or ["HANDOFF.md"]
    try:
        scripts = json.load(open(os.path.join(ROOT, "package.json"), encoding="utf-8")).get("scripts", {})
    except (OSError, ValueError) as e:
        print(f"check_handoff: cannot read package.json: {e}\nRESULT: could not run")
        return 2
    paths, cmds, npm = {}, {}, {}
    for g in guides:
        gp = os.path.join(ROOT, g)
        try:
            text = open(gp, encoding="utf-8").read()
        except OSError as e:
            print(f"check_handoff: cannot read {g}: {e}\nRESULT: could not run")
            return 2
        for sec in re.split(r"\n(?=## )", text):
            where = f"{g} {sec.splitlines()[0][3:40].strip()}" if sec.startswith("## ") else g
            planned = sec.startswith("## ") and bool(PLANNED.search(sec.splitlines()[0]))
            for span in code_spans(sec):
                for m in CMD.finditer(span):
                    p = m.group(2)[2:] if m.group(2).startswith("./") else m.group(2)
                    if not PLACEHOLDER.search(p):
                        cmds.setdefault(p.rstrip(".,:"), where)
                for m in NPM.finditer(span):
                    npm.setdefault(m.group(1), where)
                for tok in re.split(r"[\s,;()=\"']+", span):
                    tok = tok.rstrip(".,:")
                    if tok.startswith(TOP) and not PLACEHOLDER.search(tok) and "://" not in tok:
                        paths.setdefault(tok.split("#")[0].split(":")[0], (where, planned))
    bad = []
    for p, (g, planned) in sorted(paths.items()):
        if os.path.exists(os.path.join(ROOT, p)):
            if not quiet:
                print(f"ok       {p}")
            continue
        other = [k for k, d in CLONES.items() if os.path.exists(os.path.join(d, p))]
        if other:
            if not quiet:
                print(f"ok       {p}  (in {other[0]})")
        elif planned:
            print(f"planned  {p}  (named in {g} as work still to do)")
        else:
            bad.append(f"MISSING  {p}  (named in {g})")
    for p, g in sorted(cmds.items()):
        full = os.path.join(ROOT, p)
        if not os.path.isfile(full):
            if p not in paths:
                bad.append(f"MISSING  {p}  (a command in {g})")
            continue
        why = parses(full)
        if why:
            bad.append(f"BROKEN   {p}  (a command in {g}): {why}")
        elif not quiet:
            print(f"parses   {p}")
    for n, g in sorted(npm.items()):
        if n not in scripts:
            bad.append(f"MISSING  npm run {n}  (named in {g}; not in package.json)")
        elif not quiet:
            print(f"ok       npm run {n}")
    for b in bad:
        print(b)
    total = len(paths) + len(cmds) + len(npm)
    if bad:
        print(f"RESULT: {len(bad)} of {total} names in {', '.join(guides)} are missing or broken — repair the guide or the file")
        return 1
    print(f"RESULT: all {total} files, folders and commands named in {', '.join(guides)} are here ({len(cmds)} scripts parse)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
