/** Building blocks shared by every catalogue page: source links, concept chips, card chrome, the virtual grid. */
import { Fragment, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronRight, Hourglass } from "lucide-react";
import { useBooks, useLectureMap, useLetterMap } from "@/lib/data";
import { kgTo, useConceptSearch, type CatalogName, type KgKind, type KgSrc } from "@/lib/kg";
import { BOOK_TITLES, fmtDate, to, verseBook, verseLabel } from "@/lib/refs";
import { BookmarkButton } from "@/components/BookmarkButton";
import { KgNotice } from "@/features/kg/KgNotice";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { bookCodeOf, passageAt, passageOn, passagePlace } from "@/features/kg/panel/kgview";
import { useSaved } from "@/features/me/store";
import { BROWSE, CATALOGS, KIND_META, conceptFallback, itemHref, pretty, type CatalogMeta, type Row } from "./lib";

/* ------------------------------------------------------------------ context: source + concept lookups, built once per page */
export interface SrcInfo { kind: KgKind; href: string; label: string; sub: string | null }
interface Ctx {
  name: CatalogName; meta: CatalogMeta; resolve: (src: KgSrc, d: string | null) => SrcInfo; concept: (id: string) => string; domain: (key: string) => string;
  /** a card names a source of this kind: read the list that knows its title (talks, letters, books) */ need: (kind: KgKind) => void;
}
const CatalogCtx = createContext<Ctx | null>(null);
export const useCatalogCtx = () => { const c = useContext(CatalogCtx); if (!c) throw new Error("CatalogProvider missing"); return c; };

/** "14 Mar 1973" · "Feb 1972" for a source dated only to its month · "1966" for one dated only to its year */
const shortDate = (d: string) => (d.length <= 4 ? d : fmtDate(d, { year: "numeric", month: "short", day: d.length > 7 ? "numeric" : undefined }));
type TalkMap = NonNullable<ReturnType<typeof useLectureMap>["data"]>;
type LetterMap = NonNullable<ReturnType<typeof useLetterMap>["data"]>;
type BookList = NonNullable<ReturnType<typeof useBooks>["data"]>;
/** Reads one list and hands it up. Mounted only once a card needs that list. */
function Fetch<T>({ use, onData }: { use: () => { data: T | undefined }; onData: (d: T) => void }) {
  const d = use().data;
  useEffect(() => { if (d !== undefined) onData(d); }, [d, onData]);
  return null;
}
export function CatalogProvider({ name, domains, children }: { name: CatalogName; domains?: { key: string; label: string }[]; children: ReactNode }) {
  /* The lists of talks (1.0 MB), letters (2.1 MB) and books give a source its title, date and place. Each is read only
     when a card that names such a source is on the page: a first screen of verses and talks does not fetch the letters
     (review finding A9c-04). Until a list has arrived the card shows what the catalogue itself knows (kind and date). */
  const [need, setNeed] = useState<Record<"l" | "t" | "b", boolean>>({ l: false, t: false, b: false });
  const needKind = useCallback((k: KgKind) => { if (k !== "v") setNeed((n) => (n[k] ? n : { ...n, [k]: true })); }, []);
  const [lectures, setLectures] = useState<TalkMap>();
  const [letters, setLetters] = useState<LetterMap>();
  const [books, setBooks] = useState<BookList>();
  const concepts = useConceptSearch().data;   // resolves in the background; chips show a readable fallback until then
  const chapters = useMemo(() => {
    const m = new Map<string, { code: string; book: string; title: string }>();
    for (const b of books ?? []) for (const c of b.chapters ?? []) m.set(c.id, { code: b.code, book: b.title, title: c.title });
    return m;
  }, [books]);
  const labels = useMemo(() => { const m = new Map<string, string>(); if (Array.isArray(concepts)) for (const c of concepts) m.set(c[0], c[1]); return m; }, [concepts]);
  const domainMap = useMemo(() => new Map((domains ?? []).map((d) => [d.key, d.label])), [domains]);
  const resolve = useCallback((src: KgSrc, d: string | null): SrcInfo => {
    const [kind, id, part] = src;
    if (kind === "v") return { kind, href: to.verse(id), label: verseLabel(id), sub: BOOK_TITLES[verseBook(id)] ?? null };
    if (kind === "l") {
      const l = lectures?.get(id); const date = l?.d ?? d;
      return { kind, href: to.lecture(id, part), label: l?.t ?? pretty(id), sub: [date ? shortDate(date) : null, l?.loc].filter(Boolean).join(" · ") || null };
    }
    if (kind === "t") {
      const l = letters?.get(id); const date = l?.d ?? d;
      return { kind, href: to.letter(id), label: l?.to ? `Letter to ${l.to}` : "Letter", sub: [date ? shortDate(date) : null, l?.loc].filter(Boolean).join(" · ") || null };
    }
    const ch = chapters.get(id);
    const code = ch?.code ?? bookCodeOf(id);
    return { kind, href: to.proseChapter(code, id), label: ch?.book ?? code, sub: ch?.title ?? pretty(id.slice(code.length)) };
  }, [lectures, letters, chapters]);
  const value = useMemo<Ctx>(() => ({
    name, meta: CATALOGS[name], resolve,
    concept: (id) => labels.get(id) ?? conceptFallback(id),
    domain: (key) => domainMap.get(key) ?? pretty(key),
    need: needKind,
  }), [name, resolve, labels, domainMap, needKind]);
  return (
    <CatalogCtx.Provider value={value}>
      {need.l && <Fetch use={useLectureMap} onData={setLectures} />}
      {need.t && <Fetch use={useLetterMap} onData={setLetters} />}
      {need.b && <Fetch use={useBooks} onData={setBooks} />}
      {children}
    </CatalogCtx.Provider>
  );
}

/* ------------------------------------------------------------------ source link, concept chips, card chrome */
/** Lets a long slash-joined word ("eating/sleeping/mating/defending") break after a slash rather than mid-word. */
export function soft(text: string): ReactNode {
  if (text.indexOf("/") < 0) return text;
  const out: ReactNode[] = []; let from = 0;
  for (let i = 1; i < text.length - 1; i++) {
    if (text[i] !== "/" || /[\s/]/.test(text[i - 1]) || /[\s/]/.test(text[i + 1])) continue;
    out.push(<Fragment key={i}>{text.slice(from, i + 1)}<wbr /></Fragment>); from = i + 1;
  }
  if (!out.length) return text;
  out.push(text.slice(from));
  return out;
}
/** The way back to the original text. Deliberately a reference, never a quotation. */
export function SourceLink({ row, cta = "Read it in the source", className }: { row: Row; cta?: string; className?: string }) {
  const { resolve, need } = useCatalogCtx();
  const kind = row.it.src[0];
  useEffect(() => need(kind), [need, kind]);
  const s = resolve(row.it.src, row.it.d ?? row.dp);
  const k = KIND_META[s.kind];
  // a class is titled after its verse ("Śrīmad-Bhāgavatam 1.2.13"): say that it is a talk, in words, not by the colour bar alone
  const sub = s.kind === "l" ? ["Talk", s.sub].filter(Boolean).join(" · ") : s.sub;
  return (
    <Link to={s.href} title={`${cta}: ${s.label}${sub ? ` · ${sub}` : ""}`}
      className={cn("group/src @container flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-bg/50 px-3 py-2 text-left transition-colors hover:border-accent/60 hover:bg-accent-soft/30", className)}>
      <span className="min-h-8 w-1 shrink-0 self-stretch rounded-full" style={{ background: k?.color ?? "var(--faint)" }} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block label">{cta}</span>
        {/* where the link is narrow (a phone, a three-column gallery) the date and place get a line of their own,
            so the name of the text is not cut to make room for them */}
        <span className="block truncate text-sm font-medium text-ink group-hover/src:text-accent">{s.label}{sub && <span className="hidden font-normal text-muted @sm:inline"> · {sub}</span>}</span>
        {sub && <span className="block truncate text-xs text-muted @sm:hidden">{sub}</span>}
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-faint transition-transform group-hover/src:-translate-y-0.5 group-hover/src:translate-x-0.5 group-hover/src:text-accent" />
    </Link>
  );
}
/** One compact line naming the source (for dense layouts). */
export function SourceLine({ row, className }: { row: Row; className?: string }) {
  const { resolve, need } = useCatalogCtx();
  const kind = row.it.src[0];
  useEffect(() => need(kind), [need, kind]);
  const s = resolve(row.it.src, row.it.d ?? row.dp);
  const k = KIND_META[s.kind];
  return (
    <Link to={s.href} className={cn("group/src inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs text-muted hover:text-accent max-sm:min-h-11", className)}>
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: k?.color ?? "var(--faint)" }} aria-hidden />
      {/* wraps on a phone rather than hiding the date and place behind an ellipsis */}
      <span className="min-w-0 [overflow-wrap:anywhere] sm:truncate"><span className="text-faint">{k?.one ?? "Source"} · </span>{s.label}{s.sub ? ` · ${s.sub}` : ""}</span>
      <ArrowUpRight className="size-3 shrink-0" />
    </Link>
  );
}
export function ConceptChips({ ids, className, label }: { ids: string[] | undefined; className?: string; label?: string }) {
  const { concept } = useCatalogCtx();
  if (!ids?.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {label && <span className="label">{label}</span>}
      {/* 44 px tall on a phone, like the filter chips (R12) */}
      {ids.slice(0, 5).map((id) => (
        <Link key={id} to={kgTo.concept(id)} title={`Concept: ${concept(id)}`} className="chip max-w-full !py-0.5 transition-colors hover:!border-accent/60 hover:!text-accent max-sm:min-h-11 max-sm:!px-3">
          <span className="truncate">{concept(id)}</span>
        </Link>
      ))}
    </div>
  );
}
export function Save({ row, className }: { row: Row; className?: string }) {
  const { name, meta } = useCatalogCtx();
  // saved before 7 Dec 2026 under the hash of source and title (A10e-03): that item is the entry's, and stays it
  const before = `${name}:${row.hid}`;
  const old = useSaved((s) => row.hid !== row.id && s.items.some((i) => i.kind === meta.kind && i.id === before));
  return <BookmarkButton kind={meta.kind} id={old ? before : `${name}:${row.id}`} title={row.it.title} href={itemHref(name, row)} className={className} />;
}

/** The entry drawn in the spotlight shows the words it rests on at once; in the lists they are one click away. */
export const SpotlightOpen = createContext(false);
/** The passage of the source an entry rests on (CatalogItem.at, A5b-31): the words exactly as the text has them, set as a
    quotation with their place, which is a link there — the speaker named whenever they are not Śrīla Prabhupāda's. The
    entry above them is the extraction's own wording and stays in the plain face. Nothing when the file has no passage. */
export function RestsOn({ row, className }: { row: Row; className?: string }) {
  const { resolve } = useCatalogCtx();
  const spot = useContext(SpotlightOpen);
  const [open, setOpen] = useState(spot);
  const id = useId();
  const at = passageAt([row.it.at], 0);
  if (!at) return null;
  const s = resolve(row.it.src, row.it.d ?? row.dp);
  const who = at.speaker ? (at.speaker === "?" ? "Speaker not recorded" : at.speaker) : null;
  const place = passagePlace(s.kind, at.where);
  return (
    <div className={cn("min-w-0", className)}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 text-xs text-muted hover:text-accent max-sm:min-h-11">
        <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-90")} />The words of the source it rests on
      </button>
      <div id={id} hidden={!open}>
        {open && (
          <figure data-source-words className="mt-1.5 border-l-2 border-accent/45 pl-3">
            <blockquote lang={/[ऀ-ॿ]/.test(at.words) ? "sa" : /[ঀ-৿]/.test(at.words) ? "bn" : at.where === "v" ? "sa-Latn" : undefined}
              className="font-serif text-base leading-relaxed text-ink text-pretty [overflow-wrap:anywhere]">
              {who && <span data-speaker className="mr-1.5 font-sans text-xs font-semibold text-muted">{who}:</span>}{at.words}
            </blockquote>
            <figcaption className="mt-0.5 text-xs text-muted">
              <Link to={passageOn(s.kind, s.href, at.where, at.words)} className="inline-flex items-center gap-1 hover:text-accent hover:underline max-sm:min-h-11">
                — {s.label}{place ? `, ${place}` : ""}<ArrowUpRight aria-hidden className="size-3 shrink-0" />
              </Link>
              {who && <span className="block">The words of {who === "Speaker not recorded" ? "a speaker the transcript does not name" : who} — not Śrīla Prabhupāda’s.</span>}
            </figcaption>
          </figure>
        )}
      </div>
    </div>
  );
}
/** Concept chips, then the source link with the bookmark beside it — the same on every card. On a phone the link back
    to the source takes the full width of the card, so the name of the text stays readable, and the bookmark sits
    beside the chips instead. */
export function CardFoot({ row, cta, className }: { row: Row; cta?: string; className?: string }) {
  const chips = !!row.it.concepts?.length;
  const words = !!passageAt([row.it.at], 0);
  return (
    <footer className={cn("mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3",
      words ? "[grid-template-areas:'chips_save'_'link_link'_'words_words'] sm:[grid-template-areas:'chips_chips'_'link_save'_'words_words']"
        : "[grid-template-areas:'chips_save'_'link_link'] sm:[grid-template-areas:'chips_chips'_'link_save']", !chips && !words && "sm:gap-y-0", className)}>
      <ConceptChips ids={row.it.concepts} className="[grid-area:chips]" />
      <SourceLink row={row} cta={cta} className="[grid-area:link]" />
      <Save row={row} className="self-start [grid-area:save] sm:self-center" />
      {words && <RestsOn row={row} className="-mt-1.5 [grid-area:words]" />}
    </footer>
  );
}
/** Card shell with the shared entrance / hover behaviour. */
export function CardShell({ children, className, accent }: { children: ReactNode; className?: string; accent?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.article initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: "easeOut" }}
      className={cn("card relative p-4 transition-[border-color,box-shadow] duration-200 hover:border-faint/70 hover:shadow-e2 sm:p-5", className)}
      style={accent ? { borderTopColor: accent } : undefined}>
      {children}
    </motion.article>
  );
}
export const Eyebrow = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={cn("label flex items-center gap-1.5", className)}>{children}</div>
);
/* AI-written text is set in the sans face; the serif card style is kept for passages of the texts (R9; kg-atlas's request A5a-02) */
const TEXT_TITLE = "font-sans text-base font-medium leading-snug text-ink";
/** The title of a catalogue card. Design rule R9: the display face never runs beyond two lines. So a title that is a
    sentence (a view, a question) is set in the text face (sans: it is AI-written, not a passage of the texts) from the
    start, and a name (an analogy, a process, a story) keeps the display face only while it fits on two lines of its
    card: it is measured where it stands, at every width, and changes to the text face when it would need a third line.
    No word is ever cut. */
export function CardTitle({ children, sentence, className }: { children: ReactNode; sentence?: boolean; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || sentence || long) return;
    const check = () => { const lh = parseFloat(getComputedStyle(el).lineHeight) || 24; if (el.getBoundingClientRect().height > lh * 2 + 2) setLong(true); };
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sentence, long]);
  return <h3 ref={ref} className={cn(sentence || long ? TEXT_TITLE : "h-card text-balance", "[overflow-wrap:anywhere]", className)}>{children}</h3>;
}
export function Facet({ active, onClick, children, count, dot, title }: { active: boolean; onClick: () => void; children: ReactNode; count?: number; dot?: string; title?: string }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} title={title}
      // a choice that matches nothing is marked by a dashed rim, not by fading its text below 4.5:1 contrast; the figure of
      // the chosen one takes the chip's own colour (grey on the tinted ground was 4.36:1)
      className={cn("chip shrink-0 !py-1 transition-colors max-sm:min-h-11 max-sm:!px-3.5", active ? "!border-accent/50 !bg-accent-soft !text-accent" : "hover:border-faint hover:text-ink", count === 0 && !active && "!border-dashed")}>
      {dot && <span className="size-2 rounded-full" style={{ background: dot }} aria-hidden />}
      {children}
      {count != null && <span className={cn("tabular-nums", !active && "text-faint")}>{nf(count)}</span>}
    </button>
  );
}

/* ------------------------------------------------------------------ "being prepared" */
export function Preparing({ what, detail }: { what?: string; detail?: ReactNode }) {
  return (
    <div className="card mx-auto mt-6 max-w-2xl p-6 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent"><Hourglass className="size-5" /></span>
      <h2 className="h-section mt-4">The knowledge layer is being prepared</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{detail ?? <>{what ?? "This catalogue"} is not available yet. The source texts are all here in the meantime — nothing in the library depends on it.</>}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2 text-sm">
        <Link to={BROWSE} className="btn max-sm:h-11">All catalogues</Link>
        <Link to={to.library()} className="btn max-sm:h-11">Go to the library</Link>
      </div>
      <KgNotice compact className="mx-auto mt-6 w-fit" />
    </div>
  );
}

/* ------------------------------------------------------------------ responsive lane count */
export function useLanes(breaks: [minWidth: number, lanes: number][], base = 1) {
  const calc = () => { if (typeof window === "undefined") return base; for (const [w, n] of breaks) if (window.innerWidth >= w) return n; return base; };
  const [lanes, setLanes] = useState(calc);
  useEffect(() => {
    const on = () => setLanes(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return lanes;
}

/* ------------------------------------------------------------------ virtualised list / masonry that scrolls with the window */
export function VirtualGrid<T>({ items, lanes = 1, estimate, gap = 16, getKey, render, overscan = 6 }: {
  items: T[]; lanes?: number; estimate: (item: T, index: number) => number; gap?: number;
  getKey: (item: T, index: number) => string; render: (item: T, index: number) => ReactNode; overscan?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const m = Math.round(el.getBoundingClientRect().top + window.scrollY);
    if (Math.abs(m - margin) > 1) setMargin(m);
  });
  const virt = useWindowVirtualizer({
    count: items.length, lanes, gap, overscan, scrollMargin: margin,
    estimateSize: (i) => estimate(items[i], i), getItemKey: (i) => getKey(items[i], i),
  });
  const visible = virt.getVirtualItems();
  return (
    <div ref={ref} className="relative w-full" style={{ height: virt.getTotalSize() }}>
      {visible.map((v) => (
        <div key={v.key} data-index={v.index} ref={virt.measureElement} className="absolute top-0"
          style={{ left: lanes > 1 ? `calc(${v.lane} * (100% + ${gap}px) / ${lanes})` : 0, width: lanes > 1 ? `calc((100% - ${(lanes - 1) * gap}px) / ${lanes})` : "100%", transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
          {render(items[v.index], v.index)}
        </div>
      ))}
    </div>
  );
}
