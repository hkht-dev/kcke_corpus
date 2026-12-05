import { useDeferredValue, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownAZ, BookOpen, Dices, Search, Users, X } from "lucide-react";
import { Page, Loading, ErrorState, Empty, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  useSongIndex, useSongAuthors, useSongBooks, useSongMoods, useSongRagas, songTo, searchKey, sortKey, songLetter,
  FAMILY_LABEL, FAMILY_ORDER, UNKNOWN_AUTHOR, type SongStub, type SongAuthor, type SongBook,
} from "./lib";
import { Ornament, Segmented, VirtualRows, type ListRow } from "./parts";

type Way = "books" | "authors" | "az";
const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

export default function SongsLibrary() {
  const idx = useSongIndex();
  const books = useSongBooks();
  const authors = useSongAuthors();
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const way: Way = sp.get("by") === "authors" ? "authors" : sp.get("by") === "az" ? "az" : "books";
  const [q, setQ] = useState(sp.get("q") ?? "");
  const set = (patch: Record<string, string | null>) => setSp((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    return next;
  }, { replace: true, preventScrollReset: true });

  if (idx.isLoading) return <Page><Loading label="Opening the songbook…" /></Page>;
  if (idx.error || !idx.data) return <Page><ErrorState error={idx.error ?? "The songbook index is not available yet."} /></Page>;
  const { songs, total, stanzas } = idx.data;
  const named = (authors.data ?? []).filter((a) => a.id !== UNKNOWN_AUTHOR).length;
  const random = () => { const s = songs[Math.floor(Math.random() * songs.length)]; if (s) navigate(songTo.song(s.id)); };
  const onSearch = (v: string) => { setQ(v); if (v && way !== "az") set({ by: "az" }); };

  return (
    <Page>
      <motion.header initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mx-auto max-w-3xl pb-8 pt-4 text-center sm:pt-10">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">The Vaiṣṇava songbook</div>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-ink sm:text-6xl">Songs of the Ācāryas</h1>
        <p className="mx-auto mt-5 max-w-2xl font-serif text-lg leading-relaxed text-muted">
          {nf(total)} songs, prayers and praṇāma-mantras in {nf(stanzas)} stanzas{books.data ? <>, gathered from {books.data.length} songbooks</> : null}
          {named ? <> by {named} named authors</> : null} — the lyrics in transliteration, with a reference translation beside them.
        </p>
        <div className="mx-auto mt-8 flex max-w-xl flex-col items-stretch gap-3 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Find a song by title, first line or author</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => onSearch(e.target.value)} type="search" placeholder="Title, first line or author…" autoComplete="off"
              className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-10 font-serif text-lg text-ink outline-none placeholder:text-faint focus:border-accent [&::-webkit-search-cancel-button]:hidden" />
            {q && <button type="button" onClick={() => setQ("")} aria-label="Clear the search" className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink"><X className="size-4" /></button>}
          </label>
          <button type="button" onClick={random} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink outline-none transition-transform hover:scale-[1.02] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg">
            <Dices className="size-4" /> Random song
          </button>
        </div>
      </motion.header>

      <Ornament className="mx-auto max-w-md" />

      <div role="tablist" aria-label="Ways into the songbook" className="mx-auto mt-8 grid max-w-3xl grid-cols-3 gap-2 sm:gap-4">
        {([
          ["books", "Songbooks", books.data?.length, BookOpen],
          ["authors", "Ācāryas", named || undefined, Users],
          ["az", "A–Z", total, ArrowDownAZ],
        ] as const).map(([key, label, count, Icon]) => (
          <button key={key} type="button" role="tab" id={`songs-tab-${key}`} aria-selected={way === key} aria-controls="songs-panel" onClick={() => set({ by: key === "books" ? null : key })}
            className={cn("card flex flex-col items-center gap-1 px-2 py-4 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent sm:py-5",
              way === key ? "border-accent/60 bg-accent-soft text-ink" : "text-muted hover:text-ink")}>
            <Icon className={cn("size-5", way === key ? "text-accent" : "text-faint")} />
            <span className="font-display text-base font-semibold sm:text-lg">{label}</span>
            <span className="text-xs tabular-nums text-faint">{count !== undefined ? nf(count) : "…"}</span>
          </button>
        ))}
      </div>

      <section id="songs-panel" role="tabpanel" aria-labelledby={`songs-tab-${way}`} className="mt-10">
        {way === "books" && (books.isLoading ? <Loading /> : books.error || !books.data ? <ErrorState error={books.error} /> : <BooksGrid books={books.data} songs={songs} />)}
        {way === "authors" && (authors.isLoading ? <Loading /> : authors.error || !authors.data ? <ErrorState error={authors.error} /> : <AuthorsGrid authors={authors.data} />)}
        {way === "az" && <AZ songs={songs} q={q} sp={sp} set={set} />}
      </section>
    </Page>
  );
}

/* ---------- by songbook ---------- */
function BooksGrid({ books, songs }: { books: SongBook[]; songs: SongStub[] }) {
  const reduce = useReducedMotion();
  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  const lead = useMemo(() => new Map(books.map((b) => {
    const c = new Map<string, number>();
    for (const [, id] of b.songs) { const s = byId.get(id); if (s?.aid) c.set(s.a, (c.get(s.a) ?? 0) + 1); }
    return [b.id, [...c.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([n]) => n)] as const;
  })), [books, byId]);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {books.map((b, i) => (
        <motion.div key={b.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.025 }}>
          <Link to={songTo.book(b.id)} className="card group flex h-full flex-col p-5 outline-none transition-colors hover:border-accent/60 focus-visible:border-accent">
            <div className="flex items-start justify-between gap-3">
              <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft font-display text-xl text-accent">{b.title.replace(/^(The|Sri|Śrī)\s+/i, "")[0]}</span>
              <span className="text-right"><span className="block font-display text-2xl tabular-nums text-ink">{nf(b.songs.length)}</span><span className="block text-[11px] uppercase tracking-wider text-faint">{b.songs.length === 1 ? "song" : "songs"}</span></span>
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold leading-snug text-ink group-hover:text-accent">{b.title}</h2>
            <p className="mt-1.5 text-sm text-muted">
              {(lead.get(b.id) ?? []).join(" · ") || "Various authors"}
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
                  <span className="block truncate font-display text-lg font-semibold text-ink group-hover:text-accent">{a.id === UNKNOWN_AUTHOR ? "Author not named" : a.name}</span>
                  {a.nameHi ? <span lang="hi" className="deva block truncate text-sm text-muted">{a.nameHi}</span> : <span className="block text-sm text-faint">{a.id === UNKNOWN_AUTHOR ? "The source gives no author" : " "}</span>}
                </span>
                <span className="shrink-0 text-right"><span className="block font-display text-2xl tabular-nums text-accent">{nf(a.songs)}</span><span className="block text-[11px] uppercase tracking-wider text-faint">{a.songs === 1 ? "song" : "songs"}</span></span>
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
    const display = (s: SongStub): SongStub => (sort === "first" ? { ...s, t: s.first!, first: s.t } : s);
    for (const s of list) {
      const l = songLetter(keyOf(s));
      if (!dq.trim() && l !== last) { out.push({ kind: "head", key: `h-${l}`, label: l === "_" ? "#" : l.toUpperCase(), count: letterCounts[l] }); last = l; }
      out.push({ kind: "song", key: s.id, song: display(s) });
    }
    return out;
  }, [pre, letter, dq, sort, letterCounts]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = rows.reduce((n, r) => n + (r.kind === "song" ? 1 : 0), 0);
  const filtered = !!(dq.trim() || letter || mood || raga);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="List by" value={sort} onChange={(v) => set({ sort: v === "title" ? null : v, letter: null })}
          options={[{ value: "title", label: "By title" }, { value: "first", label: "By first line" }]} />
        <div className="flex flex-wrap items-center gap-2">
          {ragas.data && ragas.data.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-muted">
              <span>Rāga</span>
              <select value={raga ?? ""} onChange={(e) => set({ raga: e.target.value || null })} className="h-9 max-w-[13rem] rounded-full border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-accent">
                <option value="">Any</option>
                {ragas.data.map((r) => <option key={r.name} value={r.name}>{r.name} ({r.songs})</option>)}
              </select>
            </label>
          )}
          <span className="text-sm tabular-nums text-muted" aria-live="polite">{nf(shown)} {shown === 1 ? "song" : "songs"}</span>
          {filtered && <button type="button" onClick={() => set({ letter: null, mood: null, raga: null })} className="text-sm text-accent underline decoration-dotted underline-offset-4">Clear filters</button>}
        </div>
      </div>

      {moods.data && moods.data.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by mood">
          {moods.data.map((m) => {
            const on = mood === m.id; const [main, skt] = [m.name.replace(/\s*\(.*\)\s*$/, ""), m.name.match(/\(([^)]*)\)\s*$/)?.[1]];
            return (
              <button key={m.id} type="button" aria-pressed={on} onClick={() => set({ mood: on ? null : m.id })} title={m.nameHi ?? undefined}
                className={cn("chip cursor-pointer outline-none transition-colors focus-visible:border-accent", on ? "border-accent bg-accent-soft text-ink" : "hover:text-ink")}>
                {main}{skt && <em className="font-serif text-faint">{skt}</em>}<span className="tabular-nums text-faint">{m.songs}</span>
              </button>
            );
          })}
        </div>
      )}

      <nav aria-label="Jump to a letter" className="scrollbar-thin mt-4 flex gap-1 overflow-x-auto pb-1">
        <button type="button" aria-pressed={!letter} onClick={() => set({ letter: null })} className={cn("h-8 shrink-0 rounded-full px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent", !letter ? "bg-accent text-accent-ink" : "text-muted hover:bg-raised")}>All</button>
        {LETTERS.concat(letterCounts._ ? ["_"] : []).map((l) => {
          const n = letterCounts[l] ?? 0;
          return (
            <button key={l} type="button" disabled={!n} aria-pressed={letter === l} aria-label={`${l === "_" ? "Other" : l.toUpperCase()}: ${n} songs`} onClick={() => set({ letter: letter === l ? null : l })}
              className={cn("size-8 shrink-0 rounded-full font-display text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent", letter === l ? "bg-accent text-accent-ink" : n ? "text-ink hover:bg-raised" : "text-faint/40")}>
              {l === "_" ? "#" : l.toUpperCase()}
            </button>
          );
        })}
      </nav>

      <div className="mt-2">
        {rows.length ? <VirtualRows rows={rows} /> : <Empty>No song matches{dq.trim() ? <> “{dq.trim()}”</> : null}. Diacritics are optional — try “krsna” or “gauranga”.</Empty>}
      </div>
    </div>
  );
}
