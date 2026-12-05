/** Mounted once in the layout: a slim sticky bar shown while the reader is following a guided journey
    (the URL carries ?journey=<slug>&stop=<n>): position, progress, previous / next stop, mark as read, close. */
import { useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { nf, samePath, withJourney } from "./definitions";
import { progressOf, useProgress, useVisited } from "./progress";
import { useJourneys } from "./useJourneys";

/** A stop counts as visited once the reader has stayed on it this long (while the tab is visible). */
const DWELL_MS = 20_000;

export function JourneyBar() {
  const [sp] = useSearchParams();
  const slug = sp.get("journey"); const n = Number.parseInt(sp.get("stop") ?? "", 10);
  if (!slug || !Number.isFinite(n)) return null;
  return <Bar slug={slug} n={n} />;
}

function Bar({ slug, n }: { slug: string; n: number }) {
  const { bySlug, pending } = useJourneys();
  const loc = useLocation(); const nav = useNavigate(); const reduce = useReducedMotion();
  const visited = useVisited(slug);
  const mark = useProgress((s) => s.mark);
  const j = bySlug.get(slug);

  // The position comes from ?stop=n; if a re-sync moved the stops, the page being read wins.
  const idx = useMemo(() => {
    if (!j?.stops.length) return -1;
    const byN = Math.min(Math.max(n, 1), j.stops.length) - 1;
    if (samePath(j.stops[byN].href, loc.pathname)) return byN;
    const found = j.stops.findIndex((s) => samePath(s.href, loc.pathname));
    return found >= 0 ? found : byN;
  }, [j, n, loc.pathname]);
  const cur = j && idx >= 0 ? j.stops[idx] : undefined;
  const onStop = !!cur && samePath(cur.href, loc.pathname);
  const isVisited = !!cur && visited.has(cur.id);
  const curId = cur?.id;

  useEffect(() => {
    if (!curId || !onStop || isVisited) return;
    let left = DWELL_MS; let since = 0; let timer = 0;
    const start = () => { if (document.visibilityState !== "visible" || since) return; since = Date.now(); timer = window.setTimeout(() => mark(slug, curId), left); };
    const pause = () => { if (!since) return; window.clearTimeout(timer); left = Math.max(0, left - (Date.now() - since)); since = 0; };
    const onVisibility = () => (document.visibilityState === "visible" ? start() : pause());
    start(); document.addEventListener("visibilitychange", onVisibility);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [slug, curId, onStop, isVisited, mark]);

  const prog = useMemo(() => (j ? progressOf(j, visited) : null), [j, visited]);

  const close = () => {
    const p = new URLSearchParams(loc.search); p.delete("journey"); p.delete("stop");
    const qs = p.toString();
    nav({ pathname: loc.pathname, search: qs ? `?${qs}` : "", hash: loc.hash }, { replace: true, preventScrollReset: true });
  };

  const shell = "fixed inset-x-0 bottom-0 z-[25] border-t border-line bg-surface/95 shadow-[0_-10px_30px_-18px_rgb(0_0_0/0.45)] backdrop-blur-md lg:pb-[env(safe-area-inset-bottom)] print:hidden";
  if (pending) {
    return (
      <div role="status" className={shell}>
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-2 px-4 text-sm text-muted sm:px-6"><Loader2 aria-hidden className="size-4 animate-spin" />Loading the journey…</div>
      </div>
    );
  }
  if (!j || !cur || !prog) return null;

  const total = j.stops.length; const home = to.journey(j.slug);
  const prev = idx > 0 ? withJourney(j.stops[idx - 1].href, j.slug, idx) : null;
  const next = idx < total - 1 ? withJourney(j.stops[idx + 1].href, j.slug, idx + 2) : null;
  const markNow = () => mark(j.slug, cur.id);
  const iconBtn = "grid size-10 shrink-0 place-items-center rounded-full border border-line bg-bg text-muted outline-none transition-colors hover:border-accent/50 hover:text-ink focus-visible:border-accent focus-visible:text-ink";

  return (
    <>
      <div aria-hidden className="h-16 print:hidden" />
      <motion.nav aria-label={`Guided journey: ${j.title}`} className={shell}
        initial={reduce ? false : { y: 72, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 420, damping: 38 }}>
        <div role="progressbar" aria-label="Stops visited on this journey" aria-valuemin={0} aria-valuemax={total} aria-valuenow={prog.done} className="h-[3px] bg-line">
          <div className="h-full rounded-r-full bg-accent transition-[width] duration-500" style={{ width: `${prog.ratio * 100}%` }} />
        </div>
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-1.5 px-2 sm:gap-2.5 sm:px-6">
          {prev
            ? <Link to={prev} aria-label="Previous stop" title={`Previous stop: ${j.stops[idx - 1].title}`} className={iconBtn}><ChevronLeft className="size-5" /></Link>
            : <span aria-hidden className={cn(iconBtn, "opacity-35")}><ChevronLeft className="size-5" /></span>}

          <Link to={home} title="Open the itinerary" className="group min-w-0 flex-1 rounded-lg px-1.5 py-1 outline-none focus-visible:bg-raised">
            <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-faint">
              <span className="tabular-nums">Stop {nf(idx + 1)} of {nf(total)}</span>
              <span className="hidden font-normal normal-case tracking-normal sm:inline"> · {cur.title}</span>
            </span>
            <span className="block truncate font-display text-[15px] font-semibold leading-tight text-ink group-hover:text-accent sm:text-base">{j.title}</span>
          </Link>

          <button type="button" onClick={() => { markNow(); nav(next ?? home); }}
            aria-label={next ? "Mark as read and continue to the next stop" : "Mark as read and finish the journey"}
            title={isVisited ? "Read" : "Counts as read after 20 seconds on the page"}
            className={cn("relative flex h-10 shrink-0 items-center gap-2 rounded-full border px-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 md:pl-2.5 md:pr-4",
              isVisited ? "border-accent/50 bg-accent-soft text-ink" : "border-line bg-bg text-muted hover:border-accent/50 hover:text-ink")}>
            <span className="relative grid size-5 place-items-center">
              <svg viewBox="0 0 20 20" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="10" cy="10" r="8.5" fill={isVisited ? "var(--accent)" : "none"} stroke="var(--line)" strokeWidth="1.6" />
                {!isVisited && onStop && !reduce && (
                  <motion.circle key={cur.id} cx="10" cy="10" r="8.5" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round"
                    initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: DWELL_MS / 1000, ease: "linear" }} />
                )}
              </svg>
              <Check className={cn("relative size-3", isVisited ? "text-accent-ink" : "text-faint")} strokeWidth={3} />
            </span>
            <span className="hidden md:inline">{next ? "Mark as read & continue" : "Mark as read & finish"}</span>
          </button>

          {next
            ? <Link to={next} onClick={markNow} title={`Next stop: ${j.stops[idx + 1].title}`}
                className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-accent pl-3.5 pr-2 text-sm font-semibold text-accent-ink outline-none transition-transform hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface">
                Next<span className="sr-only"> stop</span><ChevronRight className="size-5" /></Link>
            : <Link to={home} onClick={markNow} title="Back to the itinerary"
                className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-accent px-3.5 text-sm font-semibold text-accent-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface">Finish</Link>}

          <button type="button" onClick={close} aria-label="Leave the journey" title="Leave the journey (progress is kept)"
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted outline-none transition-colors hover:bg-raised hover:text-ink focus-visible:bg-raised focus-visible:text-ink"><X className="size-4" /></button>
        </div>
      </motion.nav>
    </>
  );
}
