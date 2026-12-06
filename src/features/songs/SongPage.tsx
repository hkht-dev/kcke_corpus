import { useEffect, useMemo, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ExternalLink, FileJson, Languages, Mic, Music2, ShieldCheck } from "lucide-react";
import { Page, PageHeader, Loading, ErrorState, NotFoundState, Segmented, isNotFound, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { AuthorityBadge } from "@/components/AuthorityBadge";
import { fmtDate, to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { Stage4Card } from "@/components/Guarded";
import {
  useSong, useSongIndex, useSongBooks, useSongCanon, useSongMoods, useSongPrefs, useSongPurports, useSongRagas, useVerseAuthority,
  parseSong, stanzaHasText, needsCanon, lyricLinkOf, trLinkOf, stanzaEnglish, englishMakeup, englishStatements, englishHeadline, verseByOfFamily,
  splitBilingual, cleanSubtitle, authorName, hasSiteName, weightWords, statusWords, ragaId, songTo, songRawPath, humanize,
  FAMILY_ONE, UNKNOWN_AUTHOR, type EnglishMakeup, type EnglishStatement, type RawSong, type SongView, type VerseAuthority, type VerseBy,
} from "./lib";
import { Lotus, Ornament } from "./parts";
import { StanzaBlock } from "./stanza";
import { SingAlong } from "./SingAlong";
import { songLang } from "./lang";

const quiet = "text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid";

export default function SongPage() {
  const { id = "" } = useParams();
  const [sp, setSp] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const song = useSong(id);
  const idx = useSongIndex();
  const books = useSongBooks();
  const moodList = useSongMoods();
  const ragaList = useSongRagas();
  const { view, setView, wfw, setWfw } = useSongPrefs();
  const dupId = song.data?.content_duplicate_of ?? null;
  const primary = useSong(dupId);

  const own = useMemo(() => (song.data ? parseSong(song.data.full_chapter_text, song.data.stanza_index) : []), [song.data]);
  const borrowed = useMemo(() => (!own.some(stanzaHasText) && primary.data ? parseSong(primary.data.full_chapter_text, primary.data.stanza_index) : null), [own, primary.data]);
  const stanzas = borrowed ?? own;
  const lang = useMemo(() => songLang(stanzas), [stanzas]);
  // which lists the page needs before it may say whose English it shows
  const wantCanon = useMemo(() => needsCanon(stanzas), [stanzas]);
  const wantAuthority = useMemo(() => stanzas.some((s) => !!trLinkOf(s)), [stanzas]);
  const canon = useSongCanon(wantCanon);
  const authority = useVerseAuthority(wantAuthority);
  const makeup = useMemo<EnglishMakeup>(() => {
    const m = englishMakeup(stanzas, canon.data, authority.data);
    // nothing is said about the English until the lists that decide it have arrived (a moment); if the list of verse
    // authorities cannot be had, the statement falls back to the one that is true without it ("the translation of the linked verse")
    return (wantCanon && canon.isLoading) || (wantAuthority && authority.isLoading) ? { ...m, pending: true } : m;
  }, [stanzas, canon.data, canon.isLoading, authority.data, authority.isLoading, wantCanon, wantAuthority]);
  const statements = useMemo(() => englishStatements(makeup), [makeup]);

  // anchors (#st3) point at content that arrives after the first paint
  const hash = location.hash;
  useEffect(() => {
    if (!stanzas.length || !hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" });
  }, [hash, stanzas.length]);

  const stub = idx.data?.songs.find((s) => s.id === id);
  if (song.isLoading) return <Page className="min-h-dvh"><Loading label="Opening the song…" /></Page>;   // as tall as the window: the footer does not jump
  if (song.error || !song.data) {
    // an id that matches no song: the one "not found" answer; a request that failed: said so, with "Try again" (A9a-12, A9a-15)
    if (!stub && (!song.error || isNotFound(song.error))) return <Page><NotFoundState thing="Song" id={id} crumbs={[{ label: "Songs", to: songTo.library() }, { label: id }]} back={{ label: "All songs", to: songTo.library() }} /></Page>;
    return (
      <Page>
        <PageHeader crumbs={[{ label: "Songs", to: songTo.library() }, { label: stub?.t ?? id }]} eyebrow={<span className="text-songs">Song</span>} title={stub?.t ?? "The song could not be loaded"}
          lede={stub?.first ? <span className="font-serif italic">{stub.first}</span> : undefined} />
        <ErrorState error={song.error ?? "This song is not in the collection."} />
      </Page>
    );
  }

  const d = song.data;
  const p = d.song_profile;
  const title = p.title || d.chapter_title || id;
  const author = splitBilingual(p.author_as_found);
  const shownAuthor = authorName(p.author_id, author.name);
  const memberships = p.book_memberships ?? [];
  const bookParam = sp.get("book");
  const membership = memberships.find((m) => m.work_id === bookParam) ?? memberships[0];
  const book = books.data?.find((b) => b.id === membership?.work_id);
  const pos = book ? book.songs.findIndex(([, sid]) => sid === id) : -1;
  const titleOf = (sid: string) => idx.data?.songs.find((s) => s.id === sid)?.t ?? sid.replace(/^SONG_/, "").replace(/_/g, " ").toLowerCase();
  const prev = book && pos > 0 ? book.songs[pos - 1] : null;
  const next = book && pos >= 0 && pos < book.songs.length - 1 ? book.songs[pos + 1] : null;

  const hasLyric = stanzas.some((s) => s.lyric.length > 0 || !!lyricLinkOf(s));
  const hasEnglishSide = stanzas.some((s) => s.translation.length > 0 || s.extended.length > 0 || s.note.length > 0 || !!trLinkOf(s));
  const hasWfw = stanzas.some((s) => s.wordForWord);
  // the switch is offered only where there is something to switch between
  const canSwitch = hasLyric && hasEnglishSide;
  const shown: SongView = canSwitch ? view : hasEnglishSide ? "both" : "lyrics";

  // sing-along: opening adds a step to the history (so Back closes it); closing takes that step back again, so one
  // more Back leaves the song. Opened from an address that already carries ?sing=1, closing only drops the parameter.
  const sing = sp.get("sing") === "1" && hasLyric;
  const openedHere = (location.state as { sing?: boolean } | null)?.sing === true;
  const openSing = () => setSp((prevSp) => { const n = new URLSearchParams(prevSp); n.set("sing", "1"); return n; }, { preventScrollReset: true, state: { sing: true } });
  const closeSing = () => {
    if (openedHere) navigate(-1);
    else setSp((prevSp) => { const n = new URLSearchParams(prevSp); n.delete("sing"); return n; }, { preventScrollReset: true, replace: true });
  };

  const moods = (p.mood_categories ?? []).map((m) => splitBilingual(m));
  const moodId = (name: string) => moodList.data?.find((m) => m.name === name)?.id ?? null;
  // the rāga as the file writes it; the index has one spelling per rāga (and reads it from the subtitle where the file
  // has no rāga field: 379 songs), which is what the rāga page is found by
  const raga = p.raga ? splitBilingual(p.raga).name : stub?.raga ?? null;
  const ragaRow = stub?.raga ? ragaList.data?.find((r) => r.name === stub.raga) : undefined;
  const subtitle = cleanSubtitle(p.subtitle, title);
  const aka = (p.also_known_as ?? []).filter((a) => a && a !== title);
  const lp = d.lyric_authority_profile ?? {};
  const who = FAMILY_ONE[lp.registry_family ?? ""] ?? humanize(lp.registry_family);
  const headline = englishHeadline(makeup);

  return (
    <Page>
      <PageHeader className="mb-5"
        crumbs={[{ label: "Songs", to: songTo.library() }, ...(membership ? [{ label: membership.book_title, to: songTo.book(membership.work_id) }] : []), { label: title }]}
        eyebrow={<span className="text-songs">{membership ? <>{membership.book_title}{membership.song_number != null && <> · No. {membership.song_number}</>}</> : "Song"}</span>}
        title={title}
        lede={<>
          {p.title_hi && <span lang="hi" className="deva block text-xl text-songs">{p.title_hi}</span>}
          {subtitle && <span className="block font-serif italic">{subtitle}</span>}
          <span className="mt-1 block text-base">
            {p.author_id
              ? <><Link to={songTo.author(p.author_id)} className="font-medium text-ink underline decoration-accent/50 decoration-dotted underline-offset-4 hover:text-accent">{shownAuthor}</Link>
                {hasSiteName(p.author_id) && shownAuthor !== author.name && <span className="ml-2 text-sm text-faint">in the source: {author.name}</span>}
                {author.hi && <span lang="hi" className="deva ml-2 text-sm text-faint">{author.hi}</span>}{author.attributed && <span className="chip ml-2 align-middle">attributed</span>}</>
              : <Link to={songTo.author(UNKNOWN_AUTHOR)} className="underline decoration-dotted underline-offset-4 hover:text-accent">Author not named in the source</Link>}
          </span>
        </>}
        actions={<span className="no-print contents">
          <BookmarkButton kind="song" id={id} title={title} href={songTo.song(id)} />
          {hasLyric && <button type="button" onClick={openSing} className="btn btn-primary"><Music2 aria-hidden className="size-4" /> Sing along</button>}
        </span>} />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="chip tabular-nums">{nf(stanzas.length)} {stanzas.length === 1 ? "stanza" : "stanzas"}</span>
        {d.word_count > 0 && <span className="chip tabular-nums">{nf(d.word_count)} words</span>}
        {raga && (ragaRow
          ? <Link to={songTo.raga(ragaId(ragaRow))} className="chip touch-target hover:text-ink" title="Every song in this rāga"><Music2 aria-hidden className="size-3 text-songs" />{raga}</Link>
          : <span className="chip"><Music2 aria-hidden className="size-3 text-songs" />{raga}</span>)}
        {moods.map((m) => { const mid = moodId(m.name); return mid
          ? <Link key={m.name} to={songTo.mood(mid)} className="chip touch-target hover:text-ink" title={m.hi ?? undefined}>{m.name}</Link>
          : <span key={m.name} className="chip" title={m.hi ?? undefined}>{m.name}</span>; })}
      </div>
      {aka.length > 0 && <p className="mt-3 text-sm text-faint">Also known as: {aka.join(" · ")}</p>}
      {memberships.length > 1 && (
        <p className="mt-3 text-sm text-muted">Also in{" "}
          {memberships.filter((m) => m !== membership).map((m, i) => (
            <span key={m.work_id}>{i > 0 && ", "}<Link to={songTo.song(id, m.work_id)} className={quiet}>{m.book_title}{m.song_number != null && ` (No. ${m.song_number})`}</Link></span>
          ))}
        </p>
      )}

      {dupId && (
        <div className="card mt-5 max-w-3xl p-4 text-sm text-ink">
          This entry has the same text as <Link to={songTo.song(dupId)} className="font-semibold text-accent underline underline-offset-4">{titleOf(dupId)}</Link>, the primary version in the collection.
          {borrowed ? " The stanzas below are shown from that primary version." : primary.isLoading ? " Loading the primary version…" : ""}
        </div>
      )}

      {/* whose words these are: each note on a line of its own (no separator is left hanging when a line wraps) */}
      <div className="mt-5 flex max-w-3xl gap-2.5 text-sm text-muted">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-songs" />
        <div className="min-w-0 space-y-1">
          {who && <p>Lyric: <span className="text-ink">{who}{lp.author_attributed_marker ? " (attributed)" : ""}</span></p>}
          {headline && <p>{headline}</p>}
          {canon.error != null && <p>The list that ties stanzas to their verses could not be loaded; reload the page to see the linked verses.</p>}
          <p><a href="#provenance" className={cn(quiet, "touch-target")}>Provenance</a></p>
        </div>
      </div>

      {(canSwitch || hasWfw) && (
        <div className="sticky top-16 z-20 mt-6 flex w-fit max-w-full items-center gap-2 rounded-full border border-line bg-bg/90 p-1 backdrop-blur print:hidden">
          {canSwitch && (
            <Segmented<SongView> aria-label="What to show" value={view} onChange={setView} className="max-sm:[&>button]:h-11 max-sm:[&>button]:px-2.5" options={[
              { value: "lyrics", label: "Lyrics", title: "The lyrics only" },
              { value: "both", label: <><span className="sm:hidden">Both</span><span className="max-sm:hidden">With the English</span></>, title: "The lyrics with the English (side by side on wide screens)" },
              { value: "translation", label: "English", title: "The English only" },
            ]} />
          )}
          {hasWfw && (
            <button type="button" aria-pressed={wfw} onClick={() => setWfw(!wfw)} title="The meaning of each word under the lyric" className={cn("tab max-sm:min-h-11 max-sm:px-3", wfw && "is-active")}>
              <Languages aria-hidden className="size-4" /><span className="max-sm:hidden">Word for word</span><span className="sm:hidden">Words</span>
            </button>
          )}
        </div>
      )}

      {stanzas.length > 8 && (
        <nav aria-label="Stanzas" className="scrollbar-thin mt-5 flex gap-1 overflow-x-auto pb-1 print:hidden">
          {stanzas.map((s) => <a key={s.n} href={`#st${s.n}`} className="grid h-8 min-w-8 shrink-0 place-items-center rounded-full px-2 text-sm tabular-nums text-muted outline-none hover:bg-raised hover:text-accent focus-visible:ring-2 focus-visible:ring-accent max-sm:h-11 max-sm:min-w-11">{s.n}</a>)}
        </nav>
      )}

      <article className="mt-4" aria-label="Stanzas">
        {stanzas.map((s, i) => (
          <div key={s.n}>
            {i > 0 && <Ornament className="mx-auto max-w-[14rem] opacity-70" />}
            <StanzaBlock s={s} songId={id} view={shown} columns={canSwitch && shown === "both"} wfw={wfw} canon={canon.data} authority={authority.data} sourceUrl={p.source_url_en} lang={lang} />
          </div>
        ))}
        {!stanzas.length && <p className="py-12 text-center text-muted">The source file holds no stanzas for this song.</p>}
      </article>

      <div className="mt-6 flex justify-center text-songs"><Lotus className="h-8 w-14" /></div>

      <TalksOnSong songId={id} dupId={dupId} enabled={stanzas.length > 0} className="mt-10 max-w-3xl" />

      <Provenance song={d} id={id} statements={statements} verseProfiles={verseProfiles(stanzas, canon.data, authority.data)} className="mt-10 max-w-3xl scroll-mt-24" />

      {book && pos >= 0 && (
        <nav aria-label="Within the songbook" className="no-print mt-10">
          <p className="mb-3 text-sm text-muted">
            <Link to={songTo.book(book.id)} className={quiet}>{book.title}</Link>
            <span className="tabular-nums"> · {pos + 1} of {nf(book.songs.length)}</span>
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {prev ? <NavCard dir="prev" to={songTo.song(prev[1], book.id)} num={prev[0]} title={titleOf(prev[1])} /> : <span />}
            {next ? <NavCard dir="next" to={songTo.song(next[1], book.id)} num={next[0]} title={titleOf(next[1])} /> : <span />}
          </div>
        </nav>
      )}

      {/* stage 3 → stage 4 status of this song's file (pipeline feature); renders nothing until that feature exists */}
      <Stage4Card kind="s" id={id} className="mt-10 max-w-3xl print:hidden" />

      {/* on paper only, in place of the site's closing line (src/index.css, .print-credit; A7a-14): a song is not a text of
          the Book Trust — whose the lyric is, whose the English is, and where the text comes from */}
      <p className="print-credit">
        {title}. Lyric: {p.author_id ? shownAuthor : "author not named in the source"}{lp.author_attributed_marker ? " (attributed)" : ""}.
        {headline && <> {headline}.</>}
        {makeup.verseAll > 0 && <> The translations of the linked verses: © The Bhaktivedanta Book Trust International, Inc.</>}
        {p.source_url_en && <> Source: {p.source_url_en}.</>} — Vāṇī Atlas
      </p>

      {sing && <SingAlong title={title} author={p.author_id ? shownAuthor : null} stanzas={stanzas} canon={canon.data} authority={authority.data} sourceUrl={p.source_url_en} onClose={closeSing} />}
    </Page>
  );
}

function NavCard({ dir, to: href, num, title }: { dir: "prev" | "next"; to: string; num: number | null; title: string }) {
  return (
    <Link to={href} rel={dir} className={cn("card group flex items-center gap-3 p-4 outline-none transition-colors hover:border-accent/60 focus-visible:border-accent", dir === "next" && "flex-row-reverse text-right")}>
      {dir === "prev" ? <ArrowLeft aria-hidden className="size-5 shrink-0 text-faint group-hover:text-accent" /> : <ArrowRight aria-hidden className="size-5 shrink-0 text-faint group-hover:text-accent" />}
      <span className="min-w-0">
        <span className="label block">{dir === "prev" ? "Previous" : "Next"}{num != null && ` · No. ${num}`}</span>
        <span className="h-card block text-pretty group-hover:text-accent">{title}</span>
      </span>
    </Link>
  );
}

/* ---------- Śrīla Prabhupāda on this song ---------- */
/** The talks whose own title names this song (reviewed table in scripts/build_songs.py → index/songs/purports.json). */
function TalksOnSong({ songId, dupId, enabled, className }: { songId: string; dupId: string | null; enabled: boolean; className?: string }) {
  const purports = useSongPurports(enabled);
  const key = purports.data?.songs[songId] ? songId : dupId && purports.data?.songs[dupId] ? dupId : null;
  if (!purports.data || !key) return null;
  const talks = purports.data.songs[key].talks.map((tid) => [tid, purports.data!.talks[tid]] as const).filter(([, t]) => !!t);
  if (!talks.length) return null;
  return (
    <section aria-labelledby="song-talks" className={className}>
      <h2 id="song-talks" className="h-section">Śrīla Prabhupāda on this song</h2>
      <p className="mt-1 text-sm text-muted">{talks.length === 1 ? "A talk whose title names this song" : `${talks.length} talks whose titles name this song`}: he sings it, spells it out, gives its purport or speaks on it.</p>
      <ul className="mt-3 divide-y divide-line/60 border-y border-line/60">
        {talks.map(([tid, t]) => {
          const stanza = t.songs.find(([sid]) => sid === key)?.[1] ?? 0;
          return (
            <li key={tid} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <Mic aria-hidden className="size-4 shrink-0 text-lectures" />
              <Link to={to.lecture(tid)} className="min-w-0 font-sans text-base font-semibold text-ink hover:text-accent">{t.t}</Link>
              <span className="text-sm text-muted">{[t.d ? fmtDate(t.d) : null, t.loc].filter(Boolean).join(" · ")}</span>
              {stanza > 0 && key === songId && <a href={`#st${stanza}`} className="chip touch-target hover:text-ink">on stanza {stanza}</a>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- provenance ---------- */
/** For each kind of verse translation on the page, the authority profile of the verse files it is shown from. */
function verseProfiles(stanzas: ReturnType<typeof parseSong>, canon: Record<string, string | null> | undefined, authority: VerseAuthority | undefined): Partial<Record<VerseBy, Record<string, unknown>>> {
  const out: Partial<Record<VerseBy, Record<string, unknown>>> = {};
  if (!authority) return out;
  for (const s of stanzas) {
    const e = stanzaEnglish(s, canon);
    const code = e.kind === "verse" ? authority.verses[e.verseId!] : undefined;
    const c = code ? authority.codes[code] : undefined;
    if (!code || !c) continue;
    const by = verseByOfFamily(c.family);
    out[by] ??= { authority_code: code.split(":")[0], authority_family: c.family, author_attribution: c.by ?? undefined };
  }
  return out;
}

function Provenance({ song, id, statements, verseProfiles: vp, className }: { song: RawSong; id: string; statements: EnglishStatement[]; verseProfiles: Partial<Record<VerseBy, Record<string, unknown>>>; className?: string }) {
  const lp = song.lyric_authority_profile ?? {};
  const tp = song.translation_authority_profile ?? song.authority_profile ?? {};
  const url = song.song_profile.source_url_en;
  let host: string | null = null;
  try { host = url ? new URL(url).hostname.replace(/^www\./, "") : null; } catch { host = null; }
  const lyricWho = FAMILY_ONE[lp.registry_family ?? ""] ?? humanize(lp.registry_family) ?? "";
  const grade = [weightWords(lp.siddhanta_weight), lp.verification_status && `status: ${statusWords(lp.verification_status)}`].filter(Boolean).join("; ");
  const ownShown = statements.some((s) => s.kind === "own");
  const row = (key: string, label: string, badge: ReactNode, main: ReactNode, sub: ReactNode) => (
    <div key={key} className="min-w-0">
      <dt className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">{label}{badge}</dt>
      <dd className="mt-1 text-sm text-ink">{main}{sub && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{sub}</span>}</dd>
    </div>
  );
  return (
    <aside id="provenance" aria-label="Provenance" className={cn("card p-5", className)}>
      <h2 className="label mb-4 flex items-center gap-2"><ShieldCheck aria-hidden className="size-4 text-songs" /> Provenance</h2>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {row("lyric", "Lyric", <AuthorityBadge profile={lp} />, <>{lyricWho}{lp.author_attributed_marker ? " (attributed)" : ""}</>, grade ? `${grade}.` : null)}
        {statements.map((s) => row(s.kind, "English",
          s.kind === "own" ? <AuthorityBadge profile={tp} /> : s.kind === "author" ? null : <AuthorityBadge profile={vp[s.kind]} />,
          s.title, s.detail))}
      </dl>
      {ownShown && tp.note && <p className="mt-4 border-l-2 border-line pl-3 font-serif text-sm italic text-muted">{tp.note}</p>}
      {song.stanza_index.some((s) => s.canonical_links.length > 0) && (
        <p className="mt-3 text-xs leading-relaxed text-muted">Stanzas that are verses of a book of scripture in this library are linked to the verse itself. Where the song file carries no text of its own, the verse and its translation are shown from the verse file, under the name and the edition that file gives.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-faint">
        {url && <a href={url} target="_blank" rel="noopener noreferrer" className={cn(quiet, "touch-target inline-flex items-center gap-1")}>Original page{host && ` at ${host}`} <ExternalLink aria-hidden className="size-3" /></a>}
        <Link to={to.source(songRawPath(id))} className={cn(quiet, "no-print touch-target inline-flex items-center gap-1")}><FileJson aria-hidden className="size-3.5" /> View source JSON</Link>
      </div>
      {lp.registry_basis && <p className="mt-3 text-xs leading-relaxed text-faint">Basis in the author registry, as the data states it: {lp.registry_basis}</p>}
    </aside>
  );
}
