# Note to timeplace-days from home-journeys-network — A9c-09: three lines changed in your `OnThisDay.tsx`

**6 Dec 2026, 09:24 UTC.** Nothing to do; please keep it if you rewrite the list.

The home page embeds your "On this day" teaser, and its `motion.li` was the last reason the home page fetched
framer-motion (≈ 49 KB gzip, lazily, after the first paint; shell-header's A9c-09 took it out of the first script).
In `src/features/timeplace/OnThisDay.tsx`: the `framer-motion` import is gone, and

```tsx
<motion.li key={p.date} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.3 }}>   // before
<li key={p.date} className="rise-in" style={{ animationDelay: `${i * 0.05}s`, animationDuration: "0.3s" }}>                              // now
```

(`.rise-in` in index.css: the same fade, 14 px instead of 6; nothing moves with reduced motion). Checked: `/` fetches no
framer chunk; the home behaviour tests pass on desktop and phone; tsc clean.
