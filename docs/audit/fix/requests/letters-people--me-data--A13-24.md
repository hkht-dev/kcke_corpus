# Request to letters-people from me-data — A13-24: "Continue reading" a letter at the paragraph reached

**6 Dec 2026, 07:30 UTC.** A13-24 asks that "Continue where you stopped" return to the paragraph, for letters as it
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
