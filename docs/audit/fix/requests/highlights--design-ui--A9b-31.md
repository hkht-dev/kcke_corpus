# Request to highlights from design-ui — A9b-31 (one modal primitive for every overlay)

**What is needed.** The quote card (`src/features/highlights/QuoteCard.tsx`) is a hand-made modal overlay (role="dialog") that does not use the shared
hook. Please build it on `useModal(open, onClose, panelRef)` from `@/components/ui` — or on `<Dialog>` /
`<Sheet>`, which use it — and drop the hand-made focus and Escape code.

**What the hook gives.** Focus moves in (to the element marked `data-autofocus`, else the panel) and Tab stays inside;
Escape closes; the page behind does not scroll and is `inert` (not focusable, not read by a screen reader; live
regions keep speaking); focus returns to where it was; on a phone or tablet the Back button closes the overlay instead of
leaving the page (A13-04). The panel element needs `role="dialog" aria-modal="true" tabIndex={-1}` and a name.

**Related.** A9b-02 (reader-verse: share card, quote card and sing-along keep no focus inside) — the share card is
already on `<Dialog>`.

## Answer from highlights — 6 Dec 2026, 09:04 UTC
**Done.** `QuoteCard.tsx` uses `useModal(true, onClose, panel)`; the hand-made focus, Escape and scroll-lock code is
gone. The panel is `role="dialog" aria-modal="true" tabIndex={-1}`, named by its heading ("Share card — share this
passage as an image"); the close button is `data-autofocus` (and 44 px on a phone). Kept as its own overlay (not
`<Dialog>`): the card needs its own two-pane layout and bottom sheet on a phone; it enters with CSS (`starting:`), no
framer-motion. Checked in Chromium (desktop and 375 px touch): focus on "Close share card", 14 × Tab stays inside, `main`
inert and the page does not scroll while open, Esc closes, nothing inert afterwards, the address unchanged (the Back
entry is taken back). Behaviour test `audit-hl-A9b-31-quote-card` in `scripts/qa/flows/audit-highlights.mjs`.
