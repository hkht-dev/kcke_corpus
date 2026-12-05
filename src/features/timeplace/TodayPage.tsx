/* On this day: one month-day across every year of the corpus. */
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { catLabel, fmtDate, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { LensBanner, useLensFilter } from "@/features/shell/TimeLens";
import { mdLabel, todayMd, useOnThisDay } from "./OnThisDay";
import { LANES, LaneIcon, MONTHS, btn, iconBtn, laneOfCat, pad2 } from "./shared";

const DIM = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const validMd = (s: string | null): s is string => !!s && /^\d{2}-\d{2}$/.test(s) && +s.slice(0, 2) >= 1 && +s.slice(0, 2) <= 12 && +s.slice(3) >= 1 && +s.slice(3) <= DIM[+s.slice(0, 2) - 1];
function shift(md: string, d: number) { // leap-year safe walk through the 366 month-days
  const t = new Date(Date.UTC(1972, +md.slice(0, 2) - 1, +md.slice(3)) + d * 86_400_000);
  return `${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}
const YEARS = Array.from({ length: 31 }, (_, i) => 1947 + i);

export default function TodayPage() {
  const [params, setParams] = useSearchParams();
  const real = todayMd();
  const md = validMd(params.get("md")) ? params.get("md")! : real;
  const { groups: everyYear, isLoading, error } = useOnThisDay(md);
  const lens = useLensFilter();      // the site-wide time lens keeps only the years inside its period
  const groups = useMemo(() => everyYear.filter((g) => lens.test(g.date)), [everyYear, lens]);
  const hidden = lens.active && everyYear.length > groups.length;
  const go = (next: string) => setParams(next === real ? {} : { md: next }, { replace: true, preventScrollReset: true });
  const month = +md.slice(0, 2), day = +md.slice(3);
  const totals = useMemo(() => groups.reduce((a, g) => ({ L: a.L + g.nL, T: a.T + g.nT }), { L: 0, T: 0 }), [groups]);
  const byYear = useMemo(() => new Map(groups.map((g) => [g.year, g])), [groups]);
  const max = Math.max(1, ...groups.map((g) => g.nL + g.nT));

  return (
    <Page wide>
      <PageHeader eyebrow={md === real ? "On this day" : "On a day"} title={mdLabel(md)}
        lede={isLoading ? "Looking through thirty-one years…" : groups.length ? `${groups.length === 1 ? "1 year has" : `${groups.length} years have`} records for this day — ${nf(totals.L)} talk${totals.L === 1 ? "" : "s"} and ${nf(totals.T)} letter${totals.T === 1 ? "" : "s"}.` : hidden ? "Nothing dated for this day falls inside the time lens." : "Nothing dated survives for this day."}
        actions={<>
          <button type="button" className={iconBtn} aria-label="Previous day" onClick={() => go(shift(md, -1))}><ChevronLeft className="size-4" /></button>
          <select aria-label="Month" value={month} onChange={(e) => { const m = +e.target.value; go(`${pad2(m)}-${pad2(Math.min(day, DIM[m - 1]))}`); }} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink max-sm:h-11">
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
          <select aria-label="Day" value={day} onChange={(e) => go(`${pad2(month)}-${pad2(+e.target.value)}`)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm tabular-nums text-ink max-sm:h-11">
            {Array.from({ length: DIM[month - 1] }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
          <button type="button" className={iconBtn} aria-label="Next day" onClick={() => go(shift(md, 1))}><ChevronRight className="size-4" /></button>
          {md !== real && <button type="button" className={btn} onClick={() => go(real)}>Today</button>}
        </>} />

      {error ? <ErrorState error={error} /> : isLoading ? <Loading /> : (
        <>
          <LensBanner className="mb-4" />
          {/* year strip */}
          <div className="card mb-8 p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-muted"><span>Records on {mdLabel(md)}, year by year</span>
              <span className="flex items-center gap-3"><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-lectures" />talks</span><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-letters" />letters</span></span></div>
            <div className="flex h-24 items-end gap-[3px]" role="list" aria-label="Records per year">
              {YEARS.map((y) => { const g = byYear.get(y); const n = g ? g.nL + g.nT : 0; return (
                <div key={y} role="listitem" className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
                  {g ? (
                    <Link to={to.day(g.date)} title={`${y}: ${g.nL} talks, ${g.nT} letters`} aria-label={`${y}: ${g.nL} talks, ${g.nT} letters`} className="flex flex-col justify-end overflow-hidden rounded-t-sm transition-opacity hover:opacity-80" style={{ height: `${Math.max(8, (n / max) * 100)}%` }}>
                      <span className="bg-letters" style={{ flex: g.nT }} /><span className="bg-lectures" style={{ flex: g.nL }} />
                    </Link>
                  ) : <span className="h-px bg-line" />}
                  <span className={cn("mt-1 text-center text-[11px] tabular-nums", g ? "text-muted" : "text-faint", y % 5 !== 0 && "max-sm:invisible")}>{String(y).slice(2)}</span>
                </div>
              ); })}
            </div>
          </div>

          {groups.length === 0 ? <Empty>No dated talks or letters on {mdLabel(md)}{hidden ? " within the time lens" : ""}. Try <button type="button" className="text-accent underline" onClick={() => go(shift(md, 1))}>the next day</button>.</Empty> : (
            <ol className="relative space-y-4 border-l border-line pl-5 sm:pl-8">
              {groups.map((g, i) => (
                <motion.li key={g.date} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.035, duration: 0.3 }} className="relative">
                  <span className="absolute -left-[26px] top-6 size-3 rounded-full border-2 border-bg bg-accent sm:-left-[38px]" aria-hidden />
                  <article className="card p-4 sm:p-5">
                    <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <Link to={to.day(g.date)} className="font-display text-3xl font-semibold tabular-nums text-ink hover:text-accent">{g.year}</Link>
                      <span className="text-sm text-muted">{fmtDate(g.date, { weekday: "long" })}</span>
                      {g.placeName && (g.place ? <Link to={to.place(g.place)} className="flex items-center gap-1 text-sm text-muted hover:text-accent max-sm:min-h-11"><MapPin className="size-3.5" aria-hidden />{g.placeName}</Link> : <span className="flex items-center gap-1 text-sm text-muted"><MapPin className="size-3.5" aria-hidden />{g.placeName}</span>)}
                      <span className="ml-auto text-xs tabular-nums text-faint">{g.nL > 0 && `${g.nL} talk${g.nL === 1 ? "" : "s"}`}{g.nL > 0 && g.nT > 0 && " · "}{g.nT > 0 && `${g.nT} letter${g.nT === 1 ? "" : "s"}`}</span>
                    </header>
                    <ul className="mt-3 space-y-1.5 max-sm:space-y-0">
                      {g.talks.slice(0, 5).map((t) => { const ln = laneOfCat(t.cat); return (
                        <li key={t.id}><Link to={to.lecture(t.id)} className="group flex items-center gap-2 text-sm max-sm:min-h-11">
                          <span className="shrink-0" style={{ color: `var(${LANES[ln].cssVar})` }}><LaneIcon lane={ln} className="size-3.5" /></span><span className="shrink-0 text-xs" style={{ color: `var(${LANES[ln].cssVar})` }}>{catLabel(t.cat || "talk")}</span>
                          <span className="truncate text-ink group-hover:text-accent">{t.t || t.id}</span>
                        </Link></li>
                      ); })}
                      {g.letters.slice(0, 4).map((l) => (
                        <li key={l.id}><Link to={to.letter(l.id)} className="group flex items-center gap-2 text-sm max-sm:min-h-11">
                          <LaneIcon lane={0} className="size-3.5 shrink-0 text-letters" /><span className="shrink-0 text-xs text-letters">Letter</span>
                          <span className="truncate text-ink group-hover:text-accent">to {l.to || "unknown recipient"}</span>
                          {l.sn && <span className="hidden min-w-0 flex-1 truncate font-serif text-muted sm:inline">— {l.sn}</span>}
                        </Link></li>
                      ))}
                    </ul>
                    <Link to={to.day(g.date)} className="mt-3 inline-block text-sm font-medium text-accent hover:underline max-sm:mt-1 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">
                      {g.talks.length > 5 || g.letters.length > 4 ? `See all ${g.nL + g.nT} from this day →` : "Open the whole day →"}
                    </Link>
                  </article>
                </motion.li>
              ))}
            </ol>
          )}
        </>
      )}
    </Page>
  );
}
