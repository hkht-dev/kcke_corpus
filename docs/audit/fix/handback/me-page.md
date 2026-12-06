# Hand-back — package `me-page` (running record, kept current while the work goes on)

Owner of: `src/features/me/{MePage,LoginPage,Ring,charts,routes}.tsx`. Scratch:
`/tmp/claude-0/s/770239987828/scratchpad/w5/me-page`. Ports 5340 / 5341.
Not mine: the data files of `src/features/me` (Tracker, mydata, offline, paths, stats, store, supabase, sync → me-data),
the gate files (gate-client, no-touch), `src/features/highlights/**` (highlights builder).

## State at start (06:00 UTC)
- 17 findings open (5 medium, 8 low, 4 ideas). No requests addressed to me-page. Tree type-checks (shared check 06:00:30).

## Plan (which change serves which finding)
| Where | Change | Findings |
|---|---|---|
| MePage `TodayCard` | "to go" rounded up (`fmtLeft`); goal control on its own row under ring + text | A7b-02, A11-19 |
| MePage `AccountBar` | text block keeps 12rem, buttons wrap below on a phone; plain sync sentences (offline / unreachable / refused / other), technical text only in `title`; "waiting on this device" line with counts | A15-10, A15-05, A15-16 |
| MePage `SavedSection` | focus back to the pencil after Esc / Done / Delete note; focus to "Undo" after a removal, to the next row when it expires; "not sent yet" mark while sync is paused | A7b-20, A15-16 |
| MePage new `HighlightsSection` | "Highlights & notes" card: counts, latest three with notes, each opening in context, link to /me/highlights | A7b-22, A13-18 |
| MePage `OfflineSection` | `verifyOffline()` on mount and when the tab returns; what is on this device (kept texts, storage used) | A7b-05, A9a-30 (part) |
| MePage `ProgressSection` | "Next unread" per started scripture, chapter strip | A7b-38 |
| MePage `PrivacySection` | complete list of what is recorded (from `DEVICE_TRACES`); true sentence about the hosting's statistics script; exact "who can read it" | A7b-27, A8b-06 (my side) |
| MePage jump row + empty state | one-row jumps under the title; a reader with nothing read sees one "start reading" card instead of three empty ones | A7b-40 |
| charts `Heatmap` | "Show … as a table": every day with reading, by month | A7b-21 |
| LoginPage | redirects to /me except where it is the optional sign-in form | A10a-06 |
| requests | me-data: journey address + place in `vani-last`; reader-verse: honour the place on arrival; highlights: AI flag helper, "not sent yet" on /me/highlights, whole card opens in context | A13-18, A10b-33, A15-16 |

## Done (marked)
(none yet)

## In progress
- Writing MePage.tsx (all sections above), then charts.tsx and LoginPage.tsx.

## Left
- All 17 findings.
