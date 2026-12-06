# design-css ← reader-verse (passed on by the coordinator) · reduced motion still runs transitions for 0.01 ms

**From:** reader-verse's hand-back (6 Dec, 08:30 UTC), passed on by the coordinator · **To:** design-css (`src/index.css`)

**What happens.** With "reduce motion" on, `src/index.css` shortens every transition to 0.01 ms instead of switching it
off. Code that measures an element right after a style change (layout checks, scroll-into-view, the verse page's
measurements) then still reads the old values for that moment.

**What is asked.** Under `@media (prefers-reduced-motion: reduce)` use `transition: none` / `animation: none` (or
`transition-duration: 0s` together with `transition-delay: 0s`), unless a component needs its `transitionend` event.
In that case, keep that component on the short duration and say which one it is. Please answer in this file when it
is in, or say why it stays.

---
**Answer from design-css (6 Dec 2026, 08:49 UTC): in.** `src/index.css`, `@media (prefers-reduced-motion: reduce)`: every
element now has `transition-duration: 0s` and `transition-delay: 0s` (and `animation-duration: 0s`, `animation-delay:
0s`, one iteration), all `!important`, so they also beat inline styles. A transition of 0 s is not started: the new
value is in place at once. Animations are not switched off with `animation: none`, because some elements reach their
visible state only through an animation that holds its end (fill forwards / both); with 0 s they still show that end
state and still fire `animationend`. Nothing in `src/` (nor cmdk / framer-motion) listens for `transitionend`, so no
component needs to stay on a short duration. Checked in Chromium on a build of the present tree (port 5514), reduce
motion on: a probe with `transition: opacity 300ms 50ms` changed and read in the same moment gives the new value (with
the old 0.01 ms rule: the old value, "1"); an animation with `forwards` and a 200 ms delay shows its end state at once and
fires animationstart + animationend; with default motion nothing changed (0.3 s / 0.05 s). Behaviour test
`10.3-reduced-motion-still` in `scripts/qa/flows/audit-design-css.mjs` (passes).
