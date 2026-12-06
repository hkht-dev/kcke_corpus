# Hand-back — talks-ui (talk list, talk page, Q&A page)

**Status: in progress (second builder, started 6 Dec 2026 05:47 UTC).** Running record, kept current while working,
so that a next builder can start from here.

Owns `src/features/lectures/**` except `lib.ts` and `Transcript.tsx` (talks-text). Scratch:
`/tmp/claude-0/s/770239987828/scratchpad/w5/talks-ui` (build script `build.sh`; browser checks `repro.cjs`, `kbd.cjs`,
`focus2.cjs`, `shots.cjs`). Ports 5302 (build of the tree) and 5303 (build of the tree at the start, for before/after).

## Where the first builder stopped (05:36 UTC, usage limit)

- Marked fixed: A2a-02, A2a-23, A2a-29, A2a-04, A2a-11.
- In the tree, not yet marked: focus outline on the pill-shaped select menus (`PILL_FOCUS` in the new
  `src/features/lectures/controls.ts`; one-class Edits in six foreign files) for A9b-06; the shared switch over the
  three question pages (new `src/features/lectures/QuestionSwitch.tsx`, placed on /qa, /knowledge/asked,
  /knowledge/questions) for A10b-16 / A10b-38; `/qa?talk=<id>` and `/qa?who=<person slug>`; year chips on a phone
  for A2a-32; new `src/features/lectures/questions.ts` (questions of one talk) meant for A2a-22 / A10b-08.
- It stopped right after the six foreign one-class Edits and the switch on the two knowledge pages, while measuring
  focus before/after.

## Findings

(The status line of each is in `docs/audit/fix/status/talks-ui.jsonl`.)

- A9b-06 fixed (06:00) — focus outline on every pill select menu named, the Save button and the knowledge-file link;
  measured pixel by pixel, old build vs new, three themes.
- A10b-16 fixed (06:10) — the question switch on the three pages; one name for /qa ("Questions people asked") in the
  menu, shortcut list, home tile, My Atlas and the atlas button; the /qa eyebrow says what the page is.

## In progress

- Talk page (`LecturePage.tsx`), one pass for: A10b-08 / A2a-22 (questions of the talk, new `TalkQuestions.tsx`),
  A13-09 / A13-23 ("More about this talk" sheet from the sticky bar, new `TalkMore.tsx`), A13-11 and A9b-23 (sticky
  bar flush under the header; the part menu shrinks), A2a-06 (unknown id), A12-13 (print), A10b-02 (recording name),
  A2a-32 (the last small targets), sem's request A9d-09 (transcript measure 41rem).

## Foreign files touched

## Requests written

## Requests answered

## Not checked
