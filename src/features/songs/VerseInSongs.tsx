import { Link } from "react-router-dom";
import { Music2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { songTo, useSongsByVerse } from "./lib";

/** On a verse page: the stanzas of the songbook that are this verse, each a link that opens the song at that stanza.
 *  From public/index/songs/by_verse.json (scripts/build_songs.py, from the stanzas' links to their verses): "b" the
 *  stanza's lyric and English are the verse's, "l" its lyric is the verse, "t" its English is the verse's translation
 *  and the lyric is a song of its own that renders the verse (Śrīla Prabhupāda's Bengali songs of the Gītā). Draws
 *  nothing while the list loads or when no song holds the verse — the verse page is the same as before for them. */
export function VerseInSongs({ id, className }: { id: string; className?: string }) {
  const q = useSongsByVerse();
  const rows = q.data?.verses[id];
  if (!q.data || !rows?.length) return null;
  const songs = q.data.songs;
  return (
    <aside aria-label="This verse in the songs" className={cn("flex gap-2.5 text-sm text-muted", className)}>
      <Music2 aria-hidden className="mt-0.5 size-4 shrink-0 text-songs" />
      <ul className="min-w-0 space-y-1">
        {rows.map(([i, n, m]) => {
          const song = songs[i];
          if (!song) return null;
          const [sid, title] = song;
          return (
            <li key={`${sid}-${n}`}>
              {m === "t" ? "Rendered in song in " : "Sung as "}
              <Link to={songTo.song(sid, null, n)} className="text-ink underline decoration-accent/50 decoration-dotted underline-offset-4 hover:text-accent">
                stanza {n} of {title}
              </Link>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
