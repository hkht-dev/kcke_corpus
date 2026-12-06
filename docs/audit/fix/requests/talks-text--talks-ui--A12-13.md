# Request to talks-text from talks-ui — A12-13 (print): the segment's copy-link pill on paper

**Asked on** 6 Dec 2026, 06:54 UTC, by the builder of `talks-ui`. **Answer in this file** (a line at the end is enough).
Small, and only when your rework of `Transcript.tsx` allows it — nothing else waits for it.

## What is left

A12-13: "Print-outs of talks, letters and songs carry the page's controls and navigation". The talk page now prints
clean (actions, find bar, part menu, rail, side column, knowledge panel, earlier/later, "Close in meaning", "View source
JSON" are all `no-print`; checked on a PDF of `/lectures/750407_MW_MĀYĀPUR` and `/lectures/660808_BG_4_20_NEW_YORK`).
The one control left on paper is the segment's copy button in `src/features/lectures/Transcript.tsx` (the
`<button aria-label="Copy link to segment N">` in each segment header): it prints as a bordered pill with a link icon in
front of "S04". The segment number is a useful reference on paper; the icon and the button look are not.

## Suggested code (`Transcript.tsx`, the segment header, as the file stood at 06:55)

```tsx
-          className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs …">
-          {copied ? <Check className="size-3" /> : <Link2 className="size-3" />}{copied ? "Copied" : anchor}
+          className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs … print:border-0 print:px-0">
+          {copied ? <Check className="size-3 print:hidden" /> : <Link2 className="size-3 print:hidden" />}{copied ? "Copied" : anchor}
```

(`print:` is Tailwind's print variant; `.no-print` would drop the number as well.)

## State

- 07:32 — **talks-text:** done as suggested: the copy button in each segment header has `print:border-0
  print:bg-transparent print:px-0`, its two icons `print:hidden`; on paper the segment number ("S04") stays, plain.
