import { Fragment, useEffect, useId, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useNavigationType, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, CalendarDays, CornerUpLeft, FileJson, Info, MapPin, Mic, ScrollText } from "lucide-react";
import { useStage4For } from "@/lib/stage4";
import { useDays, useLectureMap, useLetter, useLetters } from "@/lib/data";
import { catLabel, rawPath, to, verseLabel } from "@/lib/refs";
import type { LetterStub, RawLetter } from "@/lib/types";
import { cn } from "@/lib/cn";
import { ErrorState, Loading, NotFoundState, Page, PageHeader, isNotFound, nf } from "@/components/ui";
import { Inline, VerseRef } from "@/components/RichText";
import { AuthorityBadge } from "@/components/AuthorityBadge";
import { BookmarkButton } from "@/components/BookmarkButton";
import { EmbedButton, KnowledgePanel, Stage4Card } from "@/components/Guarded";
import { CloseInMeaning } from "@/features/sem";
import { isWidgetTarget } from "@/features/shell/dom";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";
import { arrival, keepPlace, markShown } from "@/features/lectures/position";
import { CITED_VERSE, ConstellationLink, Holding, RAIL, RailCard, useBothIn } from "./parts";
import {
  addressParts, byDate, dateParts, isFullDate, listHeading, longList, niceDate, parseLetter, passagePlaces, plural, recipientSlugs, reflow, sameSpelling, snippet, titleCase,
  withDates, yearOf, MONTHS,
} from "./lib";
import { useRecipients, type Recipients } from "./recipients";

/** Paper that still belongs to the theme: surface colour, a warm wash of the accent, faint laid lines in ink. */
const PAPER: CSSProperties = {
  backgroundColor: "var(--surface)",
  backgroundImage: [
    "radial-gradient(130% 90% at 50% 0%, transparent 55%, color-mix(in oklab, var(--accent) 8%, transparent) 100%)",
    "repeating-linear-gradient(0deg, color-mix(in oklab, var(--ink) 2.4%, transparent) 0 1px, transparent 1px 5px)",
    "linear-gradient(180deg, color-mix(in oklab, var(--accent) 6%, transparent), transparent 45%)",
  ].join(", "),
};

/** The keys the handler in LetterPage adds, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [{ keys: ["←"], label: "Earlier letter" }, { keys: ["→"], label: "Later letter" }];

export default function LetterPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const letter = useLetter(id);
  const index = useLetters();
  const days = useDays();
  const lectures = useLectureMap();

  const sorted = useMemo(() => (index.data ? withDates(index.data).sort((a, b) => byDate(a.d, b.d) || a.id.localeCompare(b.id)) : []), [index.data]);
  const pos = useMemo(() => sorted.findIndex((l) => l.id === id), [sorted, id]);
  const stub = pos >= 0 ? sorted[pos] : undefined;
  const prev = pos > 0 ? sorted[pos - 1] : undefined;
  const next = pos >= 0 && pos < sorted.length - 1 ? sorted[pos + 1] : undefined;
  // Everyone the letter is addressed to, as the people index records it. The thread is the first-named recipient's whole
  // correspondence (that person's own record, which also lists the letters shared with others).
  const recipients = useRecipients(stub);
  const firstIds = recipients.first?.letterIds;
  const thread = useMemo(() => {
    if (!stub) return [];
    if (firstIds?.includes(stub.id)) { const mine = new Set(firstIds); return sorted.filter((l) => mine.has(l.id)); }
    return sorted.filter((l) => recipientSlugs(l).includes(stub.toSlug));
  }, [sorted, stub, firstIds]);
  const tpos = thread.findIndex((l) => l.id === id);
  const firstName = recipients.first?.name ?? (stub ? (recipients.joint ? addressParts(stub.to)[0] ?? stub.to : stub.to) : "");
  // The knowledge panel is asked for only when the stage 4 index says the letter has one (a few letters do not yet).
  const s4 = useStage4For("t", id);
  const kgId = s4.isError || s4.data === null ? id : s4.data?.kgId ?? null;
  // The heading and its chips need the letter, the index (place, recipient's page, reply) and the first recipient's own
  // record (the name as the People pages spell it): the page is drawn once they are in (or 1.5 s after the letter when
  // one of them is slow), in its final layout, so nothing above the letter moves and no name changes its spelling.
  const ready = useBothIn(id, !!letter.data, index.isError || (!!index.data && (!stub || recipients.firstIn)));
  const parsed = useMemo(() => (ready && letter.data ? parseLetter(letter.data) : null), [ready, letter.data]);

  // ← / → move through the archive chronologically
  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.defaultPrevented || isWidgetTarget(e.target)) return;      // the arrows belong to the knowledge panel's tabs or to an open dialog (embed)
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "ArrowLeft" && prev) navigate(to.letter(prev.id));
      if (e.key === "ArrowRight" && next) navigate(to.letter(next.id));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [prev, next, navigate]);

  // A place inside the letter in the address (#p7, from "Continue reading" or a saved place): on arriving there by a link
  // or a new tab, the paragraph is gone to once the text is drawn — the browser cannot, the text comes after the page —
  // and held there while the page settles (fonts, the panels beside it) until the reader moves (finding A13-24; the
  // paragraphs are numbered in LetterBody). A return to the entry (Back, Forward, a reload) is left to the shell, which
  // puts the reader back where they left it (components/shell/place.ts); `arrival` tells the two apart, as for a talk.
  const loc = useLocation();
  const navType = useNavigationType();
  const arrived = useRef<{ key: string; fresh: boolean } | null>(null);
  if (arrived.current?.key !== loc.key) arrived.current = { key: loc.key, fresh: arrival(navType, loc.key) === "fresh" };
  useEffect(() => { markShown(loc.key); }, [loc.key]);
  const textRef = useRef<HTMLDivElement>(null);
  const bodyBlocks = useMemo(() => (parsed ? reflow(parsed.body).length : 0), [parsed]);
  // A passage the knowledge layer names (#b3: the file's 3rd paragraph, #ps: its postscript — the links of the study
  // notes and of the atlas, where it quotes the letter's words): the parts of the page that hold it are marked, and
  // gone to as a #p is. One paragraph of the file may be several on the page (letterText.ts, passagePlaces).
  const passage = useMemo(() => (/^#(?:b\d+|ps)$/.test(loc.hash) && letter.data && parsed ? passagePlaces(letter.data, parsed, loc.hash.slice(1)) : []), [loc.hash, letter.data, parsed]);
  const marked = useMemo(() => new Set(passage.map((x) => ("block" in x ? `p${x.block}` : x.part))), [passage]);
  const firstMark = passage[0] ? ("block" in passage[0] ? `p${passage[0].block}` : `part-${passage[0].part}`) : null;
  const goTo = !arrived.current.fresh ? null : /^#p\d+$/.test(loc.hash) ? loc.hash.slice(1) : firstMark;
  useEffect(() => {
    const el = parsed && goTo ? (document.getElementById(goTo) ?? textRef.current?.querySelector(`[data-part="${goTo.replace(/^part-/, "")}"]`)) : null;
    if (!el) return;
    return keepPlace(() => el.scrollIntoView({ behavior: "instant", block: "start" }), textRef.current);
  }, [parsed, goTo]);

  const raw: RawLetter | undefined = ready ? letter.data : undefined;
  const meta = (raw?.metadata ?? {}) as Partial<RawLetter["metadata"]> & { recipient_role?: string | null };
  const date = meta.date_written ?? stub?.d ?? null;
  const place = meta.place_written ?? stub?.loc ?? null;
  // The addressee. `written` is the file's own line; `named` is that line as the letter index keeps it (the index removes
  // what is not a name: " — Unknown Place, Unknown Date", a postal address). What the heading, the breadcrumb, the tab and
  // the bookmark say is `shown`: the person's name as the People pages spell it when the letter's spelling differs only
  // in diacritics or capitals; the first name "and N others" for a long list; otherwise the line as the index has it.
  // Whenever that is not the file's line, or may not fit the heading's two lines, the line stands in full at the head
  // of the letter itself (below, in the address block).
  const written = meta.recipient_name ?? stub?.to ?? "an unnamed recipient";
  const named = stub?.to ?? written;
  const list = longList(named);
  const personName = recipients.first?.name;
  const respelt = !list && !recipients.joint && personName && personName !== named && sameSpelling(named, personName) ? personName : null;
  const shown = list ? listHeading(list) : respelt ?? named;
  const long = shown.length > 30;
  const showWritten = written !== shown || long;
  /** the name of a neighbouring letter's addressee: the same person in the same spelling as this page's heading */
  const toName = (l: LetterStub) => (respelt && stub && l.toSlug === stub.toSlug && sameSpelling(l.to, respelt) ? respelt : l.to);
  const year = yearOf(date);
  const auth = (raw?.authority_profile ?? {}) as Record<string, unknown>;
  const sensitivity = typeof auth.default_context_sensitivity === "string" ? auth.default_context_sensitivity : null;
  const replyTo = meta.is_reply_to ?? null;
  const replyStub = replyTo ? sorted.find((l) => l.id === replyTo) : undefined;
  const today = isFullDate(date) ? days.data?.[date] : undefined;
  const sameDayLetters = (today?.T ?? []).filter((x) => x !== id);
  const sameDayTalks = today?.L ?? [];
  const title = `Letter to ${shown}, ${niceDate(date)}`;
  // The rail's cards under "Verses cited" (recipients and thread, from the recipients' own records; the same day and its
  // talks; the neighbours) are drawn together once what they list is in, in their final size, instead of growing and
  // pushing one another down. Nothing stands below them in the rail, so drawing them late moves nothing; drawing them
  // early did: on a slow line the letter index came after the 1.5 s the page itself waits, and the recipient's card then
  // came in above "Same day" and pushed it 300 px down (CLS 0.057 at 1440 px on fast 4G, kg-panel's note). So the rail
  // waits for the letter index too (or its failure), and for no more than 20 s in all.
  const indexIn = !!index.data || index.isError;
  const railReady = useBothIn(id, ready, indexIn && (!stub || recipients.settled) && !days.isLoading && (sameDayTalks.length === 0 || !!lectures.data || lectures.isError), 20_000);

  // placeholders as wide as the page and as tall as the screen; the Embed button is fetched meanwhile (see Holding)
  const embed = <EmbedButton kind="letter" id={id} />;
  const holding = <Holding label="Unfolding the letter…" preload={embed} />;
  if (letter.error && !stub && !index.data && !index.isError) return holding;      // is it in the index at all?
  if (!raw && !letter.error) return holding;
  if (letter.error && !stub) {
    const crumbs = [{ label: "Letters", to: to.letters() }, { label: id }];
    // an id that matches no letter: the one "not found" answer; a request that failed: said so, with "Try again" (A9a-12, A9a-15)
    if (isNotFound(letter.error)) return <Page><NotFoundState thing="Letter" id={id} crumbs={crumbs} back={{ label: "All letters", to: to.letters() }} /></Page>;
    return (
      <Page>
        <PageHeader crumbs={crumbs} title="The letter could not be loaded" />
        <ErrorState error={letter.error} />
        <Link to={to.letters()} className="mt-6 inline-flex items-center gap-2 text-accent hover:underline"><ArrowLeft className="size-4" />Back to all letters</Link>
      </Page>
    );
  }

  return (
    <Page wide>
      <PageHeader
        crumbs={[{ label: "Letters", to: to.letters() }, ...(year !== "undated" ? [{ label: year, to: `${to.letters()}?year=${year}` }] : []), { label: clip(`To ${shown}`, 26) }]}
        eyebrow={<>Letter{place ? <> · {place}</> : null}</>}
        title={(
          // R9: the display face holds two lines. A long addressee is set a size smaller; what still does not fit is cut
          // with an ellipsis, and the whole line stands at the head of the letter (the padding keeps the focus ring whole).
          <span className={cn(long && "-m-1 line-clamp-2 p-1", long && (shown.length > 38 ? "text-xl sm:text-4xl" : "text-2xl sm:text-4xl"))}>
            To {list
              ? <><Addressee text={list.first} slug={stub?.toSlug} recipients={recipients} />{shown.slice(list.first.length)}</>
              : respelt && stub
                ? <Link to={to.person(stub.toSlug)} className={NAME_LINK}>{respelt}</Link>
                : <Addressee text={named} slug={stub?.toSlug} recipients={recipients} />}
          </span>
        )}
        actions={<span className="no-print contents">{embed}<BookmarkButton kind="letter" id={id} title={title} href={to.letter(id)} /></span>}
      />

      <div className="-mt-3 mb-8 flex flex-wrap items-center gap-2 text-sm">
        <Pill icon={<CalendarDays className="size-3.5" />} to={isFullDate(date) ? to.day(date) : undefined}>{niceDate(date)}</Pill>
        {/* the place as the letter's file gives it; where the index files the letter under another place ("Allston" under
            Boston), that place page's name follows in brackets — the link leads there (finding A12-12) */}
        {place && <Pill icon={<MapPin className="size-3.5" />} to={stub?.place ? to.place(stub.place) : undefined}>{place}{stub?.loc && !sameSpelling(stub.loc, place) && <span className="text-faint"> ({stub.loc})</span>}</Pill>}
        {/* the words of the letter as this page prints it, body_text and postscript, as the index's wc counts them (the
            file's word_count counts body_text only: "3 words" for a letter the source filed whole as its postscript, A12-10) */}
        {(raw || stub) && <Pill icon={<ScrollText className="size-3.5" />}><span className="tabular-nums">{nf(raw ? `${raw.body_text ?? ""} ${raw.postscript ?? ""}`.split(/\s+/).filter(Boolean).length : stub?.wc)}</span> words</Pill>}
        {meta.recipient_role && <Pill>{titleCase(meta.recipient_role)}</Pill>}
        {replyTo && (replyStub
          ? <Pill icon={<CornerUpLeft className="size-3.5" />} to={to.letter(replyStub.id)}>In reply to an earlier letter</Pill>
          : <Pill icon={<CornerUpLeft className="size-3.5" />} title="The letter being answered is not part of the corpus">Written in reply</Pill>)}
        <AuthorityBadge profile={raw?.authority_profile as Record<string, unknown> | undefined} className="!py-1 !text-sm max-sm:min-h-11 max-sm:!px-3" />
        <Link to={to.source(rawPath.letter(id))} className="no-print ml-auto inline-flex items-center gap-1.5 text-xs text-faint hover:text-accent max-sm:min-h-11"><FileJson className="size-3.5" />View source JSON</Link>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] xl:gap-14">
        <div className="min-w-0">
          {raw && (
            <p data-no-quote className="mx-auto mb-4 flex max-w-[46rem] items-start gap-2 text-sm text-muted">
              <Info className="mt-0.5 size-4 shrink-0 text-letters" aria-hidden />
              <span>
                Personal correspondence — read in context.
                {sensitivity && <span className="text-faint"> Written to {recipients.joint ? "particular people" : "one person"} at one moment; context sensitivity: {sensitivity.replace(/_/g, " ")}.</span>}
              </span>
            </p>
          )}

          {passage.length > 0 && (
            <p data-no-quote className="no-print mx-auto mb-4 flex max-w-[46rem] flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
              <span>Marked below: the passage a study note points to ({loc.hash === "#ps" ? "the postscript" : `paragraph ${loc.hash.slice(2)}`} of the letter as its file divides it).</span>
              <Link to={loc.pathname + loc.search} replace preventScrollReset className="text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">Remove the mark</Link>
            </p>
          )}

          <motion.article initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: "easeOut" }} key={id}
            aria-label={title} className="relative mx-auto w-full max-w-[46rem] overflow-hidden rounded-md border border-line px-6 pb-12 pt-10 shadow-e3 sm:px-14 sm:pb-16 sm:pt-14" style={PAPER}>
            {/* the two folds of a letter that has lived in an envelope */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-gradient-to-r from-transparent via-line/70 to-transparent" />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-gradient-to-r from-transparent via-line/70 to-transparent" />
            <Postmark place={place} date={date} />

            <div className="relative flex min-h-[5.5rem] justify-end sm:min-h-[6.5rem]">
              <div className="max-w-[60%] text-right font-serif text-[1.05rem] italic leading-snug text-muted">
                {place && <div>{place}</div>}
                <div>{niceDate(date)}</div>
              </div>
            </div>

            {!raw && letter.isLoading && <Loading label="Unfolding the letter…" />}
            {!raw && letter.error ? <div className="relative py-10 text-sm text-muted">The text of this letter could not be loaded.</div> : null}

            {raw && parsed && (
              // data-letter-text holds the file's own text (body_text, postscript); whatever the page adds to it (the
              // addressee line and the address of the file's fields, the word "Postscript") is marked data-added, so
              // that a test can compare the letter on the page with its file, character for character
              <div ref={textRef} className="relative text-ink" data-letter-text>
                {(parsed.address.length > 0 || meta.recipient_address || showWritten) && (
                  <address data-part="address" className={cn("mb-8 scroll-mt-28 font-sans text-sm not-italic leading-relaxed text-muted", written.length > 120 ? "max-w-none" : "max-w-[75%]", marked.has("address") && MARK)}>
                    {/* the addressee as the file writes it: always with a postal address from the file's own fields, and
                        whenever the heading above spells or shortens it (each name the people index confirms is a link) */}
                    {(parsed.address.length > 0 ? showWritten && !parsed.address.some((l) => sameSpelling(l, written) || l.includes(written)) : true) && (
                      <div className="font-medium text-ink/80" title="The addressee as the letter's file gives it" data-added>
                        <span className="sr-only">Addressed to: </span>
                        {list || recipients.joint ? <Addressee text={written} slug={stub?.toSlug} recipients={recipients} quiet /> : written}
                      </div>
                    )}
                    {parsed.address.length > 0
                      ? parsed.address.map((l, i) => <div key={i}>{l}</div>)
                      : meta.recipient_address ? <div data-added>{meta.recipient_address.replace(/,(?=\S)/g, ", ")}</div> : null}
                  </address>
                )}
                {parsed.salutation && <p data-part="salutation" className={cn("mb-5 scroll-mt-28 font-serif text-[1.3rem] leading-snug text-ink", marked.has("salutation") && MARK)}>{parsed.salutation}</p>}
                <LetterBody text={parsed.body} marked={marked} />

                {(parsed.closing || parsed.signature.length > 0) && (
                  <div className="mt-10 flex justify-end">
                    <div data-part="closing" className={cn("w-full max-w-[21rem] scroll-mt-28 font-serif", marked.has("closing") && MARK)}>
                      {parsed.closing && <p className="italic leading-relaxed text-ink/90">{parsed.closing}</p>}
                      {parsed.signature.map((s, i) => (
                        <p key={i} className={cn(i === parsed.signature.length - 1 ? "mt-4 text-[1.4rem] italic leading-tight tracking-tight text-ink sm:text-[1.65rem]" : "mt-3 text-sm text-muted")}>{s}</p>
                      ))}
                      {parsed.typist && <p className="mt-2 font-sans text-xs tracking-[0.12em] text-faint" title="Typist's reference">{parsed.typist}</p>}
                    </div>
                  </div>
                )}
                {parsed.after && <p data-part="after" className={cn("mt-8 scroll-mt-28 whitespace-pre-line font-serif text-[0.95rem] leading-relaxed text-muted", marked.has("after") && MARK)}>{parsed.after}</p>}

                {parsed.postscript && (
                  <section aria-label="Postscript" className="mt-10 border-t border-dashed border-line pt-6">
                    <div className="label mb-2" data-added>Postscript</div>
                    <LetterBody text={parsed.postscript} lead={parsed.psLabel} from={bodyBlocks + 1} marked={marked} />
                  </section>
                )}
              </div>
            )}
          </motion.article>

          {/* knowledge layer of this letter (kg feature): AI-extracted study notes, outside the letter itself; nothing when there is none */}
          {kgId && <KnowledgePanel kind="t" id={kgId} className="no-print mx-auto mt-8 max-w-[46rem]" />}

          <nav aria-label="Previous and next letter" className="no-print mx-auto mt-8 grid grid-cols-1 max-w-[46rem] gap-3 sm:grid-cols-2">
            <Neighbour dir="prev" l={prev} name={prev && toName(prev)} />
            <Neighbour dir="next" l={next} name={next && toName(next)} />
          </nav>
          {pos >= 0 && <p className="no-print mx-auto mt-3 max-w-[46rem] text-center text-xs text-faint">Letter <span className="tabular-nums">{nf(pos + 1)}</span> of <span className="tabular-nums">{nf(sorted.length)}</span> in date order<span className="hidden lg:inline"> · use ← → to turn the page</span></p>}
          {/* passages from other works closest in wording (search by meaning); loads only near the window */}
          <CloseInMeaning key={`m-${id}`} kind="letter" id={id} className="no-print mx-auto mt-10 max-w-[46rem]" />
        </div>

        <aside className={cn(RAIL, "no-print")} aria-label="Connections">
          {/* the letter among everything tied to it: its recipients, its place, its day, the verses it cites */}
          <ConstellationLink kind="letter" id={id} className="px-1" />
          {stub && stub.refs.length > 0 && (
            <RailCard title="Verses cited" aside={<span className="tabular-nums">{stub.refs.length}</span>}>
              <div className="flex flex-wrap gap-1.5">
                {stub.refs.map((v) => <VerseRef key={v} id={v} className={CITED_VERSE}>{verseLabel(v)}</VerseRef>)}
              </div>
            </RailCard>
          )}

          {/* the rest of the rail appears at once, when its data is in (railReady) */}
          {railReady && <>
          {stub && recipients.list.length > 1 && (
            <RailCard title="Recipients" aside={<span className="tabular-nums">{recipients.list.length}</span>}>
              <ul className="space-y-1.5">
                {recipients.list.map((r) => (
                  <li key={r.slug} className="flex items-baseline justify-between gap-3 text-sm">
                    <Link to={to.person(r.slug)} className="min-w-0 truncate text-ink underline decoration-line underline-offset-4 hover:text-accent hover:decoration-accent">{r.name}</Link>
                    <span className="shrink-0 text-xs tabular-nums text-faint">{plural(r.letters, "letter")}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs leading-relaxed text-faint">One letter, addressed to {recipients.list.length} people. It is listed on each of their pages; the letter index files it under the first name.</p>
            </RailCard>
          )}

          {stub && thread.length > 1 && (
            <RailCard title={<>More to {firstName}</>} aside={<><span className="tabular-nums">{tpos + 1}</span> of <span className="tabular-nums">{nf(thread.length)}</span></>}>
              <ol className="relative ml-1.5 border-l border-line">
                {thread.slice(Math.max(0, tpos - 2), tpos + 3).map((l) => {
                  const here = l.id === id;
                  return (
                    <li key={l.id} className="relative pb-3 pl-5 last:pb-0">
                      <span aria-hidden className={cn("absolute -left-[5px] top-1.5 size-[9px] rounded-full border", here ? "border-letters bg-letters" : "border-line bg-bg")} />
                      {here
                        ? <div aria-current="true"><div className="text-sm font-medium text-ink">{niceDate(l.d, true)}</div><div className="text-xs text-faint">This letter</div></div>
                        : (
                          <Link to={to.letter(l.id)} className="group block">
                            <div className="text-sm text-muted group-hover:text-accent">{niceDate(l.d, true)}{l.loc ? <span className="text-faint"> · {l.loc}</span> : null}</div>
                            <div className="line-clamp-1 font-serif text-sm text-faint">{snippet(l.sn)}</div>
                          </Link>
                        )}
                    </li>
                  );
                })}
              </ol>
              <Link to={to.person(stub.toSlug)} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">All {nf(thread.length)} letters to {firstName}<ArrowRight className="size-3.5" aria-hidden /></Link>
            </RailCard>
          )}
          {stub && thread.length === 1 && (
            <RailCard title="Recipient">
              <p className="text-sm text-muted">The only letter to <Link to={to.person(stub.toSlug)} className="text-accent hover:underline">{firstName}</Link> in the corpus.</p>
            </RailCard>
          )}

          {isFullDate(date) && (
            <RailCard title="Same day" aside={days.data ? <span className="tabular-nums">{sameDayTalks.length + sameDayLetters.length}</span> : undefined}>
              {days.isLoading ? <p className="text-sm text-faint">Looking through the day…</p> : (
                <ul className="space-y-2">
                  {sameDayTalks.map((lid) => {
                    const lec = lectures.data?.get(lid);
                    return (
                      <li key={lid}>
                        <Link to={to.lecture(lid)} className="group flex items-start gap-2 text-sm">
                          <Mic className="mt-0.5 size-3.5 shrink-0 text-lectures" aria-hidden />
                          <span className="min-w-0"><span className="line-clamp-2 font-medium text-ink group-hover:text-accent">{lec?.t || lid}</span>{lec && <span className="block text-xs text-muted">{catLabel(lec.cat)}{lec.loc ? ` · ${lec.loc}` : ""}</span>}</span>
                        </Link>
                      </li>
                    );
                  })}
                  {sameDayLetters.map((lid) => {
                    const l = sorted.find((x) => x.id === lid);
                    return (
                      <li key={lid}>
                        <Link to={to.letter(lid)} className="group flex items-start gap-2 text-sm">
                          <ScrollText className="mt-0.5 size-3.5 shrink-0 text-letters" aria-hidden />
                          <span className="min-w-0"><span className="line-clamp-1 font-medium text-ink group-hover:text-accent">{l ? `Letter to ${toName(l)}` : lid}</span>{l && <span className="block text-xs tabular-nums text-muted">{nf(l.wc)} words</span>}</span>
                        </Link>
                      </li>
                    );
                  })}
                  {sameDayTalks.length + sameDayLetters.length === 0 && <li className="text-sm text-faint">Nothing else is recorded for this day.</li>}
                </ul>
              )}
              <Link to={to.day(date)} className="mt-3 inline-flex items-center gap-1 text-sm text-accent hover:underline">Open {niceDate(date, true)}<ArrowRight className="size-3.5" aria-hidden /></Link>
            </RailCard>
          )}

          {(prev || next) && (
            <RailCard title="Earlier / later letter">
              <Neighbour dir="prev" l={prev} name={prev && toName(prev)} compact />
              <Neighbour dir="next" l={next} name={next && toName(next)} compact />
            </RailCard>
          )}
          {/* stage 3 → stage 4 status of this file (pipeline feature); renders nothing until that feature exists */}
          <Stage4Card kind="t" id={id} />
          </>}
        </aside>
      </div>
    </Page>
  );
}

const NAME_LINK = "underline decoration-accent/40 decoration-2 underline-offset-[6px] transition-colors hover:text-accent";
const NAME_LINK_QUIET = "underline decoration-line underline-offset-4 transition-colors hover:text-accent hover:decoration-accent";
/** An addressee line exactly as it is given — or one name out of it (the first of a long list). One recipient: the name
 *  opens that person. Several: each name the people index confirms for this letter opens its own person; a group the
 *  index keeps whole ("Boys and Girls") stays one link. `quiet`: the look for small text. */
function Addressee({ text, slug, recipients, quiet }: { text: string; slug?: string; recipients: Recipients; quiet?: boolean }) {
  const cls = quiet ? NAME_LINK_QUIET : NAME_LINK;
  if (!slug) return <>{text}</>;
  if (!recipients.joint || (recipients.settled && recipients.byPart.size === 0)) return <Link to={to.person(slug)} className={cls}>{text}</Link>;
  return (
    <>
      {text.split(/(,|\band\b|\/|&)/).map((t, i) => {
        const person = i % 2 === 0 ? recipients.byPart.get(addressParts(t)[0] ?? "") : undefined;
        if (!person) return <Fragment key={i}>{t}</Fragment>;
        const lead = /^\s*/.exec(t)![0], tail = /\s*$/.exec(t)![0];
        return <Fragment key={i}>{lead}<Link to={to.person(person)} className={cls}>{t.trim()}</Link>{tail}</Fragment>;
      })}
    </>
  );
}
/** A label cut at a word, with an ellipsis, when it is longer than `max` characters. */
const clip = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[\s,;(]+$/, "")}…`);

function Pill({ children, icon, to: href, title, className }: { children: ReactNode; icon?: ReactNode; to?: string; title?: string; className?: string }) {
  const cls = cn("chip !py-1 !text-sm max-sm:min-h-11 max-sm:!px-3", href && "hover:!border-accent hover:!text-accent", className);
  const inner = <>{icon && <span aria-hidden>{icon}</span>}{children}</>;
  return href ? <Link to={href} title={title} className={cls}>{inner}</Link> : <span title={title} className={cls}>{inner}</span>;
}

function Neighbour({ dir, l, name, compact }: { dir: "prev" | "next"; l?: LetterStub; name?: string; compact?: boolean }) {
  if (!l) return compact ? null : <div aria-hidden className="hidden sm:block" />;
  const isPrev = dir === "prev";
  const toWhom = name ?? l.to;
  if (compact) {
    // inside the rail: a plain row, like the talk page's "Earlier / later talk"
    return (
      <Link to={to.letter(l.id)} className="group -mx-2 block rounded-xl px-2 py-1.5 hover:bg-raised">
        <span className="label block">{isPrev ? "Earlier" : "Later"}</span>
        <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">To {toWhom}</span>
        <span className="block truncate text-xs text-muted">{niceDate(l.d, true)}{l.loc ? ` · ${l.loc}` : ""}</span>
      </Link>
    );
  }
  return (
    <Link to={to.letter(l.id)} rel={dir} className={cn("card group block p-4 transition-colors hover:border-accent", !isPrev && "sm:text-right")}>
      <span className={cn("label flex items-center gap-1.5", !isPrev && "sm:justify-end")}>
        {isPrev && <ArrowLeft className="size-3.5" aria-hidden />}{isPrev ? "Earlier letter" : "Later letter"}{!isPrev && <ArrowRight className="size-3.5" aria-hidden />}
      </span>
      <span className="h-card mt-1 block truncate group-hover:text-accent">To {toWhom}</span>
      <span className="mt-0.5 block text-xs text-muted">{niceDate(l.d, true)}{l.loc ? ` · ${l.loc}` : ""}</span>
    </Link>
  );
}

/** A postmark drawn from the letter's own place and date. */
function Postmark({ place, date }: { place: string | null; date: string | null }) {
  const pid = `pm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const p = dateParts(date);
  const ring = (place ?? (p ? "" : "Undated")).toUpperCase().slice(0, 24);
  return (
    <svg aria-hidden viewBox="0 0 210 120" className="pointer-events-none absolute left-3 top-4 w-40 -rotate-[7deg] opacity-55 sm:left-8 sm:top-7 sm:w-52" style={{ color: "var(--c-letters)" }}>
      <defs><path id={pid} d="M 19 60 a 41 41 0 1 1 82 0" /></defs>
      <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="60" cy="60" r="35" fill="none" stroke="currentColor" strokeWidth="1" />
      <text fill="currentColor" fontSize="10.5" fontWeight="600" letterSpacing="1.6" style={{ fontFamily: "var(--font-sans)" }}>
        <textPath href={`#${pid}`} startOffset="50%" textAnchor="middle">{ring}</textPath>
      </text>
      {p ? (
        <g fill="currentColor" textAnchor="middle" style={{ fontFamily: "var(--font-sans)" }}>
          {p.m !== null && <text x="60" y="56" fontSize="13" fontWeight="700" letterSpacing="1">{p.d !== null ? `${p.d} ` : ""}{MONTHS[p.m - 1].toUpperCase()}</text>}
          <text x="60" y={p.m !== null ? 73 : 65} fontSize="13" fontWeight="600" letterSpacing="1.5">{p.y}</text>
        </g>
      ) : null}
      <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        {[36, 50, 64, 78].map((y) => <path key={y} d={`M 120 ${y} q 10 -8 20 0 t 20 0 t 20 0 t 20 0`} />)}
      </g>
    </svg>
  );
}

/** Letter text: paragraphs rebuilt from the file's hard line breaks; quoted verses and address blocks keep their lines.
 *  Each block is a place an address can name, "#p1", "#p2" …, numbered through the whole letter (`from`: the number of
 *  the first block; the postscript goes on from the body), as a verse's purport and a book chapter are (A13-24). */
/** A passage a study note names (#b3, #ps): marked with a tint and a ring of the same tint, which takes no room (no
 *  shift). Ink and muted text keep their colour on it (≥ 6.2:1); faint text (the typist's reference) would fall to 4.36:1
 *  in the dark theme and is set muted there. */
const MARK = "rounded-sm bg-accent-soft ring-[0.45rem] ring-accent-soft [&_.text-faint]:text-muted";

function LetterBody({ text, lead, from = 1, marked }: { text: string; lead?: string | null; from?: number; marked?: Set<string> }) {
  const blocks = useMemo(() => reflow(text), [text]);
  return (
    <div className="prose-reading text-ink">
      {blocks.map((b, i) => {
        const id = `p${from + i}`;
        // the label in front of a postscript ("P.S.", "NB:") is followed by a real space, not a margin: the page's text
        // (copied, read aloud, found, printed) keeps the label and the first word apart, as the file does
        const first = i === 0 && lead ? <><strong className="font-semibold">{lead}</strong>{" "}</> : null;
        if (b.kind === "verse") {
          // a postscript that opens with a quoted verse: its label stands on the line before the verse
          return (
            <Fragment key={i}>
              {first && <p>{first}</p>}
              <blockquote id={id} className={cn("my-5 scroll-mt-28 border-l-2 border-accent/60 pl-4 italic text-ink/90", marked?.has(id) && MARK)}>
                {b.lines.map((l, j) => (/^[[(].*[\])]$/.test(l)
                  ? <div key={j} className="mb-3 mt-1 text-sm not-italic text-muted last:mb-0"><Inline text={l} notes /></div>
                  : <div key={j}><Inline text={l} notes /></div>))}
              </blockquote>
            </Fragment>
          );
        }
        // `notes`: a letter's asterisks are the signs of its notes, never emphasis (A12-10, @/components/RichText)
        if (b.kind === "lines") return <p key={i} id={id} className={cn("scroll-mt-28 leading-relaxed", marked?.has(id) && MARK)}>{first}{b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}<Inline text={l} notes /></Fragment>)}</p>;
        return <p key={i} id={id} className={cn("scroll-mt-28", marked?.has(id) && MARK)}>{first}<Inline text={b.lines[0]} notes /></p>;
      })}
    </div>
  );
}
