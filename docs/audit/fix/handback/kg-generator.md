# kg-generator — hand-back (running record; kept current while the work goes on)

Package: knowledge-layer generator and its checks — owns `scripts/build_kg.py`, `scripts/kg/**`, `src/lib/kg.ts`,
`public/kg/**` (through the generator).

## State

**In progress** (second builder, from 05:50 UTC, 6 Dec 2026). The first builder was stopped at 05:36 UTC by a usage
limit. It had changed nothing in the repository: all its work is a patched working copy of the generator in the scratch
folder `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-generator/work/` (`build_kg.orig.py` = the generator as it is
in the tree; `patches/apply1..5.py` turn it into `build_kg.py`; `rebuild.sh` redoes that), and one full scratch build
of it (`out/kg_full`, `out/full.log`, exit 0). No finding marked yet.

Now: judging the working copy (sound or not), before porting any of it into `scripts/build_kg.py`.

## Done

(nothing yet)

## Left

All 27 findings; 8 requests (index-a A10e-01; kg-panel A5a-05; kg-atlas A5a-07; kg-catalogs A2a-26, A5b-02, A5b-15,
A9c-04; letters-people A5b-32); roadmap U2 step 1; the one real run; validate_kg.py.
