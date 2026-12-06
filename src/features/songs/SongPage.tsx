import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ExternalLink, FileJson, Languages, Minus, Music2, Plus, Repeat, ShieldCheck, X } from "lucide-react";
import { Page, Loading, ErrorState, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Inline, VerseRef } from "@/components/RichText";
import { useVerse } from "@/lib/data";
import { BOOK_TITLES, to, verseBook, verseLabel } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { Stage4Card } from "@/components/Guarded";
import {
  useSong, useSongIndex, useSongBooks, useSongCanon, useSongPrefs, parseSong, stanzaHasText, wordPairs, splitBilingual, songTo, songRawPath, humanize,
  FAMILY_ONE, UNKNOWN_AUTHOR, type LyricLine, type RawSong, type SongCanon, type SongView, type Stanza,
} from "./lib";
import { Crumbs, Lotus, Ornament, Segmented } from "./parts";

export default function SongPage() {
  const { id = "" } = useParams();
  const [sp, setSp] = useSearchParams();
  const { hash } = useLocation();
  const song = useSong(id);
  const idx = useSongIndex();
  const books = useSongBooks();
  const { view, setView, wfw, setWfw } = useSongPrefs();
  const dupId = song.data?.content_duplicate_of ?? null;
  const primary = useSong(dupId);

  const own = useMemo(() => (song.data ? parseSong(song.data.full_chapter_text, song.data.stanza_index) : []), [song.data]);
  const borrowed = useMemo(() => (!own.some(stanzaHasText) && primary.data ? parseSong(primary.data.full_chapter_text, primary.data.stanza_index) : null), [own, primary.data]);
  const stanzas = borrowed ?? own;
  const canon = useSongCanon(stanzas.some((s) => s.links.length > 0));

  // anchors (#st3) point at content that arrives after the first paint
  useEffect(() => {
    if (!stanzas.length || !hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" });
  }, [hash, stanzas.length]);

  const stub = idx.data?.songs.find((s) => s.id === id);
  if (song.isLoading) return <Page className="min-h-dvh"><Loading label="Opening the song…" /></Page>;   // as tall as the window: the footer does not jump
  if (song.error || !song.data) {
    return (
      <Page>
        <Crumbs items={[{ label: "Songbook", to: songTo.library() }, { label: stub?.t ?? id }]} />
        <h1 className="mt-6 font-display text-3xl font-semibold text-ink">{stub?.t ?? "Song not found"}</h1>
        {stub?.first && <p className="mt-2 font-serif text-xl italic text-muted">{stub.first}</p>}
        <div className="mt-6"><ErrorState error={song.error ?? "This song is not in the corpus."} /></div>
      </Page>
    );
  }

  const d = song.data;
  const p = d.song_profile;
  const title = p.title || d.chapter_title || id;
  const author = splitBilingual(p.author_as_found);
  const memberships = p.book_memberships ?? [];
  const bookParam = sp.get("book");
  const membership = memberships.find((m) => m.work_id === bookParam) ?? memberships[0];
  const book = books.data?.find((b) => b.id === membership?.work_id);
  const pos = book ? book.songs.findIndex(([, sid]) => sid === id) : -1;
  const titleOf = (sid: string) => idx.data?.songs.find((s) => s.id === sid)?.t ?? sid.replace(/^SONG_/, "").replace(/_/g, " ").toLowerCase();
  const prev = book && pos > 0 ? book.songs[pos - 1] : null;
  const next = book && pos >= 0 && pos < book.songs.length - 1 ? book.songs[pos + 1] : null;
  const sing = sp.get("sing") === "1";
  const setSing = (on: boolean) => setSp((prevSp) => { const n = new URLSearchParams(prevSp); if (on) n.set("sing", "1"); else n.delete("sing"); return n; }, { preventScrollReset: true, replace: !on });
  const hasWfw = stanzas.some((s) => s.wordForWord);
  const hasTranslation = stanzas.some((s) => s.translation.length > 0 || s.links.some((l) => l.match !== "lyric"));
  const moods = (p.mood_categories ?? []).map((m) => splitBilingual(m));
  const raga = p.raga ? splitBilingual(p.raga).name : null;
  const subtitle = p.subtitle && p.subtitle.trim().length > 1 && p.subtitle.trim() !== title ? p.subtitle.trim() : null;
  const aka = (p.also_known_as ?? []).filter((a) => a && a !== title);

  return (
    <Page className="max-w-5xl">
      <Crumbs items={[{ label: "Songbook", to: songTo.library() }, ...(membership ? [{ label: membership.book_title, to: songTo.book(membership.work_id) }] : []), { label: title }]} />

      <header className="mx-auto mt-8 max-w-3xl text-center">
        <div className="eyebrow">
          {membership ? <>{membership.book_title}{membership.song_number != null && <> · No. {membership.song_number}</>}</> : "Song"}
        </div>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">{title}</h1>
        {p.title_hi && <p lang="hi" className="deva mt-3 text-2xl text-accent">{p.title_hi}</p>}
        {subtitle && <p className="mt-2 font-serif text-lg italic text-muted">{subtitle}</p>}
        <p className="mt-4 text-base text-muted">
          {p.author_id
            ? <><Link to={songTo.author(p.author_id)} className="font-medium text-ink underline decoration-accent/50 decoration-dotted underline-offset-4 hover:text-accent">{author.name}</Link>{author.hi && <span lang="hi" className="deva ml-2 text-sm text-faint">{author.hi}</span>}{author.attributed && <span className="chip ml-2 align-middle">attributed</span>}</>
            : <Link to={songTo.author(UNKNOWN_AUTHOR)} className="underline decoration-dotted underline-offset-4 hover:text-accent">Author not named in the source</Link>}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="chip tabular-nums">{nf(stanzas.length)} {stanzas.length === 1 ? "stanza" : "stanzas"}</span>
          {d.word_count > 0 && <span className="chip tabular-nums">{nf(d.word_count)} words</span>}
          {raga && <span className="chip"><Music2 className="size-3" />{raga}</span>}
          {moods.map((m) => <span key={m.name} className="chip" title={m.hi ?? undefined}>{m.name}</span>)}
        </div>
        {aka.length > 0 && <p className="mt-3 text-sm text-faint">Also known as: {aka.join(" · ")}</p>}
        {memberships.length > 1 && (
          <p className="mt-3 text-sm text-muted">Also in{" "}
            {memberships.filter((m) => m !== membership).map((m, i) => (
              <span key={m.work_id}>{i > 0 && ", "}<Link to={songTo.song(id, m.work_id)} className="text-accent underline decoration-dotted underline-offset-4">{m.book_title}{m.song_number != null && ` (No. ${m.song_number})`}</Link></span>
            ))}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <BookmarkButton kind="song" id={id} title={title} href={songTo.song(id)} />
          <button type="button" onClick={() => setSing(true)} className="btn btn-primary h-9">
            <Music2 aria-hidden className="size-4" /> Sing along
          </button>
          <Link to={to.source(songRawPath(id))} className="btn h-9 text-muted hover:text-ink"><FileJson aria-hidden className="size-4" /> View source JSON</Link>
        </div>
      </header>

      {dupId && (
        <div className="card mx-auto mt-8 max-w-3xl border-accent/40 bg-accent-soft p-4 text-sm text-ink">
          This entry has the same text as <Link to={songTo.song(dupId)} className="font-semibold text-accent underline underline-offset-4">{titleOf(dupId)}</Link>, the primary version in the collection.
          {borrowed ? " The stanzas below are shown from that primary version." : primary.isLoading ? " Loading the primary version…" : ""}
        </div>
      )}

      <ProvenanceLine song={d} translated={hasTranslation} className="mx-auto mt-6 max-w-3xl" />

      <div className="sticky top-16 z-20 mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-2 rounded-full border border-line bg-bg/90 px-2 py-1.5 backdrop-blur print:hidden">
        <Segmented<SongView> label="What to show" value={view} onChange={setView} options={[
          { value: "lyrics", label: "Lyrics", title: "Lyrics only" },
          { value: "both", label: "With translation", title: "Lyrics with the translation (side by side on wide screens)" },
          { value: "translation", label: "Translation", title: "Translation only" },
        ]} />
        {hasWfw && (
          <button type="button" aria-pressed={wfw} onClick={() => setWfw(!wfw)} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent", wfw ? "border-accent/60 bg-accent-soft text-ink" : "border-line bg-surface text-muted hover:text-ink")}>
            <Languages className="size-4" /> Word for word
          </button>
        )}
      </div>
      {view === "translation" && !hasTranslation && <p className="mt-4 text-center text-sm text-faint">This song has no translation in the source; switch to “Lyrics”.</p>}

      {stanzas.length > 8 && (
        <nav aria-label="Stanzas" className="scrollbar-thin mx-auto mt-6 flex max-w-3xl gap-1 overflow-x-auto pb-1 print:hidden">
          {stanzas.map((s) => <a key={s.n} href={`#st${s.n}`} className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full px-2 font-display text-sm tabular-nums text-muted hover:bg-raised hover:text-accent">{s.n}</a>)}
        </nav>
      )}

      <article className="mt-6" aria-label="Stanzas">
        {stanzas.map((s, i) => (
          <div key={s.n}>
            {i > 0 && <Ornament className="mx-auto max-w-[14rem] opacity-70" />}
            <StanzaBlock s={s} view={view} wfw={wfw} canon={canon.data} sourceUrl={p.source_url_en} />
          </div>
        ))}
        {!stanzas.length && <p className="py-12 text-center text-muted">The source file holds no stanzas for this song.</p>}
      </article>

      <div className="mt-6 flex justify-center text-accent"><Lotus className="h-8 w-14" /></div>

      <Provenance song={d} className="mx-auto mt-10 max-w-3xl scroll-mt-24" />

      {book && pos >= 0 && (
        <nav aria-label="Within the songbook" className="mt-10">
          <p className="mb-3 text-center text-sm text-muted">
            <Link to={songTo.book(book.id)} className="text-accent underline decoration-dotted underline-offset-4">{book.title}</Link>
            <span className="tabular-nums"> · {pos + 1} of {nf(book.songs.length)}</span>
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {prev ? <NavCard dir="prev" to={songTo.song(prev[1], book.id)} num={prev[0]} title={titleOf(prev[1])} /> : <span />}
            {next ? <NavCard dir="next" to={songTo.song(next[1], book.id)} num={next[0]} title={titleOf(next[1])} /> : <span />}
          </div>
        </nav>
      )}

      {/* stage 3 → stage 4 status of this song's file (pipeline feature); renders nothing until that feature exists */}
      <Stage4Card kind="s" id={id} className="mx-auto mt-10 max-w-3xl print:hidden" />

      {sing && <SingAlong title={title} author={p.author_id ? author.name : null} stanzas={stanzas} canon={canon.data} sourceUrl={p.source_url_en} onClose={() => setSing(false)} />}
    </Page>
  );
}

function NavCard({ dir, to: href, num, title }: { dir: "prev" | "next"; to: string; num: number | null; title: string }) {
  return (
    <Link to={href} rel={dir} className={cn("card group flex items-center gap-3 p-4 outline-none transition-colors hover:border-accent/60 focus-visible:border-accent", dir === "next" && "flex-row-reverse text-right")}>
      {dir === "prev" ? <ArrowLeft className="size-5 shrink-0 text-faint group-hover:text-accent" /> : <ArrowRight className="size-5 shrink-0 text-faint group-hover:text-accent" />}
      <span className="min-w-0">
        <span className="block text-[11px] uppercase tracking-wider text-faint">{dir === "prev" ? "Previous" : "Next"}{num != null && ` · No. ${num}`}</span>
        <span className="block truncate font-display text-lg text-ink group-hover:text-accent">{title}</span>
      </span>
    </Link>
  );
}

/* ---------- provenance ---------- */
/** The provenance in one line above the lyrics; the full card (#provenance) follows the last stanza. */
function ProvenanceLine({ song, translated, className }: { song: RawSong; translated: boolean; className?: string }) {
  const lp = song.lyric_authority_profile ?? {};
  const who = FAMILY_ONE[lp.registry_family ?? ""] ?? humanize(lp.registry_family);
  return (
    <p className={cn("flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-sm text-muted", className)}>
      <ShieldCheck aria-hidden className="size-4 shrink-0 text-accent" />
      {who && <span>Lyric: <span className="text-ink">{who}{lp.author_attributed_marker ? " (attributed)" : ""}</span></span>}
      {who && translated && <span aria-hidden className="text-faint">·</span>}
      {translated && <span>English rendering for reference, not by Śrīla Prabhupāda</span>}
      <span aria-hidden className="text-faint">·</span>
      <a href="#provenance" className="text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid">Provenance</a>
    </p>
  );
}

function Provenance({ song, className }: { song: RawSong; className?: string }) {
  const lp = song.lyric_authority_profile ?? {};
  const tp = song.translation_authority_profile ?? song.authority_profile ?? {};
  const url = song.song_profile.source_url_en;
  let host: string | null = null;
  try { host = url ? new URL(url).hostname.replace(/^www\./, "") : null; } catch { host = null; }
  const lyricWho = FAMILY_ONE[lp.registry_family ?? ""] ?? humanize(lp.registry_family) ?? "";
  const unnamed = /unnamed/.test(tp.translator_status ?? "") || /unnamed/.test(tp.verification_status ?? "");
  const row = (label: string, code: string | undefined, main: ReactNode, sub: ReactNode) => (
    <div className="flex gap-3">
      <span className="mt-0.5 grid h-7 min-w-11 shrink-0 place-items-center rounded-full border border-accent/50 bg-accent-soft px-2 font-sans text-xs font-bold tabular-nums text-accent" title="Authority code of the source file">{code || "—"}</span>
      <div className="min-w-0"><div className="text-sm text-ink"><span className="font-semibold">{label}:</span> {main}</div><div className="text-xs text-muted">{sub}</div></div>
    </div>
  );
  return (
    <aside id="provenance" aria-label="Provenance" className={cn("card border-accent/30 p-5", className)}>
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><ShieldCheck className="size-4" /> Provenance</div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {row("Lyric", lp.authority_code,
          <>{lyricWho}{lp.author_attributed_marker ? " (attributed)" : ""}</>,
          <>{[humanize(lp.siddhanta_weight), lp.verification_status && `verification: ${humanize(lp.verification_status)}`].filter(Boolean).join(" · ")}</>)}
        {row("Translation", tp.authority_code,
          <>{unnamed ? "translator unnamed" : humanize(tp.translator_status) || "translator not stated"} — <strong className="font-semibold">{humanize(tp.siddhanta_weight) || "reference only"}</strong></>,
          <>An English rendering given for reference. It is not a translation by Śrīla Prabhupāda.</>)}
      </div>
      {tp.note && <p className="mt-4 border-l-2 border-accent/50 pl-3 font-serif text-sm italic text-muted">{tp.note}</p>}
      {song.stanza_index.some((s) => s.canonical_links.length > 0) && (
        <p className="mt-3 text-xs text-muted">Stanzas that are verses of the Bhagavad-gītā, Śrīmad-Bhāgavatam or Caitanya-caritāmṛta are linked to the verse itself; where the song file carries no text of its own, the verse is shown from the Bhaktivedanta Book Trust edition and labelled as such.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-faint">
        {url && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent underline decoration-dotted underline-offset-4">Original page{host && ` at ${host}`} <ExternalLink className="size-3" /></a>}
        {lp.registry_basis && <span>Author registry: {lp.registry_basis}</span>}
      </div>
    </aside>
  );
}

/* ---------- stanzas ---------- */
function Lines({ lines, sing }: { lines: LyricLine[]; sing?: boolean }) {
  return (
    <div className={cn("font-serif italic text-ink", sing ? "leading-[1.55]" : "text-[1.3rem] leading-[1.7] sm:text-2xl sm:leading-[1.7]")}>
      {lines.map((l, i) => {
        if (l.kind === "label") return <div key={i} className={cn("mb-1 mt-4 flex items-center gap-1.5 font-sans text-xs font-semibold uppercase not-italic tracking-[0.18em] text-accent", sing && "justify-center")}><Repeat className="size-3.5" aria-hidden="true" />{l.parts[0]}</div>;
        if (l.kind === "cite") return <div key={i} className="mt-1 font-sans text-sm not-italic text-faint"><Inline text={l.parts[0]} /></div>;
        const refrain = l.kind === "refrain";
        return (
          <div key={i} className={cn("flex flex-wrap gap-x-8", sing && "justify-center", refrain && "text-accent", refrain && !sing && "relative pl-6")}>
            {refrain && !sing && <Repeat className="absolute left-0 top-[0.65em] size-3.5 opacity-70" role="img" aria-label="Refrain" />}
            {l.parts.map((part, j) => <span key={j}>{refrain && sing && j === 0 && <Repeat className="mr-[0.4em] inline size-[0.55em] opacity-70" role="img" aria-label="Refrain" />}{part}</span>)}
          </div>
        );
      })}
    </div>
  );
}

const verseLines = (iast: string): LyricLine[] => iast.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => ({ kind: "line" as const, parts: [x] }));

/** One stanza. When the song file only links a canonical verse, the verse text is shown from the verse file, labelled. */
function StanzaBlock({ s, view, wfw, canon, sourceUrl, sing }: { s: Stanza; view: SongView; wfw: boolean; canon: SongCanon | undefined; sourceUrl: string | null; sing?: boolean }) {
  const ownLyric = s.lyric.length > 0;
  const ownTr = s.translation.length > 0;
  const lyricLink = !ownLyric ? s.links.find((l) => l.match === "both" || l.match === "lyric") : undefined;
  const trLink = !ownTr ? s.links.find((l) => l.match === "both" || l.match === "translation") : undefined;
  const need = lyricLink ?? trLink;
  const verseId = need ? (canon ? canon[need.unit_id] ?? null : null) : null;
  const verse = useVerse(verseId ?? undefined);
  const vLyric = lyricLink && verse.data ? verseLines(verse.data.verse_text_iast || verse.data.verse_text || "") : [];
  const vTr = trLink && verse.data ? verse.data.translation : "";
  const lyric = ownLyric ? s.lyric : vLyric;
  const refs = s.links.map((l) => canon?.[l.unit_id]).filter((x): x is string => !!x);
  const from = verseId ? `${BOOK_TITLES[verseBook(verseId)] ?? "the verse"} (${verseLabel(verseId)})` : null;
  const lyricMissing = !lyric.length && (
    need && verse.isLoading ? "Loading the verse…"
      : s.sameAs ? "The text of this stanza is kept with the primary version of this song."
      : /lyric is preserved in source/.test(s.headNote ?? "") ? "The lyric of this stanza is not carried in the corpus file; it is preserved on the original page."
      : /neither lyric nor translation/.test(s.headNote ?? "") ? "The source has neither lyric nor translation for this stanza."
      : s.headNote ? "The lyric of this stanza is not carried in the corpus file." : null);

  if (sing) {
    return (
      <section className="py-[1.1em]">
        <div className="mb-[0.5em] flex items-center justify-center gap-3 font-display text-[0.5em] not-italic tabular-nums text-accent"><span className="h-px w-8 bg-line" />{s.n}{s.repeatOf != null && <Repeat className="size-[1em]" role="img" aria-label={`Refrain, as stanza ${s.repeatOf}`} />}<span className="h-px w-8 bg-line" /></div>
        {lyric.length ? <Lines lines={lyric} sing /> : <p className="font-sans text-[0.45em] text-faint">{lyricMissing ?? "No lyric for this stanza."}{sourceUrl && <> <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline">Original page</a></>}</p>}
      </section>
    );
  }

  const showLyric = view !== "translation";
  const showTr = view !== "lyrics";
  const hasTr = ownTr || !!vTr;
  const two = view === "both" && (lyric.length > 0 || !!lyricMissing) && (hasTr || s.extended.length > 0);
  return (
    <section id={`st${s.n}`} className="scroll-mt-32 py-8 sm:py-10">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <a href={`#st${s.n}`} aria-label={`Stanza ${s.n} (link)`} className="grid size-9 place-items-center rounded-full border border-accent/40 font-display text-base tabular-nums text-accent hover:bg-accent-soft">{s.n}</a>
        {s.repeatOf != null && <a href={`#st${s.repeatOf}`} className="chip"><Repeat className="size-3" />Refrain · as stanza {s.repeatOf}</a>}
        {s.lyricNote && <span className="chip">{s.lyricNote}</span>}
        <span className="h-px min-w-6 flex-1 bg-line/70" />
        {refs.map((r) => <VerseRef key={r} id={r} className="text-sm">{verseLabel(r)}</VerseRef>)}
      </div>
      <div className={cn("grid grid-cols-1 gap-6", two && "lg:grid-cols-2 lg:gap-12")}>
        {showLyric && (lyric.length > 0 || lyricMissing) && (
          <div>
            {lyric.length > 0 ? <Lines lines={lyric} /> : (
              <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">{lyricMissing}
                {sourceUrl && !s.sameAs && <> <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent underline decoration-dotted underline-offset-4">Original page <ExternalLink className="size-3" /></a></>}
                {s.sameAs && <> <Link to={songTo.song(s.sameAs, null, s.n)} className="text-accent underline decoration-dotted underline-offset-4">Open it there</Link></>}
              </p>
            )}
            {!ownLyric && vLyric.length > 0 && from && <p className="mt-2 text-xs text-faint">Verse text from {from}.</p>}
            {wfw && s.wordForWord && (
              <p className="mt-4 font-serif text-base leading-relaxed text-muted">
                {wordPairs(s.wordForWord).map(([term, gloss], i) => <span key={i}><em className="text-ink">{term}</em>{gloss != null && <> — {gloss}</>}; </span>)}
              </p>
            )}
          </div>
        )}
        {showTr && (hasTr || s.extended.length > 0 || s.note.length > 0) && (
          <div className="prose-reading text-ink/90">
            {ownTr && s.translation.map((para, i) => <p key={i}><Inline text={para} /></p>)}
            {!ownTr && vTr && (<>
              <p><Inline text={vTr} /></p>
              <p className="!mb-0 font-sans text-xs text-faint">Translation from {from} — <Link to={to.verse(verseId!)} className="text-accent underline decoration-dotted underline-offset-4">read the verse with its purport</Link>.</p>
            </>)}
            {s.extended.length > 0 && (
              <div className="mt-4 border-l-2 border-line pl-4">
                <div className="mb-1 font-sans text-xs font-semibold uppercase tracking-wider text-faint">Extended translation</div>
                {s.extended.map((para, i) => <p key={i}><Inline text={para} /></p>)}
              </div>
            )}
            {s.note.length > 0 && (
              <div className="mt-4 rounded-xl bg-raised/60 p-4 text-[0.95em]">
                <div className="mb-1 font-sans text-xs font-semibold uppercase tracking-wider text-faint">Note</div>
                {s.note.map((para, i) => <p key={i} className={i === s.note.length - 1 ? "!mb-0" : undefined}><Inline text={para} /></p>)}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- sing-along: a large, lyric-only view that keeps the screen awake ---------- */
interface WakeLockLike { release: () => Promise<void> }
function SingAlong({ title, author, stanzas, canon, sourceUrl, onClose }: { title: string; author: string | null; stanzas: Stanza[]; canon: SongCanon | undefined; sourceUrl: string | null; onClose: () => void }) {
  const { singScale, setSingScale } = useSongPrefs();
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    let lock: WakeLockLike | null = null; let gone = false;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockLike> } }).wakeLock;
    wl?.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => undefined);
    return () => { gone = true; document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; void lock?.release().catch(() => undefined); };
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={`Sing along: ${title}`} className="fixed inset-0 z-[80] overflow-y-auto overflow-x-hidden bg-bg text-ink">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-bg/95 px-3 py-2 backdrop-blur sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-semibold">{title}</div>
          {author && <div className="truncate text-xs text-muted">{author}</div>}
        </div>
        <button type="button" onClick={() => setSingScale(singScale - 0.1)} aria-label="Smaller text" className="grid size-10 place-items-center rounded-full border border-line text-muted hover:text-ink"><Minus className="size-4" /></button>
        <button type="button" onClick={() => setSingScale(singScale + 0.1)} aria-label="Larger text" className="grid size-10 place-items-center rounded-full border border-line text-muted hover:text-ink"><Plus className="size-4" /></button>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close the sing-along view" className="btn btn-primary"><X aria-hidden className="size-4" /> Close</button>
      </div>
      <div className="mx-auto max-w-5xl px-4 pb-24 pt-8 text-center sm:px-8" style={{ fontSize: `calc(clamp(1.45rem, 4.4vw, 2.75rem) * ${singScale})` }}>
        {stanzas.map((s) => <StanzaBlock key={s.n} s={s} view="lyrics" wfw={false} canon={canon} sourceUrl={sourceUrl} sing />)}
        <div className="mt-6 flex justify-center text-accent"><Lotus className="h-[1em] w-[1.8em]" /></div>
      </div>
    </div>
  );
}
