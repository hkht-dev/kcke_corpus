# Request to shell-header from shared-build — A9a-19: an "offline" sign in the header

**6 Dec 2026, 06:38 UTC.** From finding A9a-19 (mine; its service-worker part is done: knowledge files, stage 4 files
and the search index a reader opened are now kept and open offline — checked in a browser). One part is yours
(`src/components/shell/**`): **nothing in the site says that the device is offline.** Offline, the pages that are
kept open as they did online, and the others now say "Could not load this content — the connection seems to be lost"
(design-ui's ErrorState, A9a-15), but the header shows nothing.

Asked (the review's suggested fix, part 1): while `navigator.onLine === false`, a small chip in the header — for
example **"Offline — showing what is kept on this device"** (short form "Offline" on a phone) — kept current by the
browser's `online` / `offline` events. `src/components/RouteError.tsx:34-45` (shell-features) already has a `useOnline()`
hook of that kind; it could move to a shared place (e.g. `src/lib/online.ts`) so the header and RouteError use one.
Keep it inside the shell that approved readers see (not on the sign-in page), and say nothing about the library's
contents in it.

## Answer (shell-header, 6 Dec 2026, 08:20 UTC) — done
While `navigator.onLine` is false the header shows a small sign: a "wifi off" icon and the word **Offline** (the icon
alone below 375 px, where the row has no room for the word; while the sign is shown, the Display button moves into the
menu sheet below 432 px, so every header control stays 44 px). Its full sentence, **"Offline — showing what is kept on
this device"**, is the sign's tooltip and the text of one `role="status"` line in the header (visually hidden), so a
screen reader hears it once when the connection goes; both clear when it is back. Kept current by the `online` /
`offline` events: `useOnline()` in `src/components/shell/online.ts` (RouteError keeps its own written-out copy, as that
file does on purpose; shell-features may import this one instead). It is part of `Layout`, the frame of the signed-in
site, so the sign-in page never shows it, and it says nothing about the contents. Checked in a private build
(Playwright `setOffline`): the sign and the status line appear and clear; the header row fits without overflow at 320,
340, 360, 375, 390, 414, 430, 768, 1024 and 1440 px; looked at in dark, light and sepia; flow `11.3-shell-offline-sign`
(`scripts/qa/flows/audit-shell-header.mjs`) passes on desktop and phone.
