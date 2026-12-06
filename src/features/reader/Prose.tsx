/* /books, /books/:code, /books/:code/:stem — the prose books. */
import { Fragment, useEffect, useMemo, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, BookOpen, Clock, List } from "lucide-react";
import { useBooks, useProse } from "@/lib/data";
import type { ProseBook } from "@/lib/types";
import { fold, rawPath, to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { ErrorState, Page, PageHeader, Stat, compact, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Inline, RichText } from "@/components/RichText";
import { AuthorityBadge, btn, HeatBar, NavArrow, Ornament, PrevNext, SourceLink } from "./bits";
import { BodySkeleton, PageSkeleton, useReadingFonts } from "./skeleton";
import { readMinutes, useDocTitle } from "./lib";
import { KnowledgePanel, Stage4Card } from "./Guarded";
import { CloseInMeaning } from "@/features/sem";

const cleanTitle = (t: string) => t.replace(/[\u0000-\u001f]/g, "").trim();
/** the title without the chapter number some files carry in front of it: "2. Choosing a Spiritual Master", "V. Practicing Yoga…" */
const bareTitle = (t: string) => cleanTitle(t).replace(/^(?:\d+|[IVXL]+)\s*[.:)]\s*/, "");
const norm = (s: string) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

type Entry = ProseBook["chapters"][number];
/** A file that holds nothing but its own heading — the title page of a book (BBD_TITLE: four words, the title) or a bare
 *  "Introduction" whose text is in the next file. There is nothing to read in it: it is not listed, counted or stepped
 *  through as a chapter, and its own address shows it for what it is. */
const headingOnly = (title: string, wc: number) => wc <= Math.max(1, words(bareTitle(title)));
const readable = (book: ProseBook): Entry[] => book.chapters.filter((c) => !headingOnly(c.title, c.wc));
/** Long chapters are stored in parts (KRSNA_CH86_P1 … P5): which part this is, of how many. */
function partOf(id: string, all: Entry[]): { k: number; of: number } | null {
  const m = /^(.*)_P(\d+)$/.exec(id);
  if (!m) return null;
  const of = all.filter((c) => c.id.startsWith(`${m[1]}_P`)).length;
  return of > 1 ? { k: Number(m[2]), of } : null;
}
/** How a book counts: its numbered chapters (a chapter in parts counts once) and its other sections (preface, introduction …). */
function census(book: ProseBook): { chapters: number; other: number } {
  const r = readable(book);
  return { chapters: new Set(r.filter((c) => c.n != null).map((c) => c.n)).size, other: r.filter((c) => c.n == null).length };
}
const plural = (n: number, one: string, many = `${one}s`) => `${nf(n)} ${n === 1 ? one : many}`;

/* ------------------------------------------------------------------ /books */
export function ProseLibrary() {
  const q = useBooks();
  useDocTitle("Books");
  const books = q.data ?? [];
  const max = Math.max(1, ...books.map((b) => b.words));
  const total = books.reduce((s, b) => s + b.words, 0), chapters = books.reduce((s, b) => s + census(b).chapters, 0);
  return (
    <Page>
      <PageHeader crumbs={[{ label: "Home", to: to.home() }, { label: "Books" }]} eyebrow="The prose books" title="Books"
        lede={books.length ? <><span className="tabular-nums text-ink">{books.length}</span> books, <span className="tabular-nums text-ink">{nf(chapters)}</span> chapters and <span className="tabular-nums text-ink">{compact(total)}</span> words of prose — alongside the <Link to={to.library()} className="text-accent underline decoration-accent/40 underline-offset-4">verse-by-verse scriptures</Link>.</> : undefined} />
      {q.isLoading ? <BodySkeleton label="Opening the books…" /> : q.error ? <ErrorState error={q.error} /> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...books].sort((a, b) => b.words - a.words).map((b, i) => { const n = census(b); return (
            <motion.div key={b.code} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.03 }} whileHover={{ y: -3 }}>
              <Link to={to.proseBook(b.code)} className="card group relative flex h-full min-h-44 flex-col overflow-hidden p-5 transition-colors hover:border-books/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-6">
                <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-books/70" />
                <span className="font-display text-xl font-semibold leading-snug tracking-tight text-ink">{b.title}</span>
                <span className="mt-auto pt-5">
                  <HeatBar value={b.words / max} color="var(--c-books)" />
                  <span className="mt-2 flex items-center gap-3 text-xs text-muted">
                    <span className="tabular-nums">{n.chapters > 0 ? plural(n.chapters, "chapter") : plural(n.other, "section")}</span>
                    <span className="tabular-nums">{compact(b.words)} words</span>
                    <ArrowRight className="ml-auto size-4 text-books transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </Link>
            </motion.div>
          ); })}
        </div>
      )}
    </Page>
  );
}

/* ------------------------------------------------------------------ /books/:code */
export function ProseBookToc() {
  const { code = "" } = useParams();
  const q = useBooks();
  const book = q.data?.find((b) => b.code === code);
  useDocTitle(book?.title);
  if (q.isLoading) return <PageSkeleton label="Opening the contents…" />;
  if (q.error || !book) return <Page><PageHeader crumbs={[{ label: "Books", to: to.proseBooks() }, { label: code }]} title="Book not found" /><ErrorState error={q.error ?? `No book with code ${code}`} /></Page>;
  const list = readable(book);
  const n = census(book);
  const max = Math.max(1, ...list.map((c) => c.wc));
  return (
    <Page>
      <PageHeader crumbs={[{ label: "Books", to: to.proseBooks() }, { label: book.title }]} eyebrow="Prose book" title={book.title} />
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {n.chapters > 0
          ? <Stat label="Chapters" value={nf(n.chapters)} sub={n.other > 0 ? `and ${plural(n.other, "other section")} (preface, introduction …)` : undefined} />
          : <Stat label="Sections" value={nf(n.other)} />}
        <Stat label="Words" value={compact(book.words)} />
        <Stat label="Reading time" value={<>{nf(Math.max(1, Math.round(readMinutes(book.words) / 60)))}<span className="ml-1 text-base font-normal text-muted">h</span></>} sub="at an unhurried pace" className="col-span-2 sm:col-span-1" />
      </div>
      <ol className="card divide-y divide-line/70 overflow-hidden">
        {list.map((c, i) => {
          const part = partOf(c.id, book.chapters);
          return (
            <li key={c.id}>
              <Link to={to.proseChapter(book.code, c.id)} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-raised/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-6">
                <span className="w-8 shrink-0 text-right font-display text-lg tabular-nums text-books">{c.n ?? "·"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg leading-snug text-ink group-hover:text-accent">
                    {bareTitle(c.title) || `Section ${i + 1}`}
                    {part && <span className="ml-2 whitespace-nowrap font-sans text-xs tabular-nums text-faint">part {part.k} of {part.of}</span>}
                    {/* a piece somebody else wrote (index/books.json `by`, from the reviewed list scripts/overrides/authorship.json) */}
                    {c.by && <span className="ml-2 font-sans text-xs text-muted">by {c.by}</span>}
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
    </Page>
  );
}

/* ------------------------------------------------------------------ text preparation */
const CC_LILA: Record<string, string> = { adi: "Ādi", madhya: "Madhya", antya: "Antya" };
/** [[bg/6/35|(Bg. 6.35)]] → "(Bg. 6.35)" in a form the citation auto-linker recognises. */
function unwiki(s: string): string {
  return s.replace(/\[\[([^\]|]+)\|([^\]]*)\]\]/g, (_, path: string, label: string) => {
    const p = path.split("/");
    if (p[0] === "cc" && p.length >= 4 && !/cc/i.test(label)) return `(Cc. ${CC_LILA[p[1]] ?? p[1]} ${p[2]}.${p[3]})`;
    return label || path;
  }).replace(/\[\[([^\]]+)\]\]/g, "$1");
}
type Block = { kind: "text"; text: string } | { kind: "quote"; lines: string[] } | { kind: "verse"; lines: string[] } | { kind: "rule" } | { kind: "head"; text: string };
/** One line of a quoted verse as the prose files carry it: a short line of transliteration, a paragraph of its own
 *  ("dehī nityam avadhyo 'yaṁ"). It begins with a lowercase letter and does not end like a sentence. */
const isVerseLine = (l: string) => l.length > 0 && l.length <= 64 && /^\p{Ll}/u.test(l) && !/[.?!"”)]$/.test(l);

/** Drop the duplicated chapter number / title lines at the top, then split into prose runs, quoted verses, rules and
 *  sub-headings. Two or more verse lines in a row (each its own paragraph in the file) become one verse block. */
export function prepareProse(raw: string, title: string, n: number | null): Block[] {
  const lines = unwiki(raw.replace(/\r/g, "")).split("\n");
  const t = norm(bareTitle(title)), tFull = norm(cleanTitle(title));
  let dropped = 0;
  while (lines.length && dropped < 6) {
    const l = lines[0].trim();
    const ln = norm(l);
    if (l === "") { lines.shift(); continue; }
    if ((n != null && (l === String(n) || ln === `chapter ${n}`)) || (t && (ln === t || ln === tFull || ln === `${n} ${t}` || ln === `chapter ${n} ${t}`)) || /^[-*_]{3,}$/.test(l)) { lines.shift(); dropped++; continue; }
    const m = t && n != null ? l.match(/^Chapter\s+\d+\s+/i) : null; // "Chapter 1 <Title> <first sentence…>" run together on one line
    if (m && norm(l).startsWith(`chapter ${n} ${t} `)) {
      const words = bareTitle(title).split(/\s+/).length;
      lines[0] = l.slice(m[0].length).split(/\s+/).slice(words).join(" ");
    }
    break;
  }
  const out: Block[] = [];
  let buf: string[] = [];
  let verse: string[] = [];
  const flushVerse = () => {
    if (verse.length >= 2) { if (buf.length) { out.push({ kind: "text", text: buf.join("\n\n") }); buf = []; } out.push({ kind: "verse", lines: verse }); }
    else buf.push(...verse);      // a single such line is ordinary text
    verse = [];
  };
  const flush = () => { flushVerse(); if (buf.length) { out.push({ kind: "text", text: buf.join("\n\n") }); buf = []; } };
  for (const b of lines.join("\n").split(/\n{2,}/)) {
    const ls = b.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
    if (!ls.length) continue;
    if (ls.length === 1 && isVerseLine(ls[0].trim())) { verse.push(ls[0].trim()); continue; }
    flushVerse();
    if (ls.every((l) => /^\s*>/.test(l))) { flush(); out.push({ kind: "quote", lines: ls.map((l) => l.replace(/^\s*>\s?/, "").trim()).filter(Boolean) }); continue; }
    if (ls.length === 1 && /^[-*_]{3,}$/.test(ls[0].trim())) { flush(); out.push({ kind: "rule" }); continue; }
    const one = ls.length === 1 ? ls[0].trim() : "";
    const words = one.split(/\s+/);
    if (one && one.length <= 70 && words.length >= 2 && words.length <= 10 && !/[.,;:"”’)]$/.test(one) && !/^[*>[(“"]/.test(one) && /^[A-ZĀĪŪŚṚ]/.test(one)
      && words.filter((w) => w.length > 3).every((w) => /^[A-ZĀĪŪŚṚ0-9]/.test(w))) { flush(); out.push({ kind: "head", text: one }); continue; }
    buf.push(ls.join("\n"));
  }
  flush();
  return out;
}

/** A drop cap belongs to a chapter that opens with prose: its first block is text whose first paragraph begins with a
 *  capital letter and runs to more than 200 characters. A chapter that opens with a quoted verse, a line of dialogue or
 *  a short note gets none. */
const DROP_CAP = "[&>p:first-child]:first-letter:float-left [&>p:first-child]:first-letter:mr-2.5 [&>p:first-child]:first-letter:mt-1 [&>p:first-child]:first-letter:font-display [&>p:first-child]:first-letter:text-[3.6em] [&>p:first-child]:first-letter:font-semibold [&>p:first-child]:first-letter:leading-[0.82] [&>p:first-child]:first-letter:text-accent";
function ProseBody({ blocks }: { blocks: Block[] }): ReactNode {
  const first = blocks[0];
  const para = first?.kind === "text" ? first.text.split(/\n{2,}/)[0] : "";
  const dropCap = /^\p{Lu}/u.test(para) && para.length > 200;
  return (
    <div>
      {blocks.map((b, i) => b.kind === "text" ? (
        <RichText key={i} text={b.text} className={cn("text-ink/95", i === 0 && dropCap && DROP_CAP)} />
      ) : b.kind === "quote" ? (
        <blockquote key={i} className="prose-reading my-7 border-l-2 border-accent/60 py-0.5 pl-5 italic text-ink/90">
          {b.lines.map((l, j) => <div key={j}><Inline text={l} /></div>)}
        </blockquote>
      ) : b.kind === "verse" ? (
        <div key={i} lang="sa-Latn" className="prose-reading my-7 text-center italic leading-[1.7] text-ink/90">
          {b.lines.map((l, j) => <div key={j}><Inline text={l} /></div>)}
        </div>
      ) : b.kind === "rule" ? <Ornament key={i} className="my-9" />
        : <h2 key={i} className="h-section mb-4 mt-12">{b.text}</h2>)}
    </div>
  );
}

/* ------------------------------------------------------------------ /books/:code/:stem */
export function ProseChapter() {
  const { code = "", stem = "" } = useParams();
  const q = useProse(code, stem);
  const books = useBooks();
  const book: ProseBook | undefined = books.data?.find((b) => b.code === code);
  const entry = book?.chapters.find((c) => c.id === stem);
  /* a piece somebody else wrote, although its file carries Śrīla Prabhupāda's authorship like the rest of the book:
     the page says who, and the badge shows the corrected code (index/books.json: by, tier, byNote) */
  const others = entry?.by && entry.tier ? { code: entry.tier, author: entry.by, note: entry.byNote } : null;
  const d = q.data;
  const rawText = d ? (d.full_chapter_text ?? (d.full_text as string | undefined) ?? d.chunks?.map((c) => c.text).join("\n\n") ?? "") : "";
  const rawTitle = d?.chapter_title ?? entry?.title ?? "";
  /* the chapter's number: the index gives none to front matter, where the raw file says 0 — and 0 is not a chapter number */
  const n = (entry ? entry.n : d?.chapter_number) || null;
  const section = d && typeof d.section === "string" ? d.section : "";
  const title = bareTitle(rawTitle) || (section ? section.replace(/^\w/, (m) => m.toUpperCase()) : stem.replace(/_/g, " "));
  const blocks = useMemo(() => (rawText ? prepareProse(rawText, rawTitle || title, n) : []), [rawText, rawTitle, title, n]);
  const bookTitle = d?.book_title ?? book?.title ?? code;
  const part = book ? partOf(stem, book.chapters) : null;
  const wc = d ? (d.word_count ?? words(rawText)) : 0;
  const bare = d ? headingOnly(rawTitle || title, wc) : false;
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
    return { href: to.proseChapter(code, c.id), label: c.n != null ? `Chapter ${c.n}${p ? ` · part ${p.k} of ${p.of}` : ""}` : bareTitle(c.title) || "Section", sub: c.n != null ? bareTitle(c.title) : undefined };
  };
  const before = at >= 0 ? list[at - 1] : book && order >= 0 ? [...book.chapters.slice(0, order)].reverse().find((c) => !headingOnly(c.title, c.wc)) : undefined;
  const after = at >= 0 ? list[at + 1] : book && order >= 0 ? book.chapters.slice(order + 1).find((c) => !headingOnly(c.title, c.wc)) : undefined;
  const prev = step(before), next = step(after);
  const where = n != null ? `Chapter ${n}${part ? `, part ${part.k}` : ""}` : bare && norm(title) === norm(bookTitle) ? "Title page" : title;
  const crumbs = [{ label: "Books", to: to.proseBooks() }, { label: bookTitle, to: to.proseBook(code) }, { label: where }];

  if (q.isLoading || !fontsReady) return <PageSkeleton label="Opening the chapter…" reading />;
  if (q.error || !d) return <Page><PageHeader crumbs={crumbs} title="Chapter not found" /><ErrorState error={q.error ?? "Missing chapter"} /></Page>;
  const actions = (
    <span className="no-print contents">{/* on paper: the text, not the controls (index.css, print) */}
      <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous chapter"} />
      <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next chapter"} />
      {!bare && <BookmarkButton kind="chapter" id={stem} title={`${title} — ${bookTitle}`} href={to.proseChapter(code, stem)} />}
    </span>
  );

  /* a file that is only a heading: say so, and lead on to the text */
  if (bare) {
    const titlePage = norm(title) === norm(bookTitle);
    return (
      <Page>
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

  return (
    <Page>
      <motion.div aria-hidden className="fixed inset-x-0 top-14 z-30 h-0.5 origin-left bg-accent" style={{ scaleX: progress }} />
      <PageHeader crumbs={crumbs} eyebrow={<>{bookTitle}{n != null && <> · Chapter {n}</>}{part && <> · part {part.k} of {part.of}</>}</>} title={title} actions={actions}
        lede={others ? <>By {others.author} — not Śrīla Prabhupāda’s own words.{others.note ? <> {others.note}</> : null}</> : undefined} />
      <div className="measure mx-auto mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-2.5 text-xs text-muted">
        {wc > 0 && <span className="inline-flex items-center gap-1.5 tabular-nums"><Clock className="size-3.5" />{readMinutes(wc)} min · {nf(wc)} words</span>}
        <AuthorityBadge profile={d.authority_profile} corrected={others} />
        <SourceLink path={rawPath.prose(code, stem)} className="no-print ml-auto" />
      </div>
      <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="measure mx-auto">
        {blocks.length ? <ProseBody blocks={blocks} /> : <p className="py-10 text-center text-muted">This chapter has no text in the source file.</p>}
        <KnowledgePanel kind="b" id={stem} className="no-print mt-12" />
        {/* stage 3 → stage 4 status of this chapter's file (pipeline feature); renders nothing until that feature exists */}
        <Stage4Card kind="b" id={stem} className="mt-6" />
        <Ornament className="mt-12" />
        <PrevNext prev={prev} next={next} pending={books.isPending} className="no-print" />
        {book && at >= 0 && <p className="no-print mt-4 text-center text-xs tabular-nums text-faint"><Fragment>{at + 1} of {list.length} in </Fragment><Link to={to.proseBook(code)} className="hover:text-accent">{book.title}</Link></p>}
        {/* passages from other works closest in wording (search by meaning); loads only near the window, hides itself when it has nothing */}
        <CloseInMeaning key={`m-${stem}`} kind="book" id={stem} className="no-print mt-12" />
      </motion.article>
    </Page>
  );
}
