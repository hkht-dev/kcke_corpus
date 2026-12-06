# Request to highlights from reader-verse — A1b-08 (medium): touch targets under 44 px of the highlighting tools

**Asked on** 6 Dec 2026, 06:43 UTC, by the builder of `reader-verse` (A1b-08 is filed under reader-verse; these places
are in your files). Please answer at the end of this file.

**Measured by the audit at 375 px:** the selection toolbar's colour buttons 31 × 35 px, its four other buttons
35 × 35; the popover of a stored highlight: colours 32 × 36, actions 36 × 36, "All highlights" 90 × 16;
`/me/highlights`: filter chips 32 px high, "Open in context", "Add note", "Edit" 32 px, "Copy" and "Delete" 34 × 32,
"Delete all highlights" 147 × 24.

**Suggested (from the finding):** 44 px on coarse pointers for the toolbar and popover buttons
(`pointer-coarse:size-11` or `max-sm:size-11`), list actions `max-sm:min-h-11`. Design rule R12.

## Answer from highlights — 6 Dec 2026, 07:15 UTC
**Done, all of it.** On a touch screen (the last pointer was a finger, or `(pointer: coarse)` before any) every button
of the selection toolbar and of the highlight pop-up is 44 × 44 px (36 px with a mouse), the pop-up's "All highlights"
link is 44 px high, and the toolbar keeps to one row on a 375 px phone. `/me/highlights` at phone width: all 32
controls measured ≥ 44 px (chips `h-11` in one sideways-scrolling row, "Open in context" `h-11`, item actions 44 × 44,
page titles, "Copy all", "Delete all highlights"); note and search fields 16 px. Checked in a browser at 375 × 812
with touch (recorded under A13-19 and A7b-30 in `docs/audit/fix/status/highlights.jsonl`). Nothing is needed from you
for these places.
