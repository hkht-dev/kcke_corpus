/* /knowledge/unit/:kind/:id — the full knowledge view of one item: everything the knowledge layer holds about
   one verse / talk / letter / book chapter, every part expanded, with a concept map and a JSON export.
   The page is a set of study notes ABOUT a text: it names the source and sends the reader back to it. */
import { useEffect, useMemo, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpenText, Braces, Download, FileCheck2, Sparkles } from "lucide-react";
import { kgTo, kgUrl, useKgUnit, type KgKind, type KgPart, type KgUnit } from "@/lib/kg";
import { useBooks, useLectureMap, useLetterMap, divisionKey } from "@/lib/data";
import { BOOK_TITLES, catLabel, divisionLabel, fmtDate, to, verseBook, verseLabel } from "@/lib/refs";
import { Empty, Loading, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { KgNotice } from "@/features/kg/KgNotice";
import { KIND_LABEL, SECTIONS, bookCodeOf, buildView, headline, isEmptyView, isKgKind, normaliseParts, partNoun, sectionCount, sourceHref, type KgView } from "./kgview";
import { DomainTags, LABEL, ReviewLine, SectionBody, type SectionCtx } from "./sections";
import { ConceptMap } from "./ConceptMap";

/** What we know about the source text itself (from the stage-3 indexes). */
interface SourceInfo {
  title: string; meta: string[];
  href: string;                       // the original text
  /** the same bookmark the reading page of this text saves (kind + id), so a text is saved once wherever it is saved from */
  bookmark: { kind: string; id: string; href: string; title?: string } | null;
  bookCode?: string;
}

/* One small component per kind, so a verse page never downloads the talks index (and so on). */
function VerseUnit({ id }: { id: string }) {
  const book = verseBook(id);
  return <UnitView kind="v" id={id} info={{
    title: verseLabel(id), meta: [BOOK_TITLES[book] ?? book, BOOK_TITLES[book] ? divisionLabel(divisionKey(id)) : ""].filter(Boolean),
    href: to.verse(id), bookmark: { kind: "verse", id, href: to.verse(id) },
  }} />;
}
function TalkUnit({ id }: { id: string }) {
  const l = useLectureMap().data?.get(id);
  return <UnitView kind="l" id={id} info={{
    title: l?.t || id.replace(/_/g, " "), meta: l ? [fmtDate(l.d), l.loc ?? "", catLabel(l.cat)].filter(Boolean) : [],
    href: to.lecture(id), bookmark: { kind: "lecture", id, href: to.lecture(id) },
  }} />;
}
function LetterUnit({ id }: { id: string }) {
  const l = useLetterMap().data?.get(id);
  return <UnitView kind="t" id={id} info={{
    title: l ? `Letter to ${l.to}` : id.replace(/_/g, " "), meta: l ? [fmtDate(l.d), l.loc ?? ""].filter(Boolean) : [],
    href: to.letter(id), bookmark: { kind: "letter", id, href: to.letter(id) },
  }} />;
}
function ChapterUnit({ id }: { id: string }) {
  const books = useBooks().data;
  const book = books?.find((b) => b.chapters.some((c) => c.id === id));
  const ch = book?.chapters.find((c) => c.id === id);
  const code = book?.code ?? bookCodeOf(id);
  return <UnitView kind="b" id={id} info={{
    title: ch?.title || id.replace(/_/g, " "), meta: book ? [book.title, ch?.n != null ? `Chapter ${ch.n}` : ""].filter(Boolean) : [],
    href: to.proseChapter(code, id), bookCode: code,
    bookmark: { kind: "chapter", id, href: to.proseChapter(code, id), title: ch?.title && book ? `${ch.title} — ${book.title}` : undefined },
  }} />;
}

export default function UnitPage() {
  const { kind, id = "" } = useParams();
  if (!isKgKind(kind) || !id) {
    return (
      <Page wide>
        <PageHeader eyebrow="Knowledge view" title="No such item" crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Unknown item" }]} />
        <Empty icon={<Sparkles />} title="This address does not name a text" action={<Link to={kgTo.hub()} className="btn max-sm:h-11">Explore the knowledge layer</Link>}>
          A knowledge view belongs to one verse, talk, letter or book chapter.
        </Empty>
      </Page>
    );
  }
  const U = kind === "v" ? VerseUnit : kind === "l" ? TalkUnit : kind === "t" ? LetterUnit : ChapterUnit;
  return <U key={`${kind}/${id}`} id={id} />;
}

function exportJson(unit: KgUnit) {
  const blob = new Blob([JSON.stringify(unit, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `knowledge-${unit.kind ?? "unit"}-${unit.id ?? "export"}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function UnitView({ kind, id, info }: { kind: KgKind; id: string; info: SourceInfo }) {
  const q = useKgUnit(kind, id);
  const parts = useMemo(() => normaliseParts(q.data?.parts), [q.data]);
  const all = useMemo(() => buildView(parts), [parts]);
  const has = !!q.data && !isEmptyView(all);
  const multi = parts.length > 1;
  const noun = partNoun(kind);

  // deep links (#part-3, #q-…): the content arrives after the navigation, so scroll to the target ourselves
  useEffect(() => {
    if (!has) return;
    let hash = "";
    try { hash = decodeURIComponent(window.location.hash.slice(1)); } catch { /* malformed hash: ignore */ }
    if (!hash) return;
    const question = hash.startsWith("q-");
    let flashed = false;
    const jump = () => {
      const el = document.getElementById(hash);
      if (!el) return;
      el.scrollIntoView({ block: question ? "center" : "start", behavior: "instant" });
      if (question && !flashed && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        flashed = true;
        el.animate?.([{ backgroundColor: "var(--accent-soft)" }, { backgroundColor: "transparent" }], { duration: 2600, easing: "ease-out" });
      }
    };
    // now, and once more when late layout (fonts, parts sized on first paint) has settled
    const raf = requestAnimationFrame(jump);
    const late = window.setTimeout(jump, 450);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(late); };
  }, [has]);

  const original = (
    <Link to={info.href} className="btn btn-primary max-sm:h-11"><BookOpenText aria-hidden className="size-4" />Read the original<ArrowRight aria-hidden className="size-4" /></Link>
  );

  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: `${KIND_LABEL[kind]} notes` }, { label: info.title }]}
        eyebrow={<>Knowledge view · {KIND_LABEL[kind]}</>}
        title={info.title}
        lede={info.meta.length ? info.meta.join(" · ") : undefined}
        actions={info.bookmark ? <BookmarkButton kind={info.bookmark.kind} id={info.bookmark.id} title={info.bookmark.title ?? info.title} href={info.bookmark.href} /> : undefined}
      />

      <div className="-mt-3 mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
        {original}
        <span className="max-w-md text-sm text-muted">These are study notes <em>about</em> the text — the words of Śrīla Prabhupāda are in the original.</span>
      </div>

      <KgNotice className="mb-6" />

      {q.isLoading ? <Loading label="Gathering the notes…" />
        : !has ? (
          <Empty icon={<Sparkles />} title="No knowledge layer for this item yet" action={<div className="flex min-w-0 flex-wrap justify-center gap-2">{original}<Link to={kgTo.hub()} className="btn max-sm:h-11">Explore the knowledge layer</Link></div>}>
            The study notes for this {KIND_LABEL[kind].toLowerCase()} have not been prepared — the knowledge layer is still being built, text by text. The original is ready to read.
          </Empty>
        ) : (
          <>
            <Overview v={all} parts={parts.length} noun={noun} full={to.stage4(kind, id)} />
            <ConceptMap parts={parts} kind={kind} className="mt-6" />

            {multi && (
              <nav aria-label={`${noun}s of this ${KIND_LABEL[kind].toLowerCase()}`} className="glass sticky top-[calc(var(--header-h,3.5rem)+0.5rem)] z-20 mt-8 flex items-center gap-2 rounded-full px-3 py-1.5">
                <span className={cn(LABEL, "shrink-0")}>{noun}</span>
                <div className="scrollbar-thin flex min-w-0 flex-1 gap-1 overflow-x-auto">
                  {parts.map((p) => (
                    <a key={p.seg} href={`#part-${p.seg}`} aria-label={`${noun} ${p.seg}`} className="grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1.5 text-xs font-medium tabular-nums text-muted transition-colors hover:bg-accent-soft hover:text-accent">{p.seg}</a>
                  ))}
                </div>
              </nav>
            )}

            <div className={cn("space-y-8", multi ? "mt-6" : "mt-8")}>
              {parts.map((p, i) => <PartNotes key={p.seg ?? i} part={p} kind={kind} id={id} multi={multi} bookCode={info.bookCode} />)}
            </div>

            <footer className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-5 text-xs text-muted">
              <Link to={info.href} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:underline sm:min-h-0"><BookOpenText aria-hidden className="size-3.5" />Read the original</Link>
              <button type="button" onClick={() => q.data && exportJson(q.data)} className="btn btn-sm max-sm:h-11"><Download aria-hidden className="size-3.5" />Export as JSON</button>
              <a href={kgUrl(`unit/${kind}/${encodeURIComponent(id)}.json`)} target="_blank" rel="noreferrer" title="The condensed file this page is drawn from" className="inline-flex min-h-11 items-center gap-1.5 hover:text-accent sm:min-h-0"><Braces aria-hidden className="size-3.5" />Knowledge digest file</a>
              {/* the raw stage 4 extraction file(s) of this text, beside the stage 3 file they were made from */}
              <Link to={to.stage4(kind, id)} title="The complete extraction this page is drawn from, beside the source text it was made from" className="inline-flex min-h-11 items-center gap-1.5 hover:text-accent sm:ml-auto sm:min-h-0"><FileCheck2 aria-hidden className="size-3.5" />Knowledge file and status</Link>
            </footer>
          </>
        )}
    </Page>
  );
}

/** The whole item at a glance: what this page holds, its domains, and where review stands. The digest is a trimmed selection
    of the extraction (a verse with 21 concepts and 18 claims arrives with 7 and 3), so the counts are labelled as such. */
function Overview({ v, parts, noun, full }: { v: KgView; parts: number; noun: string; full: string }) {
  const cells = SECTIONS.filter((s) => s.key !== "brief").map((s) => ({ ...s, n: sectionCount(v, s.key) })).filter((s) => s.n > 0);
  return (
    <section aria-label="At a glance" className="card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className={LABEL}>At a glance</div>
        {parts > 1 && <div className="text-xs tabular-nums text-faint">{nf(parts)} {noun.toLowerCase()}s</div>}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-5 xl:flex xl:flex-wrap xl:gap-x-12">
        {cells.map((c) => (
          <div key={c.key}>
            <dd className="font-display text-2xl font-semibold tabular-nums leading-none text-ink">{nf(c.n)}</dd>
            <dt className="mt-1 text-xs text-muted">{c.n === 1 ? c.one : c.label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-3xl text-xs leading-relaxed text-faint">
        A condensed selection: the counts are of what this page shows, not of everything the extraction recorded. The complete extraction is in the{" "}
        <Link to={full} className="font-medium text-accent hover:underline">knowledge file</Link>.
      </p>
      <DomainTags tags={v.tags} max={14} className="mt-4 border-t border-line pt-3" />
      <ReviewLine v={v} max={8} className="mt-3 border-t border-line pt-3" />
    </section>
  );
}

function Block({ title, n, children }: { title: string; n?: number; children: ReactNode }) {
  return (
    <section className="mb-6 break-inside-avoid-column">
      <h3 className={cn(LABEL, "mb-2.5 flex items-center gap-2 text-accent")}>
        {title}{n && n > 1 ? <span className="tabular-nums text-faint">{nf(n)}</span> : null}
        <span aria-hidden className="h-px flex-1 bg-line" />
      </h3>
      {children}
    </section>
  );
}

/** Every section of one part, expanded. */
function PartNotes({ part, kind, id, multi, bookCode }: { part: KgPart; kind: KgKind; id: string; multi: boolean; bookCode?: string }) {
  const v = useMemo(() => buildView([part]), [part]);
  const ctx: SectionCtx = { kind, id, showSeg: false, limit: Infinity, anchors: true, domains: multi };   // one part: its domains are already in "At a glance"
  const noun = partNoun(kind);
  const secs = SECTIONS.filter((s) => sectionCount(v, s.key) > 0);
  const brief = secs.find((s) => s.key === "brief");
  const rest = secs.filter((s) => s.key !== "brief");
  return (
    <article id={part.seg != null ? `part-${part.seg}` : undefined} className={cn("scroll-mt-32", multi && "[contain-intrinsic-size:auto_900px] [content-visibility:auto]")}>
      {multi && (
        <header className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line pb-2">
          <h2 className="h-section">{noun} {part.seg}</h2>
          <span className="text-xs text-muted">{headline(v).join(" · ")}</span>
          <Link to={sourceHref(kind, id, part.seg, bookCode)} className="ml-auto inline-flex min-h-11 items-center gap-1 text-xs font-medium text-accent hover:underline sm:min-h-0">
            {kind === "l" ? `Read this segment in the talk` : "Read the original"}<ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        </header>
      )}
      {secs.length === 0 && <p className="text-sm text-muted">Nothing was extracted from this {noun.toLowerCase()}.</p>}
      {brief && <Block title={brief.label}><div className="max-w-4xl"><SectionBody k="brief" v={v} c={ctx} /></div></Block>}
      {rest.length > 0 && (
        <div className={cn(rest.length > 1 && "lg:columns-2 lg:gap-8")}>
          {rest.map((s) => { const n = sectionCount(v, s.key); return <Block key={s.key} title={n === 1 ? s.one : s.label} n={n}><SectionBody k={s.key} v={v} c={ctx} /></Block>; })}
        </div>
      )}
      <ReviewLine v={v} className={cn(!multi && "hidden")} />
    </article>
  );
}
