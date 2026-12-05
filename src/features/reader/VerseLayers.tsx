/* The layered verse view: script · IAST · living word-for-word · translation · purport. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Link2 } from "lucide-react";
import type { RawVerse } from "@/lib/types";
import { Inline, RichText } from "@/components/RichText";
import { to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { Eyebrow, Ornament } from "./bits";
import { isBengali, matchSynonyms, parseSynonyms, tokenizeLines, useCopied, type ReadMode, type Syn } from "./lib";

export interface Layers { deva: boolean; iast: boolean; synonyms: boolean; translation: boolean; purport: boolean }
const ALL: Layers = { deva: true, iast: true, synonyms: true, translation: true, purport: true };
const scaled = (rem: number) => `calc(${rem}rem * var(--reading-scale, 1))`;

interface Props {
  verse: RawVerse;
  id: string;
  mode?: ReadMode;
  layers?: Layers;
  /** give purport paragraphs #pN anchors + copy-link buttons (only on the full verse page) */
  anchors?: boolean;
  /** paragraph number to highlight (from the URL hash) */
  targetPara?: number | null;
  compact?: boolean;
  className?: string;
}

export function VerseLayers({ verse, id, mode = "study", layers = ALL, anchors, targetPara, compact, className }: Props) {
  const recite = mode === "recite", focus = mode === "focus";
  const show: Layers = recite ? { deva: true, iast: true, synonyms: false, translation: false, purport: false }
    : focus ? { deva: false, iast: true, synonyms: false, translation: true, purport: true } : layers;

  const script = (verse.verse_text_devanagari ?? "").trim();
  const iast = (verse.verse_text_iast || verse.verse_text || "").trim();
  const syns = useMemo(() => parseSynonyms(verse), [verse]);
  const { lines, keys } = useMemo(() => tokenizeLines(iast), [iast]);
  const match = useMemo(() => matchSynonyms(syns, keys), [syns, keys]);
  const live = show.synonyms && syns.length > 0;

  /* ---- living word-for-word state ---- */
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const [tokHover, setTokHover] = useState<number | null>(null);
  const active = live ? (hover ?? pinned) : null;
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const pop = useRef<HTMLDivElement | null>(null);
  const kbd = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const hot = useMemo(() => new Set(active != null ? match.bySyn[active] ?? [] : []), [active, match]);
  const hotSyn = useMemo(() => new Set(live && tokHover != null ? match.byTok[tokHover] ?? [] : []), [live, tokHover, match]);
  const enter = useCallback((i: number) => { window.clearTimeout(timer.current); setHover(i); }, []);
  const leave = useCallback(() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setHover(null), 160); }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { setHover(null); setPinned(null); setTokHover(null); }, [id]);
  useEffect(() => {
    if (pinned == null) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || btns.current.some((b) => b?.contains(t))) return;
      setPinned(null); setHover(null);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { if (kbd.current) btns.current[pinned]?.focus(); setPinned(null); setHover(null); } };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [pinned]);

  const paras = verse.purport_paragraphs?.length ? verse.purport_paragraphs
    : verse.purport_full?.trim() ? verse.purport_full.split(/\n{2,}/).map((text, i) => ({ paragraph_id: `p${i + 1}`, paragraph_index: i + 1, text })) : [];
  const href = typeof window !== "undefined" ? `${window.location.origin}${to.verse(id)}` : to.verse(id);
  const bengali = isBengali(script);

  return (
    <div className={cn("mx-auto w-full", recite ? "max-w-5xl" : "max-w-3xl", className)}>
      {show.deva && script && (
        <div lang={bengali ? "bn" : "sa"} className={cn(bengali ? "beng" : "deva", "text-center text-ink", compact ? "mb-5" : "mb-7")}
          style={{ fontSize: recite ? `calc(clamp(1.45rem, 4.6vw, 3.4rem) * var(--reading-scale, 1))` : scaled(compact ? 1.3 : 1.5) }}>
          {script.split("\n").map((l, i) => <div key={i} className="text-balance">{l}</div>)}
        </div>
      )}

      {show.iast && iast && (
        <div lang="sa-Latn" className={cn("text-center font-serif italic text-ink/90", recite ? "leading-[1.7]" : "leading-[1.75]")}
          style={{ fontSize: recite ? `calc(clamp(1.35rem, 3.4vw, 2.5rem) * var(--reading-scale, 1))` : scaled(compact ? 1.15 : 1.3) }}>
          {lines.map((toks, li) => toks.length === 0 ? <div key={li} className="h-[0.9em]" /> : (
            <div key={li} className="text-balance">
              {toks.map((t, ti) => t.key == null || !live ? <span key={ti}>{t.text}</span> : (
                <span key={ti} onMouseEnter={() => setTokHover(t.i)} onMouseLeave={() => setTokHover(null)}
                  className={cn("-mx-[0.1em] rounded-[0.3em] px-[0.1em] transition-colors duration-150", hot.has(t.i) ? "bg-accent-soft text-accent" : match.byTok[t.i]?.length ? "cursor-help hover:bg-accent-soft/60" : "")}>
                  {t.text}
                </span>
              ))}
            </div>
          ))}
        </div>
      )}

      {live && (
        <section aria-label="Word-for-word" className={compact ? "mt-6" : "mt-9"}>
          <Eyebrow className="mb-2.5 text-center">Word for word</Eyebrow>
          <p className="text-pretty font-serif leading-[1.8] text-muted sm:text-center sm:leading-[2]" style={{ fontSize: scaled(1.02) }}>
            {syns.map((s, i) => (
              <span key={i} className="inline">
                <button type="button" ref={(el) => { btns.current[i] = el; }} aria-expanded={active === i}
                  onMouseEnter={() => enter(i)} onMouseLeave={leave} onFocus={() => enter(i)} onBlur={leave}
                  onClick={(e) => { kbd.current = e.detail === 0; setPinned((p) => (p === i ? null : i)); setHover(null); }}
                  className={cn("rounded-[0.3em] px-[0.15em] italic text-accent underline decoration-accent/30 decoration-dotted underline-offset-4 transition-colors",
                    (active === i || hotSyn.has(i)) && "bg-accent-soft decoration-transparent")}>
                  {s.word}
                </button>
                <span className="text-faint"> — </span><Inline text={s.meaning} />{i < syns.length - 1 && <span className="text-faint">; </span>}
              </span>
            ))}
          </p>
          {active != null && btns.current[active] && syns[active] && (
            <SynPopover anchor={btns.current[active]!} syn={syns[active]} hits={match.bySyn[active]?.length ?? 0} popRef={pop}
              pinned={pinned === active} focusLink={pinned === active && kbd.current} />
          )}
        </section>
      )}

      {show.translation && verse.translation && (
        <section aria-label="Translation" className={cn("measure mx-auto", recite ? "hidden" : compact ? "mt-6" : "mt-10")}>
          {!focus && <><Ornament className="mb-6" /><Eyebrow className="mb-2.5 text-center">Translation</Eyebrow></>}
          <p className="text-pretty font-serif font-semibold leading-[1.6] text-ink" style={{ fontSize: scaled(compact ? 1.2 : 1.32) }}><Inline text={verse.translation} /></p>
        </section>
      )}

      {show.purport && paras.length > 0 && (
        <section aria-label="Purport" className={cn("measure mx-auto", compact ? "mt-7" : "mt-12")}>
          <Ornament className="mb-6" />
          <Eyebrow className="mb-4 text-center">Purport</Eyebrow>
          {paras.map((p, i) => {
            const n = p.paragraph_index || i + 1;
            return anchors
              ? <PurportPara key={n} n={n} text={p.text} href={`${href}#p${n}`} target={targetPara === n} />
              : <RichText key={n} text={p.text} className="text-ink/95" />;
          })}
        </section>
      )}
    </div>
  );
}

function PurportPara({ n, text, href, target }: { n: number; text: string; href: string; target: boolean }) {
  const [copied, copy] = useCopied();
  return (
    <div id={`p${n}`} className={cn("group/para relative scroll-mt-28 rounded-xl transition-colors duration-700", target && "bg-accent-soft/50 px-3 pt-3 -mx-3 ring-1 ring-accent/30")}>
      <RichText text={text} className="text-ink/95" />
      <button type="button" onClick={() => copy(href)} aria-label={`Copy link to paragraph ${n}`} title={`Copy link to paragraph ${n}`}
        className={cn("no-print absolute -left-11 top-1 hidden h-7 items-center gap-1 rounded-full px-1.5 text-xs tabular-nums text-faint transition-opacity hover:text-accent focus-visible:opacity-100 lg:inline-flex",
          copied ? "opacity-100" : "opacity-0 group-hover/para:opacity-100")}>
        {copied ? <Check className="size-3.5 text-accent" /> : <Link2 className="size-3.5" />}<span>{n}</span>
      </button>
      <button type="button" onClick={() => copy(href)} aria-label={`Copy link to paragraph ${n}`}
        className="no-print relative -mt-3 mb-4 flex w-fit items-center gap-1 text-xs tabular-nums text-faint after:absolute after:-inset-x-3 after:-inset-y-3.5 hover:text-accent lg:hidden">
        {copied ? <Check className="size-3 text-accent" /> : <Link2 className="size-3" />}{copied ? "Link copied" : `¶ ${n}`}
      </button>
    </div>
  );
}

/** Hovering previews a word (the card ignores the pointer so it never blocks the words beneath it); clicking or tapping pins it and enables the dictionary link. */
function SynPopover({ anchor, syn, hits, popRef, pinned, focusLink }: { anchor: HTMLElement; syn: Syn; hits: number; popRef: React.RefObject<HTMLDivElement | null>; pinned: boolean; focusLink: boolean }) {
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean; width: number } | null>(null);
  const link = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const width = Math.min(300, window.innerWidth - 16);
      const left = Math.max(8, Math.min(r.left + r.width / 2 - width / 2, window.innerWidth - width - 8));
      const above = r.bottom + 136 > window.innerHeight && r.top > 190;
      setPos({ left, top: above ? r.top - 8 : r.bottom + 8, above, width });
    };
    place();
    window.addEventListener("scroll", place, { passive: true, capture: true });
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, { capture: true }); window.removeEventListener("resize", place); };
  }, [anchor]);
  const placed = !!pos;
  useEffect(() => { if (focusLink && placed) link.current?.focus({ preventScroll: true }); }, [focusLink, placed]);
  if (!pos) return null;
  return createPortal(
    <div ref={popRef} role="tooltip"
      style={{ position: "fixed", left: pos.left, top: pos.top, width: pos.width, transform: pos.above ? "translateY(-100%)" : undefined }}
      className={cn("z-[80] rounded-2xl border bg-raised p-4 text-left shadow-2xl shadow-black/30", pinned ? "border-accent/50" : "pointer-events-none border-line")}>
      <div className="font-serif text-xl italic leading-tight text-accent">{syn.word}</div>
      <div className="mt-1.5 font-serif text-base leading-snug text-ink"><Inline text={syn.meaning} /></div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-2.5 text-xs">
        <span className="text-faint">{hits > 0 ? `Highlighted ${hits === 1 ? "once" : `${hits}×`} in the verse` : "Joined by sandhi in the verse"}</span>
        {pinned
          ? <Link ref={link} to={to.word(syn.word)} className="inline-flex shrink-0 items-center gap-1 rounded font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Dictionary<ArrowUpRight className="size-3.5" /></Link>
          : <span className="shrink-0 text-faint">Click to pin · dictionary</span>}
      </div>
    </div>,
    document.body,
  );
}
