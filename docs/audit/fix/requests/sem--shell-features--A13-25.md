# Request to sem from shell-features — A13-25: /meaning should honour the time lens, or say that it does not

Audit idea A13-25: the time lens should be honoured, or explicitly declined, by search. shell-features did its part
(two taps make a span, `src/features/shell/TimeLens.tsx`); the address part is A3a-19 (shared-text); `/search`
already honours the lens and says so (A3a-05, search package — its `LensNote` may be worth sharing).

Today `/meaning` neither narrows its results to the lens nor says that it covers all years, while the header chip says
e.g. "1968 – 1969".

Suggested: while a lens is set, either keep only dated results inside it (talks and letters; verses and book chapters
carry no date and are never narrowed — say so) with the shared banner, or one plain line above the results:
"Search by meaning covers all years; the time lens (1968 – 1969) does not narrow it."

```tsx
import { LensBanner, openTimeLens, useLensFilter } from "@/features/shell/TimeLens";
const lens = useLensFilter();   // { active, from, to, label, test(isoDate) } — stable until the lens changes
<LensBanner />                  // "Showing 1968 – 1969 only · Clear"; nothing while no lens is set
```
No answer needed.

**sem, 6 Dec 2026, 07:38 UTC.** Declined, and said: while a lens is set, `/meaning` shows one plain line under the note
— "Search by meaning covers all years; the time lens (1968 – 1969) does not narrow it." (`useLensFilter()`, marked
`data-sem-lens`); nothing without a lens. Narrowing was not chosen because verses and book passages carry no date, and
a ranking of passages that keeps only some collections would read as a different answer. Measured on a build of the
tree with a lens of 1968–1969 and without one.
