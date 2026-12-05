/* /verse/:id — the full verse page. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Focus, GalleryVerticalEnd, Image as ImageIcon, Layers as LayersIcon, Quote, ScrollText, SlidersHorizontal, X } from "lucide-react";
import { useCiteCounts, useVerse, useVerseChapter } from "@/lib/data";
import type { RawVerse } from "@/lib/types";
import { BOOK_TITLES, divisionKey, divisionLabel, rawPath, to, verseBook } from "@/lib/refs";
import { usePrefs, useUi } from "@/lib/store";
import { ErrorState, Page, PageHeader, Sheet, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { AuthorityBadge, BodySkeleton, btn, CopyButton, Eyebrow, iconBtn, NavArrow, Ornament, PrevNext, Segmented, SizeControl, SourceLink, TextSkeleton } from "./bits";
import { authorityOf, canonicalId, editionOf, fullLabel, isBengali, isTyping, longLabel, shortLabel, stemKnown, translatorOf, useDocTitle, useReaderMode, useResolvedVerse, verseQuery, type ReadMode } from "./lib";
import { useReadingFonts } from "./skeleton";
import { VerseLayers, type Layers } from "./VerseLayers";
import { VerseHub } from "./VerseHub";
import { ShareCard } from "./ShareCard";
import { EmbedButton, KnowledgeSlot, RelatedVerses, Stage4Card } from "./Guarded";
import { isWidgetTarget } from "@/features/shell/dom";

const LAYERS: { k: keyof Layers; label: string }[] = [
  { k: "deva", label: "Script" }, { k: "iast", label: "IAST" }, { k: "synonyms", label: "Word-for-word" }, { k: "translation", label: "Translation" }, { k: "purport", label: "Purport" },
];
const MODES: { value: ReadMode; label: React.ReactNode; title: string }[] = [
  { value: "study", label: <><LayersIcon className="size-3.5" />Study</>, title: "Every layer, with the citation hub" },
  { value: "focus", label: <><Focus className="size-3.5" />Focus</>, title: "Text only, distraction-free (f)" },
  { value: "recite", label: <><GalleryVerticalEnd className="size-3.5" />Recitation</>, title: "Script and transliteration, very large" },
];

/** An address typed by hand (/verse/CC_ADI_1_1, /verse/iso_1) is brought to the file's own name before anything is asked of the server. */
export default function VersePage() {
  const { id = "" } = useParams();
  const loc = useLocation();
  const stem = canonicalId(id);
  if (stem !== id) return <Navigate replace to={to.verse(stem) + loc.search + loc.hash} state={loc.state} />;
  return <Verse id={id} />;
}

function Verse({ id }: { id: string }) {
  const loc = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const key = divisionKey(id);
  const book = verseBook(id);
  const inCorpus = book in BOOK_TITLES;                           // one of the five books; anything else is not asked for at all
  const ch = useVerseChapter(inCorpus ? key : undefined);
  const cites = useCiteCounts();
  const layers = usePrefs((s) => s.layers);
  const { mode, setMode } = useReaderMode();
  const [share, setShare] = useState(false);
  const fontsReady = useReadingFonts(book !== "CC");            // the text is drawn once, in its own faces (Devanāgarī has a web face; Bengali does not)

  /* ---- which file? The chapter index lists every file of the chapter, so a verse that is not a file of its own
     (one of a grouped range, or a mistaken number) is never asked for — nothing is fetched that can fail. ---- */
  const verses = ch.data?.verses;
  const i = verses ? verses.findIndex((s) => s.id === id) : -1;
  const isFile = i >= 0 || stemKnown(qc, id);                    // listed in its chapter, already read, or counted in the citation index
  const q = useVerse(isFile ? id : undefined);
  const inGroup = !isFile && !!verses;
  const group = useResolvedVerse(inGroup ? id : null);
  const v = fontsReady ? q.data : undefined;
  const failed = !inCorpus || q.isError || (inGroup && group.isError) || (!isFile && ch.isError);

  /* ---- neighbours from the chapter index (crossing into adjacent chapters at the edges) ---- */
  const prevCh = useVerseChapter(i === 0 && ch.data?.prev ? ch.data.prev : undefined);
  const nextCh = useVerseChapter(verses && i === verses.length - 1 && ch.data?.next ? ch.data.next : undefined);
  const prev = useMemo(() => {
    if (!verses || i < 0) return null;
    const s = i > 0 ? verses[i - 1] : prevCh.data?.verses[prevCh.data.verses.length - 1];
    if (s) return { href: to.verse(s.id), label: `Text ${s.label}`, sub: s.tr.replace(/\*+/g, ""), vid: s.id };
    return ch.data?.prev ? { href: to.chapter(ch.data.prev), label: divisionLabel(ch.data.prev), sub: "Previous chapter" } : null;
  }, [verses, i, prevCh.data, ch.data?.prev]);
  const next = useMemo(() => {
    if (!verses || i < 0) return null;
    const s = i < verses.length - 1 ? verses[i + 1] : nextCh.data?.verses[0];
    if (s) return { href: to.verse(s.id), label: `Text ${s.label}`, sub: s.tr.replace(/\*+/g, ""), vid: s.id };
    return ch.data?.next ? { href: to.chapter(ch.data.next), label: divisionLabel(ch.data.next), sub: "Next chapter" } : null;
  }, [verses, i, nextCh.data, ch.data?.next]);

  const prevId = prev && "vid" in prev ? prev.vid : undefined, nextId = next && "vid" in next ? next.vid : undefined;
  useEffect(() => {
    const t = window.setTimeout(() => { for (const n of [nextId, prevId]) if (n) void qc.prefetchQuery(verseQuery(n)); }, 250);
    return () => window.clearTimeout(t);
  }, [qc, prevId, nextId]);

  /* ---- keyboard: ← → verses, f focus, Esc leaves focus/recitation ---- */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e) || share) return;
      if (e.defaultPrevented || isWidgetTarget(e.target)) return;      // the arrows belong to the knowledge panel's tabs or to an open dialog (embed, display settings)
      const ui = useUi.getState();
      if (ui.drawerVerse || ui.paletteOpen) return;
      if (e.key === "ArrowLeft" && prev) { e.preventDefault(); navigate(prev.href); }
      else if (e.key === "ArrowRight" && next) { e.preventDefault(); navigate(next.href); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); setMode(mode === "focus" ? "study" : "focus"); }
      else if (e.key === "Escape" && mode !== "study") setMode("study");
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [prev, next, navigate, mode, setMode, share]);

  /* ---- #pN paragraph anchors (content arrives after the browser's own hash jump) ---- */
  const targetPara = /^#p\d+$/.test(loc.hash) ? Number(loc.hash.slice(2)) : null;
  useEffect(() => {
    if (!v || targetPara == null) return;
    const t = window.setTimeout(() => document.getElementById(`p${targetPara}`)?.scrollIntoView({ block: "center" }), 60);
    return () => window.clearTimeout(t);
  }, [v, targetPara, id]);

  const overlay = mode !== "study" && !!v;
  useEffect(() => {
    if (!overlay) return;
    const o = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = o; };
  }, [overlay]);

  const label = fullLabel(id, v ?? (i >= 0 && verses ? verses[i] : null));      // the chapter index knows a range before the file is in
  useDocTitle(v || i >= 0 ? label : null);
  const citation = useCallback(() => {
    if (!v) return "";
    const text = (v.verse_text_iast || v.verse_text || "").trim();
    const edition = editionOf(v);
    return `${text}\n\n“${v.translation.replace(/\*+/g, "").trim()}”\n\n— ${longLabel(id, v)}. Translation by ${translatorOf(v)}${edition ? `, ${edition}` : ""}.\n${window.location.origin}${to.verse(id)}`;
  }, [v, id]);

  // one of a grouped range: its text is in the file of the group's first verse
  if (inGroup && group.data && group.data.id !== id) return <Navigate replace to={to.verse(group.data.id) + loc.hash} state={{ asked: id }} />;

  const chapterHref = `${to.chapter(key)}#v-${id}`;
  const chapterTitle = (v?.chapter_title as string | undefined) || ch.data?.title || "";
  const crumbs = [{ label: "Scriptures", to: to.library() }, { label: BOOK_TITLES[book] ?? book, to: to.book(book) }, ...(key !== book ? [{ label: divisionLabel(key), to: chapterHref }] : []), { label }];

  if (failed) {
    const error = q.error ?? (inGroup ? null : ch.error);
    return (
      <Page>
        <PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: id }]} eyebrow="Not in the corpus" title="Verse not found" lede="This reference does not match a verse file. It may belong to a combined range, or the citation may be imprecise." />
        <div className="flex flex-wrap gap-2">
          {ch.data && <Link to={to.chapter(key)} className={btn}><BookOpen className="size-4" />Open {divisionLabel(key)}</Link>}
          <Link to={to.library()} className={btn}>Browse the scriptures</Link>
        </div>
        {error ? <div className="mt-6"><ErrorState error={error} /></div> : null}
      </Page>
    );
  }

  const nCites = cites.data?.[id] ?? (i >= 0 && verses ? verses[i].cites : 0);
  const scriptName = (v ? isBengali(v.verse_text_devanagari ?? "") : book === "CC") ? "Bengali" : "Devanāgarī";
  const asked = (loc.state as { asked?: unknown } | null)?.asked;
  const edition = v ? editionOf(v) : "";
  const pending = ch.isPending;                 // the neighbours are not known yet

  return (
    <Page>
      <PageHeader
        crumbs={crumbs}
        eyebrow={<Link to={chapterHref} className="hover:underline">{chapterTitle || (ch.data?.label ?? BOOK_TITLES[book] ?? book)}</Link>}
        title={label}
        actions={<>
          <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous"} />
          <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next"} />
          <BookmarkButton kind="verse" id={id} title={v ? `${label} — ${v.translation.replace(/\*+/g, "").slice(0, 90)}` : label} href={to.verse(id)} />
        </>}
      />

      <Toolbar id={id} mode={mode} setMode={setMode} scriptName={scriptName} citation={v ? citation : null} onShare={v ? () => setShare(true) : null} />

      {!v ? <VerseSkeleton layers={layers} /> : !overlay && (
        <motion.article key={id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} aria-label={label}>
          {typeof asked === "string" && asked !== id && <Note>{shortLabel(asked)} is translated together with its neighbours as <span className="text-ink">{label}</span>.</Note>}
          <Provenance verse={v} />
          <VerseLayers verse={v} id={id} mode="study" layers={layers} anchors targetPara={targetPara} />
          {!Object.values(layers).some(Boolean) && <p className="py-10 text-center text-muted">All layers are hidden — switch one on above.</p>}
          {typeof v.invocation_note === "string" && v.invocation_note && <p className="mx-auto mt-8 max-w-3xl text-center text-sm italic text-muted">{v.invocation_note}</p>}
        </motion.article>
      )}

      {v && (
        <>
          <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-5">
            <AuthorityBadge profile={v.authority_profile} />
            {edition && <span className="text-xs text-muted">{edition}</span>}
            {nCites > 0 && <span title="Every passage that cites this verse: each passage of a talk, each letter, book chapter and purport" className="text-xs tabular-nums text-muted">Cited {nf(nCites)}×</span>}
            <Link to={chapterHref} className="inline-flex items-center gap-1.5 text-xs text-faint underline-offset-4 hover:text-accent hover:underline"><ScrollText className="size-3.5" />Read in chapter</Link>
            <SourceLink path={rawPath.verse(id)} />
          </div>

          {/* the reading goes on: previous / next come before the study apparatus */}
          <PrevNext prev={prev} next={next} pending={pending} className="mx-auto mt-8 max-w-3xl" />
          <p className="mt-3 hidden text-center text-xs text-faint sm:block">
            <kbd className="rounded border border-line px-1">←</kbd> <kbd className="rounded border border-line px-1">→</kbd> previous / next verse · <kbd className="rounded border border-line px-1">f</kbd> focus mode
          </p>

          {!overlay && <KnowledgeSlot kind="v" id={id} className="mx-auto mt-12 max-w-3xl" />}
          {/* stage 3 → stage 4 status of this verse's file (pipeline feature); renders nothing until that feature exists */}
          {!overlay && <Stage4Card kind="v" id={id} reserve className="mx-auto mt-6 max-w-3xl" />}

          <VerseHub key={id} id={id} cited={nCites} />
          <RelatedVerses id={id} className="mt-16" />
        </>
      )}

      {/* Focus / Recitation: a quiet full-screen sheet over the page */}
      <AnimatePresence>
        {overlay && v && (
          <motion.div key="sheet" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            role="dialog" aria-modal="true" aria-label={`${label} — ${mode === "focus" ? "focus" : "recitation"} mode`} className="fixed inset-0 z-[45] overflow-y-auto bg-bg">
            <div className="sticky top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-gradient-to-b from-bg via-bg/90 to-transparent px-3 pb-6 pt-3 sm:px-6">
              <div className="flex items-center gap-2">
                <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous"} />
                <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next"} />
              </div>
              <div className="min-w-0 text-center">
                <div className="font-display text-lg font-semibold tracking-tight text-ink">{label}</div>
                {chapterTitle && <div className="hidden truncate text-xs text-faint sm:block">{chapterTitle}</div>}
              </div>
              <div className="flex items-center justify-end gap-2">
                <Segmented label="Reading mode" value={mode} onChange={setMode} options={MODES} className="hidden lg:inline-flex" />
                <SizeControl className="hidden sm:inline-flex" />
                <button type="button" onClick={() => setMode("study")} aria-label="Leave this mode (Esc)" title="Back to study mode (Esc)" className={cn(iconBtn, "max-sm:size-11")}><X className="size-4" /></button>
              </div>
            </div>
            <motion.div key={`${id}-${mode}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
              className={cn("px-5 pb-24 sm:px-8", mode === "recite" ? "grid min-h-[calc(100dvh-9rem)] place-items-center" : "pt-[6vh]")}>
              <VerseLayers verse={v} id={id} mode={mode} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {share && v && <ShareCard verse={v} id={id} onClose={() => setShare(false)} />}
    </Page>
  );
}

/* ------------------------------------------------------------------ pieces */
const Note = ({ children }: { children: React.ReactNode }) => (
  <p role="note" className="mx-auto mb-8 max-w-3xl rounded-xl border border-line bg-raised/50 px-4 py-2.5 text-center text-sm text-muted">{children}</p>
);

/** What the source file itself says about whose words these are, when they are not Śrīla Prabhupāda's own
 *  (the Tenth Canto after 10.13.34), and any flag the parser left on the file. Both are shown verbatim. */
function Provenance({ verse }: { verse: RawVerse }) {
  const boundary = typeof verse.p0a_boundary_note === "string" ? verse.p0a_boundary_note.trim() : "";
  const a = authorityOf(verse.authority_profile);
  const flags = Array.isArray(verse.parse_flags) ? (verse.parse_flags as unknown[]).filter((f): f is string => typeof f === "string") : [];
  if (!boundary && !flags.length) return null;
  return (
    <>
      {boundary && <Note>{boundary}{a.author && a.code !== "P0A" ? <> Attributed in the source file to: <span className="text-ink">{a.author}</span>.</> : null}</Note>}
      {flags.length > 0 && <Note>The source file carries a parser flag: <span className="font-mono text-[0.8125rem] text-ink">{flags.join(", ")}</span>.</Note>}
    </>
  );
}

/** Reading settings and actions. From `sm` up: modes and actions on the first row, layers and text size on the second.
 *  On a phone everything about display folds into one sheet, so the verse begins on the first screen. */
function Toolbar({ id, mode, setMode, scriptName, citation, onShare }: { id: string; mode: ReadMode; setMode: (m: ReadMode) => void; scriptName: string; citation: (() => string) | null; onShare: (() => void) | null }) {
  const layers = usePrefs((s) => s.layers);
  const toggleLayer = usePrefs((s) => s.toggleLayer);
  const [sheet, setSheet] = useState(false);
  const chips = (big?: boolean) => LAYERS.map((l) => (
    <button key={l.k} type="button" aria-pressed={layers[l.k]} onClick={() => toggleLayer(l.k)}
      className={cn("rounded-full border transition-colors", big ? "px-3.5 py-2 text-sm" : "px-2.5 py-1 text-xs", layers[l.k] ? "border-accent/40 bg-accent-soft text-ink" : "border-line text-faint line-through decoration-faint/50 hover:text-muted")}>
      {l.k === "deva" ? scriptName : l.label}
    </button>
  ));
  const shown = LAYERS.filter((l) => layers[l.k]).length;
  const square = "max-sm:size-11 max-sm:justify-center max-sm:px-0";      // icon-only, thumb-sized, on a phone
  return (
    <div className="card mb-8 flex flex-wrap items-center gap-x-3 gap-y-2.5 p-2.5 sm:mb-10 sm:p-3">
      <Segmented label="Reading mode" value={mode} onChange={setMode} options={MODES} className="max-sm:hidden" />
      <button type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-expanded={sheet} className={cn(btn, "h-11 px-4 sm:hidden")}>
        <SlidersHorizontal className="size-4" />Display{shown < LAYERS.length && <span className="text-xs tabular-nums text-faint">· {shown} of {LAYERS.length} layers</span>}
      </button>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <CopyButton text={citation ?? ""} disabled={!citation} label="Copy with citation" icon={<Quote className="size-4" />} className={square} labelClassName="max-sm:sr-only" />
        <button type="button" onClick={onShare ?? undefined} disabled={!onShare} aria-label="Share card" className={cn(btn, square)}><ImageIcon className="size-4" /><span className="max-sm:hidden">Share card</span></button>
        {/* the embed feature arrives on its own; its place is kept so its neighbours do not move */}
        <span className="inline-flex min-h-9 min-w-[5.6rem] justify-end max-sm:min-h-11"><EmbedButton kind="verse" id={id} className={cn(btn, "max-sm:h-11")} /></span>
      </div>
      <div className="hidden basis-full items-center justify-between gap-3 sm:flex">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Layers shown">{chips()}</div>
        <SizeControl />
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} side="bottom" title="Display" description="How this verse is shown. Remembered on this device.">
        <div className="space-y-6 pb-2">
          <div>
            <Eyebrow className="mb-2">Reading mode</Eyebrow>
            <Segmented label="Reading mode" value={mode} onChange={(m) => { setMode(m); if (m !== "study") setSheet(false); }} options={MODES} className="flex w-full [&>button]:flex-1 [&>button]:justify-center [&>button]:py-2" />
          </div>
          <div>
            <Eyebrow className="mb-2">Layers shown</Eyebrow>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Layers shown">{chips(true)}</div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <Eyebrow>Text size</Eyebrow>
            <SizeControl />
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/** The verse while its file is on the way: the same blocks, in the same order, as the layers that are switched on. */
function VerseSkeleton({ layers }: { layers: Layers }) {
  return (
    <BodySkeleton label="Opening the verse…">
      <div aria-hidden className="mx-auto max-w-3xl">
        {layers.deva && <TextSkeleton lines={2} centered className="mb-9 gap-5 [&>span]:h-5" />}
        {layers.iast && <TextSkeleton lines={4} centered className="gap-5 [&>span]:h-4" />}
        {layers.synonyms && <TextSkeleton lines={3} centered className="mt-12 gap-4" />}
        {layers.translation && <><Ornament className="mb-8 mt-10 opacity-50" /><TextSkeleton lines={3} className="gap-4 [&>span]:h-4" /></>}
        {layers.purport && <><Ornament className="mb-8 mt-12 opacity-50" /><TextSkeleton lines={8} className="gap-4" /></>}
      </div>
    </BodySkeleton>
  );
}
