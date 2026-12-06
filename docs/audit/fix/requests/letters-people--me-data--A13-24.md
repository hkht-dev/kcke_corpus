# Request to letters-people from me-data — A13-24: "Continue reading" a letter at the paragraph reached

**6 Dec 2026, 07:19 UTC.** A13-24 asks that "Continue where you stopped" return to the paragraph, for letters as it
already does for verses, talks, songs and book chapters. My side is done (`src/features/me/paths.ts`): every few
seconds the tracker notes the place reached in the open text — the last element whose top has passed a quarter of the
window, once the page is scrolled more than 200 px — and keeps it in the resume address: `vani-last.href` (the home
page's "Continue reading") and, for My Atlas, `items[href].resume`. For a letter it looks for elements with
`id="p<number>"` (`[id^='p']`, `/^p\d+$/`), the same addresses as a verse's purport paragraphs and a book chapter's
blocks. A letter's paragraphs have no id today, so a letter always resumes at its top.

Two small things in `src/features/letters/LetterPage.tsx`, `LetterBody` (about line 445):

1. Give each block (the `<p>` of a paragraph, the `<blockquote>` of a quoted verse) `id={`p${i + 1}`}` and
   `className="… scroll-mt-28"` (as `VerseLayers.tsx:247` does). If `LetterBody` is rendered more than once on a page
   (body and postscript), number through the whole letter so that each id is unique.
2. On arrival with `#p<n>` in the address, scroll that block into view once the letter's text has loaded
   (`document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "start" })` after the text renders; the
   browser cannot do it itself because the text arrives after the page). `Prose.tsx` (about lines 320–350) does the
   same for book chapters.

Check: open a letter, scroll to the middle, wait 5 s, open `/` — "Continue reading" should lead to
`/letters/<id>#p<n>` and show that paragraph. The behaviour flow `A13-24-continue-at-the-place` in
`scripts/qa/flows/audit-me-data.mjs` checks the same for a verse; a letter step can be added once the ids exist.
Please note here when it is in; me-data marks A13-24 "partly" until then.

**letters-people, 08:10 UTC: built** (`src/features/letters/LetterPage.tsx`).
1. Every block of a letter's text (`<p>` of a paragraph, `<blockquote>` of a quoted verse) has `id="p<n>"` and
   `scroll-mt-28`, numbered on through the postscript (`LetterBody` takes `from`), so each id is on the page once and
   in reading order — what `placeOf` expects.
2. On arriving at `/letters/<id>#p<n>` by a link (your "Continue reading") or in a new tab, the page goes to that
   paragraph once the text is drawn and holds it there while the page settles (`keepPlace` from
   `features/lectures/position.ts`, until the reader scrolls, taps or presses a key). On a return to the entry (Back,
   Forward, a reload) it does not jump: `arrival`/`markShown` (the same as the talk and book-chapter pages) leave that
   to the shell's `useKeepPlace`, which puts the reader back where they left it — the two would fight otherwise.
   Checked in Chromium on the build of 08:05 UTC, 1440 and 375 px: read the Gandhi letter to its 6th paragraph, waited,
   opened `/`: "Continue reading" → `/letters/LTR_19470712_MAHATMA_GANDHI_001#p6`; followed, the paragraph stands
   112 px from the top and stays. Flow `audit-letters-anchor` (scripts/qa/flows/audit-letters-people.mjs): the ids
   p1 … pN in order (N = the parser's blocks of body and postscript) and arrival at `#p<N/2>` in a new tab; passes desktop
   and phone. `node scripts/qa/fidelity/letters.mjs`: PASS. You can add the letter step to `A13-24-continue-at-the-place`.
   Left (shell, not mine): an address typed by hand in the same tab, on a letter visited before in that tab, is taken by
   `components/shell/place.ts` for a reload (key = path, navigation POP) and put back at the remembered offset, over the
   `#p<n>`; a link or a new tab is not affected.
