/* The layered verse view: script · IAST · living word-for-word · translation · purport. */
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Highlighter, Link2 } from "lucide-react";
import type { RawVerse } from "@/lib/types";
import { Inline, RichText } from "@/components/RichText";
import { to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { highlightElement } from "@/features/highlights/api";
import { Eyebrow, Ornament } from "./bits";
import { isBengali, matchSynonyms, parseSynonyms, tokenizeLines, useCopied, useSkipScript, type ReadMode, type Syn } from "./lib";
import { dropLoneAsterisk } from "./wordforword";

export interface Layers { deva: boolean; iast: boolean; synonyms: boolean; translation: boolean; purport: boolean }
const ALL: Layers = { deva: true, iast: true, synonyms: true, translation: true, purport: true };
const scaled = (rem: number) => `calc(${rem}rem * var(--reading-scale, 1))`;
/** A purport paragraph that is only a markdown heading of a chapter: the next chapter's, carried over by the source's conversion. */
const STRAY_HEADING = /^\s*#{1,6}\s*Chapter\s+\d+\s*$/;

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
  /** a known fault of the verse's source file, one sentence (index/source_notes.json, A6b-08): said quietly under the
   *  translation — or under the purport when the fault is in the purport — outside the text and never in its type */
  sourceNote?: string | null;
}

/** A word the reader can ask about: an entry of the word-for-word list (`i` = its place in the list) or a word of the
 *  verse line (`i` = its running number in the verse). */
interface Spot { on: "list" | "verse"; i: number }
const same = (a: Spot | null | undefined, b: Spot) => !!a && a.on === b.on && a.i === b.i;

/** A term of the word-for-word as the file sets it: what stands between a pair of asterisks in italics, the rest upright
 *  ("*ātman* (*ātmani*)", "*atri* to *nārada*"; the 17 terms the file leaves unmarked stay upright). */
function Term({ text }: { text: string }) {
  return <>{text.split(/\*([^*]+)\*/).map((p, i) => (!p ? null : i % 2 ? <i key={i}>{p}</i> : <Fragment key={i}>{p.replace(/\*/g, "")}</Fragment>))}</>;
}

export function VerseLayers({ verse, id, mode = "study", layers = ALL, anchors, targetPara, compact, className, sourceNote }: Props) {
  const recite = mode === "recite", focus = mode === "focus";
  const show: Layers = recite ? { deva: true, iast: true, synonyms: false, translation: false, purport: false }
    : focus ? { deva: false, iast: true, synonyms: false, translation: true, purport: true } : layers;

  const script = (verse.verse_text_devanagari ?? "").trim();
  const iast = (verse.verse_text_iast || verse.verse_text || "").trim();
  const skipScript = useSkipScript((s) => s.skip) && show.iast && !!iast;      // the reader's choice for screen readers (A9b-34)
  const syns = useMemo(() => parseSynonyms(verse), [verse]);
  const { lines, keys } = useMemo(() => tokenizeLines(iast), [iast]);
  const match = useMemo(() => matchSynonyms(syns, keys), [syns, keys]);
  const live = show.synonyms && syns.length > 0;

  /* ---- living word-for-word ----
     Every entry of the list and every word of the verse line that the list explains answers the pointer, a tap and the
     keyboard alike: resting on it (pointer or focus) opens its card and lights its counterpart — the words of the verse
     for an entry, the entries for a word of the verse; a click, a tap or Enter keeps the card open. Each of the two groups
     is one Tab stop, ← and → walk its words. */
  const [hover, setHover] = useState<Spot | null>(null);
  const [pin, setPin] = useState<{ at: Spot; keys: boolean } | null>(null);     // keys: opened with the keyboard — the focus is inside the card
  const [rove, setRove] = useState({ list: -1, verse: -1 });
  const spot = !live ? null : pin?.keys ? pin.at : hover ?? pin?.at ?? null;
  const els = useMemo(() => ({ list: new Map<number, HTMLElement>(), verse: new Map<number, HTMLElement>() }), []);
  const wrap = useRef<HTMLDivElement | null>(null);
  const card = useRef<HTMLDivElement | null>(null);
  const quiet = useRef(false);                 // focus put back on a word by the page itself: its card does not open again
  const timer = useRef<number | undefined>(undefined);
  const order = useMemo(() => ({
    list: syns.flatMap((s, i) => (s.word ? [i] : [])),
    verse: match.byTok.flatMap((m, i) => (m.length ? [i] : [])),
  }), [syns, match]);
  const stop = {
    list: order.list.includes(rove.list) ? rove.list : order.list[0],
    verse: order.verse.includes(rove.verse) ? rove.verse : order.verse[0],
  };
  const hotToks = useMemo(() => new Set(!spot ? [] : spot.on === "list" ? match.bySyn[spot.i] ?? [] : [spot.i]), [spot, match]);
  const hotSyns = useMemo(() => new Set(!spot ? [] : spot.on === "verse" ? match.byTok[spot.i] ?? [] : [spot.i]), [spot, match]);

  const enter = useCallback((s: Spot) => { window.clearTimeout(timer.current); setHover(s); }, []);
  const stay = useCallback(() => window.clearTimeout(timer.current), []);
  const leave = useCallback(() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setHover(null), 160); }, []);
  const close = useCallback(() => { window.clearTimeout(timer.current); setHover(null); setPin(null); }, []);
  const refocus = useCallback((s: Spot) => { quiet.current = true; els[s.on].get(s.i)?.focus({ preventScroll: true }); quiet.current = false; }, [els]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { setHover(null); setPin(null); setRove({ list: -1, verse: -1 }); }, [id]);
  useEffect(() => {
    if (!spot) return;
    // Esc closes the card whenever it is open — also the one that only follows the pointer or the focus — and nothing else
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (card.current?.contains(document.activeElement)) refocus(spot);
      close();
    };
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t && (card.current?.contains(t) || (wrap.current?.contains(t) && t.closest?.("[data-wfw]")))) return;
      close();
    };
    document.addEventListener("keydown", key, true); document.addEventListener("pointerdown", down, true);
    return () => { document.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", down, true); };
  }, [spot, close, refocus]);

  const tap = (s: Spot, byKeys: boolean) => {
    if (!byKeys && s.on === "verse") {         // the click that ends a selection of the verse text is not a tap on the word
      const sel = window.getSelection(), el = els.verse.get(s.i);
      if (sel && !sel.isCollapsed && el && sel.containsNode(el, true)) { setPin(null); return; }
    }
    setPin((p) => (p && same(p.at, s) && (p.keys || !byKeys) ? null : { at: s, keys: byKeys }));
    setHover(null);
  };
  const walk = (e: ReactKeyboardEvent<HTMLElement>, s: Spot) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();                      // here the arrows walk the words; they do not turn the page
      const o = order[s.on], next = o[o.indexOf(s.i) + (e.key === "ArrowRight" ? 1 : -1)];
      if (next != null) els[s.on].get(next)?.focus();
    } else if (s.on === "verse" && (e.key === "Enter" || e.key === " ")) {      // (an entry of the list is a <button>: the browser makes these keys a click)
      e.preventDefault(); tap(s, true);
    }
  };
  /** What every word that can be asked about has in common. */
  const word = (s: Spot) => ({
    "data-wfw": s.on,
    ref: (el: HTMLElement | null) => { if (el) els[s.on].set(s.i, el); else els[s.on].delete(s.i); },
    tabIndex: stop[s.on] === s.i ? 0 : -1,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": same(pin?.at, s),
    onMouseEnter: (e: { buttons: number }) => { if (!e.buttons) enter(s); },      // not while text is being selected with the mouse
    onMouseLeave: leave,
    onFocus: () => { setRove((r) => (r[s.on] === s.i ? r : { ...r, [s.on]: s.i })); if (!quiet.current) enter(s); },
    onBlur: (e: ReactFocusEvent<HTMLElement>) => {
      leave();
      const next = e.relatedTarget as Element | null;       // the focus goes on to something else on the page: a card that was kept open closes
      if (next && !card.current?.contains(next) && !(wrap.current?.contains(next) && next.closest?.("[data-wfw]"))) setPin(null);
    },
    onKeyDown: (e: ReactKeyboardEvent<HTMLElement>) => walk(e, s),
  });
  /** Tab out of the card: it closes and the reader is back in the text — Shift+Tab on the word, Tab on what follows it. */
  const tabOut = (e: ReactKeyboardEvent<HTMLElement>, back: boolean) => {
    if (!spot) return;
    refocus(spot); close();
    if (back) e.preventDefault();              // (forwards the browser now goes on from the word)
  };
  const said = (t: number) => (match.byTok[t] ?? []).map((i) => `${syns[i].word}: ${syns[i].meaning.replace(/\*/g, "")}`).join("; ");

  const { paras, stray } = useMemo(() => {
    const all = verse.purport_paragraphs?.length ? verse.purport_paragraphs
      : verse.purport_full?.trim() ? verse.purport_full.split(/\n{2,}/).map((text, i) => ({ paragraph_id: `p${i + 1}`, paragraph_index: i + 1, text })) : [];
    /* the purports of 17 verses of the Gītā end, in the source file, with the next chapter's heading as a paragraph of
       its own ("## Chapter 11", A12-06): it is not part of the purport — left out, and said under it */
    const last = all.length > 1 ? all[all.length - 1].text : "";
    return STRAY_HEADING.test(last) ? { paras: all.slice(0, -1), stray: last.replace(/^\s*#+\s*/, "").trim() } : { paras: all, stray: null };
  }, [verse]);
  const href = typeof window !== "undefined" ? `${window.location.origin}${to.verse(id)}` : to.verse(id);
  const bengali = isBengali(script);
  // the purport does not change while the reader moves over the words: it is drawn once
  const purport = useMemo(() => (!show.purport || paras.length === 0 ? null : (
    <>
      <section aria-label="Purport" className={cn("measure mx-auto", compact ? "mt-7" : "mt-12")}>
        <Ornament className="mb-6" />
        <Eyebrow className="mb-4 text-center" level={compact ? undefined : 2}>Purport</Eyebrow>
        {paras.map((p, i) => {
          const n = p.paragraph_index || i + 1;
          return anchors
            ? <PurportPara key={n} n={n} text={p.text} href={`${href}#p${n}`} target={targetPara === n} />
            : <RichText key={n} text={p.text} className="text-ink/95" />;
        })}
      </section>
      {stray && <p className="measure mx-auto mt-4 text-xs text-muted"><span className="font-medium">Source file:</span> The source file ends this purport with the heading “{stray}” of the next chapter; it is left out here.</p>}
    </>
  )), [show.purport, paras, stray, anchors, targetPara, href, compact]);

  /* the note on the source file: under the purport when it speaks of the purport alone ("this purport has a scanning
     error"), else under the translation (A6b-08) */
  const noteAt = !sourceNote ? null : /\bpurport\b/i.test(sourceNote) && !/\btranslation\b/i.test(sourceNote) ? "purport" : "translation";
  const noteLine = sourceNote && <p className="measure mx-auto mt-3 text-xs text-muted"><span className="font-medium">Source file:</span> {sourceNote}</p>;

  const anchor = spot ? els[spot.on].get(spot.i) ?? null : null;
  const items = !spot ? [] : spot.on === "list" ? [spot.i] : match.byTok[spot.i] ?? [];
  const hits = spot?.on === "list" ? match.bySyn[spot.i]?.length ?? 0 : -1;

  return (
    <div ref={wrap} className={cn("mx-auto w-full", recite ? "max-w-5xl" : "max-w-3xl", className)}>
      {show.deva && script && (
        <div lang={bengali ? "bn" : "sa"} aria-hidden={skipScript || undefined} className={cn(bengali ? "beng" : "deva", "text-center text-ink", compact ? "mb-5" : "mb-7")}
          style={{ fontSize: recite ? `calc(clamp(1.45rem, 4.6vw, 3.4rem) * var(--reading-scale, 1))` : scaled(compact ? 1.3 : 1.5) }}>
          {script.split("\n").map((l, i) => <div key={i} className="text-balance">{l}</div>)}
        </div>
      )}

      {show.iast && iast && (
        <div lang="sa-Latn" className={cn("text-center font-serif italic text-ink/90", recite ? "leading-[1.7]" : "leading-[1.75]", live && "max-sm:leading-[max(2.75rem,1.75em)]")}
          style={{ fontSize: recite ? `calc(clamp(1.35rem, 3.4vw, 2.5rem) * var(--reading-scale, 1))` : scaled(compact ? 1.15 : 1.3) }}>
          {lines.map((toks, li) => toks.length === 0 ? <div key={li} className="h-[0.9em]" /> : (
            <div key={li} className="text-balance">
              {toks.map((t, ti) => {
                if (t.key == null || !live || !match.byTok[t.i]?.length) return <span key={ti}>{t.text}</span>;
                const s: Spot = { on: "verse", i: t.i };
                return (
                  // on a phone the word answers a finger on the whole height of its line (44 px); the colour stays on the letters
                  <span key={ti} role="button" {...word(s)} aria-description={said(t.i)} onClick={() => tap(s, false)}
                    className="group/w cursor-help rounded-[0.3em] max-sm:py-[max(0px,calc((2.75rem-1.4em)/2))]">
                    <span className={cn("-mx-[0.1em] rounded-[0.3em] px-[0.1em] transition-colors duration-150", hotToks.has(t.i) ? "bg-accent-soft text-accent" : "group-hover/w:bg-accent-soft/60")}>{t.text}</span>
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {live && (
        <section aria-label="Word-for-word" className={compact ? "mt-6" : "mt-9"}>
          <Eyebrow className="mb-2.5 text-center" level={compact ? undefined : 2}>Word for word</Eyebrow>
          {/* on a phone every line is 44 px high and every term at least 44 px wide (R12): a finger hits the word it means */}
          <p role="list" className="text-pretty font-serif leading-[max(2.75rem,1.8em)] text-muted sm:text-center sm:leading-[2]" style={{ fontSize: scaled(1.02) }}>
            {syns.map((s, i) => {
              const at: Spot = { on: "list", i };
              return (
                <span key={i} role="listitem">
                  {s.word && (
                    <>
                      <button type="button" {...word(at)} lang="sa-Latn" onClick={(e) => tap(at, e.detail === 0)} className="rounded-[0.3em] max-sm:-mx-3 max-sm:min-w-11 max-sm:px-3">
                        <span className={cn("rounded-[0.3em] px-[0.15em] text-accent underline decoration-accent/30 decoration-dotted underline-offset-4 transition-colors", hotSyns.has(i) && "bg-accent-soft decoration-transparent")}>
                          <Term text={s.term} />
                        </span>
                      </button>
                      <span className="text-faint">{s.dash}</span>
                    </>
                  )}
                  <Inline text={s.meaning} />
                  {s.end && <span className="text-faint">{s.end}</span>}{i < syns.length - 1 && " "}
                </span>
              );
            })}
          </p>
          {spot && anchor && items.length > 0 && (
            <SynCard anchor={anchor} side={spot.on === "verse" ? "above" : "below"} boxRef={card} items={items.map((i) => syns[i])}
              note={hits < 0 ? null : hits > 0 ? `Highlighted ${hits === 1 ? "once" : `${hits}×`} in the verse` : "Joined by sandhi in the verse"}
              pinned={same(pin?.at, spot)} keys={!!pin?.keys && same(pin.at, spot)} onEnter={stay} onLeave={leave} onTabOut={tabOut} />
          )}
        </section>
      )}

      {show.translation && verse.translation && (
        <section aria-label="Translation" className={cn("measure mx-auto", recite ? "hidden" : compact ? "mt-6" : "mt-10")}>
          {!focus && <><Ornament className="mb-6" /><Eyebrow className="mb-2.5 text-center" level={compact ? undefined : 2}>Translation</Eyebrow></>}
          <p className="text-pretty font-serif font-semibold leading-[1.6] text-ink" style={{ fontSize: scaled(compact ? 1.2 : 1.32) }}><Inline text={dropLoneAsterisk(verse.translation)} /></p>
        </section>
      )}
      {noteAt === "translation" && show.translation && verse.translation && !recite && noteLine}

      {purport}
      {noteAt === "purport" && purport && noteLine}
    </div>
  );
}

function PurportPara({ n, text, href, target }: { n: number; text: string; href: string; target: boolean }) {
  const [copied, copy] = useCopied();
  /* "Highlight paragraph n": the keyboard and screen-reader way to a highlight (A9b-33, highlights' api) — the paragraph's
     own text is kept, with its section and citation, painted at once; the same paragraph again recolours it */
  const box = useRef<HTMLDivElement>(null);
  const [marked, setMarked] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const mark = () => {
    if (!box.current || !highlightElement(box.current)) return;
    setMarked(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMarked(false), 2500);
  };
  return (
    <div ref={box} id={`p${n}`} className={cn("group/para relative scroll-mt-28 rounded-xl transition-colors duration-700", target && "bg-accent-soft/50 px-3 pt-3 -mx-3 ring-1 ring-accent/30")}>
      <RichText text={text} className="text-ink/95" />
      <span className="no-print absolute -left-11 top-1 hidden flex-col items-start gap-1 lg:flex">
        <button type="button" onClick={() => copy(href)} aria-label={`Copy link to paragraph ${n}`} title={`Copy link to paragraph ${n}`}
          className={cn("inline-flex h-7 items-center gap-1 rounded-full px-1.5 text-xs tabular-nums text-faint transition-opacity hover:text-accent focus-visible:opacity-100",
            copied ? "opacity-100" : "opacity-0 group-hover/para:opacity-100")}>
          {copied ? <Check className="size-3.5 text-accent" /> : <Link2 className="size-3.5" />}<span>{n}</span>
        </button>
        <button type="button" onClick={mark} aria-label={`Highlight paragraph ${n}`} title={`Highlight paragraph ${n}`}
          className={cn("inline-flex h-7 items-center rounded-full px-1.5 text-faint transition-opacity hover:text-accent focus-visible:opacity-100",
            marked ? "opacity-100" : "opacity-0 group-hover/para:opacity-100")}>
          {marked ? <Check className="size-3.5 text-accent" /> : <Highlighter className="size-3.5" />}
        </button>
      </span>
      <span className="no-print -mt-3 mb-4 flex w-fit items-center gap-6 text-xs tabular-nums text-faint lg:hidden">
        <button type="button" onClick={() => copy(href)} aria-label={`Copy link to paragraph ${n}`}
          className="relative flex items-center gap-1 after:absolute after:-inset-x-3 after:-inset-y-3.5 hover:text-accent">
          {copied ? <Check className="size-3 text-accent" /> : <Link2 className="size-3" />}{copied ? "Link copied" : `¶ ${n}`}
        </button>
        <button type="button" onClick={mark} aria-label={`Highlight paragraph ${n}`}
          className="relative flex items-center gap-1 after:absolute after:-inset-x-3 after:-inset-y-3.5 hover:text-accent">
          {marked ? <Check className="size-3 text-accent" /> : <Highlighter className="size-3" />}{marked ? "Highlighted" : "Highlight"}
        </button>
      </span>
      <span role="status" className="sr-only">{marked ? `Paragraph ${n} highlighted — see Highlights & notes` : ""}</span>
    </div>
  );
}

const GAP = 6;
/** The card of a word: its meaning — for a word of the verse that sandhi has joined out of several, each of them — and
 *  the way to the dictionary. It opens while the pointer or the keyboard focus rests on the word; the pointer can move
 *  onto it (a strip without colour bridges the gap), Esc closes it. A click, a tap or Enter keeps it open: after Enter
 *  the focus is on its first link, and Tab leaves it for the text again. It stands above a word of the verse and below
 *  an entry of the list, so that it never covers the line its counterpart is lit in — unless there is no room there. */
function SynCard({ anchor, side, items, note, pinned, keys, boxRef, onEnter, onLeave, onTabOut }: {
  anchor: HTMLElement; side: "above" | "below"; items: Syn[]; note: string | null; pinned: boolean; keys: boolean;
  boxRef: RefObject<HTMLDivElement | null>; onEnter: () => void; onLeave: () => void; onTabOut: (e: ReactKeyboardEvent<HTMLElement>, back: boolean) => void;
}) {
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const first = useRef<HTMLAnchorElement>(null);
  const n = items.length;
  useLayoutEffect(() => {
    const place = () => {
      const box = boxRef.current;
      if (!box) return;
      const r = anchor.getBoundingClientRect();
      const vw = document.documentElement.clientWidth, w = box.offsetWidth, h = box.offsetHeight;
      const top = 60, bottom = window.innerHeight - (bar.current?.offsetHeight ?? 0) - 6;      // between the page header and, on a phone, the tab bar
      const fitsAbove = r.top - GAP - h >= top, fitsBelow = r.bottom + GAP + h <= bottom;
      const above = side === "above" ? fitsAbove || !fitsBelow : !fitsBelow && fitsAbove;
      const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
      setPos({ left, top: above ? r.top - GAP - h : r.bottom + GAP, above });
    };
    place();
    window.addEventListener("scroll", place, { passive: true, capture: true });
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, { capture: true }); window.removeEventListener("resize", place); };
  }, [anchor, side, n, note, boxRef]);
  const placed = !!pos;
  useEffect(() => { if (keys && placed) first.current?.focus({ preventScroll: true }); }, [keys, placed, anchor]);
  return createPortal(
    <div ref={boxRef} role={keys ? "dialog" : "tooltip"} aria-label={keys ? `Word for word: ${items.map((s) => s.word).join(", ")}` : undefined}
      onMouseEnter={onEnter} onMouseLeave={onLeave}
      onKeyDown={(e) => {
        if (e.key !== "Tab") return;
        const links = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("a[href]")), at = links.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey ? at <= 0 : at === links.length - 1) onTabOut(e, e.shiftKey);
      }}
      // measured before it is shown; transparent, not `visibility: hidden` — that is inherited, and with "reduce motion"
      // (every change then runs as a transition of 0.01 ms) it would reach the link a few frames late: too late to focus it
      style={{ position: "fixed", left: pos?.left ?? 0, top: pos?.top ?? 0, opacity: pos ? undefined : 0 }}
      className={cn("popover z-[80] w-[min(20rem,calc(100vw-1rem))] rounded-2xl px-4 py-3.5 text-left before:absolute before:inset-x-0 before:h-2",
        pos?.above ? "before:top-full" : "before:bottom-full", pinned && "border-accent/50")}>
      <span ref={bar} aria-hidden className="pointer-events-none absolute left-0 top-0 h-[var(--tabbar-h,0px)] w-0" />
      {items.map((s, k) => (
        <div key={k} className={cn("flex items-start justify-between gap-3", k > 0 && "mt-3 border-t border-line pt-3")}>
          <div className="min-w-0">
            <div lang="sa-Latn" className="font-serif text-xl leading-tight text-accent"><Term text={s.term} /></div>
            <div className="mt-1.5 font-serif text-base leading-snug text-ink"><Inline text={s.meaning} /></div>
          </div>
          <Link ref={k === 0 ? first : undefined} to={to.word(s.word)} tabIndex={keys ? 0 : -1} aria-label={`Dictionary: ${s.word}`}
            className="-mr-1.5 -mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-sm font-medium text-accent hover:underline max-sm:-mr-2.5 max-sm:-mt-2.5 max-sm:min-h-11 max-sm:px-2.5">
            Dictionary<ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        </div>
      ))}
      {note && <div className="mt-3 border-t border-line pt-2.5 text-xs text-faint">{note}</div>}
    </div>,
    document.body,
  );
}
