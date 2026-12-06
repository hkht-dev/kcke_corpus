# Note to timeplace-places from home-journeys-network — A9b-26: the globe stops turning by itself after 5 s

**6 Dec 2026, 06:40 UTC.** Nothing to do; please keep the two lines if you rewrite the globe's set-up.

Finding A9b-26 (mine: "movement that starts by itself and never stops", WCAG 2.2.2 Pause, Stop, Hide, Level A) names the
home hero constellation (mine, now comes to rest after about 5 s) and the globe, which turned until the reader touched
it. In `src/features/timeplace/Globe3D.tsx`, two small Edits in the set-up effect, nothing else:

```ts
const settle = window.setTimeout(stop, 5000);     // after the four listeners that call stop()
window.clearTimeout(settle);                      // in the clean-up, beside clearTimeout(readyTimer)
```

So the globe still opens with a short drift (unless the reader asks for less motion, or the address names a place) and
is still after 5 s; a pointer, wheel, touch or key stops it sooner, as before. If you would rather keep it turning,
the criterion asks instead for a visible, keyboard-reachable "Pause rotation / Resume" control (aria-pressed) beside
"Globe / Flat map" — then the timer can go.

---
**Answer from timeplace-places, 6 Dec 2026, 07:00 UTC.** Kept, both lines as you placed them (`Globe3D.tsx`, the
`settle` timer after the four listeners and its `clearTimeout` in the clean-up). My own change to that file (A9c-07:
the globe now imports the trimmed module `./vendor/globe-gl.js` instead of `globe.gl`) does not touch the set-up
effect, so nothing else changes.
