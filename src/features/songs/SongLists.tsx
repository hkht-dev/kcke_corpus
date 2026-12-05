import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { Search } from "lucide-react";
import { Page, Loading, ErrorState, Empty, nf } from "@/components/ui";
import {
  useSongIndex, useSongAuthors, useSongBooks, songTo, searchKey, FAMILY_ONE, UNKNOWN_AUTHOR, type SongStub,
} from "./lib";
import { Crumbs, Ornament, VirtualRows, type ListRow } from "./parts";

function FilterBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} autoComplete="off"
        className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink outline-none placeholder:text-faint focus:border-accent" />
    </label>
  );
}
const matcher = (q: string) => {
  const tokens = searchKey(q).split(" ").filter(Boolean);
  return (s: SongStub) => { const h = searchKey([s.t, s.first ?? "", s.a, s.sub ?? "", ...(s.aka ?? [])].join(" ")); return tokens.every((t) => h.includes(t)); };
};

function ListHeader({ crumbs, eyebrow, title, deva, lede, children }: { crumbs: { label: string; to?: string }[]; eyebrow: string; title: string; deva?: string | null; lede?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <Crumbs items={crumbs} />
      <div className="mt-6 text-center">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{eyebrow}</div>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl">{title}</h1>
        {deva && <p lang="hi" className="deva mt-2 text-xl text-muted">{deva}</p>}
        {lede && <p className="mx-auto mt-3 max-w-2xl font-serif text-lg text-muted">{lede}</p>}
      </div>
      <Ornament className="mx-auto mt-6 max-w-md" />
      {children && <div className="mt-6 flex flex-wrap items-center justify-between gap-3">{children}</div>}
    </header>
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

  if (idx.isLoading || books.isLoading) return <Page><Loading /></Page>;
  if (idx.error || books.error) return <Page><ErrorState error={idx.error ?? books.error} /></Page>;
  if (!book) return <Page><Empty>This songbook is not in the collection. <Link to={songTo.library()} className="text-accent underline">Back to the songbook library</Link></Empty></Page>;
  const authors = new Set(book.songs.map(([, sid]) => byId.get(sid)?.aid).filter(Boolean));
  const shown = rows.filter((r) => r.kind === "song").length;
  return (
    <Page>
      <ListHeader crumbs={[{ label: "Songbook", to: songTo.library() }, { label: "Songbooks", to: songTo.library("books") }, { label: book.title }]}
        eyebrow="Songbook" title={book.title}
        lede={<>{nf(book.songs.length)} {book.songs.length === 1 ? "song" : "songs"}{book.chapters.length > 1 ? <> in {book.chapters.length} sections</> : null}{authors.size ? <> · {authors.size} named {authors.size === 1 ? "author" : "authors"}</> : null}</>}>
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

  if (idx.isLoading || authors.isLoading) return <Page><Loading /></Page>;
  if (idx.error || authors.error) return <Page><ErrorState error={idx.error ?? authors.error} /></Page>;
  if (!author) return <Page><Empty>This author is not in the collection. <Link to={songTo.library("authors")} className="text-accent underline">All authors</Link></Empty></Page>;
  const shown = rows.filter((r) => r.kind === "song").length;
  return (
    <Page>
      <ListHeader crumbs={[{ label: "Songbook", to: songTo.library() }, { label: "Ācāryas", to: songTo.library("authors") }, { label: unknown ? "Author not named" : author.name }]}
        eyebrow={FAMILY_ONE[author.family] ?? "Author"} title={unknown ? "Author not named" : author.name} deva={author.nameHi}
        lede={<>
          {nf(author.songs)} {author.songs === 1 ? "song" : "songs"} in {author.books.length} {author.books.length === 1 ? "songbook" : "songbooks"}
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
