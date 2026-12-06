/* /period/:range — one period of the life (review finding A3a-24).

   What the collection holds between two days: its talks, recordings and letters and the days they fill, where Śrīla
   Prabhupāda stayed, the people the letters went to most often, the verses cited most, the talks that hold questions,
   and every record in date order. The address names the period in its shortest exact form ("1972", "1972-03",
   "1970..1971", "1973-12-01..1974-01-31"; period.ts); anything else "is not a period", as an impossible date on /day.
   Data: the year files of the period's years only (dayData.ts, A9c-08 — before they are generated, the complete lists,
   as every time page reads them), the stays of journey.json, names from places.json and people.json.
   Words: records are "dated in this period" — nothing is said beyond what the records give; a recording without a
   transcript is never counted as a talk; of a day after 14 November 1977 nothing is said of him (LAST_DAY). The page
   shows its whole period whatever the time lens; it can make the period the lens. */
import { useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarRange, Focus, MapPin } from "lucide-react";
import { usePeople, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub, Place, Stay } from "@/lib/types";
import { fmtDate, to, verseLabel } from "@/lib/refs";
import { useTimeLens } from "@/lib/store";
import { VerseRef } from "@/components/RichText";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Empty, ErrorState, Loading, NotFoundState, Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { usePageTitle } from "@/features/shell/title";
import { useYearRecords } from "./dayData";
import { inCollection, parsePeriod, periodLabel, periodPath, periodYears, shiftPeriod, wholeYears, type Period } from "./period";
import {
  KEY_DATES, KeyDateNote, LAST_DAY, LetterRow, REGION_EDGE, REGIONS, TalkRow, VirtualList, btn, dayNum, dayTally, foldRecordings,
  fmtRange, isIso, partialSpan, regionOf, useStays, useTranscriptNotes,
} from "./shared";

const textLink = "font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center";
const count = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;
const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const NONE: LectureStub[] = [];

type Row = { k: "L"; l: LectureStub; also: number } | { k: "T"; l: LetterStub };
interface DayHeld { d: string; talks: LectureStub[]; letters: LetterStub[] }

/** Where he stayed in the period: the stays of the journey index (drawn from the dates and places of the records) that
    touch it, each opening on its place page; the days in each region, counted inside the period. */
function Stays({ p, stays, placeOf }: { p: Period; stays: Stay[]; placeOf: Map<string, Place> }) {
  const [all, setAll] = useState(false);
  const days = [0, 0, 0];
  for (const s of stays) {
    const a = s.from < p.from ? p.from : s.from, b = s.to > p.to ? p.to : s.to;
    days[regionOf(placeOf.get(s.place)?.country)] += dayNum(b) - dayNum(a) + 1;
  }
  const nPlaces = new Set(stays.map((s) => s.place)).size;
  const shown = all || stays.length <= 12 ? stays : stays.slice(0, 10);
  return (
    <section className="card p-5" aria-labelledby="period-stays">
      <h2 id="period-stays" className="h-card flex items-center gap-1.5"><MapPin className="size-4 text-accent" aria-hidden />Where he stayed</h2>
      <p className="mt-1 text-sm text-muted">{count(nPlaces, "place")}, {count(stays.length, "stay")} — as the dates and places of the records give them.</p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {REGIONS.map((r, i) => days[i] > 0 && (
          <span key={r.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: r.css, boxShadow: `inset 0 0 0 1px ${REGION_EDGE}` }} />
            {r.label}: {count(days[i], "day")}
          </span>
        ))}
      </p>
      <ol className="mt-3 divide-y divide-line">
        {shown.map((s) => {
          const pl = placeOf.get(s.place); const len = dayNum(s.to) - dayNum(s.from) + 1;
          return (
            <li key={`${s.place}:${s.from}`} className="flex flex-wrap items-baseline gap-x-2.5 py-1.5 text-sm">
              <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: REGIONS[regionOf(pl?.country)].css, boxShadow: `inset 0 0 0 1px ${REGION_EDGE}` }} />
              <span className="min-w-0 flex-1 truncate">
                <Link to={`${to.place(s.place)}?stay=${s.from}`} className="font-medium text-ink hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{pl?.name ?? s.place}</Link>
                {pl?.country && <span className="text-faint"> · {pl.country}</span>}
              </span>
              {/* on a phone the dates take a line of their own, under the place */}
              <span className="shrink-0 text-xs tabular-nums text-muted max-sm:basis-full max-sm:pl-5">{fmtRange(s.from, s.to)}{len > 1 && <span className="text-faint"> · {count(len, "day")}</span>}</span>
            </li>
          );
        })}
      </ol>
      {shown.length < stays.length && <button type="button" className="btn btn-sm mt-3" onClick={() => setAll(true)}>Show all {nf(stays.length)} stays</button>}
    </section>
  );
}

/** The people the letters of the period went to most often (every person a letter is listed under), neutral chips (R2). */
function People({ letters }: { letters: LetterStub[] }) {
  const people = usePeople();
  const names = useMemo(() => new Map((people.data ?? []).map((x) => [x.slug, x.name])), [people.data]);
  const top = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of letters) for (const s of new Set(l.toSlugs ?? (l.toSlug ? [l.toSlug] : []))) m.set(s, (m.get(s) ?? 0) + 1);
    return [...m].filter(([s]) => names.has(s)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
  }, [letters, names]);
  if (!top.length) return null;
  return (
    <section className="card p-5" aria-labelledby="period-people">
      <h2 id="period-people" className="h-card">Letters went most often to</h2>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {top.map(([s, n]) => (
          <li key={s} className="max-w-full">
            <Link to={to.person(s)} title={`${names.get(s)}: ${count(n, "letter")} in this period`} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-raised px-2.5 py-0.5 text-xs font-medium text-muted hover:text-accent max-sm:min-h-11 max-sm:px-3">
              <span className="truncate">{names.get(s)}</span><span className="tabular-nums text-faint">{nf(n)}<span className="sr-only"> {n === 1 ? "letter" : "letters"}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PeriodPage() {
  const { range = "" } = useParams();
  const p = useMemo(() => parsePeriod(range), [range]);
  const label = p ? periodLabel(p) : null;
  usePageTitle(label, "Period");
  const recs = useYearRecords(p ? periodYears(p) : []);
  const stays = useStays(); const places = usePlaces();
  const lensFrom = useTimeLens((s) => s.from), lensTo = useTimeLens((s) => s.to);
  const setLens = useTimeLens((s) => s.setLens), clearLens = useTimeLens((s) => s.clearLens);

  /* the records: full dates inside the period, day by day (a second file of a recording folded into the first); records
     dated to a month or a year only whose month or year overlaps it, apart (as on the timeline) */
  const held = useMemo(() => {
    if (!p || !recs.map) return null;
    const days: DayHeld[] = []; const loose: Row[] = []; const second = new Map<string, number>();
    for (const [k, r] of recs.map) {
      if (isIso(k)) {
        if (k < p.from || k > p.to || (!r.L.length && !r.T.length)) continue;
        const f = foldRecordings(r.L);
        for (const [id, more] of f.second) second.set(id, more.length);
        days.push({ d: k, talks: f.talks, letters: r.T });
      } else {
        const [a, b] = partialSpan(k); if (a > p.to || b < p.from) continue;
        for (const l of r.L) if (!l.dupOf) loose.push({ k: "L", l, also: 0 });
        for (const l of r.T) loose.push({ k: "T", l });
      }
    }
    days.sort((a, b) => a.d.localeCompare(b.d));
    const rows = days.flatMap((x): Row[] => [...x.talks.map((l): Row => ({ k: "L", l, also: second.get(l.id) ?? 0 })), ...x.letters.map((l): Row => ({ k: "T", l }))]);
    return { days, rows, loose, talks: days.flatMap((x) => x.talks), letters: days.flatMap((x) => x.letters) };
  }, [p, recs.map]);
  // a talk file without a transcript is a recording, not a talk (only the few short files are opened to see)
  const { notes, pending } = useTranscriptNotes(held?.talks ?? NONE);
  const ready = !!held && !pending;

  const placeOf = useMemo(() => new Map((places.data ?? []).map((x) => [x.slug, x])), [places.data]);
  const here = useMemo(() => (p && stays.data ? stays.data.filter((s) => s.from <= p.to && s.to >= p.from) : null), [p, stays.data]);
  const verses = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of [...(held?.talks ?? []), ...(held?.letters ?? [])]) for (const v of new Set(l.refs ?? [])) m.set(v, (m.get(v) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
  }, [held]);

  if (!p || !label) {
    return <Page wide><NotFoundState thing="Period" crumbs={[{ label: "Timeline", to: to.timeline() }, { label: range }]} back={{ label: "Timeline", to: to.timeline() }}
      lede={<>“<span className="break-all">{range}</span>” is not a period. A period’s address gives its first and last year, month or day, as in 1970..1971, 1972-03 or 1973-12-01..1974-01-31.</>} /></Page>;
  }
  const spanDays = dayNum(p.to) - dayNum(p.from) + 1;
  const talks = held?.talks ?? [], letters = held?.letters ?? [];
  const silent = talks.filter((l) => notes.has(l.id)).length, spoken = talks.length - silent;
  const oneYear = wholeYears(p) && p.from.slice(0, 4) === p.to.slice(0, 4) ? p.from.slice(0, 4) : null;
  const prev = shiftPeriod(p, -1), next = shiftPeriod(p, 1);
  const everyYear = p.from <= "1947-01-01" && p.to >= "1977-12-31";      // a lens of every year is no lens (store.ts)
  const lensHere = lensFrom === p.from && lensTo === p.to;
  const keyDates = KEY_DATES.filter((k) => k.date >= p.from && k.date <= p.to);
  const qaYears = [...new Set(talks.filter((l) => l.qa && l.d).map((l) => l.d!.slice(0, 4)))].sort();
  const qaTalks = talks.filter((l) => l.qa).length;
  const fullest = held?.days.reduce<DayHeld | null>((m, x) => (!m || x.talks.length + x.letters.length > m.talks.length + m.letters.length ? x : m), null) ?? null;
  const afterLife = (held?.rows ?? []).some((r) => !!r.l.d && r.l.d > LAST_DAY);

  /* the sentence under the heading */
  let lede: ReactNode;
  if (!ready) lede = recs.error ? undefined : <span aria-hidden className="inline-block h-5 w-72 max-w-full animate-pulse rounded bg-raised align-middle" />;
  else if (!talks.length && !letters.length) {
    lede = <>No record of this collection is dated in this period{held!.loose.length ? `; ${count(held!.loose.length, "record")} dated to a month or a year only may fall in it` : ""}.</>;
  } else {
    const what = listed([spoken && count(spoken, "talk"), silent && `${count(silent, "recording")} without a transcript`, letters.length && count(letters.length, "letter")].filter((x): x is string => !!x));
    lede = <>
      The collection holds {what} dated in this period, on {nf(held!.days.length)} of its {count(spanDays, "day")}.
      {afterLife && <> Records dated after <Link to={to.day(LAST_DAY)} className="text-ink underline decoration-accent/50 underline-offset-4 hover:text-accent">{fmtDate(LAST_DAY)}</Link>, the day of Śrīla Prabhupāda’s disappearance (a date from the standard biography), are listed as the source dates them.</>}
    </>;
  }
  const quietOn = (x: DayHeld) => x.talks.filter((l) => notes.has(l.id)).length;

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Timeline", to: to.timeline() }, { label }]}
        eyebrow={`Period · ${count(spanDays, "day")}`} title={label} lede={lede}
        actions={<>
          {inCollection(prev) && <Link to={periodPath(prev.from, prev.to)} className={btn} aria-label={`The period before: ${periodLabel(prev)}`} title={periodLabel(prev)}><ArrowLeft className="size-4" aria-hidden /><span className="hidden sm:inline">{periodLabel(prev)}</span></Link>}
          {inCollection(next) && <Link to={periodPath(next.from, next.to)} className={btn} aria-label={`The period after: ${periodLabel(next)}`} title={periodLabel(next)}><span className="hidden sm:inline">{periodLabel(next)}</span><ArrowRight className="size-4" aria-hidden /></Link>}
          {/* on a phone the toolbar keeps one row (R12): the two longer actions show their icon, and say their name to a screen reader */}
          <Link to={`${to.timeline()}?from=${p.from}&to=${p.to}`} className={cn(btn, "whitespace-nowrap")} aria-label="Open on the timeline" title="Open on the timeline"><CalendarRange className="size-4 sm:hidden" aria-hidden /><span className="max-sm:hidden">Open on the timeline</span></Link>
          {!everyYear && (
            <button type="button" aria-pressed={lensHere} onClick={() => (lensHere ? clearLens() : setLens(p.from, p.to))}
              title={lensHere ? "Clear the time lens: every page shows all years again" : "Limit the whole site — talks, letters, places and people — to this period"}
              aria-label={lensHere ? "Time lens on" : "Use as time lens"} className={cn(btn, "whitespace-nowrap", lensHere && "border-accent bg-accent-soft text-accent hover:text-accent")}>
              <Focus className="size-4 sm:size-3.5" aria-hidden /><span className="max-sm:hidden">{lensHere ? "Time lens on" : "Use as time lens"}</span>
            </button>
          )}
          <BookmarkButton kind="period" id={`${p.from}..${p.to}`} title={label} href={periodPath(p.from, p.to)} />
        </>} />

      {keyDates.map((k) => <KeyDateNote key={k.date} k={k} year link className="-mt-3 mb-4" />)}
      {(lensFrom || lensTo) && !lensHere && <p className="-mt-2 mb-6 text-xs text-faint">A time lens is set elsewhere on the site; this page always shows its whole period.</p>}

      {recs.error ? <ErrorState error={recs.error} /> : !ready || !held ? <Loading label="Gathering the records of this period…" /> : (
        <div className="space-y-8">
          {held.rows.length > 0 && <section aria-label="This period in figures" className="card p-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat size="sm" label="Talks" value={nf(spoken)} tone="lectures" to={oneYear ? `${to.lectures()}?y=${oneYear}` : undefined}
                sub={silent ? `and ${count(silent, "recording")} without a transcript` : "each recording once"} />
              <Stat size="sm" label="Letters" value={nf(letters.length)} tone="letters" to={oneYear ? `${to.letters()}?year=${oneYear}` : undefined} />
              <Stat size="sm" label="Days with records" value={nf(held.days.length)} sub={`of ${count(spanDays, "day")}`} />
              <Stat size="sm" label="Places stayed" value={here ? nf(new Set(here.map((s) => s.place)).size) : "…"} sub={here ? count(here.length, "stay") : undefined} />
            </div>
            {fullest && (
              <p className="mt-3 text-sm text-muted">The fullest day: <Link to={to.day(fullest.d)} className={textLink}>{fmtDate(fullest.d)}</Link>{" "}
                — {dayTally(fullest.talks.length - quietOn(fullest), quietOn(fullest), fullest.letters.length, fullest.d > LAST_DAY)}.</p>
            )}
          </section>}

          {(!!here?.length || letters.length > 0 || verses.length > 0 || qaTalks > 0) && (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
              {here && here.length > 0 && <Stays p={p} stays={here} placeOf={placeOf} />}
              <div className="space-y-4">
                {letters.length > 0 && <People letters={letters} />}
                {verses.length > 0 && (
                  <section className="card p-5" aria-labelledby="period-verses">
                    <h2 id="period-verses" className="h-card">Verses cited most</h2>
                    <p className="mt-1 text-xs text-muted">By the number of talks and letters of this period that cite them.</p>
                    <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
                      {verses.map(([id, n]) => <li key={id} className="inline-flex items-baseline gap-1.5"><VerseRef id={id}>{verseLabel(id)}</VerseRef><span className="text-xs tabular-nums text-faint">{nf(n)}</span></li>)}
                    </ol>
                  </section>
                )}
                {qaTalks > 0 && (
                  <section className="card p-5" aria-labelledby="period-qa">
                    <h2 id="period-qa" className="h-card">Questions asked</h2>
                    <p className="mt-1 text-sm text-muted">{count(qaTalks, "talk")} of this period {qaTalks === 1 ? "holds" : "hold"} questions that people asked.</p>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      {qaYears.map((y) => <li key={y}><Link to={`${to.qa()}?y=${y}`} className={textLink}>Questions asked in {y}</Link></li>)}
                    </ul>
                  </section>
                )}
              </div>
            </div>
          )}

          {held.rows.length > 0 && (
            <section aria-labelledby="period-all">
              <h2 id="period-all" className="h-section mb-3">Every record in date order <span className="text-base font-normal tabular-nums text-faint">{nf(held.rows.length)}</span></h2>
              <div className="card p-1 sm:p-2"><VirtualList items={held.rows} getKey={(r) => r.l.id} estimate={68} height={560} resetKey={range}
                render={(r) => (r.k === "L" ? <TalkRow l={r.l} also={r.also} /> : <LetterRow l={r.l} />)} /></div>
            </section>
          )}
          {held.rows.length === 0 && held.loose.length === 0 && (
            <Empty>
              Nothing in this collection is dated in this period.
              <div className="mt-4 flex flex-wrap justify-center gap-3"><Link to={`${to.timeline()}?from=${p.from}&to=${p.to}`} className={btn}>Open on the timeline</Link></div>
            </Empty>
          )}

          {held.loose.length > 0 && (
            <section aria-labelledby="period-loose">
              <h2 id="period-loose" className="h-section mb-1">Dated to a month or a year only <span className="text-base font-normal tabular-nums text-faint">{nf(held.loose.length)}</span></h2>
              <p className="mb-3 text-sm text-muted">The source gives no day for these; the month or year it gives overlaps this period.</p>
              <div className="card p-1 sm:p-2">{held.loose.map((r) => (r.k === "L" ? <TalkRow key={r.l.id} l={r.l} /> : <LetterRow key={r.l.id} l={r.l} />))}</div>
            </section>
          )}
        </div>
      )}
    </Page>
  );
}
