/* All places: a zoomable map and a sortable, filterable table. The counts are read from the talk and letter records
   themselves (one recording is one talk), so they follow the site-wide time lens.
   The filter, the sort and the grouping are kept in the address (?q=india&sort=letters&dir=asc&by=country), written
   with replace: Back returns to the list as it was left, and the address can be kept or sent. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Globe, Search } from "lucide-react";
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
interface Group { country: string; rows: Row[]; talks: number; letters: number; total: number; first: string | null; last: string | null }
const COLS: { k: SortKey; label: string; cls: string; end?: boolean }[] = [
  { k: "name", label: "Place", cls: "min-w-0 flex-1" },
  { k: "talks", label: "Talks", cls: "w-16 sm:w-20", end: true },
  { k: "letters", label: "Letters", cls: "w-16 sm:w-20", end: true },
  { k: "first", label: "First record", cls: "hidden w-32 md:block", end: true },
  { k: "last", label: "Last record", cls: "hidden w-32 md:block", end: true },
];
const SORT_KEYS: readonly string[] = ["name", "talks", "letters", "total", "first", "last"];
/** names and first dates read upwards (A to Z, earliest first); numbers and last dates downwards */
const defaultDir = (k: SortKey): 1 | -1 => (k === "name" || k === "first" ? 1 : -1);
const val = (r: { t: Pick<PlaceTally, "talks" | "letters" | "first" | "last">; total: number }, name: string, k: SortKey): string | number =>
  k === "name" ? fold(name) : k === "total" ? r.total : k === "first" ? r.t.first ?? "9999" : k === "last" ? r.t.last ?? "" : r.t[k];
const shortDate = (d: string | null) => (d ? fmtDate(d, { day: "numeric", month: "short", year: "numeric" }) : "—");
const NO_COUNTRY = "Country not known";

export default function PlacesPage() {
  const places = usePlaces();
  const lens = useLensFilter();
  const { tallies, isLoading: counting, error: countError } = usePlaceTallies(lens);
  const [sp, setSp] = useSearchParams();
  /* `want` is what the address holds or is about to hold. Two writes can come in one moment — leaving the field writes
     the filter, and the click that made it leave writes the sort — and the router gives both the same old address to
     start from: each write therefore starts from the one before it, or the second would undo the first. */
  const want = useRef(sp);
  useEffect(() => { want.current = sp; }, [sp]);
  const patch = (next: Record<string, string | null>) => {
    const n = new URLSearchParams(want.current);
    for (const [k, v] of Object.entries(next)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
    want.current = n;
    setSp(n, { replace: true, preventScrollReset: true });
  };
  /* the filter: what is typed narrows the list at once; the address follows after a short pause, and at once when the field is left */
  const urlQ = sp.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const inUrl = useRef(urlQ);
  useEffect(() => { if (urlQ !== inUrl.current) { inUrl.current = urlQ; setQ(urlQ); } }, [urlQ]);      // Back, Forward or a link changed the address
  const writeQ = (typed: string) => { const v = typed.trim() ? typed : ""; if (v !== inUrl.current) { inUrl.current = v; patch({ q: v || null }); } };
  useEffect(() => {
    if ((q.trim() ? q : "") === inUrl.current) return;
    const t = window.setTimeout(() => writeQ(q), 250);
    return () => window.clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const sortK = (SORT_KEYS.includes(sp.get("sort") ?? "") ? sp.get("sort") : "total") as SortKey;
  const sortDir: 1 | -1 = sp.get("dir") === "asc" ? 1 : sp.get("dir") === "desc" ? -1 : defaultDir(sortK);
  const byCountry = sp.get("by") === "country";
  const [hover, setHover] = useState<string | null>(null);
  const all = places.data ?? [];
  // every place of the index, with what the records hold for it inside the lens; under a lens only the places with a record in the period
  const rows = useMemo<Row[]>(() => {
    if (!tallies) return [];
    const out: Row[] = [];
    for (const p of all) { const t = tallies.get(p.slug) ?? NO_TALLY; const total = t.talks + t.letters; if (total > 0 || !lens.active) out.push({ p, t, total }); }
    return out;
  }, [all, tallies, lens.active]);
  // an entry that names only a country, a state or a district ("India", "West Bengal", "Nadia"): the source gives no town for
  // those records (places.json `kind`; without it: a name equal to its country beside towns of that country)
  const onlyKind = useMemo(() => {
    const n = new Map<string, number>(); for (const p of all) n.set(p.country, (n.get(p.country) ?? 0) + 1);
    return new Map(all.flatMap((p) => { const k = p.kind ?? (p.region || (p.name === p.country && (n.get(p.country) ?? 0) > 1) ? "country" : null); return k ? [[p.slug, k] as const] : []; }));
  }, [all]);
  const list = useMemo(() => {
    const f = fold(q.trim());
    return rows.filter((r) => !f || fold(r.p.name).includes(f) || fold(r.p.country ?? "").includes(f))
      .sort((a, b) => { const x = val(a, a.p.name, sortK), y = val(b, b.p.name, sortK); return (x < y ? -1 : x > y ? 1 : 0) * sortDir || fold(a.p.name).localeCompare(fold(b.p.name)); });
  }, [rows, q, sortK, sortDir]);
  // the same rows under their countries; the countries stand in the order of the sort, by their own sums and dates
  const groups = useMemo<Group[]>(() => {
    if (!byCountry) return [];
    const m = new Map<string, Group>();
    for (const r of list) {
      const c = r.p.country || NO_COUNTRY;
      let g = m.get(c); if (!g) m.set(c, (g = { country: c, rows: [], talks: 0, letters: 0, total: 0, first: null, last: null }));
      g.rows.push(r); g.talks += r.t.talks; g.letters += r.t.letters; g.total += r.total;
      if (r.t.first && (!g.first || r.t.first < g.first)) g.first = r.t.first;
      if (r.t.last && (!g.last || r.t.last > g.last)) g.last = r.t.last;
    }
    const v = (g: Group) => val({ t: g, total: g.total }, g.country, sortK);
    return [...m.values()].sort((a, b) => { const x = v(a), y = v(b); return (x < y ? -1 : x > y ? 1 : 0) * sortDir || fold(a.country).localeCompare(fold(b.country)); });
  }, [list, byCountry, sortK, sortDir]);
  const mapPlaces = useMemo(() => list.filter((r) => r.p.lat != null && r.p.lng != null).map((r) => ({ lat: r.p.lat!, lng: r.p.lng!, weight: r.total, label: r.p.name, slug: r.p.slug })), [list]);
  const sum = useMemo(() => ({
    talks: rows.reduce((a, r) => a + r.t.talks, 0), letters: rows.reduce((a, r) => a + r.t.letters, 0),
    countries: new Set(rows.map((r) => r.p.country).filter(Boolean)).size, onMap: rows.filter((r) => r.p.lat != null && r.p.lng != null).length,
    max: Math.max(1, ...rows.map((r) => r.total)),
  }), [rows]);
  const click = (k: SortKey) => { const dir = sortK === k ? (sortDir === 1 ? -1 : 1) : defaultDir(k); patch({ sort: k === "total" ? null : k, dir: dir === defaultDir(k) ? null : dir === 1 ? "asc" : "desc" }); };
  const error = places.error ?? countError;
  const period = lens.active ? "in this period" : "with a known place";
  const row = ({ p, t, total }: Row) => (
    <div key={p.slug} role="row" onMouseEnter={() => setHover(p.slug)} onMouseLeave={() => setHover(null)}
      className="group relative flex items-center gap-3 border-b border-line/60 px-4 py-2.5 text-sm last:border-0 focus-within:bg-raised/60 hover:bg-raised/60">
      <div role="cell" className="min-w-0 flex-1">
        {/* the name is the link; its hit area is the whole row */}
        <Link to={to.place(p.slug)} onFocus={() => setHover(p.slug)} onBlur={() => setHover(null)}
          className="block truncate font-medium text-ink after:absolute after:inset-0 group-hover:text-accent focus-visible:text-accent focus-visible:outline-none focus-visible:after:rounded-sm focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">{p.name}</Link>
        <span className="block truncate text-xs text-muted">{onlyKind.has(p.slug) ? `The ${onlyKind.get(p.slug)} only: no town is named` : p.country || "—"}{p.lat == null && !onlyKind.has(p.slug) && <span className="text-faint"> · not on the map</span>}</span>
      </div>
      <div role="cell" className="w-16 text-right tabular-nums text-ink sm:w-20">{t.talks ? nf(t.talks) : <span className="text-faint">—</span>}</div>
      <div role="cell" className="w-16 text-right tabular-nums text-ink sm:w-20">{t.letters ? nf(t.letters) : <span className="text-faint">—</span>}</div>
      <div role="cell" className="hidden w-32 text-right text-xs tabular-nums text-muted md:block">{shortDate(t.first)}</div>
      <div role="cell" className="hidden w-32 text-right text-xs tabular-nums text-muted md:block">{shortDate(t.last)}</div>
      {/* share of the busiest place, as a thin line under the row (linear) */}
      {total > 0 && <span aria-hidden className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-accent/60" style={{ width: `${Math.max(0.4, (total / sum.max) * 100)}%` }} />}
    </div>
  );

  return (
    <Page wide>
      <PageHeader eyebrow="Cities, villages and farms" title="Places" lede="Each place where Śrīla Prabhupāda spoke or wrote, with the number of talks and letters recorded there."
        actions={<Link to={to.globe()} className="btn btn-sm max-sm:h-11"><Globe aria-hidden className="size-4" />Globe</Link>} />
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
            {/* the map is named before it is read; its key gives the sizes (R11) */}
            <h2 className="h-card border-b border-line px-4 py-2.5">Where Śrīla Prabhupāda spoke and wrote <span className="font-sans text-xs font-normal text-muted">· circle size: the talks and letters recorded {lens.active ? "in this period" : "there"}</span></h2>
            <MiniMap places={mapPlaces} activeSlug={hover} labels={12} zoomable sizeKey height={typeof window !== "undefined" && window.innerWidth < 640 ? 260 : 460} unit={TALKS_LETTERS} className="rounded-none" />
            <div className="border-t border-line px-4 py-2 text-xs text-faint">Drag to pan · pinch or use the buttons to zoom · select a circle to open the place. With the keyboard the map is one stop: the arrow keys move from circle to circle.</div>
          </div>

          {/* one row from 640 px up; on a phone the field and the count share the first row and the two switches take the second */}
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <label className="relative min-w-40 flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => writeQ(q)} placeholder="Place or country" aria-label="Filter places"
                className="h-11 w-full rounded-full border border-line bg-surface pl-9 pr-3 text-base text-ink placeholder:text-faint focus:border-accent focus:outline-none sm:h-10 sm:text-sm" />
            </label>
            <span className="text-sm tabular-nums text-muted" role="status">{nf(list.length)} {list.length === 1 ? "place" : "places"}{list.length !== rows.length && ` of ${nf(rows.length)}`}</span>
            <div className="flex items-center gap-2 max-sm:basis-full sm:ml-auto">
              <button type="button" onClick={() => patch({ by: byCountry ? null : "country" })} aria-pressed={byCountry} className={cn("tab text-xs max-sm:min-h-11", byCountry && "is-active")}>By country</button>
              <button type="button" onClick={() => click("total")} aria-pressed={sortK === "total"} className={cn("tab text-xs max-sm:min-h-11", sortK === "total" && "is-active")}>
                Most recorded first{sortK === "total" && (sortDir === 1 ? <ArrowUp className="size-3" aria-label="ascending" /> : <ArrowDown className="size-3" aria-label="descending" />)}
              </button>
            </div>
          </div>
          <div className="card overflow-hidden" role="table" aria-label="Places" aria-rowcount={list.length + groups.length + 1}>
            <div role="rowgroup">
              <div role="row" className="flex items-center gap-3 border-b border-line bg-raised/50 px-4 py-1">
                {COLS.map((c) => (
                  <div key={c.k} role="columnheader" aria-sort={sortK === c.k ? (sortDir === 1 ? "ascending" : "descending") : "none"} className={cn(c.cls, c.end && "text-right")}>
                    <button type="button" onClick={() => click(c.k)} className={cn("label inline-flex min-h-9 items-center gap-1 hover:text-ink max-sm:min-h-11", sortK === c.k && "text-accent")}>
                      {c.label}{sortK === c.k && (sortDir === 1 ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />)}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {list.length === 0 ? <Empty>{q.trim() ? <>No place matches “{q}”{lens.active ? " within the time lens" : ""}.</> : "No place has anything recorded within the time lens."}</Empty>
              : byCountry ? groups.map((g, gi) => (
                <div key={g.country} role="rowgroup" data-country={g.country}>
                  {/* the country with its own sums, in the columns of the table */}
                  <div role="row" className={cn("flex items-center gap-3 border-b border-line bg-raised/40 px-4 py-2 text-sm", gi > 0 && "border-t")}>
                    <div role="rowheader" className="min-w-0 flex-1 truncate">
                      {/* a country among others narrows the list to itself (the filter field and the address say so) */}
                      {groups.length > 1 && g.country !== NO_COUNTRY
                        ? <button type="button" onClick={() => { setQ(g.country); writeQ(g.country); }} title={`Only the places in ${["UK", "USA", "Netherlands", "Philippines"].includes(g.country) ? "the " : ""}${g.country}`} className="font-semibold text-ink underline-offset-4 hover:text-accent hover:underline focus-visible:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{g.country}<span className="sr-only">: show only its places</span></button>
                        : <span className="font-semibold text-ink">{g.country}</span>}
                      {" "}<span className="text-xs tabular-nums text-muted">· {nf(g.rows.length)} {g.rows.length === 1 ? "place" : "places"}</span>
                    </div>
                    <div role="cell" className="w-16 text-right font-semibold tabular-nums text-ink sm:w-20">{g.talks ? nf(g.talks) : <span className="font-normal text-faint">—</span>}</div>
                    <div role="cell" className="w-16 text-right font-semibold tabular-nums text-ink sm:w-20">{g.letters ? nf(g.letters) : <span className="font-normal text-faint">—</span>}</div>
                    <div role="cell" className="hidden w-32 text-right text-xs tabular-nums text-muted md:block">{shortDate(g.first)}</div>
                    <div role="cell" className="hidden w-32 text-right text-xs tabular-nums text-muted md:block">{shortDate(g.last)}</div>
                  </div>
                  {g.rows.map(row)}
                </div>
              )) : <div role="rowgroup">{list.map(row)}</div>}
          </div>
          <p className="mt-3 text-xs text-faint">A recording that the source holds in two files is counted once. Talks and letters whose place is not known are not in this table. The line under a row shows its talks and letters as a share of the place with the most.{onlyKind.size > 0 && " Where the source names only a country, a state or a district and no town, that stands in the list as a place of its own, with no point on the map."}</p>
        </>
      )}
    </Page>
  );
}
