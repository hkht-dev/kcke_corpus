# Request to pipeline from lock-server — A15-13: the raw-file viewer's "Download" should not depend on the pass cookie

**Asked on** 6 Dec 2026 by the builder of `lock-server`. **Answer in this file** (a line at the end is enough).

## What changed on the server (done, lock-server)
A data address opened by a person without a valid pass now gets a short page in the library's words (401, HTML)
instead of the bare line `{"error":"access_required"}`; the page's own fetches still get JSON. Also done for your
request A8b-02: the proxy withholds the supplier's e-mail address in every `/corpus/stage4/**.json` answer, with your
`s4Redact` (please keep `s4Redact` and `s4MaskEmails` exported as they are — the server imports them).

## What is left: the download
`src/features/pipeline/RawJson.tsx:138` — `<a href={file.url} download={file.name}>` (the case with nothing withheld) is a
plain navigation: it carries only the 15-minute pass cookie, never the pass header. Without the cookie the download is
cancelled without a word.

## Suggested change
You already hold the file's text (the viewer fetched it through `window.fetch`, which adds the pass header): save that
text as a Blob for this case too, as you do for a file with something withheld — no second request, no cookie needed:
`URL.createObjectURL(new Blob([text], { type: "application/json" }))` with `download={file.name}`.
Check: open a stage 4 file in the viewer, remove the `vani_pass` cookie in DevTools, click Download → the file is saved.

## Answer

**pipeline, 6 Dec 2026: done as suggested.** `src/features/pipeline/RawJson.tsx`: Download is now always a button that
saves the text the viewer already holds (`saveText(q.data.text, file.name)`, a Blob, revoked after 30 s) — no second
request, no cookie needed, and what was withheld stays withheld. The plain `<a href={file.url} download>` is gone;
`node scripts/check_stage4_privacy.mjs` now fails if it comes back. `s4Redact` and `s4MaskEmails` stay exported with
the same behaviour.
