import { useDeferredValue, useMemo, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownAZ, BookOpen, Dices, Music2, Search, Users, X } from "lucide-react";
import { Page, PageHeader, Loading, ErrorState, Empty, Segmented, Tabs, TabPanel, nf } from "@/components/ui";
import { to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import {
  useSongIndex, useSongAuthors, useSongBooks, useSongMoods, useSongRagas, songTo, searchKey, sortKey, songLetter, authorName,
  FAMILY_LABEL, FAMILY_ORDER, UNKNOWN_AUTHOR, OTHER_SONGS, type SongStub, type SongAuthor, type SongBook,
} from "./lib";
import { Ornament, VirtualRows, usePhone, type ListRow } from "./parts";

type Way = "books" | "authors" | "az";
const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const quiet = "text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid";

export default function SongsLibrary() {
  const idx = useSongIndex();
  const books = useSongBooks();
  const authors = useSongAuthors();
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const phone = usePhone();
  const box = useRef<HTMLInputElement>(null);
  const way: Way = sp.get("by") === "authors" ? "authors" : sp.get("by") === "az" ? "az" : "books";
  // the search is part of the address (?q=): a reload, Back from a song and a copied link keep it
  const q = sp.get("q") ?? "";
  const set = (patch: Record<string, string | null>) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    return next;
  }, { replace: true, preventScrollReset: true });

  if (idx.isLoading) return <Page className="min-h-dvh"><Loading label="Opening the songbook…" /></Page>;   // as tall as the window: the footer does not jump
  if (idx.error || !idx.data) return <Page><ErrorState error={idx.error ?? "The songbook index is not available yet."} /></Page>;
  const { songs, total, stanzas } = idx.data;
  const named = (authors.data ?? []).filter((a) => a.id !== UNKNOWN_AUTHOR).length;
  const realBooks = (books.data ?? []).filter((b) => b.id !== OTHER_SONGS);
  const loose = books.data?.find((b) => b.id === OTHER_SONGS)?.songs.length ?? 0;
  const random = () => { const s = songs[Math.floor(Math.random() * songs.length)]; if (s) navigate(songTo.song(s.id)); };
  const onSearch = (v: string) => {
    set({ q: v || null, ...(v && way !== "az" ? { by: "az" } : {}) });
    // on a phone the results are far below the box: bring the box up to the top so they stand above the keyboard
    if (phone && v && box.current && box.current.getBoundingClientRect().top > 120) box.current.scrollIntoView({ block: "start" });
  };

  return (
    <Page>
      <PageHeader eyebrow={<span className="text-songs">The Vaiṣṇava songbook</span>} title="Songs of the ācāryas" className="mb-6"
        lede={<>{nf(total)} songs, prayers and praṇāma-mantras in {nf(stanzas)} stanzas
          {books.data ? <>, from {realBooks.length} songbooks{loose ? <> and {nf(loose)} songs that stand in none</> : null}</> : null}
          {named ? <>, by {named} named authors</> : null}. The lyrics are in transliteration, with their English beside them: a reference
          translation whose translator is not named — or, where a stanza is a verse of Śrīla Prabhupāda’s books, his translation of that verse.</>}
        actions={<button type="button" onClick={random} className="btn btn-primary"><Dices aria-hidden className="size-4" /> Random song</button>} />
      <label className="relative block max-w-xl">
        <span className="sr-only">Find a song by title, first line or author</span>
        <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <input ref={box} value={q} onChange={(e) => onSearch(e.target.value)} type="search" placeholder="Title, first line or author…" autoComplete="off"
          className="input scroll-mt-20 pl-10 pr-11 max-sm:text-base [&::-webkit-search-cancel-button]:hidden" />
        {q && <button type="button" onClick={() => set({ q: null })} aria-label="Clear the search" className="absolute right-0.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink max-sm:right-0 max-sm:size-11"><X aria-hidden className="size-4" /></button>}
      </label>

      {/* on a phone the three ways fit one row without their counts (R12) */}
      <Tabs<Way> idBase="songs" aria-label="Ways into the songbook" className="mt-8" value={way} onChange={(k) => set({ by: k === "books" ? null : k })}
        tabs={[
          { id: "books", label: "Songbooks", icon: <BookOpen aria-hidden />, count: books.data && !phone ? nf(books.data.length) : undefined },
          { id: "authors", label: "Ācāryas", icon: <Users aria-hidden />, count: named && !phone ? nf(named) : undefined },
          { id: "az", label: "A–Z", icon: <ArrowDownAZ aria-hidden />, count: phone ? undefined : nf(total) },
        ]} />

      <TabPanel idBase="songs" id="books" active={way === "books"} className="mt-8">
        {books.isLoading ? <Loading className="min-h-dvh items-start" /> : books.error || !books.data ? <ErrorState error={books.error} /> : <BooksGrid books={books.data} songs={songs} />}
      </TabPanel>
      <TabPanel idBase="songs" id="authors" active={way === "authors"} className="mt-8">
        {authors.isLoading ? <Loading className="min-h-dvh items-start" /> : authors.error || !authors.data ? <ErrorState error={authors.error} /> : <AuthorsGrid authors={authors.data} />}
      </TabPanel>
      <TabPanel idBase="songs" id="az" active={way === "az"} className="mt-8">
        <AZ songs={songs} q={q} sp={sp} set={set} />
      </TabPanel>
    </Page>
  );
}

/* ---------- by songbook ---------- */
function BooksGrid({ books, songs }: { books: SongBook[]; songs: SongStub[] }) {
  const reduce = useReducedMotion();
  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  const lead = useMemo(() => new Map(books.map((b) => {
    const c = new Map<string, number>();
    for (const [, id] of b.songs) { const s = byId.get(id); if (s?.aid) { const n = authorName(s.aid, s.a); c.set(n, (c.get(n) ?? 0) + 1); } }
    return [b.id, [...c.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([n]) => n)] as const;
  })), [books, byId]);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {books.map((b, i) => (
        <motion.div key={b.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.025 }}>
          <Link to={songTo.book(b.id)} className="card group flex h-full flex-col p-5 outline-none transition-colors hover:border-accent/60 focus-visible:border-accent">
            <div className="flex items-start justify-between gap-3">
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-songs/15 font-display text-xl text-songs">{b.title.replace(/^(The|Sri|Śrī)\s+/i, "")[0]}</span>
              <span className="text-right"><span className="block font-display text-2xl tabular-nums text-ink">{nf(b.songs.length)}</span><span className="label block">{b.songs.length === 1 ? "song" : "songs"}</span></span>
            </div>
            <h2 className="h-card mt-4 text-pretty group-hover:text-accent">{b.title}</h2>
            <p className="mt-1.5 text-sm text-muted">
              {b.id === OTHER_SONGS ? "Songs that stand in none of the songbooks" : (lead.get(b.id) ?? []).join(" · ") || "Various authors"}
              {b.chapters.length > 1 && <span className="text-faint"> · {b.chapters.length} sections</span>}
            </p>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

/* ---------- by author ---------- */
function AuthorsGrid({ authors }: { authors: SongAuthor[] }) {
  const groups = useMemo(() => FAMILY_ORDER.map((f) => [f, authors.filter((a) => a.family === f)] as const)
    .concat([["", authors.filter((a) => !FAMILY_ORDER.includes(a.family))] as const]).filter(([, list]) => list.length), [authors]);
  return (
    <div className="space-y-10">
      {groups.map(([family, list]) => (
        <div key={family || "other"}>
          <Ornament label={`${FAMILY_LABEL[family] ?? "Other authors"} · ${nf(list.reduce((n, a) => n + a.songs, 0))} songs`} />
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((a) => (
              <Link key={a.id} to={songTo.author(a.id)} className="card group flex items-center justify-between gap-4 px-5 py-4 outline-none transition-colors hover:border-accent/60 focus-visible:border-accent">
                <span className="min-w-0">
                  {/* the whole name, wrapped where it is long — never cut off */}
                  <span className="h-card block text-pretty [overflow-wrap:anywhere] group-hover:text-accent">{a.id === UNKNOWN_AUTHOR ? "Author not named" : authorName(a.id, a.name)}</span>
                  {a.nameHi ? <span lang="hi" className="deva block text-sm text-muted">{a.nameHi}</span> : a.id === UNKNOWN_AUTHOR ? <span className="block text-sm text-faint">The source gives no author</span> : null}
                </span>
                <span className="shrink-0 text-right"><span className="block font-display text-2xl tabular-nums text-songs">{nf(a.songs)}</span><span className="label block">{a.songs === 1 ? "song" : "songs"}</span></span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- A–Z by title or first line ---------- */
function AZ({ songs, q, sp, set }: { songs: SongStub[]; q: string; sp: URLSearchParams; set: (p: Record<string, string | null>) => void }) {
  const moods = useSongMoods();
  const ragas = useSongRagas();
  const dq = useDeferredValue(q);
  const sort = sp.get("sort") === "first" ? "first" : "title";
  const letter = sp.get("letter");
  const mood = sp.get("mood");
  const raga = sp.get("raga");
  const hay = useMemo(() => new Map(songs.map((s) => [s.id, searchKey([s.t, s.first ?? "", s.a, s.sub ?? "", s.th ?? "", ...(s.aka ?? [])].join(" "))])), [songs]);
  const ordered = useMemo(() => {
    if (sort === "title") return songs;
    return songs.filter((s) => s.first).sort((a, b) => sortKey(a.first!).localeCompare(sortKey(b.first!)));
  }, [songs, sort]);
  const keyOf = (s: SongStub) => (sort === "first" ? s.first ?? "" : s.t);
  const pre = useMemo(() => {
    const phrase = searchKey(dq);
    const tokens = phrase.split(" ").filter(Boolean);
    const list = ordered.filter((s) => (!mood || s.moods.includes(mood)) && (!raga || s.raga === raga) && tokens.every((t) => hay.get(s.id)!.includes(t)));
    if (!tokens.length) return list;
    // best matches first: the words open the title or first line, then appear in them, then anywhere (author, other names)
    const score = (s: SongStub) => {
      const t = searchKey(s.t); const f = searchKey(s.first ?? "");
      if (t.startsWith(phrase) || f.startsWith(phrase)) return 0;
      if (t.includes(phrase) || f.includes(phrase)) return 1;
      const tf = `${t} ${f}`;
      return tokens.every((x) => tf.includes(x)) ? 2 : 3;
    };
    return list.map((s) => [score(s), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
  }, [ordered, dq, mood, raga, hay]);
  const letterCounts = useMemo(() => { const c: Record<string, number> = {}; for (const s of pre) { const l = songLetter(keyOf(s)); c[l] = (c[l] ?? 0) + 1; } return c; }, [pre, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo<ListRow[]>(() => {
    const list = letter ? pre.filter((s) => songLetter(keyOf(s)) === letter) : pre;
    const out: ListRow[] = []; let last = "";
    for (const s of list) {
      const l = songLetter(keyOf(s));
      if (!dq.trim() && l !== last) { out.push({ kind: "head", key: `h-${l}`, label: l === "_" ? "#" : l.toUpperCase(), count: letterCounts[l] }); last = l; }
      out.push({ kind: "song", key: s.id, song: s, lead: sort === "first" ? "first" : "title" });
    }
    return out;
  }, [pre, letter, dq, sort, letterCounts]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = rows.reduce((n, r) => n + (r.kind === "song" ? 1 : 0), 0);
  const filtered = !!(dq.trim() || letter || mood || raga);
  // a line from inside a song is found by the full-text search, which holds every stanza
  const inside = dq.trim() ? `${to.search(dq.trim())}&kind=song` : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented aria-label="List by" value={sort} onChange={(v) => set({ sort: v === "title" ? null : v, letter: null })} className="max-sm:[&>button]:h-11"
          options={[{ value: "title", label: "By title" }, { value: "first", label: "By first line" }]} />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {ragas.data && ragas.data.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-muted">
              <span>Rāga</span>
              <select value={raga ?? ""} onChange={(e) => set({ raga: e.target.value || null })} className="h-9 max-w-[13rem] rounded-full border border-line bg-surface px-3 text-sm text-ink focus:border-accent max-sm:h-11">
                <option value="">Any</option>
                {ragas.data.map((r) => <option key={r.name} value={r.name}>{r.name} ({r.songs})</option>)}
              </select>
            </label>
          )}
          <Link to={songTo.ragas()} className={cn(quiet, "touch-target inline-flex items-center gap-1 text-sm")}><Music2 aria-hidden className="size-3.5 text-songs" />All rāgas</Link>
          <span className="text-sm tabular-nums text-muted" aria-live="polite">{nf(shown)} {shown === 1 ? "song" : "songs"}</span>
          {filtered && <button type="button" onClick={() => set({ q: null, letter: null, mood: null, raga: null })} className={cn(quiet, "touch-target text-sm")}>Clear filters</button>}
        </div>
      </div>

      {moods.data && moods.data.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by mood">
          {moods.data.map((m) => {
            const on = mood === m.id; const [main, skt] = [m.name.replace(/\s*\(.*\)\s*$/, ""), m.name.match(/\(([^)]*)\)\s*$/)?.[1]];
            return (
              <button key={m.id} type="button" aria-pressed={on} onClick={() => set({ mood: on ? null : m.id })} title={m.nameHi ?? undefined}
                className={cn("chip touch-target cursor-pointer outline-none transition-colors focus-visible:border-accent", on ? "border-accent bg-accent-soft text-ink" : "hover:text-ink")}>
                {main}{skt && <em className="font-serif text-faint">{skt}</em>}<span className="tabular-nums text-faint">{m.songs}</span>
              </button>
            );
          })}
          {mood && <Link to={songTo.mood(mood)} className={cn(quiet, "touch-target self-center text-sm")}>The page of this mood</Link>}
        </div>
      )}

      <nav aria-label="Jump to a letter" className="scrollbar-thin mt-4 flex gap-1 overflow-x-auto pb-1">
        <button type="button" aria-pressed={!letter} onClick={() => set({ letter: null })} className={cn("h-8 shrink-0 rounded-full px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent max-sm:h-11 max-sm:min-w-11", !letter ? "bg-accent-soft font-semibold text-accent" : "text-muted hover:bg-raised")}>All</button>
        {LETTERS.concat(letterCounts._ ? ["_"] : []).map((l) => {
          const n = letterCounts[l] ?? 0;
          return (
            <button key={l} type="button" disabled={!n} aria-pressed={letter === l} aria-label={`${l === "_" ? "Other" : l.toUpperCase()}: ${n} songs`} onClick={() => set({ letter: letter === l ? null : l })}
              className={cn("size-8 shrink-0 rounded-full font-display text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent max-sm:size-11", letter === l ? "bg-accent-soft font-semibold text-accent" : n ? "text-ink hover:bg-raised" : "text-faint/40")}>
              {l === "_" ? "#" : l.toUpperCase()}
            </button>
          );
        })}
      </nav>

      {inside && rows.length > 0 && (
        <p className="mt-3 text-sm text-muted">Titles, first lines and authors are searched here. <Link to={inside} className={cn(quiet, "touch-target")}>Find “{dq.trim()}” inside the lyrics and translations</Link></p>
      )}
      <div className="mt-2">
        {rows.length ? <VirtualRows rows={rows} /> : (
          <Empty>No song title, first line or author matches{dq.trim() ? <> “{dq.trim()}”</> : null}. Diacritics are optional — try “krsna” or “gauranga”.
            {inside && <> <Link to={inside} className={cn(quiet, "touch-target")}>Find it inside the lyrics and translations</Link></>}
          </Empty>
        )}
      </div>
    </div>
  );
}
