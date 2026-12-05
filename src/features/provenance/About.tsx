import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, BookOpen, Braces, Database, GitCommitHorizontal, Library, Mail, MessagesSquare, Mic, ShieldCheck } from "lucide-react";
import { useLecture, useLetter, useManifest, useProse, useStats, useVerse } from "@/lib/data";
import { fmtDate, rawPath, to, verseLabel } from "@/lib/refs";
import { Page, PageHeader, Stat, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";

const SAMPLE_LECTURE = "660530_BG_3_21_NEW_YORK";
const SAMPLE_LETTER = "LTR_19730109_MR_ROBERT_KEENE_001";
const SAMPLE_CONVO = "730101_CONV_BOMBAY";
const SAMPLE_D1 = "SB_10_13_044";
/** Numbers that have not loaded yet are shown as a dash — never as 0. */
const n = (v: number | undefined | null) => (v == null ? "—" : nf(v));
const k = (v: number | undefined | null) => (v == null ? "—" : compact(v));
const pretty = (v: unknown) => (typeof v === "boolean" ? (v ? "yes" : "no") : v == null ? "—" : String(v).replace(/_/g, " "));
const FIELDS: [string, string][] = [
  ["author_attribution", "Attributed to"], ["source_edition", "Edition"], ["siddhanta_weight", "Weight"], ["can_define_siddhanta", "Can define siddhānta"], ["can_support_siddhanta", "Can support siddhānta"],
  ["default_context_sensitivity", "Context sensitivity"], ["default_requires_context_check", "Needs context check"], ["default_requires_senior_review", "Needs senior review"],
  ["verification_status", "Verification"],
];

function Tier({ code, title, Icon, tone, files, profile, sample, children }: {
  code: string; title: string; Icon: typeof BookOpen; tone: string; files: number | undefined;
  profile: Record<string, unknown> | undefined; sample: { label: string; path: string } | null; children: ReactNode;
}) {
  return (
    <article className="card flex flex-col p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl bg-raised", tone)}><Icon className="size-5" /></span>
        <div className="min-w-0">
          <div className={cn("font-mono text-sm font-semibold", tone)}>{code}</div>
          <h3 className="h-card">{title}</h3>
        </div>
        {files != null && <div className="ml-auto shrink-0 pl-2 text-right"><div className="font-display text-2xl font-semibold tabular-nums">{nf(files)}</div><div className="text-xs text-faint">files</div></div>}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">{children}</p>
      {profile && (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-line pt-4 text-sm">
          {FIELDS.filter(([k]) => k in profile).map(([k, label]) => (
            <div key={k} className="contents"><dt className="text-faint">{label}</dt><dd className="min-w-0 text-right font-medium text-ink [overflow-wrap:anywhere]">{k === "author_attribution" || k === "source_edition" ? String(profile[k] ?? "—") : pretty(profile[k])}</dd></div>
          ))}
        </dl>
      )}
      {sample && (
        <p className="mt-auto pt-4 text-xs text-faint">
          {profile ? "As recorded in" : "Example file:"} <Link to={to.source(sample.path)} className="underline decoration-dotted hover:text-accent">{sample.label}</Link>
        </p>
      )}
    </article>
  );
}

function Step({ n, Icon, title, children }: { n: number; Icon: typeof BookOpen; title: string; children: ReactNode }) {
  return (
    <li className="card relative p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-full bg-accent font-display text-sm font-semibold text-accent-ink">{n}</span>
        <Icon className="size-5 text-accent" /><h3 className="h-card">{title}</h3>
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

export default function About() {
  const manifest = useManifest().data;
  const stats = useStats().data;
  const topVerse = stats?.topCited[0]?.[0];
  const verse = useVerse(topVerse).data;
  const lecture = useLecture(SAMPLE_LECTURE, "BG").data;
  const letter = useLetter(SAMPLE_LETTER).data;
  const convo = useLecture(SAMPLE_CONVO, "CONV").data;
  const a0 = stats?.authority;
  const d1 = useVerse(a0?.D1 ? SAMPLE_D1 : undefined).data;
  const a1 = useProse(a0?.A1 ? "BG_FRONT_MATTER" : undefined, "BG_FOREWORD_DIMOCK").data;
  useEffect(() => { document.title = "About — Vāṇī Atlas"; }, []);
  useFragment([manifest, stats]);
  const c = manifest?.counts;
  const a = stats?.authority;
  const words = stats?.wordsByCollection;
  const known = ["P0A", "P0B", "P0C", "P0D", "D1", "A1"];
  const otherCodes = Object.entries(a ?? {}).filter(([k]) => !known.includes(k));

  return (
    <Page>
      <PageHeader eyebrow="About" title="One body of teaching, fully connected"
        lede={<>Vāṇī Atlas presents the recorded teachings of His Divine Grace A.C. Bhaktivedanta Swami Prabhupāda — his books, lectures, conversations and letters{manifest ? <>, {manifest.years[0]}–{manifest.years[1]}</> : null} — as a single, cross-referenced corpus. <em>Vāṇī</em> means the spoken and written word of the teacher.</>} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Verses" value={n(c?.verses)} sub={manifest ? `${manifest.verseBooks.length} verse books` : undefined} />
        <Stat label="Talks" value={n(c?.lectures)} sub="lectures & conversations" />
        <Stat label="Letters" value={n(c?.letters)} />
        <Stat label="Book chapters" value={n(c?.bookChapters)} sub={manifest ? `${manifest.proseBooks.length} prose books` : undefined} />
        <Stat label="Words" value={k(c?.words)} sub="in the source files" />
        <Stat label="Source files" value={n(c?.files)} sub={<Link to={to.source()} className="hover:text-accent">browse them →</Link>} />
      </div>

      <section className="mt-12" aria-labelledby="collections">
        <h2 id="collections" className="h-section scroll-mt-24">The collections</h2>
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><BookOpen className="size-5 text-verses" />Verse books</h3>
            <p className="mt-2 text-sm text-muted">Each verse is one file with Devanagari, transliteration, word-for-word synonyms, translation and purport.</p>
            <ul className="mt-4 divide-y divide-line text-sm">
              {(manifest?.verseBooks ?? []).map((b) => (
                <li key={b.book} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
                  <Link to={to.book(b.book)} className="text-ink hover:text-accent">{b.title}</Link>
                  <span className="tabular-nums text-muted">{nf(b.verses)} verses · {nf(b.divisions)} ch. · {compact(b.words)} words</span>
                </li>
              ))}
              {!manifest && <li className="py-2 text-faint">Loading…</li>}
            </ul>
          </div>
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><Library className="size-5 text-books" />Prose books</h3>
            <p className="mt-2 text-sm text-muted">Chapter-by-chapter texts, with every scripture citation linked to its verse.</p>
            <ul className="mt-4 grid grid-cols-1 gap-x-6 text-sm sm:grid-cols-2">
              {(manifest?.proseBooks ?? []).map((b) => (
                <li key={b.code} className="flex items-baseline justify-between gap-3 border-b border-line py-1.5">
                  <Link to={to.proseBook(b.code)} className="min-w-0 text-ink hover:text-accent">{b.title}</Link>
                  <span className="shrink-0 tabular-nums text-faint">{nf(b.chapters)} ch.</span>
                </li>
              ))}
              {!manifest && <li className="py-2 text-faint">Loading…</li>}
            </ul>
          </div>
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><Mic className="size-5 text-lectures" />Talks</h3>
            <p className="mt-2 text-sm text-muted">
              <span className="tabular-nums text-ink">{n(c?.lectures)}</span> transcripts{words?.lectures ? <> ({compact(words.lectures)} words)</> : null}, divided into segments with speaker turns preserved — classes, morning walks, room conversations, interviews.
              {c?.qa ? <> <span className="tabular-nums text-ink">{nf(c.qa)}</span> audience questions are indexed with their answers.</> : null}
            </p>
            <Link to={to.lectures()} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">Browse the talks <ArrowRight className="size-4" /></Link>
          </div>
          <div className="card p-5 sm:p-6">
            <h3 className="h-card flex items-center gap-2"><Mail className="size-5 text-letters" />Letters</h3>
            <p className="mt-2 text-sm text-muted">
              <span className="tabular-nums text-ink">{n(c?.letters)}</span> letters{words?.letters ? <> ({compact(words.letters)} words)</> : null} to <span className="tabular-nums text-ink">{n(c?.people)}</span> people, written from <span className="tabular-nums text-ink">{n(c?.places)}</span> places.
              {stats?.quality ? <> {nf(stats.quality.undatedLetters)} are undated, and the letter being answered is not yet identified for {nf(stats.quality.unresolvedReplies)}.</> : null}
            </p>
            <Link to={to.letters()} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">Browse the letters <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="authority">
        <h2 id="authority" className="h-section scroll-mt-24">Authority tiers</h2>
        <p className="mt-2 max-w-3xl text-muted">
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
        {(a?.D1 || a?.A1) ? (
          <>
            <h3 className="h-card mt-8">Not Śrīla Prabhupāda’s own words</h3>
            <p className="mt-1 max-w-3xl text-sm text-muted">A small number of files in the mirror are by other authors. They are marked as such in the data and are never presented as his teaching.</p>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {a?.D1 ? (
                <Tier code="D1" title="Disciple translation" Icon={BookOpen} tone="text-books" files={a.D1} profile={d1?.authority_profile}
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
            </div>
          </>
        ) : null}
        {otherCodes.length > 0 && <p className="mt-3 text-sm text-muted">Other authority codes present in the files: {otherCodes.map(([k, n]) => `${k} (${nf(n)})`).join(", ")}.</p>}
        {stats?.verification && Object.keys(stats.verification).length > 0 && (
          <p className="mt-3 text-sm text-muted">
            Verification status across the files: {Object.entries(stats.verification).sort((x, y) => y[1] - x[1]).map(([k, n], i) => <span key={k}>{i > 0 ? " · " : ""}<span className="text-ink">{pretty(k)}</span> <span className="tabular-nums">{nf(n)}</span></span>)}.
          </p>
        )}
      </section>

      <section className="mt-12" aria-labelledby="sync">
        <h2 id="sync" className="h-section scroll-mt-24">How syncing works</h2>
        <p className="mt-2 max-w-3xl text-muted">The site never edits a text. It keeps an exact copy of the source files and builds everything else from that copy.</p>
        <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Step n={1} Icon={GitCommitHorizontal} title="Mirror">
            The stage-3 files are copied byte for byte from the source repository{manifest ? <> (<code className="font-mono text-xs text-ink">{manifest.source.repo}</code>{manifest.source.commit ? <>, commit <code className="font-mono text-xs text-ink">{manifest.source.commit.slice(0, 7)}</code>{manifest.source.commitDate ? <> of {fmtDate(manifest.source.commitDate.slice(0, 10))}</> : null}</> : null})</> : null}. You can open any of them in the <Link to={to.source()} className="text-accent underline">source browser</Link> and check its SHA-256.
          </Step>
          <Step n={2} Icon={Database} title="Index">
            A script reads the mirror and generates small JSON indexes — tables of contents, cross-references, places, people, the calendar, the dictionary{manifest ? <> — last built {fmtDate(manifest.generatedAt.slice(0, 10))}</> : null}. They are derived data and can always be rebuilt.
          </Step>
          <Step n={3} Icon={Braces} title="Render">
            Pages read the indexes to find things and the original files to show them. Each sync is logged in <Link to={to.whatsNew()} className="text-accent underline">What’s new</Link>, and the same JSON files are described under <Link to={to.openData()} className="text-accent underline">Data files</Link>.
          </Step>
        </ol>
      </section>

      <section className="card mt-12 flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <ShieldCheck className="size-6 shrink-0 text-success" />
        <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted">
          <span className="font-medium text-ink">Texts © The Bhaktivedanta Book Trust International, Inc.</span> All rights reserved. The source files are shown unaltered; indexes, links and visualisations are generated from them and add nothing to the text.
        </p>
      </section>
    </Page>
  );
}
