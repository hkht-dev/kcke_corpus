/* /read — the five scriptures. */
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BookText, History } from "lucide-react";
import { useBooks, useManifest } from "@/lib/data";
import type { Manifest, VerseBook } from "@/lib/types";
import { BOOK_TITLES, divisionLabel, to } from "@/lib/refs";
import { Page, PageHeader, Stat, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { loadPositions, shortLabel, useDocTitle } from "./lib";
import { PAGE_FILL } from "./skeleton";
import { censusOf, followedBy } from "./proseText";

/** A chapter of the verse books as the position store keys it ("BG_2", "SB_1_02", "CC_ADI_01", "ISO"); the prose
 *  chapters keep their places in the same store under "b:<code>/<stem>" — those are offered on /books. */
const VERSE_CHAPTER = /^(?:BG|SB|CC|ISO|NOI)(?:_[A-Z0-9]+)*$/;

/** Native-script titles and one-line descriptions of the works themselves (not corpus data). */
const BOOK_ART: Record<VerseBook, { script: string; blurb: string; unit: string }> = {
  BG: { script: "भगवद्गीता", blurb: "Kṛṣṇa's instructions to Arjuna on the battlefield of Kurukṣetra, with translations and purports.", unit: "chapters" },
  SB: { script: "श्रीमद्भागवतम्", blurb: "The Bhāgavata Purāṇa, canto by canto — the ripened fruit of the Vedic tree of knowledge.", unit: "chapters" },
  CC: { script: "শ্রীচৈতন্যচরিতামৃত", blurb: "Kṛṣṇadāsa Kavirāja's account of the life and teachings of Śrī Caitanya Mahāprabhu, in three līlās.", unit: "chapters" },
  ISO: { script: "ईशोपनिषद्", blurb: "An invocation and eighteen mantras on the Supreme Controller and proprietor of everything.", unit: "book" },
  NOI: { script: "उपदेशामृत", blurb: "Śrīla Rūpa Gosvāmī's eleven verses of essential instruction for the practising devotee.", unit: "book" },
};
const ORDER: VerseBook[] = ["BG", "SB", "CC", "ISO", "NOI"];

export default function Library() {
  const m = useManifest();
  useDocTitle("Scriptures");
  const books: Manifest["verseBooks"] = m.data?.verseBooks?.length ? m.data.verseBooks
    : ORDER.map((book) => ({ book, title: BOOK_TITLES[book], verses: 0, divisions: 0, words: 0 }));
  const recent = useMemo(() => Object.entries(loadPositions())
    .filter(([key, p]) => VERSE_CHAPTER.test(key) && p && typeof p.id === "string")
    .sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, 3), []);
  const prose = m.data?.proseBooks ?? [];
  /* the prose books counted as /books counts them (./proseText: census): "chapters" are the numbered chapters, a
     chapter stored in parts once — not the 402 files. The manifest carries the figure once the index writes it. */
  const proseIndex = useBooks(!!m.data && !m.data.prose);
  const proseChapters = m.data?.prose?.chapters ?? (proseIndex.data ? censusOf(proseIndex.data).chapters : null);
  /* four books by length, named as examples (the texts before the Gītā's chapters are not a book of their own) */
  const named = [...prose].filter((p) => !followedBy(p.code)).sort((a, b) => b.words - a.words).slice(0, 4).map((p) => p.title);
  const totalVerses = books.reduce((s, b) => s + b.verses, 0);
  /* while the manifest loads, the page already has its final shape: the five cards with a dash for each figure, a lede
     of the same length (the total held by an unseen "00,000" as wide as the figure, so the lede never wraps anew) — nothing moves when
     the figures come in, and the footer stays below the window (A1a-03) */
  const loading = m.isLoading;
  const fig = (v: number, f: (n: number) => string = nf) => (loading ? "—" : f(v));

  return (
    <Page className={PAGE_FILL}>
      <PageHeader
        eyebrow="The verse books"
        title="Scriptures"
        lede={<>Read {loading || totalVerses ? <><span className="relative tabular-nums text-ink">{loading ? <><span className="invisible">00,000</span><span className="absolute inset-0 text-center">—</span></> : nf(totalVerses)}</span> verses in</> : "the verses of"} five works — every one with its original script, transliteration, word-for-word meanings, translation and purport, and every place it is quoted elsewhere in the corpus.</>}
      />

      {recent.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <span className="label flex items-center gap-1.5"><History className="size-3.5" />Continue reading</span>
          {recent.map(([key, p]) => (
            <Link key={key} to={`${to.chapter(key)}#v-${p.id}`} className="chip max-w-full py-1 hover:border-accent/60 hover:text-ink">
              <span className="shrink-0 font-medium tabular-nums text-accent">{shortLabel(p.id)}</span>
              <span className="truncate">{p.title || divisionLabel(key)}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-6" aria-busy={loading || undefined}>
          {books.map((b, i) => {
            const art = BOOK_ART[b.book];
            return (
              <motion.div key={b.book} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.06 }} whileHover={{ y: -3 }}
                className={cn("md:col-span-3", i === 0 && "md:col-span-6", i < 3 && "lg:col-span-2")}>
                <Link to={to.book(b.book)} className="card group relative flex h-full min-h-64 flex-col overflow-hidden p-6 transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-7">
                  <div aria-hidden className="pointer-events-none absolute inset-0 opacity-70" style={{ background: "radial-gradient(90% 70% at 100% 0%, color-mix(in oklab, var(--c-verses) 14%, transparent), transparent 70%)" }} />
                  <div className="relative flex items-start justify-between gap-3">
                    <div aria-hidden lang={b.book === "CC" ? "bn" : "sa"} className={cn(b.book === "CC" ? "beng" : "deva", "min-w-0 select-none truncate text-3xl leading-[1.5] text-accent/35 transition-colors group-hover:text-accent/60 sm:text-4xl")}>{art?.script}</div>
                    <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-muted transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-accent-ink"><ArrowRight className="size-4" /></span>
                  </div>
                  <div className="relative mt-auto pt-6">
                    <div className="eyebrow">{b.book}</div>
                    <h2 className="h-section mt-1.5 leading-tight">{b.title || BOOK_TITLES[b.book]}</h2>
                    <p className="mt-2 max-w-md font-serif text-[0.98rem] leading-relaxed text-muted">{art?.blurb}</p>
                    {/* the book's figures: the shared compact tiles for numbers inside a card (R10; review finding A9d-11).
                        Their layout depends on the card's width only, never on the figures (A1a-03): a row of three
                        tiles at 22rem and wider, below that two columns with the last tile across both — a flex row
                        that wrapped by the figures' width moved every card below once "11,359" replaced the dash. */}
                    {(() => {
                      const tiles = [
                        (loading || b.verses > 0) && { key: "v", label: "Verses", value: fig(b.verses) },
                        (loading ? art?.unit !== "book" : b.divisions > 1) && { key: "d", label: art?.unit === "chapters" ? "Chapters" : "Divisions", value: fig(b.divisions) },
                        (loading || b.words > 0) && { key: "w", label: "Words", value: fig(b.words, compact) },
                      ].filter((t): t is { key: string; label: string; value: string } => !!t);
                      const three = tiles.length === 3;
                      return (
                        <div className="@container mt-5">
                          <div className={cn("grid gap-2", tiles.length === 1 ? "grid-cols-1" : "grid-cols-2", three && "@[22rem]:grid-cols-3")}>
                            {tiles.map((t, k) => (
                              <Stat key={t.key} size="sm" tone="verses" label={t.label} value={t.value} className={cn("min-w-0", three && k === 2 && "col-span-2 @[22rem]:col-span-1")} />
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </Link>
              </motion.div>
            );
          })}
      </div>
      {m.isError && <p className="mt-4 text-sm text-faint">Counts are unavailable until the index has been generated.</p>}

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.35 }} className="mt-4">
        <Link to={to.proseBooks()} className="card group flex flex-col gap-4 p-6 transition-colors hover:border-books/60 sm:flex-row sm:items-center sm:p-7">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-books/15 text-books"><BookText className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-xl font-semibold text-ink sm:text-2xl">The prose books</span>
            <span className="mt-1 block text-muted">
              {prose.length ? <><span className="tabular-nums text-ink">{prose.length}</span> books{proseChapters != null && <> and <span className="tabular-nums text-ink">{nf(proseChapters)}</span> chapters</>} — {named.join("; ")} and more.</> : "Kṛṣṇa book, The Nectar of Devotion, Teachings of Lord Caitanya and the other prose works."}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-sm text-books">Browse books<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></span>
        </Link>
      </motion.div>
    </Page>
  );
}
