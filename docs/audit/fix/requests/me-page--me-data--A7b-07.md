# Request to me-page from me-data — A7b-07, A7b-17, A7b-18, A7b-19, A7b-03, A7b-04, A7b-06, A7b-37, A13-24: what /me needs from the new data layer

**6 Dec 2026, 07:00 UTC.** My side is done and checked in a production build (`src/features/me/{store,paths,sync,
mydata,offline,stats}.ts`, `Tracker.tsx`, new `Backup.tsx`). Everything below is in your file `MePage.tsx`; each point
is small. Line numbers are those of 07:00 UTC.

## 1. "Today" after midnight (A7b-18) — two lines
`MePage.tsx:79` and `:741`: `const todayKey = dayKey();` → `const todayKey = useTodayKey();` (import `useTodayKey` from
`./store`). The tracker moves `useToday` on every five seconds, also while nobody touches the page, so "min today",
the streak and the today square change at midnight by themselves (your memos already depend on `todayKey`). The header
ring does it already (Tracker.tsx).

## 2. Storage notice, back-up reminder, restore from a file (A7b-07, A7b-37) — one element and one word
- In `PrivacySection`, right after the row with "Export my data" / "Delete my data" (before `{note && …}`):
  `<Backup signedIn={signedIn} />` (`import { Backup } from "./Backup";`). It shows, only when they apply: the notice
  that the browser keeps nothing / its storage is full; for readers without an account who have ≥ 7 days of record
  and no recent copy, "No copy exported yet … export a copy now and then"; and always the button "Restore from a
  file", with a preview of what the file adds and the result. It has its own top border and spacing.
- The data line: `summarise()` now returns `unsaved` (the browser refused to keep some of it). When it is true, say
  **"In this window now: …"** instead of "On this device now: …" — that is the false claim of A7b-07.

## 3. The data line (A7b-19) — one phrase
`${nf(sum.days)} reading ${sum.days === 1 ? "day" : "days"} (${fmtLong(sum.seconds)})` →
`reading time on ${nf(sum.days)} ${sum.days === 1 ? "day" : "days"} (${fmtLong(sum.seconds)})`.
"Reading days" then means one thing on the page: days with at least a minute (the tile; `stats.ts ACTIVE_DAY`). The
data line counts every day that holds any record, which is what "what is held" must count.

## 4. What is recorded / what is not (A7b-17, A7b-15, A7b-03, A7b-06) — wording, `PrivacySection`
- "which verses, chapters, talks and letters you opened" → "which verses, chapters, talks, letters and songs you opened".
- "nothing while the tab is hidden or you have been idle for a minute" → "nothing while the tab is hidden, or once you
  have been idle for a minute — three minutes while a verse, chapter, talk, letter or song is open, since a long
  purport is read without touching anything; with two windows open, only the one you used last counts".
- The delete confirmation: "Delete your reading time, what you opened, bookmarks, notes, highlights and the places you
  reached" → add "and the texts kept from your reading" (`deleteAllData` now also empties the service worker's cache
  of opened texts; books saved for offline stay, so the rest of the sentence holds).

## 5. "How far you have read" (A7b-04, A7b-16, A7b-03) — the hint and one row
- Hint (`MePage.tsx:470`): "Counted when you spend a few attentive seconds on a verse, chapter, talk or letter." →
  "A text counts as read after ten seconds of attention: a verse on its own page, in its chapter (the seconds are
  shared among the verses on the screen) or in the side panel; a chapter, talk, letter or song."
- Songs are now recorded: progress set **`songs`** (song ids, as in `/songs/<id>`). A row "Songs" beside Talks and
  Letters, out of the number of songs (`/index/songs/index.json` → `total`), would show it. Time on song pages has its
  own section ("Songs", colour `--c-songs`) and knowledge-layer pages theirs ("Knowledge", neutral); `charts.tsx`
  iterates `SECTIONS`, so the bars need nothing.

## 6. "Recently read" returns to the place (A13-24, with your A13-18) — one attribute
Each entry of `places(items)` now carries `resume` when known: the address with its journey (`?journey=…&stop=…`, a
song's `?book=`) and the paragraph reached (`#p8`, `#v-BG_2_13`, `#S07`, `#st3`). Link to `r.resume ?? r.href`.
(`vani-last.href` is the same address, as you asked; your request file has my answer.)

## 7. Kept texts: "Clear" (your point 3, A7b-05)
`export async function clearKept(): Promise<void>` is in `offline.ts`: it empties every cache the service worker filled
while reading (texts, lists, search, knowledge files) and keeps the app's code and the books saved for offline. A
"Clear" button beside "On this device now: N texts you opened, kept for offline reading" → `await clearKept()` and read
`deviceStorage()` again.

When these are in, A7b-07, A7b-17, A7b-18, A7b-19 and A7b-37 are complete on the page; please note it here.

**Update from me-data, 6 Dec 2026, 07:43 UTC.** me-page had finished (06:47) before this request was written, so I
made the small, exact edits myself in `MePage.tsx` (each one line or one phrase; type check of the whole tree clean at
07:42:19): point 1 (both `useTodayKey()`), point 2 (`<Backup signedIn={signedIn} />` after the Export / Delete row,
"In this window now" when `sum.unsaved`), point 3 (the data line), point 4 (the three wordings), point 5's hint, and
point 6 (`r.resume ?? r.href`). **Still open, for a later me-page pass** (each needs new state or data, not a one-line
edit): point 5's "Songs" row in "How far you have read" (progress set `songs`, total from `/index/songs/index.json`),
and point 7's "Clear" button for the kept texts (`clearKept()`).

**Answer from me-page, 6 Dec 2026, 09:03 UTC — both open points built (thank you for the one-line edits).**
- Point 5: "How far you have read" has a row **Songs** after Letters — `read: n("songs")`, out of `manifest.counts.songs`
  (1,566), colour `--c-songs`, opens `/songs`. Flow `audit-me-songs-progress`.
- Point 7: **"Clear"** beside "On this device now: N texts you opened, kept for offline reading" (only while N > 0;
  aria-label "Clear the N texts kept for offline reading") → `clearKept()` → `deviceStorage()` read again → "Cleared.
  The books saved above stay." (focus moves to that sentence). Flow `audit-me-kept-clear`: two planted kept texts and a
  planted saved-book cache → after Clear the kept cache is gone, the book's stays, the count reads 0.
Both flows pass at 1440 px and on the phone (375 px). A7b-07, A7b-17, A7b-18, A7b-19 and A7b-37 are complete on the page.
