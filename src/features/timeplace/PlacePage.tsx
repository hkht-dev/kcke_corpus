/* City page: stats, map, year-by-year chart, visits, and everything spoken and written there. */
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BookmarkButton } from "@/components/BookmarkButton";
import { useJourney, useLectures, useLetters, usePlaces } from "@/lib/data";
import type { Place } from "@/lib/types";
import { fmtDate, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { MiniMap } from "./MiniMap";
import { DAY, LetterRow, TALKS_LETTERS, TalkRow, VirtualList, fmtRange, isIso, isoToMs, useSize } from "./shared";

function YearBars({ place }: { place: Place }) {
  const nav = useNavigate();
  const [setEl, { w }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const years = useMemo(() => {
    const ys = Object.keys(place.byYear ?? {}).map(Number).filter((y) => y > 1900).sort((a, b) => a - b);
    if (!ys.length) return [];
    const out: { y: number; L: number; T: number }[] = [];
    for (let y = ys[0]; y <= ys[ys.length - 1]; y++) { const v = place.byYear[String(y)]; out.push({ y, L: v?.[0] ?? 0, T: v?.[1] ?? 0 }); }
    return out;
  }, [place]);
  const H = 220, M = { t: 14, r: 8, b: 26, l: 36 };
  const W = Math.max(w, 240); const max = Math.max(1, ...years.map((d) => d.L + d.T));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
  const bw = (W - M.l - M.r) / Math.max(1, years.length); const ih = H - M.t - M.b;
  const y = (v: number) => M.t + ih - (v / nice) * ih;
  const ticks = [0, nice / 2, nice];
  if (!years.length) return <Empty>No dated records here.</Empty>;
  const hv = hover != null ? years[hover] : null;
  return (
    <div ref={setEl} className="relative">
      <svg width={W} height={H} role="img" aria-label={`Talks and letters per year in ${place.name}`}>
        {ticks.map((t) => (
          <g key={t}><line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t ? "2 4" : undefined} />
            <text x={M.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill="var(--faint)" className="tabular-nums">{nf(Math.round(t))}</text></g>
        ))}
        {years.map((d, i) => {
          const x = M.l + i * bw; const pad = Math.min(4, bw * 0.15); const hL = (d.L / nice) * ih, hT = (d.T / nice) * ih;
          return (
            <g key={d.y} className="cursor-pointer" tabIndex={0} role="link" aria-label={`${d.y}: ${d.L} talks, ${d.T} letters. Open on the timeline`}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
              onClick={() => nav(`${to.timeline()}?from=${d.y}-01-01&to=${d.y}-12-31`)} onKeyDown={(e) => { if (e.key === "Enter") nav(`${to.timeline()}?from=${d.y}-01-01&to=${d.y}-12-31`); }}>
              <rect x={x} y={M.t} width={bw} height={ih} fill={hover === i ? "var(--raised)" : "transparent"} />
              <rect x={x + pad} y={y(d.L)} width={Math.max(1, bw - pad * 2)} height={hL} fill="var(--c-lectures)" rx={Math.min(3, bw / 4)} />
              <rect x={x + pad} y={y(d.L) - hT} width={Math.max(1, bw - pad * 2)} height={hT} fill="var(--c-letters)" rx={Math.min(3, bw / 4)} />
              {(bw > 26 || d.y % 5 === 0 || years.length < 8) && <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize={10} fill="var(--muted)" className="tabular-nums">{bw > 34 ? d.y : `’${String(d.y).slice(2)}`}</text>}
            </g>
          );
        })}
      </svg>
      {hv && hover != null && (
        <div className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-lg" style={{ left: Math.min(Math.max(M.l + hover * bw + bw / 2, 70), W - 70), top: 0 }}>
          <span className="font-semibold text-ink">{hv.y}</span> · <span className="text-lectures tabular-nums">{hv.L} talks</span> · <span className="text-letters tabular-nums">{hv.T} letters</span>
        </div>
      )}
      <div className="mt-1 flex items-center gap-4 text-xs text-muted"><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-lectures" />Talks</span><span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-letters" />Letters</span><span className="ml-auto text-faint">Click a year to open it on the timeline</span></div>
    </div>
  );
}

export default function PlacePage() {
  const { slug = "" } = useParams();
  const places = usePlaces(); const lectures = useLectures(); const letters = useLetters(); const journey = useJourney();
  const [tab, setTab] = useState<"talks" | "letters">("talks");
  const place = useMemo(() => (places.data ?? []).find((p) => p.slug === slug) ?? null, [places.data, slug]);
  // This page is about one place, so its stats, map, year chart and visits stay whole; the two lists follow the site-wide time lens.
  const lens = useLensFilter();
  const talks = useMemo(() => (lectures.data ?? []).filter((l) => l.place === slug && lens.test(l.d)).sort((a, b) => (a.d ?? "9").localeCompare(b.d ?? "9")), [lectures.data, slug, lens]);
  const lets = useMemo(() => (letters.data ?? []).filter((l) => l.place === slug && lens.test(l.d)).sort((a, b) => (a.d ?? "9").localeCompare(b.d ?? "9")), [letters.data, slug, lens]);
  const visits = useMemo(() => (journey.data ?? []).filter((s) => s.place === slug && isIso(s.from) && isIso(s.to)), [journey.data, slug]);
  const daysHere = visits.reduce((a, s) => a + Math.round((isoToMs(s.to) - isoToMs(s.from)) / DAY) + 1, 0);
  const others = useMemo(() => (places.data ?? []).filter((p) => p.lat != null && p.lng != null).map((p) => ({ lat: p.lat!, lng: p.lng!, weight: p.lectures + p.letters, label: p.name, slug: p.slug })), [places.data]);
  const showTab = tab === "talks" && talks.length === 0 && lets.length > 0 ? "letters" : tab === "letters" && lets.length === 0 && talks.length > 0 ? "talks" : tab;

  if (places.isLoading) return <Page wide><Loading /></Page>;
  if (places.error) return <Page wide><ErrorState error={places.error} /></Page>;
  if (!place) return <Page wide><Empty>No place called “{slug}” in the corpus. <Link to={to.places()} className="text-accent underline">See all places</Link></Empty></Page>;
  const hasGeo = place.lat != null && place.lng != null;

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Places", to: to.places() }, { label: place.name }]} eyebrow={place.country || "Place"} title={place.name}
        lede={place.first ? `Records from ${place.name} span ${place.first === place.last ? fmtDate(place.first) : fmtRange(place.first, place.last ?? place.first)}.` : undefined}
        actions={<BookmarkButton kind="place" id={place.slug} title={place.name} href={to.place(place.slug)} />} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Talks" value={<span className="text-lectures">{nf(place.lectures)}</span>} />
        <Stat label="Letters" value={<span className="text-letters">{nf(place.letters)}</span>} />
        <Stat label="Visits" value={nf(visits.length)} sub={daysHere ? `spanning ${nf(daysHere)} days` : undefined} />
        <Stat label="Years" value={nf(Object.keys(place.byYear ?? {}).length)} sub={place.first ? `${place.first.slice(0, 4)}–${(place.last ?? place.first).slice(0, 4)}` : undefined} />
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="card overflow-hidden">
          {hasGeo ? <MiniMap height={280} places={others} activeSlug={place.slug} center={{ lat: place.lat!, lng: place.lng! }} className="rounded-none" unit={TALKS_LETTERS} ariaLabel={`Globe view centred on ${place.name}`} />
            : <div className="grid h-40 place-items-center px-6 text-center text-sm text-faint">This place has not been located on the map yet.</div>}
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-muted">
            <span className="tabular-nums">{hasGeo ? `${Math.abs(place.lat!).toFixed(2)}°${place.lat! >= 0 ? "N" : "S"}, ${Math.abs(place.lng!).toFixed(2)}°${place.lng! >= 0 ? "E" : "W"}` : "No coordinates"}</span>
            <Link to={`${to.globe()}?place=${place.slug}`} className="text-accent hover:underline">On the globe →</Link>
          </div>
        </div>
        <div className="card p-4 sm:p-5">
          <h2 className="mb-3 font-display text-xl font-semibold text-ink">Year by year</h2>
          <YearBars place={place} />
        </div>
      </div>

      {visits.length > 0 && (
        <section className="mb-8" aria-label="Visits">
          <h2 className="mb-3 font-display text-2xl font-semibold text-ink">Visits <span className="text-base font-normal tabular-nums text-faint">{visits.length}</span></h2>
          <div className="scrollbar-thin grid max-h-72 grid-cols-1 gap-2 overflow-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {visits.map((s) => { const n = Math.round((isoToMs(s.to) - isoToMs(s.from)) / DAY) + 1; return (
              <Link key={s.from} to={to.day(s.from)} className="card group flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:border-accent/60">
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{fmtRange(s.from, s.to)}</span>
                  <span className="text-xs tabular-nums text-muted">{n} day{n === 1 ? "" : "s"} · {nf(s.n)} record{s.n === 1 ? "" : "s"}</span></span>
                <span className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.sqrt(n / 120) * 100)}%` }} /></span>
              </Link>
            ); })}
          </div>
        </section>
      )}

      <section aria-label="Talks and letters from this place">
        <LensBanner className="mb-3" />
        <div className="mb-3 flex items-center gap-1 border-b border-line" role="tablist">
          {([["talks", "Talks", talks.length, "text-lectures"], ["letters", "Letters", lets.length, "text-letters"]] as const).map(([k, label, n, col]) => (
            <button key={k} type="button" role="tab" aria-selected={showTab === k} onClick={() => setTab(k)} disabled={n === 0}
              className={cn("-mb-px border-b-2 px-4 py-2 font-display text-lg transition-colors disabled:opacity-40", showTab === k ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")}>
              {label} <span className={cn("text-sm tabular-nums", col)}>{nf(n)}</span>
            </button>
          ))}
        </div>
        {lectures.isLoading || letters.isLoading ? <Loading /> : talks.length + lets.length === 0 ? <Empty>{lens.active ? "Nothing recorded at this place falls inside the time lens." : "No talks or letters are linked to this place."}</Empty> : (
          <div className="card p-1.5" role="tabpanel">
            {showTab === "talks"
              ? <VirtualList items={talks} height="70vh" estimate={62} resetKey={slug} getKey={(l) => l.id} render={(l) => <TalkRow l={l} showPlace={false} />} />
              : <VirtualList items={lets} height="70vh" estimate={80} resetKey={slug} getKey={(l) => l.id} render={(l) => <LetterRow l={l} showPlace={false} />} />}
          </div>
        )}
      </section>
    </Page>
  );
}
