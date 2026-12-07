/* /verse/:id — the full verse page. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, BookOpenText, Check, ChevronDown, Ellipsis, Focus, GalleryVerticalEnd, Image as ImageIcon, Layers as LayersIcon, Quote, ScrollText, X } from "lucide-react";
import { useCiteCounts, useVerse, useVerseChapter } from "@/lib/data";
import type { RawVerse } from "@/lib/types";
import { BOOK_TITLES, divisionKey, divisionLabel, rawPath, to, unwiki, verseBook } from "@/lib/refs";
import { usePrefs, useUi } from "@/lib/store";
import { ErrorState, Page, PageHeader, isNotFound } from "@/components/ui";
import { BookmarkButton } from "@/components/BookmarkButton";
import { cn } from "@/lib/cn";
import { AuthorityBadge, BodySkeleton, btn, CopyButton, iconBtn, MenuButton, menuItem, NavArrow, Ornament, PrevNext, Segmented, SizeControl, SourceLink, TextSkeleton } from "./bits";
import { authorityOf, canonicalId, editionOf, fullLabel, isBengali, isTyping, isVerseStem, longLabel, shortLabel, stemKnown, textLabel, translatorOf, useDocTitle, useReaderMode, useResolvedVerse, useSkipScript, useSourceNote, verseQuery, VerseNotFound, type ReadMode } from "./lib";
import { PAGE_FILL, scriptOfBook, useReadingFonts } from "./skeleton";
import { VerseLayers, type Layers } from "./VerseLayers";
import { CitedFigure, VerseHub } from "./VerseHub";
import { ShareCard } from "./ShareCard";
import { EmbedButton, KnowledgeSlot, RelatedVerses, Stage4Card } from "./Guarded";
import { CloseInMeaning } from "@/features/sem";
import { VerseInSongs } from "@/features/songs/VerseInSongs";
import { isWidgetTarget, trapTab } from "@/features/shell/dom";
import { usePageKeys, type PageKey } from "@/features/shell/pageKeys";

/** The keys the handler below adds, for the "?" list of shortcuts ("On this page"). */
const PAGE_KEYS: PageKey[] = [
  { keys: ["←"], label: "Previous verse" }, { keys: ["→"], label: "Next verse" },
  { keys: ["f"], label: "Focus view on or off" }, { keys: ["Esc"], label: "Back to the study view" },
];

const LAYERS: { k: keyof Layers; label: string }[] = [
  { k: "deva", label: "Script" }, { k: "iast", label: "Transliteration" }, { k: "synonyms", label: "Word-for-word" }, { k: "translation", label: "Translation" }, { k: "purport", label: "Purport" },
];
/* on a phone the three names stand without their icons, and "Recitation" is shortened, so that the toolbar keeps to one row */
const MODES: { value: ReadMode; label: React.ReactNode; title: string }[] = [
  { value: "study", label: <><BookOpenText aria-hidden className="size-3.5 max-sm:hidden" />Study</>, title: "Every layer, with the citation hub" },
  { value: "focus", label: <><Focus aria-hidden className="size-3.5 max-sm:hidden" />Focus</>, title: "Text only, distraction-free (f)" },
  { value: "recite", label: <><GalleryVerticalEnd aria-hidden className="size-3.5 max-sm:hidden" /><span className="sm:hidden">Recite</span><span className="max-sm:hidden">Recitation</span></>, title: "Recitation: script and transliteration, very large" },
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
  /* a verse of one of the five books, written as a file is named (BG_2_13, SB_1_01_001, CC_ADI_01_001, ISO_01) — anything
     else is not asked for at all: "BG" or "SB_1" (an address cut short) is no verse, and never "Bg. NaN.NaN" (A1a-04) */
  const inCorpus = book in BOOK_TITLES && isVerseStem(id);
  const ch = useVerseChapter(inCorpus ? key : undefined);
  const cites = useCiteCounts();
  const layers = usePrefs((s) => s.layers);
  const { mode, setMode } = useReaderMode();
  const [share, setShare] = useState(false);
  const fontsReady = useReadingFonts(scriptOfBook(book));      // the text is drawn once, in its own faces (Devanāgarī, or Bengali for the Caitanya-caritāmṛta)
  const source = useSourceNote(inCorpus ? id : null);           // a known fault of the file (A6b-08): the text waits for the short list, so the note never pushes it down

  /* ---- which file? The chapter index lists every file of the chapter, so a verse that is not a file of its own
     (one of a grouped range, or a mistaken number) is never asked for — nothing is fetched that can fail. ---- */
  const verses = ch.data?.verses;
  const i = verses ? verses.findIndex((s) => s.id === id) : -1;
  const isFile = i >= 0 || stemKnown(qc, id);                    // listed in its chapter, already read, or counted in the citation index
  const q = useVerse(isFile ? id : undefined);
  const inGroup = !isFile && !!verses;
  const group = useResolvedVerse(inGroup ? id : null);
  const v = fontsReady && source.ready ? q.data : undefined;
  const failed = !inCorpus || q.isError || (inGroup && group.isError) || (!isFile && ch.isError);

  /* ---- neighbours from the chapter index (crossing into adjacent chapters at the edges) ---- */
  const prevCh = useVerseChapter(i === 0 && ch.data?.prev ? ch.data.prev : undefined);
  const nextCh = useVerseChapter(verses && i === verses.length - 1 && ch.data?.next ? ch.data.next : undefined);
  const prev = useMemo(() => {
    if (!verses || i < 0) return null;
    const s = i > 0 ? verses[i - 1] : prevCh.data?.verses[prevCh.data.verses.length - 1];
    if (s) return { href: to.verse(s.id), label: textLabel(s), sub: unwiki(s.tr).replace(/\*+/g, ""), vid: s.id };
    return ch.data?.prev ? { href: to.chapter(ch.data.prev), label: divisionLabel(ch.data.prev), sub: "Previous chapter" } : null;
  }, [verses, i, prevCh.data, ch.data?.prev]);
  const next = useMemo(() => {
    if (!verses || i < 0) return null;
    const s = i < verses.length - 1 ? verses[i + 1] : nextCh.data?.verses[0];
    if (s) return { href: to.verse(s.id), label: textLabel(s), sub: unwiki(s.tr).replace(/\*+/g, ""), vid: s.id };
    return ch.data?.next ? { href: to.chapter(ch.data.next), label: divisionLabel(ch.data.next), sub: "Next chapter" } : null;
  }, [verses, i, nextCh.data, ch.data?.next]);

  const prevId = prev && "vid" in prev ? prev.vid : undefined, nextId = next && "vid" in next ? next.vid : undefined;

  /* ---- a recitation run through a chapter (A1a-25): the chapter page's "Recite this chapter" opens its first verse with
     ?mode=recite (the mode is taken, the word dropped from the address); in Recitation the reader may let the verses
     advance by themselves at a slow pace, which stops at the chapter's last verse, on leaving the mode, and by choice. */
  const modeAsked = new URLSearchParams(loc.search).get("mode");
  useEffect(() => {
    if (modeAsked !== "recite" && modeAsked !== "focus" && modeAsked !== "study") return;
    setMode(modeAsked);
    const sp = new URLSearchParams(loc.search); sp.delete("mode");
    navigate({ pathname: loc.pathname, search: sp.toString() ? `?${sp}` : "", hash: loc.hash }, { replace: true, state: loc.state });
  }, [modeAsked]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pace, setPace] = useState(0);                          // seconds a verse stays before the next; 0 = by hand
  const nextInChapter = nextId && divisionKey(nextId) === key ? next!.href : null;
  useEffect(() => {
    if (mode !== "recite" || !pace || !v) return;
    if (!nextInChapter) { setPace(0); return; }                 // the chapter is recited: the run stops at its last verse
    const t = window.setTimeout(() => navigate(nextInChapter), pace * 1000);
    return () => window.clearTimeout(t);
  }, [mode, pace, v, nextInChapter, navigate]);
  useEffect(() => { if (mode !== "recite") setPace(0); }, [mode]);
  useEffect(() => {
    const t = window.setTimeout(() => { for (const n of [nextId, prevId]) if (n) void qc.prefetchQuery(verseQuery(n)); }, 250);
    return () => window.clearTimeout(t);
  }, [qc, prevId, nextId]);

  /* ---- keyboard: ← → verses, f focus, Esc leaves focus/recitation ----
     The listener reads the neighbours from a ref that is updated before the browser paints, so a key pressed in the
     very frame a new verse appears already uses that verse's neighbours (found by the behaviour tests, 23:31). */
  const keys = useRef({ prev, next, mode, share });
  useLayoutEffect(() => { keys.current = { prev, next, mode, share }; });
  usePageKeys(PAGE_KEYS);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const { prev, next, mode, share } = keys.current;
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e) || share) return;
      // the arrows belong to the knowledge panel's tabs or to an open dialog (embed, display settings) — but the reading
      // sheet (focus, recitation) is this page itself: its keys are the page's, after its own controls (defaultPrevented)
      const inSheet = e.target instanceof Element && !!e.target.closest("[data-reading-sheet]");
      if (e.defaultPrevented || (!inSheet && isWidgetTarget(e.target)) || e.target instanceof HTMLSelectElement) return;      // the sheet's pace menu keeps its own keys
      const ui = useUi.getState();
      if (ui.drawerVerse || ui.paletteOpen) return;
      if (e.key === "ArrowLeft" && prev) { e.preventDefault(); navigate(prev.href); }
      else if (e.key === "ArrowRight" && next) { e.preventDefault(); navigate(next.href); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); setMode(mode === "focus" ? "study" : "focus"); }
      else if (e.key === "Escape" && mode !== "study") setMode("study");
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [navigate, setMode]);

  /* ---- #pN paragraph anchors (content arrives after the browser's own hash jump) ---- */
  const targetPara = /^#p\d+$/.test(loc.hash) ? Number(loc.hash.slice(2)) : null;
  useEffect(() => {
    if (!v || targetPara == null) return;
    const t = window.setTimeout(() => document.getElementById(`p${targetPara}`)?.scrollIntoView({ block: "center" }), 60);
    return () => window.clearTimeout(t);
  }, [v, targetPara, id]);

  const overlay = mode !== "study" && !!v;
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!overlay) return;
    const o = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = o; };
  }, [overlay]);
  /* The sheet is a modal view (A9b-03): the focus goes into it (to "Leave this mode"), Tab stays inside it, and when it
     closes the focus is back on the control that opened it (the mode switch; after the key f, where it was before).
     A layer above the sheet — the side panel, the search palette, a word's card — keeps its own Tab order. */
  useEffect(() => {
    if (!overlay) return;
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const raf = requestAnimationFrame(() => {
      const el = sheet.current;
      if (el && !el.contains(document.activeElement)) el.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      const el = sheet.current, a = document.activeElement;
      if (e.key !== "Tab" || !el || (a && a !== document.body && !el.contains(a) && isWidgetTarget(a))) return;
      trapTab(e, el);
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey, true);
      const back = opener && opener.isConnected && !sheet.current?.contains(opener) ? opener
        : document.querySelector<HTMLElement>('[data-reading-modes] [role="radio"][aria-checked="true"]');
      back?.focus({ preventScroll: true });
    };
  }, [overlay]);

  const label = fullLabel(id, v ?? (i >= 0 && verses ? verses[i] : null));      // the chapter index knows a range before the file is in
  useDocTitle(v || i >= 0 ? label : null);
  const citation = useCallback(() => {
    if (!v) return "";
    const text = (v.verse_text_iast || v.verse_text || "").trim();
    const edition = editionOf(v);
    const tr = unwiki(v.translation).replace(/\*+/g, "").trim();
    // a translation that opens or closes with a quotation mark of its own (a speech: 4,058 verses) is not wrapped in a second pair (A1b-17)
    const quoted = /^["“]|["”]$/.test(tr) ? tr : `“${tr}”`;
    return `${text}\n\n${quoted}\n\n— ${longLabel(id, v)}. Translation by ${translatorOf(v)}${edition ? `, ${edition}` : ""}.\n${window.location.origin}${to.verse(id)}`;
  }, [v, id]);

  // one of a grouped range: its text is in the file of the group's first verse
  if (inGroup && group.data && group.data.id !== id) return <Navigate replace to={to.verse(group.data.id) + loc.hash} state={{ asked: id }} />;

  const chapterHref = `${to.chapter(key)}#v-${id}`;
  /* the chapter's title as the index gives it — the verse files of 13 chapters carry another chapter's title, which the
     index puts right (scripts/overrides/chapter_titles.json; "" where no title can be given: the label stands then).
     The file's own title only when the chapter file could not be read. */
  const chapterTitle = ch.data ? ch.data.title : ch.isLoading ? "" : ((v?.chapter_title as string | undefined) ?? "");
  const crumbs = [{ label: "Scriptures", to: to.library() }, { label: BOOK_TITLES[book] ?? book, to: to.book(book) }, ...(key !== book ? [{ label: divisionLabel(key), to: chapterHref }] : []), { label }];

  if (failed) {
    const error = q.error ?? (inGroup ? group.error : ch.error);
    // a request that failed (connection lost, server error) is not a verse that is missing: said so, with "Try again" (A9a-15)
    if (inCorpus && error && !isNotFound(error) && !(error instanceof VerseNotFound)) {
      return <Page className={PAGE_FILL}><PageHeader crumbs={crumbs} title={label} /><ErrorState error={error} title="This verse could not be loaded." /></Page>;
    }
    // as tall as the page that was loading (A1a-03): the footer does not jump up when the short answer replaces it
    return (
      <Page className={PAGE_FILL}>
        <PageHeader crumbs={[{ label: "Scriptures", to: to.library() }, { label: id }]} eyebrow="Not in the corpus" title="Verse not found" lede="This reference does not match a verse file. It may belong to a combined range, or the citation may be imprecise." />
        <div className="flex flex-wrap gap-2">
          {ch.data ? <Link to={to.chapter(key)} className={btn}><BookOpen className="size-4" />Open {divisionLabel(key)}</Link>
            : book in BOOK_TITLES && <Link to={to.book(book)} className={btn}><BookOpen className="size-4" />Open {BOOK_TITLES[book]}</Link>}
          <Link to={to.library()} className={btn}>Browse the scriptures</Link>
        </div>
      </Page>
    );
  }

  /* the header waits for the chapter index (a few kB, asked first): the range of a grouped text ("Bg. 1.16–18"), the
     chapter's title and the neighbours come from it, and a header drawn before it grows under the reader's eyes on a
     phone — the title row, the breadcrumb or the chapter title a line longer, the page pushed down (A1a-03). Until then
     the page is its skeleton alone, as tall as the page (the footer stays below the fold). */
  if (inCorpus && ch.isPending) return <Page className={PAGE_FILL}><VerseSkeleton layers={layers} /></Page>;

  const nCites = cites.data?.[id] ?? (i >= 0 && verses ? verses[i].cites : 0);
  const scriptName = (v ? isBengali(v.verse_text_devanagari ?? "") : book === "CC") ? "Bengali" : "Devanāgarī";
  const asked = (loc.state as { asked?: unknown } | null)?.asked;
  const edition = v ? editionOf(v) : "";
  const pending = ch.isPending;                 // the neighbours are not known yet

  return (
    <Page>
      <PageHeader
        crumbs={crumbs}
        eyebrow={<Link to={chapterHref} className="hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{chapterTitle || (ch.data?.label ?? BOOK_TITLES[book] ?? book)}</Link>}
        title={label}
        actions={<span className="no-print contents">{/* on paper: the text, not the controls (index.css, print) */}
          <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous"} />
          <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next"} />
          <BookmarkButton kind="verse" id={id} title={v ? `${label} — ${unwiki(v.translation).replace(/\*+/g, "").slice(0, 90)}` : label} href={to.verse(id)} />
        </span>}
      />

      <Toolbar id={id} mode={mode} setMode={setMode} scriptName={scriptName} citation={v ? citation : null} onShare={v ? () => setShare(true) : null} />

      {!v ? <VerseSkeleton layers={layers} /> : !overlay && (
        <motion.article key={id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} aria-label={label}>
          {typeof asked === "string" && asked !== id && <Note>{shortLabel(asked)} is translated together with its neighbours as <span className="text-ink">{label}</span>.</Note>}
          <Provenance verse={v} />
          <VerseLayers verse={v} id={id} mode="study" layers={layers} anchors targetPara={targetPara} sourceNote={source.note} />
          {!Object.values(layers).some(Boolean) && <p className="py-10 text-center text-muted">All layers are hidden — switch one on above.</p>}
          {typeof v.invocation_note === "string" && v.invocation_note && <p className="mx-auto mt-8 max-w-3xl text-center text-sm italic text-muted">{v.invocation_note}</p>}
        </motion.article>
      )}

      {v && (
        <>
          {!overlay && <KnowledgeSlot kind="v" id={id} className="no-print mx-auto mt-12 max-w-3xl" />}
          {/* stage 3 → stage 4 status of this verse's file (pipeline feature); renders nothing until that feature exists */}
          {!overlay && <Stage4Card kind="v" id={id} className="mx-auto mt-6 max-w-3xl" />}
          {/* the song stanzas that are this verse (songs package, A10b-05); nothing when no song holds it */}
          {!overlay && <VerseInSongs id={id} className="no-print mx-auto mt-6 max-w-3xl" />}

          <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-5">
            <AuthorityBadge profile={v.authority_profile} />
            {edition && <span className="text-xs text-muted">{edition}</span>}
            {/* the hub's own figures, named as there: places and passages (A1a-12) */}
            <CitedFigure id={id} className="max-sm:inline-flex max-sm:min-h-11 max-sm:items-center" />
            <Link to={chapterHref} className="no-print inline-flex items-center gap-1.5 text-xs text-faint underline-offset-4 hover:text-accent hover:underline max-sm:min-h-11"><ScrollText className="size-3.5" />Read in chapter</Link>
            <SourceLink path={rawPath.verse(id)} className="no-print" />
          </div>

          <PrevNext prev={prev} next={next} pending={pending} className="no-print mx-auto mt-8 max-w-3xl" />
          <p className="no-print mt-3 hidden text-center text-xs text-faint sm:block">
            <kbd className="kbd">←</kbd> <kbd className="kbd">→</kbd> previous / next verse · <kbd className="kbd">f</kbd> focus mode
          </p>

          <VerseHub key={id} id={id} cited={nCites} />
          <RelatedVerses id={id} className="no-print mt-16" />
          {/* passages from other works closest in wording (search by meaning); loads only near the window, hides itself when it has nothing */}
          <CloseInMeaning key={`m-${id}`} kind="verse" id={id} className="no-print mx-auto mt-12 max-w-3xl" />
        </>
      )}

      {/* Focus / Recitation: a quiet full-screen sheet over the page */}
      <AnimatePresence>
        {overlay && v && (
          <motion.div key="sheet" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            ref={sheet} data-reading-sheet role="dialog" aria-modal="true" aria-label={`${label} — ${mode === "focus" ? "focus" : "recitation"} mode`} className="print-sheet fixed inset-0 z-[45] overflow-y-auto bg-bg">
            <div className="no-print sticky top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-2 bg-gradient-to-b from-bg via-bg/90 to-transparent px-3 pb-6 pt-3 sm:px-6">
              <div className="flex items-center gap-2">
                <NavArrow dir="prev" href={prev?.href} label={prev ? `Previous: ${prev.label}` : "Previous"} />
                <NavArrow dir="next" href={next?.href} label={next ? `Next: ${next.label}` : "Next"} />
              </div>
              <div className="min-w-0 text-center">
                <div className="font-display text-lg font-semibold tracking-tight text-ink">{label}</div>
                {chapterTitle && <div className="hidden truncate text-xs text-faint sm:block">{chapterTitle}</div>}
              </div>
              <div className="flex items-center justify-end gap-2">
                {mode === "recite" && (
                  <label className="inline-flex items-center gap-1.5 text-sm text-muted" title="Let the verses of this chapter follow one another by themselves">
                    <span className="max-sm:sr-only">Next verse</span>
                    <select value={pace} onChange={(e) => setPace(Number(e.target.value))} className="h-9 rounded-full border border-line bg-surface px-2.5 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent max-sm:h-11">
                      <option value={0}>by hand (→)</option>
                      <option value={20}>after 20 s</option>
                      <option value={40}>after 40 s</option>
                      <option value={60}>after 1 min</option>
                    </select>
                  </label>
                )}
                <Segmented label="Reading mode" value={mode} onChange={setMode} options={MODES} className="hidden lg:inline-flex" />
                <SizeControl className="hidden sm:inline-flex" />
                <button type="button" data-autofocus onClick={() => setMode("study")} aria-label="Leave this mode (Esc)" title="Back to study mode (Esc)" className={cn(iconBtn, "max-sm:size-11")}><X className="size-4" /></button>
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

/** Reading settings and actions — one row at every width: the reading mode, which layers are shown, and a menu of
 *  things to do with the verse. (Text size is in the site's Display menu.) */
function Toolbar({ id, mode, setMode, scriptName, citation, onShare }: { id: string; mode: ReadMode; setMode: (m: ReadMode) => void; scriptName: string; citation: (() => string) | null; onShare: (() => void) | null }) {
  const layers = usePrefs((s) => s.layers);
  const toggleLayer = usePrefs((s) => s.toggleLayer);
  const shown = LAYERS.filter((l) => layers[l.k]).length;
  const { skip: skipScript, setSkip: setSkipScript } = useSkipScript();
  const row = cn(menuItem, "justify-start border-0 bg-transparent shadow-none hover:border-0");      // a menu row, also when the control brings its own button look
  return (
    <div data-reading-modes className="no-print card mb-8 flex items-center gap-2 p-2 sm:mb-10 sm:gap-3 sm:p-2.5">
      <Segmented label="Reading mode" value={mode} onChange={setMode} options={MODES} />
      <MenuButton label={`Layers shown: ${shown} of ${LAYERS.length}`} title="Choose which layers of the verse are shown" panelClassName="max-sm:-left-24"
        button={<><LayersIcon aria-hidden className="size-4" /><span className="max-sm:sr-only">Layers</span>{shown < LAYERS.length && <span className="text-xs tabular-nums text-faint">{shown}/{LAYERS.length}</span>}<ChevronDown aria-hidden className="size-3.5 text-faint max-sm:hidden" /></>}>
        {LAYERS.map((l) => (
          <button key={l.k} type="button" role="switch" aria-checked={layers[l.k]} onClick={() => toggleLayer(l.k)} className={menuItem}>
            <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded border", layers[l.k] ? "border-accent bg-accent-soft text-accent" : "border-line-strong")}>{layers[l.k] && <Check className="size-3" />}</span>
            {l.k === "deva" ? scriptName : l.label}
          </button>
        ))}
        <button type="button" role="switch" aria-checked={skipScript} onClick={() => setSkipScript(!skipScript)} className={cn(menuItem, "border-t border-line")}
          title="A screen reader then reads the verse once, in transliteration, and not first in the script">
          <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded border", skipScript ? "border-accent bg-accent-soft text-accent" : "border-line-strong")}>{skipScript && <Check className="size-3" />}</span>
          Screen readers: skip the {scriptName} script, read the transliteration
        </button>
        <p className="px-3 pb-1 pt-2 text-xs text-faint">Remembered on this device.</p>
      </MenuButton>
      <MenuButton label="Verse actions: copy, share card, embed" title="Copy with citation, share card, embed" align="end" className="ml-auto" button={<Ellipsis aria-hidden className="size-4" />}>
        {(close) => (
          <>
            <CopyButton text={citation ?? ""} disabled={!citation} label="Copy with citation" done="Copied to the clipboard" icon={<Quote className="size-4 text-muted" />} className={row} />
            <button type="button" disabled={!onShare} onClick={() => { close(); onShare?.(); }} className={menuItem}><ImageIcon aria-hidden className="size-4 text-muted" />Share card</button>
            <EmbedButton kind="verse" id={id} className={cn(row, "h-auto")} />
          </>
        )}
      </MenuButton>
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
