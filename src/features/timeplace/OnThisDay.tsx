/* "On this day" — data hook shared with the /today page, and the compact teaser the home page embeds. */
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, CalendarDays } from "lucide-react";
import { useDays, useLectureMap, useLetterMap, usePlaces } from "@/lib/data";
import type { LectureStub, LetterStub } from "@/lib/types";
import { catLabel, to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { LANES, LaneIcon, MONTHS, laneOfCat, pad2, sortTalksForDay } from "./shared";

export interface DayGroup { date: string; year: number; talks: LectureStub[]; letters: LetterStub[]; nL: number; nT: number; place: string | null; placeName: string | null }
export const todayMd = () => { const n = new Date(); return `${pad2(n.getMonth() + 1)}-${pad2(n.getDate())}`; };
export const mdLabel = (md: string) => `${+md.slice(3)} ${MONTHS[+md.slice(0, 2) - 1] ?? ""}`;

/** Every year's records for a month-day ("MM-DD"), oldest first. */
export function useOnThisDay(md: string) {
  const days = useDays(); const lm = useLectureMap(); const tm = useLetterMap(); const places = usePlaces();
  const groups = useMemo<DayGroup[]>(() => {
    if (!days.data) return [];
    const names = new Map((places.data ?? []).map((p) => [p.slug, p.name]));
    return Object.keys(days.data).filter((d) => d.slice(5) === md).sort().map((date) => {
      const e = days.data![date];
      const talks = sortTalksForDay((e.L ?? []).map((id) => lm.data?.get(id)).filter((x): x is LectureStub => !!x));
      const letters = (e.T ?? []).map((id) => tm.data?.get(id)).filter((x): x is LetterStub => !!x);
      const place = e.place ?? talks[0]?.place ?? letters[0]?.place ?? null;
      return { date, year: +date.slice(0, 4), talks, letters, nL: e.L?.length ?? 0, nT: e.T?.length ?? 0, place, placeName: (place && names.get(place)) || talks[0]?.loc || letters[0]?.loc || null };
    });
  }, [days.data, lm.data, tm.data, places.data, md]);
  return { groups, isLoading: days.isLoading, error: days.error, ready: !!days.data };
}

interface Pick { date: string; year: number; title: string; sub: string; lane: number }
function pickItems(groups: DayGroup[], limit: number): Pick[] {
  // one representative per year (a talk if there is one), spread evenly across the years
  const reps: Pick[] = groups.filter((g) => g.nL + g.nT > 0).map((g) => {
    const t = g.talks[0]; const l = g.letters[0];
    const more = g.nL + g.nT - 1;
    if (t) return { date: g.date, year: g.year, title: t.t || catLabel(t.cat), lane: laneOfCat(t.cat), sub: [catLabel(t.cat || "talk"), g.placeName, more > 0 ? `+${more} more` : null].filter(Boolean).join(" · ") };
    return { date: g.date, year: g.year, title: l ? `Letter to ${l.to || "unknown recipient"}` : `${g.nT} letter${g.nT === 1 ? "" : "s"}`, lane: 0, sub: ["Letter", g.placeName, more > 0 ? `+${more} more` : null].filter(Boolean).join(" · ") };
  });
  if (reps.length <= limit) return reps;
  const out: Pick[] = []; for (let i = 0; i < limit; i++) out.push(reps[Math.round((i * (reps.length - 1)) / (limit - 1 || 1))]);
  return [...new Set(out)];
}

/** Teaser card: what happened on today's date across the years. */
export function OnThisDay({ limit = 4, md, className }: { limit?: number; md?: string; className?: string }) {
  const key = md ?? todayMd();
  const { groups, isLoading, error } = useOnThisDay(key);
  const picks = useMemo(() => pickItems(groups, Math.max(1, limit)), [groups, limit]);
  const total = groups.reduce((a, g) => a + g.nL + g.nT, 0);
  return (
    <section className={cn("card overflow-hidden p-5 sm:p-6", className)} aria-label="On this day">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><CalendarDays className="size-3.5" aria-hidden />On this day</div>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">{mdLabel(key)}</h2>
        </div>
        {groups.length > 0 && <div className="text-right text-xs tabular-nums text-muted"><div><span className="font-semibold text-ink">{groups.length}</span> year{groups.length === 1 ? "" : "s"}</div><div>{total} record{total === 1 ? "" : "s"}</div></div>}
      </div>
      {isLoading ? (
        <ul className="mt-4 space-y-2" aria-hidden>{Array.from({ length: Math.min(limit, 4) }, (_, i) => <li key={i} className="h-12 animate-pulse rounded-xl bg-raised" />)}</ul>
      ) : error ? (
        <p className="mt-4 text-sm text-muted">The day index could not be loaded.</p>
      ) : picks.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No dated talks or letters fall on this day. <Link to={to.today()} className="text-accent underline">Pick another day</Link></p>
      ) : (
        <ul className="mt-4 space-y-1">
          {picks.map((p, i) => (
            <motion.li key={p.date} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.3 }}>
              <Link to={to.day(p.date)} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-raised/70">
                <span className="w-12 shrink-0 font-display text-lg font-semibold tabular-nums text-accent">{p.year}</span>
                <span className="grid size-7 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, var(${LANES[p.lane].cssVar}) 16%, transparent)`, color: `var(${LANES[p.lane].cssVar})` }}><LaneIcon lane={p.lane} className="size-3.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink group-hover:text-accent">{p.title}</span>
                  <span className="block truncate text-xs text-muted">{p.sub}</span>
                </span>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
      <Link to={md ? `${to.today()}?md=${md}` : to.today()} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
        {groups.length > picks.length ? `All ${groups.length} years` : "Explore this day"} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
export default OnThisDay;
