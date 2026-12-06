import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { Music2 } from "lucide-react";
import { Page, PageHeader, Loading, ErrorState, Empty, NotFoundState, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  useSongIndex, useSongAuthors, useSongBooks, useSongMoods, useSongRagas, songTo, searchKey, sortKey, authorName, hasSiteName, ragaId,
  FAMILY_ONE, UNKNOWN_AUTHOR, OTHER_SONGS, type SongStub,
} from "./lib";
import { FilterBox, VirtualRows, type ListRow } from "./parts";

const matcher = (q: string) => {
  const tokens = searchKey(q).split(" ").filter(Boolean);
  return (s: SongStub) => { const h = searchKey([s.t, s.first ?? "", s.a, s.sub ?? "", ...(s.aka ?? [])].join(" ")); return tokens.every((t) => h.includes(t)); };
};
const byTitle = (a: SongStub, b: SongStub) => sortKey(a.t).localeCompare(sortKey(b.t));
const songsWord = (n: number) => (n === 1 ? "song" : "songs");
/** The first level of every songs trail: the menu's name for the section. */
const ROOT = { label: "Songs", to: songTo.library() };

/** The site's page header (crumbs, eyebrow in the songs colour, h1, lede), then the page's own tools. */
function ListHeader({ crumbs, eyebrow, title, deva, lede, children }: { crumbs: { label: string; to?: string }[]; eyebrow: string; title: string; deva?: string | null; lede?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <PageHeader crumbs={crumbs} eyebrow={<span className="text-songs">{eyebrow}</span>} title={title} className="mb-6"
        lede={deva || lede ? <>{deva && <span lang="hi" className="deva block text-xl text-songs">{deva}</span>}{lede}</> : undefined} />
      {children && <div className="mb-6 flex flex-wrap items-center justify-between gap-3">{children}</div>}
    </>
  );
}

/** A filtered list of songs with its filter box and its "x of y" count. */
function SongList({ songs, label, empty, showAuthor = true }: { songs: SongStub[]; label: string; empty: string; showAuthor?: boolean }) {
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const rows = useMemo<ListRow[]>(() => { const ok = matcher(dq); return songs.filter(ok).map((s) => ({ kind: "song", key: s.id, song: s })); }, [songs, dq]);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <FilterBox value={q} onChange={setQ} label={label} />
        <span className="text-sm tabular-nums text-muted" aria-live="polite">{nf(rows.length)} of {nf(songs.length)}</span>
      </div>
      {rows.length ? <VirtualRows rows={rows} showAuthor={showAuthor} /> : <Empty>{empty} “{dq.trim()}”.</Empty>}
    </>
  );
}

/** /songs/books/:id — the songs of one songbook, in the book's own order. */
export function SongBookPage() {
  const { id = "" } = useParams();
  const idx = useSongIndex();
  const books = useSongBooks();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const book = books.data?.find((b) => b.id === id);
  const byId = useMemo(() => new Map((idx.data?.songs ?? []).map((s) => [s.id, s])), [idx.data]);
  const rows = useMemo<ListRow[]>(() => {
    if (!book) return [];
    const ok = matcher(dq); const out: ListRow[] = []; let last = -2;
    const counts = new Map<number, number>();
    book.ch.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
    book.songs.forEach(([num, sid], i) => {
      const s = byId.get(sid);
      if (!s || !ok(s)) return;
      const c = book.ch[i] ?? -1;
      if (c !== last && book.chapters.length > 0) {
        if (c >= 0) out.push({ kind: "head", key: `h-${i}`, label: book.chapters[c], count: dq.trim() ? undefined : counts.get(c) });
        else if (last !== -2) out.push({ kind: "head", key: `h-${i}`, label: "Further songs" });
        last = c;
      }
      out.push({ kind: "song", key: `${sid}-${i}`, song: s, num, book: book.id });
    });
    return out;
  }, [book, byId, dq]);

  if (idx.isLoading || books.isLoading) return <Page className="min-h-dvh"><Loading /></Page>;
  if (idx.error || books.error) return <Page><ErrorState error={idx.error ?? books.error} /></Page>;
  if (!book) return <Page><NotFoundState thing="Songbook" id={id} crumbs={[ROOT, { label: "Songbooks", to: songTo.library("books") }, { label: id }]} back={{ label: "All songbooks", to: songTo.library("books") }} /></Page>;
  const authors = new Set(book.songs.map(([, sid]) => byId.get(sid)?.aid).filter(Boolean));
  const shown = rows.filter((r) => r.kind === "song").length;
  const loose = book.id === OTHER_SONGS;   // a list of the songs that stand in no songbook, not a book
  return (
    <Page>
      <ListHeader crumbs={[ROOT, { label: "Songbooks", to: songTo.library("books") }, { label: book.title }]}
        eyebrow={loose ? "Songs" : "Songbook"} title={book.title}
        lede={<>{nf(book.songs.length)} {songsWord(book.songs.length)}{loose ? " that stand in none of the songbooks" : null}{book.chapters.length > 1 ? <> in {book.chapters.length} sections</> : null}{authors.size ? <> · {authors.size} named {authors.size === 1 ? "author" : "authors"}</> : null}</>}>
        <FilterBox value={q} onChange={setQ} label="Filter this songbook…" />
        <span className="text-sm tabular-nums text-muted" aria-live="polite">{nf(shown)} of {nf(book.songs.length)}</span>
      </ListHeader>
      {rows.length ? <VirtualRows rows={rows} /> : <Empty>No song in this songbook matches “{dq.trim()}”.</Empty>}
    </Page>
  );
}

/** /songs/authors/:id — every song of one author, grouped by songbook. */
export function SongAuthorPage() {
  const { id = "" } = useParams();
  const idx = useSongIndex();
  const authors = useSongAuthors();
  const books = useSongBooks();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const author = authors.data?.find((a) => a.id === id);
  const unknown = id === UNKNOWN_AUTHOR;
  const mine = useMemo(() => (idx.data?.songs ?? []).filter((s) => (unknown ? !s.aid : s.aid === id)), [idx.data, id, unknown]);
  const rows = useMemo<ListRow[]>(() => {
    const ok = matcher(dq); const out: ListRow[] = [];
    const order = author?.books ?? [];
    const groups = new Map<string, SongStub[]>();
    for (const s of mine) { if (!ok(s)) continue; const b = s.books[0] ?? ""; if (!groups.has(b)) groups.set(b, []); groups.get(b)!.push(s); }
    const keys = [...groups.keys()].sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
    for (const k of keys) {
      const bk = books.data?.find((b) => b.id === k);
      const num = new Map((bk?.songs ?? []).map(([n, sid]) => [sid, n]));
      const list = groups.get(k)!.slice().sort((a, b) => (num.get(a.id) ?? 1e9) - (num.get(b.id) ?? 1e9));
      out.push({ kind: "head", key: `h-${k}`, label: bk?.title ?? "Songs", count: list.length });
      for (const s of list) out.push({ kind: "song", key: `${k}-${s.id}`, song: s, num: num.get(s.id) ?? null, book: k || null });
    }
    return out;
  }, [mine, dq, author, books.data]);

  if (idx.isLoading || authors.isLoading) return <Page className="min-h-dvh"><Loading /></Page>;
  if (idx.error || authors.error) return <Page><ErrorState error={idx.error ?? authors.error} /></Page>;
  if (!author) return <Page><NotFoundState thing="Author" id={id} crumbs={[ROOT, { label: "Ācāryas", to: songTo.library("authors") }, { label: id }]} back={{ label: "All authors", to: songTo.library("authors") }} /></Page>;
  const shown = rows.filter((r) => r.kind === "song").length;
  const name = unknown ? "Author not named" : authorName(author.id, author.name);
  return (
    <Page>
      <ListHeader crumbs={[ROOT, { label: "Ācāryas", to: songTo.library("authors") }, { label: name }]}
        eyebrow={(author.family !== "PRABHUPADA" && FAMILY_ONE[author.family]) || "Author"} title={name} deva={author.nameHi}
        lede={<>
          {hasSiteName(author.id) && name !== author.name && <span className="block text-base text-faint">In the source: {author.name}</span>}
          {nf(author.songs)} {songsWord(author.songs)} in {author.books.length} {author.books.length === 1 ? "songbook" : "songbooks"}
          {author.attributed > 0 && <> · {author.attributed === author.songs ? "all" : nf(author.attributed)} marked “attributed” in the source</>}
          {unknown && <> · the source names no author for these</>}
        </>}>
        <FilterBox value={q} onChange={setQ} label="Filter these songs…" />
        <span className="text-sm tabular-nums text-muted" aria-live="polite">{nf(shown)} of {nf(author.songs)}</span>
      </ListHeader>
      {rows.length ? <VirtualRows rows={rows} showAuthor={false} /> : <Empty>No song matches “{dq.trim()}”.</Empty>}
    </Page>
  );
}

/** /songs/ragas — every rāga the songs are set to, as their files name it. */
export function SongRagasPage() {
  const ragas = useSongRagas();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const list = useMemo(() => { const k = searchKey(dq); return (ragas.data ?? []).filter((r) => !k || searchKey(r.name).includes(k)); }, [ragas.data, dq]);
  if (ragas.isLoading) return <Page className="min-h-dvh"><Loading /></Page>;
  if (ragas.error || !ragas.data) return <Page><ErrorState error={ragas.error ?? "The list of rāgas is not available."} /></Page>;
  const songs = ragas.data.reduce((n, r) => n + r.songs, 0);
  return (
    <Page>
      <ListHeader crumbs={[ROOT, { label: "Rāgas" }]} eyebrow="Songs" title="Rāgas"
        lede={<>{nf(songs)} songs name the rāga they are sung in — {nf(ragas.data.length)} names, as each song file writes them (“Dhānaśī-rāga or Kāmoda-rāga” is one name). Most used first.</>}>
        <FilterBox value={q} onChange={setQ} label="Find a rāga…" />
        <span className="text-sm tabular-nums text-muted" aria-live="polite">{nf(list.length)} of {nf(ragas.data.length)}</span>
      </ListHeader>
      {list.length ? (
        <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => (
            <li key={ragaId(r)}>
              <Link to={songTo.raga(ragaId(r))} className="group flex items-baseline gap-3 border-b border-line/60 px-2 py-3 outline-none transition-colors hover:bg-raised/60 focus-visible:bg-raised">
                <Music2 aria-hidden className="size-4 shrink-0 self-center text-songs" />
                <span className="min-w-0 flex-1 font-sans text-base font-semibold text-ink [overflow-wrap:anywhere] group-hover:text-accent">{r.name}</span>
                <span className="shrink-0 text-sm tabular-nums text-songs">{nf(r.songs)}<span className="sr-only"> {songsWord(r.songs)}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Empty>No rāga matches “{dq.trim()}”.</Empty>}
    </Page>
  );
}

/** /songs/ragas/:id — the songs set to one rāga. */
export function SongRagaPage() {
  const { id = "" } = useParams();
  const idx = useSongIndex();
  const ragas = useSongRagas();
  const raga = ragas.data?.find((r) => ragaId(r) === id);
  const songs = useMemo(() => (raga ? (idx.data?.songs ?? []).filter((s) => s.raga === raga.name).sort(byTitle) : []), [idx.data, raga]);
  if (idx.isLoading || ragas.isLoading) return <Page className="min-h-dvh"><Loading /></Page>;
  if (idx.error || ragas.error) return <Page><ErrorState error={idx.error ?? ragas.error} /></Page>;
  if (!raga) return <Page><NotFoundState thing="Rāga" id={id} crumbs={[ROOT, { label: "Rāgas", to: songTo.ragas() }, { label: id }]} back={{ label: "All rāgas", to: songTo.ragas() }} /></Page>;
  return (
    <Page>
      <ListHeader crumbs={[ROOT, { label: "Rāgas", to: songTo.ragas() }, { label: raga.name }]} eyebrow="Rāga" title={raga.name}
        lede={<>{nf(songs.length)} {songsWord(songs.length)} {songs.length === 1 ? "names" : "name"} this rāga in {songs.length === 1 ? "its" : "their"} song {songs.length === 1 ? "file" : "files"}. <Link to={songTo.ragas()} className="text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid">All rāgas</Link></>} />
      <SongList songs={songs} label="Filter these songs…" empty="No song in this rāga matches" />
    </Page>
  );
}

/** /songs/moods/:id — the songs of one mood, as the song files class them. */
export function SongMoodPage() {
  const { id = "" } = useParams();
  const idx = useSongIndex();
  const moods = useSongMoods();
  const mood = moods.data?.find((m) => m.id === id);
  const songs = useMemo(() => (idx.data?.songs ?? []).filter((s) => s.moods.includes(id)).sort(byTitle), [idx.data, id]);
  if (idx.isLoading || moods.isLoading) return <Page className="min-h-dvh"><Loading /></Page>;
  if (idx.error || moods.error) return <Page><ErrorState error={idx.error ?? moods.error} /></Page>;
  if (!mood) return <Page><NotFoundState thing="Mood" id={id} crumbs={[ROOT, { label: "A–Z", to: songTo.library("az") }, { label: id }]} back={{ label: "All songs", to: songTo.library("az") }} /></Page>;
  const tagged = (idx.data?.songs ?? []).filter((s) => s.moods.length > 0).length;
  return (
    <Page>
      <ListHeader crumbs={[ROOT, { label: "A–Z", to: songTo.library("az") }, { label: mood.name }]} eyebrow="Mood" title={mood.name} deva={mood.nameHi}
        lede={<>{nf(songs.length)} {songsWord(songs.length)} — the mood is the song file’s own class; {nf(tagged)} of the {nf(idx.data?.total ?? 0)} songs have one.</>} />
      {(moods.data?.length ?? 0) > 1 && (
        <nav aria-label="Other moods" className="-mt-2 mb-6 flex flex-wrap gap-2">
          {moods.data!.filter((m) => m.id !== id).map((m) => (
            <Link key={m.id} to={songTo.mood(m.id)} title={m.nameHi ?? undefined} className={cn("chip touch-target hover:text-ink")}>{m.name}<span className="tabular-nums text-faint">{nf(m.songs)}</span></Link>
          ))}
        </nav>
      )}
      <SongList songs={songs} label="Filter these songs…" empty="No song of this mood matches" />
    </Page>
  );
}
