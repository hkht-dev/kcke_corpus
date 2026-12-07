import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, CalendarDays, FileAudio, FileCheck2, MapPin, Search } from "lucide-react";
import { Sheet, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { KgNotice } from "@/features/kg/KgNotice";
import { ConstellationLink } from "@/features/letters/parts";
import { catLabel, to } from "@/lib/refs";
import { s4To } from "@/lib/stage4";
import { talkKindColor } from "./lib";
import { QUESTIONS_ANCHOR, useTalkQuestions } from "./TalkQuestions";

/* =====================================================================================
   "More about this talk" (review findings A13-09, A13-23). On a phone everything that ties a talk to the rest of the
   library — its questions, its voices, the verses it cites, the knowledge layer, the same day, the talks before and
   after, "Close in meaning" — lies under the whole transcript, and Save, the day and the place stand only at the top.
   One button in the sticky bar (and in the segment rail on a wide screen) opens this sheet from anywhere in the talk:
   Save and Find, when and where the talk was given, and one step to each of those blocks.
   ===================================================================================== */

/** A block of the talk page the sheet can bring into view. Listed only when it is on the page at the moment. */
export interface TalkBlock { anchor: string; label: string; count?: number; ai?: boolean }

export function TalkMoreSheet({ open, onClose, id, twinId, title, hasQuestions, d, dateLabel, dateHref, loc, place, cat, recording, blocks, onFind }: {
  open: boolean; onClose: () => void;
  id: string; twinId?: string; title: string; hasQuestions: boolean;
  d: string | null; dateLabel: string; dateHref: string | null; loc: string | null; place: string | null; cat: string;
  recording: string | null; blocks: TalkBlock[]; onFind: () => void;
}) {
  // opening the sheet is reason enough to read the questions: their number stands beside their entry
  const qs = useTalkQuestions([id, twinId], open && hasQuestions);
  // which blocks are on the page now (a panel with nothing to show takes no room and is left out)
  const present = useMemo(() => {
    if (!open || typeof document === "undefined") return [];
    return blocks.filter((b) => {
      if (b.anchor === QUESTIONS_ANCHOR && qs.ready && qs.rows.length === 0) return false;
      const el = document.getElementById(b.anchor);
      return !!el && el.getBoundingClientRect().height > 0;
    });
  }, [open, blocks, qs.ready, qs.rows.length]);
  const side = typeof window !== "undefined" && window.matchMedia?.("(min-width: 640px)").matches ? "right" : "bottom";

  /** Close the sheet, then bring the block to the top of the screen and give it the focus (the reader goes on from there). */
  const go = (anchor: string) => {
    onClose();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.getElementById(anchor);
      if (!el) return;
      el.scrollIntoView({ behavior: "instant", block: "start" });
      el.focus({ preventScroll: true });
    }));
  };
  const find = () => { onClose(); requestAnimationFrame(() => onFind()); };
  const row = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-raised";

  return (
    <Sheet open={open} onClose={onClose} side={side} title="About this talk" description={title} className={side === "right" ? "sm:w-[min(92vw,24rem)]" : undefined}>
      <div className="space-y-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] font-sans">
        <div className="flex flex-wrap items-center gap-2">
          <BookmarkButton kind="lecture" id={id} title={title} href={to.lecture(id)} />
          <button type="button" onClick={find} className="btn btn-sm max-sm:h-11"><Search className="size-3.5" aria-hidden />Find in this talk</button>
        </div>

        <section aria-labelledby="talk-more-when">
          <h3 id="talk-more-when" className="label mb-1">When and where</h3>
          <ul className="-mx-3">
            <li>
              {dateHref
                ? <Link to={dateHref} onClick={onClose} className={row}><CalendarDays className="size-4 shrink-0 text-muted" aria-hidden /><span className="min-w-0 flex-1">{dateLabel}</span><span className="text-xs text-muted">{d ? "Everything from this day" : "Talks of that year"}</span></Link>
                : <span className={row}><CalendarDays className="size-4 shrink-0 text-muted" aria-hidden />{dateLabel}</span>}
            </li>
            {loc && (
              <li>
                {place
                  ? <Link to={to.place(place)} onClick={onClose} className={row}><MapPin className="size-4 shrink-0 text-muted" aria-hidden /><span className="min-w-0 flex-1">{loc}</span><span className="text-xs text-muted">Everything from this place</span></Link>
                  : <span className={row}><MapPin className="size-4 shrink-0 text-muted" aria-hidden />{loc}</span>}
              </li>
            )}
            {cat && (
              <li>
                <Link to={`${to.lectures()}?cat=${encodeURIComponent(cat)}`} onClick={onClose} className={row}>
                  <span className="grid size-4 shrink-0 place-items-center" aria-hidden><span className="size-2 rounded-full" style={{ background: talkKindColor(cat) }} /></span>
                  <span className="min-w-0 flex-1">{catLabel(cat)}</span><span className="text-xs text-muted">All of this kind</span>
                </Link>
              </li>
            )}
            {recording && (
              <li className="flex items-start gap-3 px-3 py-2 text-sm text-ink">
                <FileAudio className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <span className="min-w-0">Recording in the archive: <span className="[overflow-wrap:anywhere]">{recording}</span><span className="block text-xs text-muted">The sound itself is not on this site.</span></span>
              </li>
            )}
          </ul>
        </section>

        {present.length > 0 && (
          <section aria-labelledby="talk-more-page">
            <h3 id="talk-more-page" className="label mb-1">Further on this page</h3>
            <ul className="-mx-3">
              {present.map((b) => {
                const n = b.anchor === QUESTIONS_ANCHOR ? (qs.ready ? qs.rows.length : undefined) : b.count;
                return (
                  <li key={b.anchor}>
                    <button type="button" onClick={() => go(b.anchor)} className={row}>
                      <span className="min-w-0 flex-1">{b.label}</span>
                      {b.ai && <KgNotice compact className="!px-2 !py-0.5" />}
                      {n != null && n > 0 && <span className="text-xs tabular-nums text-muted">{nf(n)}</span>}
                      <ArrowDown className="size-4 shrink-0 text-faint" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="flex flex-col items-start gap-1">
        <ConstellationLink kind="talk" id={id} className="px-0" />
        {/* the knowledge-file line stands at the very end of a talk on a phone; one step to it from here (A6a-24, pipeline) */}
        <Link to={s4To.item("l", id)} onClick={onClose} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent max-sm:min-h-11">
          <FileCheck2 className="size-4 shrink-0" aria-hidden />Knowledge file and status
        </Link>
        </div>
      </div>
    </Sheet>
  );
}
