# index-b — hand-back (running record)

Package: index generator — talks, Q&A, letters, people, graph (`scripts/build_index.py` those parts; `scripts/build_graph.py`).
Builder 2 (took over at 05:49 UTC from builder 1, stopped 05:36 UTC by a usage limit; its edits are in commit 22a5f58).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/index-b` — private copy `build_index.py`; outputs `out0` (before
the build), `out2` (real file of 05:33), `out3` (private copy with the page's speaker rules); checks in `b2/`
(`qa_vs_page.mjs`: every Q&A row against the talk page's own `parseTalk`, bundled from `src/features/lectures/lib.ts`;
`cmp_shares.py` + `page_shares.mjs`: words under each speaker, index reader against the page, all 3,854 talks).

## State — 06:30 UTC

- Builder 1's last change (talk turns read from `segments[].text` by the transcript's own marks; text references
  `seg_cites`; old helpers removed) is complete and sound: on its scratch output 15,651 of 15,663 Q&A rows stand on the
  talk page exactly as in the index (question under the named speaker, answer in his next turn).
- In progress (private copy, not yet ported): the talk page's remaining speaker rules in the index reader, so that
  both read every talk alike — reading words ("Translation:", "Purport =") and sentence openings ("And another:") are no
  speaker; " = " marks for names the talk marks with a colon; "**Name**." marks; a crowd's mark holds for its own
  paragraph; the Hindi heading starts anew; plain Devanagari marks only from the reviewed list; the five reviewed places;
  damaged bold marks repaired; a mark whose words begin on the next line; role words ("Kavirāja assistant" is a
  speaker, not a person). Result over all talks: words under Śrīla Prabhupāda — index 9,827,936, page 9,827,745;
  others 2,452,272 / 2,452,440; without a mark 87,376 / 87,380 (before: 9,836,213 / 2,478,342 / 53,840; 115 talks
  differed, 20 by 100 words or more; now 17, none by 100).
- Real run: agreed with index-a — **index-a runs** once both ports are in (`requests/index-a--index-b--real-run.md`).

## Done (not yet marked)

Requests answered in code (already in the real file): `index-b--letters-people--A2b-04` (`letters.json → toSlugs`),
`index-b--letters-people--A10b-07` (`qa/index.json → people`), `index-b--home-journeys-network--A3b-03` (UNKNOWN
file never the first of a recording).

## Left

All 30 findings (see `python3 scripts/audit/slice.py index-b`); marking starts after the scratch checks.
