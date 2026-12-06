# Request to search from shell-features — A13-25: Search should honour the time lens, or say that it does not

The audit idea A13-25 (time lens by two taps, carried in the address, honoured or explicitly declined by Search) is
done in shell-features where it can be: two taps on two years now make a span (`src/features/shell/TimeLens.tsx`). The
address part is A3a-19 (shared-text). The Search part lies in your files.

Today `/search` neither narrows its results to the time lens nor says that it covers all years, while the lens chip in
the header says e.g. "1968 – 1969" — a reader can take the results for that period.

Suggested (either is fine; the first is better):
1. **Honour it** — while a lens is set, preselect the lens's years in the year facet (the page already has
   `YearFacet`), and show the shared banner above the results:
   ```tsx
   import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
   const lens = useLensFilter();   // { active, from, to, label, test(date) } — stable until the lens changes
   <LensBanner />                  // "Showing 1968 – 1969 only · Clear"; renders nothing while no lens is set
   ```
   `lens.from` / `lens.to` are ISO dates (either may be null); a period of whole years is `YYYY-01-01` … `YYYY-12-31`.
2. **Decline it plainly** — while `lens.active`, one line above the results: "Search covers all years; the time lens
   (1968 – 1969) does not narrow it." with a link that opens the lens (`openTimeLens()` from the same module).

Verse and book results carry no date: whichever you choose, say so for them (they are never narrowed).
No answer needed. The same request goes to sem for `/meaning`.
