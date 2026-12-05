/* /books, /books/:code, /books/:code/:stem — the prose books. */
import { Fragment, useMemo, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, Clock } from "lucide-react";
import { useBooks, useProse } from "@/lib/data";
import type { ProseBook } from "@/lib/types";
import { fold, rawPath, to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, Stat, compact, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Inline, RichText } from "@/components/RichText";
import { AuthorityBadge, HeatBar, NavArrow, Ornament, PrevNext, SizeControl, SourceLink } from "./bits";
import { readMinutes, useDocTitle } from "./lib";
import { KnowledgePanel, Stage4Card } from "./Guarded";

const cleanTitle = (t: string) => t.replace(/[\u0000-\u001f]/g, "").trim();
const bareTitle = (t: string) => cleanTitle(t).replace(/^\d+\s*[.:)]\s*/, "");
const norm = (s: string) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();

/* ------------------------------------------------------------------ /books */
export function ProseLibrary() {
  const q = useBooks();
  useDocTitle("Books");
  const books = q.data ?? [];
  const max = Math.max(1, ...books.map((b) => b.words));
  const words = books.reduce((s, b) => s + b.words, 0), chapters = books.reduce((s, b) => s + b.chapters.length, 0);
  return (
    <Page>
      <PageHeader crumbs={[{ label: "Home", to: to.home() }, { label: "Books" }]} eyebrow="The prose books" title="Books"
        lede={books.length ? <><span className="tabular-nums text-ink">{books.length}</span> books, <span className="tabular-nums text-ink">{nf(chapters)}</span> chapters and <span className="tabular-nums text-ink">{compact(words)}</span> words of prose — alongside the <Link to={to.library()} className="text-accent underline decoration-accent/40 underline-offset-4">verse-by-verse scriptures</Link>.</> : undefined} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} /> : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...books].sort((a, b) => b.words - a.words).map((b, i) => (
            <motion.div key={b.code} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 12) * 0.03 }} whileHover={{ y: -3 }}>
              <Link to={to.proseBook(b.code)} className="card group relative flex h-full min-h-44 flex-col overflow-hidden p-5 transition-colors hover:border-books/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-6">
                <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-books/70" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-books">{b.code.replace(/_/g, " ")}</span>
                <span className="mt-1.5 font-display text-xl font-semibold leading-snug tracking-tight text-ink">{b.title}</span>
                <span className="mt-auto pt-5">
                  <HeatBar value={b.words / max} color="var(--c-books)" />
                  <span className="mt-2 flex items-center gap-3 text-xs text-muted">
                    <span className="tabular-nums">{b.chapters.length} {b.chapters.length === 1 ? "chapter" : "chapters"}</span>
                    <span className="tabular-nums">{compact(b.words)} words</span>
                    <ArrowRight className="ml-auto size-4 text-books transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </Link>
            </motion.div>
          ))}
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
  if (q.isLoading) return <Page><Loading /></Page>;
  if (q.error || !book) return <Page><PageHeader crumbs={[{ label: "Books", to: to.proseBooks() }, { label: code }]} title="Book not found" /><ErrorState error={q.error ?? `No book with code ${code}`} /></Page>;
  const max = Math.max(1, ...book.chapters.map((c) => c.wc));
  return (
    <Page>
      <PageHeader crumbs={[{ label: "Books", to: to.proseBooks() }, { label: book.title }]} eyebrow="Prose book" title={book.title} />
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Chapters" value={nf(book.chapters.length)} />
        <Stat label="Words" value={compact(book.words)} />
        <Stat label="Reading time" value={<>{nf(Math.max(1, Math.round(readMinutes(book.words) / 60)))}<span className="ml-1 text-base font-normal text-muted">h</span></>} sub="at an unhurried pace" className="col-span-2 sm:col-span-1" />
      </div>
      <ol className="card divide-y divide-line/70 overflow-hidden">
        {book.chapters.map((c, i) => (
          <li key={c.id}>
            <Link to={to.proseChapter(book.code, c.id)} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-raised/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-6">
              <span className="w-8 shrink-0 text-right font-display text-lg tabular-nums text-books">{c.n ?? "·"}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg leading-snug text-ink group-hover:text-accent">{bareTitle(c.title) || `Section ${i + 1}`}</span>
                <HeatBar value={c.wc / max} color="var(--c-books)" className="mt-2 max-w-56" />
              </span>
              <span className="hidden shrink-0 items-center gap-1 text-xs tabular-nums text-faint sm:flex"><Clock className="size-3.5" />{readMinutes(c.wc)} min</span>
            </Link>
          </li>
        ))}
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
type Block = { kind: "text"; text: string } | { kind: "quote"; lines: string[] } | { kind: "rule" } | { kind: "head"; text: string };

/** Drop the duplicated chapter number / title lines at the top, then split into prose runs, quoted verses, rules and sub-headings. */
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
  const flush = () => { if (buf.length) { out.push({ kind: "text", text: buf.join("\n\n") }); buf = []; } };
  for (const b of lines.join("\n").split(/\n{2,}/)) {
    const ls = b.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
    if (!ls.length) continue;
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

function ProseBody({ blocks }: { blocks: Block[] }): ReactNode {
  const firstText = blocks.findIndex((b) => b.kind === "text");
  return (
    <div>
      {blocks.map((b, i) => b.kind === "text" ? (
        <RichText key={i} text={b.text} className={i === firstText && /^[A-Za-zĀ-ž]/.test(b.text)
          ? "text-ink/95 [&>p:first-child]:first-letter:float-left [&>p:first-child]:first-letter:mr-2.5 [&>p:first-child]:first-letter:mt-1 [&>p:first-child]:first-letter:font-display [&>p:first-child]:first-letter:text-[3.6em] [&>p:first-child]:first-letter:font-semibold [&>p:first-child]:first-letter:leading-[0.82] [&>p:first-child]:first-letter:text-accent" : "text-ink/95"} />
      ) : b.kind === "quote" ? (
        <blockquote key={i} className="prose-reading my-7 border-l-2 border-accent/60 py-0.5 pl-5 italic text-ink/90">
          {b.lines.map((l, j) => <div key={j}><Inline text={l} /></div>)}
        </blockquote>
      ) : b.kind === "rule" ? <Ornament key={i} className="my-9" />
        : <h2 key={i} className="mb-4 mt-12 font-display text-2xl font-semibold tracking-tight text-ink">{b.text}</h2>)}
    </div>
  );
}

/* ------------------------------------------------------------------ /books/:code/:stem */
export function ProseChapter() {
  const { code = "", stem = "" } = useParams();
  const q = useProse(code, stem);
  const books = useBooks();
  const book: ProseBook | undefined = books.data?.find((b) => b.code === code);
  const idx = book ? book.chapters.findIndex((c) => c.id === stem) : -1;
  const d = q.data;
  const rawText = d ? (d.full_chapter_text ?? (d.full_text as string | undefined) ?? d.chunks?.map((c) => c.text).join("\n\n") ?? "") : "";
  const rawTitle = d?.chapter_title ?? (idx >= 0 ? book!.chapters[idx].title : "") ?? "";
  const n = d?.chapter_number ?? (idx >= 0 ? book!.chapters[idx].n : null) ?? null;
  const section = d && typeof d.section === "string" ? d.section : "";
  const title = bareTitle(rawTitle) || (section ? section.replace(/^\w/, (m) => m.toUpperCase()) : stem.replace(/_/g, " "));
  const blocks = useMemo(() => (rawText ? prepareProse(rawText, rawTitle || title, n) : []), [rawText, rawTitle, title, n]);
  const bookTitle = d?.book_title ?? book?.title ?? code;
  useDocTitle(d ? `${title} · ${bookTitle}` : null);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });

  const link = (i: number) => {
    const c = book?.chapters[i];
    return c ? { href: to.proseChapter(code, c.id), label: c.n != null ? `Chapter ${c.n}` : bareTitle(c.title) || "Section", sub: c.n != null ? bareTitle(c.title) : undefined } : null;
  };
  const prev = idx > 0 ? link(idx - 1) : null, next = idx >= 0 ? link(idx + 1) : null;
  const crumbs = [{ label: "Books", to: to.proseBooks() }, { label: bookTitle, to: to.proseBook(code) }, { label: n != null ? `Chapter ${n}` : title }];

  if (q.isLoading) return <Page><Loading label="Opening the chapter…" /></Page>;
  if (q.error || !d) return <Page><PageHeader crumbs={crumbs} title="Chapter not found" /><ErrorState error={q.error ?? "Missing chapter"} /></Page>;
  const wc = d.word_count ?? 0;
  return (
    <Page>
      <motion.div aria-hidden className="fixed inset-x-0 top-14 z-30 h-0.5 origin-left bg-accent" style={{ scaleX: progress }} />
      <PageHeader crumbs={crumbs} eyebrow={<>{bookTitle}{n != null && <> · Chapter {n}</>}</>} title={title}
        actions={<>
          <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous chapter"} />
          <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next chapter"} />
          <BookmarkButton kind="chapter" id={stem} title={`${title} — ${bookTitle}`} href={to.proseChapter(code, stem)} />
        </>} />
      <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-2.5 text-xs text-muted">
        {wc > 0 && <span className="inline-flex items-center gap-1.5 tabular-nums"><Clock className="size-3.5" />{readMinutes(wc)} min · {nf(wc)} words</span>}
        <AuthorityBadge profile={d.authority_profile} />
        <span className="ml-auto flex items-center gap-3"><SourceLink path={rawPath.prose(code, stem)} /><SizeControl /></span>
      </div>
      <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="mx-auto max-w-3xl">
        {blocks.length ? <ProseBody blocks={blocks} /> : <p className="py-10 text-center text-muted">This chapter has no text in the source file.</p>}
        <KnowledgePanel kind="b" id={stem} className="mt-12" />
        {/* stage 3 → stage 4 status of this chapter's file (pipeline feature); renders nothing until that feature exists */}
        <Stage4Card kind="b" id={stem} className="mt-6" />
        <Ornament className="mt-12" />
        <PrevNext prev={prev} next={next} />
        {book && idx >= 0 && <p className="mt-4 text-center text-xs tabular-nums text-faint"><Fragment>{idx + 1} of {book.chapters.length} in </Fragment><Link to={to.proseBook(code)} className="hover:text-accent">{book.title}</Link></p>}
      </motion.article>
    </Page>
  );
}
