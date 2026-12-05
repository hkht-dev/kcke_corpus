import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { animate, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Compass, Globe, History, Languages, Library, Loader2, Mail,
  MessageCircleQuestion, Mic, Search, ShieldCheck, Shuffle, Sparkles, Users, type LucideIcon,
} from "lucide-react";
import { getJSON, indexUrl, useManifest, useStats, useVerse } from "@/lib/data";
import { kgTo, useKgManifest } from "@/lib/kg";
import { BOOK_TITLES, fmtDate, to, verseBook, verseLabel } from "@/lib/refs";
import { useUi } from "@/lib/store";
import { compact, nf } from "@/components/ui";
import { Inline } from "@/components/RichText";
import { cn } from "@/lib/cn";
import type * as T from "@/lib/types";
import { Constellation } from "./Constellation";
import { KgNotice } from "@/features/kg/KgNotice";
import { CorpusPulseEmbed, OnThisDayEmbed, PipelineTeaserEmbed, SongsTeaserEmbed } from "./embeds";

/* ------------------------------------------------------------------ helpers */

type Tone = "verses" | "lectures" | "letters" | "books" | "convo" | "accent";
/** Literal class names so Tailwind can see them. */
const TONE: Record<Tone, { text: string; soft: string; ring: string; bar: string; dot: string }> = {
  verses: { text: "text-verses", soft: "bg-verses/12", ring: "hover:border-verses/60", bar: "bg-verses", dot: "bg-verses" },
  lectures: { text: "text-lectures", soft: "bg-lectures/12", ring: "hover:border-lectures/60", bar: "bg-lectures", dot: "bg-lectures" },
  letters: { text: "text-letters", soft: "bg-letters/12", ring: "hover:border-letters/60", bar: "bg-letters", dot: "bg-letters" },
  books: { text: "text-books", soft: "bg-books/12", ring: "hover:border-books/60", bar: "bg-books", dot: "bg-books" },
  convo: { text: "text-convo", soft: "bg-convo/12", ring: "hover:border-convo/60", bar: "bg-convo", dot: "bg-convo" },
  accent: { text: "text-accent", soft: "bg-accent-soft", ring: "hover:border-accent/60", bar: "bg-accent", dot: "bg-accent" },
};
const BOOK_TONE: Record<string, Tone> = { BG: "verses", SB: "lectures", CC: "letters", ISO: "books", NOI: "convo" };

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

function SectionTitle({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{eyebrow}</div>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

/** Days since the Unix epoch for the reader's local calendar date — the seed of "verse of the day". */
function localDayNumber(d = new Date()) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000); }

const pick = <X,>(a: X[]): X => a[Math.floor(Math.random() * a.length)];
/** Fetch an index file through the shared query cache (same keys as the hooks in lib/data). */
const fetchIndex = <R,>(qc: QueryClient, p: string) =>
  qc.fetchQuery<R>({ queryKey: ["index", p], queryFn: () => getJSON<R>(indexUrl(p)), staleTime: Infinity });

/* ------------------------------------------------------------------ hero */

function Hero({ manifest, quick }: { manifest: T.Manifest | undefined; quick: string[] }) {
  const setPalette = useUi((s) => s.setPaletteOpen);
  const c = manifest?.counts;
  const years = manifest?.years;
  const counters: { label: string; value: number | undefined; tone: Tone; format?: (n: number) => string }[] = [
    { label: "Verses", value: c?.verses, tone: "verses" },
    { label: "Lectures & conversations", value: c?.lectures, tone: "lectures" },
    { label: "Letters", value: c?.letters, tone: "letters" },
    { label: "Book chapters", value: c?.bookChapters, tone: "books" },
    { label: "Words", value: c?.words, tone: "convo", format: compact },
    { label: "Places", value: c?.places, tone: "accent" },
  ];
  return (
    <section className="relative isolate overflow-hidden border-b border-line">
      <Constellation className="absolute inset-0 -z-10 size-full" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(ellipse 75% 60% at 50% -5%, color-mix(in oklab, var(--accent) 24%, transparent), transparent 70%)" }} />
      <div aria-hidden className="deva pointer-events-none absolute inset-x-0 top-6 -z-10 select-none text-center text-[34vw] font-semibold leading-none text-ink/[0.035] sm:top-0 sm:text-[22vw]">वाणी</div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-28 bg-gradient-to-b from-transparent to-bg" />

      <div className="mx-auto max-w-5xl px-4 pb-12 pt-14 text-center sm:px-6 sm:pb-16 sm:pt-24">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface/70 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-muted backdrop-blur sm:text-xs sm:tracking-[0.16em]">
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
          <button type="button" onClick={() => setPalette(true)} aria-label="Search the corpus or jump to a verse, talk or letter"
            className="group flex w-full items-center gap-3 rounded-2xl border border-line bg-surface/90 px-4 py-4 text-left shadow-[0_18px_60px_-28px_var(--accent)] backdrop-blur transition hover:border-accent/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-5 sm:py-5">
            <Search className="size-5 shrink-0 text-accent" />
            <span className="min-w-0 flex-1 truncate text-base text-faint sm:text-lg">Search, or jump to “Bg. 2.13”, a place, a person…</span>
            <kbd className="hidden shrink-0 rounded-md border border-line bg-raised px-2 py-0.5 font-sans text-xs text-muted sm:inline">⌘K</kbd>
            <ArrowRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-accent" />
          </button>
          {quick.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
              <span className="text-faint">Most cited:</span>
              {quick.map((id) => (
                <Link key={id} to={to.verse(id)} className="rounded-full border border-line bg-surface/70 px-3 py-1 text-muted backdrop-blur transition hover:border-accent/60 hover:text-accent">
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
              <dt className="mt-1 flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted">
                <span className={cn("size-1.5 rounded-full", TONE[k.tone].dot)} />{k.label}
              </dt>
            </div>
          ))}
        </motion.dl>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ continue reading */

interface Last { title: string; href: string }
function readLast(): Last | null {
  try {
    const v = JSON.parse(localStorage.getItem("vani-last") ?? "null") as Partial<Last> | null;
    // only same-site paths: never follow a stored absolute or script URL
    if (v && typeof v.title === "string" && typeof v.href === "string" && v.href.startsWith("/") && !v.href.startsWith("//")) return { title: v.title, href: v.href };
  } catch { /* unreadable storage or malformed JSON → no slot */ }
  return null;
}
function ContinueReading() {
  const [last] = useState(readLast);
  if (!last) return null;
  return (
    <motion.div {...fadeUp}>
      <Link to={last.href} className="card group flex items-center gap-4 p-4 transition hover:border-accent/60 sm:p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><BookOpen className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-accent">Continue reading</span>
          <span className="mt-0.5 block truncate font-display text-lg text-ink">{last.title}</span>
        </span>
        <ArrowRight className="size-5 shrink-0 text-faint transition group-hover:translate-x-1 group-hover:text-accent" />
      </Link>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ verse of the day */

function VerseOfTheDay({ top }: { top: [string, number][] | undefined }) {
  const entry = useMemo(() => (top?.length ? top[localDayNumber() % top.length] : undefined), [top]);
  const id = entry?.[0];
  const v = useVerse(id);
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <motion.article {...fadeUp} className="card relative overflow-hidden p-6 sm:p-9">
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-verses/10 blur-3xl" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-verses">Verse of the day</div>
        <div className="text-xs text-faint">{today}</div>
      </div>
      {!id ? (
        <div className="mt-6 space-y-3" aria-busy="true">
          <div className="h-6 w-2/3 animate-pulse rounded bg-raised" /><div className="h-6 w-1/2 animate-pulse rounded bg-raised" />
          <div className="h-20 animate-pulse rounded bg-raised" />
        </div>
      ) : (
        <>
          <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
            <Link to={to.verse(id)} className="hover:text-accent">{verseLabel(id)}</Link>
            <span className="ml-3 align-middle font-sans text-sm font-normal text-muted">{BOOK_TITLES[verseBook(id)]}</span>
          </h2>
          {v.isLoading && <div className="mt-6 h-40 animate-pulse rounded-xl bg-raised" aria-busy="true" />}
          {v.isError && <p className="mt-6 text-sm text-muted">The verse text could not be loaded just now — <Link to={to.verse(id)} className="text-accent underline">open the verse page</Link>.</p>}
          {v.data && (
            <>
              {v.data.verse_text_devanagari && (
                <p lang="sa" className="deva mt-6 whitespace-pre-line text-center text-xl text-ink sm:text-2xl">{v.data.verse_text_devanagari}</p>
              )}
              {v.data.verse_text_iast && (
                <p lang="sa-Latn" className="mt-4 whitespace-pre-line text-center font-serif text-base italic text-muted">{v.data.verse_text_iast}</p>
              )}
              <blockquote className="mt-6 border-l-2 border-verses/70 pl-5 font-serif text-lg leading-relaxed text-ink sm:text-xl">
                <Inline text={v.data.translation ?? ""} />
              </blockquote>
            </>
          )}
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <Link to={to.verse(id)} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 font-medium text-accent-ink transition hover:opacity-90">
              Read with purport <ArrowRight className="size-4" />
            </Link>
            <span className="text-muted">Cited <span className="font-semibold tabular-nums text-ink">{nf(entry![1])}</span> times across the corpus</span>
          </div>
        </>
      )}
    </motion.article>
  );
}

/* ------------------------------------------------------------------ surprise me */

function Surprise({ manifest }: { manifest: T.Manifest | undefined }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const go = useCallback(async (kind: "any" | "verse" | "talk" | "letter") => {
    const k = kind === "any" ? pick(["verse", "talk", "letter"] as const) : kind;
    setBusy(kind); setError(null);
    try {
      if (k === "verse") {
        // weight the book by its number of verses, then pick a chapter by its size, then a verse
        const books = manifest?.verseBooks ?? [];
        let r = Math.random() * books.reduce((s, b) => s + b.verses, 0);
        const book = (books.find((b) => (r -= b.verses) <= 0) ?? books[0])?.book ?? "BG";
        const toc = await fetchIndex<T.VerseToc>(qc, `verses/toc/${book}.json`);
        const divs = toc.groups.flatMap((g) => g.divisions).filter((d) => d.count > 0);
        let r2 = Math.random() * divs.reduce((s, d) => s + d.count, 0);
        const div = divs.find((d) => (r2 -= d.count) <= 0) ?? divs[0];
        const ch = await fetchIndex<T.VerseChapter>(qc, `verses/ch/${div.key}.json`);
        nav(to.verse(pick(ch.verses).id));
      } else if (k === "talk") {
        nav(to.lecture(pick(await fetchIndex<T.LectureStub[]>(qc, "lectures.json")).id));
      } else {
        nav(to.letter(pick(await fetchIndex<T.LetterStub[]>(qc, "letters.json")).id));
      }
    } catch {
      setError("The index is not reachable right now — please try again in a moment.");
    } finally { setBusy(null); }
  }, [manifest, nav, qc]);

  const kinds: { k: "verse" | "talk" | "letter"; label: string; tone: Tone; Icon: LucideIcon }[] = [
    { k: "verse", label: "A verse", tone: "verses", Icon: BookOpen },
    { k: "talk", label: "A talk", tone: "lectures", Icon: Mic },
    { k: "letter", label: "A letter", tone: "letters", Icon: Mail },
  ];
  return (
    <motion.div {...fadeUp} className="card flex flex-1 flex-col justify-between gap-6 p-6 sm:p-7">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-convo">Serendipity</div>
        <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight">Open the corpus anywhere</h2>
        <p className="mt-2 text-muted">
          {manifest ? <>One of <span className="tabular-nums text-ink">{nf(manifest.counts.files)}</span> source texts, chosen at random.</> : "A source text chosen at random."} You may land in a 1947 letter, a morning walk, or the middle of the Tenth Canto.
        </p>
      </div>
      <div>
        <button type="button" onClick={() => go("any")} disabled={!!busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3.5 text-base font-semibold text-accent-ink transition hover:opacity-90 disabled:opacity-60">
          {busy === "any" ? <Loader2 className="size-5 animate-spin" /> : <Shuffle className="size-5" />} Surprise me
        </button>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {kinds.map(({ k, label, tone, Icon }) => (
            <button key={k} type="button" onClick={() => go(k)} disabled={!!busy}
              className={cn("inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-2.5 text-sm text-muted transition hover:text-ink disabled:opacity-60", TONE[tone].ring)}>
              {busy === k ? <Loader2 className="size-4 animate-spin" /> : <Icon className={cn("size-4", TONE[tone].text)} />}{label}
            </button>
          ))}
        </div>
        <p role="status" className="mt-2 min-h-5 text-xs text-letters">{error}</p>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ composition */

const PARTS: Record<string, { label: string; tone: Tone; href: string }> = {
  lectures: { label: "Talks", tone: "lectures", href: to.lectures() },
  verses: { label: "Verse books", tone: "verses", href: to.library() },
  letters: { label: "Letters", tone: "letters", href: to.letters() },
  books: { label: "Prose books", tone: "books", href: to.proseBooks() },
};
/** Where the words are: one proportional bar from stats.wordsByCollection. */
function Composition({ words }: { words: Record<string, number> | undefined }) {
  const parts = useMemo(() => Object.entries(words ?? {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
    .map(([key, n]) => ({ key, n, ...(PARTS[key] ?? { label: key, tone: "accent" as Tone, href: to.explore() }) })), [words]);
  const total = parts.reduce((s, p) => s + p.n, 0);
  if (!words) return <div aria-hidden className="card h-40 animate-pulse bg-raised/40" />;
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
            <Link to={p.href} className="group flex items-center gap-2">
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

function Areas({ manifest }: { manifest: T.Manifest | undefined }) {
  const c = manifest?.counts;
  const n = (v: number | undefined, f: (x: number) => string = nf) => (v == null ? "—" : f(v));
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  const span = manifest ? `${manifest.years[0]}–${manifest.years[1]}` : "—";
  const areas: Area[] = [
    { title: "Scriptures", href: to.library(), tone: "verses", Icon: BookOpen, figure: n(c?.verses), unit: "verses",
      blurb: `${manifest ? manifest.verseBooks.map((b) => b.book === "BG" ? "Bhagavad-gītā" : b.book === "SB" ? "Bhāgavatam" : b.book === "CC" ? "Caitanya-caritāmṛta" : b.book === "ISO" ? "Īśopaniṣad" : "Nectar of Instruction").join(", ") : "Verse books"} — Sanskrit, synonyms, translation and purport.` },
    { title: "Books", href: to.proseBooks(), tone: "books", Icon: Library, figure: n(c?.bookChapters), unit: manifest ? `chapters in ${nf(manifest.proseBooks.length)} books` : "chapters",
      blurb: "The prose books, chapter by chapter, with every scripture citation linked." },
    { title: "Talks", href: to.lectures(), tone: "lectures", Icon: Mic, figure: n(c?.lectures), unit: "lectures & conversations",
      blurb: "Classes, morning walks, room conversations and interviews — filter by year, place and kind." },
    { title: "Q&A", href: to.qa(), tone: "convo", Icon: MessageCircleQuestion, figure: n(c?.qa), unit: "questions answered",
      blurb: "Questions put to Śrīla Prabhupāda, each with the opening of his answer." },
    { title: "Letters", href: to.letters(), tone: "letters", Icon: Mail, figure: n(c?.letters), unit: "letters",
      blurb: "Three decades of correspondence, by recipient, place and date." },
    { title: "Timeline", href: to.timeline(), tone: "accent", Icon: History, figure: span, unit: "day by day",
      blurb: "Every dated talk and letter laid out along the years." },
    { title: "Globe", href: to.globe(), tone: "lectures", Icon: Globe, figure: n(c?.places), unit: "places",
      blurb: "Follow the journey around the world and see what was spoken and written where." },
    { title: "People", href: to.people(), tone: "letters", Icon: Users, figure: n(c?.people), unit: "people",
      blurb: "Recipients of letters and voices in conversations, each with their own page." },
    { title: "Sanskrit dictionary", href: to.dictionary(), tone: "verses", Icon: Languages, figure: n(c?.dictWords), unit: "words",
      blurb: "Every word of the word-for-word synonyms, with its meanings and the verses it appears in." },
    { title: "Explore", href: to.explore(), tone: "convo", Icon: Compass, figure: n(c?.words, compact), unit: "words, visualised",
      blurb: "Maps of the whole corpus: what cites what, what was taught when, and how much." },
    { title: "On this day", href: to.today(), tone: "accent", Icon: CalendarDays, figure: today, unit: "across the years",
      blurb: "What Śrīla Prabhupāda said and wrote on today's date." },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {areas.map((a, i) => {
        const t = TONE[a.tone];
        return (
          <motion.div key={a.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: Math.min(i, 8) * 0.04 }} whileHover={{ y: -4 }}
            className={cn(i === 0 && "sm:col-span-2")}>
            <Link to={a.href} className={cn("card group relative flex h-full items-center gap-4 overflow-hidden p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:block sm:p-5", t.ring)}>
              <span aria-hidden className={cn("absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100", t.bar)} />
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", t.soft, t.text)}><a.Icon className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-lg font-semibold tracking-tight text-ink sm:mt-4 sm:text-xl">{a.title}</h3>
                <div className="flex flex-wrap items-baseline gap-x-2 sm:mt-1">
                  <span className={cn("font-display text-2xl font-semibold tabular-nums sm:text-3xl", t.text)}>{a.figure}</span>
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
  );
}

/* ------------------------------------------------------------------ most discussed */

function MostDiscussed({ top }: { top: [string, number][] | undefined }) {
  const rows = (top ?? []).slice(0, 8);
  const max = rows[0]?.[1] ?? 1;
  if (top && rows.length === 0) return null;
  return (
    <section aria-label="Most discussed verses">
      <SectionTitle eyebrow="Cross-references" title="Most discussed verses"
        action={<Link to={to.explore()} className="inline-flex items-center gap-1 text-sm text-muted hover:text-accent">See the citation map <ArrowRight className="size-4" /></Link>} />
      <ol className="scrollbar-thin -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {(top ? rows : Array.from({ length: 8 }, () => null)).map((r, i) => {
          if (!r) return <li key={i} aria-hidden className="card h-28 w-56 shrink-0 animate-pulse bg-raised/40 sm:w-auto" />;
          const [id, n] = r; const t = TONE[BOOK_TONE[verseBook(id)] ?? "accent"];
          return (
            <motion.li key={id} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.04 }} className="w-56 shrink-0 snap-start sm:w-auto">
              <Link to={to.verse(id)} className={cn("card group flex h-full flex-col p-4 transition-colors", t.ring)}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-xl font-semibold text-ink group-hover:text-accent">{verseLabel(id)}</span>
                  <span className="text-xs tabular-nums text-faint">#{i + 1}</span>
                </div>
                <div className="mt-0.5 truncate text-xs text-muted">{BOOK_TITLES[verseBook(id)] ?? ""}</div>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className={cn("font-display text-2xl font-semibold tabular-nums", t.text)}>{nf(n)}</span>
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
      <h2 id="home-knowledge-title" className="mt-1 font-display text-2xl font-semibold text-ink">Concepts, key points and questions</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        A study map drawn from the texts{c ? <> — <span className="tabular-nums text-ink">{nf(c.concepts)}</span> concepts, <span className="tabular-nums text-ink">{nf(c.claims)}</span> key points and <span className="tabular-nums text-ink">{nf(c.questions)}</span> questions</> : null}, each one linked back to the verse, talk, letter or chapter it came from.
      </p>
      <KgNotice className="mt-4" />
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5 text-sm">
        <Link to={to.knowledge()} className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">Open the knowledge hub <ArrowRight aria-hidden className="size-4" /></Link>
        <Link to={kgTo.atlas()} className="text-muted hover:text-accent">Concept galaxy</Link>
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
        <ShieldCheck className="size-5 shrink-0 text-lectures" />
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
  const manifest = useManifest().data;
  const stats = useStats().data;
  const top = stats?.topCited;
  const quick = useMemo(() => (top ?? []).slice(0, 4).map((t) => t[0]), [top]);

  useEffect(() => { document.title = "Vāṇī Atlas — The Prabhupāda Corpus"; }, []);

  return (
    // reducedMotion="user": people who ask for less motion get plain fades, no sliding or lifting
    <MotionConfig reducedMotion="user">
    <main>
      <Hero manifest={manifest} quick={quick} />
      <div className="mx-auto w-full max-w-[1400px] space-y-14 px-4 py-10 sm:space-y-20 sm:px-6 sm:py-14">
        <div className="space-y-4">
          <ContinueReading />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <VerseOfTheDay top={top} />
            <div className="flex flex-col gap-4">
              <Surprise manifest={manifest} />
              <Composition words={stats?.wordsByCollection} />
            </div>
          </div>
        </div>

        <section aria-label="Areas of the atlas">
          <SectionTitle eyebrow="Enter the atlas" title="Eleven ways into one body of teaching" />
          <Areas manifest={manifest} />
        </section>

        <MostDiscussed top={top} />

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
                  <h2 className="mt-1 font-display text-2xl font-semibold text-ink sm:text-3xl">The pulse of the corpus</h2>
                </div>
                <Link to={to.timeline()} className="inline-flex items-center gap-1 text-sm text-muted hover:text-accent">Open the timeline <ArrowRight className="size-4" /></Link>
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
