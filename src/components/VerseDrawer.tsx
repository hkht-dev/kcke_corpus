/** Global side drawer showing a verse (useUi().drawerVerse). Owned by the reader feature. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookOpen, SearchX, X } from "lucide-react";
import { useChapterTitle, useCiteCounts, useVerseChapter, useVerseToc } from "@/lib/data";
import { BOOK_TITLES, divisionKey, divisionLabel, to, verseBook } from "@/lib/refs";
import { usePrefs, useUi } from "@/lib/store";
import { Loading, nf, useModal } from "@/components/ui";
import { Inline, RichText } from "@/components/RichText";
import { cn } from "@/lib/cn";
import { canonicalId, fullLabel, isBengali, parseId, shortLabel, useResolvedVerse, VerseNotFound } from "@/features/reader/lib";
import { scriptOfBook, useReadingFonts } from "@/features/reader/skeleton";

export function VerseDrawer() {
  const id = useUi((s) => s.drawerVerse);
  const close = useUi((s) => s.closeVerse);
  const openVerse = useUi((s) => s.openVerse);
  const loc = useLocation();
  const [trail, setTrail] = useState<string[]>([]);
  const last = useRef<string | null>(null);
  const popping = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  // following a reference inside the drawer keeps a trail, so "back" returns to the verse you came from; a panel opened
  // afresh starts a new one (the old one stays drawn while the panel slides out)
  useEffect(() => {
    const prev = last.current;
    last.current = id;
    if (!id) return;
    if (!prev) setTrail([]);
    else if (prev !== id && !popping.current) setTrail((t) => [...t, prev]);
    popping.current = false;
  }, [id]);
  // the panel slides in and out with CSS, as the frame's Sheet does (@/components/ui): its way in is `starting:` (i.e.
  // @starting-style), and when it closes the last verse stays drawn for the length of its way out (data-state="closed"),
  // inert. No animation library in the frame (finding A9c-09); the site-wide reduced-motion rule (index.css) makes both
  // instant.
  const [lastId, setLastId] = useState(id);
  const [present, setPresent] = useState(!!id);   // true from the first open until the way out has run
  useEffect(() => {
    if (id) { setLastId(id); setPresent(true); return; }
    const timer = window.setTimeout(() => setPresent(false), 320);
    return () => window.clearTimeout(timer);
  }, [id]);
  const shown = id ?? (present ? lastId : null);
  // navigating anywhere closes it
  useEffect(() => { close(); }, [loc.pathname, close]);
  // a modal like every other overlay of the site (useModal, @/components/ui): focus moves in and stays in it — Tab and
  // Shift+Tab go round the panel's own controls —, the page behind is inert and does not scroll, Esc closes, Back
  // closes on a phone, and focus returns to the reference that opened it (finding A9b-01). Drawn into <body> so that
  // the page beside it can be made inert.
  useModal(!!id, close, panel);

  const back = () => {
    const prev = trail[trail.length - 1];
    if (!prev) return;
    popping.current = true;
    setTrail((t) => t.slice(0, -1));
    openVerse(prev);
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      {shown && (
        <div data-state={id ? "open" : "closed"} inert={!id} className="group/vd fixed inset-0 z-[60] data-[state=closed]:pointer-events-none">
          <div onClick={close} aria-hidden
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity duration-200 starting:opacity-0 group-data-[state=closed]/vd:opacity-0" />
          <aside ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Verse ${shortLabel(shown)}`}
            className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-surface shadow-2xl outline-none transition-[translate] duration-[320ms] ease-[var(--ease)] starting:translate-x-full group-data-[state=closed]/vd:translate-x-full sm:w-[30rem] sm:max-w-[92vw]">
            <DrawerBody key={shown} id={shown} canBack={trail.length > 0} onBack={back} onClose={close} />
          </aside>
        </div>
      )}
    </>,
    document.body,
  );
}

function DrawerBody({ id, canBack, onBack, onClose }: { id: string; canBack: boolean; onBack: () => void; onClose: () => void }) {
  const q = useResolvedVerse(id);
  const cites = useCiteCounts();
  const showScript = usePrefs((s) => s.layers.deva);
  const readingScale = usePrefs((s) => s.readingScale);
  const r = q.data;
  const rid = r?.id ?? id;
  const v = r?.verse;
  const book = verseBook(rid);
  const key = divisionKey(rid);
  const label = r ? fullLabel(rid, v) : shortLabel(id);
  const n = cites.data?.[rid] ?? 0;
  const chapterTitle = useChapterTitle(key, v?.chapter_title);   // the index's, where the file carries another chapter's title
  const paras = v?.purport_paragraphs?.length ? v.purport_paragraphs.map((p) => p.text) : v?.purport_full?.trim() ? v.purport_full.split(/\n{2,}/) : [];
  const lead = paras.slice(0, paras[0] && paras[0].length < 500 ? 2 : 1);
  const script = (v?.verse_text_devanagari ?? "").trim();
  const missKey = q.error instanceof VerseNotFound ? q.error.chapterKey : null;
  // opened from a talk or from another book, the panel may need a face the page did not: it waits for it, so the verse is
  // drawn once instead of re-wrapping under the reader's eyes when the face arrives
  const fontsReady = useReadingFonts(showScript ? scriptOfBook(book) : false);
  const icon = "grid size-9 shrink-0 place-items-center rounded-full border border-line bg-bg text-muted transition-colors hover:border-accent/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent max-sm:size-11";

  return (
    <>
      <header className="flex items-start gap-3 border-b border-line px-5 pb-4 pt-5">
        {canBack && <button type="button" onClick={onBack} aria-label="Back to the previous verse" className={icon}><ArrowLeft className="size-4" /></button>}
        <div className="min-w-0 flex-1">
          <div className="eyebrow">{BOOK_TITLES[book] ?? book}</div>
          <h2 className="h-section mt-0.5">{label}</h2>
          {chapterTitle ? <div className="mt-0.5 truncate text-sm text-muted">{chapterTitle}</div> : null}
        </div>
        <button type="button" onClick={onClose} aria-label="Close verse panel" className={icon}><X className="size-4" /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 scrollbar-thin">
        {q.isLoading || !fontsReady ? <Loading label="Opening the verse…" /> : !v ? (
          <NotFound id={id} chapterKey={missKey} onClose={onClose} />
        ) : (
          <div className="transition-[opacity,translate] duration-[250ms] ease-[var(--ease)] starting:translate-y-1.5 starting:opacity-0">
            {r && r.via === "range" && <p className="mb-5 rounded-xl bg-accent-soft/60 px-3 py-2 text-center text-xs text-muted">{shortLabel(id)} is translated together with its neighbours as <span className="text-ink">{label}</span>.</p>}
            {/* the verse, its translation and the purport follow the reader's reading size (Display menu → --reading-scale),
                as on the reading pages; the purport's lead stays a little smaller than the page's purport (92 % of it) */}
            {showScript && script && (
              <div lang={isBengali(script) ? "bn" : "sa"} className={cn(isBengali(script) ? "beng" : "deva", "mb-5 text-center text-[length:calc(1.2rem*var(--reading-scale,1))] text-ink")}>
                {script.split("\n").map((l, i) => <div key={i}>{l}</div>)}
              </div>
            )}
            <div lang="sa-Latn" className="whitespace-pre-line text-center font-serif text-[length:calc(1.08rem*var(--reading-scale,1))] italic leading-[1.75] text-ink/90">{(v.verse_text_iast || v.verse_text || "").trim()}</div>
            <div aria-hidden className="mx-auto my-6 h-px w-16 bg-accent/50" />
            <p className="text-pretty font-serif text-[length:calc(1.15rem*var(--reading-scale,1))] font-semibold leading-[1.6] text-ink"><Inline text={v.translation} /></p>
            {lead.length > 0 && (
              <section className="mt-7">
                <div className="label mb-3">Purport</div>
                <div style={{ ["--reading-scale" as string]: readingScale * 0.92 }}>{lead.map((t, i) => <RichText key={i} text={t} className="text-ink/90" />)}</div>
                {paras.length > lead.length && (
                  <Link onClick={onClose} to={`${to.verse(rid)}#p${lead.length + 1}`} className="inline-flex items-center gap-1 text-sm text-accent hover:underline">Continue the purport · {paras.length - lead.length} more {paras.length - lead.length === 1 ? "paragraph" : "paragraphs"}<ArrowRight className="size-3.5" /></Link>
                )}
              </section>
            )}
          </div>
        )}
      </div>

      {v && fontsReady && (
        <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-surface px-5 py-3.5">
          <Link onClick={onClose} to={to.verse(rid)} className="btn btn-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Open full verse<ArrowRight className="size-4" /></Link>
          <Link onClick={onClose} to={`${to.chapter(key)}#v-${rid}`} className="btn"><BookOpen className="size-4" />In chapter</Link>
          <span className="ml-auto text-right text-xs leading-tight text-muted">{n > 0 ? <>Cited <span className="font-semibold tabular-nums text-ink">{nf(n)}×</span><br />across the corpus</> : cites.data ? "Not cited elsewhere" : null}</span>
        </footer>
      )}
    </>
  );
}

const LILA_ORDER = ["ADI", "MADHYA", "ANTYA"];
/** Where a division stands in its book, for comparing: Śrīmad-Bhāgavatam [canto, chapter], Caitanya-caritāmṛta
 *  [līlā, chapter], Bhagavad-gītā [chapter]. */
function placeOf(key: string): number[] {
  const p = key.split("_");
  if (p[0] === "CC") return [LILA_ORDER.indexOf(p[1]), parseInt(p[2], 10)];
  return p.slice(1).map((x) => parseInt(x, 10));
}
const after = (a: number[], b: number[]) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };

/** Why a reference opens no verse, said in the reader's terms (finding A1a-10). Three cases:
 *   · the part of the book is not in the library — its Śrīmad-Bhāgavatam ends with Canto 10, Chapter 13, and purports
 *     cite the later chapters and cantos often (the review counted 465 such references): said so, with where it ends;
 *   · the chapter is there but has no verse of that number: said so, with its last verse, and the chapter offered;
 *   · the number names no chapter of the book, or no book of the library: said so.
 *  The resolver (useResolvedVerse) has already read the book's contents and the chapter's list, so both come from the
 *  cache. The old text spoke of "the transcript" also where the reference stood in a purport. */
function NotFound({ id, chapterKey, onClose }: { id: string; chapterKey: string | null; onClose: () => void }) {
  const stem = canonicalId(id), book = verseBook(stem), name = BOOK_TITLES[book];
  const key = chapterKey ?? divisionKey(stem);
  const toc = useVerseToc(name && !chapterKey ? book : undefined);
  const ch = useVerseChapter(chapterKey ?? undefined);
  const lastDiv = toc.data?.groups.at(-1)?.divisions.at(-1);
  const lastVerse = ch.data?.verses.at(-1);
  const p = parseId(stem);
  let title = `${shortLabel(id)} was not found`;
  let why: string;
  if (!name || !p) why = "The reference does not name a verse of the five books in the library.";
  else if (chapterKey) {
    const where = chapterKey === book ? name : `${divisionLabel(chapterKey)} of ${name}`;     // Īśopaniṣad and Nectar of Instruction are one division
    why = lastVerse
      ? `${where} ends with Text ${lastVerse.label}: the number in the reference does not match the edition in the library.`
      : `${where} has no verse of this number in the library.`;
  } else if (book === "SB" && lastDiv && after(placeOf(key), placeOf(lastDiv.key))) {
    const [canto] = placeOf(key), [lastCanto] = placeOf(lastDiv.key);
    title = `${canto > lastCanto ? `Canto ${canto}` : divisionLabel(key).replace(" · ", ", ")} is not in the library`;
    why = `The library's ${name} ends with ${divisionLabel(lastDiv.key).replace(" · ", ", ")}${lastDiv.title ? ` (“${lastDiv.title}”)` : ""}. ${shortLabel(id)} comes after it.`;
  } else why = `${name} in the library has no ${divisionLabel(key)}: the number in the reference does not match the edition in the library.`;
  return (
    <div className="py-10 text-center" data-not-found={chapterKey ? "verse" : name ? "chapter" : "book"}>
      <SearchX aria-hidden className="mx-auto size-9 text-faint" />
      <p className="mt-4 font-display text-xl text-ink">{title}</p>
      <p className="mx-auto mt-2 max-w-xs text-sm text-muted">{why}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {chapterKey && <Link onClick={onClose} to={to.chapter(chapterKey)} className="btn btn-primary"><BookOpen className="size-4" />Open {divisionLabel(chapterKey)}</Link>}
        <Link onClick={onClose} to={name ? to.book(book) : to.library()} className="btn">Browse {name ?? "the scriptures"}</Link>
      </div>
    </div>
  );
}
