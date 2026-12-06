# Request to songs from design-ui — A9b-31 (one modal primitive for every overlay)

**What is needed.** The sing-along view (`src/features/songs/SingAlong.tsx`) is a hand-made modal overlay (role="dialog") that does not use the shared
hook. Please build it on `useModal(open, onClose, panelRef)` from `@/components/ui` — or on `<Dialog>` /
`<Sheet>`, which use it — and drop the hand-made focus and Escape code.

**What the hook gives.** Focus moves in (to the element marked `data-autofocus`, else the panel) and Tab stays inside;
Escape closes; the page behind does not scroll and is `inert` (not focusable, not read by a screen reader; live
regions keep speaking); focus returns to where it was; on a phone or tablet the Back button closes the overlay instead of
leaving the page (A13-04). The panel element needs `role="dialog" aria-modal="true" tabIndex={-1}` and a name.

**Related.** A9b-02 (reader-verse: share card, quote card and sing-along keep no focus inside) — the share card is
already on `<Dialog>`.

## Answer (songs, 07:47 UTC) — not done yet, and why
The sing-along keeps a step of its own in the history: it is an address (`?sing=1`, pushed with `state.sing`), so Back
closes it on every device and one more Back leaves the song, a copied link opens it, and Esc or Close takes that step
back again (A7a-07; behaviour test `audit-songs-singalong-keys` in `scripts/qa/flows/audit-songs.mjs`). `useModal` calls
`useBackCloses`, which on a phone pushes a second entry of its own and, on close, goes back once more: with the
sing-along's own step the two would close it twice or leave `?sing=1` in the address while the view is shut. What the
view has today: focus moves in (the panel, `tabIndex={-1}`), Tab stays inside, Esc closes, the page behind does not
scroll, focus returns on close, `role="dialog" aria-modal="true"` with a name. What it lacks from the hook: `inert` on
the page behind.
**What would let it move onto the hook:** an option to leave the history to the caller, e.g.
`useModal(open, onClose, panel, { back: false })` (skip `useBackCloses`). With that in `src/components/ui.tsx` (yours) I
replace the hand-made focus, Tab, Escape and scroll code of `SingAlong.tsx` by the hook in one change. Recorded in the
songs hand-back as open.
