/* /knowledge/concept/:id — one concept: what it is, how often and where it is mentioned, what it is related to,
   what is said about it (always linked back to the source text) and where it appears. */
import { useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Braces, Orbit } from "lucide-react";
import { cn } from "@/lib/cn";
import { BOOK_TITLES, fmtDate, fold, to, verseLabel } from "@/lib/refs";
import { useBooks } from "@/lib/data";
import { Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { Inline, VerseRef } from "@/components/RichText";
import { KgNotice } from "@/features/kg/KgNotice";
import { conceptShard, kgTo, kgUrl, useConcept, useConceptRedirects, useConceptTop, useKgGone, useKgManifest, type Concept, type KgKind, type KgSrc } from "@/lib/kg";
import { Confidence, HBars, KIND, KIND_ORDER, KgPreparing, PARTS_SENTENCE, Section, SourceLink, SourceWords, TierMark, VERSE_CHIP, YearChart, human, labelOf, pill, readPassage, relPhrase, relTag, relWords, useSize, useSrcInfo, type SrcInfo } from "./shared";
import { Elsewhere, plainName } from "./elsewhere";

/** related concepts listed before "Show all" */
const RELATED_CAP = 12;
/** collections listed under "By collection" before "Show all" (a record has up to 24) */
const BOOKS_CAP = 14;

export default function ConceptPage() {
  const { id } = useParams();
  const q = useConcept(id);
  const manifest = useKgManifest();
  const books = useBooks();
  const info = useSrcInfo();
  const c = q.data;
  /* an address without a record: a merged id opens the record it became part of (concepts/redirects.json, a reviewed
     decision); an id an earlier build published says what became of it (gone.json) — read only then (A10e-04, A5a-09) */
  const missing = !!id && q.isSuccess && !c;
  const redirects = useConceptRedirects(missing);
  const gone = useKgGone(missing);
  const from = (useLocation().state as { mergedFrom?: unknown } | null)?.mergedFrom;
  const domSlug = useMemo(() => new Map((manifest.data?.domains ?? []).flatMap((d) => [[d.tag, d.slug], [d.slug, d.slug]] as [string, string][])), [manifest.data]);
  /* byBook is keyed by collection code: a scripture's code counts its verses and purports TOGETHER WITH the talks given
     on that book, CONV is every other talk, a prose book has its own code; letters are not in it (see src/lib/kg.ts). */
  const bookRows = useMemo(() => {
    if (!c?.byBook) return [];
    const prose = new Map((books.data ?? []).map((b) => [b.code, b.title]));
    return Object.entries(c.byBook).sort((a, b) => b[1] - a[1]).map(([code, n]) => {
      const verse = BOOK_TITLES[code];
      if (code === "CONV") return { key: code, label: "Conversations & other talks", value: n, note: "every talk that is not a class on one of the scriptures listed here" };
      return { key: code, label: verse ?? prose.get(code) ?? code.replace(/_/g, " "), value: n, href: verse ? to.book(code) : prose.has(code) ? to.proseBook(code) : undefined, note: verse ? "its verses and purports, and the talks given on it" : prose.has(code) ? "book chapters" : undefined };
    });
  }, [c, books.data]);
  /* The extraction often recorded one name under several ids ("Kṛṣṇa": Concept_Krishna, Person_Krishna, Concept_Krsna…),
     and they are not merged in the data. Point to the others, so that nobody takes one record for the whole picture. */
  const top = useConceptTop();
  const twins = useMemo(() => {
    if (!c || !top.data) return [];
    /* the record names its namesakes itself (same: [id, n], most mentioned first, 6 Dec 2026 on); the label and type of
       each come from top.json where it is there, else the shared name stands. Older digests: look the name up in top.json */
    if (Array.isArray(c.same)) {
      const stub = new Map(top.data.map((x) => [x.id, x]));
      return c.same.filter((r) => Array.isArray(r) && typeof r[0] === "string" && r[0] !== c.id).slice(0, 8)
        .map(([sid, n]) => { const x = stub.get(sid); return { id: sid, label: x?.label ?? c.label, type: x?.type ?? null, n: typeof n === "number" ? n : x?.n ?? 0 }; });
    }
    const k = fold(c.label);
    return top.data.filter((x) => x.id !== c.id && fold(x.label) === k).sort((a, b) => b.n - a.n).slice(0, 8).map((x) => ({ id: x.id, label: x.label, type: x.type as string | null, n: x.n }));
  }, [c, top.data]);
  const twinsAll = Array.isArray(c?.same) ? c.same.length : twins.length;
  /** the galaxy draws the most-mentioned concepts only (top.json): offer "Show in galaxy" where there is a point to fly to */
  const inGalaxy = useMemo(() => !!c && !!top.data?.some((x) => x.id === c.id), [c, top.data]);
  const grouped = useMemo(() => KIND_ORDER.map((k) => [k, (c?.sources ?? []).filter((s) => s[0] === k)] as [KgKind, KgSrc[]]).filter(([, l]) => l.length), [c]);
  const [allRelated, setAllRelated] = useState(false);
  const [allBooks, setAllBooks] = useState(false);

  if (q.isLoading) return <Page wide><Loading label="Gathering what is said…" /></Page>;
  if (q.isError) return <Page wide><PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept" }]} title="Concept" /><KgNotice className="mb-6" /><KgPreparing what="This concept" /></Page>;
  if (!c || !id) {
    /* a reviewed merge: open the record the id became part of, and say so there */
    const merged = id ? redirects.data?.[id] : undefined;
    if (id && typeof merged === "string" && merged && merged !== id) return <Navigate replace to={kgTo.concept(merged)} state={{ mergedFrom: id }} />;
    if (redirects.isLoading || gone.isLoading) return <Page wide><Loading label="Looking the address up…" /></Page>;
    /* an id an earlier build published (gone.json): say when it left and what took its place, if anything did */
    const left = id ? gone.data?.ids?.[id] : undefined;
    if (left && typeof left.gone === "string") {
      const label = typeof left.label === "string" && left.label.trim() ? left.label.trim() : null;
      const next = typeof left.replacedBy === "string" && left.replacedBy ? left.replacedBy : null;
      return (
        <Page wide>
          <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept" }]} title={next ? "This entry was replaced" : "This entry was withdrawn"}
            lede={<>{label ? <>“{label}” is</> : <>The entry under this address is</>} no longer in the knowledge layer: {next ? "it was replaced" : "it was withdrawn"} on {fmtDate(left.gone)}{next ? ", and another entry has taken its place." : ". No entry is recorded as taking its place."}</>} />
          <KgNotice compact className="mb-6" />
          <div className="flex flex-wrap gap-2">
            {next && <Link to={kgTo.concept(next)} className={pill}>Open the entry that took its place</Link>}
            {label && <Link to={to.search(plainName(label))} className={pill}>Search the teachings for “{plainName(label)}”</Link>}
            <Link to={kgTo.atlas()} className={pill}>Open the concept galaxy</Link><Link to={kgTo.hub()} className={pill}>Knowledge hub</Link>
          </div>
          <p className="mt-6 text-xs text-faint">Identifier: <code className="break-all">{id}</code>{label ? " · the name as the extraction last recorded it (AI-extracted, pending review)" : ""}</p>
        </Page>
      );
    }
    /* No record under this id: the address is mistyped or old — or it names a concept the extraction recorded once, which
       has no page by design (a record needs two mentions; such a concept is shown in the knowledge notes of its one text,
       and the panel does not link it: features/kg/panel/door.ts). The digest cannot tell these apart, and nothing was
       "merged": say only what is known, and offer the search for the name the id spells. (review finding A5a-05) */
    const name = id && /^[A-Za-z]+_[A-Za-z0-9_]{2,60}$/.test(id) ? id.replace(/^[A-Za-z]+_/, "").replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim() : "";
    return (
      <Page wide>
        <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept" }]} title="Concept not found"
          lede="There is no page under this address. The knowledge layer keeps a page for a concept only when it is recorded in at least two passages; a concept recorded once is shown in the knowledge notes of its text. The address may also be mistyped." />
        <KgNotice compact className="mb-6" />
        <div className="flex flex-wrap gap-2">
          {name && <Link to={to.search(name)} className={pill}>Search the teachings for “{name}”</Link>}
          <Link to={kgTo.atlas()} className={pill}>Open the concept galaxy</Link><Link to={kgTo.hub()} className={pill}>Knowledge hub</Link>
        </div>
      </Page>
    );
  }
  const total = c.n || KIND_ORDER.reduce((s, k) => s + (c.byKind?.[k] ?? 0), 0);
  const name = plainName(c.label);
  /* the year chart counts the mentions in talks and letters whose year is known; the others are said in words under it
     (Kṛṣṇa: 10,653 of 10,659; 324 records have such mentions) */
  const undated = Math.max(0, (c.byKind?.l ?? 0) + (c.byKind?.t ?? 0) - Object.values(c.byYear ?? {}).reduce((s, n) => s + n, 0));
  const shownBooks = allBooks ? bookRows : bookRows.slice(0, BOOKS_CAP);
  return (
    <Page wide className="pb-14">
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Concept galaxy", to: kgTo.atlas() }, { label: c.label }]} eyebrow={human(c.type)} title={c.label}
        actions={<>
          {inGalaxy && <Link to={`${kgTo.atlas()}?c=${encodeURIComponent(c.id)}`} className="btn max-sm:h-11"><Orbit className="size-4" aria-hidden />Show in galaxy</Link>}
          <BookmarkButton kind="concept" id={c.id} title={c.label} href={kgTo.concept(c.id)} />
        </>} />
      {/* the notice stands before anything the extraction wrote (review finding A5a-01: on a phone it was below the first screen) */}
      <KgNotice className="-mt-2 mb-5" />
      {typeof from === "string" && from !== c.id && (
        <p role="note" className="mb-5 max-w-3xl text-sm text-muted">The address you followed was of the entry <code className="break-all text-xs">{from}</code>, which a review merged into this one.</p>
      )}

      {(c.aliases?.length > 0 || c.sanskrit?.length > 0) && (
        <dl className="mb-5 space-y-2 text-sm">
          {c.sanskrit?.length > 0 && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><dt className="label">Sanskrit</dt>
              <dd className="flex flex-wrap items-baseline gap-x-3 gap-y-1">{c.sanskrit.map((s) => <span key={s} className={/[ऀ-ॿ]/.test(s) ? "deva text-lg text-ink" : "font-serif text-base italic text-ink"}>{s}</span>)}</dd></div>
          )}
          {c.aliases?.length > 0 && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><dt className="label">Also called</dt>
              <dd className="flex flex-wrap gap-1.5">{c.aliases.map((a) => <span key={a} className="chip">{a}</span>)}</dd></div>
          )}
        </dl>
      )}
      {/* written by the extraction: the UI face and a label — the reading type (serif, .prose-reading) belongs to the texts (R9) */}
      {c.desc && (
        <div className="max-w-3xl">
          <div className="label">Summary</div>
          <p className="mt-1 text-pretty text-base leading-relaxed text-ink"><Inline text={c.desc} /></p>
        </div>
      )}
      {twins.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 text-sm">
          <span className="mr-1 label" title="The extraction recorded this name under more than one entry; they have not been merged, so each has its own counts and sources.">Also recorded as</span>
          {twins.map((x) => <Link key={x.id} to={kgTo.concept(x.id)} title={x.id} className={cn(pill, "px-2.5 py-0.5 text-xs")}>{x.label} <span className="text-faint">·{x.type ? ` ${human(x.type)} ·` : ""}</span> <span className="tabular-nums text-faint">{nf(x.n)}</span></Link>)}
          {twinsAll > twins.length && <span className="text-xs text-muted">and {nf(twinsAll - twins.length)} more</span>}
          <span className="basis-full text-xs text-faint">Separate entries of the same name in the extraction, not yet merged — the figures on this page are for this entry only.</span>
        </div>
      )}

      <Elsewhere concept={c} />

      <Section title="Mentions" hint={<><span className="tabular-nums text-ink">{nf(total)}</span> in all</>}
        note={<>A mention is counted once in each {PARTS_SENTENCE} that names the concept. A talk is read in segments and a book chapter in passages, so these are not numbers of talks or of books.</>}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {KIND_ORDER.map((k) => <Stat key={k} label={KIND[k].parts} value={nf(c.byKind?.[k])} tone={KIND[k].tone} />)}
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="card p-4 sm:p-5">
            <h3 className="h-card mb-2">Mentions over time <span className="font-sans text-sm font-normal text-muted">· in talks and letters with a known year</span></h3>
            <YearChart data={c.byYear ?? {}} label={`Mentions of ${c.label} per year`} height={Math.max(220, Math.min(420, 70 + shownBooks.length * 26))}
              undated={undated} undatedIn="talks and letters without a known year" />
          </div>
          <div className="card p-4 sm:p-5">
            <h3 className="h-card">By collection</h3>
            <p className="mb-3 mt-1 text-xs text-muted">A scripture’s bar counts its verses and purports together with the talks given on it; every other talk is under “Conversations &amp; other talks”. Letters are not included.</p>
            {bookRows.length ? <HBars rows={shownBooks} unit="mentions" max={bookRows[0].value} /> : <p className="py-8 text-center text-sm text-muted">Not mentioned in the books or talks so far.</p>}
            {bookRows.length > BOOKS_CAP && <button type="button" aria-expanded={allBooks} onClick={() => setAllBooks((a) => !a)} className="mt-2 min-h-11 px-1 text-sm text-accent hover:underline sm:min-h-0">{allBooks ? "Show fewer" : `Show all ${nf(bookRows.length)} collections`}</button>}
          </div>
        </div>
        {c.tags?.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 label">Subject areas</span>
            {c.tags.map(([tag, n]) => {
              const slug = domSlug.get(tag);
              const body = <>{labelOf(tag)} <span className="tabular-nums text-faint">{nf(n)}</span></>;
              return slug ? <Link key={tag} to={kgTo.domain(slug)} className={cn(pill, "px-2.5 py-0.5 text-xs")}>{body}</Link> : <span key={tag} className="chip">{body}</span>;
            })}
          </div>
        )}
      </Section>

      {c.related?.length > 0 && (
        <Section title="Related concepts" note="The ring shows how strongly each concept is tied to this one and by which kind of link; the list has every name in full. The link names come from the extraction and carry no direction.">
          <div className="card grid grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <EgoGraph key={c.id} concept={c} />
            <div className="min-w-0">
              <ul className="space-y-0.5">
                {(allRelated ? c.related : c.related.slice(0, RELATED_CAP)).map(([rid, label, rel]) => (
                  <li key={rid}>
                    <Link to={kgTo.concept(rid)} title={`${label} — ${relTag(rel)}`} className="group flex flex-col gap-x-3 rounded-lg px-2 py-1.5 text-sm hover:bg-raised sm:flex-row sm:items-baseline sm:justify-between">
                      <span className="min-w-0 break-words font-medium text-ink group-hover:text-accent sm:flex-1 sm:truncate">{label}</span>
                      <span className="min-w-0 break-words text-xs text-faint sm:max-w-[55%] sm:shrink-0 sm:truncate">{relTag(rel)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {c.related.length > RELATED_CAP && <button type="button" onClick={() => setAllRelated((a) => !a)} className="mt-2 min-h-11 px-2 text-sm text-accent hover:underline sm:min-h-0">{allRelated ? "Show fewer" : `Show all ${nf(c.related.length)}`}</button>}
            </div>
          </div>
        </Section>
      )}

      {c.claims?.length > 0 && (
        <Section title="What is said about it" note={c.claims.some((cl) => readPassage(cl.at))
          ? "A statement found word for word in its text is set as a quotation, with its place. Any other is the extraction’s summary, set plainly, with the passage of the text it rests on under it: follow the place to read it where it stands."
          : "Summaries of what the sources say, not quotations: follow the link on each card to read the original words."}>
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {c.claims.map((cl, i) => <ClaimCard key={`${cl.id ?? ""}-${i}`} cl={cl} info={info(cl.src)} />)}
          </ul>
        </Section>
      )}

      {grouped.length > 0 && (
        <Section title="Where it appears" hint={`${nf(c.sources.length)} of the most relevant places`}>
          <div className="space-y-5">
            {grouped.map(([k, list]) => <SourceGroup key={k} kind={k} list={list} info={info} />)}
          </div>
          {/* the digest keeps at most 60 places for a concept: say so, and lead on to the rest (review finding A5a-22) */}
          {total > c.sources.length && (
            <p className="mt-5 max-w-3xl text-sm text-muted">
              These are {nf(c.sources.length)} places for {nf(total)} mentions: the knowledge layer keeps the most relevant ones for each concept.{" "}
              <Link to={to.search(name)} className="text-accent underline-offset-2 hover:underline">Search the library for “{name}”</Link> to find the others, or see <a href="#elsewhere" className="text-accent underline-offset-2 hover:underline">Elsewhere in the library</a>.
            </p>
          )}
        </Section>
      )}

      <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <a href={kgUrl(`concepts/shard/${conceptShard(c.id)}.json`)} target="_blank" rel="noreferrer" title="The digest file this page is drawn from. The raw extraction files are linked from each source’s knowledge page." className="inline-flex min-h-11 items-center gap-1.5 hover:text-accent sm:min-h-0"><Braces className="size-4" />Knowledge digest file (JSON)</a>
        <span className="text-faint">Identifier: <code className="break-all text-xs">{c.id}</code></span>
      </p>
    </Page>
  );
}

/** One statement about the concept, set as what it is (finding A5a-03): found word for word in its text, it is the words
    of the source — a quotation, with its place; any other is the extraction's summary in the plain face, with the passage
    it rests on under it. Words that are not Śrīla Prabhupāda's name their speaker. The card carries the statement's
    stage 4 id as its anchor (#BG_10_01_CL_006), the key a review decision will use. */
function ClaimCard({ cl, info }: { cl: Concept["claims"][number]; info: SrcInfo }) {
  const at = readPassage(cl.at);
  const verbatim = cl.vb === 1 && !!at;
  return (
    <li id={cl.id || undefined} className="card flex scroll-mt-24 flex-col justify-between gap-3 p-4 sm:p-5">
      {verbatim ? <SourceWords at={at} info={info} part={cl.src[2]} label="In the words of the source" /> : (
        <div className="space-y-3">
          {/* each card says what it is where it is read, in the UI face: the serif is for passages of the texts (R9, finding A5a-02) */}
          <div>
            <div className="label">Summary</div>
            <p className="mt-1 text-pretty text-[0.9375rem] leading-relaxed text-ink"><Inline text={cl.t} /></p>
          </div>
          {at && <SourceWords at={at} info={info} part={cl.src[2]} label="Rests on" />}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted">
        <SourceLink info={info} />
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">{cl.tier && <TierMark code={cl.tier} />}<Confidence value={cl.conf} /></span>
      </div>
    </li>
  );
}
function SourceGroup({ kind, list, info }: { kind: KgKind; list: KgSrc[]; info: (s: KgSrc) => SrcInfo }) {
  const [all, setAll] = useState(false);
  const cap = kind === "v" ? 36 : 9;   // three rows of three on a wide screen; the ninth is held back where there are two columns
  const shown = all ? list : list.slice(0, cap);
  const K = KIND[kind];
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink"><span className={cn("size-2 rounded-full", K.dot)} />{K.many} <span className="font-normal tabular-nums text-muted">{nf(list.length)}</span></h3>
      {kind === "v" ? (
        <div className="flex flex-wrap gap-1.5">{shown.map((s, i) => <VerseRef key={`${s[1]}-${i}`} id={s[1]} className={VERSE_CHIP}>{verseLabel(s[1])}</VerseRef>)}</div>
      ) : (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((s, i) => { const x = info(s); return (
            <li key={`${s[1]}-${s[2]}-${i}`} className={cn("min-w-0", !all && i === 8 && list.length > cap && "hidden xl:block")}>
              <Link to={x.href} className="group block rounded-lg px-2 py-1.5 hover:bg-raised">
                <span className="block truncate text-sm font-medium text-ink group-hover:text-accent">{x.label}</span>
                {x.sub && <span className="block truncate text-xs text-muted">{x.sub}{kind === "l" && s[2] ? ` · part ${s[2]}` : kind === "b" && s[2] ? ` · passage ${s[2]}` : ""}</span>}
              </Link>
            </li>
          ); })}
        </ul>
      )}
      {list.length > cap && <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 min-h-11 text-sm text-accent hover:underline sm:min-h-0">{all ? "Show fewer" : `Show all ${nf(list.length)}`}</button>}
    </div>
  );
}

/* ------------------------------------------------------------------ ego graph */
/** The concept in the middle, its related concepts on a ring, grouped by kind of link; line weight and dot size say how
    strongly two concepts are tied. It is ONE tab stop: the arrow keys go round the ring, Enter opens the concept, and the
    line under the ring says (and reads out) how the two are linked — the list beside it carries every name as a link
    (review findings A5a-33: 23 tab stops with no way past; A9d-25: names cut, no key for weight and size).
    With a mouse a click opens the concept; on a touch screen the first tap shows how it is linked and offers to open it. */
function EgoGraph({ concept }: { concept: Concept }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [ref, { w }] = useSize<HTMLDivElement>();
  const [hot, setHot] = useState<string | null>(null);      // under the pointer
  const [sel, setSel] = useState<string | null>(null);      // chosen with the arrow keys or by a tap
  const [overRel, setOverRel] = useState<string | null>(null);   // a kind of link under the pointer or the focus
  const [pinRel, setPinRel] = useState<string | null>(null);     // … or switched on by pressing it
  const hotRel = overRel ?? pinRel;
  const pointer = useRef("mouse");
  const live = useId();
  const { all, groups } = useMemo(() => {
    const by = new Map<string, Concept["related"]>();
    for (const r of concept.related) { const a = by.get(r[2]) ?? []; a.push(r); by.set(r[2], a); }
    const gs = [...by].map(([rel, items]) => ({ rel, items: [...items].sort((a, b) => b[3] - a[3]), w: items.reduce((s, r) => s + r[3], 0) })).sort((a, b) => b.w - a.w);
    // a name recorded under two concept ids would stand twice on the ring: draw it once, with its strongest link
    const best = new Map<string, string>();
    for (const r of [...concept.related].sort((a, b) => b[3] - a[3])) { const k = fold(r[1]); if (!best.has(k)) best.set(k, r[0]); }
    const flat = gs.flatMap((g) => g.items.filter((r) => best.get(fold(r[1])) === r[0]).map((r) => ({ id: r[0], label: r[1], rel: r[2], w: r[3] })));
    return { all: flat, groups: gs };
  }, [concept]);
  // a handful of links needs a small ring, not a 620-px square with three spokes in it
  const S = Math.max(300, Math.min(w || 560, all.length <= 6 ? 420 : 620)); const small = S < 440 && (w || 560) < 440;
  // a phone has room for a dozen readable spokes: keep the strongest links there (the list beside it has them all)
  const nodes = useMemo(() => {
    if (!small || all.length <= 12) return all;
    const keep = new Set([...all].sort((a, b) => b.w - a.w).slice(0, 12).map((n) => n.id));
    return all.filter((n) => keep.has(n.id));
  }, [all, small]);
  const L = small ? 92 : 128; const R = S / 2 - L - 12; const fs = 12; const maxChars = Math.floor(L / (fs * 0.54));   // 12 px labels on a phone too (R12)
  const maxW = Math.max(1e-9, ...nodes.map((n) => n.w)); const N = nodes.length;
  const centre = concept.label.length > 26 ? `${concept.label.slice(0, 25)}…` : concept.label;
  const words = centre.split(" "); const half = Math.ceil(words.length / 2);
  const cLines = centre.length > 13 && words.length > 1 ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : [centre];
  const lit = hot ?? sel;
  const active = lit ? nodes.find((n) => n.id === lit) : null;
  const chosen = sel && !hot ? nodes.find((n) => n.id === sel) : null;      // the line then offers to open it
  const onKey = (e: ReactKeyboardEvent) => {
    if (!N) return;
    const at = sel ? nodes.findIndex((n) => n.id === sel) : -1;
    const go = (i: number) => { e.preventDefault(); setHot(null); setSel(nodes[((i % N) + N) % N].id); };
    if (e.key === "ArrowRight" || e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") go(at < 0 ? N - 1 : at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(N - 1);
    else if (e.key === "Enter" && at >= 0) { e.preventDefault(); navigate(kgTo.concept(nodes[at].id)); }
    else if (e.key === "Escape" && sel) { e.preventDefault(); setSel(null); }
  };
  return (
    <div className="min-w-0">
      <div ref={ref} tabIndex={0} role="group" aria-roledescription="chart" aria-describedby={live}
        aria-label={`The ${nodes.length} concepts most strongly tied to ${concept.label}, on a ring. The arrow keys go round the ring, Enter opens the concept; the list after it has every name as a link.`}
        onKeyDown={onKey} onPointerDown={(e) => { pointer.current = e.pointerType; }}
        className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent/60">
        <svg aria-hidden viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`} width="100%" style={{ maxHeight: S }} className="block" onPointerLeave={() => setHot(null)}
          onClick={(e) => { if (e.target === e.currentTarget) setSel(null); }}>
          <circle r={R} fill="none" stroke="var(--line)" strokeDasharray="2 5" pointerEvents="none" />
          {nodes.map((n, i) => {
            const a = (i / N) * Math.PI * 2 - Math.PI / 2; const x = Math.cos(a) * R, y = Math.sin(a) * R; const t = n.w / maxW;
            const on = lit === n.id || (!lit && hotRel === n.rel); const dimmed = (lit && lit !== n.id) || (!lit && hotRel && hotRel !== n.rel);
            return <line key={n.id} pointerEvents="none" x1={Math.cos(a) * 30} y1={Math.sin(a) * 30} x2={x} y2={y} stroke={on ? "var(--accent)" : "var(--faint)"} strokeWidth={0.75 + 2.25 * t} strokeLinecap="round" opacity={dimmed ? 0.12 : on ? 0.95 : 0.2 + 0.4 * t} />;
          })}
          {nodes.map((n, i) => {
            const a = (i / N) * Math.PI * 2 - Math.PI / 2; const deg = (a * 180) / Math.PI; const flip = Math.cos(a) < -1e-6; const t = n.w / maxW; const r = 3.5 + 4.5 * Math.sqrt(t);
            const on = lit === n.id || (!lit && hotRel === n.rel); const dimmed = (lit && lit !== n.id) || (!lit && hotRel && hotRel !== n.rel);
            const text = n.label.length > maxChars ? `${n.label.slice(0, Math.max(3, maxChars - 1))}…` : n.label;
            return (
              <motion.g key={n.id} className="cursor-pointer"
                initial={reduce ? false : { opacity: 0 }} animate={{ opacity: dimmed ? 0.35 : 1 }} transition={{ duration: 0.25, delay: reduce || lit || hotRel ? 0 : Math.min(0.5, i * 0.015) }}
                onClick={() => { if (pointer.current === "mouse" || sel === n.id) navigate(kgTo.concept(n.id)); else setSel(n.id); }}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") setHot(n.id); }}>
                <title>{n.label}</title>
                <g transform={`rotate(${deg})`}>
                  <rect x={R - 12} y={-Math.max(fs * 0.8, 11)} width={L + 24} height={Math.max(fs * 1.6, 22)} fill="transparent" />
                  <circle cx={R} r={r} fill={on ? "var(--accent)" : "var(--surface)"} stroke={on ? "var(--accent)" : "var(--muted)"} strokeWidth={1.5} />
                  <text transform={`translate(${R + r + 5},0)${flip ? " rotate(180)" : ""}`} textAnchor={flip ? "end" : "start"} dominantBaseline="central" fontSize={fs} fontWeight={on ? 600 : 400} fill={on ? "var(--ink)" : "var(--muted)"}>{text}</text>
                </g>
              </motion.g>
            );
          })}
          <circle r={30} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.5} pointerEvents="none" />
          <g pointerEvents="none" textAnchor="middle">
            {cLines.map((l, i) => <text key={i} y={(i - (cLines.length - 1) / 2) * (fs + 2)} dominantBaseline="central" fontSize={fs} fontWeight={600} fill="var(--ink)" stroke="var(--accent-soft)" strokeWidth={3} paintOrder="stroke">{l}</text>)}
          </g>
        </svg>
      </div>
      <p id={live} className="flex min-h-11 flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-sm text-muted" aria-live="polite">
        {active ? <span><span className="font-medium text-ink">{concept.label}</span> and <span className="font-medium text-ink">{active.label}</span> · {relPhrase(active.rel)}</span>
          : <span>{nodes.length < all.length ? `The ${nodes.length} strongest of ${all.length} links. ` : ""}Point at a concept, tap it or use the arrow keys to see how it is linked.</span>}
        {chosen && <Link to={kgTo.concept(chosen.id)} className="inline-flex min-h-11 items-center gap-1 font-medium text-accent hover:underline">Open {chosen.label}<ArrowUpRight className="size-3.5 shrink-0" aria-hidden /></Link>}
      </p>
      <ul className="mt-2 flex flex-wrap justify-center gap-1.5" aria-label="Kinds of link: press one to mark its concepts on the ring">
        {groups.map((g) => (
          <li key={g.rel}><button type="button" aria-pressed={pinRel === g.rel} onClick={() => setPinRel((r) => (r === g.rel ? null : g.rel))}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") setOverRel(g.rel); }} onPointerLeave={() => setOverRel(null)} onFocus={() => setOverRel(g.rel)} onBlur={() => setOverRel(null)}
            className={cn("rounded-full border px-2.5 py-0.5 text-xs transition-colors max-sm:min-h-11 max-sm:px-3", hotRel === g.rel ? "border-accent text-ink" : "border-line text-muted")}>{relWords(g.rel)} <span className="tabular-nums text-faint">{g.items.length}</span></button></li>
        ))}
      </ul>
      {/* the key (R11): what line weight and dot size stand for */}
      <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted">
        <svg aria-hidden width={74} height={14} className="shrink-0">
          <line x1={2} x2={24} y1={7} y2={7} stroke="var(--faint)" strokeWidth={0.75} strokeLinecap="round" /><circle cx={28} cy={7} r={3.5} fill="var(--surface)" stroke="var(--muted)" strokeWidth={1.5} />
          <line x1={40} x2={60} y1={7} y2={7} stroke="var(--faint)" strokeWidth={3} strokeLinecap="round" /><circle cx={65} cy={7} r={6.5} fill="var(--surface)" stroke="var(--muted)" strokeWidth={1.5} />
        </svg>
        <span>A thicker line and a larger dot: the two are tied more often — named together in a passage, or linked by the extraction.</span>
      </p>
    </div>
  );
}
