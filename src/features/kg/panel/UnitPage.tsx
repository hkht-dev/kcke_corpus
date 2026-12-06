/* /knowledge/unit/:kind/:id — the full knowledge view of one item: everything the knowledge layer holds about
   one verse / talk / letter / book chapter, every part expanded, with a concept map and a JSON export.
   The page is a set of study notes ABOUT a text: it names the source and sends the reader back to it. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BookOpenText, Braces, Copy, Download, FileCheck2, Sparkles } from "lucide-react";
import { kgTo, kgUrl, useKgUnit, type KgKind, type KgPart, type KgUnit } from "@/lib/kg";
import { useBooks, useLectureMap, useLectures, useLetter, useLetterMap, useLetters, useVerse, divisionKey } from "@/lib/data";
import { BOOK_TITLES, catLabel, divisionLabel, fmtDate, to, verseBook, verseLabel } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { KgNotice } from "@/features/kg/KgNotice";
import { usePageTitle } from "@/features/shell/title";
import { KIND_LABEL, SECTIONS, TEXT_NOUN, bookCodeOf, buildView, headline, is404, isEmptyView, isKgKind, normaliseParts, pageAnchors, partNoun, sectionCount, sourceHref, type KgView, type PartAnchors } from "./kgview";
import { DomainTags, LABEL, ReviewLine, SectionBody, type SectionCtx } from "./sections";
import { ConceptMap } from "./ConceptMap";

/** What we know about the source text itself (from the stage-3 indexes). */
interface SourceInfo {
  title: string; meta: string[];
  /** a talk or a letter: its date as the head shows it — also in the tab, since 440 talks are called "Room Conversation" */
  date?: string;
  href: string;                       // the original text
  /** the same bookmark the reading page of this text saves (kind + id), so a text is saved once wherever it is saved from */
  bookmark: { kind: string; id: string; href: string; title?: string } | null;
  bookCode?: string;
}

/* One small component per kind, so a verse page never downloads the talks index (and so on).
   The head of the page (title, date, place) comes from the text's own index entry, which arrives after the page. It is
   drawn ONCE, when that entry is known (`ready`): drawn earlier from the address and corrected later, the title changed
   its height and pushed everything under it (a layout shift of 0.25–0.44, review finding A5b-18). */
/** A date as the head shows it: the full date, else the part of it that is known ("March 1949", "1949"), else "Undated". */
function dateLabel(d: string | null | undefined, dp?: string | null): string {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(d ?? dp ?? "");
  if (!m || m[1] === "0000") return "Undated";
  if (!m[2] || m[2] === "00") return m[1];
  if (!m[3] || m[3] === "00") return fmtDate(`${m[1]}-${m[2]}-01`, { year: "numeric", month: "long" });
  return fmtDate(`${m[1]}-${m[2]}-${m[3]}`);
}
/** True once `waiting` has lasted `ms` (per key). */
function useLate(key: string, waiting: boolean, ms: number): boolean {
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    if (!waiting) return;
    const t = window.setTimeout(() => setLate(key), ms);
    return () => window.clearTimeout(t);
  }, [key, waiting, ms]);
  return waiting && late === key;
}

function VerseUnit({ id }: { id: string }) {
  const book = verseBook(id);
  /* Verses are drawn at once (the head comes from the address). Only when the notes are not there (404) is the verse's
     own file asked for, to tell a verse without notes from an address that names no verse (request A9a-14). */
  const unit = useKgUnit("v", id);
  const own = useVerse(unit.isError && is404(unit.error) ? id : undefined);
  const exists = own.data ? true : own.isError && is404(own.error) ? false : null;
  return <UnitView kind="v" id={id} ready exists={exists} checking={own.isLoading} info={{
    title: verseLabel(id), meta: [BOOK_TITLES[book] ?? book, BOOK_TITLES[book] ? divisionLabel(divisionKey(id)) : ""].filter(Boolean),
    href: to.verse(id), bookmark: { kind: "verse", id, href: to.verse(id) },
  }} />;
}
function TalkUnit({ id }: { id: string }) {
  const index = useLectures(), map = useLectureMap();
  const loc = useLocation();
  /* The talks index is read before the notes are asked for, because it also says whether this address is the SECOND
     file of a recording. The archive keeps 149 recordings in two transcript files; the notes of such a recording are
     kept under the first file, and the talk's own page shows that panel. So does this view: it goes on to the first
     file's notes and says so there. (It used to ask for notes that do not exist — a "not found" line in the console —
     and say "No knowledge layer for this item yet": review finding A5b-28.) */
  if (map.data === undefined && !index.isError) return <Holding />;
  const l = map.data?.get(id);
  if (map.data && !l) return <NoSuchText kind="l" id={id} />;     // the index lists every talk: this address names none
  const first = l?.dupOf ? map.data?.get(l.dupOf) : undefined;
  if (first) return <Navigate replace to={`${kgTo.unit("l", first.id)}${loc.hash}`} state={{ secondFile: id }} />;
  const cameFrom = (loc.state as { secondFile?: unknown } | null)?.secondFile;
  const second = typeof cameFrom === "string" && cameFrom !== id ? map.data?.get(cameFrom) : undefined;
  return <UnitView kind="l" id={id} ready info={{
    title: l?.t || id.replace(/_/g, " "), meta: l ? [dateLabel(l.d, l.dp), l.loc ?? "", catLabel(l.cat)].filter(Boolean) : [],
    date: l ? dateLabel(l.d, l.dp) : undefined,
    href: to.lecture(id), bookmark: { kind: "lecture", id, href: to.lecture(id) },
  }} note={second?.dupOf === id ? (
    <p role="note" data-second-file={second.id} className="mb-6 flex max-w-3xl items-start gap-2.5 rounded-xl border border-dashed border-line px-3.5 py-2.5 text-sm text-muted">
      <Copy aria-hidden className="mt-0.5 size-4 shrink-0 text-faint" />
      <span className="min-w-0">
        The archive keeps this recording in two files. The address you opened belongs to the second file,{" "}
        <Link to={to.lecture(second.id)} className="font-medium text-accent hover:underline">{second.t || second.id.replace(/_/g, " ")}</Link>
        <span> ({dateLabel(second.d, second.dp)}{second.loc ? `, ${second.loc}` : ""})</span>; the study notes of the recording are kept here, under the first.
      </span>
    </p>
  ) : undefined} />;
}
function LetterUnit({ id }: { id: string }) {
  const index = useLetters(), map = useLetterMap(), own = useLetter(id);
  /* The head of a letter can be drawn from two files: the letters index (2 MB — the names, dates and places as the
     library lists them) or the letter's own file (3 KB). The index is used when it is there or arrives within a moment;
     a reader who lands here directly is not kept waiting for it — the head is then drawn from the letter's own file.
     Whichever it was drawn from, it stays so (`from`): a head corrected later would push the notes about.
     From the letter's own file the recipient and the date read exactly as in the index (checked for all 6,582 letters:
     the index cuts the recipient at the first " — ", and so does this); the place does not (1,254 letters: "Cawnpore"
     for Kanpur, "Calcutta, May"), so it is left out rather than shown in a second spelling. */
  const late = useLate(id, map.data === undefined && !index.isError, 1200);
  const [from, setFrom] = useState<"index" | "own" | "address" | null>(null);
  const now = from ?? (
    map.data !== undefined ? "index"
      : own.data !== undefined && (late || index.isError) ? "own"
        : index.isError && own.isError ? "address"          // neither could be read: the head names the address
          : null);
  useEffect(() => { if (from === null && now !== null) setFrom(now); }, [from, now]);
  const l = now === "index" ? map.data?.get(id) : undefined;
  const m = now === "own" ? own.data?.metadata : undefined;
  const recipient = l?.to ?? m?.recipient_name?.split(/\s+[—–]\s+/)[0].trim();
  // no such letter: its own file is not there, and the index (when it could be read) does not list it either
  const exists = map.data?.has(id) || own.data ? true : own.isError && is404(own.error) ? false : null;
  const date = l ? dateLabel(l.d, l.dp) : m ? dateLabel(m.date_written) : undefined;
  // headed as the letter page, its knowledge file page and its embed are: "To Satsvarupa" (request A10a-10 of pipeline)
  return <UnitView kind="t" id={id} ready={now !== null} exists={exists} info={{
    title: recipient ? `To ${recipient}` : id.replace(/_/g, " "),
    meta: l ? [dateLabel(l.d, l.dp), l.loc ?? ""].filter(Boolean) : m ? [dateLabel(m.date_written)] : [],
    date,
    href: to.letter(id), bookmark: { kind: "letter", id, href: to.letter(id), title: recipient ? `Letter to ${recipient}${date ? `, ${date}` : ""}` : undefined },
  }} />;
}
function ChapterUnit({ id }: { id: string }) {
  const q = useBooks();
  const books = q.data;
  const book = books?.find((b) => b.chapters.some((c) => c.id === id));
  const ch = book?.chapters.find((c) => c.id === id);
  const code = book?.code ?? bookCodeOf(id);
  return <UnitView kind="b" id={id} ready={books !== undefined || q.isError} exists={books ? !!book : null} info={{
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

/** The id as a file name every browser and system accepts: without diacritics, anything else unusual as "_".
    (Given 721016_SB_1_2_5_VṚNDĀVANA as it is, Chromium saved the export as "download", without ending — 832 talks
    have Ā, Ṛ, Ī or dots in their id: review finding A5b-21. The file itself holds the id unchanged.) */
const fileStem = (id: string) => id.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[._]+|[._]+$/g, "") || "export";

function exportJson(unit: KgUnit) {
  const blob = new Blob([JSON.stringify(unit, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `knowledge-${unit.kind ?? "unit"}-${fileStem(unit.id ?? "export")}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The page while it cannot be drawn yet: as wide as the page and as tall as the screen, so the footer stays below it
    instead of showing and then being pushed away, and nothing is drawn that would have to move later (A5b-18). */
const Holding = () => <Page wide><div className="min-h-dvh"><Loading label="Gathering the notes…" /></div></Page>;

/** Where each kind of text is listed (the h1 of that page). */
const LIBRARY: Record<KgKind, { label: string; href: string }> = {
  v: { label: "Scriptures", href: to.library() }, l: { label: "Talks", href: to.lectures() },
  t: { label: "Letters", href: to.letters() }, b: { label: "Books", href: to.proseBooks() },
};
/** The address names no text of the library (a mistyped or an old address): said plainly, with no "Read the original"
    and no "being prepared" — neither the text nor its notes exist (request A9a-14 of kg-catalogs). */
function NoSuchText({ kind, id }: { kind: KgKind; id: string }) {
  return (
    <Page wide>
      <PageHeader eyebrow={<>Knowledge view · {KIND_LABEL[kind]}</>} title="No text with this id"
        crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: `${KIND_LABEL[kind]} notes` }, { label: "Unknown item" }]}
        lede={<>The library has no {TEXT_NOUN[kind]} with the id <span className="break-all font-medium text-ink">{id}</span>. The address may be mistyped, or out of date.</>} />
      <div className="flex flex-wrap gap-2">
        <Link to={LIBRARY[kind].href} className="btn max-sm:h-11">{LIBRARY[kind].label}<ArrowRight aria-hidden className="size-4" /></Link>
        <Link to={kgTo.hub()} className="btn max-sm:h-11">Knowledge hub</Link>
      </div>
    </Page>
  );
}

/** exists: false — the address names no text (then nothing else is drawn) · true / null — a text, or not known.
    checking: whether the text exists is being asked just now (verses, after their notes answered 404). */
function UnitView({ kind, id, info, ready, exists = null, checking = false, note }: { kind: KgKind; id: string; info: SourceInfo; ready: boolean; exists?: boolean | null; checking?: boolean; note?: ReactNode }) {
  const q = useKgUnit(kind, id);
  const parts = useMemo(() => normaliseParts(q.data?.parts), [q.data]);
  const all = useMemo(() => buildView(parts), [parts]);
  const views = useMemo(() => parts.map((p) => buildView([p])), [parts]);
  const plan = useMemo(() => pageAnchors(views), [views]);   // in-page anchors, each id once on the page
  const has = !!q.data && !isEmptyView(all);
  const multi = parts.length > 1;
  const noun = partNoun(kind);
  // a piece somebody else wrote (a foreword, an introduction: the reviewed list scripts/overrides/authorship.json)
  const by = typeof q.data?.by === "string" && q.data.by.trim() ? q.data.by.trim() : undefined;
  const byNote = by && typeof q.data?.byNote === "string" ? q.data.byNote.trim() : "";
  // the tab: the text's name, the date of a talk or a letter (two talks called "Room Conversation" must not share a tab
  // title — request A10a-10 of pipeline), then the section
  usePageTitle(exists === false ? "No text with this id" : ready ? info.title : null,
    exists !== false && ready && info.date && info.date !== "Undated" ? info.date : null, "Knowledge");

  // deep links (#part-3, #q-…, #BG_10_01_CL_006 — an item by its stage 4 id): the content arrives after the navigation,
  // so scroll to the target ourselves; a question or an item is centred and flashed once
  useEffect(() => {
    if (!has || !ready) return;
    let hash = "";
    try { hash = decodeURIComponent(window.location.hash.slice(1)); } catch { /* malformed hash: ignore */ }
    if (!hash) return;
    const question = !hash.startsWith("part-");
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
  }, [has, ready]);

  const original = (
    <Link to={info.href} className="btn btn-primary max-sm:h-11"><BookOpenText aria-hidden className="size-4" />Read the original<ArrowRight aria-hidden className="size-4" /></Link>
  );

  if (exists === false) return <NoSuchText kind={kind} id={id} />;
  if (!ready) return <Holding />;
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
        <span className="max-w-md text-sm text-muted">These are study notes <em>about</em> the text — {by ? "its own words" : "the words of Śrīla Prabhupāda"} are in the original.</span>
      </div>

      {note}
      {by && (
        <p data-by className="mb-4 max-w-3xl rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-muted">
          <span className="font-semibold text-ink">By {by}</span> — not Śrīla Prabhupāda’s own words, and the notes below are not presented as his teaching.{byNote ? ` ${byNote}` : ""}
        </p>
      )}
      <KgNotice className="mb-6" />

      {q.isLoading || checking ? <div className="min-h-dvh"><Loading label="Gathering the notes…" /></div>
        : q.isError && !is404(q.error) ? (
          // a fault that may pass (offline, a server error): not "not prepared" — the reader can try again
          <ErrorState error={q.error} title="The study notes could not be read just now." onRetry={() => void q.refetch()} />
        ) : !has ? (
          // one primary action on the screen: "Read the original" under the head (R6)
          <Empty icon={<Sparkles />} title="No knowledge layer for this item yet" action={<Link to={kgTo.hub()} className="btn max-sm:h-11">Explore the knowledge layer</Link>}>
            The study notes for this {KIND_LABEL[kind].toLowerCase()} have not been prepared — the knowledge layer is still being built, text by text. The original is ready to read.
          </Empty>
        ) : (
          <>
            <Overview v={all} parts={parts.length} noun={noun} full={to.stage4(kind, id)} />
            <ConceptMap parts={parts} kind={kind} className="mt-6" />

            {multi && (
              <nav aria-label={`${noun}s of this ${KIND_LABEL[kind].toLowerCase()}`} className="glass sticky top-[calc(var(--header-h,3.5rem)+0.5rem)] z-20 mt-8 flex items-center gap-2 rounded-full px-3 py-1.5 max-sm:py-0.5">
                <span className={cn(LABEL, "shrink-0")}>{noun}</span>
                <div className="scrollbar-thin flex min-w-0 flex-1 gap-1 overflow-x-auto max-sm:gap-0">
                  {parts.map((p) => (
                    // on a phone each number is a 44 px target (R12), like the pills of the panel on the reading pages
                    <a key={p.seg} href={`#part-${p.seg}`} aria-label={`${noun} ${p.seg}`} className="grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1.5 text-xs font-medium tabular-nums text-muted transition-colors hover:bg-accent-soft hover:text-accent max-sm:h-11 max-sm:min-w-11">{p.seg}</a>
                  ))}
                </div>
              </nav>
            )}

            <div className={cn("space-y-8", multi ? "mt-6" : "mt-8")}>
              {parts.map((p, i) => <PartNotes key={p.seg ?? i} part={p} v={views[i]} plan={plan[i]} kind={kind} id={id} multi={multi} bookCode={info.bookCode} by={by} />)}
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

/** One section of a part. Its heading is an h3 under the part's h2 ("Segment 3"); a text of one part has no such h2,
    so there it is an h2 itself, right under the page's h1 (heading order: request A9b-22 of kg-catalogs). */
function Block({ title, n, level = 3, children }: { title: string; n?: number; level?: 2 | 3; children: ReactNode }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <section className="mb-6 break-inside-avoid-column">
      <H className={cn(LABEL, "mb-2.5 flex items-center gap-2 text-accent")}>
        {title}{n && n > 1 ? <span className="tabular-nums text-faint">{nf(n)}</span> : null}
        <span aria-hidden className="h-px flex-1 bg-line" />
      </H>
      {children}
    </section>
  );
}

/** Every section of one part, expanded. */
function PartNotes({ part, v, plan, kind, id, multi, bookCode, by }: { part: KgPart; v: KgView; plan: PartAnchors; kind: KgKind; id: string; multi: boolean; bookCode?: string; by?: string }) {
  const ctx: SectionCtx = { kind, id, showSeg: false, limit: Infinity, anchors: true, plan, domains: multi, bookCode, by };   // one part: its domains are already in "At a glance"
  const level = multi ? 3 : 2;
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
      {brief && <Block title={brief.label} level={level}><div className="max-w-4xl"><SectionBody k="brief" v={v} c={ctx} /></div></Block>}
      {rest.length > 0 && (
        <div className={cn(rest.length > 1 && "lg:columns-2 lg:gap-8")}>
          {rest.map((s) => { const n = sectionCount(v, s.key); return <Block key={s.key} title={n === 1 ? s.one : s.label} n={n} level={level}><SectionBody k={s.key} v={v} c={ctx} /></Block>; })}
        </div>
      )}
      <ReviewLine v={v} className={cn(!multi && "hidden")} />
    </article>
  );
}
