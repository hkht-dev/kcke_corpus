import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Music2 } from "lucide-react";
import { nf, SectionTitle } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useSongIndex, songTo, authorLabel, type SongStub } from "./lib";

/** Home-page teaser: three songs drawn at random from the songbook, and a way into the whole collection. The collection's
 *  colour (--c-songs) marks the eyebrow; links and focus keep the accent (R2). */
export function SongsTeaser({ className }: { className?: string }) {
  const idx = useSongIndex();
  const [seed] = useState(() => Math.random());
  const picks = useMemo<SongStub[]>(() => {
    const pool = (idx.data?.songs ?? []).filter((s) => s.first && !s.x);
    if (pool.length <= 3) return pool;
    const out: SongStub[] = []; let r = seed;
    for (let guard = 0; out.length < 3 && guard < 64; guard++) {
      r = (r * 9301 + 0.49297) % 1;
      const s = pool[Math.floor(r * pool.length)];
      if (!out.includes(s)) out.push(s);
    }
    for (const s of pool) { if (out.length >= 3) break; if (!out.includes(s)) out.push(s); }
    return out;
  }, [idx.data, seed]);
  if (idx.error || (idx.data && !picks.length)) return null;
  return (
    <section className={cn("w-full", className)} aria-labelledby="songs-teaser-title">
      <SectionTitle id="songs-teaser-title" className="mb-4"
        eyebrow={<span className="inline-flex items-center gap-2 text-songs"><Music2 aria-hidden className="size-3.5" /> The Vaiṣṇava songbook</span>}
        title="Songs of the ācāryas"
        actions={<Link to={songTo.library()} className="touch-target inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
          {idx.data ? `All ${nf(idx.data.total)} songs` : "Open the songbook"} <ArrowRight aria-hidden className="size-4" />
        </Link>} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {idx.isLoading && [0, 1, 2].map((i) => <div key={i} className="card h-36 animate-pulse bg-raised/50" aria-hidden="true" />)}
        {picks.map((s) => (
          <Link key={s.id} to={songTo.song(s.id)} className="card group flex min-h-36 flex-col justify-between p-5 outline-none transition-colors hover:border-accent/60 focus-visible:border-accent">
            <p className="text-pretty font-serif text-xl italic leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-accent">{s.first}</p>
            <div className="mt-4 min-w-0">
              <div className="h-card text-pretty text-base text-muted">{s.t}</div>
              <div className="text-xs text-faint">{authorLabel(s)} · {s.n} {s.n === 1 ? "stanza" : "stanzas"}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
export default SongsTeaser;
