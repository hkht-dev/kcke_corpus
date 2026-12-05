import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Music2 } from "lucide-react";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useSongIndex, songTo, type SongStub } from "./lib";

/** Home-page teaser: three songs drawn at random from the songbook, and a way into the whole collection. */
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
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><Music2 className="size-3.5" /> The Vaiṣṇava songbook</div>
          <h2 id="songs-teaser-title" className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">Songs of the ācāryas</h2>
        </div>
        <Link to={songTo.library()} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
          {idx.data ? `All ${nf(idx.data.total)} songs` : "Open the songbook"} <ArrowRight className="size-4" />
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {idx.isLoading && [0, 1, 2].map((i) => <div key={i} className="card h-36 animate-pulse bg-raised/50" aria-hidden="true" />)}
        {picks.map((s) => (
          <Link key={s.id} to={songTo.song(s.id)} className="card group flex min-h-36 flex-col justify-between p-5 outline-none transition-colors hover:border-accent/60 focus-visible:border-accent">
            <p className="line-clamp-2 font-serif text-xl italic leading-snug text-ink group-hover:text-accent">{s.first}</p>
            <div className="mt-4 min-w-0">
              <div className="truncate font-display text-sm font-semibold text-muted">{s.t}</div>
              <div className="truncate text-xs text-faint">{s.aid ? s.a : "Author not named"} · {s.n} {s.n === 1 ? "stanza" : "stanzas"}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
export default SongsTeaser;
