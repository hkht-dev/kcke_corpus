import { useMemo } from "react";
import { cn } from "@/lib/cn";
import { Stage4Dot } from "@/features/pipeline";
import { useIdle, useStage4Missing, type S4RowStatus } from "@/lib/stage4";

/* =====================================================================================
   Stage 4 (knowledge layer) on the letter lists.
   Nearly every letter has its stage 4 file, so only the exceptions are marked: the hollow dot of the pipeline pages.
   The list of exceptions (index/stage4/missing.json, one small file) is fetched when the browser is idle.
   ===================================================================================== */
export const NO_LAYER = "Knowledge layer not extracted yet";
const missingStatus = (id: string): S4RowStatus => ({ kind: "t", id, row: -1, status: "missing", exists: false, found: 0, expected: 1, bytes: 0, flags: 0, verdict: null, sameAs: null, concepts: 0, claims: 0 });

/** The quiet mark on a letter without a stage 4 file; its meaning is there in words for screen readers and on hover. */
export function NoLayerMark({ id, className }: { id: string; className?: string }) {
  return (
    <span title={NO_LAYER} className={cn("relative z-10 inline-flex shrink-0 items-center", className)}>
      <span aria-hidden className="pointer-events-none inline-flex"><Stage4Dot kind="t" id={id} status={missingStatus(id)} /></span>
      <span className="sr-only">{NO_LAYER}</span>
    </span>
  );
}

/** Which letters have no knowledge layer. `known` turns true once the list has answered (or failed): until then no card
 *  asks for a knowledge unit, because the letters without one would answer 404. */
export function useLettersWithoutLayer(): { none: Set<string> | null; known: boolean; failed: boolean } {
  const q = useStage4Missing(useIdle());
  const none = useMemo(() => (q.data ? new Set(q.data.collections.letters?.none ?? []) : null), [q.data]);
  return useMemo(() => ({ none, known: !!none || q.isError, failed: q.isError }), [none, q.isError]);
}

/** What a letter card shows in place of the knowledge badge: nothing yet, the "no layer" mark, or the badge. */
export type LayerState = "wait" | "none" | undefined;
export const layerOf = (id: string, s: { none: Set<string> | null; known: boolean }): LayerState => (!s.known ? "wait" : s.none?.has(id) ? "none" : undefined);
