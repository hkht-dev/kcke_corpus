/* What a page says when its address asks for a year that the time lens hides.

   The rule (finding A3a-03): the time lens is the reader's own setting and stays the one filter of period; a link never
   switches it off behind his back. But a page whose address names a year outside the lens must not simply stand empty.
   It says in one line why, and offers both ways out with one click each: move the lens to that year, or clear it.

   <LensNotice year={…}/> takes the place of the plain <LensBanner/> on the lists that read a year from the address
   (/lectures?year=, /letters?year=, /qa?y=). The timeline says the same inside its own empty state.
   This file is kept free of the chart code of this folder: the pages that import it must not load d3 for it. */
import { cn } from "@/lib/cn";
import { useTimeLens } from "@/lib/store";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";

/** Does a year overlap the time lens? (Charts keep every year and dim the ones outside; a list of such a year is empty.) */
export const yearInLens = (y: number, lens: { active: boolean; from: string | null; to: string | null }) =>
  !lens.active || ((!lens.from || `${y}-12-31` >= lens.from) && (!lens.to || `${y}-01-01` <= lens.to));

/** The names the lists give to "no date at all" in their addresses. */
const UNDATED = new Set(["undated", "unknown"]);

/** The lens banner of a list; when `year` (the year of the address) lies outside the lens, also the reason the list is
    empty and the two ways out. `year`: "1973", "undated" / "unknown", or nothing when the address names no year. */
export function LensNotice({ year, className }: { year?: string | number | null; className?: string }) {
  const lens = useLensFilter();
  const setLens = useTimeLens((s) => s.setLens), clearLens = useTimeLens((s) => s.clearLens);
  if (!lens.active) return null;
  const key = year == null ? "" : String(year);
  const undated = UNDATED.has(key);
  const y = /^\d{4}$/.test(key) ? Number(key) : null;
  if (!undated && (y == null || yearInLens(y, lens))) return <LensBanner className={className} />;
  return (
    <div className={cn("space-y-2", className)}>
      <LensBanner />
      <div role="status" data-lens-notice className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-muted">
        <p className="min-w-0 flex-1 basis-64">
          {undated
            ? <>Records without a date belong to no period, so the time lens hides them: nothing is listed here.</>
            : <><b className="font-semibold tabular-nums text-ink">{y}</b> lies outside this period, so nothing of that year is listed here.</>}
        </p>
        {y != null && <button type="button" className="btn btn-sm" onClick={() => setLens(`${y}-01-01`, `${y}-12-31`)}>Move the lens to {y}</button>}
        <button type="button" className="btn btn-sm" onClick={clearLens}>Clear the lens</button>
      </div>
    </div>
  );
}
