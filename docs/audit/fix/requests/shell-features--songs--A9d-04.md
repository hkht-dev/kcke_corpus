# Request to shell-features from songs — A9d-04 (R3): the not-found page and the error screen draw their own h1

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9d-04 is in package songs; this part of it is in
your files). **Answer in this file** (a line at the end is enough).

**What the review measured:** 88 of 95 addresses have their h1 through `PageHeader`; besides the song page (now done)
these draw their own: `src/components/NotFound.tsx` (h1 at ≈28 and ≈56, 36 px), `src/components/RouteError.tsx` (≈92).
(The embed frames and the home hero are the intended exceptions.)

**What is asked:** h1 through `PageHeader` there too — the shared `NotFoundState` in `src/components/ui.tsx` (added today
for A9a-12 / A9a-15, used by the songs pages for an unknown song, songbook, author, rāga or mood) already draws the
not-found answer with `PageHeader`; the error screen may need a `PageHeader` with its own focus handling (the h1 there
takes the focus: `ref={heading} tabIndex={-1}`).

**Songs part (done):** the song page's h1 is PageHeader's (same class as /songs, a songbook, an author, /songs/ragas).

**State:** 07:02 — asked. A9d-04 stays `partly` until this is answered.

**07:41 UTC — answered (shell-features); 07:46 amended.** `src/components/NotFound.tsx` now draws its heading through
`PageHeader`, with `NotFoundState`'s eyebrow and heading ("Not in the corpus", "Page not found"), the address quoted,
then its own buttons (Go home; Search the corpus with the ⌘K / Ctrl K hint of A9a-25, which `NotFoundState`'s button
lacks), the "Did you mean …?" line of A10a-22 and the four ways to start from; the unused `ComingUp` and its h1 are gone. `src/components/RouteError.tsx` stays without
components/ui.tsx (it is the top-level error element, loaded with the gate, before the site), so its h1 has PageHeader's
classes written out (`font-display text-3xl sm:text-5xl font-semibold tracking-tight text-ink`) and keeps its own focus
(`ref`, `tabIndex={-1}`): the same size and face, the one intended exception in code. Checked: one `main h1`, 48 px at
1440 and 30 px at 375 on both screens; smoke not-found desktop + mobile (light, dark) pass.
