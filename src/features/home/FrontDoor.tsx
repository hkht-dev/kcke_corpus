/* The top of the home page answers two questions (finding A9a-33): "where was I?" for a reader who has been here before —
   the text last read, and the next stop of the guided journey last walked — and "where do I begin?" for a reader who
   has not: three guided journeys to start with, and where the library is described. Everything is read from this
   browser (localStorage "vani-last", the journeys' progress "vani-journeys"); nothing is sent anywhere. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Route } from "lucide-react";
import { to } from "@/lib/refs";
import type * as T from "@/lib/types";
import { nf } from "@/components/ui";
import { scripturePlanSlug, withJourney } from "@/features/journeys/definitions";
import { progressOf, useProgress, useVisited } from "@/features/journeys/progress";
import { useJourneys } from "@/features/journeys/useJourneys";

const fadeUp = {
  initial: { opacity: 0, y: 14 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
};

interface Last { title: string; href: string }
function readLast(): Last | null {
  try {
    const v = JSON.parse(localStorage.getItem("vani-last") ?? "null") as Partial<Last> | null;
    // only same-site paths: never follow a stored absolute or script URL
    if (v && typeof v.title === "string" && typeof v.href === "string" && v.href.startsWith("/") && !v.href.startsWith("//")) return { title: v.title, href: v.href };
  } catch { /* unreadable storage or malformed JSON → no slot */ }
  return null;
}

/** The slug of the journey this reader walked last, if one has a stop marked (the journeys keep a time per path). */
function useLastJourney(): string | null {
  const p = useProgress((s) => s.p);
  let best: string | null = null, t = -1;
  for (const [slug, e] of Object.entries(p)) if (e.v.length && e.t > t) { best = slug; t = e.t; }
  return best;
}

export function FrontDoor({ manifest }: { manifest: T.Manifest | undefined }) {
  const [last] = useState(readLast);
  const journey = useLastJourney();
  if (!last && !journey) return <StartHere manifest={manifest} />;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 [&>*:only-child]:md:col-span-2">
      {last && <ContinueReading last={last} />}
      {journey && <NextStop slug={journey} />}
    </div>
  );
}

function ContinueReading({ last }: { last: Last }) {
  return (
    <motion.div {...fadeUp}>
      <Link to={last.href} className="card group flex h-full items-center gap-4 p-4 transition hover:border-accent/60 sm:p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><BookOpen aria-hidden className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-accent">Continue reading</span>
          <span className="mt-0.5 block truncate font-display text-lg text-ink">{last.title}</span>
        </span>
        <ArrowRight aria-hidden className="size-5 shrink-0 text-faint transition group-hover:translate-x-1 group-hover:text-accent" />
      </Link>
    </motion.div>
  );
}

/** The next stop of a journey in progress. Its card holds its place while the journeys are built (they need the indexes
 *  of the talks, letters, places and books), so the page does not move when it is filled; a finished journey, or one the
 *  indexes no longer build, leaves the place empty. */
function NextStop({ slug }: { slug: string }) {
  const { bySlug, pending } = useJourneys();
  const visited = useVisited(slug);
  const j = bySlug.get(slug);
  if (pending) return <div aria-hidden className="card h-[5.25rem] animate-pulse bg-raised/40 sm:h-[5.75rem]" />;
  if (!j) return null;
  const p = progressOf(j, visited);
  if (p.next < 0) return null;
  const stop = j.stops[p.next];
  return (
    <motion.div {...fadeUp}>
      <Link to={withJourney(stop.href, j.slug, p.next + 1)} className="card group flex h-full items-center gap-4 p-4 transition hover:border-accent/60 sm:p-5"
        aria-label={`Continue the journey ${j.title} at stop ${p.next + 1} of ${p.total}: ${stop.title}`}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Route aria-hidden className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-accent">Your journey · stop {nf(p.next + 1)} of {nf(p.total)}</span>
          <span className="mt-0.5 block truncate font-display text-lg text-ink">{j.title}</span>
          <span className="block truncate text-sm text-muted">Next: {stop.title}</span>
        </span>
        <ArrowRight aria-hidden className="size-5 shrink-0 text-faint transition group-hover:translate-x-1 group-hover:text-accent" />
      </Link>
    </motion.div>
  );
}

/** For a reader with nothing read yet: three guided journeys that suit a first visit. Their addresses follow the
 *  journeys' own rules (scripturePlanSlug; the New York period has a fixed address), from figures the manifest gives. */
function StartHere({ manifest }: { manifest: T.Manifest | undefined }) {
  const bg = manifest?.verseBooks.find((b) => b.book === "BG"), iso = manifest?.verseBooks.find((b) => b.book === "ISO");
  const isoDays = iso ? Math.min(7, iso.verses) : 0;
  const paths: { href: string; title: string; sub: string }[] = [
    ...(bg ? [{ href: to.journey(scripturePlanSlug("BG", bg.divisions)!), title: `Bhagavad-gītā in ${nf(bg.divisions)} days`, sub: "One chapter a day: the verses with their translations and purports, in order." }] : []),
    ...(iso ? [{ href: to.journey(scripturePlanSlug("ISO", iso.verses)!), title: isoDays === 7 ? "Śrī Īśopaniṣad in a week" : `Śrī Īśopaniṣad in ${isoDays} days`, sub: `Its ${nf(iso.verses)} texts with their purports, a few each day.` }] : []),
    { href: to.journey("first-year-in-new-york"), title: "The first New York period", sub: "Śrīla Prabhupāda’s talks and letters from New York, September 1965 to January 1967, in date order." },
  ];
  return (
    <motion.section {...fadeUp} aria-labelledby="start-here" className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Start here</div>
          <h2 id="start-here" className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">Three guided journeys to begin with</h2>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 text-sm">
          <Link to={to.journeys()} className="inline-flex items-center gap-1 text-muted hover:text-accent max-sm:min-h-11">All journeys <ArrowRight aria-hidden className="size-4" /></Link>
          <Link to={to.about()} className="inline-flex items-center gap-1 text-muted hover:text-accent max-sm:min-h-11">How the library is organised <ArrowRight aria-hidden className="size-4" /></Link>
        </div>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-muted">A journey is a reading path, stop by stop; your place in it is kept in this browser, and the home page then offers the next stop.</p>
      <ol className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {paths.map((x) => (
          <li key={x.href}>
            <Link to={x.href} className="group flex h-full items-start gap-3 rounded-xl border border-line bg-raised/40 p-4 transition hover:border-accent/60">
              <Route aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />
              <span className="min-w-0">
                <span className="block font-display text-lg font-semibold leading-snug text-ink group-hover:text-accent">{x.title}</span>
                <span className="mt-1 block text-sm text-muted">{x.sub}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </motion.section>
  );
}
