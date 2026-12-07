/* One place: what the records hold for it — first and last record, stays, talks and letters year by year, the kinds of talk
   given there, whom the letters went to, where the journey led before and after — and then every talk and letter from there.
   Counted from the talk and letter records themselves: one recording is one talk, and a record dated to a month or a year
   only still counts in its year. The circles of the map are counted the same way, so the label of this place on the map
   is the sum of the two tiles above it.

   The address keeps what the reader chose: ?tab=letters (the list shown), ?stays=all (every stay listed) and
   ?stay=<day> (the stay that is told: its first day, or any day inside it). All three are written with replace, so Back
   leaves the page and comes back to it as it was. */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { scaleLinear } from "d3";
import { ArrowRight, ChevronDown, Route, X } from "lucide-react";
import { BookmarkButton } from "@/components/BookmarkButton";
import { useLectures, useLetters, usePeople, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub, Place, Stay } from "@/lib/types";
import { fmtDate, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, NotFoundState, Page, PageHeader, Stat, TabPanel, Tabs, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { CAT_GROUPS, catGroup } from "@/features/lectures/lib";
import { recipientSlugs } from "@/features/letters/lib";
import { placeJourneys } from "@/features/journeys/definitions";
import { LensBanner, useLensFilter, type LensFilter } from "@/features/shell/TimeLens";
import { ConstellationLink } from "@/features/letters/parts";
import { MapPlaceList, MiniMap } from "./MiniMap";
import { LetterRow, NO_TALLY, REGIONS, SeriesKey, TALKS_LETTERS, TALK_KIND_PLURAL, TalkRow, VirtualList, dayNum, fmtRange, isIso, isoToMs, recordInLens, regionOf, stayOn, tallyPlaces, useRecordings, useSize, useStays, yearOfRecord } from "./shared";

const plural = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;
/** "3 talks and 5 letters" · "5 letters" · "" — a number that is nought is not said. */
const talksAndLetters = (T: number, L: number, sep = " and ") => [T ? plural(T, "talk") : "", L ? plural(L, "letter") : ""].filter(Boolean).join(sep);
const byWhen = (a: { d: string | null; dp?: string; id: string }, b: { d: string | null; dp?: string; id: string }) => (a.d ?? a.dp ?? "9999").localeCompare(b.d ?? b.dp ?? "9999") || a.id.localeCompare(b.id);
const yearSpan = (y: number) => `from=${y}-01-01&to=${y}-12-31`;
const talksIn = (slug: string, y?: number, cat?: string) => `${to.lectures()}?place=${slug}${y ? `&y=${y}` : ""}${cat ? `&cat=${cat}` : ""}`;
const lettersIn = (slug: string, y?: number, person?: string) => `${to.letters()}?place=${slug}${y ? `&year=${y}` : ""}${person ? `&to=${person}` : ""}`;
/** The address of one stay on its place page. */
const stayAt = (place: string, from: string) => `${to.place(place)}?stay=${from}`;
/** "in India", "in the UK": the country names of the index that take the article */
const inCountry = (c: string) => `in ${["UK", "USA", "Netherlands", "Philippines"].includes(c) ? "the " : ""}${c}`;
const inkLink = "text-ink hover:text-accent hover:underline";
/** Whom letters went to, most first. A letter counts for every person the letter index lists it under: the first-named
    recipient today, each of them once the index names them all (`recipientSlugs`); `several` says which of the two. */
function recipients(letters: LetterStub[], top: number) {
  const who = new Map<string, { slug: string; name: string; n: number }>(); let several = false;
  for (const l of letters) {
    const to = recipientSlugs(l).filter(Boolean); if (to.length > 1) several = true;
    for (const slug of to) { const e = who.get(slug); if (e) e.n++; else who.set(slug, { slug, name: slug === l.toSlug ? l.to : slug, n: 1 }); }
  }
  return { list: [...who.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, top), several };
}
const countedBy = (several: boolean) => (several ? "A letter to several people is counted for each of them." : "Counted by the first-named recipient of each letter.");

/* The guided journey of a place ("Śrīla Prabhupāda in …"): the journeys module says which places have one. Built once
   per data set — every place page asks the same question of the same three indexes. */
let pathsMemo: { key: [unknown, unknown, unknown]; map: Map<string, string> } | null = null;
function journeyOfPlace(lectures: LectureStub[] | undefined, letters: LetterStub[] | undefined, places: Place[] | undefined, slug: string): string | null {
  if (!lectures || !letters || !places) return null;
  if (!pathsMemo || pathsMemo.key[0] !== lectures || pathsMemo.key[1] !== letters || pathsMemo.key[2] !== places) pathsMemo = { key: [lectures, letters, places], map: placeJourneys({ lectures, letters, places }) };
  return pathsMemo.map.get(slug) ?? null;
}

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
                  <th scope="row" className="px-3 py-1.5 text-left font-medium"><Link to={`${to.timeline()}?${yearSpan(d.y)}`} className={inkLink} title={`${d.y} on the timeline`}>{d.y}</Link></th>
                  <td className="px-3 py-1.5">{d.T ? <Link to={talksIn(slug, d.y)} className={inkLink}>{nf(d.T)}</Link> : <span className="text-faint">—</span>}</td>
                  <td className="px-3 py-1.5">{d.L ? <Link to={lettersIn(slug, d.y)} className={inkLink}>{nf(d.L)}</Link> : <span className="text-faint">—</span>}</td>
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
            <th scope="row" className="px-2 py-2 text-left font-medium"><Link to={`${to.timeline()}?${yearSpan(d.y)}`} className={inkLink} title={`${d.y} on the timeline`}>{d.y}</Link></th>
            <td className="px-2 py-2">{d.T ? <Link to={talksIn(slug, d.y)} className={inkLink}>{nf(d.T)}</Link> : <span className="text-faint">—</span>}</td>
            <td className="px-2 py-2">{d.L ? <Link to={lettersIn(slug, d.y)} className={inkLink}>{nf(d.L)}</Link> : <span className="text-faint">—</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ------------------------------------------------------------------ stays */
interface StayRow { from: string; to: string; days: number; talks: number; letters: number; href: string; prev: Stay | null; next: Stay | null }
/** Every stay on one time axis: when he was here, and for how long. Shown from five stays up; a bar opens its stay, as its
    button in the list below does (the list is the way in for the keyboard). */
function StayStrip({ stays, color, name, open, onPick }: { stays: StayRow[]; color: string; name: string; open: string | null; onPick: (from: string) => void }) {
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
        {stays.map((s, i) => { const a = x(isoToMs(s.from)), b = x(isoToMs(s.to) + 86_400_000); const wid = Math.max(3, b - a); const on = hover === i || open === s.from; return (
          <g key={s.from} className="cursor-pointer" onMouseEnter={() => setHover(i)} onClick={() => onPick(s.from)}>
            <rect x={a - 3} y={4} width={wid + 6} height={32} fill="transparent" />
            <rect x={a} y={8} width={wid} height={24} rx={Math.min(3, wid / 2)} fill={color} stroke={on ? "var(--ink)" : "var(--surface)"} strokeWidth={on ? 1.5 : 1} />
            {open === s.from && <path d={`M${a + wid / 2 - 4},1H${a + wid / 2 + 4}L${a + wid / 2},6Z`} fill="var(--ink)" />}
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

/** One stay told from the records: how long, what was spoken, whom the letters went to, where the journey came from and
    went on to, and then every talk and letter of the stay in date order. Everything is counted from the records of this
    place dated inside the stay; nothing is said that they do not hold. */
function StayPanel({ s, nth, total, place, talks, lets, also, personName, placeName, setRef, onClose, journey }: {
  s: StayRow; nth: number; total: number; place: Place; talks: LectureStub[]; lets: LetterStub[]; also: (id: string) => number | undefined;
  personName: (slug: string, fallback: string) => string; placeName: (slug: string) => string; setRef: (el: HTMLElement | null) => void; onClose: () => void;
  /** the slug of the place's guided journey, when it has one */ journey?: string | null;
}) {
  const d = useMemo(() => {
    const within = (l: { d: string | null }) => !!l.d && l.d >= s.from && l.d <= s.to;
    const T = talks.filter(within), L = lets.filter(within);
    const items: { d: string; id: string; talk?: LectureStub; letter?: LetterStub }[] = [...T.map((l) => ({ d: l.d!, id: l.id, talk: l })), ...L.map((l) => ({ d: l.d!, id: l.id, letter: l }))];
    items.sort((a, b) => a.d.localeCompare(b.d) || (a.talk ? 0 : 1) - (b.talk ? 0 : 1) || a.id.localeCompare(b.id));   // date order; on one day the talks, then the letters
    const kinds = new Map<string, number>(); for (const l of T) { const g = catGroup(l.cat); kinds.set(g, (kinds.get(g) ?? 0) + 1); }
    const who = recipients(L, 3);
    return {
      items, T: T.length, L: L.length, recordDays: new Set(items.map((r) => r.d)).size,
      kinds: CAT_GROUPS.filter((g) => kinds.has(g)).map((g) => ({ g, n: kinds.get(g)! })),
      who: who.list, several: who.several,
    };
  }, [s, talks, lets]);
  const dt = "label mb-1", dd = "text-sm leading-relaxed text-muted";
  const leg = (o: Stay | null, before: boolean) => {
    if (!o) return <>{before ? "Nothing earlier: this is the first stay of the travel record." : "Nothing later: this is the last stay of the travel record."}</>;
    const apart = before ? dayNum(s.from) - dayNum(o.to) : dayNum(o.from) - dayNum(s.to);
    return (
      <>
        <Link to={stayAt(o.place, o.from)} className={cn("font-medium", inkLink)}>{o.place === place.slug ? `${place.name} again` : placeName(o.place)}</Link>
        <br />{fmtRange(o.from, o.to)}
        <span className="block text-xs text-faint">{before ? (apart <= 1 ? "that stay ends the day before this one begins" : `that stay ends ${nf(apart)} days before this one begins`) : apart <= 1 ? "that stay begins the day after this one ends" : `that stay begins ${nf(apart)} days after this one ends`}</span>
      </>
    );
  };
  const oneDay = s.days === 1;
  return (
    <section ref={setRef} id="place-stay" aria-labelledby="place-stay-title" className="card scroll-mt-40 border-accent/40 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="label">Stay {nf(nth)} of {nf(total)} at {place.name}</div>
          <h3 id="place-stay-title" className="h-card mt-0.5">{fmtRange(s.from, s.to)}</h3>
          <p className="mt-1 text-sm text-muted">{plural(s.days, "day")}{!oneDay && d.recordDays > 0 ? `, ${nf(d.recordDays)} of them with a record` : ""}{d.T + d.L > 0 ? ` · ${talksAndLetters(d.T, d.L)}` : ""}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-icon btn-sm max-sm:size-11" aria-label="Close this stay" title="Close this stay" onClick={onClose}><X aria-hidden className="size-4" /></button>
      </div>
      <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
        <div><dt className={dt}>Came from</dt><dd className={dd}>{leg(s.prev, true)}</dd></div>
        <div><dt className={dt}>Went on to</dt><dd className={dd}>{leg(s.next, false)}</dd></div>
        {d.kinds.length > 0 && <div><dt className={dt}>Spoken during this stay</dt><dd className={dd}>{d.kinds.map(({ g, n }, i) => <span key={g}>{i > 0 && " · "}{TALK_KIND_PLURAL[g]} <span className="tabular-nums text-ink">{nf(n)}</span></span>)}</dd></div>}
        {d.who.length > 0 && <div><dt className={dt}>Letters went most often to</dt><dd className={dd}>{d.who.map((r, i) => <span key={r.slug}>{i > 0 && " · "}<Link to={to.person(r.slug)} className={inkLink}>{personName(r.slug, r.name)}</Link> <span className="tabular-nums">{nf(r.n)}</span></span>)}<span className="mt-1 block text-xs text-faint">{countedBy(d.several)}</span></dd></div>}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to={s.href} className="btn btn-sm max-sm:h-11">{oneDay ? "Open this day" : "This stay on the timeline"}<ArrowRight aria-hidden className="size-3.5" /></Link>
        {/* a place on the map: the globe opens on this very stay, stepping stay by stay (?stay=); else on its month */}
        {place.lat != null && place.lng != null
          ? <Link to={`${to.globe()}?stay=${s.from}`} className="btn btn-sm max-sm:h-11">This stay on the globe<ArrowRight aria-hidden className="size-3.5" /></Link>
          : <Link to={`${to.globe()}?m=${s.from.slice(0, 7)}&place=${place.slug}`} className="btn btn-sm max-sm:h-11">On the globe, {fmtDate(`${s.from.slice(0, 7)}-01`, { month: "long", year: "numeric" })}<ArrowRight aria-hidden className="size-3.5" /></Link>}
        {/* the stay as a reading path: the place's journey opens at the stay's first day (?at=), that stop marked; a stay
            with no record has no stop of its own (the journey would open at a later visit), so it offers none */}
        {journey && d.items.length > 0 && <Link to={`${to.journey(journey)}?at=${s.from}`} className="btn btn-sm max-sm:h-11">Read this stay in the guided journey<span className="sr-only">: Śrīla Prabhupāda in {place.name}</span><ArrowRight aria-hidden className="size-3.5" /></Link>}
      </div>
      {d.items.length > 0 && (
        <>
          <h4 className="label mb-1.5 mt-5">Spoken and written during this stay, in date order</h4>
          <div className="rounded-xl border border-line p-1.5">
            <VirtualList items={d.items} height={420} estimate={64} resetKey={s.from} getKey={(r) => r.id}
              render={(r) => (r.talk ? <TalkRow l={r.talk} showPlace={false} also={also(r.id)} /> : <LetterRow l={r.letter!} showPlace={false} />)} />
          </div>
        </>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ page */
const FIRST_STAYS = 12;
export default function PlacePage() {
  const { slug = "" } = useParams();
  const [sp, setSp] = useSearchParams();
  const places = usePlaces(); const lectures = useLectures(); const rec = useRecordings(); const letters = useLetters(); const stays = useStays(); const people = usePeople();
  const lens = useLensFilter();
  /* `want` is what the address holds or is about to hold. Two writes can come before the page has drawn again (the
     Letters tab, then a stay, on a slow device), and the router would give both the same old address to start from:
     each write therefore starts from the one before it, or the second would undo the first (as on /places). */
  const want = useRef(sp);
  useEffect(() => { want.current = sp; }, [sp]);
  const patch = (next: Record<string, string | null>) => {
    const n = new URLSearchParams(want.current);
    for (const [k, v] of Object.entries(next)) { if (v == null) n.delete(k); else n.set(k, v); }
    want.current = n;
    setSp(n, { replace: true, preventScrollReset: true });
  };
  const tab: "talks" | "letters" = sp.get("tab") === "letters" ? "letters" : "talks";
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
    const toWhom = recipients(allLets, 5);
    return {
      years, withRecord: byYear.size, undated, busiest, first: dated[0] ?? null, last: dated[dated.length - 1] ?? null, datedDays: [...new Set(dated.map((r) => r.d))],
      kinds: CAT_GROUPS.filter((g) => kinds.has(g)).map((g) => ({ g, n: kinds.get(g)! })),
      toWhom: toWhom.list, several: toWhom.several,
    };
  }, [allTalks, allLets]);
  const names = useMemo(() => new Map((people.data ?? []).map((p) => [p.slug, p.name])), [people.data]);

  const stay = useMemo(() => {
    const all = (stays.data ?? []).filter((s) => isIso(s.from) && isIso(s.to));
    const rows: StayRow[] = []; const from = new Map<string, number>(), on = new Map<string, number>();
    all.forEach((s, i) => {
      if (s.place !== slug) return;
      const days = dayNum(s.to) - dayNum(s.from) + 1;
      const within = (l: { d: string | null }) => !!l.d && l.d >= s.from && l.d <= s.to;
      const prev = all[i - 1] ?? null, next = all[i + 1] ?? null;
      rows.push({ from: s.from, to: s.to, days, talks: allTalks.filter(within).length, letters: allLets.filter(within).length, href: days === 1 ? to.day(s.from) : `${to.timeline()}?from=${s.from}&to=${s.to}`, prev, next });
      if (prev && prev.place !== slug) from.set(prev.place, (from.get(prev.place) ?? 0) + 1);
      if (next && next.place !== slug) on.set(next.place, (on.get(next.place) ?? 0) + 1);
    });
    const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
    return { rows, days: rows.reduce((a, s) => a + s.days, 0), longest: [...rows].sort((a, b) => b.days - a.days)[0] ?? null, from: top(from), on: top(on) };
  }, [stays.data, slug, allTalks, allLets]);

  /* A place with records and no stay: say where its days went. The travel record gives a day to the place where the
     most was recorded on it, so a place that never had the most has no stay — its days lie inside stays elsewhere. */
  const elsewhere = useMemo(() => {
    if (stay.rows.length || !stays.data) return null;
    const at = new Map<string, number>(); let none = 0;
    for (const d of profile.datedDays) { const s = stayOn(stays.data, d); if (s) at.set(s.place, (at.get(s.place) ?? 0) + 1); else none++; }
    return { days: profile.datedDays.length, none, at: [...at].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
  }, [stay.rows.length, stays.data, profile.datedDays]);

  // The circles of the map are counted like the tiles: recordings and letters, over all years.
  const tallies = useMemo(() => (rec.talks && letters.data ? tallyPlaces(rec.talks, letters.data) : null), [rec.talks, letters.data]);
  const others = useMemo(() => (places.data ?? []).filter((p) => p.lat != null && p.lng != null).map((p) => { const t = tallies?.get(p.slug) ?? NO_TALLY; return { lat: p.lat!, lng: p.lng!, weight: t.talks + t.letters, label: p.name, slug: p.slug }; }), [places.data, tallies]);
  const journey = useMemo(() => journeyOfPlace(lectures.data, letters.data, places.data, slug), [lectures.data, letters.data, places.data, slug]);
  const showTab = tab === "talks" && talks.length === 0 && lets.length > 0 ? "letters" : tab === "letters" && lets.length === 0 && talks.length > 0 ? "talks" : tab;

  // The stay that is told (?stay=<its first day, or a day inside it>).
  const wanted = sp.get("stay");
  const openIdx = wanted && isIso(wanted) ? stay.rows.findIndex((r) => r.from <= wanted && r.to >= wanted) : -1;
  const open = openIdx >= 0 ? stay.rows[openIdx] : null;
  const allStays = sp.get("stays") === "all" || openIdx >= FIRST_STAYS;
  const loading = rec.isLoading || letters.isLoading || !rec.talks || !letters.data;
  /* Bring the stay into view when the reader asked for it on this page (its button, a bar of the strip, a link to it)
     or arrived by a link to it (the page is still at its top). A position the browser restored — Back, a reload — is
     left alone. */
  const panel = useRef<HTMLElement | null>(null);
  const shownFor = useRef<string | null>(null);
  const byHand = useRef(false);
  const openKey = open ? `${slug}|${open.from}` : null;
  useEffect(() => {
    if (!openKey) { shownFor.current = null; return; }
    if (loading || shownFor.current === openKey) return;
    shownFor.current = openKey;
    const asked = byHand.current; byHand.current = false;
    const el = panel.current; if (!el || (!asked && window.scrollY > 8)) return;
    const top = el.getBoundingClientRect().top;
    if (top < 96 || top > window.innerHeight - 200) el.scrollIntoView({ block: "start" });
  }, [openKey, loading]);

  if (places.isLoading) return <Page wide><Loading /></Page>;
  if (places.error) return <Page wide><ErrorState error={places.error} /></Page>;
  if (!place) return <Page wide><NotFoundState thing="Place" id={slug} crumbs={[{ label: "Places", to: to.places() }, { label: slug }]} back={{ label: "All places", to: to.places() }} /></Page>;
  const hasGeo = place.lat != null && place.lng != null;
  const error = rec.error ?? letters.error;
  const { first, last, busiest } = profile;
  const what = (r: NonNullable<typeof first>) => (r.talk ? <Link to={to.lecture(r.talk.id)} className={inkLink}>{r.talk.t || r.talk.id}</Link> : <Link to={to.letter(r.letter!.id)} className={inkLink}>Letter to {r.letter!.to || "unknown recipient"}</Link>);
  const placeName = (s: string) => bySlug.get(s)?.name ?? s;
  const placeLinks = (list: [string, number][]) => list.map(([s, n], i) => (
    <span key={s}>{i > 0 && " · "}<Link to={to.place(s)} className={inkLink}>{placeName(s)}</Link>{n > 1 && <span className="tabular-nums text-faint"> ×{n}</span>}</span>
  ));
  const shownStays = allStays ? stay.rows : stay.rows.slice(0, FIRST_STAYS);
  const pickStay = (from: string | null) => { byHand.current = from != null; patch({ stay: from }); };
  const dt = "label mb-1", dd = "text-sm leading-relaxed text-muted";
  // An entry that names only a country, a state or a district (places.json `kind`; without it: a name equal to its country
  // beside towns of that country): the records filed here name no town, and it has no point on the map.
  const others0 = (places.data ?? []).filter((p) => p.country === place.country && p.slug !== place.slug).length;
  const only = place.kind ?? (place.region || (place.name === place.country && others0 > 0) ? "country" : null);
  const sameCountry = only ? others0 : 0;
  const journeyTitle = `Śrīla Prabhupāda in ${place.name}`;

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Places", to: to.places() }, { label: place.name }]} eyebrow={place.country || "Place"} title={place.name}
        lede={(first && last) || only ? (
          <>
            {first && last && (first.d === last.d ? `Everything recorded at ${place.name} is dated ${fmtDate(first.d)}.` : `The records from ${place.name} span ${fmtRange(first.d, last.d)}.`)}
            {only && <>{first && last && " "}{first && last && first.d !== last.d ? "They" : "The records"} are filed under the {only} only: no town is named.</>}
            {sameCountry > 0 && <> <Link to={`${to.places()}?q=${encodeURIComponent(place.country)}&by=country`} className="text-accent underline-offset-4 hover:underline">{plural(sameCountry, "place")} {inCountry(place.country)}</Link> {sameCountry === 1 ? "has a page" : "have pages"} of {sameCountry === 1 ? "its" : "their"} own.</>}
          </>
        ) : undefined}
        actions={<div className="flex flex-wrap items-center gap-2">
          <ConstellationLink kind="place" id={place.slug} button>Constellation<span className="sr-only">: everything tied to {place.name}</span></ConstellationLink>
          {journey && <Link to={to.journey(journey)} className="btn btn-sm" title={`Guided journey: ${journeyTitle}`}><Route aria-hidden className="size-4" />Guided journey<span className="sr-only">: {journeyTitle}</span></Link>}
          {allTalks.some((l) => l.qa) && <Link to={`${to.qa()}?place=${encodeURIComponent(place.slug)}`} className="btn btn-sm max-sm:h-11">Questions asked here<span className="sr-only">: in the talks given in {place.name}</span></Link>}
          {allTalks.length + allLets.length > 0 && <Link to={`/search?place=${encodeURIComponent(place.slug)}`} className="btn btn-sm" data-search-place>Search here<span className="sr-only">: the talks and letters from {place.name}</span></Link>}
          <BookmarkButton kind="place" id={place.slug} title={place.name} href={to.place(place.slug)} />
        </div>} />

      {error ? <ErrorState error={error} /> : loading ? <Loading /> : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Talks" tone="lectures" value={nf(allTalks.length)} sub={lens.active ? `${nf(talks.length)} within ${lens.label}` : allTalks.length === 0 ? "none recorded here" : allTalks.length === 1 ? "recording from here" : "recordings from here"} />
            <Stat label="Letters" tone="letters" value={nf(allLets.length)} sub={lens.active ? `${nf(lets.length)} within ${lens.label}` : allLets.length === 0 ? "none written from here" : "written from here"} />
            <Stat label="Stays" value={nf(stay.rows.length)} sub={stay.days ? `${plural(stay.days, "day")} in all` : "none of its own"} />
            <Stat label="Years with a record" value={nf(profile.withRecord)} sub={profile.years.length ? (profile.years.length === 1 ? String(profile.years[0].y) : `${profile.years[0].y}–${profile.years[profile.years.length - 1].y}`) : undefined} />
          </div>

          <div className="mb-8 grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
            <div className="card overflow-hidden">
              {hasGeo ? <MiniMap height={typeof window !== "undefined" && window.innerWidth < 640 ? 280 : 364} places={others} activeSlug={place.slug} center={{ lat: place.lat!, lng: place.lng! }} className="rounded-none" unit={TALKS_LETTERS} ariaLabel={`Globe view centred on ${place.name}`} />
                : <div className="grid h-40 place-items-center px-6 text-center text-sm text-faint">{only ? `${place.name} is a ${only}, not a town: it has no single point on the map.` : "This place has not been located on the map yet."}</div>}
              <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs text-muted">
                <span className="tabular-nums">{hasGeo ? `${Math.abs(place.lat!).toFixed(2)}°${place.lat! >= 0 ? "N" : "S"}, ${Math.abs(place.lng!).toFixed(2)}°${place.lng! >= 0 ? "E" : "W"}` : only ? `A ${only}: no point` : "No coordinates"}</span>
                {hasGeo && <Link to={`${to.globe()}?place=${place.slug}`} className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:gap-1">On the globe <ArrowRight className="inline size-3.5" aria-hidden /></Link>}
              </div>
              {/* the places of the map as a list: its circles are small targets on a phone (A9b-29) */}
              {hasGeo && <MapPlaceList places={others} unit={TALKS_LETTERS} activeSlug={place.slug} className="border-t border-line px-4 py-2" />}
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
              {first && <div><dt className={dt}>First record</dt><dd className={dd}><Link to={to.day(first.d)} className={cn("font-medium", inkLink)}>{fmtDate(first.d)}</Link><br />{what(first)}</dd></div>}
              {last && last !== first && <div><dt className={dt}>Last record</dt><dd className={dd}><Link to={to.day(last.d)} className={cn("font-medium", inkLink)}>{fmtDate(last.d)}</Link><br />{what(last)}</dd></div>}
              {busiest && profile.withRecord > 1 && <div><dt className={dt}>Busiest year</dt><dd className={dd}><Link to={`${to.timeline()}?${yearSpan(busiest.y)}`} className={cn("font-medium", inkLink)}>{busiest.y}</Link><br />{talksAndLetters(busiest.T, busiest.L)}</dd></div>}
              {stay.longest && <div><dt className={dt}>Longest stay</dt><dd className={dd}><Link to={stayAt(place.slug, stay.longest.from)} preventScrollReset onClick={() => { byHand.current = true; }} className={cn("font-medium", inkLink)}>{fmtRange(stay.longest.from, stay.longest.to)}</Link><br />{plural(stay.longest.days, "day")}{stay.rows.length > 1 ? ` · one of ${nf(stay.rows.length)} stays` : ""}</dd></div>}
              {profile.kinds.length > 0 && <div><dt className={dt}>Talks given here</dt><dd className={dd}>{profile.kinds.map(({ g, n }, i) => <span key={g}>{i > 0 && " · "}<Link to={talksIn(place.slug, undefined, g)} className={inkLink}>{TALK_KIND_PLURAL[g]}</Link> <span className="tabular-nums">{nf(n)}</span></span>)}</dd></div>}
              {profile.toWhom.length > 0 && <div><dt className={dt}>Letters from here went most often to</dt><dd className={dd}>{profile.toWhom.map((r, i) => <span key={r.slug}>{i > 0 && " · "}<Link to={to.person(r.slug)} className={inkLink}>{names.get(r.slug) ?? r.name}</Link> <Link to={lettersIn(place.slug, undefined, r.slug)} className={cn("tabular-nums", inkLink)} aria-label={`${nf(r.n)} ${r.n === 1 ? "letter" : "letters"} from ${place.name} to ${names.get(r.slug) ?? r.name}`}>{nf(r.n)}</Link></span>)}<span className="mt-1 block text-xs text-faint">{countedBy(profile.several)}</span></dd></div>}
              {stay.from.length > 0 && <div><dt className={dt}>Came here from</dt><dd className={dd}>{placeLinks(stay.from)}</dd></div>}
              {stay.on.length > 0 && <div><dt className={dt}>Went on to</dt><dd className={dd}>{placeLinks(stay.on)}</dd></div>}
            </dl>
          </section>

          {stay.rows.length > 0 ? (
            <section className="mb-8" aria-labelledby="place-stays">
              <h2 id="place-stays" className="h-section">Stays <span className="text-base font-normal tabular-nums text-faint">{nf(stay.rows.length)}</span></h2>
              <p className="mb-3 mt-1 max-w-3xl text-sm text-muted">A stay runs from the first to the last dated talk or letter at {place.name} before the records move to another place. Days without a record inside a stay are counted with it. Select a stay to read what was spoken and written during it.</p>
              {stay.rows.length >= 5 && <div className="card mb-3 px-4 pb-1 pt-4"><StayStrip stays={stay.rows} color={`var(${REGIONS[regionOf(place.country)].cssVar})`} name={place.name} open={open?.from ?? null} onPick={pickStay} /></div>}
              <ul className="grid grid-flow-row-dense grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {shownStays.map((s, i) => {
                  const isOpen = open === s;
                  return (
                    <Fragment key={s.from}>
                      <li>
                        <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? "place-stay" : undefined} onClick={() => pickStay(isOpen ? null : s.from)}
                          className={cn("card card-hover group flex w-full items-center gap-2 px-4 py-3 text-left", isOpen && "border-accent/60 bg-accent-soft")}>
                          <span className="min-w-0 flex-1">
                            <span className={cn("block truncate text-sm font-medium group-hover:text-accent", isOpen ? "text-accent" : "text-ink")}>{fmtRange(s.from, s.to)}</span>
                            <span className="text-xs tabular-nums text-muted">{[plural(s.days, "day"), talksAndLetters(s.talks, s.letters, " · ")].filter(Boolean).join(" · ")}</span>
                          </span>
                          <ChevronDown aria-hidden className={cn("size-4 shrink-0 transition-transform", isOpen ? "rotate-180 text-accent" : "text-faint")} />
                        </button>
                      </li>
                      {isOpen && (
                        <li className="col-span-full">
                          <StayPanel s={s} nth={i + 1} total={stay.rows.length} place={place} talks={allTalks} lets={allLets} also={(id) => rec.second?.get(id)?.length}
                            personName={(sl, fb) => names.get(sl) ?? fb} placeName={placeName} setRef={(el) => { panel.current = el; }} onClose={() => pickStay(null)} journey={journey} />
                        </li>
                      )}
                    </Fragment>
                  );
                })}
              </ul>
              {stay.rows.length > FIRST_STAYS && <button type="button" className="btn btn-sm mt-3 max-sm:h-11" aria-expanded={allStays} onClick={() => patch({ stays: allStays ? null : "all", ...(allStays && openIdx >= FIRST_STAYS ? { stay: null } : {}) })}>{allStays ? `Show the first ${FIRST_STAYS} stays` : `Show all ${nf(stay.rows.length)} stays`}</button>}
            </section>
          ) : elsewhere && allTalks.length + allLets.length > 0 && (
            <section className="mb-8" aria-labelledby="place-stays">
              <h2 id="place-stays" className="h-section">Stays <span className="text-base font-normal tabular-nums text-faint">0</span></h2>
              <p className="mt-1 max-w-3xl text-sm text-muted">
                {elsewhere.days === 0
                  ? <>No stay is counted at {place.name}: a stay is made of dated days, and {allTalks.length + allLets.length === 1 ? "the one record from here carries no full date" : `none of the ${nf(allTalks.length + allLets.length)} records from here carries a full date`}.</>
                  : <>No stay is counted at {place.name}. In the travel record a day belongs to the place where the most was recorded on it, and {elsewhere.days === 1 ? "the one day" : `each of the ${nf(elsewhere.days)} days`} with a dated record from {place.name} {elsewhere.at.length > 0 && <>lies inside a stay at {placeLinks(elsewhere.at)}</>}{elsewhere.none > 0 && <>{elsewhere.at.length > 0 && "; "}{plural(elsewhere.none, "day")} {elsewhere.none === 1 ? "lies" : "lie"} in no stay</>}.</>}
              </p>
            </section>
          )}

          <section aria-labelledby="place-items">
            <h2 id="place-items" className="h-section mb-3">Spoken and written here</h2>
            {journey && <p className="mb-3 max-w-3xl text-sm text-muted">To read them in date order, visit by visit, with your place kept: <Link to={to.journey(journey)} className="font-medium text-accent underline-offset-4 hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{journeyTitle}, a guided journey <ArrowRight className="inline size-3.5" aria-hidden /></Link></p>}
            <LensBanner className="mb-3" />
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <Tabs idBase="place-list" aria-label="Talks or letters" value={showTab} onChange={(v) => patch({ tab: v === "talks" ? null : v })}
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
