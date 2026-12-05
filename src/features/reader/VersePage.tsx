/* /verse/:id — the full verse page. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Focus, GalleryVerticalEnd, Image as ImageIcon, Layers as LayersIcon, Quote, ScrollText, X } from "lucide-react";
import { useCiteCounts, useVerse, useVerseChapter } from "@/lib/data";
import { BOOK_TITLES, divisionKey, divisionLabel, rawPath, to, verseBook } from "@/lib/refs";
import { usePrefs, useUi } from "@/lib/store";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { AuthorityBadge, btn, CopyButton, iconBtn, NavArrow, PrevNext, Segmented, SizeControl, SourceLink } from "./bits";
import { authorityOf, fullLabel, isBengali, isTyping, longLabel, useDocTitle, useReaderMode, useResolvedVerse, verseQuery, type ReadMode } from "./lib";
import { VerseLayers, type Layers } from "./VerseLayers";
import { VerseHub } from "./VerseHub";
import { ShareCard } from "./ShareCard";
import { EmbedButton, KnowledgePanel, RelatedVerses, Stage4Card } from "./Guarded";
import { isWidgetTarget } from "@/features/shell/dom";

const LAYERS: { k: keyof Layers; label: string }[] = [
  { k: "deva", label: "Script" }, { k: "iast", label: "IAST" }, { k: "synonyms", label: "Word-for-word" }, { k: "translation", label: "Translation" }, { k: "purport", label: "Purport" },
];
const MODES: { value: ReadMode; label: React.ReactNode; title: string }[] = [
  { value: "study", label: <><LayersIcon className="size-3.5" />Study</>, title: "Every layer, with the citation hub" },
  { value: "focus", label: <><Focus className="size-3.5" />Focus</>, title: "Text only, distraction-free (f)" },
  { value: "recite", label: <><GalleryVerticalEnd className="size-3.5" />Recitation</>, title: "Script and transliteration, very large" },
];

export default function VersePage() {
  const { id = "" } = useParams();
  const loc = useLocation();
  const navigate = useNavigate();
  const q = useVerse(id);
  const fallback = useResolvedVerse(id, q.isError);
  const key = divisionKey(id);
  const ch = useVerseChapter(key);
  const cites = useCiteCounts();
  const layers = usePrefs((s) => s.layers);
  const toggleLayer = usePrefs((s) => s.toggleLayer);
  const { mode, setMode } = useReaderMode();
  const [share, setShare] = useState(false);
  const v = q.data;

  /* ---- neighbours from the chapter index (crossing into adjacent chapters at the edges) ---- */
  const verses = ch.data?.verses;
  const i = verses ? verses.findIndex((s) => s.id === id) : -1;
  const prevCh = useVerseChapter(i === 0 && ch.data?.prev ? ch.data.prev : undefined);
  const nextCh = useVerseChapter(verses && i === verses.length - 1 && ch.data?.next ? ch.data.next : undefined);
  const prev = useMemo(() => {
    if (!verses || i < 0) return null;
    const s = i > 0 ? verses[i - 1] : prevCh.data?.verses[prevCh.data.verses.length - 1];
    if (s) return { href: to.verse(s.id), label: `Text ${s.label}`, sub: s.tr, vid: s.id };
    return ch.data?.prev ? { href: to.chapter(ch.data.prev), label: divisionLabel(ch.data.prev), sub: "Previous chapter" } : null;
  }, [verses, i, prevCh.data, ch.data?.prev]);
  const next = useMemo(() => {
    if (!verses || i < 0) return null;
    const s = i < verses.length - 1 ? verses[i + 1] : nextCh.data?.verses[0];
    if (s) return { href: to.verse(s.id), label: `Text ${s.label}`, sub: s.tr, vid: s.id };
    return ch.data?.next ? { href: to.chapter(ch.data.next), label: divisionLabel(ch.data.next), sub: "Next chapter" } : null;
  }, [verses, i, nextCh.data, ch.data?.next]);

  const qc = useQueryClient();
  const prevId = prev && "vid" in prev ? prev.vid : undefined, nextId = next && "vid" in next ? next.vid : undefined;
  useEffect(() => {
    const t = window.setTimeout(() => { for (const n of [nextId, prevId]) if (n) void qc.prefetchQuery(verseQuery(n)); }, 250);
    return () => window.clearTimeout(t);
  }, [qc, prevId, nextId]);

  /* ---- keyboard: ← → verses, f focus, Esc leaves focus/recitation ---- */
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e) || share) return;
      if (e.defaultPrevented || isWidgetTarget(e.target)) return;      // the arrows belong to the knowledge panel's tabs or to an open dialog (embed)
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

  const overlay = mode !== "study";
  useEffect(() => {
    if (!overlay) return;
    const o = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = o; };
  }, [overlay]);

  const label = fullLabel(id, v);
  useDocTitle(v ? label : null);
  const citation = useCallback(() => {
    if (!v) return "";
    const a = authorityOf(v.authority_profile);
    const text = (v.verse_text_iast || v.verse_text || "").trim();
    const by = a.author ? `Translation by ${a.author.replace(/^A\.C\./, "His Divine Grace A.C.")}` : "Translation by His Divine Grace A.C. Bhaktivedanta Swami Prabhupāda";
    return `${text}\n\n“${v.translation.replace(/\*+/g, "").trim()}”\n\n— ${longLabel(id, v)}. ${by}${v.source_edition ? `, ${v.source_edition}` : ""}.\n${window.location.origin}${to.verse(id)}`;
  }, [v, id]);

  if (q.isError && fallback.data && fallback.data.id !== id) return <Navigate replace to={to.verse(fallback.data.id) + loc.hash} />;
  if (q.isLoading || (q.isError && fallback.isLoading)) return <Page><Loading label="Opening the verse…" /></Page>;
  if (!v) {
    return (
      <Page>
        <PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: id }]} eyebrow="Not in the corpus" title="Verse not found" lede="This reference does not match a verse file. It may belong to a combined range, or the citation may be imprecise." />
        <div className="flex flex-wrap gap-2">
          {ch.data && <Link to={to.chapter(key)} className={btn}><BookOpen className="size-4" />Open {divisionLabel(key)}</Link>}
          <Link to={to.library()} className={btn}>Browse the scriptures</Link>
        </div>
        {q.error ? <div className="mt-6"><ErrorState error={q.error} /></div> : null}
      </Page>
    );
  }

  const book = verseBook(id);
  const chapterTitle = (v.chapter_title as string | undefined) || ch.data?.title || "";
  const chapterHref = `${to.chapter(key)}#v-${id}`;
  const nCites = cites.data?.[id] ?? (i >= 0 && verses ? verses[i].cites : 0);
  const scriptName = isBengali(v.verse_text_devanagari ?? "") ? "Bengali" : "Devanāgarī";
  const note = (v.invocation_note as string | undefined) ?? null;

  return (
    <Page>
      <PageHeader
        crumbs={[{ label: "Scriptures", to: to.library() }, { label: BOOK_TITLES[book] ?? book, to: to.book(book) }, ...(key !== book ? [{ label: divisionLabel(key), to: chapterHref }] : []), { label: label }]}
        eyebrow={<Link to={chapterHref} className="hover:underline">{chapterTitle || (ch.data?.label ?? BOOK_TITLES[book])}</Link>}
        title={label}
        actions={<>
          <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous"} />
          <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next"} />
          <BookmarkButton kind="verse" id={id} title={`${label} — ${v.translation.replace(/\*+/g, "").slice(0, 90)}`} href={to.verse(id)} />
        </>}
      />

      {/* toolbar */}
      <div className="card mb-10 flex flex-wrap items-center gap-x-3 gap-y-2.5 p-2.5 sm:p-3">
        <Segmented label="Reading mode" value={mode} onChange={setMode} options={MODES} />
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Layers shown">
          {LAYERS.map((l) => (
            <button key={l.k} type="button" aria-pressed={layers[l.k]} onClick={() => toggleLayer(l.k)}
              className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors", layers[l.k] ? "border-accent/40 bg-accent-soft text-ink" : "border-line text-faint line-through decoration-faint/50 hover:text-muted")}>
              {l.k === "deva" ? scriptName : l.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SizeControl />
          <CopyButton text={citation} label="Copy with citation" icon={<Quote className="size-4" />} />
          <button type="button" onClick={() => setShare(true)} className={btn}><ImageIcon className="size-4" />Share card</button>
          <EmbedButton kind="verse" id={id} className={btn} />
        </div>
      </div>

      {!overlay && (
        <motion.article key={id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} aria-label={label}>
          <VerseLayers verse={v} id={id} mode="study" layers={layers} anchors targetPara={targetPara} />
          {!Object.values(layers).some(Boolean) && <p className="py-10 text-center text-muted">All layers are hidden — switch one on above.</p>}
          {note && <p className="mx-auto mt-8 max-w-3xl text-center text-sm italic text-muted">{note}</p>}
        </motion.article>
      )}
      {!overlay && <KnowledgePanel kind="v" id={id} className="mx-auto mt-12 max-w-3xl" />}
      {/* stage 3 → stage 4 status of this verse's file (pipeline feature); renders nothing until that feature exists */}
      {!overlay && <Stage4Card kind="v" id={id} className="mx-auto mt-6 max-w-3xl" />}

      <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-5">
        <AuthorityBadge profile={v.authority_profile} />
        {v.source_edition && <span className="text-xs text-muted">{v.source_edition}</span>}
        {nCites > 0 && <span className="text-xs tabular-nums text-muted">Cited {nf(nCites)}×</span>}
        <Link to={chapterHref} className="inline-flex items-center gap-1.5 text-xs text-faint underline-offset-4 hover:text-accent hover:underline"><ScrollText className="size-3.5" />Read in chapter</Link>
        <SourceLink path={rawPath.verse(id)} />
      </div>

      <div className="mx-auto max-w-3xl"><PrevNext prev={prev} next={next} /></div>
      <p className="mt-3 hidden text-center text-xs text-faint sm:block">
        <kbd className="rounded border border-line px-1">←</kbd> <kbd className="rounded border border-line px-1">→</kbd> previous / next verse · <kbd className="rounded border border-line px-1">f</kbd> focus mode
      </p>

      <VerseHub id={id} />
      <RelatedVerses id={id} className="mt-16" />

      {/* Focus / Recitation: a quiet full-screen sheet over the page */}
      <AnimatePresence>
        {overlay && (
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
                <button type="button" onClick={() => setMode("study")} aria-label="Leave this mode (Esc)" title="Back to study mode (Esc)" className={iconBtn}><X className="size-4" /></button>
              </div>
            </div>
            <motion.div key={`${id}-${mode}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
              className={cn("px-5 pb-24 sm:px-8", mode === "recite" ? "grid min-h-[calc(100dvh-9rem)] place-items-center" : "pt-[6vh]")}>
              <VerseLayers verse={v} id={id} mode={mode} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {share && <ShareCard verse={v} id={id} onClose={() => setShare(false)} />}
    </Page>
  );
}
