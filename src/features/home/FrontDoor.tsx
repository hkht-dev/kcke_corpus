/* The top of the home page answers two questions (finding A9a-33): "where was I?" for a reader who has been here before —
   the text last read, and the next stop of the guided journey last walked — and "where do I begin?" for a reader who
   has not: three guided journeys to start with, and where the library is described. Everything is read from this
   browser (localStorage "vani-last", the journeys' progress "vani-journeys"); nothing is sent anywhere. */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Route, Sparkles, Timer } from "lucide-react";
import { fmtDate, to } from "@/lib/refs";
import { useChangelog } from "@/lib/data";
import { useChangelogStage4 } from "@/features/provenance/figures";
import type * as T from "@/lib/types";
import { nf } from "@/components/ui";
import { scripturePlanSlug, withJourney } from "@/features/journeys/definitions";
import { progressOf, useProgress, useVisited } from "@/features/journeys/progress";
import { useJourneys } from "@/features/journeys/useJourneys";
import { kindMeta, useTime, useTodayKey, type ItemTime } from "@/features/me/store";
import { Reveal } from "./reveal";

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

/** The kinds of reading the returning reader's row continues, each at the text of that kind read last (A9a-33). */
const KIND_ROW: { group: string; label: string }[] = [
  { group: "verses", label: "Scripture" }, { group: "books", label: "Book" }, { group: "talks", label: "Talk" },
  { group: "letters", label: "Letter" }, { group: "songs", label: "Song" },
];
const samePath = (h: string | undefined): h is string => !!h && h.startsWith("/") && !h.startsWith("//");
const pathOf = (h: string) => h.split(/[?#]/)[0];
/** The last text of each kind with counted reading time (the reading record of this browser, useTime().items), leaving out
 *  the one "Continue reading" already offers. A scripture chapter page counts with the verses. */
function lastOfEachKind(items: Record<string, ItemTime>, skip: string | undefined) {
  const best = new Map<string, { href: string; title: string; last: number }>();
  for (const [href, it] of Object.entries(items)) {
    if (!samePath(href) || pathOf(href) === skip || !it.title) continue;
    const g = kindMeta(it.kind, href).group;
    const group = g === "chapters" ? "verses" : g;
    const prev = best.get(group);
    if (!prev || it.last > prev.last) best.set(group, { href: samePath(it.resume) ? it.resume : href, title: it.title.split(" — ")[0], last: it.last });
  }
  return KIND_ROW.flatMap((k) => { const b = best.get(k.group); return b ? [{ ...k, ...b }] : []; });
}

export function FrontDoor({ manifest }: { manifest: T.Manifest | undefined }) {
  const [last] = useState(readLast);
  const journey = useLastJourney();
  const items = useTime((s) => s.items);
  const days = useTime((s) => s.days);
  const goal = useTime((s) => s.goalMinutes);
  const todayKey = useTodayKey();
  const kinds = useMemo(() => lastOfEachKind(items, last ? pathOf(last.href) : undefined), [items, last]);
  if (!last && !journey) return <StartHere manifest={manifest} />;
  const counted = Object.values(days).some((d) => (d?.total ?? 0) > 0);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] [&>*:only-child]:md:col-span-2">
        {last && <ContinueReading last={last} />}
        {journey && <NextStop slug={journey} />}
        {counted && <TodayGoal seconds={days[todayKey]?.total ?? 0} goal={goal} />}
      </div>
      <NewSince days={days} />
      {kinds.length > 0 && (
        <nav aria-label="Continue each kind of reading" className="flex flex-wrap items-baseline gap-x-1 gap-y-1 text-sm">
          <span className="label mr-2">Also continue</span>
          {kinds.map((k, i) => (
            <span key={k.group} className="inline-flex min-w-0 max-w-full items-baseline">
              {i > 0 && <span aria-hidden className="mr-1 text-faint">·</span>}
              <Link to={k.href} className="min-w-0 rounded px-1 text-muted [overflow-wrap:anywhere] hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">
                <span className="mr-1 shrink-0 text-faint">{k.label}:</span><span className="min-w-0">{k.title}</span>
              </Link>
            </span>
          ))}
        </nav>
      )}
    </div>
  );
}

/* What is new since the last visit (A9a-33). No new key is kept for it: the mark is the sync the reader last saw on
   What's new ("vani-whats-new-seen", written by that page), or, before the first look there, the first day of the
   reading record of this browser. The syncs of both mirrors recorded after it (index/changelog.json,
   changelog_stage4.json) are summed in one line that leads to What's new — which moves the mark, so the line goes. */
const SEEN_KEY = "vani-whats-new-seen";
const msOf = (iso: string | null | undefined) => { const t = iso ? Date.parse(iso) : NaN; return Number.isNaN(t) ? null : t; };
function NewSince({ days }: { days: Record<string, unknown> }) {
  const [seen] = useState<number | null>(() => { try { return msOf(localStorage.getItem(SEEN_KEY)); } catch { return null; } });
  const first = useMemo(() => { const k = Object.keys(days).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()[0]; return k ? msOf(`${k}T00:00:00Z`) : null; }, [days]);
  const mark = seen ?? first;
  const texts = useChangelog().data, kg = useChangelogStage4().data;
  if (mark == null || (!texts && !kg)) return null;
  const after = (log: { syncedAt: string; added: number; changed: number; removed: number }[] | null | undefined) =>
    (log ?? []).filter((e) => (msOf(e.syncedAt) ?? 0) > mark);
  const t = after(texts), k = after(kg);
  if (!t.length && !k.length) return null;
  const sum = (es: typeof t, f: "added" | "changed" | "removed") => es.reduce((n, e) => n + (Number(e[f]) || 0), 0);
  const parts = (es: typeof t, noun: string) => {
    const bits = ([["added", sum(es, "added")], ["changed", sum(es, "changed")], ["removed", sum(es, "removed")]] as const).filter(([, n]) => n > 0).map(([w, n]) => `${nf(n)} ${w}`);
    return bits.length ? `${noun}: ${bits.join(", ")}` : null;
  };
  const newest = [...t, ...k].map((e) => e.syncedAt).sort().pop()!;
  const said = [parts(t, "texts"), parts(k, "knowledge files (AI-extracted, pending review)")].filter(Boolean).join(" · ");
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted">
      <Sparkles aria-hidden className="size-4 shrink-0 self-center text-faint" />
      <span className="label">New since {seen != null ? "you last looked" : "you began reading here"}</span>
      <span>{said || "the source was synced again"} (last on {fmtDate(newest.slice(0, 10))})</span>
      <Link to={to.whatsNew()} className="inline-flex items-center gap-1 text-accent underline-offset-2 hover:underline max-sm:min-h-11">What’s new <ArrowRight aria-hidden className="size-3.5" /></Link>
    </p>
  );
}

/** Today's reading against the reader's daily goal (both kept in this browser; the goal is set on My Atlas). Whole minutes
 *  read, as My Atlas counts them. */
function TodayGoal({ seconds, goal }: { seconds: number; goal: number }) {
  const done = Math.floor(seconds / 60);
  const pct = goal > 0 ? Math.min(100, (done / goal) * 100) : 0;
  const met = goal > 0 && done >= goal;
  return (
    <Reveal>
      <Link to={to.me()} className="card group flex h-full items-center gap-4 p-4 transition hover:border-accent/60 sm:p-5"
        aria-label={`Today: ${nf(done)} of ${nf(goal)} minutes read${met ? ", the daily goal is reached" : ""}. Open My Atlas`}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised text-muted"><Timer aria-hidden className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="label block">Today’s reading</span>
          <span className="mt-0.5 block font-display text-lg text-ink"><span className="tabular-nums">{nf(done)}</span> of <span className="tabular-nums">{nf(goal)}</span> minutes{met ? " — goal reached" : ""}</span>
          <span aria-hidden className="mt-2 block h-1.5 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></span>
        </span>
        <ArrowRight aria-hidden className="size-5 shrink-0 text-faint transition group-hover:translate-x-1 group-hover:text-accent" />
      </Link>
    </Reveal>
  );
}

function ContinueReading({ last }: { last: Last }) {
  return (
    <Reveal>
      <Link to={last.href} className="card group flex h-full items-center gap-4 p-4 transition hover:border-accent/60 sm:p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised text-muted"><BookOpen aria-hidden className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="label block">Continue reading</span>
          <span className="mt-0.5 block truncate font-display text-lg text-ink">{last.title}</span>
        </span>
        <ArrowRight aria-hidden className="size-5 shrink-0 text-faint transition group-hover:translate-x-1 group-hover:text-accent" />
      </Link>
    </Reveal>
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
    <Reveal>
      <Link to={withJourney(stop.href, j.slug, p.next + 1)} className="card group flex h-full items-center gap-4 p-4 transition hover:border-accent/60 sm:p-5"
        aria-label={`Continue the journey ${j.title} at stop ${p.next + 1} of ${p.total}: ${stop.title}`}>
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised text-muted"><Route aria-hidden className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="label block">Your journey · stop {nf(p.next + 1)} of {nf(p.total)}</span>
          <span className="mt-0.5 block truncate font-display text-lg text-ink">{j.title}</span>
          <span className="block truncate text-sm text-muted">Next: {stop.title}</span>
        </span>
        <ArrowRight aria-hidden className="size-5 shrink-0 text-faint transition group-hover:translate-x-1 group-hover:text-accent" />
      </Link>
    </Reveal>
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
    <Reveal as="section" aria-labelledby="start-here" className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <div className="eyebrow">Start here</div>
          <h2 id="start-here" className="mt-1 h-section">Three guided journeys to begin with</h2>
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
              <Route aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
              <span className="min-w-0">
                <span className="block h-card group-hover:text-accent">{x.title}</span>
                <span className="mt-1 block text-sm text-muted">{x.sub}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Reveal>
  );
}
