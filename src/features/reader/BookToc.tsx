/* /read/:book — table of contents with a citation heat map. */
import { useMemo, useSyncExternalStore } from "react";
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { BookOpen, Clock, Flame, Footprints, Search } from "lucide-react";
import { useBooks, useVerseToc } from "@/lib/data";
import type { VerseToc } from "@/lib/types";
import { BOOK_TITLES, to } from "@/lib/refs";
import { ErrorState, Page, PageHeader, Stat, TabPanel, Tabs, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { btn, HeatBar } from "./bits";
import { PAGE_FILL, PageSkeleton } from "./skeleton";
import { heatBg, heatScale, loadPositions, readMinutes, useDocTitle } from "./lib";
import { bareTitle, FRONT_MATTER, headingOnly } from "./proseText";
import { scripturePlanSlug } from "@/features/journeys/definitions";

/** /read/<book>: the book codes are written in capitals — another letter case is sent on to the book's own address;
 *  a code that names no book is said plainly. */
export default function BookToc() {
  const { book = "" } = useParams();
  const loc = useLocation();
  const own = book.toUpperCase();
  if (own !== book && BOOK_TITLES[own]) return <Navigate replace to={to.book(own) + loc.search + loc.hash} />;
  if (!BOOK_TITLES[book]) return <BookNotFound code={book} />;
  return <Contents book={book} />;
}

function BookNotFound({ code }: { code: string }) {
  useDocTitle("Book not found");
  return (
    <Page className={PAGE_FILL}>
      <PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: code }]} eyebrow="Not in the corpus" title="Book not found"
        lede={<>No book of the scriptures has the code “{code}”. The verse books are {Object.values(BOOK_TITLES).join(", ")}; the prose books have their own list.</>} />
      <div className="flex flex-wrap gap-2">
        <Link to={to.library()} className={cn(btn, "max-sm:min-h-11")}><BookOpen className="size-4" />All scriptures</Link>
        <Link to={to.proseBooks()} className={cn(btn, "max-sm:min-h-11")}><BookOpen className="size-4" />The prose books</Link>
      </div>
    </Page>
  );
}

/** The texts that stand before a verse book's chapters (the Gītā's Foreword, Preface and Introduction): kept in the
 *  source as a prose "book" of their own, listed here at the head of the contents. Asked for only for such a book. */
function BeforeTheChapters({ book }: { book: string }) {
  const fm = FRONT_MATTER[book];
  const q = useBooks(!!fm);
  const texts = fm ? q.data?.find((b) => b.code === fm.code) : undefined;
  const list = texts?.chapters.filter((c) => !headingOnly(c.title, c.wc)) ?? [];
  if (!texts || !list.length) return null;
  return (
    <section aria-labelledby="before-chapters" className="mb-5">
      <h2 id="before-chapters" className="label mb-2">Before the chapters</h2>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {list.map((c) => (
          <li key={c.id}>
            <Link to={to.proseChapter(texts.code, c.id)} className="card group flex h-full min-h-11 items-center gap-3 p-4 transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-medium leading-snug text-ink group-hover:text-accent">{bareTitle(c.title) || "Untitled section"}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
                  {/* a piece somebody else wrote (index/books.json `by`, from the reviewed list scripts/overrides/authorship.json) */}
                  {c.by && <span>by {c.by}</span>}
                  <span className="tabular-nums"><Clock aria-hidden className="mr-1 inline size-3.5 align-[-0.2em]" />{readMinutes(c.wc)} min</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Whether the window is phone-sized (below Tailwind's `sm`, 40rem): the heat map is then drawn as a picture only, so
 *  that no hidden copy of its chapter links stays in the page before the list of chapters. */
const PHONE = "(max-width: 39.98rem)";
const usePhone = () => useSyncExternalStore(
  (changed) => { const m = window.matchMedia(PHONE); m.addEventListener("change", changed); return () => m.removeEventListener("change", changed); },
  () => window.matchMedia(PHONE).matches, () => false);

/** The citation heat map's cells: links from `sm` up; on a phone a picture — 16 px cells set edge to edge are no
 *  targets for a thumb (R12), and the list of chapters below has a full-size row for each (review finding A1a-22). */
function HeatCells({ groups, tabbed, current, scale, onGroup, picture }: {
  groups: VerseToc["groups"]; tabbed: boolean; current?: string; scale: ReturnType<typeof heatScale>; onGroup: (key: string) => void; picture?: boolean;
}) {
  return (
    <div aria-hidden={picture || undefined} className={cn("flex-wrap gap-y-2", tabbed ? "gap-x-4" : "gap-x-0", picture ? "flex sm:hidden" : "hidden sm:flex")}>
      {groups.map((g) => (
        <div key={g.key} className="flex min-w-0 flex-col gap-1">
          {tabbed && (picture
            ? <span className={cn("label w-fit", g.key === current && "text-accent")}>{g.label}</span>
            : <button type="button" onClick={() => onGroup(g.key)} className={cn("label w-fit", g.key === current ? "text-accent" : "hover:text-ink")}>{g.label}</button>)}
          {/* a chapter link is 18 px: 6 px apart they keep a clear 24 px circle each (WCAG 2.5.8; review finding A9b-13) */}
          <div className={cn("flex flex-wrap", picture ? "gap-[3px]" : "gap-1.5")}>
            {g.divisions.map((d) => picture
              ? <i key={d.key} className="size-4 rounded-[4px] border border-line/70" style={{ background: heatBg(scale.level(d.cites)) }} />
              : <Link key={d.key} to={to.chapter(d.key)} title={`${tabbed ? `${g.label} · ` : ""}Chapter ${d.chapter}${d.title ? ` — ${d.title}` : ""} · ${nf(d.cites)} citations`}
                  aria-label={`${g.label} chapter ${d.chapter}, ${d.cites} citations`}
                  className="size-4 rounded-[4px] border border-line/70 transition-transform hover:scale-125 hover:border-accent focus-visible:outline-2 focus-visible:outline-accent sm:size-[18px]" style={{ background: heatBg(scale.level(d.cites)) }} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function Contents({ book }: { book: string }) {
  const q = useVerseToc(book);
  const [sp, setSp] = useSearchParams();
  const toc = q.data;
  const title = toc?.title || BOOK_TITLES[book] || book;
  useDocTitle(title);
  const saved = useMemo(() => loadPositions(), []);
  const all = useMemo(() => (toc?.groups ?? []).flatMap((g) => g.divisions), [toc]);
  const max = useMemo(() => Math.max(0, ...all.map((d) => d.cites)), [all]);
  const scale = useMemo(() => heatScale(max), [max]);
  const phone = usePhone();
  /* a book with texts before its chapters (the Gītā) waits for the index of the prose books too, which names them:
     "Before the chapters" drawn later pushed the list of chapters 120 px down (0.04 at 768 px, A1a-03) */
  const front = useBooks(!!FRONT_MATTER[book]);
  const totals = useMemo(() => all.reduce((s, d) => ({ v: s.v + d.count, w: s.w + d.words, c: s.c + d.cites }), { v: 0, w: 0, c: 0 }), [all]);

  if (q.isLoading || front.isLoading) return <PageSkeleton label="Opening the contents…" />;
  if (q.error || !toc) {
    return <Page className={PAGE_FILL}><PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: title }]} title={title} /><ErrorState error={q.error ?? "No table of contents"} /></Page>;
  }
  if (all.length === 1) return <Navigate replace to={to.chapter(all[0].key)} />;

  const groups = toc.groups;
  const tabbed = groups.length > 1;
  const lastRead = Object.entries(saved).filter(([k]) => all.some((d) => d.key === k)).sort((a, b) => b[1].t - a[1].t)[0]?.[0];
  const gKey = sp.get("g") ?? groups.find((g) => g.divisions.some((d) => d.key === lastRead))?.key ?? groups[0]?.key;
  const group = groups.find((g) => g.key === gKey) ?? groups[0];
  const gMax = Math.max(0, ...(group?.divisions ?? []).map((d) => d.cites));
  /* the reading plan of the book, where it has one (the Gītā: a chapter a day — the rule of the journeys themselves) */
  const plan = book === "BG" ? scripturePlanSlug("BG", all.length) : null;
  /* the chapters of the chosen canto / līlā (of the whole book when it has no parts) */
  const tabs = `toc-${book}`;
  const list = group ? (
    <motion.ol key={group.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {group.divisions.map((d) => {
        const pos = saved[d.key];
        const top = gMax > 0 && d.cites === gMax;
        return (
          <li key={d.key}>
            <Link to={pos ? `${to.chapter(d.key)}#v-${pos.id}` : to.chapter(d.key)} className="card group flex h-full items-start gap-4 p-4 transition-colors hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised font-display text-lg font-semibold tabular-nums text-accent transition-colors group-hover:bg-accent-soft">{d.chapter}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-medium leading-snug text-ink">{d.title || `Chapter ${d.chapter}`}</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="tabular-nums">{nf(d.count)} {d.count === 1 ? "verse" : "verses"}</span>
                  <span className="tabular-nums">{readMinutes(d.words)} min</span>
                  {top && <span className="inline-flex items-center gap-1 text-accent"><Flame className="size-3" />Most cited</span>}
                  {pos && <span className="rounded-full bg-accent-soft px-1.5 text-accent">Resume {pos.label}</span>}
                </span>
                {/* the bar is linear: half the length, half the citations (of the book's most cited chapter) */}
                <span className="mt-2.5 flex items-center gap-2.5" title={`${nf(d.cites)} citations of this chapter's verses elsewhere in the corpus`}>
                  <HeatBar value={max > 0 ? d.cites / max : 0} className="flex-1" />
                  <span className="w-24 shrink-0 text-right text-xs tabular-nums text-faint">{nf(d.cites)} {d.cites === 1 ? "citation" : "citations"}</span>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </motion.ol>
  ) : null;

  return (
    <Page>
      <PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: title }]} eyebrow="Table of contents" title={title}
        actions={<Link to={`/search?book=${encodeURIComponent(book)}`} className={cn(btn, "no-print max-sm:min-h-11")}><Search aria-hidden className="size-4" />Search in this book</Link>}
        lede={plan ? <Link to={to.journey(plan)} className="touch-target inline-flex items-center gap-1.5 text-accent underline-offset-4 hover:underline"><Footprints aria-hidden className="size-4 shrink-0" />Read it chapter by chapter, with your place kept: a guided journey</Link> : undefined} />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={tabbed ? (book === "SB" ? "Cantos" : "Līlās") : "Chapters"} value={nf(tabbed ? groups.length : all.length)} sub={tabbed ? `${nf(all.length)} chapters` : undefined} />
        <Stat label="Verses" value={nf(totals.v)} sub="verses translated together are counted once" />
        <Stat label="Words" value={compact(totals.w)} sub={`≈ ${nf(Math.round(readMinutes(totals.w) / 60))} hours of reading`} />
        <Stat label="Citations" value={nf(totals.c)} sub="in talks, letters, books and purports" />
      </div>

      {/* Whole-book heat map: one cell per chapter */}
      {all.length > 6 && max > 0 && (
        <section aria-label="Citation heat map" className="card mb-8 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="label">How often each chapter is cited — one cell per chapter</h2>
            {/* the colour steps, each with the number of citations it stands for */}
            <ul aria-label="Citations of a chapter's verses elsewhere in the corpus" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted">
              <li className="flex items-center gap-1.5"><i className="size-3 rounded-[3px] border border-line/70" />0</li>
              {scale.legend.map((l) => (
                <li key={l.to} className="flex items-center gap-1.5"><i className="size-3 rounded-[3px] border border-line/70" style={{ background: heatBg(l.level) }} />{l.from === l.to ? nf(l.to) : `${nf(l.from)}–${nf(l.to)}`}</li>
              ))}
            </ul>
          </div>
          {/* links, or on a phone the picture (usePhone) */}
          <HeatCells groups={groups} tabbed={tabbed} current={group?.key} scale={scale} onGroup={(g) => setSp({ g }, { replace: true })} picture={phone} />
          <p className="mt-3 text-xs text-muted sm:hidden">Each cell is a chapter; the chapters are listed below.</p>
        </section>
      )}

      <BeforeTheChapters book={book} />

      {/* the cantos / līlās: the shared tabs — one Tab stop, ← → Home End move between them (A1a-23) */}
      {tabbed && (
        <div className="sticky top-[var(--header-h,3.5rem)] z-20 -mx-4 mb-5 border-b border-line bg-bg/90 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6">
          <Tabs idBase={tabs} aria-label={book === "SB" ? "Cantos" : "Līlās"} value={group?.key ?? ""} onChange={(g) => setSp({ g }, { replace: true })}
            tabs={groups.map((g) => ({ id: g.key, label: g.label, count: g.divisions.length }))} />
        </div>
      )}

      {group && (tabbed
        ? groups.map((g) => <TabPanel key={g.key} idBase={tabs} id={g.key} active={g.key === group.key}>{list}</TabPanel>)
        : list)}
    </Page>
  );
}
