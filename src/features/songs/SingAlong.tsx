/* Sing-along: the lyric in large print over the whole window. One stanza is the current one; it is moved by keys, by
   a tap, or by the page itself at a steady pace the singer sets. The screen is kept awake where the browser allows.
   Nothing here adds to the text: the refrain shown again after a stanza (on request) is marked as a repetition. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { ChevronDown, ChevronUp, Languages, Minus, Play, Plus, Rabbit, Repeat, Square, Turtle, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { SING_SCALE, SING_TEMPO, lyricLinkOf, trLinkOf, useSongPrefs, type SongCanon, type Stanza, type VerseAuthority } from "./lib";
import { Lotus } from "./parts";
import { SingStanza, type SingRefrain } from "./stanza";
import { songLang } from "./lang";

interface WakeLockLike { release: () => Promise<void> }
type WakeLockNavigator = Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockLike> } };

/** A stanza is the current one from the moment its head reaches this share of the window's height. */
const READ_LINE = 0.28;
/** Tempo 1 … 9 in lyric lines a minute: a line of a bhajan, sung and answered, takes between four and thirty seconds. */
const LINES_A_MINUTE = [2, 3, 4, 5, 6, 8, 10, 12, 15];
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** What the "repeat" setting shows again after every stanza: the lines the file itself marks as a refrain; where it
 *  marks none, the first stanza — the singer's choice, as many of these songs are sung, and named as what it is. */
function refrainOf(stanzas: Stanza[]): SingRefrain | null {
  for (const s of stanzas) {
    const marked = s.lyric.filter((l) => l.kind === "refrain");
    if (marked.length) return { lines: marked, of: s.n, marked: true };
  }
  const first = stanzas[0];
  const lines = first?.lyric.filter((l) => l.kind === "line") ?? [];
  return lines.length && stanzas.length > 1 ? { lines, of: first.n, marked: false } : null;
}

export function SingAlong({ title, author, stanzas, canon, authority, sourceUrl, onClose }: {
  title: string; author: string | null; stanzas: Stanza[]; canon: SongCanon | undefined; authority: VerseAuthority | undefined; sourceUrl: string | null; onClose: () => void;
}) {
  const { singScale, setSingScale, singTempo, setSingTempo, singEnglish, setSingEnglish, singRepeat, setSingRepeat } = useSongPrefs();
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const refrain = useMemo(() => refrainOf(stanzas), [stanzas]);
  const lang = useMemo(() => songLang(stanzas), [stanzas]);
  const hasEnglish = useMemo(() => stanzas.some((s) => s.translation.length > 0 || s.extended.length > 0 || !!trLinkOf(s)), [stanzas]);
  const anyVerseLyric = useMemo(() => stanzas.some((s) => !!lyricLinkOf(s)), [stanzas]);

  const stanzaEls = () => Array.from(box.current?.querySelectorAll<HTMLElement>("[data-sing-stanza]") ?? []);
  const go = useCallback((i: number, smooth = true) => {
    const el = box.current; const els = stanzaEls();
    if (!el || !els.length) return;
    const n = Math.max(0, Math.min(els.length - 1, i));
    setCur(n);
    const top = els[n].getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - el.clientHeight * READ_LINE;
    el.scrollTo({ top: Math.max(0, top), behavior: smooth && !reduce ? "smooth" : "auto" });
  }, [reduce]);

  // what the keys and the buttons act on, always the latest
  const live = useRef({ cur, playing, singScale, singTempo, singEnglish, singRepeat, onClose, go, reduce, hasEnglish, refrain });
  live.current = { cur, playing, singScale, singTempo, singEnglish, singRepeat, onClose, go, reduce, hasEnglish, refrain };

  // the current stanza follows the page when the reader moves it by hand, or when it moves by itself
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const els = stanzaEls();
        const line = el.getBoundingClientRect().top + el.clientHeight * READ_LINE + 8;
        let n = 0;
        for (let i = 0; i < els.length; i++) { if (els[i].getBoundingClientRect().top <= line) n = i; else break; }
        setCur((c) => (c === n ? c : n));
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  // the steady scroll: so many lyric lines a minute, whatever the text size
  useEffect(() => {
    const el = box.current;
    if (!playing || !el) return;
    const size = parseFloat(getComputedStyle(el.children[1] ?? el).fontSize) || 28;
    const speed = (LINES_A_MINUTE[singTempo - 1] ?? 5) * size * 1.55 / 60;       // px a second
    let raf = 0; let last = performance.now(); let pos = el.scrollTop;
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (Math.abs(el.scrollTop - pos) > 2) pos = el.scrollTop;               // moved by hand or by a key: go on from there
      pos += speed * dt;
      el.scrollTop = pos;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) { setPlaying(false); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, singTempo, singScale]);

  // keys, focus, the page behind, the screen
  useEffect(() => {
    const el = box.current;
    const onKey = (e: KeyboardEvent) => {
      const v = live.current;
      if (e.key === "Escape") { e.preventDefault(); v.onClose(); return; }
      if (e.key === "Tab" && el) {
        const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => x.getClientRects().length > 0);
        if (!items.length) return;
        const first = items[0], end = items[items.length - 1], at = document.activeElement;
        if (e.shiftKey && (at === first || !el.contains(at))) { e.preventDefault(); end.focus(); }
        else if (!e.shiftKey && (at === end || !el.contains(at))) { e.preventDefault(); first.focus(); }
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const onControl = e.target instanceof Element && !!e.target.closest("button, a[href], [role='button']");
      if (e.key === " " && onControl) return;                                  // on a control, Space presses the control
      let done = true;
      switch (e.key) {
        case " ": case "ArrowDown": case "ArrowRight": case "j": case "J": v.go(v.cur + 1, !v.playing); break;
        case "ArrowUp": case "ArrowLeft": case "k": case "K": v.go(v.cur - 1, !v.playing); break;
        case "s": case "S": if (!v.reduce) setPlaying((p) => !p); break;
        case "[": setSingTempo(v.singTempo - 1); break;
        case "]": setSingTempo(v.singTempo + 1); break;
        case "+": case "=": setSingScale(v.singScale + SING_SCALE.step); break;
        case "-": case "_": setSingScale(v.singScale - SING_SCALE.step); break;
        case "t": case "T": if (v.hasEnglish) setSingEnglish(!v.singEnglish); break;
        case "r": case "R": if (v.refrain) setSingRepeat(!v.singRepeat); break;
        default: done = false;
      }
      if (done) e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el?.focus({ preventScroll: true });
    let lock: WakeLockLike | null = null; let gone = false;
    const awake = () => {
      if (gone || document.visibilityState !== "visible") return;
      (navigator as WakeLockNavigator).wakeLock?.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => undefined);
    };
    awake();
    document.addEventListener("visibilitychange", awake);       // the browser lets go of the screen when the tab is hidden
    return () => {
      gone = true;
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", awake);
      document.body.style.overflow = overflow;
      void lock?.release().catch(() => undefined);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [setSingEnglish, setSingRepeat, setSingScale, setSingTempo]);

  const icon = "btn btn-icon";
  const toggle = (on: boolean) => cn("tab max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center max-sm:px-2", on && "is-active");
  const atMin = singScale <= SING_SCALE.min + 1e-6, atMax = singScale >= SING_SCALE.max - 1e-6;
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={`Sing along: ${title}`} tabIndex={-1} className="fixed inset-0 z-[80] overflow-y-auto overflow-x-hidden bg-bg text-ink outline-none">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-bg/95 px-3 py-2 backdrop-blur sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-lg font-semibold">{title}</div>
          {author && <div className="truncate text-xs text-muted">{author}</div>}
        </div>
        <button type="button" onClick={() => setSingScale(singScale - SING_SCALE.step)} disabled={atMin} aria-label="Smaller text" title="Smaller text (−)" className={icon}><Minus aria-hidden className="size-4" /></button>
        <button type="button" onClick={() => setSingScale(singScale + SING_SCALE.step)} disabled={atMax} aria-label="Larger text" title="Larger text (+)" className={icon}><Plus aria-hidden className="size-4" /></button>
        <button type="button" onClick={onClose} aria-label="Close the sing-along view" title="Close (Esc)" className="btn"><X aria-hidden className="size-4" /> Close</button>
      </div>

      <div className="mx-auto max-w-5xl px-3 pb-[72vh] pt-8 text-center sm:px-8" style={{ fontSize: `calc(clamp(1.45rem, 4.4vw, 2.75rem) * ${singScale})` }}>
        {stanzas.map((s, i) => (
          <SingStanza key={s.n} s={s} canon={canon} authority={authority} sourceUrl={sourceUrl} english={singEnglish} current={i === cur} onPick={() => go(i, !playing)} lang={lang}
            refrain={singRepeat && refrain && s.n !== refrain.of && s.repeatOf == null && !s.lyric.some((l) => l.kind === "refrain") ? refrain : null} />
        ))}
        <div className="mt-6 flex justify-center text-songs"><Lotus className="h-[1em] w-[1.8em]" /></div>
        {anyVerseLyric && <p className="mx-auto mt-4 max-w-xl font-sans text-[0.8125rem] not-italic leading-normal text-faint">Stanzas that are verses of scripture are shown from the verse pages of this library; the song page names each verse.</p>}
        <p className="mx-auto mt-6 max-w-xl font-sans text-[0.8125rem] not-italic leading-relaxed text-faint max-sm:hidden">
          Keys: Space or ↓ next stanza · ↑ previous{!reduce && <> · S start or stop the steady scroll · [ and ] slower, faster</>} · + and − text size{hasEnglish && <> · T the English</>}{refrain && <> · R {refrain.marked ? "the refrain" : `stanza ${refrain.of}`} after every stanza</>} · Esc close
        </p>
      </div>

      <div className="sticky bottom-0 z-10 flex items-center justify-center gap-0.5 overflow-x-auto border-t border-line bg-bg/95 px-1 py-2 backdrop-blur sm:gap-2 sm:px-5">
        {!reduce && (<>
          <button type="button" onClick={() => setPlaying(!playing)} aria-pressed={playing} title={playing ? "Stop the steady scroll (S)" : "Let the page move by itself at a steady pace (S)"} className={cn("btn", playing ? "" : "btn-primary", "max-sm:w-11 max-sm:px-0")}>
            {playing ? <Square aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}<span className="max-sm:sr-only">{playing ? "Stop" : "Start"}</span>
          </button>
          <button type="button" onClick={() => setSingTempo(singTempo - 1)} disabled={singTempo <= SING_TEMPO.min} aria-label="Slower" title="Slower ([)" className={icon}><Turtle aria-hidden className="size-4" /></button>
          <span className="w-12 shrink-0 text-center text-xs tabular-nums text-muted max-sm:w-5" aria-live="polite"><span className="max-sm:sr-only">Tempo </span>{singTempo}</span>
          <button type="button" onClick={() => setSingTempo(singTempo + 1)} disabled={singTempo >= SING_TEMPO.max} aria-label="Faster" title="Faster (])" className={icon}><Rabbit aria-hidden className="size-4" /></button>
          <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line max-sm:hidden" />
        </>)}
        <button type="button" onClick={() => go(cur - 1, !playing)} disabled={cur <= 0} aria-label="Previous stanza" title="Previous stanza (↑)" className={icon}><ChevronUp aria-hidden className="size-4" /></button>
        <span className="w-16 shrink-0 text-center text-xs tabular-nums text-muted max-sm:hidden" aria-live="polite">Stanza {stanzas[cur]?.n ?? cur + 1} of {stanzas.length}</span>
        <button type="button" onClick={() => go(cur + 1, !playing)} disabled={cur >= stanzas.length - 1} aria-label="Next stanza" title="Next stanza (Space or ↓)" className={icon}><ChevronDown aria-hidden className="size-4" /></button>
        {(refrain || hasEnglish) && <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-line max-sm:hidden" />}
        {refrain && (
          <button type="button" aria-pressed={singRepeat} onClick={() => setSingRepeat(!singRepeat)} className={toggle(singRepeat)}
            title={`${refrain.marked ? "Show the lines the song marks as its refrain" : `Show stanza ${refrain.of}`} again after every stanza (R)`}>
            <Repeat aria-hidden className="size-4" /><span className="max-sm:sr-only">{refrain.marked ? "Refrain" : `Repeat stanza ${refrain.of}`}</span>
          </button>
        )}
        {hasEnglish && (
          <button type="button" aria-pressed={singEnglish} onClick={() => setSingEnglish(!singEnglish)} className={toggle(singEnglish)} title="Show the English of each stanza in small print, with its label (T)">
            <Languages aria-hidden className="size-4" /><span className="max-sm:sr-only">English</span>
          </button>
        )}
      </div>
    </div>
  );
}
