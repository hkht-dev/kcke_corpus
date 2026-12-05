/* All places: a zoomable map and a sortable, filterable table. The counts are read from the talk and letter records
   themselves (one recording is one talk), so they follow the site-wide time lens. */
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
import { NO_TALLY, TALKS_LETTERS, usePlaceTallies, type PlaceTally } from "./shared";

type SortKey = "name" | "talks" | "letters" | "total" | "first" | "last";
interface Row { p: Place; t: PlaceTally; total: number }
const COLS: { k: SortKey; label: string; cls: string; end?: boolean }[] = [
  { k: "name", label: "Place", cls: "min-w-0 flex-1" },
  { k: "talks", label: "Talks", cls: "w-16 sm:w-20", end: true },
  { k: "letters", label: "Letters", cls: "w-16 sm:w-20", end: true },
  { k: "first", label: "First record", cls: "hidden w-32 md:block", end: true },
  { k: "last", label: "Last record", cls: "hidden w-32 md:block", end: true },
];
const val = (r: Row, k: SortKey): string | number =>
  k === "name" ? fold(r.p.name) : k === "total" ? r.total : k === "first" ? r.t.first ?? "9999" : k === "last" ? r.t.last ?? "" : r.t[k];
const shortDate = (d: string | null) => (d ? fmtDate(d, { day: "numeric", month: "short", year: "numeric" }) : "—");

export default function PlacesPage() {
  const places = usePlaces();
  const lens = useLensFilter();
  const { tallies, isLoading: counting, error: countError } = usePlaceTallies(lens);
  const [q, setQ] = useState(""); const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: "total", dir: -1 });
  const [hover, setHover] = useState<string | null>(null);
  const all = places.data ?? [];
  // every place of the index, with what the records hold for it inside the lens; under a lens only the places with a record in the period
  const rows = useMemo<Row[]>(() => {
    if (!tallies) return [];
    const out: Row[] = [];
    for (const p of all) { const t = tallies.get(p.slug) ?? NO_TALLY; const total = t.talks + t.letters; if (total > 0 || !lens.active) out.push({ p, t, total }); }
    return out;
  }, [all, tallies, lens.active]);
  const list = useMemo(() => {
    const f = fold(q.trim());
    return rows.filter((r) => !f || fold(r.p.name).includes(f) || fold(r.p.country ?? "").includes(f))
      .sort((a, b) => { const x = val(a, sort.k), y = val(b, sort.k); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir || fold(a.p.name).localeCompare(fold(b.p.name)); });
  }, [rows, q, sort]);
  const mapPlaces = useMemo(() => list.filter((r) => r.p.lat != null && r.p.lng != null).map((r) => ({ lat: r.p.lat!, lng: r.p.lng!, weight: r.total, label: r.p.name, slug: r.p.slug })), [list]);
  const sum = useMemo(() => ({
    talks: rows.reduce((a, r) => a + r.t.talks, 0), letters: rows.reduce((a, r) => a + r.t.letters, 0),
    countries: new Set(rows.map((r) => r.p.country).filter(Boolean)).size, onMap: rows.filter((r) => r.p.lat != null && r.p.lng != null).length,
    max: Math.max(1, ...rows.map((r) => r.total)),
  }), [rows]);
  const click = (k: SortKey) => setSort((s) => (s.k === k ? { k, dir: s.dir === 1 ? -1 : 1 } : { k, dir: k === "name" || k === "first" ? 1 : -1 }));
  const error = places.error ?? countError;
  const period = lens.active ? "in this period" : "with a known place";

  return (
    <Page wide>
      <PageHeader eyebrow="Place" title="Every place" lede="Each city, village and farm where Śrīla Prabhupāda spoke or wrote, with the number of talks and letters recorded there."
        actions={<Link to={to.globe()} className="btn btn-sm max-sm:h-11">The journey on the globe</Link>} />
      {error ? <ErrorState error={error} /> : places.isLoading || counting || !tallies ? <Loading /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Places" value={nf(rows.length)} sub={lens.active ? `of ${nf(all.length)} · with a record in this period` : sum.onMap < rows.length ? `${nf(sum.onMap)} on the map` : "all on the map"} />
            <Stat label="Countries" value={nf(sum.countries)} />
            <Stat label="Talks" tone="lectures" value={nf(sum.talks)} sub={period} />
            <Stat label="Letters" tone="letters" value={nf(sum.letters)} sub={period} />
          </div>
          <LensBanner className="mb-4" />
          <div className="card mb-6 overflow-hidden">
            <MiniMap places={mapPlaces} activeSlug={hover} labels={12} zoomable height={typeof window !== "undefined" && window.innerWidth < 640 ? 260 : 460} unit={TALKS_LETTERS} className="rounded-none" />
            <div className="border-t border-line px-4 py-2 text-xs text-faint">A larger circle means more talks and letters. Drag to pan · pinch or use the buttons to zoom · select a circle to open the place.</div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-3">
            <label className="relative min-w-0 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by place or country…" aria-label="Filter places"
                className="h-11 w-full rounded-full border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none sm:h-10" />
            </label>
            <span className="text-sm tabular-nums text-muted" role="status">{nf(list.length)} {list.length === 1 ? "place" : "places"}{list.length !== rows.length && ` of ${nf(rows.length)}`}</span>
            <button type="button" onClick={() => click("total")} aria-pressed={sort.k === "total"} className={cn("tab ml-auto text-xs max-sm:min-h-11", sort.k === "total" && "is-active")}>
              Most recorded first{sort.k === "total" && (sort.dir === 1 ? <ArrowUp className="size-3" aria-label="ascending" /> : <ArrowDown className="size-3" aria-label="descending" />)}
            </button>
          </div>
          <div className="card overflow-hidden" role="table" aria-label="Places" aria-rowcount={list.length + 1}>
            <div role="rowgroup">
              <div role="row" className="flex items-center gap-3 border-b border-line bg-raised/50 px-4 py-1">
                {COLS.map((c) => (
                  <div key={c.k} role="columnheader" aria-sort={sort.k === c.k ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn(c.cls, c.end && "text-right")}>
                    <button type="button" onClick={() => click(c.k)} className={cn("label inline-flex min-h-9 items-center gap-1 hover:text-ink max-sm:min-h-11", sort.k === c.k && "text-accent")}>
                      {c.label}{sort.k === c.k && (sort.dir === 1 ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />)}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {list.length === 0 ? <Empty>{q.trim() ? <>No place matches “{q}”{lens.active ? " within the time lens" : ""}.</> : "No place has anything recorded within the time lens."}</Empty> : (
              <div role="rowgroup">
                {list.map(({ p, t, total }) => (
                  <div key={p.slug} role="row" onMouseEnter={() => setHover(p.slug)} onMouseLeave={() => setHover(null)}
                    className="group relative flex items-center gap-3 border-b border-line/60 px-4 py-2.5 text-sm last:border-0 focus-within:bg-raised/60 hover:bg-raised/60">
                    <div role="cell" className="min-w-0 flex-1">
                      {/* the name is the link; its hit area is the whole row */}
                      <Link to={to.place(p.slug)} onFocus={() => setHover(p.slug)} onBlur={() => setHover(null)}
                        className="block truncate font-medium text-ink after:absolute after:inset-0 group-hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:after:rounded-sm focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{p.name}</Link>
                      <span className="block truncate text-xs text-muted">{p.country || "—"}{p.lat == null && <span className="text-faint"> · not on the map</span>}</span>
                    </div>
                    <div role="cell" className="w-16 text-right tabular-nums text-ink sm:w-20">{t.talks ? nf(t.talks) : <span className="text-faint">—</span>}</div>
                    <div role="cell" className="w-16 text-right tabular-nums text-ink sm:w-20">{t.letters ? nf(t.letters) : <span className="text-faint">—</span>}</div>
                    <div role="cell" className="hidden w-32 text-right text-xs tabular-nums text-muted md:block">{shortDate(t.first)}</div>
                    <div role="cell" className="hidden w-32 text-right text-xs tabular-nums text-muted md:block">{shortDate(t.last)}</div>
                    {/* share of the busiest place, as a thin line under the row (linear) */}
                    {total > 0 && <span aria-hidden className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-accent/60" style={{ width: `${Math.max(0.4, (total / sum.max) * 100)}%` }} />}
                  </div>
                ))}
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-faint">A recording that the source holds in two files is counted once. Talks and letters whose place is not known are not in this table. The line under a row shows its talks and letters as a share of the place with the most.</p>
        </>
      )}
    </Page>
  );
}
