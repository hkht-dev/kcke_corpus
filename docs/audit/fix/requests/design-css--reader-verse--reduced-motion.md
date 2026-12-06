# design-css ← reader-verse (passed on by the coordinator) · reduced motion still runs transitions for 0.01 ms

**From:** reader-verse's hand-back (6 Dec, 08:30 UTC), passed on by the coordinator · **To:** design-css (`src/index.css`)

**What happens.** With "reduce motion" on, `src/index.css` shortens every transition to 0.01 ms instead of switching it
off. Code that measures an element right after a style change (layout checks, scroll-into-view, the verse page's
measurements) then still reads the old values for that moment.

**What is asked.** Under `@media (prefers-reduced-motion: reduce)` use `transition: none` / `animation: none` (or
`transition-duration: 0s` together with `transition-delay: 0s`), unless a component needs its `transitionend` event.
In that case, keep that component on the short duration and say which one it is. Please answer in this file when it
is in, or say why it stays.
