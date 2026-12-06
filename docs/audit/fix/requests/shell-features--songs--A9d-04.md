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
