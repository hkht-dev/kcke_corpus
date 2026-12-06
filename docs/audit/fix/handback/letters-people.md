# Hand-back — letters-people (Letters, recipients, people pages)

**State: in progress** (second builder; the first was stopped at 05:36 UTC by a usage limit, its edits saved in
commit 22a5f58). This file is kept current while the work goes on: if this builder is stopped too, start from here.

Package: owns `src/features/letters/**`. Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/letters-people`,
ports 5304 (the build of the tree) and 5305 (`dist0`, the build of 218e415, for before/after).

## Where the work stands

| Finding | State | Note |
|---|---|---|
| A12-04 | checking | parser moved to `letterText.ts` (no runtime import); whole-corpus check of the first builder: 6,582 of 6,582 letters identical |
| A10b-06 | checking | `ConstellationLink` in parts.tsx; letter, person, talk, place pages; People → Network button |
| A10b-07 | checking | person page reads `qa/index.json → people`; index-b asked (request file) |
| A5b-32 | checking | person page reads `kg/asked/index.json → people`; kg-generator asked |
| A2b-04 | checking | Recipient picker from people.json; index-b asked for `toSlugs` |
| A2b-11 | checking | long addressee: heading clamped to two lines, breadcrumb clipped, full line at the head of the letter |
| A9c-06 | checking | one Intl.DateTimeFormat per form; search text built lazily |
| A10b-14 | checking | one spelling per person on a screen (`sameSpelling`) |
| A2a-12 | open | FacetRow label width 4.75 → 6.25 rem already in the tree; to be checked at 1440 px |
| A2b-09 | checking | calendar years: one Tab stop, arrows move; empty years not offered; "1 letter" |
| A2b-10 | checking | calendar year labels plain text on phones; stamp 12 px |
| A2b-21 | checking | airmail stripe in the letters colour only |
| A2b-22 | checking | "Smt. & Sri …" sorts under S |
| A2b-40 | checking | person toolbar one row on a phone |

## In progress

Step 1 (05:50–): re-check what the first builder left.
- Done: whole-corpus parser check on the real `letterText.ts` (scratch `fid/check.mjs`): 6,582 of 6,582 letters
  identical, 8,882,705 characters. Two guards added to `parseLetter` (a salutation or closing that the text does not
  hold at its place is no longer printed from the metadata; 0 letters concerned today, re-checked: identical).
- Done: niceDate old vs new over all 2,300 distinct letter dates: 0 differences; 487 ms → 9.5 ms (Node).
- Done: fresh build `dist` (05:52), served on 5304.
- Done: page-level check of 369 letter pages in Chromium (the 54 of the review, 132 whose parse changed, 120 random):
  369 of 369 hold their file's text character for character (white space aside), no console error
  (`br2/pagetext2.mjs` → `br2/sample_run2.log`).
- Done (06:12): the behaviour flows are in the repository: `scripts/qa/flows/audit-letters-people.mjs` (10 flows,
  one per finding; picked up by `scripts/qa/flows.mjs` by name). On 5304: desktop 10 of 10 pass but one skipped
  (`audit-people-asked`: the counts are not in the index yet), phone 8 of 8 pass (2 desktop-only skipped); with
  `11.6-letters`. On the build before the fixes (5305) 7 of 8 fail, and the toolbar flow fails there on a phone.
- Done: /letters old vs new build, 3 runs each alternating (load ≈ 80): 6,604 `toLocaleDateString` calls before the
  list → 0 (44–326 cached `format` calls); longest task 4.0–6.1 s → 1.0–1.9 s; list usable 8.3–11.0 s → 5.0–6.6 s.
- Done: at 375 and 1440 px in light, dark and sepia: stamp text 12/16/20 px (no 11 px); the airmail stripe holds
  only the letters colour and its tint (no books colour); no year buttons in the calendar at 375 (28 at 1440, the
  years with letters). The Year picker's button measured 42 px at 375 (the pill is 44 px, its border takes 2):
  `max-sm:h-11` added to the button in `parts.tsx` (06:26).
- Done: headings of 201 long-addressee letters (`br/h1all.mjs`): at 375 px at most 2 lines (72 px), breadcrumb one
  line (20 px), no sideways scroll, 2 clamped with an ellipsis (their full line at the head of the letter); at 1440 px
  every heading on one line. Smoke test of /letters, a letter, /people, a person, the embed and the two "missing"
  pages in 3 themes × desktop and phone: 42 of 42.
- Done (06:42), request of the fidelity builder (`requests/letters-people--fidelity--U16.md`, release stage
  "fidelity"): the postscript's label ran into its first word in the page's text ("P.S.Also", 680 letters) — a margin
  stood where a space belongs. `LetterBody` (LetterPage.tsx) now writes a real space; a postscript that opens with a
  verse no longer loses its label. `node scripts/qa/fidelity/letters.mjs`: PASS, 6,582 letters, 0 differences, exit 0.
  The flow `audit-letters-text` now also checks the space after the label.
- Running: a fresh build of the tree with that change (`dist3`), then the flows again on it.
- Judged the first builder's change to the closing (`closingStart` in `letterText.ts`): sound. In 69 letters the file's
  `closing_signature` begins mid-sentence ("… engaged | in the service of the Lord. …") and the old page set the rest
  of the letter in the italic sign-off; now no sentence is cut. The 37 closings that differ from the file's mark are
  all real formulas ("Your ever well wisher," ×11, "Yours obediently,", "Respectfully yours," …; `fid/closingline.mjs`).
- Note written: `requests/shared-text--letters-people--A9c-06.md` (the same formatter pattern in `fmtDate`; not edited).

## Requests written (by the first builder, 05:05–05:20 UTC)

- `requests/index-b--letters-people--A2b-04.md` — `toSlugs` on letter stubs. No answer yet.
- `requests/index-b--letters-people--A10b-07.md` — `people` counts in `index/qa/index.json`. No answer yet.
- `requests/kg-generator--letters-people--A5b-32.md` — `people` counts in `kg/asked/index.json`. No answer yet.
- `requests/talks-ui--letters-people--A10b-07.md` — `/qa?who=<slug>`: answered "built" 05:20.
- Notes (nothing to answer): `talks-ui--…--A10b-06.md`, `timeplace-places--…--A10b-06.md` (answered: kept),
  `home-journeys-network--…--A10b-06.md`.

## Foreign files touched (by the first builder)

- `src/features/lectures/LecturePage.tsx` (ConstellationLink in the rail), `src/features/timeplace/PlacePage.tsx`
  (ConstellationLink in the heading), `src/features/network/lib.ts` (`export` on NODE_MIN_ITEMS),
  `scripts/qa/flows/lists.mjs` (letters flow).
