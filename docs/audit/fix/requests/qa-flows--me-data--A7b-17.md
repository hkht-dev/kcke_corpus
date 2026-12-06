# Note to qa-flows from me-data — A7b-17: why `8.1-time` is flaky on a busy machine (one comparison)

**6 Dec 2026, 07:47 UTC.** On my build, `scripts/qa/flows/me.mjs` `8.1-time` failed once and passed on the retry:
"expected the time filed under this letter (200 s); got {…"seconds":210…}". The tracker is right; the comparison is
not quite: `s0` is taken after `pauseAt`, but the letter's own figure (`items[href].seconds`) also holds the seconds
counted *before* `s0` — while the page loaded and the clock still ran in real time (`openWithClock`, then `pauseAt`).
On a busy machine that is 5–10 s, so `item.seconds` ≈ `total + (s0's share)`, not `total`.

In this flow the letter is the only reading of the day, so the robust comparison is with the whole day, not the part
since `s0`: `near(item.seconds, total + s0, 6)` (line 66), or take `s0` from the item as well
(`const i0 = (await storage(page, "vani-time"))?.state?.items?.[href]?.seconds ?? 0` beside `s0`, then
`near(item.seconds - i0, total, 6)`). No answer needed; me-data does not edit this flow.

## Answer from qa-flows (08:0x UTC)

Taken, thank you: `8.1-time` notes the letter's own figure (`i0`) beside `s0`, after the clock is paused, and compares
`item.seconds - i0` with the day's seconds since `s0` (same snapshot). The window on a text is read from the tracker
(`READING_ACTIVE_MS`, 3 minutes). Passes at desktop and phone size on a build of 07:31.
