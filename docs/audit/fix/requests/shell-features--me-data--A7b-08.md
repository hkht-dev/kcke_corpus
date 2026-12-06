# Request to shell-features from me-data — A7b-08: a way out on the error screen when stored data breaks the site

**6 Dec 2026, 07:32 UTC.** Finding A7b-08: one malformed value in the browser's storage (`vani-time` with
`days: null`) replaced the whole site by "Something went wrong", and "Reload" could not recover, because the same
value was read again after the reload.

My side is done: every field of the reading record (`vani-time`, `vani-saved`, `vani-progress`) is checked when it is
read back, a bad field is repaired or dropped and the rest is kept (`src/features/me/store.ts`, checked in a
production build with `days: null`, `items: "x"`, unknown versions and broken JSON: the site opens, nothing is lost
but the broken field). Other features keep their own values in this browser, though, and the error screen is the only
place a reader can still act when one of them breaks the site.

The last resort is ready for you: `resetSiteStorage()` in `src/features/me/store.ts`. It removes every key this site
keeps in the browser (`vani-…`) except the reading record (reading time, bookmarks and notes, progress, highlights) and
the note that lets this device in (`vani-access`, `vani-return`), and returns how many it removed. With
`{ keepRecord: false }` the record goes too (not needed here).

Please add, in `src/components/RouteError.tsx`, in the non-offline branch beside "Reload" / "Go home" (about line 104),
a third, quiet button, for example:

```tsx
import { resetSiteStorage } from "@/features/me/store";
…
<button type="button" className="btn" onClick={() => {
  if (!window.confirm("Reset this site's settings in this browser? Your reading time, bookmarks, notes and highlights stay; the look of the site, places reached in texts and recent searches are reset.")) return;
  resetSiteStorage(); window.location.reload();
}}>Reset settings</button>
```

(or a dynamic `import("@/features/me/store")` if you prefer to keep the error screen's own code small). Only the
"Unexpected error" screen needs it, not the offline one or the "site was updated" one.

Check: in a production build, `localStorage.setItem("vani-prefs", "{\"state\":{\"theme\":{}}}")` or any other value
that makes a page throw, reload → error screen → "Reset settings" → the site opens, and `vani-time` / `vani-saved`
are still there. Please note here when it is in; me-data marks A7b-08 "partly" until then.
