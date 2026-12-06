import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { animate, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  ArrowRight, ArrowUpRight, BookOpen, Compass, Globe, History, Languages, Library, Loader2, Mail,
  MessageCircleQuestion, Mic, Music, Route, Search, ShieldCheck, Shuffle, Sparkles, Users, type LucideIcon,
} from "lucide-react";
import { getJSON, indexUrl, useCiteCounts, useManifest, useStats, useVerse } from "@/lib/data";
import { kgTo, useKgManifest } from "@/lib/kg";
import { BOOK_TITLES, fmtDate, to, verseBook, verseLabel } from "@/lib/refs";
import { useUi } from "@/lib/store";
import { compact, ErrorState, nf, SectionTitle } from "@/components/ui";
import { Inline } from "@/components/RichText";
import { cn } from "@/lib/cn";
import type * as T from "@/lib/types";
import { Constellation } from "./Constellation";
import { FrontDoor } from "./FrontDoor";
import { KgNotice } from "@/features/kg/KgNotice";
import { headingOnly } from "@/features/reader/proseText";
import { GROUPS as JOURNEY_GROUPS } from "@/features/journeys/parts";
import { hasFiguresFile, useFiguresFile } from "@/features/provenance/figures";
import { CorpusPulseEmbed, OnThisDayEmbed, PipelineTeaserEmbed, SongsTeaserEmbed } from "./embeds";
import { ShortcutKey } from "@/components/shell/keys";

/* ------------------------------------------------------------------ helpers */

/** The five collections the home page shows, and accent for everything else (design rule R2: the menus use the same). */
type Tone = "verses" | "lectures" | "letters" | "books" | "songs" | "accent";
/** Literal class names so Tailwind can see them. */
const TONE: Record<Tone, { text: string; soft: string; ring: string; bar: string; dot: string }> = {
  verses: { text: "text-verses", soft: "bg-verses/12", ring: "hover:border-verses/60", bar: "bg-verses", dot: "bg-verses" },
  lectures: { text: "text-lectures", soft: "bg-lectures/12", ring: "hover:border-lectures/60", bar: "bg-lectures", dot: "bg-lectures" },
  letters: { text: "text-letters", soft: "bg-letters/12", ring: "hover:border-letters/60", bar: "bg-letters", dot: "bg-letters" },
  books: { text: "text-books", soft: "bg-books/12", ring: "hover:border-books/60", bar: "bg-books", dot: "bg-books" },
  songs: { text: "text-songs", soft: "bg-songs/12", ring: "hover:border-songs/60", bar: "bg-songs", dot: "bg-songs" },
  accent: { text: "text-accent", soft: "bg-accent-soft", ring: "hover:border-accent/60", bar: "bg-accent", dot: "bg-accent" },
};

/** Counts up to `value` once it is known; jumps straight to the value under reduced motion. */
function Counter({ value, format = nf }: { value: number | undefined; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (value == null) { el.textContent = "—"; return; }
    if (reduce) { el.textContent = format(value); return; }
    const ctl = animate(0, value, { duration: 1.8, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => { el.textContent = format(Math.round(v)); } });
    return () => ctl.stop();
  }, [value, reduce, format]);
  return <span ref={ref} className="tabular-nums" aria-label={value == null ? undefined : format(value)}>—</span>;
}

const fadeUp = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
};

/** Days since the Unix epoch for the reader's local calendar date — the seed of "verse of the day". */
function localDayNumber(d = new Date()) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); }

const pick = <X,>(a: X[]): X => a[Math.floor(Math.random() * a.length)];
/** Songs: the manifest's own count where the index gives one; else the source files that belong to none of the other
 *  four collections (counts.files = verses + lectures + letters + bookChapters + songs: src/lib/types.ts). */
const songsOf = (c: T.Manifest["counts"] | undefined) => (c == null ? undefined : c.songs ?? Math.max(0, c.files - c.verses - c.lectures - c.letters - c.bookChapters));
/** The i-th day of a cycle that visits each of `n` places once, in a scattered order: a step coprime with `n`. */
function cycleIndex(day: number, n: number) {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const step = [7919, 6007, 4999, 3001, 1009, 101, 1].find((p) => gcd(p, n) === 1) ?? 1;
  return ((day % n) * step) % n;
}
/** Fetch an index file through the shared query cache (same keys as the hooks in lib/data). */
const fetchIndex = <R,>(qc: QueryClient, p: string) =>
  qc.fetchQuery<R>({ queryKey: ["index", p], queryFn: () => getJSON<R>(indexUrl(p)), staleTime: Infinity });

/* ------------------------------------------------------------------ hero */

/** The talks as the talks list counts them: recordings, a recording the source keeps in two files counted once
 *  (figures.json "talks"). An index written before that file existed has only the files: then they are called so. */
interface TalkCount { value: number | undefined; files: boolean }
function useTalkCount(manifest: T.Manifest | undefined): TalkCount {
  const has = hasFiguresFile(manifest);
  const q = useFiguresFile(has);
  const recordings = q.data?.figures?.talks?.value;
  if (recordings != null) return { value: recordings, files: false };
  if (manifest && (!has || q.isError || q.data === null)) return { value: manifest.counts.lectures, files: true };
  return { value: undefined, files: false };
}

function Hero({ manifest, talks, quick, failed, onRetry }: { manifest: T.Manifest | undefined; talks: TalkCount; quick: string[]; failed: boolean; onRetry: () => void }) {
  const setPalette = useUi((s) => s.setPaletteOpen);
  const c = manifest?.counts;
  const years = manifest?.years;
  // the five collections, and the places; a dot only where the figure is a collection's (the words: "Where the words are")
  const counters: { label: string; value: number | undefined; tone?: Tone; format?: (n: number) => string }[] = [
    { label: "Verses", value: c?.verses, tone: "verses" },
    { label: talks.files ? "Talk files" : "Talks", value: talks.value, tone: "lectures" },
    { label: "Letters", value: c?.letters, tone: "letters" },
    { label: "Book chapters", value: manifest?.prose?.chapters ?? c?.bookChapters, tone: "books" },   // chapters as /books counts them (A10c-03)
    { label: "Songs", value: songsOf(c), tone: "songs" },
    { label: "Places", value: c?.places },
  ];
  return (
    <section className="relative isolate overflow-hidden border-b border-line">
      <Constellation className="absolute inset-0 -z-10 size-full" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(ellipse 75% 60% at 50% -5%, color-mix(in oklab, var(--accent) 24%, transparent), transparent 70%)" }} />
      <div aria-hidden className="deva pointer-events-none absolute inset-x-0 top-6 -z-10 select-none text-center text-[34vw] font-semibold leading-none text-ink/[0.035] sm:top-8 sm:text-[22vw]">वाणी</div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-28 bg-gradient-to-b from-transparent to-bg" />

      <div className="mx-auto max-w-5xl px-4 pb-12 pt-14 text-center sm:px-6 sm:pb-16 sm:pt-24">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface/70 px-3 py-1 text-xs font-medium uppercase tracking-[0.06em] text-muted backdrop-blur max-[359px]:whitespace-normal sm:tracking-[0.16em]">
          <Sparkles className="size-3.5 text-accent" />
          The complete teachings{years ? <span className="tabular-nums"> · {years[0]}–{years[1]}</span> : null}
        </motion.div>

        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.05 }}
          className="mt-6 bg-gradient-to-br from-ink via-ink to-accent bg-clip-text font-display text-6xl font-semibold leading-[0.95] tracking-tight text-transparent sm:text-8xl lg:text-9xl">
          Vāṇī Atlas
        </motion.h1>

        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15 }}
          className="mx-auto mt-6 max-w-2xl text-balance font-serif text-xl leading-relaxed text-muted sm:text-2xl">
          Every verse, lecture, conversation and letter of <span className="whitespace-nowrap text-ink">Śrīla Prabhupāda</span> — connected.
        </motion.p>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.25 }} className="mx-auto mt-9 max-w-2xl">
          {/* named by the words it shows (WCAG 2.5.3 Label in Name, finding A9b-12) */}
          <button type="button" onClick={() => setPalette(true)} aria-keyshortcuts="Meta+K Control+K"
            className="group flex w-full items-center gap-3 rounded-2xl border border-line bg-surface/90 px-4 py-4 text-left shadow-[0_18px_60px_-28px_var(--accent)] backdrop-blur transition hover:border-accent/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-5 sm:py-5">
            <Search className="size-5 shrink-0 text-accent" />
            {/* wraps rather than being cut on a narrow phone or with wider text spacing (WCAG 1.4.12) */}
            <span className="min-w-0 flex-1 text-base text-faint [overflow-wrap:anywhere] sm:text-lg">Search, or jump to “Bg. 2.13”, a place, a person…</span>
            <ShortcutKey className="hidden shrink-0 sm:inline-flex" />
            <ArrowRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-accent" />
          </button>
          {quick.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="text-faint">Most cited:</span>
              {quick.map((id) => (
                <Link key={id} to={to.verse(id)} className="touch-target rounded-full border border-line bg-surface/70 px-3 py-1 text-muted backdrop-blur transition hover:border-accent/60 hover:text-accent">
                  {verseLabel(id)}
                </Link>
              ))}
            </div>
          )}
        </motion.div>

        <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.4 }}
          className="mx-auto mt-12 grid max-w-4xl grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
          {counters.map((k) => (
            <div key={k.label} className="flex flex-col items-center">
              <dd className="font-display text-3xl font-semibold text-ink sm:text-4xl"><Counter value={k.value} format={k.format} /></dd>
              <dt className="mt-1 flex items-center justify-center gap-1.5 text-center text-xs uppercase tracking-wider text-muted">
                {k.tone && <span className={cn("size-1.5 shrink-0 rounded-full", TONE[k.tone].dot)} />}{k.label}
              </dt>
            </div>
          ))}
        </motion.dl>
        {/* without its index the page has no figures and no verse: say so once, here, instead of dashes and grey bars */}
        {failed && (
          <p role="alert" className="mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-2xl border border-line bg-surface/90 px-4 py-3 text-sm text-muted backdrop-blur">
            The library’s index could not be loaded just now.
            <button type="button" onClick={onRetry} className="btn btn-sm">Try again</button>
          </p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ continue reading, or where to begin: FrontDoor.tsx */

/* ------------------------------------------------------------------ verse of the day */

/** Where the verse of the day comes from: the verses that are cited elsewhere in the corpus (index/citecounts.json — some
 *  1,700 verses of all five books), each coming round once in as many days, in a scattered order fixed by the reader's own
 *  calendar date. Only if that file cannot be had: the 200 most-cited verses of stats.json, in their order (the old rule). */
interface VerseSource { pool: [string, number][]; from: "cited" | "top" }
function VerseOfTheDay({ source, failed, onRetry }: { source: VerseSource | undefined; failed: boolean; onRetry: () => void }) {
  const entry = useMemo(() => {
    if (!source?.pool.length) return undefined;
    const day = localDayNumber();
    return source.pool[source.from === "cited" ? cycleIndex(day, source.pool.length) : day % source.pool.length];
  }, [source]);
  const id = entry?.[0];
  const v = useVerse(id);
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <motion.article {...fadeUp} className="card relative overflow-hidden p-4 sm:p-9">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-verses/10 blur-3xl" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-verses">Verse of the day</div>
        <div className="text-xs text-faint">{today}</div>
      </div>
      {!id ? (
        failed ? (
          <div className="mt-6"><ErrorState error="The list of verses could not be loaded." title="Today’s verse could not be chosen just now." onRetry={onRetry} /></div>
        ) : (
          <div className="mt-6 space-y-3" aria-busy="true">
            <div className="h-6 w-2/3 animate-pulse rounded bg-raised" /><div className="h-6 w-1/2 animate-pulse rounded bg-raised" />
            <div className="h-20 animate-pulse rounded bg-raised" />
          </div>
        )
      ) : (
        <>
          <h2 className="mt-3 h-section">
            <Link to={to.verse(id)} className="touch-target hover:text-accent">{verseLabel(id)}</Link>
            <span className="ml-3 align-middle font-sans text-sm font-normal text-muted">{BOOK_TITLES[verseBook(id)]}</span>
          </h2>
          {v.isLoading && <div className="mt-6 h-40 animate-pulse rounded-xl bg-raised" aria-busy="true" />}
          {v.isError && <p className="mt-6 text-sm text-muted">The verse text could not be loaded just now — <Link to={to.verse(id)} className="text-accent underline">open the verse page</Link>.</p>}
          {v.data && (
            <>
              {v.data.verse_text_devanagari && (
                <p lang={/[ঀ-৿]/.test(v.data.verse_text_devanagari) ? "bn" : "sa"} className={cn(/[ঀ-৿]/.test(v.data.verse_text_devanagari) ? "beng" : "deva", "mt-6 whitespace-pre-line text-center text-[length:calc(1.25rem*var(--reading-scale,1))] text-ink sm:text-[length:calc(1.5rem*var(--reading-scale,1))]")}>{v.data.verse_text_devanagari}</p>
              )}
              {v.data.verse_text_iast && (
                <p lang="sa-Latn" className="mt-4 whitespace-pre-line text-center font-serif text-[length:calc(1rem*var(--reading-scale,1))] italic text-muted">{v.data.verse_text_iast}</p>
              )}
              <blockquote className="mt-6 border-verses/70 font-serif text-[length:calc(1.0625rem*var(--reading-scale,1))] leading-relaxed text-ink sm:border-l-2 sm:pl-5 sm:text-[length:calc(1.25rem*var(--reading-scale,1))]">
                <Inline text={v.data.translation ?? ""} />
              </blockquote>
            </>
          )}
          {/* the page's one primary action is "Surprise me" (design rule R6); this card already carries the verses colour */}
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link to={to.verse(id)} className="btn">
              Read with purport <ArrowRight aria-hidden className="size-4" />
            </Link>
            <span className="text-muted">Cited <span className="font-semibold tabular-nums text-ink">{nf(entry![1])}</span> {entry![1] === 1 ? "time" : "times"} across the corpus</span>
          </div>
          <p className="mt-4 text-xs text-faint">
            {source!.from === "cited"
              ? <>A different verse each day, drawn in turn from the {nf(source!.pool.length)} verses of the five books that are cited elsewhere in the corpus.</>
              : <>A different verse each day, from the {nf(source!.pool.length)} most-cited verses.</>}
          </p>
        </>
      )}
    </motion.article>
  );
}

/* ------------------------------------------------------------------ surprise me */

type Drawn = "verse" | "talk" | "letter" | "chapter" | "song";
/** songs/index.json, as far as the draw needs it (a song printed in two songbooks is listed twice: `dup` names the other) */
interface SongList { songs: { id: string; dup?: string | null }[] }

function Surprise({ manifest }: { manifest: T.Manifest | undefined }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** One file of the kind, each as likely as any other — or null where that file is not a text of its own (the second file
   *  of a recording, a page that holds only a heading, a song printed in two songbooks): then the draw starts again, so
   *  that every text is as likely as every other. */
  const drawOne = useCallback(async (k: Drawn): Promise<string | null> => {
    if (k === "verse") {
      // the book by its number of verses, then a chapter by its size, then a verse
      const books = manifest?.verseBooks ?? [];
      let r = Math.random() * books.reduce((s, b) => s + b.verses, 0);
      const book = (books.find((b) => (r -= b.verses) <= 0) ?? books[0])?.book ?? "BG";
      const toc = await fetchIndex<T.VerseToc>(qc, `verses/toc/${book}.json`);
      const divs = toc.groups.flatMap((g) => g.divisions).filter((d) => d.count > 0);
      let r2 = Math.random() * divs.reduce((s, d) => s + d.count, 0);
      const div = divs.find((d) => (r2 -= d.count) <= 0) ?? divs[0];
      const ch = await fetchIndex<T.VerseChapter>(qc, `verses/ch/${div.key}.json`);
      return to.verse(pick(ch.verses).id);
    }
    if (k === "talk") { const l = pick(await fetchIndex<T.LectureStub[]>(qc, "lectures.json")); return l.dupOf ? null : to.lecture(l.id); }
    if (k === "letter") return to.letter(pick(await fetchIndex<T.LetterStub[]>(qc, "letters.json")).id);
    if (k === "chapter") {
      const all = (await fetchIndex<T.ProseBook[]>(qc, "books.json")).flatMap((b) => b.chapters.map((c) => ({ code: b.code, c })));
      const x = pick(all); return headingOnly(x.c.title, x.c.wc) ? null : to.proseChapter(x.code, x.c.id);
    }
    const x = pick((await fetchIndex<SongList>(qc, "songs/index.json")).songs); return x.dup ? null : to.song(x.id);
  }, [manifest, qc]);

  const go = useCallback(async (kind: "any" | Drawn) => {
    setBusy(kind); setError(null);
    try {
      // the collection in proportion to its number of files, then a file of it (drawOne)
      const c = manifest?.counts;
      const sizes: [Drawn, number][] = c ? [["verse", c.verses], ["talk", c.lectures], ["letter", c.letters], ["chapter", c.bookChapters], ["song", songsOf(c) ?? 0]] : [["verse", 1]];
      const total = sizes.reduce((sum, [, n]) => sum + n, 0);
      for (let i = 0; i < 24; i++) {
        let r = Math.random() * total;
        const k = kind === "any" ? (sizes.find(([, n]) => (r -= n) <= 0) ?? sizes[0])[0] : kind;
        const href = await drawOne(k);
        if (href) { nav(href); return; }
      }
      throw new Error("nothing drawn");
    } catch {
      setError("The index is not reachable right now — please try again in a moment.");
    } finally { setBusy(null); }
  }, [manifest, nav, drawOne]);

  const kinds: { k: Drawn; label: string; tone: Tone; Icon: LucideIcon }[] = [
    { k: "verse", label: "A verse", tone: "verses", Icon: BookOpen },
    { k: "talk", label: "A talk", tone: "lectures", Icon: Mic },
    { k: "letter", label: "A letter", tone: "letters", Icon: Mail },
    { k: "chapter", label: "A chapter", tone: "books", Icon: Library },
    { k: "song", label: "A song", tone: "songs", Icon: Music },
  ];
  return (
    <motion.div {...fadeUp} className="card flex flex-1 flex-col gap-5 p-6 sm:p-7">
      <div>
        <div className="eyebrow">Serendipity</div>
        <h2 className="mt-2 h-section">Open the corpus anywhere</h2>
        <p className="mt-2 text-muted">
          A verse, a talk, a letter, a book chapter or a song, chosen at random from the whole library — each text as likely as any other. You may land in a 1947 letter, a morning walk, or the middle of the Tenth Canto.
        </p>
      </div>
      <div>
        <button type="button" onClick={() => go("any")} disabled={!!busy} className="btn btn-primary btn-lg w-full">
          {busy === "any" ? <Loader2 className="size-5 animate-spin" /> : <Shuffle className="size-5" />} Surprise me
        </button>
        {/* one of a kind: five equal buttons, three and two to a row on a phone */}
        <div className="mt-3 flex flex-wrap justify-center gap-2" role="group" aria-label="Or one of a kind">
          {kinds.map(({ k, label, tone, Icon }) => (
            <button key={k} type="button" onClick={() => go(k)} disabled={!!busy} className={cn("btn btn-sm min-w-[6.25rem] flex-1 px-2 text-muted hover:text-ink sm:min-w-0", TONE[tone].ring)}>
              {busy === k ? <Loader2 className="size-4 animate-spin" /> : <Icon aria-hidden className={cn("size-4", TONE[tone].text)} />}{label}
            </button>
          ))}
        </div>
        <p role="status" className="mt-2 min-h-5 text-xs text-danger">{error}</p>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ composition */

const PARTS: Record<string, { label: string; tone: Tone; href: string }> = {
  lectures: { label: "Talks", tone: "lectures", href: to.lectures() },
  verses: { label: "Scriptures", tone: "verses", href: to.library() },
  letters: { label: "Letters", tone: "letters", href: to.letters() },
  books: { label: "Books", tone: "books", href: to.proseBooks() },
};
/** Where the words are: one proportional bar from stats.wordsByCollection. */
function Composition({ words, failed }: { words: Record<string, number> | undefined; failed: boolean }) {
  const parts = useMemo(() => Object.entries(words ?? {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
    .map(([key, n]) => ({ key, n, ...(PARTS[key] ?? { label: key, tone: "accent" as Tone, href: to.explore() }) })), [words]);
  const total = parts.reduce((s, p) => s + p.n, 0);
  if (!words) return failed ? null : <div aria-hidden className="card h-40 animate-pulse bg-raised/40" />;
  if (!total) return null;
  const pct = (n: number) => { const p = (n / total) * 100; return p < 10 ? p.toFixed(1) : String(Math.round(p)); };
  return (
    <motion.div {...fadeUp} className="card p-6 sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="whitespace-nowrap text-xs font-semibold uppercase tracking-[0.18em] text-accent">Where the words are</div>
        <div className="whitespace-nowrap text-sm text-muted"><span className="font-display text-lg font-semibold tabular-nums text-ink">{compact(total)}</span> words</div>
      </div>
      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label} ${pct(p.n)}%`).join(", ")}>
        {parts.map((p) => <div key={p.key} title={`${p.label}: ${nf(p.n)} words`} className={cn("h-full min-w-1", TONE[p.tone].bar)} style={{ width: `${(p.n / total) * 100}%` }} />)}
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {parts.map((p) => (
          <li key={p.key}>
            <Link to={p.href} className="group flex items-center gap-2 max-sm:min-h-11">
              <span className={cn("size-2 shrink-0 rounded-full", TONE[p.tone].dot)} />
              <span className="truncate text-muted group-hover:text-accent">{p.label}</span>
              <span className="ml-auto shrink-0 tabular-nums text-ink">{pct(p.n)}%</span>
            </Link>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ areas */

interface Area { title: string; href: string; tone: Tone; Icon: LucideIcon; figure: string; unit: string; blurb: string }

/** The ways in that have no tile, as a line of links under the tiles: the menu's other main entries. */
const MORE_WAYS: { label: string; href: string }[] = [
  { label: "Places", href: to.places() }, { label: "Network", href: to.network() }, { label: "Constellation", href: to.constellation() },
  { label: "Śloka index", href: to.slokas() }, { label: "Search page", href: to.search() }, { label: "Search by meaning", href: "/meaning" },
  { label: "My Atlas", href: to.me() },
];

function Areas({ manifest, talks }: { manifest: T.Manifest | undefined; talks: TalkCount }) {
  const c = manifest?.counts;
  const n = (v: number | undefined, f: (x: number) => string = nf) => (v == null ? "—" : f(v));
  const span = manifest ? `${manifest.years[0]}–${manifest.years[1]}` : "—";
  // twelve tiles: four, three or two to a row without a gap. "On this day" has its own block further down the page.
  const areas: Area[] = [
    { title: "Scriptures", href: to.library(), tone: "verses", Icon: BookOpen, figure: n(c?.verses), unit: "verses",
      blurb: `${manifest ? manifest.verseBooks.map((b) => b.book === "BG" ? "Bhagavad-gītā" : b.book === "SB" ? "Bhāgavatam" : b.book === "CC" ? "Caitanya-caritāmṛta" : b.book === "ISO" ? "Īśopaniṣad" : "Nectar of Instruction").join(", ") : "Verse books"} — Sanskrit, synonyms, translation and purport.` },
    { title: "Books", href: to.proseBooks(), tone: "books", Icon: Library, figure: n(manifest?.prose?.chapters ?? c?.bookChapters), unit: manifest ? `chapters in ${nf(manifest.proseBooks.length)} books` : "chapters",
      blurb: "The prose books, chapter by chapter, with every scripture citation linked." },
    { title: "Songs", href: to.songs(), tone: "songs", Icon: Music, figure: n(songsOf(c)), unit: "songs",
      blurb: "Songs of the ācāryas: the words of each song and its translation, by author and by songbook." },
    { title: "Talks", href: to.lectures(), tone: "lectures", Icon: Mic, figure: n(talks.value), unit: talks.files ? "transcript files" : "lectures & conversations",
      blurb: "Classes, morning walks, room conversations and interviews — filter by year, place and kind." },
    { title: "Questions people asked", href: to.qa(), tone: "accent", Icon: MessageCircleQuestion, figure: n(c?.qa), unit: "questions answered",
      blurb: "Questions put to Śrīla Prabhupāda, each with the opening of his answer." },
    { title: "Letters", href: to.letters(), tone: "letters", Icon: Mail, figure: n(c?.letters), unit: "letters",
      blurb: "Three decades of correspondence, by recipient, place and date." },
    { title: "People", href: to.people(), tone: "accent", Icon: Users, figure: n(c?.people), unit: "people",
      blurb: "Recipients of letters and voices in conversations, each with their own page." },
    { title: "Timeline", href: to.timeline(), tone: "accent", Icon: History, figure: span, unit: "day by day",
      blurb: "Every dated talk and letter laid out along the years." },
    { title: "Globe", href: to.globe(), tone: "accent", Icon: Globe, figure: n(c?.places), unit: "places",
      blurb: "Follow the journey around the world and see what was spoken and written where." },
    { title: "Journeys", href: to.journeys(), tone: "accent", Icon: Route, figure: nf(JOURNEY_GROUPS.length), unit: "kinds of guided path",
      blurb: "Read in order, stop by stop — a year, a city, a book, a reading plan or one kind of talk — with your progress kept in this browser." },
    { title: "Sanskrit dictionary", href: to.dictionary(), tone: "accent", Icon: Languages, figure: n(c?.dictWords), unit: "words",
      blurb: "Every word of the word-for-word synonyms, with its meanings and the verses it appears in." },
    { title: "Explore", href: to.explore(), tone: "accent", Icon: Compass, figure: n(c?.words, compact), unit: "words, visualised",
      blurb: "Maps of the whole corpus: what cites what, what was taught when, and how much." },
  ];
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {areas.map((a, i) => {
          const t = TONE[a.tone];
          return (
            <motion.div key={a.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: Math.min(i, 8) * 0.04 }} whileHover={{ y: -4 }}>
              <Link to={a.href} className={cn("card group relative flex h-full items-center gap-4 overflow-hidden p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:block sm:p-5", t.ring)}>
                <span aria-hidden className={cn("absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100", t.bar)} />
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", t.soft, t.text)}><a.Icon className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="h-card sm:mt-4">{a.title}</h3>
                  <div className="flex flex-wrap items-baseline gap-x-2 sm:mt-1">
                    <span className="font-display text-2xl font-semibold tabular-nums text-ink sm:text-3xl">{a.figure}</span>
                    <span className="text-sm text-muted">{a.unit}</span>
                  </div>
                  <p className="mt-3 hidden text-sm leading-relaxed text-muted sm:block">{a.blurb}</p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-faint transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink sm:absolute sm:right-5 sm:top-5" />
              </Link>
            </motion.div>
          );
        })}
      </div>
      <nav aria-label="More ways in" className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        <span className="label mr-2">Also</span>
        {MORE_WAYS.map((w, i) => (
          <span key={w.href} className="inline-flex items-center">
            {i > 0 && <span aria-hidden className="mr-1 text-faint">·</span>}
            <Link to={w.href} className="rounded px-1 text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{w.label}</Link>
          </span>
        ))}
      </nav>
    </>
  );
}

/* ------------------------------------------------------------------ most discussed */

function MostDiscussed({ top, failed }: { top: [string, number][] | undefined; failed: boolean }) {
  const rows = (top ?? []).slice(0, 8);
  const max = rows[0]?.[1] ?? 1;
  if ((top && rows.length === 0) || (!top && failed)) return null;
  return (
    <section aria-label="Most discussed verses">
      <SectionTitle eyebrow="Cross-references" title="Most discussed verses"
        actions={<Link to={to.explore()} className="inline-flex items-center gap-1 text-sm text-muted hover:text-accent max-sm:min-h-11">See the citation map <ArrowRight className="size-4" /></Link>} />
      <ol className="scrollbar-thin -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {(top ? rows : Array.from({ length: 8 }, () => null)).map((r, i) => {
          if (!r) return <li key={i} aria-hidden className="card h-28 w-56 shrink-0 animate-pulse bg-raised/40 sm:w-auto" />;
          const [id, n] = r; const t = TONE.verses;     // every book of scripture is saffron (R2)
          return (
            <motion.li key={id} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.04 }} className="w-56 shrink-0 snap-start sm:w-auto">
              <Link to={to.verse(id)} className={cn("card group flex h-full flex-col p-4 transition-colors", t.ring)}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xl font-semibold text-ink group-hover:text-accent">{verseLabel(id)}</span>
                  <span className="text-xs tabular-nums text-faint">#{i + 1}</span>
                </div>
                <div className="mt-0.5 truncate text-xs text-muted">{BOOK_TITLES[verseBook(id)] ?? ""}</div>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold tabular-nums text-ink">{nf(n)}</span>
                  <span className="text-xs text-muted">citations</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised" role="presentation">
                  <div className={cn("h-full rounded-full", t.bar)} style={{ width: `${Math.max(4, (n / max) * 100)}%` }} />
                </div>
              </Link>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ knowledge layer (a secondary tile) */

/** Way into the stage 4 knowledge layer. It is AI-extracted and unreviewed, so the tile carries the standing notice. */
function KnowledgeTile() {
  const c = useKgManifest().data?.counts;
  return (
    <motion.section {...fadeUp} aria-labelledby="home-knowledge-title" className="card flex min-w-0 flex-1 flex-col p-5 sm:p-6 lg:basis-2/5">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><Sparkles aria-hidden className="size-3.5" /> Knowledge layer</div>
      <h2 id="home-knowledge-title" className="mt-1 h-section">Concepts, key points and questions</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        A study map drawn from the texts{c ? <> — <span className="tabular-nums text-ink">{nf(c.concepts)}</span> concepts, <span className="tabular-nums text-ink">{nf(c.claims)}</span> key points and <span className="tabular-nums text-ink">{nf(c.questions)}</span> questions</> : null}, each one linked back to the verse, talk, letter or chapter it came from.
      </p>
      <KgNotice className="mt-4" />
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5 text-sm">
        <Link to={to.knowledge()} className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline max-sm:min-h-11">Open the knowledge hub <ArrowRight aria-hidden className="size-4" /></Link>
        <Link to={kgTo.atlas()} className="text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Concept galaxy</Link>
      </div>
    </motion.section>
  );
}

/* ------------------------------------------------------------------ trust strip */

function TrustStrip({ manifest }: { manifest: T.Manifest | undefined }) {
  const src = manifest?.source;
  return (
    <motion.div {...fadeUp}>
      <Link to={to.whatsNew()} className="card group flex flex-wrap items-center gap-x-4 gap-y-2 p-4 text-sm text-muted transition hover:border-accent/60 sm:p-5">
        <ShieldCheck aria-hidden className="size-5 shrink-0 text-accent" />
        <span className="font-medium text-ink">Source files shown unaltered</span>
        <span aria-hidden className="hidden text-faint sm:inline">·</span>
        <span>
          {src
            ? src.commit
              ? <>synced from commit <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-ink">{src.commit.slice(0, 7)}</code> on {fmtDate((src.commitDate || manifest.generatedAt || "").slice(0, 10) || null)}</>
              : <>synced from <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-ink">{src.repo}</code> on {fmtDate((manifest.generatedAt || "").slice(0, 10) || null)}</>
            : "every page is rendered from the untouched source mirror"}
        </span>
        <span className="ml-auto inline-flex items-center gap-1 text-accent">What’s new <ArrowRight className="size-4 transition group-hover:translate-x-0.5" /></span>
      </Link>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ page */

export default function Home() {
  const manifestQ = useManifest(), statsQ = useStats(), citesQ = useCiteCounts();
  const manifest = manifestQ.data;
  const talks = useTalkCount(manifest);
  const stats = statsQ.data;
  const top = stats?.topCited;
  const quick = useMemo(() => (top ?? []).slice(0, 4).map((t) => t[0]), [top]);
  // the verse of the day: from the cited verses; from the most-cited list only if that file cannot be had (VerseSource)
  const source = useMemo<VerseSource | undefined>(() => {
    const cited = citesQ.data ? Object.entries(citesQ.data).filter(([, n]) => n > 0).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) : [];
    if (cited.length) return { pool: cited, from: "cited" };
    if ((citesQ.isError || citesQ.data) && top?.length) return { pool: top, from: "top" };
    return undefined;
  }, [citesQ.data, citesQ.isError, top]);
  const verseFailed = !source && (citesQ.isError || !!citesQ.data) && (statsQ.isError || (!!stats && !top?.length));
  const indexFailed = manifestQ.isError || statsQ.isError;
  const retry = () => { if (manifestQ.isError) void manifestQ.refetch(); if (statsQ.isError) void statsQ.refetch(); if (citesQ.isError) void citesQ.refetch(); };

  return (
    // reducedMotion="user": people who ask for less motion get plain fades, no sliding or lifting
    <MotionConfig reducedMotion="user">
    <main>
      <Hero manifest={manifest} talks={talks} quick={quick} failed={indexFailed} onRetry={retry} />
      <div className="mx-auto w-full max-w-[1400px] space-y-14 px-4 py-10 sm:space-y-20 sm:px-6 sm:py-14">
        <div className="space-y-4">
          <FrontDoor manifest={manifest} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <VerseOfTheDay source={source} failed={verseFailed} onRetry={retry} />
            <div className="flex flex-col gap-4">
              <Surprise manifest={manifest} />
              <Composition words={stats?.wordsByCollection} failed={statsQ.isError} />
            </div>
          </div>
        </div>

        <section aria-label="Areas of the atlas">
          <SectionTitle eyebrow="Enter the atlas" title="Ways into one body of teaching" />
          <Areas manifest={manifest} talks={talks} />
        </section>

        <MostDiscussed top={top} failed={statsQ.isError} />

        {/* three songs at random (songs feature): lazy, boundary-wrapped, absent if its file is */}
        <SongsTeaserEmbed />

        {/* widgets owned by other features: each is lazy, boundary-wrapped and simply absent if its file is */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
          <OnThisDayEmbed className="h-full" frame={(w) => <div className="min-w-0 flex-1 lg:basis-2/5">{w}</div>} />
          <CorpusPulseEmbed frame={(chart) => (
            <section aria-label="The corpus through the years" className="card flex min-w-0 flex-1 flex-col p-5 sm:p-6 lg:basis-3/5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Three decades</div>
                  <h2 className="mt-1 h-section">The pulse of the corpus</h2>
                </div>
                <Link to={to.timeline()} className="inline-flex items-center gap-1 text-sm text-muted hover:text-accent max-sm:min-h-11">Open the timeline <ArrowRight className="size-4" /></Link>
              </div>
              <p className="mt-1 text-sm text-muted">Talks and letters, year by year. Select a year to step into it.</p>
              <div className="mt-auto pt-6">{chart}</div>
            </section>
          )} />
        </div>

        {/* secondary tiles: the AI-extracted knowledge layer, and the stage 3 → stage 4 pipeline behind it (absent until that feature exists) */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
          <KnowledgeTile />
          <PipelineTeaserEmbed className="h-full" frame={(w) => <div className="min-w-0 flex-1 empty:hidden lg:basis-3/5">{w}</div>} />
        </div>

        <TrustStrip manifest={manifest} />
      </div>
    </main>
    </MotionConfig>
  );
}
