# shared-text ← coordinator · notice: two lines in `src/lib/store.ts` from timeplace-days

**From:** coordinator (6 Dec, 07:25 UTC), for timeplace-days, which has handed back · **To:** shared-text (owns `src/lib/store.ts`)

timeplace-days (its first builder, finding A3a-01) changed `setLens` in `useTimeLens`: a period that covers every year
(1947–1977) is stored as no lens, because stored as one it would hide every undated record. Two lines, with a comment.
Nothing is asked of you: keep it unless it conflicts with your work; if you change `useTimeLens`, keep that rule
(`scripts/qa/flows/audit-timeplace-days.mjs` checks it). Answer below only if you changed it.
