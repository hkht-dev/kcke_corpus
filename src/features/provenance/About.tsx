import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Braces, Database, GitCommitHorizontal, Library, Lock, Mail, MessagesSquare, Mic, Music, ShieldCheck, Sparkles } from "lucide-react";
import { corpusUrl, getJSON, useLecture, useLetter, useManifest, usePeople, usePlaces, useProse, useStats, useVerse } from "@/lib/data";
import { fmtDate, rawPath, to, verseLabel } from "@/lib/refs";
import { s4To, useStage4Summary } from "@/lib/stage4";
import { kgTo } from "@/lib/kg";
import { KgNotice } from "@/features/kg/KgNotice";
import { Page, PageHeader, Stat } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Fig, FigN, figureOf, hasFiguresFile, useFiguresFile, utcDay } from "./figures";

const SAMPLE_LECTURE = "660530_BG_3_21_NEW_YORK";
const SAMPLE_LETTER = "LTR_19730109_MR_ROBERT_KEENE_001";
const SAMPLE_CONVO = "730101_CONV_BOMBAY";
const SAMPLE_D1 = "SB_10_13_044";
const SAMPLE_SONG = "SONG_ADHARAM_MADHURAM";
const pretty = (v: unknown) => (typeof v === "boolean" ? (v ? "yes" : "no") : v == null ? "—" : String(v).replace(/_/g, " "));
const FIELDS: [string, string][] = [
  ["author_attribution", "Attributed to"], ["source_edition", "Edition"], ["translator_status", "Translator"], ["siddhanta_weight", "Weight"], ["can_define_siddhanta", "Can define siddhānta"], ["can_support_siddhanta", "Can support siddhānta"],
  ["default_context_sensitivity", "Context sensitivity"], ["default_requires_context_check", "Needs context check"], ["default_requires_senior_review", "Needs senior review"],
  ["verification_status", "Verification"],
];
/** A standalone link that is small by design: a 44 px touch area on phones (R12, index.css .touch-target). */
const small = "touch-target";
/** A link that stands on its own line: 44 px high on phones. */
const lineLink = "inline-flex items-center gap-1 max-sm:min-h-11";

function Tier({ code, title, Icon, tone, files, profile, sample, children }: {
  code: string; title: string; Icon: typeof BookOpen; tone: string; files: number | undefined;
  profile: Record<string, unknown> | undefined; sample: { label: string; path: string } | null; children: ReactNode;
}) {
  return (
    <article className="card flex flex-col p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl bg-raised", tone)}><Icon className="size-5" /></span>
        <div className="min-w-0">
          <div className={cn("font-mono text-sm font-semibold", tone)} data-id="">{code}</div>
          <h3 className="h-card">{title}</h3>
        </div>
        {files != null && (
          <div className="ml-auto shrink-0 pl-2 text-right">
            <div className="font-display text-2xl font-semibold"><Fig k={`tier.${code}`} v={files} /></div>
            <div className="text-xs text-faint">{files === 1 ? "file" : "files"}</div>
          </div>
        )}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">{children}</p>
      {profile && (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-sm">
          {FIELDS.filter(([k]) => k in profile).map(([k, label]) => (
            <div key={k} className="contents"><dt className="text-faint">{label}</dt><dd className="min-w-0 text-right font-medium text-ink [overflow-wrap:anywhere]" data-id="">{k === "author_attribution" || k === "source_edition" ? String(profile[k] ?? "—") : pretty(profile[k])}</dd></div>
          ))}
        </dl>
      )}
      {sample && (
        <p className="mt-auto pt-4 text-xs text-faint">
          {profile ? "As recorded in" : "Example file:"} <Link to={to.source(sample.path)} className={cn("underline decoration-dotted hover:text-accent", small)} data-id="">{sample.label}</Link>
        </p>
      )}
    </article>
  );
}

function Step({ n, Icon, title, children }: { n: number; Icon: typeof BookOpen; title: string; children: ReactNode }) {
  return (
    <li className="card relative p-5">
      <div className="flex items-center gap-3">
        {/* the order is the list's own (an <ol>); the badge only shows it */}
        <span aria-hidden className="grid size-9 place-items-center rounded-full bg-accent font-display text-sm font-semibold text-accent-ink">{n}</span>
        <Icon aria-hidden className="size-5 text-accent" /><h3 className="h-card">{title}</h3>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted">{children}</p>
    </li>
  );
}

/** Go to the #fragment of the address (the authority badge of every text links to /about#authority). The figures of
 *  this page arrive after it is drawn and push the sections down, so the place is found again whenever they do —
 *  until the reader scrolls, after which the page is left alone. */
function useFragment(settled: unknown[]) {
  const { hash } = useLocation();
  const moved = useRef(false);
  useEffect(() => {
    moved.current = false;
    const stop = () => { moved.current = true; };
    const opts = { passive: true } as const;
    window.addEventListener("wheel", stop, opts); window.addEventListener("touchmove", stop, opts); window.addEventListener("keydown", stop);
    return () => { window.removeEventListener("wheel", stop); window.removeEventListener("touchmove", stop); window.removeEventListener("keydown", stop); };
  }, [hash]);
  useEffect(() => {
    if (!hash || moved.current) return;
    let el: HTMLElement | null = null;
    try { el = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { el = null; }
    if (!el) return;
    const raf = requestAnimationFrame(() => el.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash, ...settled]);
}

/** The figures of the page, each read from the data. The letters are counted as the letters page counts them: the
 *  people who received at least one letter (people.json) and the places at least one letter was written from
 *  (places.json) — not every person and every place of the library (finding A10c-02). */
function useAboutFigures() {
  const manifest = useManifest().data;
  const stats = useStats().data;
  const people = usePeople().data;
  const places = usePlaces().data;
  const cover = useStage4Summary().data;
  const figs = useFiguresFile(hasFiguresFile(manifest)).data;
  return useMemo(() => {
    const c = manifest?.counts;
    const songs = c?.songs ?? figureOf(figs, "songs") ?? cover?.collections?.songs?.stage3Files;
    const dated = stats ? Object.values(stats.byYear).reduce((s, y) => s + (y.letters ?? 0), 0) : undefined;   // a full date or a year
    const noDate = c && dated != null ? c.letters - dated : undefined;
    const yearOnly = stats && noDate != null ? stats.quality.undatedLetters - noDate : undefined;
    const parts = c && songs != null ? c.verses + c.lectures + c.letters + c.bookChapters + songs : undefined;
    return {
      c, songs, noDate, yearOnly,
      /** the five collections add up to the files of the mirror (shown only when they do) */
      addsUp: parts != null && parts === c?.files,
      recipients: people ? people.filter((p) => p.letters > 0).length : figureOf(figs, "letterRecipients"),
      letterPlaces: places ? places.filter((p) => p.letters > 0).length : figureOf(figs, "letterPlaces"),
      songWords: c?.songWords ?? figureOf(figs, "wordsSongs") ?? stats?.songs?.words,
      recordings: figureOf(figs, "talks"),
      kg: cover ? { files: cover.totals.stage4Files, covered: cover.totals.complete, sources: cover.totals.stage3Files, waiting: cover.totals.none,
        songsWaiting: cover.collections?.songs?.none, songs: cover.collections?.songs?.stage3Files, commit: cover.source?.commit, repo: cover.source?.repo } : undefined,
    };
  }, [manifest, stats, people, places, cover, figs]);
}

export default function About() {
  const manifest = useManifest().data;
  const stats = useStats().data;
  const topVerse = stats?.topCited[0]?.[0];
  const verse = useVerse(topVerse).data;
  const lecture = useLecture(SAMPLE_LECTURE, "BG").data;
  const letter = useLetter(SAMPLE_LETTER).data;
  const convo = useLecture(SAMPLE_CONVO, "CONV").data;
  const a = stats?.authority;
  const d1 = useVerse(a?.D1 ? SAMPLE_D1 : undefined).data;
  const a1 = useProse(a?.A1 ? "BG_FRONT_MATTER" : undefined, "BG_FOREWORD_DIMOCK").data;
  const songPath = `songs/${SAMPLE_SONG}.json`;
  const song = useQuery({ queryKey: ["raw", songPath], queryFn: () => getJSON<{ authority_profile?: Record<string, unknown> }>(corpusUrl(songPath)), staleTime: Infinity, retry: 1 }).data;
  const F = useAboutFigures();
  useEffect(() => { document.title = "About — Vāṇī Atlas"; }, []);
  useFragment([manifest, stats, F.kg]);
  const c = F.c;
  const words = stats?.wordsByCollection;
  const known = ["P0A", "P0B", "P0C", "P0D", "D1", "A1"];
  const otherCodes = Object.entries(a ?? {}).filter(([k]) => !known.includes(k));
  const songTier = stats?.songs?.authority?.S5;
  const verification = stats?.verification ?? {};
  const verifiedTotal = Object.values(verification).reduce((s, n) => s + n, 0);
  const fourCollections = c ? c.verses + c.lectures + c.letters + c.bookChapters : undefined;

  return (
    <Page>
      <PageHeader eyebrow="One body of teaching, fully connected" title="About"
        lede={<span className="block max-w-2xl">Vāṇī Atlas presents the recorded teachings of His Divine Grace A.C. Bhaktivedanta Swami Prabhupāda — his books, lectures, conversations and letters{manifest ? <>, <Fig k="years.first" v={manifest.years[0]} fmt="year" />–<Fig k="years.last" v={manifest.years[1]} fmt="year" /></> : null} — as one cross-referenced library, with the songs of the ācāryas beside them. <em>Vāṇī</em> means the spoken and written word of the teacher. It is a private library: only readers approved by an administrator can open it.</span>} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Verses" tone="verses" value={<Fig k="counts.verses" v={c?.verses} />} sub={manifest ? <FigN k="verseBooks" v={manifest.verseBooks.length} one="verse book" many="verse books" /> : undefined} />
        <Stat label="Talk transcripts" tone="lectures" value={<Fig k="counts.lectures" v={c?.lectures} />} sub={F.recordings != null ? <FigN k="talks.recordings" v={F.recordings} one="recording" many="recordings" /> : "lectures & conversations"} />
        <Stat label="Letters" tone="letters" value={<Fig k="counts.letters" v={c?.letters} />} />
        <Stat label="Prose-book files" tone="books" value={<Fig k="counts.bookChapters" v={c?.bookChapters} />} sub={manifest?.prose ? <><FigN k="prose.chapters" v={manifest.prose.chapters} one="chapter" many="chapters" /> in <FigN k="prose.books" v={manifest.prose.books} one="book" many="books" /></> : manifest ? <FigN k="proseBooks" v={manifest.proseBooks.length} one="prose book" many="prose books" /> : undefined} />
        <Stat label="Songs" tone="songs" value={<Fig k="songs.files" v={F.songs} />} sub="of the ācāryas" />
        <Stat label="Source files" value={<Fig k="counts.files" v={c?.files} />} sub={<Link to={to.source()} className={cn("hover:text-accent", small)}>browse them →</Link>} />
      </div>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Each figure counts files of the source{F.addsUp ? "; the five collections add up to the files of the mirror" : ""}.
        {c ? <> The verses, talks, letters and books hold <Fig k="counts.words" v={c.words} fmt="compact" className="text-ink" /> words{F.songWords != null ? <>, the songs <Fig k="songs.words" v={F.songWords} fmt="compact" className="text-ink" /></> : null}.</> : null}
      </p>

      <section className="mt-12" aria-labelledby="collections">
        <h2 id="collections" className="h-section scroll-mt-24">The collections</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><BookOpen aria-hidden className="size-5 text-verses" />Verse books</h3>
            <p className="mt-2 max-w-prose text-sm text-muted">Each verse is one file with Devanagari, transliteration, word-for-word synonyms, translation and purport.</p>
            <ul className="mt-4 divide-y divide-line text-sm">
              {(manifest?.verseBooks ?? []).map((b) => (
                <li key={b.book} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
                  <Link to={to.book(b.book)} className={cn("text-ink hover:text-accent", lineLink)}>{b.title}</Link>
                  <span className="text-muted"><Fig k={`verseBook.${b.book}.verses`} v={b.verses} /> verses · <Fig k={`verseBook.${b.book}.divisions`} v={b.divisions} /> ch. · <Fig k={`verseBook.${b.book}.words`} v={b.words} fmt="compact" /> words</span>
                </li>
              ))}
              {!manifest && <li className="py-2 text-faint">Loading…</li>}
            </ul>
          </div>
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><Library aria-hidden className="size-5 text-books" />Prose books</h3>
            <p className="mt-2 max-w-prose text-sm text-muted">Chapter-by-chapter texts, with every scripture citation linked to its verse.</p>
            <ul className="mt-4 grid grid-cols-1 gap-x-6 text-sm sm:grid-cols-2">
              {(manifest?.proseBooks ?? []).map((b) => (
                <li key={b.code} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 max-sm:py-0">
                  <Link to={to.proseBook(b.code)} className={cn("min-w-0 text-ink hover:text-accent", lineLink)}>{b.title}</Link>
                  <span className="shrink-0 text-faint">{b.numbered == null ? <><Fig k={`proseBook.${b.code}.chapters`} v={b.chapters} /> ch.</>
                    : <>{b.numbered > 0 ? <><Fig k={`proseBook.${b.code}.numbered`} v={b.numbered} /> ch.</> : null}{b.numbered !== b.chapters ? <>{b.numbered > 0 ? " · " : ""}<FigN k={`proseBook.${b.code}.chapters`} v={b.chapters} one="file" many="files" /></> : null}</>}</span>
                </li>
              ))}
              {!manifest && <li className="py-2 text-faint">Loading…</li>}
            </ul>
          </div>
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><Mic aria-hidden className="size-5 text-lectures" />Talks</h3>
            <p className="mt-2 max-w-prose text-sm text-muted">
              <Fig k="counts.lectures" v={c?.lectures} className="text-ink" /> transcripts{words?.lectures ? <> (<Fig k="words.lectures" v={words.lectures} fmt="compact" /> words)</> : null}, divided into segments with speaker turns preserved — classes, morning walks, room conversations, interviews.
              {c?.qa ? <> <Fig k="counts.qa" v={c.qa} className="text-ink" /> audience questions are indexed with their answers.</> : null}
            </p>
            <Link to={to.lectures()} className={cn("mt-3 text-sm text-accent hover:underline", lineLink)}>Browse the talks <ArrowRight aria-hidden className="size-4" /></Link>
          </div>
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><Mail aria-hidden className="size-5 text-letters" />Letters</h3>
            <p className="mt-2 max-w-prose text-sm text-muted">
              <Fig k="counts.letters" v={c?.letters} className="text-ink" /> letters{words?.letters ? <> (<Fig k="words.letters" v={words.letters} fmt="compact" /> words)</> : null} to <Fig k="letters.recipients" v={F.recipients} className="text-ink" /> recipients, written from <Fig k="letters.places" v={F.letterPlaces} className="text-ink" /> places.
              {F.noDate != null && F.yearOnly != null && stats ? <>{" "}<Fig k="letters.noDate" v={F.noDate} /> carry no date{F.yearOnly > 0 ? <> and <Fig k="letters.yearOnly" v={F.yearOnly} /> only the year</> : null}; the letter being answered is not yet identified for <Fig k="letters.unresolvedReplies" v={stats.quality.unresolvedReplies} />.</> : null}
            </p>
            <Link to={to.letters()} className={cn("mt-3 text-sm text-accent hover:underline", lineLink)}>Browse the letters <ArrowRight aria-hidden className="size-4" /></Link>
          </div>
          <div className="card p-5 sm:p-6 lg:col-span-2">
            <h3 className="h-card flex items-center gap-2"><Music aria-hidden className="size-5 text-songs" />Songs of the ācāryas</h3>
            <p className="mt-2 max-w-prose text-sm text-muted">
              <Fig k="songs.files" v={F.songs} className="text-ink" /> songs of the ācāryas and other poets, one file each: the lyric with its English rendering{stats?.songs ? <> — <Fig k="songs.stanzas" v={stats.songs.stanzas} /> stanzas by <Fig k="songs.authors" v={stats.songs.authors} /> named authors in <Fig k="songs.songbooks" v={stats.songs.songbooks} /> songbooks</> : null}. Their files do not name the translator of the English, so the songs are kept as reference (tier S5, below).
            </p>
            <Link to={to.songs()} className={cn("mt-3 text-sm text-accent hover:underline", lineLink)}>Browse the songs <ArrowRight aria-hidden className="size-4" /></Link>
          </div>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="authority">
        <h2 id="authority" className="h-section scroll-mt-24">Authority tiers</h2>
        <p className="mt-2 max-w-2xl text-muted">
          Not every kind of text is meant to be read in the same way. Each source file carries an <code className="font-mono text-sm text-ink">authority_profile</code> saying how it should be weighed. The counts come from the index; the properties under each tier are read live from a real file of that tier.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Tier code="P0A" title="Books" Icon={BookOpen} tone="text-verses" files={a?.P0A} profile={verse?.authority_profile}
            sample={topVerse ? { label: verseLabel(topVerse), path: rawPath.verse(topVerse) } : null}>
            The published books — verses with translation and purport, and the prose books. Written and reviewed for publication, they are the primary statement of the philosophy and need the least additional context.
          </Tier>
          <Tier code="P0B" title="Lectures" Icon={Mic} tone="text-lectures" files={a?.P0B} profile={lecture?.authority_profile}
            sample={{ label: SAMPLE_LECTURE, path: rawPath.lecture(SAMPLE_LECTURE, "BG") }}>
            Spoken teaching, transcribed. Addressed to a particular audience on a particular day, so it supports and illuminates the books and is to be read with its setting in view.
          </Tier>
          <Tier code="P0C" title="Conversations" Icon={MessagesSquare} tone="text-lectures" files={a?.P0C} profile={convo?.authority_profile}
            sample={{ label: SAMPLE_CONVO, path: rawPath.lecture(SAMPLE_CONVO, "CONV") }}>
            Room conversations, morning walks and interviews. Several voices are present; every speaker turn is marked, and what guests and disciples say is context, not teaching.
          </Tier>
          <Tier code="P0D" title="Letters" Icon={Mail} tone="text-letters" files={a?.P0D} profile={letter?.authority_profile}
            sample={{ label: SAMPLE_LETTER, path: rawPath.letter(SAMPLE_LETTER) }}>
            Personal correspondence. Instructions were often given to one person in one situation, so letters carry the highest context sensitivity: consider who was addressed, when, and why, before generalising.
          </Tier>
        </div>
        <h3 className="h-card mt-8">Not Śrīla Prabhupāda’s own words</h3>
        <p className="mt-1 max-w-2xl text-sm text-muted">Some files in the mirror are by other authors or other hands. Where the data marks them, the site shows them under their own tier, apart from his teaching.</p>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {a?.D1 ? (
            <Tier code="D1" title="Disciple translation" Icon={BookOpen} tone="text-muted" files={a.D1} profile={d1?.authority_profile}
              sample={{ label: verseLabel(SAMPLE_D1), path: rawPath.verse(SAMPLE_D1) }}>
              Verses of the Śrīmad-Bhāgavatam completed by disciples after Śrīla Prabhupāda’s own translation ends; the edition note in each file says exactly where.
            </Tier>
          ) : null}
          {a?.A1 ? (
            <Tier code="A1" title="Academic foreword" Icon={Library} tone="text-muted" files={a.A1} profile={a1?.authority_profile}
              sample={{ label: "BG_FOREWORD_DIMOCK", path: rawPath.prose("BG_FRONT_MATTER", "BG_FOREWORD_DIMOCK") }}>
              Front matter written by a scholar for the published book — kept for historical context only.
            </Tier>
          ) : null}
          <Tier code="S5" title="Songs: reference" Icon={Music} tone="text-songs" files={songTier} profile={song?.authority_profile}
            sample={{ label: SAMPLE_SONG, path: songPath }}>
            The English renderings of the songs, by a translator the files do not name. Reference only: as the properties below say, they can neither define nor support a point of siddhānta.
          </Tier>
        </div>
        {otherCodes.length > 0 && <p className="mt-3 text-sm text-muted">Other authority codes present in the files: {otherCodes.map(([k, n], i) => <span key={k}>{i > 0 ? ", " : ""}<span data-id="">{k}</span> (<Fig k={`tier.${k}`} v={n} />)</span>)}.</p>}
        {verifiedTotal > 0 && (
          <p className="mt-3 max-w-2xl text-sm text-muted">
            Verification status of the {verifiedTotal === fourCollections ? "verse, talk, letter and book files" : "files counted in the index"}: {Object.entries(verification).sort((x, y) => y[1] - x[1]).map(([k, n], i) => <span key={k}>{i > 0 ? " · " : ""}<span className="text-ink">{pretty(k)}</span> <Fig k={`verification.${k}`} v={n} /></span>)}{stats?.songs?.verification ? <>; of the songs: {Object.entries(stats.songs.verification).sort((x, y) => y[1] - x[1]).map(([k, n], i) => <span key={k}>{i > 0 ? " · " : ""}<span className="text-ink">{pretty(k)}</span> <Fig k={`songs.verification.${k}`} v={n} /></span>)}</> : null}.
          </p>
        )}
      </section>

      <section className="mt-12" aria-labelledby="knowledge">
        <h2 id="knowledge" className="h-section scroll-mt-24">The knowledge layer</h2>
        <KgNotice className="mt-3 max-w-2xl" />
        <p className="mt-3 max-w-2xl text-muted">
          Beside the texts, the library shows a study layer that an AI model extracted from them: concepts, claims, questions and answers, analogies, instructions, stories and short summaries. Its files come from the same source repository (stage 4{F.kg?.commit ? <>, commit <code className="font-mono text-sm text-ink" data-fig-text="kg.commit" data-value={F.kg.commit}>{F.kg.commit.slice(0, 7)}</code></> : null}){F.kg ? <>: <Fig k="kg.files" v={F.kg.files} className="text-ink" /> knowledge files cover <Fig k="kg.covered" v={F.kg.covered} className="text-ink" /> of the <Fig k="kg.sources" v={F.kg.sources} /> source files{F.kg.waiting > 0 ? <>; <Fig k="kg.waiting" v={F.kg.waiting} /> have none yet{F.kg.songs != null && F.kg.songsWaiting === F.kg.songs && F.kg.songs > 0 ? <>, among them all <Fig k="kg.songsWaiting" v={F.kg.songsWaiting} /> songs</> : null}</> : null}</> : null}.
        </p>
        <p className="mt-3 max-w-2xl text-muted">
          Everything in it is AI-extracted and pending review. It is a study aid, not the words of Śrīla Prabhupāda: it is never shown as a quotation, it always carries that notice, and every item links to the passage it was drawn from — read the passage.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={kgTo.hub()} className="btn btn-sm max-sm:h-11"><Sparkles aria-hidden className="size-4" />The knowledge layer</Link>
          <Link to={kgTo.review()} className="btn btn-sm max-sm:h-11">Review status</Link>
          <Link to={s4To.dashboard()} className="btn btn-sm max-sm:h-11">Extraction coverage</Link>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="sync">
        <h2 id="sync" className="h-section scroll-mt-24">How syncing works</h2>
        <p className="mt-2 max-w-2xl text-muted">The site never edits a text. It keeps an exact copy of the source files and builds everything else from that copy.</p>
        <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Step n={1} Icon={GitCommitHorizontal} title="Mirror">
            The stage-3 files (the texts) and the stage-4 files (the knowledge layer) are copied byte for byte from the source repository{manifest ? <> (<code className="font-mono text-xs text-ink" data-id="">{manifest.source.repo}</code>{manifest.source.commit ? <>, texts at commit <code className="font-mono text-xs text-ink" data-fig-text="source.commit" data-value={manifest.source.commit}>{manifest.source.commit.slice(0, 7)}</code>{manifest.source.commitDate ? <> of <span data-fig-text="source.commitDate" data-value={utcDay(manifest.source.commitDate) ?? ""}>{fmtDate(utcDay(manifest.source.commitDate))}</span></> : null}</> : null})</> : null}. You can open any text file in the <Link to={to.source()} className="text-accent underline">source browser</Link> and check its SHA-256.
          </Step>
          <Step n={2} Icon={Database} title="Index">
            A script reads the mirror and generates small JSON indexes — tables of contents, cross-references, places, people, the calendar, the dictionary{manifest ? <> — last built <span data-fig-text="index.generatedAt" data-value={utcDay(manifest.generatedAt) ?? ""}>{fmtDate(utcDay(manifest.generatedAt))}</span></> : null}. They are derived data and can always be rebuilt.
          </Step>
          <Step n={3} Icon={Braces} title="Render">
            Pages read the indexes to find things and the original files to show them. Each sync is logged in <Link to={to.whatsNew()} className="text-accent underline">What’s new</Link>, and the same JSON files are described under <Link to={to.openData()} className="text-accent underline">Data files</Link>.
          </Step>
        </ol>
      </section>

      <section className="card mt-12 flex flex-wrap items-start gap-4 p-5 sm:p-6">
        <ShieldCheck aria-hidden className="size-6 shrink-0 text-success" />
        <div className="min-w-0 max-w-prose flex-1 space-y-2 text-sm leading-relaxed text-muted">
          <p><span className="font-medium text-ink">Texts © The Bhaktivedanta Book Trust International, Inc.</span> All rights reserved. The source files are shown unaltered; indexes, links and visualisations are generated from them and add no word to the texts. The one addition is the knowledge layer — AI-extracted, pending review, always labelled and never shown as a quotation.</p>
          <p className="flex items-start gap-2"><Lock aria-hidden className="mt-0.5 size-4 shrink-0 text-faint" /><span>A private library: the server gives its pages and files only to readers approved by an administrator.</span></p>
        </div>
      </section>
    </Page>
  );
}
