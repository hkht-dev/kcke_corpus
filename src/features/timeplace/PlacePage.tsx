/* One place: what the records hold for it — first and last record, stays, talks and letters year by year, the kinds of talk
   given there, whom the letters went to, where the journey led before and after — and then every talk and letter from there.
   Counted from the talk and letter records themselves: one recording is one talk, and a record dated to a month or a year
   only still counts in its year. */
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { scaleLinear } from "d3";
import { ArrowRight } from "lucide-react";
import { BookmarkButton } from "@/components/BookmarkButton";
import { useJourney, useLetters, usePeople, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub } from "@/lib/types";
import { fmtDate, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, TabPanel, Tabs, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CAT_GROUPS, catGroup } from "@/features/lectures/lib";
import { LensBanner, useLensFilter, type LensFilter } from "@/features/shell/TimeLens";
import { MiniMap } from "./MiniMap";
import { LetterRow, REGIONS, SeriesKey, TALKS_LETTERS, TALK_KIND_PLURAL, TalkRow, VirtualList, dayNum, fmtRange, isIso, isoToMs, recordInLens, regionOf, useRecordings, useSize, yearOfRecord } from "./shared";

const plural = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;
const byWhen = (a: { d: string | null; dp?: string; id: string }, b: { d: string | null; dp?: string; id: string }) => (a.d ?? a.dp ?? "9999").localeCompare(b.d ?? b.dp ?? "9999") || a.id.localeCompare(b.id);
const yearSpan = (y: number) => `from=${y}-01-01&to=${y}-12-31`;
const talksIn = (slug: string, y?: number, cat?: string) => `${to.lectures()}?place=${slug}${y ? `&y=${y}` : ""}${cat ? `&cat=${cat}` : ""}`;
const lettersIn = (slug: string, y?: number, person?: string) => `${to.letters()}?place=${slug}${y ? `&year=${y}` : ""}${person ? `&to=${person}` : ""}`;

/* ------------------------------------------------------------------ talks and letters per year */
interface YearRow { y: number; T: number; L: number }
/** a bar segment with the two upper corners rounded */
const topRound = (x: number, y: number, w: number, h: number, r: number) => { const q = Math.max(0, Math.min(r, w / 2, h)); return `M${x},${y + h}V${y + q}Q${x},${y} ${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h}Z`; };

function YearChart({ rows, slug, name, lens }: { rows: YearRow[]; slug: string; name: string; lens: LensFilter }) {
  const nav = useNavigate();
  const [setEl, { w }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 240, M = { t: 12, r: 8, b: 24, l: 40 }, GAP = 2;
  const W = Math.max(w, 260);
  const ys = useMemo(() => scaleLinear().domain([0, Math.max(1, ...rows.map((d) => d.T + d.L))]).nice(4).range([H - M.b, M.t]), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const ticks = ys.ticks(4).filter((t) => Number.isInteger(t));
  const bw = (W - M.l - M.r) / rows.length; const pad = Math.min(5, bw * 0.16); const base = ys(0);
  const inLens = (y: number) => !lens.active || ((!lens.from || `${y}-12-31` >= lens.from) && (!lens.to || `${y}-01-01` <= lens.to));
  const hv = hover != null ? rows[hover] : null;
  return (
    <div ref={setEl} className="relative">
      <svg width={W} height={H} role="img" aria-label={`Talks and letters recorded in ${name} in each year, ${rows[0].y} to ${rows[rows.length - 1].y}. The table below the chart gives every number.`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}><line x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} stroke="var(--line)" strokeDasharray={t ? "2 4" : undefined} />
            <text x={M.l - 6} y={ys(t) + 3.5} textAnchor="end" fontSize={11} fill="var(--faint)" className="tabular-nums">{nf(t)}</text></g>
        ))}
        {rows.map((d, i) => {
          const x = M.l + i * bw, bwid = Math.max(1, Math.min(bw - pad * 2, 64)), bx = x + (bw - bwid) / 2, r = Math.min(4, bwid / 3);
          const yT = d.T ? Math.min(ys(d.T), base - 2) : base;                                  // top of the talks segment (at least 2 px when there is one)
          const top = d.L ? Math.min(ys(d.T + d.L), yT - (d.T ? GAP : 0) - 2) : yT;           // top of the stack
          const lH = d.L ? yT - (d.T ? GAP : 0) - top : 0;
          return (
            <g key={d.y} opacity={inLens(d.y) ? 1 : 0.3} onMouseEnter={() => setHover(i)}>
              <rect x={x} y={M.t} width={bw} height={H - M.t - M.b} fill={hover === i ? "var(--raised)" : "transparent"} />
              {d.T > 0 && <path d={d.L ? `M${bx},${base}V${yT}H${bx + bwid}V${base}Z` : topRound(bx, yT, bwid, base - yT, r)} fill="var(--c-lectures)" className="cursor-pointer" onClick={() => nav(talksIn(slug, d.y))} />}
              {d.L > 0 && <path d={topRound(bx, top, bwid, lH, r)} fill="var(--c-letters)" className="cursor-pointer" onClick={() => nav(lettersIn(slug, d.y))} />}
              {(bw > 30 || d.y % 5 === 0 || rows.length < 8) && <text x={x + bw / 2} y={H - 7} textAnchor="middle" fontSize={11} fill="var(--muted)" className="tabular-nums">{bw > 38 ? d.y : `’${String(d.y).slice(2)}`}</text>}
            </g>
          );
        })}
      </svg>
      {hv && hover != null && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-muted shadow-e2" style={{ left: Math.min(Math.max(M.l + hover * bw + bw / 2, 76), W - 76) }}>
          <div className="font-semibold text-ink">{hv.y}</div>
          <SeriesKey kind="talks" className="tabular-nums">{plural(hv.T, "talk")}</SeriesKey><br />
          <SeriesKey kind="letters" className="tabular-nums">{plural(hv.L, "letter")}</SeriesKey>
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <SeriesKey kind="talks" /><SeriesKey kind="letters" />
        <span className="text-faint sm:ml-auto">{lens.active ? "Years outside the time lens are dimmed · " : ""}Select a coloured segment to open those talks or letters</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-flex min-h-9 cursor-pointer items-center text-xs font-medium text-accent hover:underline max-sm:min-h-11">Show these numbers as a table</summary>
        <div className="scrollbar-thin mt-2 max-h-72 overflow-auto rounded-lg border border-line">
          <table className="w-full text-right tabular-nums">
            <caption className="sr-only">Talks and letters recorded in {name}, by year</caption>
            <thead className="sticky top-0 bg-raised"><tr>{["Year", "Talks", "Letters", "Together"].map((h, i) => <th key={h} scope="col" className={cn("label px-3 py-1.5", i === 0 && "text-left")}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.filter((d) => d.T + d.L > 0).map((d) => (
                <tr key={d.y} className="border-t border-line/60">
                  <th scope="row" className="px-3 py-1.5 text-left font-medium"><Link to={`${to.timeline()}?${yearSpan(d.y)}`} className="text-ink hover:text-accent hover:underline" title={`${d.y} on the timeline`}>{d.y}</Link></th>
                  <td className="px-3 py-1.5">{d.T ? <Link to={talksIn(slug, d.y)} className="text-ink hover:text-accent hover:underline">{nf(d.T)}</Link> : <span className="text-faint">—</span>}</td>
                  <td className="px-3 py-1.5">{d.L ? <Link to={lettersIn(slug, d.y)} className="text-ink hover:text-accent hover:underline">{nf(d.L)}</Link> : <span className="text-faint">—</span>}</td>
                  <td className="px-3 py-1.5 text-muted">{nf(d.T + d.L)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** Fewer than five years with a record: a small table says it better than a chart. */
function YearTable({ rows, slug }: { rows: YearRow[]; slug: string }) {
  return (
    <table className="w-full max-w-md text-right text-sm tabular-nums">
      <thead><tr>{["Year", "Talks", "Letters"].map((h, i) => <th key={h} scope="col" className={cn("label px-2 py-1.5", i === 0 && "text-left")}>{h}</th>)}</tr></thead>
      <tbody>
        {rows.filter((d) => d.T + d.L > 0).map((d) => (
          <tr key={d.y} className="border-t border-line/60">
            <th scope="row" className="px-2 py-2 text-left font-medium"><Link to={`${to.timeline()}?${yearSpan(d.y)}`} className="text-ink hover:text-accent hover:underline" title={`${d.y} on the timeline`}>{d.y}</Link></th>
            <td className="px-2 py-2">{d.T ? <Link to={talksIn(slug, d.y)} className="text-ink hover:text-accent hover:underline">{nf(d.T)}</Link> : <span className="text-faint">—</span>}</td>
            <td className="px-2 py-2">{d.L ? <Link to={lettersIn(slug, d.y)} className="text-ink hover:text-accent hover:underline">{nf(d.L)}</Link> : <span className="text-faint">—</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ------------------------------------------------------------------ stays */
interface StayRow { from: string; to: string; days: number; talks: number; letters: number; href: string }
/** Every stay on one time axis: when he was here, and for how long. Shown from five stays up; the list below has the same stays as links. */
function StayStrip({ stays, color, name }: { stays: StayRow[]; color: string; name: string }) {
  const nav = useNavigate();
  const [setEl, { w }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const y0 = +stays[0].from.slice(0, 4), y1 = +stays[stays.length - 1].to.slice(0, 4);
  const t0 = Date.UTC(y0, 0, 1), t1 = Date.UTC(y1 + 1, 0, 1);
  const W = Math.max(w, 260), H = 58, L = 6, R = 6;
  const x = (ms: number) => L + ((ms - t0) / (t1 - t0)) * (W - L - R);
  const years = Array.from({ length: y1 - y0 + 2 }, (_, i) => y0 + i);
  const yw = (W - L - R) / (y1 - y0 + 1); const every = yw >= 34 ? 1 : yw >= 17 ? 2 : 5;
  const hv = hover != null ? stays[hover] : null;
  return (
    <div ref={setEl} className="relative">
      <svg width={W} height={H} role="img" aria-label={`${plural(stays.length, "stay")} in ${name} between ${y0} and ${y1}, on one time axis. The list below gives each stay.`} onMouseLeave={() => setHover(null)}>
        <rect x={L} y={8} width={W - L - R} height={24} rx={4} fill="var(--raised)" />
        {years.map((y) => <line key={y} x1={x(Date.UTC(y, 0, 1))} x2={x(Date.UTC(y, 0, 1))} y1={8} y2={36} stroke="var(--line)" />)}
        {stays.map((s, i) => { const a = x(isoToMs(s.from)), b = x(isoToMs(s.to) + 86_400_000); const wid = Math.max(3, b - a); return (
          <g key={s.from} className="cursor-pointer" onMouseEnter={() => setHover(i)} onClick={() => nav(s.href)}>
            <rect x={a - 3} y={4} width={wid + 6} height={32} fill="transparent" />
            <rect x={a} y={8} width={wid} height={24} rx={Math.min(3, wid / 2)} fill={color} stroke={hover === i ? "var(--ink)" : "var(--surface)"} strokeWidth={hover === i ? 1.5 : 1} />
          </g>
        ); })}
        {years.slice(0, -1).map((y) => (y - y0) % every === 0 && <text key={y} x={x(Date.UTC(y, 6, 1))} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--muted)" className="tabular-nums">{yw >= 34 || every > 1 ? y : `’${String(y).slice(2)}`}</text>)}
      </svg>
      {hv && hover != null && (
        <div className="pointer-events-none absolute -top-9 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-muted shadow-e2" style={{ left: Math.min(Math.max(x((isoToMs(hv.from) + isoToMs(hv.to)) / 2), 96), W - 96) }}>
          <span className="font-semibold text-ink">{fmtRange(hv.from, hv.to)}</span> · {plural(hv.days, "day")}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ page */
export default function PlacePage() {
  const { slug = "" } = useParams();
  const places = usePlaces(); const rec = useRecordings(); const letters = useLetters(); const journey = useJourney(); const people = usePeople();
  const lens = useLensFilter();
  const [tab, setTab] = useState<"talks" | "letters">("talks");
  const [allStays, setAllStays] = useState(false);
  const place = useMemo(() => (places.data ?? []).find((p) => p.slug === slug) ?? null, [places.data, slug]);
  const bySlug = useMemo(() => new Map((places.data ?? []).map((p) => [p.slug, p])), [places.data]);

  // The profile (tiles, map, year chart, stays) describes the place over all years; the two lists follow the time lens.
  const allTalks = useMemo(() => (rec.talks ?? []).filter((l) => l.place === slug).sort(byWhen), [rec.talks, slug]);
  const allLets = useMemo(() => (letters.data ?? []).filter((l) => l.place === slug).sort(byWhen), [letters.data, slug]);
  const talks = useMemo(() => (lens.active ? allTalks.filter((l) => recordInLens(l, lens)) : allTalks), [allTalks, lens]);
  const lets = useMemo(() => (lens.active ? allLets.filter((l) => recordInLens(l, lens)) : allLets), [allLets, lens]);

  const profile = useMemo(() => {
    const byYear = new Map<number, YearRow>(); let undated = 0;
    const add = (l: LectureStub | LetterStub, k: "T" | "L") => { const y = yearOfRecord(l); if (y == null) { undated++; return; } let r = byYear.get(y); if (!r) byYear.set(y, (r = { y, T: 0, L: 0 })); r[k]++; };
    for (const l of allTalks) add(l, "T"); for (const l of allLets) add(l, "L");
    const ys = [...byYear.keys()].sort((a, b) => a - b);
    const years: YearRow[] = []; if (ys.length) for (let y = ys[0]; y <= ys[ys.length - 1]; y++) years.push(byYear.get(y) ?? { y, T: 0, L: 0 });
    const busiest = [...byYear.values()].sort((a, b) => b.T + b.L - (a.T + a.L) || a.y - b.y)[0] ?? null;
    type Rec = { d: string; talk?: LectureStub; letter?: LetterStub };
    const dated: Rec[] = [...allTalks.filter((l) => l.d).map((l) => ({ d: l.d!, talk: l })), ...allLets.filter((l) => l.d).map((l) => ({ d: l.d!, letter: l }))].sort((a, b) => a.d.localeCompare(b.d));
    const kinds = new Map<string, number>(); for (const l of allTalks) { const g = catGroup(l.cat); kinds.set(g, (kinds.get(g) ?? 0) + 1); }
    const toWhom = new Map<string, { slug: string; name: string; n: number }>();
    for (const l of allLets) { if (!l.toSlug) continue; const e = toWhom.get(l.toSlug); if (e) e.n++; else toWhom.set(l.toSlug, { slug: l.toSlug, name: l.to, n: 1 }); }
    return {
      years, withRecord: byYear.size, undated, busiest, first: dated[0] ?? null, last: dated[dated.length - 1] ?? null,
      kinds: CAT_GROUPS.filter((g) => kinds.has(g)).map((g) => ({ g, n: kinds.get(g)! })),
      toWhom: [...toWhom.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 5),
    };
  }, [allTalks, allLets]);
  const names = useMemo(() => new Map((people.data ?? []).map((p) => [p.slug, p.name])), [people.data]);

  const stay = useMemo(() => {
    const all = (journey.data ?? []).filter((s) => isIso(s.from) && isIso(s.to));
    const rows: StayRow[] = []; const from = new Map<string, number>(), on = new Map<string, number>();
    all.forEach((s, i) => {
      if (s.place !== slug) return;
      const days = dayNum(s.to) - dayNum(s.from) + 1;
      const within = (l: { d: string | null }) => !!l.d && l.d >= s.from && l.d <= s.to;
      rows.push({ from: s.from, to: s.to, days, talks: allTalks.filter(within).length, letters: allLets.filter(within).length, href: days === 1 ? to.day(s.from) : `${to.timeline()}?from=${s.from}&to=${s.to}` });
      const prev = all[i - 1]?.place, next = all[i + 1]?.place;
      if (prev && prev !== slug) from.set(prev, (from.get(prev) ?? 0) + 1);
      if (next && next !== slug) on.set(next, (on.get(next) ?? 0) + 1);
    });
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
    return { rows, days: rows.reduce((a, s) => a + s.days, 0), longest: [...rows].sort((a, b) => b.days - a.days)[0] ?? null, from: top(from), on: top(on) };
  }, [journey.data, slug, allTalks, allLets]);

  const others = useMemo(() => (places.data ?? []).filter((p) => p.lat != null && p.lng != null).map((p) => ({ lat: p.lat!, lng: p.lng!, weight: p.lectures + p.letters, label: p.name, slug: p.slug })), [places.data]);
  const showTab = tab === "talks" && talks.length === 0 && lets.length > 0 ? "letters" : tab === "letters" && lets.length === 0 && talks.length > 0 ? "talks" : tab;

  if (places.isLoading) return <Page wide><Loading /></Page>;
  if (places.error) return <Page wide><ErrorState error={places.error} /></Page>;
  if (!place) return <Page wide><Empty>No place called “{slug}” in the corpus. <Link to={to.places()} className="text-accent underline">See all places</Link></Empty></Page>;
  const hasGeo = place.lat != null && place.lng != null;
  const loading = rec.isLoading || letters.isLoading || !rec.talks || !letters.data;
  const error = rec.error ?? letters.error;
  const { first, last, busiest } = profile;
  const what = (r: NonNullable<typeof first>) => (r.talk ? <Link to={to.lecture(r.talk.id)} className="text-ink hover:text-accent hover:underline">{r.talk.t || r.talk.id}</Link> : <Link to={to.letter(r.letter!.id)} className="text-ink hover:text-accent hover:underline">Letter to {r.letter!.to || "unknown recipient"}</Link>);
  const placeLinks = (list: [string, number][]) => list.map(([s, n], i) => (
    <span key={s}>{i > 0 && " · "}<Link to={to.place(s)} className="text-ink hover:text-accent hover:underline">{bySlug.get(s)?.name ?? s}</Link>{n > 1 && <span className="tabular-nums text-faint"> ×{n}</span>}</span>
  ));
  const shownStays = allStays ? stay.rows : stay.rows.slice(0, 12);
  const dt = "label mb-1", dd = "text-sm leading-relaxed text-muted";

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Places", to: to.places() }, { label: place.name }]} eyebrow={place.country || "Place"} title={place.name}
        lede={first && last ? `The records from ${place.name} span ${first.d === last.d ? fmtDate(first.d) : fmtRange(first.d, last.d)}.` : undefined}
        actions={<BookmarkButton kind="place" id={place.slug} title={place.name} href={to.place(place.slug)} />} />

      {error ? <ErrorState error={error} /> : loading ? <Loading /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Talks" tone="lectures" value={nf(allTalks.length)} sub={lens.active ? `${nf(talks.length)} within ${lens.label}` : "recordings from here"} />
            <Stat label="Letters" tone="letters" value={nf(allLets.length)} sub={lens.active ? `${nf(lets.length)} within ${lens.label}` : "written from here"} />
            <Stat label="Stays" value={nf(stay.rows.length)} sub={stay.days ? `${plural(stay.days, "day")} in all` : "none on record"} />
            <Stat label="Years with a record" value={nf(profile.withRecord)} sub={profile.years.length ? (profile.years.length === 1 ? String(profile.years[0].y) : `${profile.years[0].y}–${profile.years[profile.years.length - 1].y}`) : undefined} />
          </div>

          <div className="mb-8 grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
            <div className="card overflow-hidden">
              {hasGeo ? <MiniMap height={typeof window !== "undefined" && window.innerWidth < 640 ? 280 : 364} places={others} activeSlug={place.slug} center={{ lat: place.lat!, lng: place.lng! }} className="rounded-none" unit={TALKS_LETTERS} ariaLabel={`Globe view centred on ${place.name}`} />
                : <div className="grid h-40 place-items-center px-6 text-center text-sm text-faint">This place has not been located on the map yet.</div>}
              <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-muted">
                <span className="tabular-nums">{hasGeo ? `${Math.abs(place.lat!).toFixed(2)}°${place.lat! >= 0 ? "N" : "S"}, ${Math.abs(place.lng!).toFixed(2)}°${place.lng! >= 0 ? "E" : "W"}` : "No coordinates"}</span>
                <Link to={`${to.globe()}?place=${place.slug}`} className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:gap-1">On the globe <ArrowRight className="inline size-3.5" aria-hidden /></Link>
              </div>
            </div>
            <section className="card p-5 sm:p-6" aria-labelledby="place-years">
              <h2 id="place-years" className="h-card">Talks and letters, year by year</h2>
              <p className="mb-3 mt-0.5 text-xs text-muted">Number recorded at {place.name} in each year{profile.undated > 0 ? ` · ${plural(profile.undated, "record")} without a date ${profile.undated === 1 ? "is" : "are"} not in the chart` : ""}</p>
              {profile.withRecord >= 5 ? <YearChart rows={profile.years} slug={place.slug} name={place.name} lens={lens} /> : profile.withRecord > 0 ? <YearTable rows={profile.years} slug={place.slug} /> : <Empty>No dated records here.</Empty>}
            </section>
          </div>

          <section className="mb-8" aria-labelledby="place-record">
            <h2 id="place-record" className="h-section mb-3">In the record</h2>
            <dl className="card grid grid-cols-1 gap-x-8 gap-y-5 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
              {first && <div><dt className={dt}>First record</dt><dd className={dd}><Link to={to.day(first.d)} className="font-medium text-ink hover:text-accent hover:underline">{fmtDate(first.d)}</Link><br />{what(first)}</dd></div>}
              {last && last !== first && <div><dt className={dt}>Last record</dt><dd className={dd}><Link to={to.day(last.d)} className="font-medium text-ink hover:text-accent hover:underline">{fmtDate(last.d)}</Link><br />{what(last)}</dd></div>}
              {busiest && profile.withRecord > 1 && <div><dt className={dt}>Busiest year</dt><dd className={dd}><Link to={`${to.timeline()}?${yearSpan(busiest.y)}`} className="font-medium text-ink hover:text-accent hover:underline">{busiest.y}</Link><br />{plural(busiest.T, "talk")} and {plural(busiest.L, "letter")}</dd></div>}
              {stay.longest && <div><dt className={dt}>Longest stay</dt><dd className={dd}><Link to={stay.longest.href} className="font-medium text-ink hover:text-accent hover:underline">{fmtRange(stay.longest.from, stay.longest.to)}</Link><br />{plural(stay.longest.days, "day")}{stay.rows.length > 1 ? ` · one of ${nf(stay.rows.length)} stays` : ""}</dd></div>}
              {profile.kinds.length > 0 && <div><dt className={dt}>Talks given here</dt><dd className={dd}>{profile.kinds.map(({ g, n }, i) => <span key={g}>{i > 0 && " · "}<Link to={talksIn(place.slug, undefined, g)} className="text-ink hover:text-accent hover:underline">{TALK_KIND_PLURAL[g]}</Link> <span className="tabular-nums">{nf(n)}</span></span>)}</dd></div>}
              {profile.toWhom.length > 0 && <div><dt className={dt}>Letters from here went most often to</dt><dd className={dd}>{profile.toWhom.map((r, i) => <span key={r.slug}>{i > 0 && " · "}<Link to={lettersIn(place.slug, undefined, r.slug)} className="text-ink hover:text-accent hover:underline">{names.get(r.slug) ?? r.name}</Link> <span className="tabular-nums">{nf(r.n)}</span></span>)}<span className="mt-1 block text-xs text-faint">Counted by the first-named recipient of each letter.</span></dd></div>}
              {stay.from.length > 0 && <div><dt className={dt}>Came here from</dt><dd className={dd}>{placeLinks(stay.from)}</dd></div>}
              {stay.on.length > 0 && <div><dt className={dt}>Went on to</dt><dd className={dd}>{placeLinks(stay.on)}</dd></div>}
            </dl>
          </section>

          {stay.rows.length > 0 && (
            <section className="mb-8" aria-labelledby="place-stays">
              <h2 id="place-stays" className="h-section">Stays <span className="text-base font-normal tabular-nums text-faint">{nf(stay.rows.length)}</span></h2>
              <p className="mb-3 mt-1 max-w-3xl text-sm text-muted">A stay runs from the first to the last dated talk or letter at {place.name} before the records move to another place. Days without a record inside a stay are counted with it.</p>
              {stay.rows.length >= 5 && <div className="card mb-3 px-4 pb-1 pt-4"><StayStrip stays={stay.rows} color={`var(${REGIONS[regionOf(place.country)].cssVar})`} name={place.name} /></div>}
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {shownStays.map((s) => (
                  <li key={s.from}>
                    <Link to={s.href} className="card card-hover group block px-4 py-3">
                      <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{fmtRange(s.from, s.to)}</span>
                      <span className="text-xs tabular-nums text-muted">{plural(s.days, "day")} · {plural(s.talks, "talk")} · {plural(s.letters, "letter")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {stay.rows.length > 12 && <button type="button" className="btn btn-sm mt-3 max-sm:h-11" aria-expanded={allStays} onClick={() => setAllStays((v) => !v)}>{allStays ? "Show the first 12 stays" : `Show all ${nf(stay.rows.length)} stays`}</button>}
            </section>
          )}

          <section aria-labelledby="place-items">
            <h2 id="place-items" className="h-section mb-3">Spoken and written here</h2>
            <LensBanner className="mb-3" />
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <Tabs idBase="place-list" aria-label="Talks or letters" value={showTab} onChange={setTab}
                tabs={[{ id: "talks", label: "Talks", count: nf(talks.length), disabled: talks.length === 0 }, { id: "letters", label: "Letters", count: nf(lets.length), disabled: lets.length === 0 }]} />
              <Link to={showTab === "talks" ? talksIn(place.slug) : lettersIn(place.slug)} className="text-sm font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:gap-1">{showTab === "talks" ? "Filter and search these talks" : "Filter and search these letters"} <ArrowRight className="inline size-3.5" aria-hidden /></Link>
            </div>
            {talks.length + lets.length === 0 ? <Empty>{lens.active ? "Nothing recorded at this place falls inside the time lens." : "No talks or letters are linked to this place."}</Empty> : (
              <>
                <TabPanel idBase="place-list" id="talks" active={showTab === "talks"} className="card p-1.5">
                  <VirtualList items={talks} height="70vh" estimate={62} resetKey={slug} getKey={(l) => l.id} render={(l) => <TalkRow l={l} showPlace={false} also={rec.second?.get(l.id)?.length} />} />
                </TabPanel>
                <TabPanel idBase="place-list" id="letters" active={showTab === "letters"} className="card p-1.5">
                  <VirtualList items={lets} height="70vh" estimate={80} resetKey={slug} getKey={(l) => l.id} render={(l) => <LetterRow l={l} showPlace={false} />} />
                </TabPanel>
              </>
            )}
          </section>
        </>
      )}
    </Page>
  );
}
