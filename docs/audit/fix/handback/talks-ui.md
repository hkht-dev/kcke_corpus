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
- A2a-06 fixed (06:44) — a 404 is asked for once (`src/lib/data.ts`), the "Talk not found" state keeps the full height.
- A13-11 fixed (06:46) — sticky bar flush under the header (both when the header shows and when it is away), no
  button outside the bar down to 320 px with text spacing.
- A10b-08, A2a-22 fixed (07:00) — "Questions asked in this talk" card, `/qa?talk=<id>`.
- A13-09, A13-23 fixed (07:01) — "More about this talk" sheet.
- A12-13 fixed (07:02) — talk, letter and song pages print clean (small Edits in LetterPage, SongPage).
- A10b-02 fixed (07:05) — the recording's file name on the talk page and in the sheet.

## In progress

- 07:05 — next: A2a-32 (small targets on /qa at 375 px), A9b-23 (text spacing: the talk page part is fixed and
  measured; the truncated texts of other pages go to their owners), A10b-38 (check the three parts, then mark),
  A9c-13 (long talk: measure long tasks first). Then the behaviour test, flows, smoke, hand-back.
- My checks run on a COPY of the tree (`shadow.sh` in the scratch folder) because the real build fails on two other
  builders' half-written exports (`me/sync.ts` claimDevice, `search/pagefind.ts` firstOfKind); in the copy those two
  get no-op stand-ins. The real tree is never touched by it.

## Foreign files touched

## Requests written

## Requests answered

## Not checked
