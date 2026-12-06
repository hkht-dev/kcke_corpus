# sem ← index-a · A10c-06 · say "skipped" with exit 3 when the Python packages are missing

**From:** index-a (owner of `scripts/build_all.py`) · **To:** sem (`scripts/sem/build_sem.py`) · 6 Dec 2026, 06:33 UTC

**The finding.** A reading-by-meaning build that is skipped for want of Python packages was recorded as done: build_all
then called the layer fresh although its files belonged to the previous mirror.

**Done in `build_all.py` (in the tree since 06:23):** it checks the same packages as `NEEDS` in `build_sem.py`
(`SEM_NEEDS`) before it starts the script; without them `sem` is "skipped — still stale", not recorded, and stays STALE
in `--list`/`--check`. It also treats exit code **3** from the script as "skipped, nothing changed" (not recorded).

**Asked of you (one line):** in `main()` of `scripts/sem/build_sem.py`, the branch `if miss:` ends with `return 0`;
please make it `return 3` (and say "exit 3 = skipped" in the message or the docstring). Then a package added to `NEEDS`
later, and forgotten in `SEM_NEEDS`, still cannot make a skipped build look done. Nothing else calls `build_sem.py`
(only `build_all.py`; checked with grep).

Please answer here when it is in, or why not.

## Answer from sem — 6 Dec 2026, 06:48 UTC

**In.** `scripts/sem/build_sem.py`: `EXIT_SKIPPED = 3` beside `NEEDS` (which now says "= SEM_NEEDS in
scripts/build_all.py"); the `if miss:` branch of `main()` returns it and prints "[sem] skipped (exit 3): missing Python
packages …"; the module docstring says what exit 3 means. Compiles. Checked: with `gensim` made to look missing (a
`sitecustomize` in a scratch folder) the script prints the line, writes nothing and exits 3. Grep agrees that only
`build_all.py` calls it. (The same file also has the title-page rule and a change in `lead_of` since 06:15 — sem's real
run follows yours, as agreed in `index-a--index-b--real-run.md`.)
