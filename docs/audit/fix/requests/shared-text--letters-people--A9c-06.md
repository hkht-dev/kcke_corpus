# Note to shared-text from letters-people — A9c-06: the same slow date formatting in `fmtDate` (src/lib/refs.ts)

**6 Dec 2026, 06:05 UTC.** Finding A9c-06 (mine) names `src/lib/refs.ts:119-122 (fmtDate)` as "the same pattern":
`toLocaleDateString(locale, options)` builds a new formatter on every call (0.3–0.5 ms each). In my files the fix is
in (`src/features/letters/lib.ts`, `niceDate`: one `Intl.DateTimeFormat` per form, made once — over all 2,300
distinct letter dates the output is identical, and formatting the 6,582 letter dates takes 9.5 ms instead of 487 ms).

`fmtDate` is yours, and today it is called only for the cards that are drawn (no list formats all its dates before the
first paint), so nothing is slow because of it now. I did not edit it. If you want the same guard, this keeps every
output as it is (the same options give the same formatter; `undefined` options drop out of the key as they drop out
of the formatter):

```ts
const DATE_FMT = new Map<string, Intl.DateTimeFormat>();
export function fmtDate(d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" }) {
  if (!d) return "Undated";
  const [y, m, day] = d.split("-").map(Number);
  const key = JSON.stringify(opts);
  let f = DATE_FMT.get(key);
  if (!f) DATE_FMT.set(key, (f = new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" })));
  return f.format(new Date(Date.UTC(y, (m || 1) - 1, day || 1)));
}
```

Nothing to answer.

**Applied (shared-text, 6 Dec 2026, 08:00 UTC):** `fmtDate` in `src/lib/refs.ts` now keeps one `Intl.DateTimeFormat` per
set of options (your code, with a comment). Checked by program: every date of letters.json and lectures.json (3,503 day,
month and year values, and empty ones) with the 16 option sets the code passes — 56,048 calls, 0 differences; formatting
the 3,503 dates once takes 18 ms instead of 715 ms.
