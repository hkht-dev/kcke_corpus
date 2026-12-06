/* "On this day" — data hook shared with the /today page, and the compact teaser the home page embeds.

   The same rules as the day page (DayPage.tsx): one recording is one talk (a second file of a recording is folded into the
   first), a talk file without a transcript is a recording and not a talk, the place of a day is the place of the stay that
   holds it, and a key date of the biography is named on its day. */
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CalendarDays } from "lucide-react";
import { useDays, useLectureMap, useLetterMap, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub } from "@/lib/types";
import { catLabel, to } from "@/lib/refs";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { lensLabel, useLensFilter } from "@/features/shell/TimeLens";
import { KeyDateNote, LANES, LAST_DAY, LaneIcon, MONTHS, dayTally, foldRecordings, isIso, keyDatesOn, laneOfCat, pad2, stayOn, useStays, useTranscriptNotes } from "./shared";

export interface DayGroup {
  date: string; year: number;
  /** the recordings of the day in day order — a second file of a recording is folded into the first (`second`) */
  talks: LectureStub[]; second: Map<string, LectureStub[]>; letters: LetterStub[];
  /** recordings (with or without a transcript) and letters of the day */
  nL: number; nT: number;
  /** the place of the stay that holds the day; without a stay, the place most records of the day name */
  place: string | null; placeName: string | null;
  /** the day falls after the day of disappearance: its records are listed as records dated that day, nothing more */
  after: boolean;
}
export const todayMd = () => { const n = new Date(); return `${pad2(n.getMonth() + 1)}-${pad2(n.getDate())}`; };
export const mdLabel = (md: string) => `${+md.slice(3)} ${MONTHS[+md.slice(0, 2) - 1] ?? ""}`;

/** Every year's records for a month-day ("MM-DD"), oldest first. `notes` names the recordings without a transcript
    (id → the source's note); `ready` once the day, talk and letter indexes are here and those few files have been looked at. */
export function useOnThisDay(md: string) {
  const days = useDays(); const lm = useLectureMap(); const tm = useLetterMap(); const places = usePlaces(); const stays = useStays();
  const groups = useMemo<DayGroup[]>(() => {
    if (!days.data) return [];
    const names = new Map((places.data ?? []).map((p) => [p.slug, p.name]));
    return Object.keys(days.data).filter((d) => isIso(d) && d.slice(5) === md).sort().map((date) => {
      const e = days.data![date];
      const { talks, second } = foldRecordings((e.L ?? []).map((id) => lm.data?.get(id)).filter((x): x is LectureStub => !!x));
      const letters = (e.T ?? []).map((id) => tm.data?.get(id)).filter((x): x is LetterStub => !!x);
      const place = stayOn(stays.data, date)?.place ?? e.place ?? talks[0]?.place ?? letters[0]?.place ?? null;
      const placeName = (place && names.get(place)) || talks.find((l) => l.place === place)?.loc || letters.find((l) => l.place === place)?.loc || talks[0]?.loc || letters[0]?.loc || null;
      return { date, year: +date.slice(0, 4), talks, second, letters, nL: lm.data ? talks.length : e.L?.length ?? 0, nT: e.T?.length ?? 0, place, placeName, after: date > LAST_DAY };
    });
  }, [days.data, lm.data, tm.data, places.data, stays.data, md]);
  const { notes, pending } = useTranscriptNotes(useMemo(() => groups.flatMap((g) => g.talks), [groups]));
  const error = days.error ?? lm.error ?? tm.error;
  const ready = !!days.data && !!lm.data && !!tm.data && !pending;
  return { groups, notes, isLoading: !ready && !error, error, ready };
}
/** How many of a day's recordings have a transcript (`talks`) and how many have none (`recordings`). */
export function splitTalks(g: DayGroup, notes: Map<string, string>) {
  const recordings = g.talks.filter((l) => notes.has(l.id)).length;
  return { talks: g.nL - recordings, recordings };
}

interface Pick { date: string; year: number; title: string; sub: string; lane: number }
function pickItems(groups: DayGroup[], notes: Map<string, string>, limit: number): Pick[] {
  // one representative per year (a talk with a transcript if there is one, else a letter), spread evenly across the years
  const reps: Pick[] = groups.filter((g) => g.nL + g.nT > 0).map((g) => {
    const t = g.talks.find((l) => !notes.has(l.id)); const l = g.letters[0]; const r = g.talks.find((x) => notes.has(x.id));
    const more = g.nL + g.nT - 1; const tail = [g.placeName, more > 0 ? `+${more} more` : null];
    const pick = (title: string, lane: number, kind: string | null): Pick => ({ date: g.date, year: g.year, title, lane, sub: [kind, ...tail].filter(Boolean).join(" · ") });
    if (t) return pick(t.t || catLabel(t.cat || "talk"), laneOfCat(t.cat), catLabel(t.cat || "talk"));
    if (l) return pick(`Letter to ${l.to || "unknown recipient"}`, 0, "Letter");
    if (r) return pick(r.t || "Recording", 5, "Recording, no transcript");
    return pick(dayTally(g.nL, 0, g.nT), g.nL ? 4 : 0, null);
  });
  if (reps.length <= limit) return reps;
  const out: Pick[] = []; for (let i = 0; i < limit; i++) out.push(reps[Math.round((i * (reps.length - 1)) / (limit - 1 || 1))]);
  return [...new Set(out)];
}

/** Teaser card: what happened on today's date across the years. */
export function OnThisDay({ limit = 4, md, className }: { limit?: number; md?: string; className?: string }) {
  const key = md ?? todayMd();
  const { groups: everyYear, notes, isLoading, error } = useOnThisDay(key);
  // the site-wide time lens keeps only the years inside its period, as on /today, and the card says so (finding A3a-06)
  const lens = useLensFilter();
  const groups = useMemo(() => everyYear.filter((g) => lens.test(g.date)), [everyYear, lens]);
  const hidden = lens.active && everyYear.length > groups.length;
  const picks = useMemo(() => pickItems(groups, notes, Math.max(1, limit)), [groups, notes, limit]);
  const total = groups.reduce((a, g) => a + g.nL + g.nT, 0);
  return (
    <section className={cn("card overflow-hidden p-5 sm:p-6", className)} aria-label="On this day">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><CalendarDays className="size-3.5" aria-hidden />On this day</div>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">{mdLabel(key)}</h2>
        </div>
        {!isLoading && groups.length > 0 && <div className="text-right text-xs tabular-nums text-muted"><div><span className="font-semibold text-ink">{groups.length}</span> year{groups.length === 1 ? "" : "s"}</div><div>{nf(total)} record{total === 1 ? "" : "s"}</div></div>}
      </div>
      {lens.active && <p data-lens-line className="mt-1 text-xs text-faint">Within the time lens ({lensLabel(lens.from, lens.to, true)})</p>}
      {keyDatesOn(key).map((k) => <KeyDateNote key={k.date} k={k} year link className="mt-3 text-xs" />)}
      {error ? (
        <p className="mt-4 text-sm text-muted">The day index could not be loaded.</p>
      ) : isLoading ? (
        <ul className="mt-4 space-y-2" aria-hidden>{Array.from({ length: Math.min(limit, 4) }, (_, i) => <li key={i} className="h-12 animate-pulse rounded-xl bg-raised" />)}</ul>
      ) : picks.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No dated talks or letters fall on this day{hidden ? " within the time lens" : ""}. <Link to={to.today()} className="text-accent underline">Pick another day</Link></p>
      ) : (
        <ul className="mt-4 space-y-1">
          {picks.map((p, i) => (
            <motion.li key={p.date} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.3 }}>
              <Link to={to.day(p.date)} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-raised/70">
                <span className="w-12 shrink-0 font-display text-lg font-semibold tabular-nums text-accent">{p.year}</span>
                {LANES[p.lane]
                  ? <span className="grid size-7 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, var(${LANES[p.lane].cssVar}) 16%, transparent)`, color: `var(${LANES[p.lane].cssVar})` }}><LaneIcon lane={p.lane} className="size-3.5" /></span>
                  : <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-raised text-muted"><LaneIcon lane={p.lane} className="size-3.5" /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink group-hover:text-accent">{p.title}</span>
                  <span className="block truncate text-xs text-muted">{p.sub}</span>
                </span>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
      <Link to={md ? `${to.today()}?md=${md}` : to.today()} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline max-sm:min-h-11">
        {groups.length > picks.length ? `All ${groups.length} years` : "Explore this day"} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
export default OnThisDay;
