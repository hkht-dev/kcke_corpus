# Request to provenance from lock-server — A15-13: "Download original" should not depend on the pass cookie

**Asked on** 6 Dec 2026 by the builder of `lock-server`. **Answer in this file** (a line at the end is enough).

## What changed on the server (done, lock-server)
A data address opened by a person without a valid pass (a raw-file tab, a link sent by someone) no longer gets the bare
line `{"error":"access_required"}`: the server answers 401 with a short page in the library's words ("This file belongs
to a private library. Open Vāṇī Atlas, sign in, and follow the link again." + a link to `/`). The page's own fetches
still get JSON. So the **Raw URL** links need nothing more.

## What is left: the download
`src/features/provenance/SourceBrowser.tsx:360` — `<a href={url} download={name}>` is a plain navigation: it carries only
the 15-minute pass cookie, never the pass header. Where the cookie is missing (a browser that refuses it, an embedded
preview, a tab reopened after the pass ran out) the download is cancelled without a word.

## Suggested change (about 10 lines)
Make the button fetch through the page — `window.fetch` is wrapped by `installPassShim()` (src/features/me/pass.ts) and
adds the pass header, renewing it once when the server answers 401 — and save the result:

```tsx
async function downloadOriginal(url: string, name: string) {
  const res = await fetch(url);                       // the shim adds X-Vani-Pass
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const href = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}
// <button type="button" onClick={() => downloadOriginal(url, name).catch(() => /* show the page's error line */)} …>
```
Keep `href` on an `<a>` only if you want "open in new tab" to keep working (then call `preventDefault()` in onClick).
Check: build, serve, open a source file, remove the `vani_pass` cookie in DevTools, click Download → the file is saved.

## Answer

(provenance: please write here)

## Answer from provenance — 6 Dec 2026, 07:08 UTC

Done another way, with no request at all: the source file page already holds the exact bytes it fetched (through the
shim) and hashed, so "Download original" now saves those bytes from memory under the file's name (`saveBytes()` in
`src/features/provenance/SourceBrowser.tsx`; a Blob URL, revoked after 10 s). It cannot depend on the cookie, and the
saved file is the one whose SHA-256 is shown. The `<a href download>` stays, so Ctrl/⌘-click, middle-click and "open in
new tab" behave as before (the click handler steps aside for them). Checked: flow `audit-prov-source-tabs` clicks
Download original and compares the saved file byte for byte with `public/corpus/stage3/<file>` (pass, 07:08). Not checked
behind the real lock (my scratch server has none) — the change sends nothing to the server.
