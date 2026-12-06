import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { getJSON, indexUrl } from "@/lib/data";
import { kgTo } from "@/lib/kg";
import { to } from "@/lib/refs";
import type { QaItem } from "@/lib/types";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { RailCard } from "@/features/letters/parts";
import { KgNotice } from "@/features/kg/KgNotice";
import { askerLabel, segAnchor } from "./lib";
import { questionsOfTalk, yearOfTalkId } from "./questions";

/* =====================================================================================
   "Questions asked in this talk" on the talk page (review findings A2a-22, A10b-08): the questions of the Q&A index
   that belong to this talk, in the order they were asked, each a step to its segment, and the way to the Q&A page
   with only this talk's questions (/qa?talk=<id>) and to the Question atlas with them (/knowledge/asked?talk=<id>, under
   the id the knowledge layer files the recording by). The questions come from the Q&A index's year file of the talk —
   the same file, and the same cache entry, as on the Q&A page. The file is read when the card comes near the window,
   or at once when `eager` is set (the side column stands beside the text, or the reader asked for the list).
   ===================================================================================== */

/** True once the element has come within `margin` of the window, or once `force` is set (and stays true). */
export function useNear(ref: RefObject<Element | null>, margin: string, force = false): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    if (force) { setNear(true); return; }
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: `${margin} 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, force, near]);
  return near;
}

/** The questions of one talk (and of the other file the archive keeps of the same recording). `enabled`: read the file. */
export function useTalkQuestions(ids: readonly (string | null | undefined)[], enabled: boolean) {
  const year = yearOfTalkId(ids.find(Boolean) ?? "");
  const file = `qa/${year}.json`;
  const q = useQuery({
    queryKey: ["index", file], queryFn: () => getJSON<QaItem[]>(indexUrl(file)),
    enabled: enabled && !!year, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1,
  });
  const key = ids.join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => questionsOfTalk(q.data, ids), [q.data, key]);
  return { rows, ready: q.isSuccess, failed: q.isError, retry: () => void q.refetch() };
}

const FIRST = 6;
const MOST = 60;
/** The id of the card on the page: the "More about this talk" sheet jumps to it. */
export const QUESTIONS_ANCHOR = "talk-questions";

/** The card in the talk's side column. Renders nothing once it is known that the index has no question of this talk.
    `atlasId`: the id the Question atlas files the talk under — of two files of one recording, the first (`dupOf`). */
export function TalkQuestionsCard({ id, twinId, atlasId, eager, onJump, className }: {
  id: string; twinId?: string; atlasId?: string; eager: boolean; onJump: (seg: number) => void; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNear(box, "1200px", eager);
  const { rows, ready, failed, retry } = useTalkQuestions([id, twinId], near);
  const [all, setAll] = useState(false);
  useEffect(() => { setAll(false); }, [id]);
  if (ready && rows.length === 0) return null;
  const shown = all ? rows.slice(0, MOST) : rows.slice(0, FIRST);
  const qaHref = `${to.qa()}?${new URLSearchParams({ talk: id }).toString()}`;
  const atlasHref = `${kgTo.asked()}?${new URLSearchParams({ talk: atlasId ?? id }).toString()}`;
  return (
    <div ref={box} id={QUESTIONS_ANCHOR} tabIndex={-1} className={cn("scroll-mt-32 rounded-2xl", className)}>
      <RailCard title="Questions asked in this talk" aside={ready ? <span className="tabular-nums">{nf(rows.length)}</span> : undefined}>
        {!ready && !failed && <p className="text-sm text-muted">Reading the questions…</p>}
        {failed && (
          <p className="text-sm text-muted">The questions could not be loaded. <button type="button" onClick={retry} className="text-accent hover:underline max-sm:min-h-11">Try again</button></p>
        )}
        {ready && (
          <>
            <ol className="-mx-2 space-y-0.5">
              {shown.map((it) => (
                <li key={it.id}>
                  <a href={`#${segAnchor(it.seg)}`} onClick={(e) => { e.preventDefault(); onJump(it.seg); }}
                    className="group block rounded-xl px-2 py-1.5 hover:bg-raised">
                    <span className="flex items-baseline gap-2 font-sans text-xs text-muted">
                      <span className="shrink-0 font-semibold tabular-nums text-faint group-hover:text-accent">{segAnchor(it.seg)}</span>
                      <span className="min-w-0 truncate">{askerLabel(it.who).name}</span>
                    </span>
                    {/* the words of the transcript, shortened to two lines; the whole exchange is in the segment */}
                    <span className="mt-0.5 line-clamp-2 font-serif text-[0.95rem] leading-snug text-ink group-hover:text-accent">{it.q}</span>
                  </a>
                </li>
              ))}
            </ol>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-xs">
              {rows.length > FIRST && (
                <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="text-accent hover:underline max-sm:min-h-11">
                  {all ? "Show fewer" : `Show ${nf(Math.min(MOST, rows.length) - FIRST)} more`}
                </button>
              )}
              <Link to={qaHref} className="inline-flex items-center gap-1 text-muted hover:text-accent max-sm:min-h-11">
                {rows.length === 1 ? "Read it with his answer" : `Read ${all && rows.length > MOST ? `all ${nf(rows.length)}` : "them"} with his answers`}<ArrowRight className="size-3.5" aria-hidden />
              </Link>
              {/* the same questions as the knowledge layer maps them: the AI notice goes with the link (design rule R8) */}
              <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link to={atlasHref} className="inline-flex items-center gap-1 text-muted hover:text-accent max-sm:min-h-11">In the Question atlas<ArrowRight className="size-3.5" aria-hidden /></Link>
                <KgNotice inline />
              </span>
            </div>
          </>
        )}
      </RailCard>
    </div>
  );
}
