/* /journeys — the gallery of guided journeys, grouped by the way they cross the corpus. */
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarDays, Clock, Footprints, Play, Search, X } from "lucide-react";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat } from "@/components/ui";
import { fold, to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { fmtDuration, fmtSpan, nf, pl, sparkOf, withJourney, type Journey } from "./definitions";
import { progressOf, useProgress } from "./progress";
import { useJourneys } from "./useJourneys";
import { GROUPS, KindLegend, ProgressRing, Spark } from "./parts";

type Prog = ReturnType<typeof progressOf> & { t: number };
/** The history entries whose anchor has been honoured: Back to one of them keeps the place the browser restores. */
const anchored = new Set<string>();

export default function GalleryPage() {
  const { list, pending, error, failed } = useJourneys();
  const entries = useProgress((s) => s.p);
  const [q, setQ] = useState("");

  const prog = useMemo(() => {
    const m = new Map<string, Prog>();
    for (const j of list) {
      const e = entries[j.slug]; if (!e?.v.length) continue;
      const p = progressOf(j, e.v); if (p.done) m.set(j.slug, { ...p, t: e.t });
    }
    return m;
  }, [list, entries]);
  const needle = fold(q.trim());
  const shown = useMemo(() => (needle ? list.filter((j) => fold(`${j.title} ${j.family} ${j.blurb}`).includes(needle)) : list), [list, needle]);
  const active = useMemo(() => list.filter((j) => { const p = prog.get(j.slug); return !!p && p.done < p.total; }).sort((a, b) => prog.get(b.slug)!.t - prog.get(a.slug)!.t), [list, prog]);
  const all = [...prog.values()];
  const completed = all.filter((p) => p.done >= p.total).length;
  const visitedStops = all.reduce((n, p) => n + p.done, 0);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: "start" });
  // An address with a group's anchor (/journeys#occasion: the talks list links there) opens at that group once the
  // journeys are built — the browser's own jump comes before the section exists. Once per history entry.
  const { hash, key } = useLocation();
  const ready = list.length > 0;
  useEffect(() => {
    if (!ready || !hash || anchored.has(key)) return;
    anchored.add(key);
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" });
  }, [ready, hash, key]);

  return (
    <Page wide>
      <PageHeader eyebrow="Guided reading paths" title="Journeys"
        lede="Paths through the corpus, generated from its indexes: by period, by place, by book and by occasion. Every stop is a talk, a letter, a verse or a chapter as it stands in the source. Your progress is kept in this browser." />

      {pending ? <Loading label="Loading the indexes…" /> : error ? <ErrorState error={error} /> : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Journeys" value={nf(list.length)} sub={`in ${GROUPS.filter((g) => list.some((j) => j.group === g.key)).length} groups`} />
            <Stat label="In progress" value={nf(active.length)} sub={active.length ? "pick up where you stopped" : "none started yet"} />
            <Stat label="Completed" value={nf(completed)} sub={completed ? "every stop visited" : "none yet"} />
            <Stat label="Stops visited" value={nf(visitedStops)} sub="across all journeys" />
          </div>

          {failed.length > 0 && (
            <p role="status" className="mb-6 rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">
              Some indexes could not be loaded ({failed.join(", ")}), so the journeys that depend on them are not listed.
            </p>
          )}

          <div className="mb-10 flex flex-wrap items-center gap-x-4 gap-y-3">
            <label className="relative block w-full sm:w-80">
              <span className="sr-only">Filter journeys</span>
              <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter journeys: a city, a year, a book…" type="search"
                className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-10 text-sm text-ink placeholder:text-faint focus:border-accent [&::-webkit-search-cancel-button]:hidden" />
              {q && <button type="button" aria-label="Clear filter" onClick={() => setQ("")} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-raised hover:text-ink max-sm:right-0 max-sm:size-11"><X className="size-4" /></button>}
            </label>
            {/* on a phone the groups are one row that scrolls sideways (design rule R12), not three rows of chips */}
            <nav aria-label="Groups of journeys" className="flex flex-wrap gap-1.5 max-sm:-m-1 max-sm:w-[calc(100%+0.5rem)] max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:p-1 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden">
              {GROUPS.map((g) => {
                const n = shown.filter((j) => j.group === g.key).length;
                return n ? (
                  <button key={g.key} type="button" onClick={() => jump(g.key)} className="chip h-8 shrink-0 whitespace-nowrap hover:border-accent/50 hover:text-ink max-sm:h-11 max-sm:px-3">
                    <g.Icon aria-hidden className="size-3.5" />{g.label}<span className="tabular-nums text-faint">{n}</span>
                  </button>
                ) : null;
              })}
            </nav>
          </div>

          {active.length > 0 && !needle && (
            <section aria-labelledby="journeys-continue" className="mb-12">
              <h2 id="journeys-continue" className="h-section mb-4">Continue</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {active.slice(0, 6).map((j) => {
                  const p = prog.get(j.slug)!; const stop = j.stops[p.next];
                  return (
                    <div key={j.slug} className="card flex items-center gap-4 p-4">
                      <ProgressRing value={p.ratio} size={52} label={`${p.done} of ${p.total} stops visited`} />
                      <div className="min-w-0 flex-1">
                        <Link to={to.journey(j.slug)} className="block truncate font-display text-lg font-semibold text-ink hover:text-accent">{j.title}</Link>
                        <div className="truncate text-sm text-muted"><span className="tabular-nums">Stop {nf(p.next + 1)} of {nf(p.total)}</span> · {stop.title}</div>
                      </div>
                      <Link to={withJourney(stop.href, j.slug, p.next + 1)} aria-label={`Continue ${j.title} at stop ${p.next + 1}`} title="Continue"
                        className="btn btn-icon btn-lg text-accent"><Play className="size-4 translate-x-px" /></Link>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {GROUPS.map((g) => {
            const items = shown.filter((j) => j.group === g.key);
            if (!items.length) return null;
            const families = [...new Set(items.map((j) => j.family))];
            return (
              <section key={g.key} id={g.key} aria-labelledby={`${g.key}-heading`} className="mb-14 scroll-mt-20">
                <div className="mb-5 flex items-center gap-3 border-b border-line pb-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent"><g.Icon aria-hidden className="size-5" /></span>
                  <div className="min-w-0">
                    <h2 id={`${g.key}-heading`} className="h-section">{g.label}</h2>
                    <p className="text-sm text-muted">{g.hint}</p>
                  </div>
                  <span className="ml-auto hidden shrink-0 text-sm tabular-nums text-faint sm:block">{pl(items.length, "journey")}</span>
                </div>
                {families.map((f) => {
                  const fam = items.filter((j) => j.family === f);
                  return (
                    <div key={f} className="mb-8 last:mb-0">
                      {families.length > 1 && <p className="label mb-3">{f} <span className="tabular-nums">· {fam.length}</span></p>}
                      <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", fam.length > 6 ? "lg:grid-cols-3 2xl:grid-cols-4" : "xl:grid-cols-3")}>
                        {fam.map((j, i) => <Card key={j.slug} j={j} p={prog.get(j.slug)} i={i} />)}
                      </div>
                    </div>
                  );
                })}
              </section>
            );
          })}
          {!shown.length && <Empty>No journey matches “{q.trim()}”.</Empty>}
        </>
      )}
    </Page>
  );
}

function Card({ j, p, i }: { j: Journey; p?: Prog; i: number }) {
  const reduce = useReducedMotion();
  const spark = sparkOf(j);
  const span = fmtSpan(j.first, j.last);
  const complete = !!p && p.done >= p.total;
  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "120px" }}
      transition={{ duration: 0.35, delay: Math.min(i, 7) * 0.03 }} whileHover={reduce ? undefined : { y: -3 }} className="h-full">
      <Link to={to.journey(j.slug)}
        className={cn("card group flex h-full flex-col p-5 outline-none transition-[border-color,box-shadow] hover:border-accent/60 hover:shadow-lg focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/40", complete && "border-accent/50")}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="h-card leading-snug transition-colors group-hover:text-accent">{j.title}</h3>
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{j.blurb}</p>
          </div>
          {p
            ? <ProgressRing value={p.ratio} size={46} label={complete ? "Journey complete" : `${p.done} of ${p.total} stops visited`} />
            : <ArrowRight aria-hidden className="mt-1.5 size-4 shrink-0 text-faint transition-[transform,color] group-hover:translate-x-0.5 group-hover:text-accent" />}
        </div>
        <div className="mt-auto pt-5">
          {spark ? <Spark data={spark} /> : <div className="border-b border-line" />}
          <KindLegend j={j} className="mt-3" />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-muted">
            <span className="inline-flex items-center gap-1.5"><Footprints aria-hidden className="size-3.5 text-faint" />{pl(j.stops.length, "stop")}</span>
            {j.words > 0 && <span className="inline-flex items-center gap-1.5" title="Reading time at 200 words a minute"><Clock aria-hidden className="size-3.5 text-faint" />{fmtDuration(j.words)}</span>}
            {span && <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden className="size-3.5 text-faint" />{span}</span>}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
