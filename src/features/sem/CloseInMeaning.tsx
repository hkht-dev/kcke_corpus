/**
 * "Close in meaning" — a quiet rail of 6–8 passages from other works whose wording is closest to this one's (the
 * neighbour files of /index/sem: tf-idf over word stems, best passage per work, at least one other collection when one
 * is reasonably close). Once the page has drawn and the browser is idle it reads one small rail file (rail/**: median
 * 18 kB, at most 89 kB; 7 and 26 kB compressed) that holds these passages with their names — or, for one segment or
 * another number of passages, the manifest, labels.json and one neighbour file. Decided first, drawn once (finding
 * A2a-05): nothing is drawn until the passages are known, and a text with nothing to compare (a talk without a
 * transcript, a book's heading-only section) draws nothing at all — no placeholder that comes and goes again. Mounted at
 * the end of verse pages (reader/VersePage.tsx), prose chapters (reader/Prose.tsx), talks (lectures/LecturePage.tsx)
 * and letters (letters/LetterPage.tsx), the last block of its column; import it from "@/features/sem". On /meaning?like=
 * the passages are the page's subject (`standalone`): there a placeholder stands while they load, and one plain line
 * says so when there are none.
 *
 *   <CloseInMeaning kind="verse" id="BG_2_13" />
 *   <CloseInMeaning kind="talk" id="660219_BG_UNKNOWN_NEW_YORK" />           (the whole talk; seg={3} for one part)
 *   <CloseInMeaning kind="letter" id="LTR_19470712_MAHATMA_GANDHI_001" />
 *   <CloseInMeaning kind="book" id="BBD_CH01" />                              (a prose chapter: its file stem)
 */
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import type { SemKind } from "./core";
import { isMissing } from "./engine";
import { NeighbourList, NeighbourSkeleton, useNeighbours } from "./ui";

export interface CloseInMeaningProps {
  kind: SemKind;
  /** verse file stem, talk id, letter id, or prose chapter stem */
  id: string;
  /** talk: one segment (1, 2 …) instead of the whole talk */
  seg?: number | null;
  /** how many passages, 6–8 (default 8) */
  limit?: number;
  className?: string;
  /** the passages are the page's subject (/meaning?like=): load at once, a placeholder meanwhile, a line when there are none */
  standalone?: boolean;
}

/** true once the page has drawn and the browser has a quiet moment (at the latest `ms` later) */
function useIdle(on: boolean, ms = 1500): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!on || idle) return;
    if (typeof window.requestIdleCallback === "function") {
      const h = window.requestIdleCallback(() => setIdle(true), { timeout: ms });
      return () => window.cancelIdleCallback(h);
    }
    const t = window.setTimeout(() => setIdle(true), 300);
    return () => window.clearTimeout(t);
  }, [on, idle, ms]);
  return idle;
}

export default function CloseInMeaning({ kind, id, seg, limit = 8, className, standalone = false }: CloseInMeaningProps) {
  const hid = useId();
  const idle = useIdle(!standalone);
  const n = Math.min(8, Math.max(6, limit));
  const nb = useNeighbours({ kind, id, seg }, n, standalone || idle);
  const none = (nb.isError && isMissing(nb.error)) || (nb.isSuccess && !nb.data.length);
  // at the end of a page: nothing until the passages are known, nothing when there are none or they could not be read
  if (!standalone && !(nb.isSuccess && nb.data.length)) return null;
  return (
    <section aria-labelledby={hid} className={cn("rounded-2xl border border-line p-4 sm:p-5", className)} data-close-in-meaning>
      <h2 id={hid} className="label">Close in meaning</h2>
      <p className="mt-1 text-xs text-faint">Passages from other texts that use the most similar words — a statistical ranking computed from the texts, not an interpretation.</p>
      <div className="mt-2" aria-busy={nb.isPending}>
        {nb.isSuccess && nb.data.length ? <NeighbourList items={nb.data} />
          : none ? <p className="py-2.5 text-sm text-muted" data-nb-none>No passage from another text is close enough in wording to show here.</p>
          : nb.isError ? (
            <p className="py-2.5 text-sm text-muted" data-nb-error>
              The passages could not be loaded.{" "}
              <button type="button" onClick={() => void nb.refetch()} className="inline-flex min-h-11 items-center text-accent underline-offset-4 hover:underline sm:min-h-0">Try again</button>
            </p>
          )
          : <NeighbourSkeleton rows={n} />}
      </div>
      <Link to={to.meaning()} className="mt-2 inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline sm:min-h-0">Search by meaning →</Link>
    </section>
  );
}
