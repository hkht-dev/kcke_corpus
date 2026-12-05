/**
 * Mounted once in the layout. Three jobs:
 *  1. a floating toolbar on text selection inside <main> (highlight ×4, note, copy with citation, share card, search, dictionary);
 *  2. re-painting the reader's saved highlights whenever a page (re)appears — content arrives after fetch, so a
 *     debounced MutationObserver keeps them in place;
 *  3. the small popover on a painted highlight (colour, note, copy, share, delete) and margin markers for notes.
 * Everything renders into <body> through a portal, so the page's own DOM is never touched (except the <mark> fallback).
 */
import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookA, Check, Highlighter, Image as ImageIcon, LibraryBig, NotebookPen, Quote, Search, StickyNote, Trash2, Undo2, X } from "lucide-react";
import { to } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { capture, citation, copyText, IGNORE_SEL, mainOf, permalink, sectionOf, singleWord, type Captured } from "./dom";
import { clearPaint, emphasise, ensureStyle, hitTest, paint, rectsOf, type Painted, type Rects } from "./paint";
import { HL_COLORS, normPath, useHighlights, type Highlight, type HlColor } from "./store";
import { startHighlightSync } from "./sync";

const QuoteCard = lazy(() => import("./QuoteCard"));

interface Snap extends Captured { key: string; path: string; touch: boolean }
interface ShareData { quote: string; title: string; url: string }
interface Toast { id: number; text: string; undo?: () => void }
const INTERACTIVE = "a, button, input, textarea, select, label, summary, [role='button'], [data-vani-ui]";
const iconBtn = "grid size-9 shrink-0 place-items-center rounded-xl text-muted outline-none transition-colors hover:bg-[var(--hover)] hover:text-ink focus-visible:bg-[var(--hover)] focus-visible:text-ink";

/** A bug in this optional layer must never take the page down with it. */
class Quiet extends Component<{ children: ReactNode }, { dead: boolean }> {
  state = { dead: false };
  static getDerivedStateFromError() { return { dead: true }; }
  componentDidCatch(e: unknown) { console.warn("[highlights]", e); }
  render() { return this.state.dead ? null : this.props.children; }
}

export function SelectionToolbar() {
  return <Quiet><Highlights /></Quiet>;
}

/* ───────────────────────────── placement of floating bits ───────────────────────────── */
let probe: HTMLElement | null = null;
/** Height of the mobile tab bar (a CSS variable with env() in it, so it has to be measured). */
function tabbarH(): number {
  if (!probe) {
    probe = document.createElement("div");
    probe.setAttribute("data-vani-ui", "");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:var(--tabbar-h,0px);visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
  }
  return probe.offsetHeight || 0;
}
function placeEl(el: HTMLElement | null, rects: Rects | null, prefer: "above" | "below", gap: number): void {
  if (!el) return;
  if (!rects) { el.style.visibility = "hidden"; return; }
  const vw = document.documentElement.clientWidth;
  const vh = Math.min(window.innerHeight, window.visualViewport?.height ?? Infinity) - tabbarH();
  const w = el.offsetWidth, h = el.offsetHeight;
  const minTop = 62;                                                   // below the sticky header
  const fitsAbove = rects.first.top - h - gap >= minTop;
  const fitsBelow = rects.last.bottom + h + gap <= vh - 6;
  const above = prefer === "above" ? fitsAbove || !fitsBelow : !fitsBelow && fitsAbove;
  const ref = above ? rects.first : rects.last;
  const x = Math.max(8, Math.min(ref.left + ref.width / 2 - w / 2, vw - w - 8));
  const y = Math.max(minTop, Math.min(above ? rects.first.top - h - gap : rects.last.bottom + gap, vh - h - 8));
  el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  el.style.visibility = rects.box.bottom < minTop - 8 || rects.box.top > vh ? "hidden" : "visible";
  el.dataset.side = above ? "above" : "below";
}
/** Keep a floating element glued to a range while the page scrolls / resizes. */
function useGlue(ref: React.RefObject<HTMLElement | null>, range: Range | null, prefer: "above" | "below", gap: number, dep: unknown) {
  useLayoutEffect(() => {
    let raf = 0;
    const run = () => placeEl(ref.current, rectsOf(range), prefer, gap);
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(run); };
    run();
    window.addEventListener("scroll", later, { capture: true, passive: true });
    window.addEventListener("resize", later);
    window.visualViewport?.addEventListener("resize", later);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", later, { capture: true });
      window.removeEventListener("resize", later);
      window.visualViewport?.removeEventListener("resize", later);
    };
  }, [ref, range, prefer, gap, dep]);
}

/* ───────────────────────────── the orchestrator ───────────────────────────── */
function Highlights() {
  const loc = useLocation();
  const navigate = useNavigate();
  const path = normPath(loc.pathname);
  const items = useHighlights((s) => s.items);
  const pageItems = useMemo(() => items.filter((h) => h.path === path), [items, path]);

  const [snap, setSnap] = useState<Snap | null>(null);
  const [copied, setCopied] = useState(false);
  const [active, setActive] = useState<{ id: string; note: boolean } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [share, setShare] = useState<ShareData | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [tick, setTick] = useState(0);

  const snapRef = useRef<Snap | null>(null);
  const painted = useRef<Painted[]>([]);
  const pageRef = useRef(pageItems); pageRef.current = pageItems;
  const pathRef = useRef(path); pathRef.current = path;
  const observer = useRef<MutationObserver | null>(null);
  const wanted = useRef<string | null>(null);            // highlight to scroll to (arriving from the library)
  const arrived = useRef<string | null>(null);
  const mouseDown = useRef(false);
  const touch = useRef(typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches);
  const busyUntil = useRef(0);
  const dismissed = useRef<string | null>(null);

  const say = useCallback((text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo }), []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), toast.undo ? 6000 : 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  /* ---------- painting ---------- */
  const repaint = useCallback(() => {
    const had = painted.current.length;
    let next: Painted[] = [];
    try { next = paint(pageRef.current, painted.current); } catch (e) { console.warn("[highlights] paint", e); }
    observer.current?.takeRecords();                      // our own <mark> edits (fallback) are not news
    painted.current = next;
    if (next.length || had) setTick((t) => t + 1);
    const want = wanted.current;
    const hit = want ? next.find((p) => p.id === want) : undefined;
    if (hit) {
      wanted.current = null;
      window.setTimeout(() => {
        const r = rectsOf(hit.range);
        if (r) window.scrollTo({ top: Math.max(0, window.scrollY + r.first.top - Math.max(110, window.innerHeight * 0.3)) });
        setFlash(hit.id);
        window.setTimeout(() => setFlash((f) => (f === hit.id ? null : f)), 2400);
      }, 160);
    }
  }, []);

  useEffect(() => {
    ensureStyle();
    const root = document.getElementById("root") ?? document.body;
    let timer = 0;
    const obs = new MutationObserver((records) => {
      if (timer || (!pageRef.current.length && !painted.current.length)) return;       // nothing to paint here: stay asleep
      const ours = (n: Node) => !!(n.nodeType === 1 ? (n as Element) : n.parentElement)?.closest?.("[data-vani-ui]");
      if (records.every((r) => ours(r.target))) return;
      timer = window.setTimeout(() => { timer = 0; repaint(); }, 120);
    });
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    observer.current = obs;
    const stopSync = startHighlightSync();
    return () => { obs.disconnect(); window.clearTimeout(timer); observer.current = null; clearPaint(); stopSync(); };
  }, [repaint]);

  // a highlight was added / recoloured / removed, or the reader moved to another page
  useLayoutEffect(() => { repaint(); }, [pageItems, repaint]);
  // another page: close whatever was open (a mere #hash or ?query change keeps the reader's toolbar / popover)
  useEffect(() => { setActive(null); setFlash(null); snapRef.current = null; setSnap(null); arrived.current = null; }, [path]);
  // arriving from the library ("Open in context"): remember which highlight to bring into view — once per visit
  useEffect(() => {
    const st = loc.state as { vaniHl?: unknown } | null;
    const id = st && typeof st.vaniHl === "string" ? st.vaniHl : null;
    if (!id || arrived.current === id) return;
    arrived.current = id; wanted.current = id;
    repaint();
  }, [loc.key, loc.state, repaint]);

  useEffect(() => {
    const id = active?.id ?? flash;
    emphasise(id ? painted.current.find((p) => p.id === id) ?? null : null);
  }, [active, flash, tick]);

  /* ---------- selection → toolbar ---------- */
  const hide = useCallback(() => { if (snapRef.current) { snapRef.current = null; setSnap(null); } setCopied(false); }, []);
  const evalTimer = useRef(0);
  const evaluate = useCallback(() => {
    const wait = busyUntil.current - Date.now();
    if (wait > 0) {                                        // a toolbar button is being pressed: look again right after
      window.clearTimeout(evalTimer.current);
      evalTimer.current = window.setTimeout(() => evaluateRef.current(), wait + 20);
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) { dismissed.current = null; return hide(); }
    const ae = document.activeElement;
    if (ae && ae !== document.body && ae.matches("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return hide();
    const range = sel.getRangeAt(0);
    const ca = range.commonAncestorContainer;
    const host = ca.nodeType === 1 ? (ca as Element) : ca.parentElement;
    const main = mainOf(ca);
    if (!main || !host || host.closest(IGNORE_SEL)) return hide();
    const raw = sel.toString();
    if (raw.trim().length < 3 || raw.length > 20_000) return hide();
    let cap: Captured | null = null;
    try { cap = capture(range, main); } catch { cap = null; }
    if (!cap) return hide();
    const key = `${pathRef.current}|${cap.quote.length}|${cap.prefix}|${cap.quote.slice(0, 48)}`;
    if (dismissed.current === key) return hide();
    if (snapRef.current?.key === key) return;
    const next: Snap = { ...cap, key, path: pathRef.current, touch: touch.current };
    snapRef.current = next; setCopied(false); setSnap(next);
  }, [hide]);

  const evaluateRef = useRef(evaluate); evaluateRef.current = evaluate;

  useEffect(() => {
    const later = (ms: number) => { window.clearTimeout(evalTimer.current); evalTimer.current = window.setTimeout(evaluate, ms); };
    const onSel = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) dismissed.current = null;        // a fresh selection of the same words may show the bar again
      if (!mouseDown.current) later(touch.current ? 260 : 130);
    };
    const onDown = (e: PointerEvent) => {
      touch.current = e.pointerType !== "mouse";
      if ((e.target as Element | null)?.closest?.("[data-vani-ui]")) { busyUntil.current = Date.now() + 650; later(700); return; }
      if (e.pointerType !== "mouse") return;               // touch: the selection itself tells us what happened
      mouseDown.current = true;
      if (snapRef.current) { dismissed.current = snapRef.current.key; hide(); }      // click-away
    };
    const onUp = () => { if (mouseDown.current) { mouseDown.current = false; later(10); } };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && snapRef.current) { dismissed.current = snapRef.current.key; hide(); } };
    const onBlur = () => { mouseDown.current = false; };
    document.addEventListener("selectionchange", onSel);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", onUp, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("blur", onBlur);
    return () => {
      window.clearTimeout(evalTimer.current);
      document.removeEventListener("selectionchange", onSel);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("blur", onBlur);
    };
  }, [evaluate, hide]);

  /* ---------- clicking a painted highlight ---------- */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || !painted.current.length) return;
      const t = e.target as Element | null;
      if (!t?.closest || !mainOf(t)) return;
      if (t.closest(INTERACTIVE) && !t.closest("mark.vani-hl")) return;                 // links and verse references keep working
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      const hit = hitTest(painted.current, e.clientX, e.clientY, t);
      if (hit) setActive((cur) => (cur?.id === hit.id ? cur : { id: hit.id, note: false }));
    };
    document.addEventListener("click", onClick);
    if (!window.matchMedia?.("(hover: hover)").matches) return () => document.removeEventListener("click", onClick);
    // pointer cursor over highlights (they are paint-only, so CSS cannot do it)
    let raf = 0, on = false;
    const set = (v: boolean) => { if (v !== on) { on = v; document.documentElement.classList.toggle("vani-hl-hover", v); } };
    const onMove = (e: MouseEvent) => {
      if (!painted.current.length || e.buttons) { if (on) set(false); return; }
      const x = e.clientX, y = e.clientY, t = e.target as Element | null;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => set(!!t?.closest && !!mainOf(t) && !t.closest(INTERACTIVE) && !!hitTest(painted.current, x, y, t)));
    };
    document.addEventListener("mousemove", onMove, { passive: true });
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("mousemove", onMove); cancelAnimationFrame(raf); set(false); };
  }, []);

  /* ---------- actions ---------- */
  const finish = useCallback(() => { busyUntil.current = 0; window.getSelection()?.removeAllRanges(); dismissed.current = null; hide(); }, [hide]);
  const store = (s: Snap, color?: HlColor) => useHighlights.getState().add({ path: s.path, anchor: s.anchor, quote: s.quote, prefix: s.prefix, suffix: s.suffix, title: s.title, color });
  const onColor = (c: HlColor) => { const s = snapRef.current; if (!s) return; store(s, c); finish(); };
  const onNote = () => { const s = snapRef.current; if (!s) return; const h = store(s); finish(); setActive({ id: h.id, note: true }); };
  const onCopy = async () => {
    const s = snapRef.current; if (!s) return;
    const ok = await copyText(citation(s, s.section));
    if (!ok) { say("Could not reach the clipboard"); return; }
    busyUntil.current = 0;
    setCopied(true);
    window.setTimeout(() => { if (snapRef.current?.key === s.key) { dismissed.current = s.key; hide(); } }, 1100);
  };
  const onShare = () => {
    const s = snapRef.current; if (!s) return;
    setShare({ quote: s.quote, title: [s.title, s.section].filter(Boolean).join(", "), url: permalink(s) });
    busyUntil.current = 0; dismissed.current = s.key; hide();
  };
  const onSearch = () => { const s = snapRef.current; if (!s) return; finish(); navigate(to.search(s.quote.slice(0, 200))); };
  const onWord = (w: string) => { finish(); navigate(to.word(w)); };

  const activeP = active ? painted.current.find((p) => p.id === active.id) ?? null : null;
  const closeActive = useCallback(() => setActive(null), []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div data-vani-ui className="font-sans">
      <Markers painted={painted} tick={tick} activeId={active?.id ?? null} onOpen={(id) => setActive({ id, note: false })} />
      <AnimatePresence>
        {snap && !share && <Bar key="bar" snap={snap} copied={copied} onColor={onColor} onNote={onNote} onCopy={() => void onCopy()} onShare={onShare} onSearch={onSearch} onWord={onWord} />}
      </AnimatePresence>
      <AnimatePresence>
        {active && activeP && !share && (
          <Popover key={active.id} p={activeP} tick={tick} focusNote={active.note} onClose={closeActive} say={say}
            onShare={(h) => { setShare({ quote: h.quote, title: [h.title, sectionOf(activeP.range)].filter(Boolean).join(", "), url: permalink(h) }); setActive(null); }} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.18 }}
            className="pointer-events-none fixed inset-x-0 z-[65] flex justify-center px-4" style={{ bottom: "calc(var(--tabbar-h, 0px) + 1.25rem)" }}>
            <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-line-strong bg-raised py-2 pl-4 pr-2 text-sm text-ink shadow-e3">
              <span className={toast.undo ? "" : "pr-2"}>{toast.text}</span>
              {toast.undo && (
                <button type="button" onClick={() => { toast.undo?.(); setToast(null); }} className="flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                  <Undo2 className="size-3.5" />Undo
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {share && <Quiet><Suspense fallback={null}><QuoteCard quote={share.quote} title={share.title} url={share.url} onClose={() => setShare(null)} /></Suspense></Quiet>}
    </div>,
    document.body,
  );
}

/* ───────────────────────────── the selection toolbar ───────────────────────────── */
interface BarProps { snap: Snap; copied: boolean; onColor: (c: HlColor) => void; onNote: () => void; onCopy: () => void; onShare: () => void; onSearch: () => void; onWord: (w: string) => void }
function Bar({ snap, copied, onColor, onNote, onCopy, onShare, onSearch, onWord }: BarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  // touch: the system's own copy/paste callout sits above the selection, so ours goes below it (clear of the handles)
  useGlue(ref, snap.range, snap.touch ? "below" : "above", snap.touch ? 30 : 10, snap.key);
  const word = singleWord(snap.quote);
  return (
    <div ref={ref} role="toolbar" aria-label="Selected text" className="fixed left-0 top-0 z-[60]" style={{ visibility: "hidden" }} onMouseDown={(e) => e.preventDefault()}>
      <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
        transition={{ type: "spring", stiffness: 560, damping: 34, mass: 0.6 }}
        className="flex max-w-[calc(100vw-1rem)] items-center rounded-2xl border border-line-strong bg-raised p-1 shadow-e3">
        <Highlighter aria-hidden className="ml-1.5 mr-0.5 hidden size-4 text-faint sm:block" />
        {HL_COLORS.map(({ c, name }) => (
          <button key={c} type="button" onClick={() => onColor(c)} aria-label={`Highlight in ${name.toLowerCase()}`} title={`Highlight · ${name}`}
            className="group grid h-9 w-8 shrink-0 place-items-center rounded-lg outline-none focus-visible:bg-[var(--hover)]">
            <span className="size-[1.15rem] rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-transform duration-150 group-hover:scale-125 group-focus-visible:scale-125 group-active:scale-95" style={{ background: `var(--vani-hl-s${c})` }} />
          </button>
        ))}
        <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-line-strong" />
        <button type="button" onClick={onNote} aria-label="Highlight and add a private note" title="Add a note" className={iconBtn}><NotebookPen className="size-[1.05rem]" /></button>
        <button type="button" onClick={onCopy} aria-label="Copy with citation" title="Copy with citation" className={cn(iconBtn, copied && "text-accent hover:text-accent")}>
          {copied ? <Check className="size-[1.05rem]" /> : <Quote className="size-[1.05rem]" />}
        </button>
        <button type="button" onClick={onShare} aria-label="Share as a quote card" title="Share card" className={iconBtn}><ImageIcon className="size-[1.05rem]" /></button>
        <button type="button" onClick={onSearch} aria-label="Search the corpus for this" title="Search the corpus" className={iconBtn}><Search className="size-[1.05rem]" /></button>
        {word && <button type="button" onClick={() => onWord(word)} aria-label={`Look up “${word}” in the dictionary`} title={`Dictionary · ${word}`} className={iconBtn}><BookA className="size-[1.05rem]" /></button>}
        <span role="status" className="sr-only">{copied ? "Copied with citation" : ""}</span>
      </motion.div>
    </div>
  );
}

/* ───────────────────────────── popover on a highlight ───────────────────────────── */
function Popover({ p, tick, focusNote, onClose, onShare, say }: { p: Painted; tick: number; focusNote: boolean; onClose: () => void; onShare: (h: Highlight) => void; say: (text: string, undo?: () => void) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const reduce = useReducedMotion();
  const live = useHighlights((s) => s.items.find((x) => x.id === p.id));
  const h = live ?? p.h;
  const [note, setNote] = useState(h.note);
  const noteRef = useRef(note); noteRef.current = note;
  const [copied, setCopied] = useState(false);
  useGlue(ref, p.range, "below", 10, tick);

  // the note saves itself shortly after typing stops, and for certain when the popover closes
  useEffect(() => {
    if (note === h.note) return;
    const t = window.setTimeout(() => useHighlights.getState().update(p.id, { note }), 320);
    return () => window.clearTimeout(t);
  }, [note, h.note, p.id]);
  const flush = useCallback(() => {
    const cur = useHighlights.getState().items.find((x) => x.id === p.id);
    const text = noteRef.current.trim();
    if (cur && cur.note !== text) useHighlights.getState().update(p.id, { note: text });
  }, [p.id]);
  useEffect(() => flush, [flush]);                         // unmounted for any reason (navigation, re-render): keep what was typed
  useEffect(() => {
    if (focusNote) area.current?.focus({ preventScroll: true });
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (ref.current?.contains(t) || t?.closest?.("[data-vani-marker]")) return;
      flush(); onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); flush(); onClose(); } };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("pagehide", flush);
    return () => { document.removeEventListener("pointerdown", down, true); document.removeEventListener("keydown", key, true); window.removeEventListener("pagehide", flush); };
  }, [focusNote, flush, onClose]);

  const copy = async () => {
    const ok = await copyText(citation(h, sectionOf(p.range)));
    if (!ok) { say("Could not reach the clipboard"); return; }
    setCopied(true); window.setTimeout(() => setCopied(false), 1400);
  };
  const del = () => {
    const gone = { ...h, note: noteRef.current.trim() };
    useHighlights.getState().remove(p.id);
    onClose();
    say(gone.note ? "Highlight and note removed" : "Highlight removed", () => useHighlights.getState().restore([gone]));
  };

  return (
    <div ref={ref} role="dialog" aria-label="Your highlight" className="fixed left-0 top-0 z-[60]" style={{ visibility: "hidden" }}>
      <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1 } }} transition={{ duration: 0.16 }}
        className="w-[min(20rem,calc(100vw-1rem))] rounded-2xl border border-line-strong bg-raised p-2 shadow-e3">
        <div className="flex items-center">
          {HL_COLORS.map(({ c, name }) => (
            <button key={c} type="button" onClick={() => useHighlights.getState().update(p.id, { color: c })} aria-label={`${name} highlight`} aria-pressed={h.color === c} title={name}
              className="group grid h-9 w-8 shrink-0 place-items-center rounded-lg outline-none focus-visible:bg-[var(--hover)]">
              <span className={cn("grid size-[1.15rem] place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] transition-transform duration-150 group-hover:scale-110", h.color === c && "scale-125 ring-2 ring-ink/70 ring-offset-2 ring-offset-raised group-hover:scale-125")}
                style={{ background: `var(--vani-hl-s${c})` }} />
            </button>
          ))}
          <span className="flex-1" />
          <button type="button" onClick={() => void copy()} aria-label="Copy with citation" title="Copy with citation" className={cn(iconBtn, copied && "text-accent hover:text-accent")}>{copied ? <Check className="size-4" /> : <Quote className="size-4" />}</button>
          <button type="button" onClick={() => { flush(); onShare({ ...h, note: noteRef.current }); }} aria-label="Share as a quote card" title="Share card" className={iconBtn}><ImageIcon className="size-4" /></button>
          <button type="button" onClick={del} aria-label="Delete this highlight" title="Delete" className={cn(iconBtn, "hover:text-danger")}><Trash2 className="size-4" /></button>
          <button type="button" onClick={() => { flush(); onClose(); }} aria-label="Close" title="Close (Esc)" className={iconBtn}><X className="size-4" /></button>
        </div>
        <label className="sr-only" htmlFor={`vani-note-${p.id}`}>Your private note</label>
        <textarea ref={area} id={`vani-note-${p.id}`} value={note} onChange={(e) => setNote(e.target.value)} rows={note.length > 120 ? 5 : 3} maxLength={8000}
          placeholder="Add a private note…"
          className="mt-1.5 block w-full resize-none rounded-xl border border-line bg-bg px-3 py-2 font-serif text-[15px] leading-relaxed text-ink outline-none placeholder:text-faint focus:border-accent" />
        <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[11px] text-faint">
          <span>{note !== h.note ? "Saving…" : note ? "Saved · private to you" : "Private to you"}</span>
          <Link to={to.highlights()} onClick={() => { flush(); onClose(); }} className="inline-flex items-center gap-1 text-muted hover:text-accent"><LibraryBig className="size-3.5" />All highlights</Link>
        </div>
      </motion.div>
    </div>
  );
}

/* ───────────────────────────── margin markers for notes ───────────────────────────── */
interface Pin { id: string; x: number; y: number; color: number; note: string }
function Markers({ painted, tick, activeId, onOpen }: { painted: React.RefObject<Painted[]>; tick: number; activeId: string | null; onOpen: (id: string) => void }) {
  const [pins, setPins] = useState<Pin[]>([]);
  const sig = useRef("");
  useLayoutEffect(() => {
    let raf = 0;
    const measure = () => {
      const next: Pin[] = [];
      const vw = document.documentElement.clientWidth;
      for (const p of painted.current ?? []) {
        if (!p.h.note) continue;
        const host = p.range.startContainer.parentElement;
        if (!host || host.closest("[role='dialog'], [aria-modal='true']")) continue;      // overlays scroll on their own
        const r = rectsOf(p.range);
        if (!r) continue;
        const block = host.closest("p, li, blockquote, dd, dt, td, h1, h2, h3, h4, h5, h6, div");
        const right = block ? block.getBoundingClientRect().right : r.box.right;
        next.push({ id: p.id, color: p.h.color, note: p.h.note, x: Math.round(Math.min(right + 6, vw - 23) + window.scrollX), y: Math.round(r.first.top + window.scrollY + (r.first.height - 22) / 2) });
      }
      // two notes on one line: fan them out instead of stacking
      next.sort((a, b) => a.y - b.y);
      for (let i = 1; i < next.length; i++) if (Math.abs(next[i].y - next[i - 1].y) < 20 && Math.abs(next[i].x - next[i - 1].x) < 20) next[i].y = next[i - 1].y + 22;
      const s = next.map((n) => `${n.id}:${n.x}:${n.y}:${n.color}:${n.note.length}`).join("|");
      if (s !== sig.current) { sig.current = s; setPins(next); }
    };
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    measure();
    const main = document.querySelector("main");
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(later) : null;
    if (main) ro?.observe(main);
    window.addEventListener("resize", later);
    void document.fonts?.ready.then(later).catch(() => undefined);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); window.removeEventListener("resize", later); };
  }, [painted, tick]);
  if (!pins.length) return null;
  return (
    <div aria-label="Your notes on this page" className="pointer-events-none absolute left-0 top-0 z-30 h-0 w-0">
      {pins.map((n) => (
        <button key={n.id} type="button" data-vani-marker onClick={() => onOpen(n.id)} aria-label={`Open your note: ${n.note.slice(0, 80)}`} title={n.note.length > 140 ? `${n.note.slice(0, 140)}…` : n.note}
          className={cn("pointer-events-auto absolute grid size-[22px] place-items-center rounded-full border bg-surface shadow-e1 transition-transform duration-150 hover:scale-110", activeId === n.id ? "border-accent" : "border-line-strong")}
          style={{ left: n.x, top: n.y, color: `var(--vani-hl-s${n.color})` }}>
          <StickyNote className="size-3" strokeWidth={2.4} />
        </button>
      ))}
    </div>
  );
}
