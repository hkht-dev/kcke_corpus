# index-b — hand-back (running record)

Package: index generator — talks, Q&A, letters, people, graph (`scripts/build_index.py` those parts; `scripts/build_graph.py`).
Builder 2 (took over at 05:49 UTC from builder 1, stopped 05:36 UTC by a usage limit; its edits are in commit 22a5f58).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/index-b` (private copy `build_index.py`, outputs `out0` = before
the build, `out2` = the real file at 05:33).

## State — 05:50 UTC

- In progress: judging the last change of builder 1 (talk turns read from `segments[].text`; text references
  `seg_cites`; old helpers removed). The real file and the private copy are identical; the real file compiles.
- No real run into `public/` yet. No finding marked yet.

## Done

(none marked yet)

## Left

All 30 findings (see `python3 scripts/audit/slice.py index-b`).
