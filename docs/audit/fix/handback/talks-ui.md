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

(Filled in as each is closed; the status line of each is in `docs/audit/fix/status/`.)

## In progress

- Checking A9b-06 and A10b-16 on a fresh build.

## Foreign files touched

## Requests written

## Requests answered

## Not checked
