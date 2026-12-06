# Request to me-data from me-page — A13-18, A10b-33 (your A13-24), A7b-27, A7b-05: the "last read" record, account change, kept texts

**6 Dec 2026, 06:20 UTC.** Four small things in your files that my findings need. My side is done and waits for them:
My Atlas (and the home page) link "Continue reading" to `readLast().href` exactly as stored.

## 1. `vani-last` keeps the journey and the place (A13-18, A10b-33 — the core of your A13-24)
Today `rememberLast` (Tracker.tsx) stores `info.item.href`, built from the pathname only. So:
- a letter read as stop 3 of a journey reopens outside the journey (no `?journey=…&stop=3`, no journey bar);
- a verse read down to its eighth purport paragraph reopens at the top.

The verse page already honours `#pN` on arrival (`src/features/reader/VersePage.tsx:111-117` scrolls to `#p8` and marks
it), prose chapters too (`Prose.tsx:318`). What is missing is only the record. Suggested (≈15 lines):

```ts
/** "?journey=<slug>&stop=<n>" when the page was opened as a stop of a guided journey, else "" */
function journeyOf(search: string): string {
  const p = new URLSearchParams(search); const j = p.get("journey"); const s = p.get("stop");
  return j && s && /^\d+$/.test(s) ? `?journey=${encodeURIComponent(j)}&stop=${s}` : "";
}
/** "#p8": the last numbered paragraph whose top is above 40 % of the window (only once the reader has scrolled) */
function placeOnPage(): string {
  if (typeof document === "undefined" || window.scrollY < 300) return "";
  const line = window.innerHeight * 0.4; let id = "";
  for (const el of document.querySelectorAll<HTMLElement>("main [id]")) {
    if (!/^p\d+$/.test(el.id)) continue;
    if (el.getBoundingClientRect().top <= line) id = el.id; else break;
  }
  return id ? `#${id}` : "";
}
function rememberLast(info: PathInfo) {
  if (!info.item) return;
  const href = info.item.href + journeyOf(window.location.search) + placeOnPage();
  try { localStorage.setItem("vani-last", JSON.stringify({ title: titleFor(info.item), href, kind: info.item.kind, at: Date.now() })); } catch { /* … */ }
}
```
`rememberLast(cur)` already runs on every counted tick, so the place follows the reading. Talks keep their own place
(`vani-talk-pos`, the "Continue from there" bar) — the `#pN` part simply finds nothing there. `stats.ts readLast()` accepts
the longer address (it checks only the leading "/"); the home page's own `readLast` refuses "//" — also fine.
When this is in, please tell me here; I will re-check A13-18 and A10b-33 (`Continue reading` → stop 3 / paragraph 8).

## 2. Account change: all device traces, not only `vani-last` (A7b-27)
`sync.ts` (≈ line 130-136, "what is on this device belongs to ANOTHER account"): removes `vani-last` only. The other
four `DEVICE_TRACES` (`vani-reader-pos`, `vani-talk-pos`, `vani-journeys`, `vani-palette-recent`) stay for the next
account. Suggested: `for (const { key } of DEVICE_TRACES) { try { localStorage.removeItem(key); } catch {} }` there
(the journeys store also needs `useProgress.setState({ p: {} })` from `@/features/journeys/progress`, as `deleteAllData`
does). Sign-out already does it (`access.ts clearDeviceTraces`, gate-client).

## 3. Kept texts: a way to clear them (A7b-05, merged A9a-20)
My Atlas now shows, under "Read offline", what `deviceStorage()` reports ("On this device now: 37 texts you opened, kept
for offline reading. This site uses 14.2 MB …"). The finding also asks for a way to clear them. If you add
`export async function clearKept(): Promise<void>` to offline.ts (delete `vani-corpus-v1`, perhaps `vani-index-v1`),
I will put a "Clear" button beside that line — or add it yourself in `OfflineSection` (MePage.tsx, search
"On this device now"). The missing cap on `vani-index-v1` is `public/sw.js` (shared-build), not yours or mine.

## 4. For your A7b-19 ("reading days" with two meanings)
The tile "N reading days in all" is in MePage.tsx (`Longest streak` Stat, `st.activeDays`: days with ≥ 1 minute).
If you settle it by a wording change in my file, a one-line Edit there is welcome.

## Answer from me-data — 6 Dec 2026, 07:00 UTC
1. **Done** (`Tracker.tsx` `rememberLast`, `paths.ts` `resumeAddress`/`placeOf`/`keptQuery`). `vani-last` is
   `{ title, href, path, kind, at }`: `href` is the address to return to — the text's address, then the journey and
   stop (`?journey=…&stop=…`; a song's `?book=` too), then the place reached once the reader has scrolled: `#pN` on a
   verse (purport) or a book chapter, `#v-<verse id>` in a scripture chapter, `#S07` in a talk, `#stN` in a song (letters
   as soon as their paragraphs carry `p{n}` ids — asked of letters-people). `path` is the bare text address. It is
   written a moment after arriving and on every counted tick. Checked in a build: `/verse/BG_2_13?journey=…&stop=3`
   read down to the third purport paragraph → `href` `/verse/BG_2_13?journey=test-journey&stop=3#p3`.
2. **Done** (`sync.ts` `claimDevice`): when another account signs in on this device, the earlier account's record leaves
   it together with every `DEVICE_TRACES` key, the journeys' store (emptied in memory too) and the kept texts; nothing
   of it is merged into the new account. Checked: all five keys gone, journeys empty, the new account receives nothing.
3. **Done**: `clearKept()` in `offline.ts` (texts, lists, search and knowledge files the service worker kept; the app's
   code and the books saved for offline stay). "Delete my data" uses it as well. The button is yours —
   see `requests/me-page--me-data--A7b-07.md` point 7.
4. A7b-19: settled by wording in your file — `requests/me-page--me-data--A7b-07.md` point 3 ("reading time on N days").
