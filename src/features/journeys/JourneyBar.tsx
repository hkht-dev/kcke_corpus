/** Mounted once in the layout: a slim sticky bar shown while the reader is following a guided journey
    (the URL carries ?journey=<slug>&stop=<n>): position, progress, previous / next stop, mark as read, close.

    The page decides where the reader is, not the address: the bar shows a stop only on the page that IS that stop.
    · the page is a stop of the journey → the bar of that stop; a missing or wrong ?stop= is put right in the address;
    · the page is not a stop, the address names one → a short bar that leads back to it and marks nothing;
    · otherwise no bar.
    Moving on ("Next", "Previous", "Itinerary") never marks a stop as read. A stop is marked by the mark button, by its
    tick in the itinerary, or by staying on it for 20 seconds. */
import { useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { nf, samePath, withJourney } from "./definitions";
import { progressOf, useProgress, useVisited } from "./progress";
import { useJourneys } from "./useJourneys";

/** A stop counts as visited once the reader has stayed on it this long (while the tab is visible). */
const DWELL_MS = 20_000;
/** The bar is on every page that carries ?journey=, so it moves with CSS alone (no animation library in the frame). */
const lessMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function JourneyBar() {
  const [sp] = useSearchParams();
  const slug = sp.get("journey");
  if (!slug) return null;
  const n = Number.parseInt(sp.get("stop") ?? "", 10);
  return <Bar slug={slug} n={Number.isFinite(n) ? n : null} />;
}

function Bar({ slug, n }: { slug: string; n: number | null }) {
  const { bySlug, pending } = useJourneys();
  const loc = useLocation(); const nav = useNavigate(); const reduce = lessMotion();
  const visited = useVisited(slug);
  const mark = useProgress((s) => s.mark);
  const j = bySlug.get(slug);

  // The stop this page is: the one ?stop=n names when the page is that stop, otherwise the page's own place on the
  // path (a re-sync moved the stops, or the number is missing or wrong). -1: the page is not a stop of this journey.
  const idx = useMemo(() => {
    if (!j?.stops.length) return -1;
    if (n != null && n >= 1 && n <= j.stops.length && samePath(j.stops[n - 1].href, loc.pathname)) return n - 1;
    return j.stops.findIndex((s) => samePath(s.href, loc.pathname));
  }, [j, n, loc.pathname]);
  const cur = j && idx >= 0 ? j.stops[idx] : undefined;
  const isVisited = !!cur && visited.has(cur.id);
  const curId = cur?.id;

  // Keep the address true: a link that is shared or reloaded must name the stop the page is.
  useEffect(() => {
    if (idx < 0 || n === idx + 1) return;
    const p = new URLSearchParams(loc.search); p.set("stop", String(idx + 1));
    nav({ pathname: loc.pathname, search: `?${p.toString()}`, hash: loc.hash }, { replace: true, preventScrollReset: true });
  }, [idx, n, loc.pathname, loc.search, loc.hash, nav]);

  useEffect(() => {
    if (!curId || isVisited) return;
    let left = DWELL_MS; let since = 0; let timer = 0;
    const start = () => { if (document.visibilityState !== "visible" || since) return; since = Date.now(); timer = window.setTimeout(() => mark(slug, curId), left); };
    const pause = () => { if (!since) return; window.clearTimeout(timer); left = Math.max(0, left - (Date.now() - since)); since = 0; };
    const onVisibility = () => (document.visibilityState === "visible" ? start() : pause());
    start(); document.addEventListener("visibilitychange", onVisibility);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [slug, curId, isVisited, mark]);

  const prog = useMemo(() => (j ? progressOf(j, visited) : null), [j, visited]);

  const close = () => {
    const p = new URLSearchParams(loc.search); p.delete("journey"); p.delete("stop");
    const qs = p.toString();
    nav({ pathname: loc.pathname, search: qs ? `?${qs}` : "", hash: loc.hash }, { replace: true, preventScrollReset: true });
  };

  const shell = "fixed inset-x-0 bottom-0 z-[25] border-t border-line bg-surface/95 shadow-[0_-10px_30px_-18px_rgb(0_0_0/0.45)] backdrop-blur-md lg:pb-[env(safe-area-inset-bottom)] transition-[opacity,translate] duration-300 ease-[var(--ease)] starting:translate-y-4 starting:opacity-0 print:hidden";
  if (pending) {
    return (
      <div role="status" className={shell}>
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-4 text-sm text-muted sm:px-6"><Loader2 aria-hidden className="size-4 animate-spin" />Loading the journey…</div>
      </div>
    );
  }
  if (!j || !prog) return null;

  const total = j.stops.length; const home = to.journey(j.slug);
  const iconBtn = "grid size-10 max-sm:size-11 shrink-0 place-items-center rounded-full border border-line bg-bg text-muted transition-colors hover:border-accent/50 hover:text-ink focus-visible:border-accent focus-visible:text-ink";
  const titleLink = "group min-w-0 flex-1 rounded-lg px-1.5 py-1 focus-visible:bg-raised";
  const closeBtn = (
    <button type="button" onClick={close} aria-label="Leave the journey" title="Leave the journey (progress is kept)"
      className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-raised hover:text-ink focus-visible:bg-raised focus-visible:text-ink max-sm:size-11"><X className="size-4" /></button>
  );

  if (!cur) {
    // The address names this journey, but the page is not one of its stops: say so, lead back, mark nothing.
    if (n == null) return null;
    const back = Math.min(Math.max(n, 1), total); const stop = j.stops[back - 1];
    return (
      <>
        <div aria-hidden className="h-16 print:hidden" />
        <nav aria-label={`Guided journey: ${j.title}`} className={shell}>
          <div className="mx-auto flex h-[59px] max-w-[1400px] items-center gap-1.5 px-2 sm:gap-2.5 sm:px-6">
            <Link to={home} title="Open the itinerary" className={titleLink}>
              <span className="label block truncate"><span className="sm:hidden">Not a stop of</span><span className="max-sm:hidden">This page is not a stop on the journey</span></span>
              <span className="block truncate font-display text-[15px] font-semibold leading-tight text-ink group-hover:text-accent sm:text-base">{j.title}</span>
            </Link>
            <Link to={withJourney(stop.href, j.slug, back)} title={`Stop ${nf(back)} of ${nf(total)}: ${stop.title}`} className="btn btn-primary shrink-0 gap-1 pl-2 pr-3.5 max-sm:h-11">
              <ChevronLeft aria-hidden className="size-5" />{n === back ? "Back to" : "Go to"} stop {nf(back)}</Link>
            {closeBtn}
          </div>
        </nav>
      </>
    );
  }

  const prev = idx > 0 ? withJourney(j.stops[idx - 1].href, j.slug, idx) : null;
  const next = idx < total - 1 ? withJourney(j.stops[idx + 1].href, j.slug, idx + 2) : null;
  const markNow = () => mark(j.slug, cur.id);

  return (
    <>
      <div aria-hidden className="h-16 print:hidden" />
      <nav aria-label={`Guided journey: ${j.title}`} className={shell}>
        <div role="progressbar" aria-label="Stops visited on this journey" aria-valuemin={0} aria-valuemax={total} aria-valuenow={prog.done} className="h-[3px] bg-line">
          <div className="h-full rounded-r-full bg-accent transition-[width] duration-500" style={{ width: `${prog.ratio * 100}%` }} />
        </div>
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-1.5 px-2 sm:gap-2.5 sm:px-6">
          {prev
            ? <Link to={prev} aria-label="Previous stop" title={`Previous stop: ${j.stops[idx - 1].title}`} className={iconBtn}><ChevronLeft className="size-5" /></Link>
            : <span aria-hidden className={cn(iconBtn, "opacity-35")}><ChevronLeft className="size-5" /></span>}

          <Link to={home} title="Open the itinerary" className={titleLink}>
            <span className="label block truncate">
              <span className="tabular-nums">Stop {nf(idx + 1)} of {nf(total)}</span>
              <span className="hidden font-normal normal-case tracking-normal sm:inline"> · {cur.title}</span>
            </span>
            <span className="block truncate font-display text-[15px] font-semibold leading-tight text-ink group-hover:text-accent sm:text-base">{j.title}</span>
          </Link>

          <button type="button" onClick={() => { markNow(); nav(next ?? home); }}
            aria-label={next ? "Mark as read and continue to the next stop" : "Mark as read and finish the journey"}
            title={isVisited ? `Marked as read. ${next ? "Go to the next stop" : "Back to the itinerary"}` : `Mark this stop as read and ${next ? "go to the next" : "finish"}. A stop also counts as read after 20 seconds on its page.`}
            className={cn("relative flex h-10 shrink-0 items-center gap-2 rounded-full border px-2.5 max-sm:h-11 text-sm font-medium transition-colors md:pl-2.5 md:pr-4",
              isVisited ? "border-accent/50 bg-accent-soft text-ink" : "border-line bg-bg text-muted hover:border-accent/50 hover:text-ink")}>
            <span className="relative grid size-5 place-items-center">
              <svg viewBox="0 0 20 20" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="10" cy="10" r="8.5" fill={isVisited ? "var(--accent)" : "none"} stroke="var(--line)" strokeWidth="1.6" />
                {!isVisited && !reduce && (
                  // the ring fills while the reader stays: a CSS transition from an empty to a full stroke
                  <circle key={cur.id} cx="10" cy="10" r="8.5" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round"
                    pathLength={1} strokeDasharray="1" className="transition-[stroke-dashoffset] ease-linear [stroke-dashoffset:0] starting:[stroke-dashoffset:1]"
                    style={{ transitionDuration: `${DWELL_MS}ms` }} />
                )}
              </svg>
              <Check className={cn("relative size-3", isVisited ? "text-accent-ink" : "text-faint")} strokeWidth={3} />
            </span>
            <span className="hidden md:inline">{next ? "Mark as read & continue" : "Mark as read & finish"}</span>
          </button>

          {/* moving on does not mark: only the button before this one, the tick in the itinerary and 20 seconds on the page do */}
          {next
            ? <Link to={next} title={`Next stop: ${j.stops[idx + 1].title}${isVisited ? "" : " (this stop is not marked as read)"}`}
                className="btn btn-primary shrink-0 gap-1 pl-3.5 pr-2 max-sm:h-11">
                Next<span className="sr-only"> stop</span><ChevronRight className="size-5" /></Link>
            : <Link to={home} title={`Back to the itinerary${isVisited ? "" : " (this stop is not marked as read)"}`}
                className="btn btn-primary shrink-0 px-3.5 max-sm:h-11">Itinerary</Link>}

          {closeBtn}
        </div>
      </nav>
    </>
  );
}
