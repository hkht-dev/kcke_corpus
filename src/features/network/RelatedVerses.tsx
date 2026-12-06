import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Orbit } from "lucide-react";
import { VerseRef } from "@/components/RichText";
import { useVerseChapter } from "@/lib/data";
import { divisionKey, to, verseLabel } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { clip, toConstellation, useRelated, type RelatedRow } from "./lib";

/** One related verse: label opens the drawer, the arrow opens the page, hover or keyboard focus lazily shows the translation
 *  (keyboard focus only: after a tap, focus comes back to the label when the drawer closes, and the preview would cover
 *  the card below on a phone). */
function RelatedCard({ row, top, index }: { row: RelatedRow; top: number; index: number }) {
  const [id, score, shared] = row;
  const [peek, setPeek] = useState(false);
  const reduce = useReducedMotion();
  // the chapter index holds every translation of that division; fetched only once the reader shows interest
  const ch = useVerseChapter(peek ? divisionKey(id) : undefined);
  const tr = ch.data?.verses.find((v) => v.id === id)?.tr;
  const pct = Math.max(8, Math.round((score / top) * 100));
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.03, duration: 0.25 }}
      onMouseEnter={() => setPeek(true)} onFocus={() => setPeek(true)}
      className="group relative rounded-xl border border-line bg-surface p-3 transition-colors hover:border-verses/60 focus-within:border-verses/60"
    >
      <div className="flex items-start justify-between gap-2">
        <VerseRef id={id} className="px-0 text-left font-display text-base font-semibold text-ink no-underline hover:text-verses max-sm:-my-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{verseLabel(id)}</VerseRef>
        <Link to={to.verse(id)} aria-label={`Open the page of ${verseLabel(id)}`} className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-full text-faint hover:bg-raised hover:text-accent max-sm:-mr-2 max-sm:-mt-2 max-sm:size-11">
          <ArrowUpRight className="size-4" />
        </Link>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised" role="presentation" title={`Strength of the link: ${pct}% of the strongest`}>
        <div className="h-full rounded-full bg-verses" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 text-xs tabular-nums text-muted">Together in {shared} places</div>
      {peek && (
        <div className="pointer-events-none absolute inset-x-0 top-full z-20 mt-1 hidden rounded-xl border border-line bg-raised p-3 text-sm shadow-e3 group-hover:block group-has-[:focus-visible]:block">
          <div className="font-serif leading-snug text-ink">{tr ? clip(tr, 220) : ch.isError ? "Translation unavailable." : "Loading translation…"}</div>
        </div>
      )}
    </motion.li>
  );
}

/**
 * "Often quoted together": the verses Śrīla Prabhupāda most often cites alongside this one (same lecture passage, letter,
 * chapter or purport — see scripts/build_graph.py). Embedded on the verse page; renders nothing when there is no data.
 */
export function RelatedVerses({ id, className }: { id: string; className?: string }) {
  const { data } = useRelated(id);
  const rows = (data ?? []).slice(0, 8);
  if (!rows.length) return null;
  const top = rows[0][1] || 1;
  return (
    <section className={cn("not-prose", className)} aria-labelledby={`related-${id}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`related-${id}`} className="h-section">Often quoted together</h2>
        <Link to={toConstellation("verse", id)} className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-accent max-sm:min-h-11">
          <Orbit className="size-4" />Explore its constellation
        </Link>
      </div>
      <p className="mb-3 max-w-2xl text-sm text-muted">
        Verses cited in the same lecture passages, letters, chapters and purports as {verseLabel(id)}, the closest first. The bar
        shows how close: the places the two share, weighed against how often each is cited at all — so a longer bar can stand
        beside fewer places in common.
      </p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map((r, i) => <RelatedCard key={r[0]} row={r} top={top} index={i} />)}
      </ul>
    </section>
  );
}
