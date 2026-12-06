import { Link } from "react-router-dom";
import { Music2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { songTo, useSongPurports } from "./lib";

/** On a talk page: the song (or songs) whose own title the talk's title names — "Purport to Bhajahū Re Mana" →
 *  the text of that song — each a link to the song page (at the stanza, where the talk is about one). From
 *  public/index/songs/purports.json (scripts/build_songs.py: a reviewed table of 46 talks; a song purport recorded
 *  twice, as "…_PU_…" and "…_CONV_…", is found under either id). Draws nothing for every other talk. */
export function TalkSongs({ id, className }: { id: string; className?: string }) {
  const q = useSongPurports();
  const p = q.data;
  const talk = p ? p.talks[id] ?? (p.twins[id] ? p.talks[p.twins[id]] : undefined) : undefined;
  if (!p || !talk?.songs.length) return null;
  return (
    <aside aria-label="The song this talk is about" className={cn("flex gap-2.5 text-sm text-muted", className)}>
      <Music2 aria-hidden className="mt-0.5 size-4 shrink-0 text-songs" />
      <ul className="min-w-0 space-y-1">
        {talk.songs.map(([sid, n]) => (
          <li key={sid}>
            The song: <Link to={songTo.song(sid, null, n || null)} className="text-ink underline decoration-accent/50 decoration-dotted underline-offset-4 hover:text-accent">
              {p.songs[sid]?.t ?? sid.replace(/^SONG_/, "").replace(/_/g, " ")}{n > 0 && `, stanza ${n}`}
            </Link> — its words and their English
          </li>
        ))}
      </ul>
    </aside>
  );
}
