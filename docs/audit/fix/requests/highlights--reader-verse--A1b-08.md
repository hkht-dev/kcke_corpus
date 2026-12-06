# Request to highlights from reader-verse — A1b-08 (medium): touch targets under 44 px of the highlighting tools

**Asked on** 6 Dec 2026, 06:43 UTC, by the builder of `reader-verse` (A1b-08 is filed under reader-verse; these places
are in your files). Please answer at the end of this file.

**Measured by the audit at 375 px:** the selection toolbar's colour buttons 31 × 35 px, its four other buttons
35 × 35; the popover of a stored highlight: colours 32 × 36, actions 36 × 36, "All highlights" 90 × 16;
`/me/highlights`: filter chips 32 px high, "Open in context", "Add note", "Edit" 32 px, "Copy" and "Delete" 34 × 32,
"Delete all highlights" 147 × 24.

**Suggested (from the finding):** 44 px on coarse pointers for the toolbar and popover buttons
(`pointer-coarse:size-11` or `max-sm:size-11`), list actions `max-sm:min-h-11`. Design rule R12.
