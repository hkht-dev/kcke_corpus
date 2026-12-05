#!/usr/bin/env python3
"""scripts/qa/chunkgraph.py <assets dir> <entry chunk regex> [--dyn <regex of dynamic chunks also loaded>] — static import closure of a built entry.
Prints how many chunks and gzip bytes the browser must fetch before the entry can run."""
import sys, re, os, gzip, json
d = sys.argv[1]; entry_re = re.compile(sys.argv[2])
dyn_re = re.compile(sys.argv[sys.argv.index('--dyn') + 1]) if '--dyn' in sys.argv else None
files = {f for f in os.listdir(d) if f.endswith('.js')}
src = {f: open(os.path.join(d, f), encoding='utf-8', errors='replace').read() for f in files}
STAT = re.compile(r'(?:import|export)\s*(?:[\w$*{},\s]*?\s*from\s*)?["\']\./([\w$.\-]+\.js)["\']')
DYN = re.compile(r'import\(\s*["\']\./([\w$.\-]+\.js)["\']\s*\)')
def stat(f):
    s = src[f]; dyn = set(DYN.findall(s))
    out = set()
    for m in STAT.finditer(s):
        # skip matches that are really dynamic import("./x.js")
        if s[max(0, m.start()):m.start() + 7].startswith('import(') : continue
        out.add(m.group(1))
    return {x for x in out if x in files}, {x for x in dyn if x in files}
def closure(roots):
    seen = set(); stack = list(roots)
    while stack:
        f = stack.pop()
        if f in seen: continue
        seen.add(f); st, _ = stat(f); stack.extend(st - seen)
    return seen
gz = lambda f: len(gzip.compress(src[f].encode('utf-8'), 6))
entries = [f for f in files if entry_re.search(f)]
print('entry:', entries)
cl = closure(entries)
extra = set()
if dyn_re:
    extra = closure([f for f in files if dyn_re.search(f)]) - cl
tot = sum(gz(f) for f in cl); 
print(f'static closure: {len(cl)} chunks, {tot/1024:.1f} KiB gzip, {sum(len(src[f]) for f in cl)/1024:.1f} KiB raw')
if dyn_re: print(f'+ dynamic ({dyn_re.pattern}) adds: {len(extra)} chunks, {sum(gz(f) for f in extra)/1024:.1f} KiB gzip')
big = sorted(cl | extra, key=gz, reverse=True)[:22]
for f in big: print(f'  {gz(f)/1024:7.1f} KiB  {f}{"  (dyn)" if f in extra else ""}')
# (no file is written)
