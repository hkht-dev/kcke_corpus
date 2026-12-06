/* On this day: one month-day across every year of the corpus.

   Counted and worded by the rules of the day page (DayPage.tsx): one recording is one talk, a talk file without a
   transcript is a recording and not a talk, the place of a day is the place of the stay that holds it, a key date of the
   biography is named on its day, and of a day after the disappearance nothing is said but that a record is dated to it. */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Clock, MapPin } from "lucide-react";
import { useDays, useLectureMap } from "@/lib/data";
import { fmtDate, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { usePageTitle } from "@/features/shell/title";
import { readTime } from "@/features/lectures/lib";
import { mdLabel, splitTalks, todayMd, useOnThisDay } from "./OnThisDay";
import { KeyDateNote, LANES, LAST_DAY, LaneIcon, MONTHS, PHONE, SeriesKey, btn, dayTally, iconBtn, isIso, keyDatesOn, laneOfCat, pad2, talkKind, useMedia } from "./shared";

const DIM = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const validMd = (s: string | null): s is string => !!s && /^\d{2}-\d{2}$/.test(s) && +s.slice(0, 2) >= 1 && +s.slice(0, 2) <= 12 && +s.slice(3) >= 1 && +s.slice(3) <= DIM[+s.slice(0, 2) - 1];
function shift(md: string, d: number) { // leap-year safe walk through the 366 month-days
  const t = new Date(Date.UTC(1972, +md.slice(0, 2) - 1, +md.slice(3)) + d * 86_400_000);
  return `${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}
const YEARS = Array.from({ length: 31 }, (_, i) => 1947 + i);
const todayHref = (md: string, real: string) => (md === real ? to.today() : `${to.today()}?md=${md}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const listed = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);
/** the lighter talks colour of a recording without a transcript — the same in the strip of the day page */
const QUIET = "bg-lectures/40";

/* ------------------------------------------------------------------ the whole year */
/** Talks (recordings) and letters per day of the year, all years of the period together. */
function useYearCounts(test: (d: string) => boolean) {
  const days = useDays(); const lm = useLectureMap();
  return useMemo(() => {
    const m = new Map<string, { n: number; years: number }>();
    if (!days.data || !lm.data) return m;
    for (const [date, e] of Object.entries(days.data)) {
      if (!isIso(date) || !test(date)) continue;
      const L = e.L ?? []; const ids = new Set(L);
      const talks = L.reduce((a, id) => a + (ids.has(lm.data!.get(id)?.dupOf ?? "") ? 0 : 1), 0);      // a second file of a recording is not counted again
      const k = date.slice(5); const c = m.get(k) ?? { n: 0, years: 0 };
      c.n += talks + (e.T?.length ?? 0); c.years++; m.set(k, c);
    }
    return m;
  }, [days.data, lm.data, test]);
}
/** Five steps of colour, each with its range in the legend: [from, to, share of the accent colour in %]. */
const STEPS: [number, number, number][] = [[1, 14, 14], [15, 24, 30], [25, 34, 48], [35, 49, 68], [50, Infinity, 90]];
const stepFill = (n: number) => `color-mix(in srgb, var(--accent) ${STEPS[Math.max(0, STEPS.findIndex(([a, b]) => n >= a && n <= b))][2]}%, var(--surface))`;

/** 366 cells, one per day of the year. With a mouse or a keyboard a cell opens its day (one tab stop; the arrow keys move
    through the days and months). On a phone the cells are too small to touch: there it is a picture, and the month and day
    fields at the top of the page are the way to another day. */
function YearCalendar({ md, real, counts, narrow, inLens }: { md: string; real: string; counts: Map<string, { n: number; years: number }>; narrow: boolean; inLens: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const cur = (e.target as HTMLElement).closest<HTMLElement>("[data-md]")?.dataset.md; if (!cur) return;
    let next: string | null = null; const m = +cur.slice(0, 2), d = +cur.slice(3);
    if (e.key === "ArrowRight") next = shift(cur, 1); else if (e.key === "ArrowLeft") next = shift(cur, -1);
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") { const m2 = ((m - 1 + (e.key === "ArrowDown" ? 1 : 11)) % 12) + 1; next = `${pad2(m2)}-${pad2(Math.min(d, DIM[m2 - 1]))}`; }
    else if (e.key === "Home") next = `${pad2(m)}-01`; else if (e.key === "End") next = `${pad2(m)}-${pad2(DIM[m - 1])}`;
    if (!next) return;
    e.preventDefault(); ref.current?.querySelector<HTMLElement>(`[data-md="${next}"]`)?.focus();
  };
  const top = useMemo(() => [...counts].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))[0], [counts]);
  if (!counts.size) return null;
  const words = (k: string) => { const c = counts.get(k); return c ? `${nf(c.n)} ${c.n === 1 ? "record" : "records"} in ${c.years} ${c.years === 1 ? "year" : "years"}` : "nothing dated"; };      // talks, recordings without a transcript and letters together: records
  return (
    <section aria-label="The whole year" className="mt-12">
      <h2 className="h-section mb-1">The whole year</h2>
      <p className="mb-3 max-w-3xl text-sm text-muted">
        Talks, recordings and letters dated to each day of the year, {inLens ? "inside the time lens" : "all years together"}{top ? ` — the most on ${mdLabel(top[0])} (${words(top[0])})` : ""}.{" "}
        {narrow ? "The month and day fields at the top of this page open another day." : "Choose a day to open it; with the keyboard, the arrow keys move through the days."}
      </p>
      <div className="card max-w-3xl p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span>Records per day</span>
          {STEPS.map(([a, b]) => <span key={a} className="inline-flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px]" style={{ background: stepFill(a) }} />{b === Infinity ? `${a} and more` : `${a}–${b}`}</span>)}
        </div>
        <div ref={ref} onKeyDown={onKey} role={narrow ? "img" : "group"} aria-label={narrow ? `Records on each of the 366 days of the year${top ? `; the most on ${mdLabel(top[0])}: ${words(top[0])}` : ""}` : "The days of the year"} className="grid gap-y-px sm:gap-y-0.5">
          {MONTHS.map((name, mi) => (
            <div key={name} className="grid grid-cols-[2rem_repeat(31,minmax(0,1fr))] items-center gap-x-px sm:gap-x-0.5">
              <span aria-hidden={narrow || undefined} className="text-[11px] text-muted max-sm:text-xs">{name.slice(0, 3)}</span>
              {Array.from({ length: 31 }, (_, di) => {
                if (di >= DIM[mi]) return <span key={di} aria-hidden />;
                const k = `${pad2(mi + 1)}-${pad2(di + 1)}`; const n = counts.get(k)?.n ?? 0; const cur = k === md;
                const cls = cn("block aspect-square rounded-[3px]", n === 0 && "border border-line/70", cur && "ring-2 ring-ink ring-offset-1 ring-offset-surface");
                const style = n ? { background: stepFill(n) } : undefined;
                if (narrow) return <span key={di} aria-hidden className={cls} style={style} />;
                const says = `${di + 1} ${name}: ${words(k)}`;
                return <Link key={di} to={todayHref(k, real)} data-md={k} tabIndex={cur ? 0 : -1} aria-label={says} title={says} aria-current={cur ? "date" : undefined} className={cn(cls, "outline-none hover:ring-2 hover:ring-accent focus-visible:ring-2 focus-visible:ring-accent")} style={style} />;
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ the page */
export default function TodayPage() {
  const [params, setParams] = useSearchParams();
  const real = todayMd();
  const asked = params.get("md");
  const md = validMd(asked) ? asked : real;
  /* an address that names no day of the year ("02-30", "abc") is corrected to /today, and the page says so */
  const [refused, setRefused] = useState<string | null>(null);
  useEffect(() => {
    if (asked == null || validMd(asked)) return;
    setRefused(asked);
    setParams((p) => { const n = new URLSearchParams(p); n.delete("md"); return n; }, { replace: true, preventScrollReset: true });
  }, [asked, setParams]);
  usePageTitle(mdLabel(md), "On this day");
  const narrow = useMedia(PHONE);
  const { groups: everyYear, notes, isLoading, error } = useOnThisDay(md);
  const lens = useLensFilter();      // the site-wide time lens keeps only the years inside its period
  const groups = useMemo(() => everyYear.filter((g) => lens.test(g.date)), [everyYear, lens]);
  const hidden = lens.active && everyYear.length > groups.length;
  const go = (next: string) => { setRefused(null); setParams(next === real ? {} : { md: next }, { replace: true, preventScrollReset: true }); };
  const month = +md.slice(0, 2), day = +md.slice(3);
  /** per year: talks with a transcript, recordings without one, letters */
  const rows = useMemo(() => groups.map((g) => { const s = splitTalks(g, notes); return { g, L: s.talks, R: s.recordings, T: g.nT, n: g.nL + g.nT }; }), [groups, notes]);
  const totals = useMemo(() => rows.reduce((a, r) => ({ L: a.L + r.L, R: a.R + r.R, T: a.T + r.T }), { L: 0, R: 0, T: 0 }), [rows]);
  const byYear = useMemo(() => new Map(rows.map((r) => [r.g.year, r])), [rows]);
  const max = Math.max(1, ...rows.map((r) => r.n));
  const most = rows.filter((r) => r.n === max).map((r) => r.g.year);
  const counts = useYearCounts(lens.test);
  /* a short reading: the shortest talk with a transcript and the shortest letter of this day */
  const reading = useMemo(() => {
    const least = <T extends { wc: number }>(xs: T[]) => xs.reduce<T | null>((a, x) => (x.wc > 0 && (!a || x.wc < a.wc) ? x : a), null);
    return { talk: least(groups.flatMap((g) => (g.after ? [] : g.talks.filter((t) => !notes.has(t.id))))), letter: least(groups.flatMap((g) => (g.after ? [] : g.letters))) };
  }, [groups, notes]);
  const control = "rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink max-sm:h-11 max-sm:px-2";

  const lede = isLoading ? "Looking through thirty-one years…"
    : !groups.length ? (hidden ? "Nothing dated for this day falls inside the time lens." : "Nothing dated survives for this day.")
    : `${groups.length === 1 ? "1 year has" : `${groups.length} years have`} records for this day — ${nf(totals.L)} talk${totals.L === 1 ? "" : "s"} and ${nf(totals.T)} letter${totals.T === 1 ? "" : "s"}.`
      + (totals.R ? ` ${totals.R === 1 ? "One" : nf(totals.R)} ${totals.L ? "more " : ""}recording${totals.R === 1 ? " has" : "s have"} no transcript.` : "");

  return (
    <Page wide>
      <PageHeader eyebrow={md === real ? "On this day" : "On a day"} title={mdLabel(md)} lede={lede}
        actions={<div className="flex flex-wrap items-center gap-2 max-sm:gap-1.5">
          <button type="button" className={iconBtn} aria-label="Previous day" onClick={() => go(shift(md, -1))}><ChevronLeft className="size-4" /></button>
          <select aria-label="Month" value={month} onChange={(e) => { const m = +e.target.value; go(`${pad2(m)}-${pad2(Math.min(day, DIM[m - 1]))}`); }} className={control}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{narrow ? m.slice(0, 3) : m}</option>)}
          </select>
          <select aria-label="Day" value={day} onChange={(e) => go(`${pad2(month)}-${pad2(+e.target.value)}`)} className={cn(control, "tabular-nums")}>
            {Array.from({ length: DIM[month - 1] }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          <button type="button" className={iconBtn} aria-label="Next day" onClick={() => go(shift(md, 1))}><ChevronRight className="size-4" /></button>
          {md !== real && <button type="button" className={cn(btn, "max-sm:px-3")} onClick={() => go(real)}>Today</button>}
        </div>} />

      {refused != null && <p role="status" className="-mt-3 mb-6 text-sm text-muted">“{refused}” is not a day of the year. This is today, {mdLabel(real)}.</p>}
      {keyDatesOn(md).map((k) => <KeyDateNote key={k.date} k={k} year link className="-mt-3 mb-6" />)}

      {error ? <ErrorState error={error} /> : isLoading ? <Loading /> : (
        <>
          <LensBanner className="mb-4" />
          {/* the years: a chart from five years with records on; below that the years are simply named */}
          {rows.length >= 5 ? (
            <div className="card mb-8 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
                <span>Talks and letters dated {mdLabel(md)}, year by year · most in one year: {nf(max)} ({listed(most.map(String))})</span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><SeriesKey kind="talks" />{totals.R > 0 && <span className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("size-2.5 shrink-0 rounded-[3px]", QUIET)} />Recordings without a transcript</span>}<SeriesKey kind="letters" /></span>
              </div>
              <div className="flex gap-[3px]" role="list" aria-label="Records per year">
                {YEARS.map((y) => {
                  const r = byYear.get(y);
                  const says = r ? `${y}: ${dayTally(r.L, r.R, r.T, r.g.after)}` : "";
                  const mark = r && (
                    <>
                      <span aria-hidden className="block h-4 text-center text-[11px] leading-4 tabular-nums text-muted max-sm:hidden">{r.n}</span>
                      <span aria-hidden className="flex h-20 flex-col justify-end">
                        <span className="flex min-h-0.5 flex-col gap-px overflow-hidden rounded-t-sm transition-opacity group-hover:opacity-80" style={{ height: `${(r.n / max) * 100}%` }}>
                          {r.T > 0 && <span className="bg-letters" style={{ flex: r.T }} />}{r.R > 0 && <span className={QUIET} style={{ flex: r.R }} />}{r.L > 0 && <span className="bg-lectures" style={{ flex: r.L }} />}
                        </span>
                      </span>
                    </>
                  );
                  return (
                    <div key={y} role="listitem" className="min-w-0 flex-1">
                      {/* on a phone a bar is 7 px wide — a mark to read, not a thing to touch; the year cards below open the days */}
                      {!r ? <span aria-hidden className="block"><span className="block h-4 max-sm:hidden" /><span className="flex h-20 flex-col justify-end"><span className="h-px bg-line" /></span></span>
                        : narrow ? <span role="img" aria-label={says} className="block">{mark}</span>
                        : <Link to={to.day(r.g.date)} title={says} aria-label={says} className="group block rounded-sm">{mark}</Link>}
                      <span aria-hidden className={cn("mt-1 block text-center text-[11px] tabular-nums", r ? "text-muted" : "text-faint", y % 5 !== 0 && "max-sm:invisible")}>{String(y).slice(2)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : rows.length > 0 && (
            <p className="mb-6 text-sm text-muted">{rows.length === 1 ? "The one year with records" : `The ${rows.length} years with records`}: {rows.map((r, i) => <span key={r.g.year}>{i > 0 && (i === rows.length - 1 ? " and " : ", ")}<Link to={to.day(r.g.date)} className="font-medium text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{r.g.year}</Link></span>)}.</p>
          )}

          {(reading.talk || reading.letter) && (
            <section aria-label="A short reading for this day" className="card mb-8 flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 text-sm sm:py-3.5">
              <h2 className="label">A short reading for this day</h2>
              {reading.talk && <Link to={to.lecture(reading.talk.id)} className="group inline-flex min-w-0 flex-wrap items-center gap-x-2 max-sm:min-h-11"><span className="text-muted">Shortest talk</span><span className="font-medium text-ink group-hover:text-accent">{reading.talk.t || reading.talk.id}</span><span className="inline-flex items-center gap-1 tabular-nums text-faint">{reading.talk.d?.slice(0, 4)} · <Clock className="size-3" aria-hidden />{readTime(reading.talk.wc)}</span></Link>}
              {reading.letter && <Link to={to.letter(reading.letter.id)} className="group inline-flex min-w-0 flex-wrap items-center gap-x-2 max-sm:min-h-11"><span className="text-muted">Shortest letter</span><span className="font-medium text-ink group-hover:text-accent">to {reading.letter.to || "an unknown recipient"}</span><span className="inline-flex items-center gap-1 tabular-nums text-faint">{reading.letter.d?.slice(0, 4)} · <Clock className="size-3" aria-hidden />{readTime(reading.letter.wc)}</span></Link>}
            </section>
          )}

          {groups.length === 0 ? <Empty>No dated talks or letters on {mdLabel(md)}{hidden ? " within the time lens" : ""}. Try <button type="button" className="text-accent underline" onClick={() => go(shift(md, 1))}>the next day</button>.</Empty> : (
            <ol className="relative space-y-4 border-l border-line pl-5 sm:pl-8">
              {rows.map(({ g, L, R, T, n }, i) => {
                const spoken = g.talks.filter((t) => !notes.has(t.id)); const silent = g.talks.filter((t) => notes.has(t.id));
                return (
                  <motion.li key={g.date} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.035, duration: 0.3 }} className="relative">
                    <span className="absolute -left-[26px] top-6 size-3 rounded-full border-2 border-bg bg-accent sm:-left-[38px]" aria-hidden />
                    <article className="card p-4 sm:p-5">
                      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h2 className="font-display text-3xl font-semibold tabular-nums"><Link to={to.day(g.date)} className="text-ink hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{g.year}</Link></h2>
                        <span className="text-sm text-muted">{fmtDate(g.date, { weekday: "long" })}</span>
                        {g.placeName && (g.place ? <Link to={to.place(g.place)} className="flex items-center gap-1 text-sm text-muted hover:text-accent max-sm:min-h-11"><MapPin className="size-3.5" aria-hidden />{g.placeName}</Link> : <span className="flex items-center gap-1 text-sm text-muted"><MapPin className="size-3.5" aria-hidden />{g.placeName}</span>)}
                        <span className="ml-auto text-xs tabular-nums text-faint">{dayTally(L, R, T, g.after)}</span>
                      </header>
                      {keyDatesOn(g.date).map((k) => <KeyDateNote key={k.date} k={k} className="mt-2" />)}
                      {g.after && <p className="mt-2 text-sm text-muted">Dated after Śrīla Prabhupāda’s disappearance on <Link to={to.day(LAST_DAY)} className="text-ink underline decoration-accent/50 underline-offset-4 hover:text-accent">{fmtDate(LAST_DAY)}</Link> (a date from the standard biography).</p>}
                      <ul className="mt-3 space-y-1.5 max-sm:space-y-0">
                        {spoken.slice(0, 5).map((t) => { const ln = laneOfCat(t.cat); return (
                          <li key={t.id}><Link to={to.lecture(t.id)} className="group flex items-center gap-2 text-sm max-sm:min-h-11">
                            <span className="shrink-0" style={{ color: `var(${LANES[ln].cssVar})` }}><LaneIcon lane={ln} className="size-3.5" /></span><span className="shrink-0 text-xs" style={{ color: `var(${LANES[ln].cssVar})` }}>{talkKind(t)}</span>
                            <span className="truncate text-ink group-hover:text-accent">{t.t || t.id}</span>
                          </Link></li>
                        ); })}
                        {silent.map((t) => (
                          <li key={t.id}><Link to={to.lecture(t.id)} className="group flex items-center gap-2 text-sm max-sm:min-h-11">
                            <LaneIcon lane={5} className="size-3.5 shrink-0 text-muted" /><span className="shrink-0 text-xs text-muted">{talkKind(t, notes)}</span>
                            <span className="truncate text-ink group-hover:text-accent">{t.t || t.id}</span>
                            <span className="shrink-0 text-xs text-faint">no transcript</span>
                          </Link></li>
                        ))}
                        {g.letters.slice(0, 4).map((l) => (
                          <li key={l.id}><Link to={to.letter(l.id)} className="group flex items-center gap-2 text-sm max-sm:min-h-11">
                            <LaneIcon lane={0} className="size-3.5 shrink-0 text-letters" /><span className="shrink-0 text-xs text-letters">Letter</span>
                            <span className="truncate text-ink group-hover:text-accent">to {l.to || "unknown recipient"}</span>
                            {l.sn && <span className="hidden min-w-0 flex-1 truncate font-serif text-muted sm:inline">— {l.sn}</span>}
                          </Link></li>
                        ))}
                      </ul>
                      <Link to={to.day(g.date)} className="mt-3 inline-block text-sm font-medium text-accent hover:underline max-sm:mt-1 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">
                        {spoken.length > 5 || g.letters.length > 4 ? `See all ${nf(n)} from this day →` : "Open the whole day →"}
                      </Link>
                    </article>
                  </motion.li>
                );
              })}
            </ol>
          )}
          <YearCalendar md={md} real={real} counts={counts} narrow={narrow} inLens={lens.active} />
        </>
      )}
    </Page>
  );
}
