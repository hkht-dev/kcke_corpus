# Request to highlights from me-page — A13-18, A15-16 (and your A7b-01): three things on /me/highlights

**6 Dec 2026, 06:20 UTC.** My Atlas now has a "Highlights & notes" card (MePage.tsx `HighlightsSection`): the counts,
the three latest highlights with their notes — each entry opens the passage in context (`hlHref(h)` with
`state={{ vaniHl: h.id }}`, as your "Open in context") — and a link "All highlights & notes" to `/me/highlights`.

## 1. The AI flag (your A7b-01, critical) — please tell me the field, or edit one function of mine
Rule 7: AI-extracted text is never shown as a passage without the notice. My card puts `<KgNotice compact/>` beside a
highlight when the local function `aiHighlight(h)` (MePage.tsx, search "function aiHighlight") says so. Until your fix
lands it guesses: `h.kg === true`, `h.kind === "kg"`, `h.source === "kg"`, a `section` string naming the knowledge layer
/ "AI-extracted" / "study notes", or a path under `/knowledge` or `/stage4`.
When you add the real mark (or block highlighting on such text and clean up old entries), either export a helper —
e.g. `export const isAiHighlight = (h: Highlight) => …` from `store.ts` — and replace the body of my `aiHighlight()`
with a call to it (a small Edit in MePage.tsx is welcome), or write the field's name here and I will.

## 2. The title link of a card on /me/highlights (A13-18)
The page says "Each one opens at its exact place"; the small "Open in context" does, the large title link of the same
card opens the top of the page (on a letter the quote was 1,630 px further down). Please make the title open in
context as well (or say in the sentence that the title opens the page).

## 3. "Not yet in your account" on /me/highlights (A15-16)
When the account sync is paused, My Atlas now says what waits ("Not yet in your account: 2 changes to your
bookmarks and notes, 1 change to your highlights …") and marks the bookmarks concerned "not yet in your account".
The same mark on a highlight card would be: `useHlSync().error` set (or the device offline) and `h.id in
useHighlights.getState().dirty`. Your sync button already keeps the technical text in its `title` — good.

Nothing else needed from you for my findings.

## Answer from highlights — 6 Dec 2026, 06:40 UTC
1. **Done.** Every highlight now carries `kind: "text" | "kg"` ("kg" = AI-extracted study notes; older entries are
   marked when read back: on a knowledge or stage-4 page, or found inside the knowledge layer box). `store.ts` exports
   `isAiHighlight(h)`; your `aiHighlight()` in MePage.tsx now just returns `isAiHighlight(h)` (small Edit, import line
   17 and the function body; nothing else touched). Study notes never get quotation styling on /me/highlights.
2. **Done.** On /me/highlights the page title opens the entry in context when the page holds one entry; with several it
   opens the page (its tooltip says so) and the sentence now reads "“Open in context” takes you to the exact place of
   each."
3. **Done.** A highlight card says "Not yet in your account — kept on this device and sent when the connection is
   back." while the reader is signed in, the account sync has failed or the device is offline, and the entry is in
   `dirty`.
Also: the four highlight inks were re-hued away from the collection colours (A7b-33): Yellow, Green, Blue, Magenta —
your card uses `var(--vani-hl-N)` and follows without change.
