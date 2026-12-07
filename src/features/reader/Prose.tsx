/* /books, /books/:code, /books/:code/:stem — the prose books.
   The text of a chapter is prepared by ./proseText — a module without React, so that a program can run it over every
   file of the collection and compare the result with the file. This file draws what that module returns and keeps the
   reader's place: every block has the address of its paragraph (#p12), the address follows the reading, this browser
   remembers where the reader stopped, and ← → turn to the previous and the next chapter. */
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Link, Navigate, useLocation, useNavigate, useNavigationType, useParams } from "react-router-dom";
import { motion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, BookOpen, Clock, Footprints, History, List, Search, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getJSON, indexUrl, useBooks, useManifest, useProse } from "@/lib/data";
import type { ProseBook, SourceNotes } from "@/lib/types";
import { BOOK_TITLES, divisionLabel, rawPath, to, unwiki } from "@/lib/refs";
import { useUi } from "@/lib/store";
import { cn } from "@/lib/cn";
import { ErrorState, Page, PageHeader, Stat, compact, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Inline } from "@/components/RichText";
import { isWidgetTarget } from "@/features/shell/dom";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
import { arrival, keepPlace, markShown } from "@/features/lectures/position";
import { findPassage, markWords, paintMark, scrollToRange } from "@/features/lectures/find";
import { CloseInMeaning } from "@/features/sem";
import { bookJourneySlug } from "@/features/journeys/definitions";
import { hasFiguresFile } from "@/features/provenance/figures";
import { AuthorityBadge, btn, HeatBar, iconBtn, NavArrow, Ornament, PrevNext, SourceLink } from "./bits";
import { BodySkeleton, PAGE_FILL, PageSkeleton, useReadingFonts } from "./skeleton";
import { clearPosition, isTyping, loadPositions, readMinutes, savePosition, useDocTitle, type SavedPos } from "./lib";
import { KnowledgePanel, Stage4Card } from "./Guarded";
import {
  bareTitle, bestHeading, blockAt, census, censusOf, followedBy, headingOnly, norm, parseProsePosKey, passageStart, placeOf, prepareProse, prosePosKey, wordCount,
  type Block,
} from "./proseText";

type Entry = ProseBook["chapters"][number];
/** The keys the handler in ChapterView adds, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [{ keys: ["←"], label: "Previous chapter" }, { keys: ["→"], label: "Next chapter" }];
/** The search page narrowed to one book, the box empty (A4a-36: "Search in this book"). */
const searchIn = (code: string) => `/search?book=${encodeURIComponent(code)}`;
/** What there is to read in a book: its files without those that hold only a heading (./proseText: headingOnly). */
const readable = (book: ProseBook): Entry[] => book.chapters.filter((c) => !headingOnly(c.title, c.wc));
/** A known fault of the chapter's source file — index/source_notes.json, unit id → one plain sentence (A1a-15: the
 *  garbled Sanskrit of BBD_CH01). Asked for only when the index was written by the generator that writes that file
 *  (hasFiguresFile, as the Data files page does): an older index has none, and a 404 counts as a fault. `ready` once
 *  the answer is in, or is not to be had: the jump to a place (#p12, a remembered paragraph) waits for it, so the note
 *  never pushes the text down after the jump. The text itself does not wait (it is drawn whole without the list —
 *  scripts/qa/fidelity/prose.mjs draws it so). */
function useSourceNote(id: string): { note: string | null; ready: boolean } {
  const m = useManifest();
  const on = hasFiguresFile(m.data);
  const q = useQuery({ queryKey: ["index", "source_notes.json"], queryFn: () => getJSON<SourceNotes>(indexUrl("source_notes.json")), enabled: on, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  const note = q.data?.[id];
  return { note: typeof note === "string" && note.trim() ? note : null, ready: !m.isLoading && !(on && q.isLoading) };
}
/** Long chapters are stored in parts (KRSNA_CH86_P1 … P5): which part this is, of how many. */
function partOf(id: string, all: Entry[]): { k: number; of: number } | null {
  const m = /^(.*)_P(\d+)$/.exec(id);
  if (!m) return null;
  const of = all.filter((c) => c.id.startsWith(`${m[1]}_P`)).length;
  return of > 1 ? { k: Number(m[2]), of } : null;
}
/** The chapters of a book that are stored in more than one file. */
function inParts(book: ProseBook): number[] {
  const files = new Map<number, number>();
  for (const c of readable(book)) if (c.n != null) files.set(c.n, (files.get(c.n) ?? 0) + 1);
  return [...files].filter(([, k]) => k > 1).map(([n]) => n);
}
/** What a row is called. One file gives its chapter no title of its own (TLC_CH23: "23."): its number stands for it. */
const entryTitle = (c: Pick<Entry, "title" | "n">) => bareTitle(c.title) || (c.n != null ? `Chapter ${c.n}` : "Untitled section");
const plural = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;
const num = "tabular-nums text-ink";

/* ---------- the place a reader stopped at (the position store of ./lib, keys "b:<code>/<stem>", place "p12") ---------- */
const paraOf = (pos: SavedPos | undefined | null): number | null => {
  const m = pos && typeof pos.id === "string" ? /^p(\d{1,6})$/.exec(pos.id) : null;
  return m ? Number(m[1]) : null;
};
/** The chapters this browser remembers a place in, most recent first — only those the index lists. */
function recentPlaces(books: ProseBook[], most = 3): { key: string; href: string; pos: SavedPos }[] {
  const out: { key: string; href: string; pos: SavedPos }[] = [];
  const all = Object.entries(loadPositions()).filter(([, p]) => p && typeof p === "object").sort((a, b) => (b[1].t || 0) - (a[1].t || 0));
  for (const [key, pos] of all) {
    const at = parseProsePosKey(key);
    if (!at || paraOf(pos) == null || !books.some((b) => b.code === at.code && b.chapters.some((c) => c.id === at.stem))) continue;
    out.push({ key, href: `${to.proseChapter(at.code, at.stem)}#${pos.id}`, pos });
    if (out.length === most) break;
  }
  return out;
}

/* ------------------------------------------------------------------ /books */
export function ProseLibrary() {
  const q = useBooks();
  useDocTitle("Books");
  const books = useMemo(() => q.data ?? [], [q.data]);
  const max = Math.max(1, ...books.map((b) => b.words));
  const total = books.reduce((s, b) => s + b.words, 0);
  /* one count for every page that names a figure (./proseText: census) — "chapters" are the numbered chapters, a chapter
     stored in parts counted once; the files of the source are called files */
  const all = useMemo(() => censusOf(books), [books]);
  const split = useMemo(() => books.reduce((s, b) => s + inParts(b).length, 0), [books]);
  const recent = useMemo(() => recentPlaces(books), [books]);
  return (
    <Page>
      <PageHeader eyebrow="The prose books" title="Books"
        lede={books.length ? <><span className={num}>{books.length}</span> books, <span className={num}>{nf(all.chapters)}</span> chapters and <span className={num}>{compact(total)}</span> words of prose — alongside the <Link to={to.library()} className="text-accent underline decoration-accent/40 underline-offset-4">verse-by-verse scriptures</Link>.</> : undefined} />
      {recent.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <span className="label flex items-center gap-1.5"><History aria-hidden className="size-3.5" />Continue reading</span>
          {recent.map(({ key, href, pos }) => (
            <Link key={key} to={href} className="chip max-w-full py-1 hover:border-books/60 hover:text-ink max-sm:min-h-11 max-sm:px-3.5">
              <span className="shrink-0 font-medium text-books">{String(pos.label ?? "")}</span>
              <span className="truncate">{String(pos.title ?? "")}</span>
            </Link>
          ))}
        </div>
      )}
      {q.isLoading ? <BodySkeleton label="Opening the books…" /> : q.error ? <ErrorState error={q.error} /> : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...books].sort((a, b) => b.words - a.words).map((b, i) => { const n = census(b.chapters); return (
              <motion.div key={b.code} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.03 }} whileHover={{ y: -3 }}>
                <Link to={to.proseBook(b.code)} className="card group relative flex h-full min-h-44 flex-col overflow-hidden p-5 transition-colors hover:border-books/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-6">
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-books/70" />
                  <span className="font-display text-xl font-semibold leading-snug tracking-tight text-ink">{b.title}</span>
                  <span className="mt-auto pt-5">
                    <HeatBar value={b.words / max} color="var(--c-books)" />
                    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="tabular-nums">{n.chapters > 0 ? plural(n.chapters, "chapter") : plural(n.sections, "section")}</span>
                      {n.chapters > 0 && n.sections > 0 && <span className="tabular-nums">{plural(n.sections, "other section")}</span>}
                      <span className="tabular-nums">{compact(b.words)} words</span>
                      <ArrowRight className="ml-auto size-4 text-books transition-transform group-hover:translate-x-1" />
                    </span>
                  </span>
                </Link>
              </motion.div>
            ); })}
          </div>
          {/* what the figures stand for: nothing of the source is left out of the count without being named */}
          <p className="mt-6 max-w-3xl text-pretty text-sm text-muted">
            In the source these books are <span className={num}>{nf(all.files)}</span> files: <span className={num}>{nf(all.chapterFiles)}</span> hold
            the <span className={num}>{nf(all.chapters)}</span> chapters{split > 0 && <> ({plural(split, "long chapter is", "long chapters are")} stored in parts)</>},{" "}
            <span className={num}>{nf(all.sections)}</span> hold other sections — forewords, prefaces, introductions and the shorter pieces of a book — and{" "}
            <span className={num}>{nf(all.headings)}</span> hold only a heading (the title pages); those are not listed.
          </p>
        </>
      )}
    </Page>
  );
}

/** An address that names no book or no chapter of the prose books: said plainly, with the ways on. */
function NotInBooks({ what, crumb, book }: { what: "book" | "chapter"; crumb: string; book?: ProseBook }) {
  useDocTitle(what === "book" ? "Book not found" : "Chapter not found");
  return (
    <Page className={PAGE_FILL}>{/* as tall as the skeleton before it: the footer does not jump up (A1a-03) */}
      <PageHeader crumbs={[{ label: "Books", to: to.proseBooks() }, ...(book ? [{ label: book.title, to: to.proseBook(book.code) }] : []), { label: crumb }]} eyebrow="Not in the corpus"
        title={what === "book" ? "Book not found" : "Chapter not found"}
        lede={what === "book" ? <>No prose book has the code “{crumb}”.</> : <>No chapter of the prose books has the address “{crumb}”.</>} />
      <div className="flex flex-wrap gap-2">
        {book && <Link to={to.proseBook(book.code)} className={btn}><List className="size-4" />Contents of {book.title}</Link>}
        <Link to={to.proseBooks()} className={btn}><BookOpen className="size-4" />All prose books</Link>
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ /books/:code */
export function ProseBookToc() {
  const { code = "" } = useParams();
  const loc = useLocation();
  const q = useBooks();
  const book = q.data?.find((b) => b.code === code);
  useDocTitle(book?.title);
  const saved = useMemo(() => loadPositions(), []);
  if (q.isLoading) return <PageSkeleton label="Opening the contents…" />;
  if (q.error) return <Page className={PAGE_FILL}><PageHeader crumbs={[{ label: "Books", to: to.proseBooks() }, { label: code }]} title="Books" /><ErrorState error={q.error} /></Page>;
  if (!book) {
    /* the codes are written in capitals: an address in another letter case is sent on to the book's own */
    const own = q.data?.find((b) => b.code === code.toUpperCase());
    return own ? <Navigate replace to={to.proseBook(own.code) + loc.search + loc.hash} /> : <NotInBooks what="book" crumb={code} />;
  }
  const list = readable(book);
  const n = census(book.chapters);
  const parts = inParts(book);
  const max = Math.max(1, ...list.map((c) => c.wc));
  const after = followedBy(book.code);      // the verse book these texts stand before (the front matter of the Gītā)
  const plan = bookJourneySlug(book);      // its reading plan, by the rule of the journeys themselves
  return (
    <Page>
      <PageHeader crumbs={[{ label: "Books", to: to.proseBooks() }, { label: book.title }]} eyebrow="Prose book" title={book.title}
        actions={<Link to={searchIn(book.code)} className={cn(btn, "no-print max-sm:min-h-11")}><Search aria-hidden className="size-4" />Search in this book</Link>}
        lede={plan ? <Link to={to.journey(plan)} className="touch-target inline-flex items-center gap-1.5 text-accent underline-offset-4 hover:underline"><Footprints aria-hidden className="size-4 shrink-0" />Read it chapter by chapter, with your place kept: a guided journey</Link> : undefined} />
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {n.chapters > 0
          ? <Stat label="Chapters" value={nf(n.chapters)} sub={n.sections > 0 ? `and ${plural(n.sections, "other section")} (preface, introduction …)` : undefined} />
          : <Stat label="Sections" value={nf(n.sections)} />}
        <Stat label="Words" value={compact(book.words)} />
        <Stat label="Reading time" value={<>{nf(Math.max(1, Math.round(readMinutes(book.words) / 60)))}<span className="ml-1 text-base font-normal text-muted">h</span></>} sub="at an unhurried pace" className="col-span-2 sm:col-span-1" />
      </div>
      <ol className="card divide-y divide-line/70 overflow-hidden">
        {list.map((c) => {
          const part = partOf(c.id, book.chapters);
          const at = paraOf(saved[prosePosKey(book.code, c.id)]);
          return (
            <li key={c.id}>
              <Link to={at != null ? `${to.proseChapter(book.code, c.id)}#p${at}` : to.proseChapter(book.code, c.id)} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-raised/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-6">
                <span className="w-8 shrink-0 text-right font-display text-lg tabular-nums text-books">{c.n ?? "·"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg leading-snug text-ink group-hover:text-accent">
                    {entryTitle(c)}
                    {part && <span className="ml-2 whitespace-nowrap font-sans text-xs tabular-nums text-faint">part {part.k} of {part.of}</span>}
                    {/* a piece somebody else wrote (index/books.json `by`, from the reviewed list scripts/overrides/authorship.json) */}
                    {c.by && <span className="ml-2 font-sans text-xs text-muted">by {c.by}</span>}
                    {at != null && <span className="ml-2 whitespace-nowrap rounded-full bg-accent-soft px-1.5 font-sans text-xs text-accent">Resume</span>}
                  </span>
                  {/* linear: the longest section of the book fills the bar */}
                  <HeatBar value={c.wc / max} color="var(--c-books)" className="mt-2 max-w-56" />
                </span>
                <span className="shrink-0 text-xs tabular-nums text-faint"><Clock aria-hidden className="mr-1 inline size-3.5 align-[-0.2em] max-sm:hidden" />{readMinutes(c.wc)} min</span>
              </Link>
            </li>
          );
        })}
      </ol>
      {/* how the rows above relate to the files of the source — shown where the two differ */}
      {(n.headings > 0 || n.chapterFiles !== n.chapters) && (
        <p className="mt-4 max-w-3xl text-pretty text-sm text-muted">
          In the source this book is <span className={num}>{plural(n.files, "file")}</span>
          {n.chapters > 0 && <>: {n.chapterFiles !== n.chapters
            ? <><span className={num}>{nf(n.chapterFiles)}</span> hold the <span className={num}>{nf(n.chapters)}</span> chapters ({parts.length === 1 ? `chapter ${parts[0]} is` : `chapters ${parts.join(" and ")} are`} stored in parts)</>
            : <><span className={num}>{nf(n.chapters)}</span> for the chapters</>}</>}
          {n.sections > 0 && <>{n.chapters > 0 ? ", " : ": "}<span className={num}>{nf(n.sections)}</span> for {n.chapters > 0 ? "the other sections" : "the sections"}</>}
          {n.headings > 0 && <> and <span className={num}>{nf(n.headings)}</span> that {n.headings === 1 ? "holds" : "hold"} only a heading ({n.headings === 1 ? "the title page" : "the title page and a bare heading"}; not listed)</>}.
        </p>
      )}
      {after && (
        <div className="mt-6">
          <Link to={to.book(after.book)} className={cn(btn, "border-accent/40 text-ink max-sm:min-h-11")}><BookOpen className="size-4 text-accent" />The chapters of {BOOK_TITLES[after.book] ?? after.book}<ArrowRight className="size-4" /></Link>
        </div>
      )}
    </Page>
  );
}

/* ------------------------------------------------------------------ the text column */
const BLOCK = "scroll-mt-24";      // a block gone to by its address stands clear of the site's header
/** A block that an address has just led to: marked for a moment, without moving a letter of the text. */
const MARK = "rounded-[2px] bg-accent-soft shadow-[0_0_0_0.5rem_var(--accent-soft)]";
/** A drop cap belongs to a chapter that opens with prose: its first block is a paragraph that begins with a capital
 *  letter and runs to more than 200 characters. A chapter that opens with a quoted verse, a line of dialogue or a short
 *  note gets none. */
const DROP_CAP = "first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:font-display first-letter:text-[3.6em] first-letter:font-semibold first-letter:leading-[0.82] first-letter:text-accent";
type ParaBlock = Extract<Block, { kind: "para" }>;
/** A paragraph of several short lines (a quoted verse in translation, lines of a song) is set as a quotation — the rule
 *  of RichText for every text of the site, each line measured as it reads, link code taken off. Lines the file itself
 *  ends with a line-break mark are an address, a signature or a list: they stay plain lines. */
const quoteLike = (b: ParaBlock) => !b.breaks && b.lines.length >= 2 && b.lines.every((l) => unwiki(l).length < 70);   // measured as the line reads

const ProseBody = memo(function ProseBody({ blocks, flash }: { blocks: Block[]; flash: number | null }) {
  /* paragraphs in a row stand in one column of running text, as they do in the file */
  const groups = useMemo(() => {
    const out: (ParaBlock[] | Exclude<Block, ParaBlock>)[] = [];
    for (const b of blocks) {
      const last = out[out.length - 1];
      if (b.kind !== "para") out.push(b);
      else if (Array.isArray(last)) last.push(b);
      else out.push([b]);
    }
    return out;
  }, [blocks]);
  const first = blocks[0];
  const dropCap = first?.kind === "para" && !first.breaks && !quoteLike(first) && /^\p{Lu}/u.test(first.lines[0]) && first.lines.join("\n").length > 200;
  /* every block carries the number of its paragraph in the file: id="p12" is its address, [data-p] is what the page follows */
  const at = (b: Block) => ({ id: `p${b.p}`, "data-p": b.p });
  const cls = (b: Block, own?: string | false) => cn(BLOCK, "transition-[background-color,box-shadow] duration-700", own, flash === b.p && MARK);
  const lines = (ls: string[]) => ls.map((l, j) => <div key={j}><Inline text={l} /></div>);
  return (
    <div>
      {groups.map((g) => Array.isArray(g) ? (
        <div key={g[0].p} className="prose-reading text-ink/95">
          {g.map((b) => quoteLike(b)
            ? <blockquote key={b.p} {...at(b)} className={cls(b, "my-4 border-l-2 border-accent/60 pl-4 italic text-ink/90")}>{lines(b.lines)}</blockquote>
            : <p key={b.p} {...at(b)} className={cls(b, b === first && dropCap && DROP_CAP)}>{b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}<Inline text={l} /></Fragment>)}</p>)}
        </div>
      ) : g.kind === "quote" ? (
        <blockquote key={g.p} {...at(g)} className={cls(g, "prose-reading my-7 border-l-2 border-accent/60 py-0.5 pl-5 italic text-ink/90")}>{lines(g.lines)}</blockquote>
      ) : g.kind === "verse" ? (
        <div key={g.p} {...at(g)} lang="sa-Latn" className={cls(g, "prose-reading my-7 text-center italic leading-[1.7] text-ink/90")}>{lines(g.lines)}</div>
      ) : g.kind === "rule" ? (
        <div key={g.p} {...at(g)} className={BLOCK}><Ornament className="my-9" /></div>
      ) : g.kind === "head" ? (
        <h2 key={g.p} {...at(g)} className={cls(g, "h-section mb-4 mt-12")}><Inline text={g.text} /></h2>
      ) : (
        /* a table of the file (one, in Reservoir of Pleasure): its cells in rows, nothing more */
        <div key={g.p} {...at(g)} className={cls(g, "my-7 overflow-x-auto")}>
          <table className="w-full border-collapse text-left font-sans text-sm text-muted">
            <tbody>{g.rows.map((r, i) => <tr key={i} className="border-b border-line/70 last:border-b-0">{r.map((c, j) => <td key={j} className={cn("py-2 pr-4 align-top", j === 0 && "text-ink")}><Inline text={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      ))}
    </div>
  );
});

/* ------------------------------------------------------------------ the reader's place in a chapter */
/** px from the top of the window: the block whose top has crossed this line is the one being read */
const READ_LINE = 132;

/** The place of the reader in a chapter, kept three ways.
 *    · An address that names a place is gone to and marked for a moment: #p12 (paragraph 12 of the file), #c3456 (the
 *      paragraph that holds character 3456 of the file's text) or #S03 (where passage 3 of the file begins — the
 *      knowledge layer's address of a statement's source) — from a link, or typed by hand while the chapter is open.
 *    · The address follows the reading (#p12 replaces itself as the paragraphs pass), so the place can be copied and
 *      shared, and a reload returns to it. The router is not told (it would scroll the page to the paragraph's top at
 *      every change); Back and Forward put the page back themselves.
 *    · This browser remembers the paragraph (the position store of ./lib): "Continue reading" on /books, "Resume" in a
 *      book's contents, and — on a later visit by a plain link — the offer to continue there. It is forgotten at the
 *      end of the chapter, and at its top once the reader has gone back there. */
function usePlace({ shown, blocks, resolve, text, storeKey, label, title }: {
  /** the text is on the screen */
  shown: boolean; blocks: Block[];
  /** the block an address names ("#p12", "#c3456", "#S03"), or null */
  resolve: (hash: string) => Block | null;
  text: RefObject<HTMLDivElement | null>; storeKey: string;
  /** how the place is named in "Continue reading": "Chapter 3" and the title beside it */
  label: string; title: string;
}) {
  const loc = useLocation();
  const navType = useNavigationType();
  const [flash, setFlash] = useState<number | null>(null);
  const [offer, setOffer] = useState<Block | null>(null);
  const flashT = useRef(0);
  const settle = useRef<() => void>(() => {});
  const tracking = useRef(false);

  const goTo = useCallback((b: Block, mark = false, words = "") => {
    settle.current();
    const top = b === blocks[0];      // the first block is the top of the chapter: its heading stays in view
    // "?mark=<words>" with "#S03" (a link from the knowledge layer, A10b-36): the words the statement rests on are looked
    // for from that passage on, painted and brought into view; not found → the passage's paragraph, as before
    const root = text.current;
    const r = words && root ? findPassage(root, words, document.getElementById(`p${b.p}`)) : null;
    paintMark(r);
    // the page is still settling for a moment (a late font, panels below): the jump is repeated until the reader moves
    settle.current = keepPlace(() => {
      if (r) scrollToRange(r);
      else if (top) window.scrollTo({ top: 0, behavior: "instant" });
      else document.getElementById(`p${b.p}`)?.scrollIntoView({ behavior: "instant", block: "start" });
    }, text.current);
    if (mark) { setFlash(b.p); window.clearTimeout(flashT.current); flashT.current = window.setTimeout(() => setFlash(null), 2400); }
  }, [blocks, text]);
  useEffect(() => () => { window.clearTimeout(flashT.current); settle.current(); paintMark(null); }, []);

  /* ---- arriving, and every later change of the address while the chapter stays open ----
       by a link, or an address typed by hand → its #p12 is gone to; without one, a remembered place is offered
       by reload, Back or Forward             → the router puts the page back itself where the text was still in memory;
                                                otherwise the place in the address, else the remembered one, is gone to */
  const arrived = useRef<{ loc: unknown; mode: "fresh" | "return"; hadText: boolean } | null>(null);
  if (arrived.current?.loc !== loc) {
    // a history entry the router did not make (it carries no state) is an address typed by hand
    const typed = navType === "POP" && typeof window !== "undefined" && window.history.state === null;
    arrived.current = { loc, mode: typed ? "fresh" : arrival(navType, loc.key), hadText: shown };
  }
  useEffect(() => { markShown(loc.key); }, [loc.key]);
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (!shown || handled.current === loc || !arrived.current) return;
    const { mode, hadText } = arrived.current;
    const target = resolve(window.location.hash);      // the address as it stands (the router's copy may be older)
    const p = paraOf(loadPositions()[storeKey]);
    const kept = p == null ? null : blockAt(blocks, { p });
    const saved = kept && kept !== blocks[0] ? kept : null;
    const b = mode === "fresh" ? target : hadText ? null : target ?? saved;
    const done = () => { handled.current = loc; tracking.current = true; };
    if (!b) { if (mode === "fresh" && saved) setOffer(saved); done(); return; }
    tracking.current = false;
    const words = b === target && /^#S\d+$/i.test(window.location.hash) ? markWords(new URLSearchParams(window.location.search).get("mark")) : "";
    const t = window.setTimeout(() => { goTo(b, mode === "fresh", words); done(); }, 60);
    return () => window.clearTimeout(t);
  }, [shown, loc, blocks, resolve, storeKey, goTo]);

  /* ---- the address and the memory follow the reading ---- */
  useEffect(() => {
    const root = text.current;
    if (!shown || !root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-p]"));
    if (!els.length) return;
    const path = window.location.pathname;
    let timer = 0, moved = false;
    /** the last block whose top is at or above the reading line (their tops grow down the page) */
    const current = (): HTMLElement | null => {
      let lo = 0, hi = els.length - 1, hit = -1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (els[mid].getBoundingClientRect().top <= READ_LINE) { hit = mid; lo = mid + 1; } else hi = mid - 1; }
      return hit < 0 ? null : els[hit];
    };
    const write = () => {
      timer = 0;
      if (!tracking.current || window.location.pathname !== path) return;      // still arriving, or the reader has left
      const el = current();
      const atTop = !el || el === els[0];
      const atEnd = els[els.length - 1].getBoundingClientRect().bottom <= window.innerHeight;
      const hash = atTop ? "" : `#${el.id}`;
      if (window.location.hash !== hash) {
        try { window.history.replaceState(window.history.state, "", path + window.location.search + hash); } catch { /* too many changes in a short time (Safari): the next one will do */ }
      }
      if (atEnd || (atTop && moved)) clearPosition(storeKey);
      else if (!atTop) { savePosition(storeKey, { id: el.id, label, title, t: Date.now() }); moved = true; }
    };
    const on = () => { window.clearTimeout(timer); timer = window.setTimeout(write, 500); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); window.clearTimeout(timer); };
  }, [shown, blocks, text, storeKey, label, title]);

  return {
    flash, offer,
    accept: () => { if (offer) goTo(offer, true); setOffer(null); },
    dismiss: () => { clearPosition(storeKey); setOffer(null); },
  };
}

/* ------------------------------------------------------------------ /books/:code/:stem */
export function ProseChapter() {
  const { code = "", stem = "" } = useParams();
  const loc = useLocation();
  const books = useBooks();
  const book = books.data?.find((b) => b.code === code);
  const entry = book?.chapters.find((c) => c.id === stem);
  /* The index lists every file of the prose books, in capitals. An address in another letter case, or under another
     book's code, is sent on to the chapter's own address; one that names no file is not asked for at all. */
  if (books.data && !entry) {
    const s = stem.toUpperCase();
    const own = books.data.find((b) => b.chapters.some((c) => c.id === s));
    if (own) return <Navigate replace to={to.proseChapter(own.code, s) + loc.search + loc.hash} />;
    return <NotInBooks what="chapter" crumb={stem} book={book ?? books.data.find((b) => b.code === code.toUpperCase())} />;
  }
  /* The file is asked for at once, beside the index, only where the address has the form of a file of that book
     ("POP/POP_CH03"); any other address waits for the index, which sends it on or says it is not there — so no file
     that does not exist is asked for (the three texts before the Gītā's chapters, "BG_FRONT_MATTER/BG_INTRO_SP", wait too). */
  const early = /^[A-Z0-9_]+$/.test(code) && /^[A-Z0-9_]+$/.test(stem) && stem.startsWith(`${code}_`);
  if (books.isPending && !early) return <PageSkeleton label="Opening the chapter…" reading />;
  return <ChapterView key={`${code}/${stem}`} code={code} stem={stem} book={book} entry={entry} pending={books.isPending} />;
}

function ChapterView({ code, stem, book, entry, pending }: { code: string; stem: string; book?: ProseBook; entry?: Entry; pending: boolean }) {
  const navigate = useNavigate();
  const q = useProse(code, stem);
  /* a piece somebody else wrote, although its file carries Śrīla Prabhupāda's authorship like the rest of the book:
     the page says who, and the badge shows the corrected code (index/books.json: by, tier, byNote) */
  const others = entry?.by && entry.tier ? { code: entry.tier, author: entry.by, note: entry.byNote } : null;
  const d = q.data;
  const rawText = d ? (d.full_chapter_text ?? (d.full_text as string | undefined) ?? d.chunks?.map((c) => c.text).join("\n\n") ?? "") : "";
  const rawTitle = d?.chapter_title ?? entry?.title ?? "";
  /* the chapter's number: the index gives none to front matter, where the raw file says 0 — and 0 is not a chapter number */
  const n = (entry ? entry.n : d?.chapter_number) || null;
  const section = d && typeof d.section === "string" ? d.section : "";
  const named = bareTitle(rawTitle) || (section ? section.replace(/^\w/, (m) => m.toUpperCase()) : n != null ? `Chapter ${n}` : stem.replace(/_/g, " "));
  const prepared = useMemo(() => (rawText ? prepareProse(rawText, rawTitle || named, n) : null), [rawText, rawTitle, named, n]);
  const blocks = useMemo(() => prepared?.blocks ?? [], [prepared]);
  /* the heading lines taken off the top of the text are printed as the page's heading — in the file's best spelling */
  const title = useMemo(() => (prepared ? bestHeading(named, prepared.lead) : named), [named, prepared]);
  const bookTitle = d?.book_title ?? book?.title ?? code;
  const part = book ? partOf(stem, book.chapters) : null;
  const wc = d ? (d.word_count ?? wordCount(rawText)) : 0;
  const bare = d ? headingOnly(rawTitle || named, wc) : false;
  useDocTitle(d ? (bare && norm(title) === norm(bookTitle) ? bookTitle : `${title} · ${bookTitle}`) : null);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  const fontsReady = useReadingFonts();      // the chapter is drawn once, in its own face: no re-wrap when it arrives

  /* previous / next among what there is to read (heading-only files are stepped over) */
  const list = useMemo(() => (book ? readable(book) : []), [book]);
  const at = list.findIndex((c) => c.id === stem);
  const order = book ? book.chapters.findIndex((c) => c.id === stem) : -1;
  const step = (c: Entry | undefined) => {
    if (!c || !book) return null;
    const p = partOf(c.id, book.chapters);
    return { href: to.proseChapter(code, c.id), label: c.n != null ? `Chapter ${c.n}${p ? ` · part ${p.k} of ${p.of}` : ""}` : entryTitle(c), sub: c.n != null ? bareTitle(c.title) || undefined : undefined };
  };
  const before = at >= 0 ? list[at - 1] : book && order >= 0 ? [...book.chapters.slice(0, order)].reverse().find((c) => !headingOnly(c.title, c.wc)) : undefined;
  const after = at >= 0 ? list[at + 1] : book && order >= 0 ? book.chapters.slice(order + 1).find((c) => !headingOnly(c.title, c.wc)) : undefined;
  /* the texts before the chapters of a verse book (the Gītā's Foreword, Preface, Introduction): after the last of them
     comes the book's first chapter */
  const verses = followedBy(code);
  const onward = verses && book && !after ? { href: to.chapter(verses.first), label: divisionLabel(verses.first), sub: BOOK_TITLES[verses.book] ?? verses.book } : null;
  const prev = step(before), next = step(after) ?? onward;
  const where = n != null ? `Chapter ${n}${part ? `, part ${part.k}` : ""}` : bare && norm(title) === norm(bookTitle) ? "Title page" : title;
  const crumbs = [{ label: "Books", to: to.proseBooks() }, { label: bookTitle, to: to.proseBook(code) }, { label: where }];

  /* ---- keyboard: ← → turn to the previous and the next chapter, as on a verse page. The listener reads the neighbours
     from a ref that is brought up to date before the browser paints. ---- */
  const turn = useRef({ prev: prev?.href, next: next?.href });
  useLayoutEffect(() => { turn.current = { prev: prev?.href, next: next?.href }; });
  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || isTyping(e)) return;      // with Shift the arrows mark text
      if (e.defaultPrevented || isWidgetTarget(e.target)) return;      // the arrows belong to tabs, a menu or an open dialog
      const ui = useUi.getState();
      if (ui.drawerVerse || ui.paletteOpen) return;
      const href = e.key === "ArrowLeft" ? turn.current.prev : e.key === "ArrowRight" ? turn.current.next : undefined;
      if (!href) return;
      e.preventDefault();
      navigate(href);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [navigate]);

  const text = useRef<HTMLDivElement>(null);
  const source = useSourceNote(stem);
  /* "shown" for the place logic: the text is drawn, and nothing above it is still to come (the note on the source file) */
  const shown = !!d && fontsReady && source.ready && !bare && blocks.length > 0;
  const chunks = d?.chunks;
  const resolve = useCallback((hash: string) => placeOf(hash, blocks, (k) => passageStart(rawText, chunks, k)), [blocks, rawText, chunks]);
  const place = usePlace({ shown, blocks, resolve, text, storeKey: prosePosKey(code, stem), label: where, title: n != null ? `${title} — ${bookTitle}` : bookTitle });

  /* a heading-only file waits for the index too: its "Begin reading / Read on" button names the next chapter from it,
     and a button that came in later pushed "Contents" and the source line down (0.012 at 375 px, A1a-03) */
  if (q.isLoading || !fontsReady || (bare && pending)) return <PageSkeleton label="Opening the chapter…" reading />;
  if (q.error || !d) return <Page className={PAGE_FILL}><PageHeader crumbs={crumbs} title={entry ? entryTitle(entry) : "Chapter"} /><ErrorState error={q.error ?? "Missing chapter"} /></Page>;
  const actions = (
    <span className="no-print contents">{/* on paper: the text, not the controls (index.css, print) */}
      <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous chapter"} />
      <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next chapter"} />
      <Link to={searchIn(code)} aria-label={`Search in ${bookTitle}`} title="Search in this book" className={cn(iconBtn, "max-sm:size-11")}><Search className="size-4" /></Link>
      {!bare && <BookmarkButton kind="chapter" id={stem} title={`${title} — ${bookTitle}`} href={to.proseChapter(code, stem)} />}
    </span>
  );

  /* a file that is only a heading: say so, and lead on to the text */
  if (bare) {
    const titlePage = norm(title) === norm(bookTitle);
    return (
      <Page className={PAGE_FILL}>{/* a short page after the tall skeleton: the footer stays below the window (A1a-03) */}
        <PageHeader crumbs={crumbs} eyebrow={titlePage ? "Title page" : bookTitle} title={title} actions={actions} />
        <div className="measure">
          <p className="text-pretty text-lg text-muted">
            {titlePage
              ? <>This file of the source holds the title of the book and nothing more.</>
              : <>This file of the source holds only the heading “{title}”.{next && <> The text follows in the next section.</>}</>}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {next && <Link to={next.href} className={cn(btn, "border-accent/40 text-ink")}><BookOpen className="size-4 text-accent" />{titlePage ? "Begin reading" : "Read on"}: {next.sub ? `${next.label} — ${next.sub}` : next.label}</Link>}
            <Link to={to.proseBook(code)} className={btn}><List className="size-4" />Contents</Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4 text-xs text-muted">
            <AuthorityBadge profile={d.authority_profile} corrected={others} />
            <SourceLink path={rawPath.prose(code, stem)} />
          </div>
          {/* stage 3 → stage 4 status of this file (pipeline feature); renders nothing until that feature exists */}
          <Stage4Card kind="b" id={stem} className="mt-6" />
        </div>
      </Page>
    );
  }

  const last = blocks.length ? blocks[blocks.length - 1].pEnd : 0;
  return (
    <Page>
      <motion.div aria-hidden className="fixed inset-x-0 top-[var(--header-h,3.5rem)] z-30 h-0.5 origin-left bg-accent" style={{ scaleX: progress }} />
      <PageHeader crumbs={crumbs} eyebrow={<>{bookTitle}{n != null && <> · Chapter {n}</>}{part && <> · part {part.k} of {part.of}</>}</>} title={title} actions={actions}
        lede={others ? <>By {others.author} — not Śrīla Prabhupāda’s own words.{others.note ? <> {others.note}</> : null}</> : undefined} />
      <div className="measure mx-auto mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-2.5 text-xs text-muted">
        {wc > 0 && <span className="inline-flex items-center gap-1.5 tabular-nums"><Clock className="size-3.5" />{readMinutes(wc)} min · {nf(wc)} words</span>}
        <AuthorityBadge profile={d.authority_profile} corrected={others} />
        <SourceLink path={rawPath.prose(code, stem)} className="no-print ml-auto" />
      </div>
      {/* a place remembered from an earlier visit: offered, not imposed */}
      {place.offer && (
        <div role="status" className="no-print measure mx-auto mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm text-ink">
          <History aria-hidden className="size-4 shrink-0 text-accent" />
          <span className="min-w-0 flex-1">You stopped reading at paragraph <span className="tabular-nums">{place.offer.p}</span> of <span className="tabular-nums">{last}</span>.</span>
          <button type="button" onClick={place.accept} className="btn btn-sm btn-primary">Continue from there</button>
          <button type="button" aria-label="Dismiss: read from the beginning" onClick={place.dismiss} className="grid size-7 place-items-center rounded-full text-muted hover:text-ink max-sm:size-11"><X className="size-4" /></button>
        </div>
      )}
      <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="measure mx-auto">
        {/* a known fault of the source file (A1a-15): said once, quietly, at the head of the text — never in its type */}
        {source.note && <p className="mb-6 text-xs text-muted"><span className="font-medium">Source file:</span> {source.note}</p>}
        <div ref={text}>
          {blocks.length ? <ProseBody blocks={blocks} flash={place.flash} /> : <p className="py-10 text-center text-muted">This chapter has no text in the source file.</p>}
        </div>
        {/* the file ends with the heading of the next chapter (nine files, A12-06): left out of the text, and said */}
        {prepared?.tail && <p className="mt-6 text-xs text-muted"><span className="font-medium">Source file:</span> The source file ends this chapter with the heading “{prepared.tail}” of the next chapter; it is left out here.</p>}
        <KnowledgePanel kind="b" id={stem} className="no-print mt-12" />
        {/* stage 3 → stage 4 status of this chapter's file (pipeline feature); renders nothing until that feature exists */}
        <Stage4Card kind="b" id={stem} className="mt-6" />
        <Ornament className="mt-12" />
        <PrevNext prev={prev} next={next} pending={pending} className="no-print" />
        {book && at >= 0 && <p className="no-print mt-4 text-center text-xs tabular-nums text-faint">{at + 1} of {list.length} in <Link to={to.proseBook(code)} className="touch-target hover:text-accent">{book.title}</Link></p>}
        {/* passages from other works closest in wording (search by meaning); loads only near the window, hides itself when it has nothing */}
        <CloseInMeaning key={`m-${stem}`} kind="book" id={stem} className="no-print mt-12" />
      </motion.article>
    </Page>
  );
}
