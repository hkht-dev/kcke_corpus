/* All places: zoomable 2D map + sortable, filterable list. */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { usePlaces } from "@/lib/data";
import type { Place } from "@/lib/types";
import { fmtDate, fold, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { MiniMap } from "./MiniMap";
import { TALKS_LETTERS, placeInLens } from "./shared";

type SortKey = "name" | "lectures" | "letters" | "total" | "first" | "last";
const COLS: { k: SortKey; label: string; cls: string; num?: boolean }[] = [
  { k: "name", label: "Place", cls: "min-w-0 flex-1" },
  { k: "lectures", label: "Talks", cls: "w-16 text-right sm:w-20", num: true },
  { k: "letters", label: "Letters", cls: "w-16 text-right sm:w-20", num: true },
  { k: "first", label: "First", cls: "hidden w-28 text-right md:block" },
  { k: "last", label: "Last", cls: "hidden w-28 text-right md:block" },
];
const val = (p: Place, k: SortKey): string | number => (k === "name" ? fold(p.name) : k === "total" ? p.lectures + p.letters : k === "first" ? p.first ?? "9999" : k === "last" ? p.last ?? "" : p[k]);

export default function PlacesPage() {
  const places = usePlaces();
  const [q, setQ] = useState(""); const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "total", dir: -1 });
  const [hover, setHover] = useState<string | null>(null);
  const all = places.data ?? [];
  const lens = useLensFilter();      // the site-wide time lens keeps the places with something recorded in its period (map and table)
  const list = useMemo(() => {
    const f = fold(q.trim());
    const rows = all.filter((p) => placeInLens(p, lens) && (!f || fold(p.name).includes(f) || fold(p.country ?? "").includes(f)));
    return rows.sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir || fold(a.name).localeCompare(fold(b.name)); });
  }, [all, q, sort, lens]);
  const mapPlaces = useMemo(() => list.filter((p) => p.lat != null && p.lng != null).map((p) => ({ lat: p.lat!, lng: p.lng!, weight: p.lectures + p.letters, label: p.name, slug: p.slug })), [list]);
  const countries = useMemo(() => new Set(all.map((p) => p.country).filter(Boolean)).size, [all]);
  const maxTotal = useMemo(() => Math.max(1, ...all.map((p) => p.lectures + p.letters)), [all]);
  const ungeo = all.filter((p) => p.lat == null || p.lng == null).length;
  const click = (k: SortKey) => setSort((s) => (s.k === k ? { k, dir: s.dir === 1 ? -1 : 1 } : { k, dir: k === "name" || k === "first" ? 1 : -1 }));

  return (
    <Page wide>
      <PageHeader eyebrow="Place" title="Every place" lede="Each city, village and farm where Śrīla Prabhupāda spoke or wrote — sized by how much was recorded there."
        actions={<Link to={to.globe()} className="rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-muted hover:border-accent/50 hover:text-ink">See the journey on the globe →</Link>} />
      {places.error ? <ErrorState error={places.error} /> : places.isLoading ? <Loading /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Places" value={nf(all.length)} sub={ungeo ? `${nf(all.length - ungeo)} on the map` : undefined} />
            <Stat label="Countries" value={nf(countries)} />
            <Stat label="Talks" value={<span className="text-lectures">{nf(all.reduce((a, p) => a + p.lectures, 0))}</span>} sub="with a known place" />
            <Stat label="Letters" value={<span className="text-letters">{nf(all.reduce((a, p) => a + p.letters, 0))}</span>} sub="with a known place" />
          </div>
          <LensBanner className="mb-4" />
          <div className="card mb-6 overflow-hidden">
            <MiniMap places={mapPlaces} activeSlug={hover} labels={12} zoomable height={typeof window !== "undefined" && window.innerWidth < 640 ? 260 : 460} unit={TALKS_LETTERS} className="rounded-none" />
            <div className="border-t border-line px-4 py-2 text-[11px] text-faint">Drag to pan · pinch or use the buttons to zoom · click a point to open the place</div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-3">
            <label className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by place or country…" aria-label="Filter places"
                className="w-full rounded-full border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none" />
            </label>
            <span className="text-sm tabular-nums text-muted">{nf(list.length)} place{list.length === 1 ? "" : "s"}{lens.active && <> of {nf(all.length)} · counts cover all years</>}</span>
            <button type="button" onClick={() => click("total")} className={cn("ml-auto text-xs", sort.k === "total" ? "text-accent" : "text-muted hover:text-ink")}>Sort by total activity</button>
          </div>
          <div className="card overflow-hidden" role="table" aria-label="Places">
            <div role="row" className="flex items-center gap-3 border-b border-line bg-raised/50 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-faint">
              {COLS.map((c) => (
                <button key={c.k} type="button" role="columnheader" aria-sort={sort.k === c.k ? (sort.dir === 1 ? "ascending" : "descending") : "none"} onClick={() => click(c.k)}
                  className={cn("flex items-center gap-1 hover:text-ink", c.cls, c.num || c.k === "first" || c.k === "last" ? "justify-end" : "", sort.k === c.k && "text-accent")}>
                  {c.label}{sort.k === c.k && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                </button>
              ))}
            </div>
            {list.length === 0 ? <Empty>{q.trim() ? <>No place matches “{q}”{lens.active ? " within the time lens" : ""}.</> : "No place has anything recorded within the time lens."}</Empty> : list.map((p) => (
              <Link key={p.slug} to={to.place(p.slug)} role="row" onMouseEnter={() => setHover(p.slug)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.slug)} onBlur={() => setHover(null)}
                className="group relative flex items-center gap-3 border-b border-line/60 px-4 py-2.5 text-sm last:border-0 hover:bg-raised/60 focus-visible:bg-raised/60 focus-visible:outline-none">
                <span className="absolute inset-y-0 left-0 bg-accent/10" style={{ width: `${((p.lectures + p.letters) / maxTotal) * 100}%` }} aria-hidden />
                <span role="cell" className="relative min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink group-hover:text-accent">{p.name}</span>
                  <span className="block truncate text-xs text-muted">{p.country || "—"}{p.lat == null && <span className="text-faint"> · not on the map</span>}</span>
                </span>
                <span role="cell" className="relative w-16 text-right tabular-nums text-lectures sm:w-20">{p.lectures ? nf(p.lectures) : <span className="text-faint">—</span>}</span>
                <span role="cell" className="relative w-16 text-right tabular-nums text-letters sm:w-20">{p.letters ? nf(p.letters) : <span className="text-faint">—</span>}</span>
                <span role="cell" className="relative hidden w-28 text-right text-xs tabular-nums text-muted md:block">{p.first ? fmtDate(p.first, { day: "numeric", month: "short", year: "numeric" }) : "—"}</span>
                <span role="cell" className="relative hidden w-28 text-right text-xs tabular-nums text-muted md:block">{p.last ? fmtDate(p.last, { day: "numeric", month: "short", year: "numeric" }) : "—"}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </Page>
  );
}
