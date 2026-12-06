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
