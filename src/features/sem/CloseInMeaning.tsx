/**
 * "Close in meaning" — a quiet rail of 6–8 passages from other works whose wording is closest to this one's (the
 * neighbour files of /index/sem: tf-idf over word stems, best passage per work, at least one other collection when one
 * is reasonably close). It loads nothing until it comes near the window; then one small rail file (rail/**: median 18 kB,
 * at most 89 kB; 7 and 26 kB compressed) that holds these passages with their names — or, for one segment or another number of
 * passages, the manifest, labels.json and one neighbour file. A text with nothing to compare (a talk without a
 * transcript, the title page of a book) has no passages, and the rail stays away. Mounted at the end of verse pages
 * (reader/VersePage.tsx), prose chapters (reader/Prose.tsx), talks (lectures/LecturePage.tsx) and letters
 * (letters/LetterPage.tsx); import it from "@/features/sem".
 *
 *   <CloseInMeaning kind="verse" id="BG_2_13" />
 *   <CloseInMeaning kind="talk" id="660219_BG_UNKNOWN_NEW_YORK" />           (the whole talk; seg={3} for one part)
 *   <CloseInMeaning kind="letter" id="LTR_19470712_MAHATMA_GANDHI_001" />
 *   <CloseInMeaning kind="book" id="BBD_CH01" />                              (a prose chapter: its file stem)
 */
import { useId, useRef } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import type { SemKind } from "./core";
import { NeighbourList, NeighbourSkeleton, useInView, useNeighbours } from "./ui";

export interface CloseInMeaningProps {
  kind: SemKind;
  /** verse file stem, talk id, letter id, or prose chapter stem */
  id: string;
  /** talk: one segment (1, 2 …) instead of the whole talk */
  seg?: number | null;
  /** how many passages, 6–8 (default 8) */
  limit?: number;
  className?: string;
}

export default function CloseInMeaning({ kind, id, seg, limit = 8, className }: CloseInMeaningProps) {
  const ref = useRef<HTMLElement>(null);
  const hid = useId();
  const seen = useInView(ref, "600px");
  const n = Math.min(8, Math.max(6, limit));
  const nb = useNeighbours({ kind, id, seg }, n, seen);
  // nothing to show (a text the meaning index does not hold, an index not built yet, a failed load): the rail stays away
  if (nb.isError || (nb.isSuccess && !nb.data.length)) return null;
  return (
    <section ref={ref} aria-labelledby={hid} className={cn("rounded-2xl border border-line p-4 sm:p-5", className)} data-close-in-meaning>
      <h2 id={hid} className="label">Close in meaning</h2>
      <p className="mt-1 text-xs text-faint">Passages from other texts that use the most similar words — a statistical ranking computed from the texts, not an interpretation.</p>
      <div className="mt-2" aria-busy={!nb.isSuccess}>
        {nb.isSuccess ? <NeighbourList items={nb.data} /> : <NeighbourSkeleton rows={n} />}
      </div>
      <Link to="/meaning" className="mt-2 inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline sm:min-h-0">Search by meaning →</Link>
    </section>
  );
}
