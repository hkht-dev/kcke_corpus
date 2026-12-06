/* Loading states of the reading pages. Kept free of the reader's other code: the route tables import it eagerly.
   A reading page that is still loading keeps the viewport filled: the site footer never flashes into view under a
   spinner, and what arrives takes the place of what was drawn instead of pushing it away. */
import { useEffect, useState, type ReactNode } from "react";
import { Page } from "@/components/ui";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ the reading faces
   A browser fetches a web font only when text that needs it is first laid out — on a reading page that is the moment the
   verse arrives, so the lines were drawn in a fallback face and jumped when the real one swapped in. Asking for the
   faces as soon as a reading page starts to load lets them arrive together with the text. */
const FACES = {
  serif: ['1em "Source Serif 4 Variable"', "a"],               // running text (basic Latin)
  italic: ['italic 1em "Source Serif 4 Variable"', "a"],       // verse lines in transliteration, word-for-word terms
  // the diacritics of IAST come from their own small cut ("Vani Diacritics Serif", index.css): asking the family itself
  // for "ā" fetched its whole latin-ext file, 85 KB with the italic (design-css, audit A9c-03)
  serifIast: ['1em "Vani Diacritics Serif"', "ā"],
  italicIast: ['italic 1em "Vani Diacritics Serif"', "ā"],
  deva: ['1em "Noto Serif Devanagari"', "क"],                  // Devanāgarī (Bhagavad-gītā, Śrīmad-Bhāgavatam, Īśopaniṣad, Nectar of Instruction)
  beng: ['1em "Noto Serif Bengali"', "ক"],                     // Bengali (Caitanya-caritāmṛta)
} as const;
type Face = keyof typeof FACES;
/** The script a page will show besides Latin: Devanāgarī, Bengali, or none. */
export type ReadingScript = "deva" | "beng" | false;
/** The script of a verse book's original text. */
export const scriptOfBook = (book: string): ReadingScript => (book === "CC" ? "beng" : "deva");
const facesFor = (script: ReadingScript): Face[] => (script ? ["serif", "italic", "serifIast", "italicIast", script] : ["serif", "italic", "serifIast", "italicIast"]);
const fontsApi = () => (typeof document !== "undefined" && document.fonts && typeof document.fonts.load === "function" ? document.fonts : null);
const loaded = (f: Face) => { try { return fontsApi()?.check(FACES[f][0], FACES[f][1]) ?? true; } catch { return true; } };

/** Start fetching the reading faces now (nothing happens for a face that is already in). Never rejects. */
export function warmReadingFonts(script: ReadingScript = false): Promise<unknown> {
  const fonts = fontsApi();
  if (!fonts) return Promise.resolve();
  return Promise.all(facesFor(script).map((f) => fonts.load(FACES[f][0], FACES[f][1]).catch(() => null)));
}
/** True once the reading faces are in — or after `maxWait` ms, because text in a fallback face is better than no text.
 *  A page keeps its placeholder until then, so the text is drawn once, in its final shape. After the first reading
 *  page of a visit the faces are already there and this is true from the first render. The cap is generous (2.5 s):
 *  the faces are asked for when the route starts loading, so they usually arrive with the text; when they come after
 *  the cap, every line re-wraps and the page jumps under the reader (measured: CLS 0.11 on Bg. 2.13 with a 900 ms cap). */
export function useReadingFonts(script: ReadingScript = false, maxWait = 2500): boolean {
  const [ready, setReady] = useState(() => facesFor(script).every(loaded));
  useEffect(() => {
    if (facesFor(script).every(loaded)) { setReady(true); return; }
    let live = true;
    const done = () => { if (live) setReady(true); };
    const t = window.setTimeout(done, maxWait);
    void warmReadingFonts(script).then(done);
    return () => { live = false; window.clearTimeout(t); };
  }, [script, maxWait]);
  return ready;
}

const FILL = "min-h-[calc(100svh-var(--header-h,3.5rem)-4rem)]";
/** For the `<Page>` of a reading page (`className`): the page is never shorter than the window under the site header.
 *  So the site footer stays below the fold in every state of the page — while it loads, when the text is in, and when
 *  the page turns out to be a short one (a verse that does not exist, a chapter that is only a title). A footer that
 *  shows under a short loading state and is pushed away, or jumps up under a short page, is a layout shift (A1a-03). */
export const PAGE_FILL = "min-h-[calc(100svh-var(--header-h,3.5rem))]";
const bar = (w: string, h = "h-3.5") => <span className={cn("skeleton block", h)} style={{ width: w }} />;
/** Grey lines standing in for running text (centred for verse lines). */
export function TextSkeleton({ lines, centered, className }: { lines: number; centered?: boolean; className?: string }) {
  const widths = centered ? ["46%", "58%", "50%", "62%", "44%"] : ["100%", "96%", "99%", "91%", "97%", "74%"];
  return <div aria-hidden className={cn("flex flex-col gap-3", centered && "items-center", className)}>{Array.from({ length: lines }, (_, i) => <span key={i} className="skeleton block h-3.5" style={{ width: widths[i % widths.length] }} />)}</div>;
}
/** The whole page as placeholders — the Suspense fallback of the reader's routes, before the page's own code has arrived.
 *  `reading`: the page will show scripture or prose, so the reading faces are asked for at once. */
export function PageSkeleton({ label = "Loading…", reading }: { label?: string; reading?: boolean }) {
  useEffect(() => { if (reading) void warmReadingFonts(); }, [reading]);
  return (
    <Page>
      <div role="status" aria-live="polite" aria-busy="true" className={FILL}>
        <span className="sr-only">{label}</span>
        <div aria-hidden>
          <div className="mb-3 flex h-5 items-center">{bar("14rem", "h-3")}</div>
          <div className="mb-2 flex h-4 items-center">{bar("9rem", "h-2.5")}</div>
          <div className="mb-8 flex h-9 items-center sm:h-12">{bar("min(22rem, 70%)", "h-7 rounded-xl sm:h-9")}</div>
          <TextSkeleton lines={9} className="mx-auto max-w-3xl" />
        </div>
      </div>
    </Page>
  );
}
/** The body of a page whose header is already drawn: fills the rest of the viewport while the text loads. */
export function BodySkeleton({ label, children, className }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={cn("min-h-[60svh]", className)}>
      <span className="sr-only">{label}</span>
      {children ?? <TextSkeleton lines={12} className="mx-auto max-w-3xl" />}
    </div>
  );
}
