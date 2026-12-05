/** Global side drawer showing a verse (useUi().drawerVerse). Owned by the reader feature. */
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, SearchX, X } from "lucide-react";
import { useCiteCounts } from "@/lib/data";
import { BOOK_TITLES, divisionKey, divisionLabel, to, verseBook, verseLabel } from "@/lib/refs";
import { usePrefs, useUi } from "@/lib/store";
import { Loading, nf } from "@/components/ui";
import { Inline, RichText } from "@/components/RichText";
import { fullLabel, isBengali, useResolvedVerse, VerseNotFound } from "@/features/reader/lib";

export function VerseDrawer() {
  const id = useUi((s) => s.drawerVerse);
  const close = useUi((s) => s.closeVerse);
  const openVerse = useUi((s) => s.openVerse);
  const loc = useLocation();
  const reduce = useReducedMotion();
  const [trail, setTrail] = useState<string[]>([]);
  const last = useRef<string | null>(null);
  const popping = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  // following a reference inside the drawer keeps a trail, so "back" returns to the verse you came from
  useEffect(() => {
    if (!id) { setTrail([]); last.current = null; return; }
    const prev = last.current;
    if (prev && prev !== id && !popping.current) setTrail((t) => [...t, prev]);
    popping.current = false;
    last.current = id;
  }, [id]);
  // navigating anywhere closes it
  useEffect(() => { close(); }, [loc.pathname, close]);
  // Esc, focus and scroll lock while open
  const isOpen = !!id;
  useEffect(() => {
    if (!isOpen) return;
    const before = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
    document.addEventListener("keydown", key);
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    const o = root.style.overflow, pr = document.body.style.paddingRight;
    root.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    const t = window.setTimeout(() => panel.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", key); window.clearTimeout(t);
      root.style.overflow = o; document.body.style.paddingRight = pr;
      before?.focus?.({ preventScroll: true });
    };
  }, [isOpen, close]);

  const back = () => {
    const prev = trail[trail.length - 1];
    if (!prev) return;
    popping.current = true;
    setTrail((t) => t.slice(0, -1));
    openVerse(prev);
  };

  return (
    <AnimatePresence>
      {id && (
        <div key="verse-drawer" className="fixed inset-0 z-[60]">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={close} aria-hidden className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
          <motion.aside ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Verse ${verseLabel(id)}`}
            initial={reduce ? { opacity: 0 } : { x: "100%" }} animate={reduce ? { opacity: 1 } : { x: 0 }} exit={reduce ? { opacity: 0 } : { x: "100%" }}
            transition={{ type: "spring", damping: 34, stiffness: 330, mass: 0.9 }}
            className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-surface shadow-2xl outline-none sm:w-[30rem] sm:max-w-[92vw]">
            <DrawerBody key={id} id={id} canBack={trail.length > 0} onBack={back} onClose={close} />
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function DrawerBody({ id, canBack, onBack, onClose }: { id: string; canBack: boolean; onBack: () => void; onClose: () => void }) {
  const q = useResolvedVerse(id);
  const cites = useCiteCounts();
  const showScript = usePrefs((s) => s.layers.deva);
  const r = q.data;
  const rid = r?.id ?? id;
  const v = r?.verse;
  const book = verseBook(rid);
  const key = divisionKey(rid);
  const label = r ? fullLabel(rid, v) : verseLabel(id);
  const n = cites.data?.[rid] ?? 0;
  const paras = v?.purport_paragraphs?.length ? v.purport_paragraphs.map((p) => p.text) : v?.purport_full?.trim() ? v.purport_full.split(/\n{2,}/) : [];
  const lead = paras.slice(0, paras[0] && paras[0].length < 500 ? 2 : 1);
  const script = (v?.verse_text_devanagari ?? "").trim();
  const missKey = q.error instanceof VerseNotFound ? q.error.chapterKey : null;
  const icon = "grid size-9 shrink-0 place-items-center rounded-full border border-line bg-bg text-muted transition-colors hover:border-accent/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent";

  return (
    <>
      <header className="flex items-start gap-3 border-b border-line px-5 pb-4 pt-5">
        {canBack && <button type="button" onClick={onBack} aria-label="Back to the previous verse" className={icon}><ArrowLeft className="size-4" /></button>}
        <div className="min-w-0 flex-1">
          <div className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-accent">{BOOK_TITLES[book] ?? book}</div>
          <h2 className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-ink">{label}</h2>
          {v?.chapter_title ? <div className="mt-0.5 truncate text-sm text-muted">{String(v.chapter_title)}</div> : null}
        </div>
        <button type="button" onClick={onClose} aria-label="Close verse panel" className={icon}><X className="size-4" /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 scrollbar-thin">
        {q.isLoading ? <Loading label="Opening the verse…" /> : !v ? (
          <div className="py-10 text-center">
            <SearchX className="mx-auto size-9 text-faint" />
            <p className="mt-4 font-display text-xl text-ink">{verseLabel(id)} was not found</p>
            <p className="mx-auto mt-2 max-w-xs text-sm text-muted">The citation does not match a verse in the corpus — the numbering in the transcript may differ from the published edition.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {missKey && <Link onClick={onClose} to={to.chapter(missKey)} className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent-soft px-4 py-2 text-sm text-ink hover:border-accent"><BookOpen className="size-4 text-accent" />Open {divisionLabel(missKey)}</Link>}
              <Link onClick={onClose} to={to.book(book)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm text-muted hover:text-ink">Browse {BOOK_TITLES[book] ?? "the scriptures"}</Link>
            </div>
          </div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            {r && r.via === "range" && <p className="mb-5 rounded-xl bg-accent-soft/60 px-3 py-2 text-center text-xs text-muted">{verseLabel(id)} is translated together with its neighbours as <span className="text-ink">{label}</span>.</p>}
            {showScript && script && (
              <div lang={isBengali(script) ? "bn" : "sa"} className="deva mb-5 text-center text-[1.2rem] text-ink" style={isBengali(script) ? { fontFamily: '"Noto Serif Bengali", "Noto Sans Bengali", var(--font-deva)' } : undefined}>
                {script.split("\n").map((l, i) => <div key={i}>{l}</div>)}
              </div>
            )}
            <div lang="sa-Latn" className="whitespace-pre-line text-center font-serif text-[1.08rem] italic leading-[1.75] text-ink/90">{(v.verse_text_iast || v.verse_text || "").trim()}</div>
            <div aria-hidden className="mx-auto my-6 h-px w-16 bg-accent/50" />
            <p className="text-pretty font-serif text-[1.15rem] font-semibold leading-[1.6] text-ink"><Inline text={v.translation} /></p>
            {lead.length > 0 && (
              <section className="mt-7">
                <div className="mb-3 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-faint">Purport</div>
                <div className="[--reading-scale:0.92]">{lead.map((t, i) => <RichText key={i} text={t} className="text-ink/90" />)}</div>
                {paras.length > lead.length && (
                  <Link onClick={onClose} to={`${to.verse(rid)}#p${lead.length + 1}`} className="inline-flex items-center gap-1 text-sm text-accent hover:underline">Continue the purport · {paras.length - lead.length} more {paras.length - lead.length === 1 ? "paragraph" : "paragraphs"}<ArrowRight className="size-3.5" /></Link>
                )}
              </section>
            )}
          </motion.div>
        )}
      </div>

      {v && (
        <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-surface px-5 py-3.5">
          <Link onClick={onClose} to={to.verse(rid)} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Open full verse<ArrowRight className="size-4" /></Link>
          <Link onClick={onClose} to={`${to.chapter(key)}#v-${rid}`} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-2 text-sm text-muted hover:text-ink"><BookOpen className="size-4" />In chapter</Link>
          <span className="ml-auto text-right text-xs leading-tight text-muted">{n > 0 ? <>Cited <span className="font-semibold tabular-nums text-ink">{nf(n)}×</span><br />across the corpus</> : cites.data ? "Not cited elsewhere" : null}</span>
        </footer>
      )}
    </>
  );
}
