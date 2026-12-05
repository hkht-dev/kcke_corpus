/**
 * Global keyboard navigation (mounted once in the layout) and the "?" help overlay.
 *
 * SHORTCUTS is the single source of truth: the key dispatcher is built from it and the overlay renders it, so the
 * two cannot drift. Shortcuts stand down while the reader types, while a modifier other than Shift is held, inside
 * dialogs / menus / sliders, and whenever a page-level handler has already dealt with the key.
 */
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate, type NavigateFunction } from "react-router-dom";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { Keyboard, Minimize2, Search } from "lucide-react";
import { getJSON, indexUrl } from "@/lib/data";
import { fold, to, verseLabel } from "@/lib/refs";
import { inLens, usePrefs, useTimeLens, useUi, type Theme } from "@/lib/store";
import type { LectureStub, LetterStub, Stats } from "@/lib/types";
import { isTypingTarget, isWidgetTarget, prefersReducedMotion, trapTab } from "./dom";

/* ------------------------------------------------------------------ the shortcut table */
export type ShortcutGroup = "General" | "Reading" | "Display" | "Go to";
export interface Shortcut {
  id: string;
  /** the key sequence: one key, or a chord such as ["g", "h"] */
  keys: readonly string[];
  /** other sequences that do the same */
  also?: readonly (readonly string[])[];
  label: string;
  group: ShortcutGroup;
  /** "go to" shortcuts carry their destination; everything else has an entry in the actions table */
  href?: string;
  /** keeps firing while the key is held */
  repeat?: boolean;
}

const ACTIONS = [
  { id: "help", keys: ["?"], label: "Show this list", group: "General" },
  { id: "palette", keys: ["/"], label: "Search or jump anywhere", group: "General" },
  { id: "random", keys: ["r"], label: "Open something at random", group: "General" },
  { id: "up", keys: ["u"], label: "Up one level", group: "General" },
  { id: "escape", keys: ["Esc"], label: "Close this list · leave zen mode", group: "General" },
  { id: "next", keys: ["j"], label: "Next paragraph or section", group: "Reading", repeat: true },
  { id: "prev", keys: ["k"], label: "Previous paragraph or section", group: "Reading", repeat: true },
  { id: "bigger", keys: ["+"], also: [["="]], label: "Larger reading text", group: "Reading", repeat: true },
  { id: "smaller", keys: ["-"], label: "Smaller reading text", group: "Reading", repeat: true },
  { id: "theme", keys: ["t"], label: "Next theme: light, sepia, dark", group: "Display" },
  { id: "zen", keys: ["."], label: "Zen mode: hide header and footer", group: "Display" },
] as const satisfies readonly Shortcut[];
type ActionId = (typeof ACTIONS)[number]["id"];

const go = (key: string, label: string, href: string): Shortcut => ({ id: `go-${key}`, keys: ["g", key], label, group: "Go to", href });
const GO: Shortcut[] = [
  go("h", "Home", to.home()), go("r", "Scriptures", to.library()), go("b", "Books", to.proseBooks()), go("t", "Talks", to.lectures()),
  go("q", "Questions & answers", to.qa()), go("l", "Letters", to.letters()), go("i", "Timeline", to.timeline()), go("g", "Globe", to.globe()),
  go("p", "People", to.people()), go("d", "Sanskrit dictionary", to.dictionary()), go("s", "Śloka index", to.slokas()),
  go("j", "Journeys", "/journeys"),      // the journeys feature has no builder in to.* yet
  go("e", "Explore", to.explore()), go("o", "On this day", to.today()), go("m", "My dashboard", to.me()),
];
/** Every keyboard shortcut of the site: keys, label, group (and the destination for "go to" entries). */
export const SHORTCUTS: readonly Shortcut[] = [...ACTIONS, ...GO];
const GROUPS: ShortcutGroup[] = ["General", "Reading", "Display", "Go to"];

/* The dispatcher's lookup tables come straight from SHORTCUTS. */
const norm = (k: string) => (k === "Esc" ? "Escape" : k.length === 1 ? k.toLowerCase() : k);
const SINGLE = new Map<string, Shortcut>();
const CHORD = new Map<string, Map<string, Shortcut>>();
for (const s of SHORTCUTS) for (const seq of [s.keys, ...(s.also ?? [])]) {
  if (seq.length === 1) SINGLE.set(norm(seq[0]), s);
  else CHORD.set(norm(seq[0]), (CHORD.get(norm(seq[0])) ?? new Map<string, Shortcut>()).set(norm(seq[1]), s));
}
const CHORD_MS = 1600;
const THEMES: Theme[] = ["light", "sepia", "dark"];

/* ------------------------------------------------------------------ shell state */
const useShell = create<{ help: boolean; zen: boolean; setHelp: (help: boolean) => void; setZen: (zen: boolean) => void }>((set) => ({
  help: false, zen: false, setHelp: (help) => set({ help }), setZen: (zen) => set({ zen }),
}));
/** Open the shortcuts overlay from anywhere — a footer link, a menu item, a palette command. */
export const openShortcutsHelp = () => useShell.getState().setHelp(true);

type Say = (body: ReactNode, ms?: number) => void;
const visible = (el: Element) => el.getClientRects().length > 0;
/** A dialog (verse drawer, palette, menu sheet, time lens …) is on screen: Esc belongs to it, and so do the other keys if it is modal. */
const layerOpen = (sel: string) => useUi.getState().paletteOpen || !!useUi.getState().drawerVerse || Array.from(document.querySelectorAll(sel)).some(visible);

/* ------------------------------------------------------------------ j / k : reading blocks */
const BLOCKS = 'main [id^="p"], main [id^="S"], main article, main section[id]';
/** Innermost visible matches in document order: a section holding numbered paragraphs is walked paragraph by paragraph. */
function readingBlocks(): HTMLElement[] {
  const all = Array.from(document.querySelectorAll<HTMLElement>(BLOCKS)).filter((el) => el instanceof HTMLElement && el.offsetHeight > 0 && visible(el));
  const set = new Set<Element>(all), outer = new Set<Element>();
  for (const el of all) for (let p = el.parentElement; p && p.tagName !== "MAIN"; p = p.parentElement) if (set.has(p)) outer.add(p);
  return all.filter((el) => !outer.has(el));
}
/** Where a block should land: just under the site header and any full-width bar the page keeps stuck below it. */
function landingLine(): number {
  let line = 0;
  const header = document.querySelector<HTMLElement>('[data-shell="header"], header.sticky');
  if (header && visible(header)) line = Math.max(0, header.getBoundingClientRect().bottom);
  const main = document.querySelector("main");
  if (main) {
    const half = main.getBoundingClientRect().width / 2;
    for (const el of main.querySelectorAll<HTMLElement>(".sticky")) {
      const cs = getComputedStyle(el);
      if (cs.position !== "sticky") continue;
      const top = parseFloat(cs.top), r = el.getBoundingClientRect();
      if (Number.isNaN(top) || r.width < half || r.height > 160) continue;      // side rails and tall panels are not bars
      line = Math.max(line, top + r.height);
    }
  }
  return Math.round(line + 16);
}
function unmark(el: HTMLElement) {
  el.removeAttribute("data-kbd-block");
  if (el.hasAttribute("data-kbd-tab")) { el.removeAttribute("tabindex"); el.removeAttribute("data-kbd-tab"); }
  if (el.hasAttribute("data-kbd-margin")) { el.style.scrollMarginTop = ""; el.removeAttribute("data-kbd-margin"); }
}
/** Ring + focus (so Tab and screen readers continue from here); the page's own scroll margin is kept when it has one. */
function mark(el: HTMLElement, line: number, cur: { current: HTMLElement | null }) {
  if (cur.current && cur.current !== el) unmark(cur.current);
  cur.current = el;
  el.setAttribute("data-kbd-block", "");
  if (!el.hasAttribute("tabindex")) { el.setAttribute("tabindex", "-1"); el.setAttribute("data-kbd-tab", ""); }
  if (!el.hasAttribute("data-kbd-margin") && parseFloat(getComputedStyle(el).scrollMarginTop) === 0) el.setAttribute("data-kbd-margin", "");
  if (el.hasAttribute("data-kbd-margin")) el.style.scrollMarginTop = `${line}px`;
  el.focus({ preventScroll: true });
}
function stepBlock(dir: 1 | -1, cur: { current: HTMLElement | null }) {
  const behavior: ScrollBehavior = prefersReducedMotion() ? "instant" : "smooth";
  const page = () => window.scrollBy({ top: dir * Math.round(window.innerHeight * 0.8), behavior });
  const blocks = readingBlocks();
  if (!blocks.length) { page(); return; }
  const line = landingLine(), top = (el: HTMLElement) => el.getBoundingClientRect().top;
  // continue from the marked block while it is still on screen; otherwise from whatever sits at the landing line
  let i = cur.current ? blocks.indexOf(cur.current) : -1;
  if (i >= 0) { const r = blocks[i].getBoundingClientRect(); if (r.bottom < line || r.top > window.innerHeight) i = -1; }
  let target: HTMLElement | undefined;
  if (dir > 0) {
    const at = i >= 0 ? i : blocks.findIndex((b) => { const r = b.getBoundingClientRect(); return r.top <= line + 4 && r.bottom > line + 4; });
    // more of this block lies below the fold: read on inside it instead of skipping to the next one
    if (at >= 0 && blocks[at].getBoundingClientRect().bottom > window.innerHeight + 8) { page(); return; }
    target = at >= 0 ? blocks[at + 1] : blocks.find((b) => top(b) > line + 4);
  } else if (i >= 0) target = top(blocks[i]) < line - 4 ? blocks[i] : blocks[i - 1];
  else for (let j = blocks.length - 1; j >= 0; j--) if (top(blocks[j]) < line - 4) { target = blocks[j]; break; }
  if (!target) { page(); return; }
  mark(target, line, cur);
  target.scrollIntoView({ behavior, block: "start" });
}

/**
 * Some pages bind j / k themselves (talk segments, chapter verses) on window, without preventDefault. For the length of
 * one key event this notes whether another listener scrolled or navigated; if so that page owns the key press.
 */
function watchPage() {
  const href = location.href, proto = Element.prototype;
  const into = proto.scrollIntoView, scrollTo = window.scrollTo, scrollBy = window.scrollBy;
  let scrolled = false, live = true;
  proto.scrollIntoView = function (this: Element, ...a: Parameters<Element["scrollIntoView"]>) { scrolled = true; return into.apply(this, a); };
  window.scrollTo = function (...a: unknown[]) { scrolled = true; return (scrollTo as (...x: unknown[]) => void).apply(window, a); } as typeof window.scrollTo;
  window.scrollBy = function (...a: unknown[]) { scrolled = true; return (scrollBy as (...x: unknown[]) => void).apply(window, a); } as typeof window.scrollBy;
  const stop = () => {
    if (!live) return;
    live = false; proto.scrollIntoView = into; window.scrollTo = scrollTo; window.scrollBy = scrollBy;
  };
  window.setTimeout(stop, 0);      // safety net if the event never reaches us (stopPropagation)
  return { stop, acted: () => scrolled || location.href !== href };
}

/* ------------------------------------------------------------------ u : up one level */
function goUp(navigate: NavigateFunction, say: Say) {
  const path = (p: string) => p.replace(/\/+$/, "") || "/";
  const here = path(location.pathname);
  const elsewhere = (nav: Element | null) => (nav ? Array.from(nav.querySelectorAll<HTMLAnchorElement>("a[href]")) : [])
    .filter((a) => a.origin === location.origin && (path(a.pathname) !== here || (!!a.search && a.search !== location.search)));
  // The breadcrumb trail: an explicitly labelled one, else the unlabelled nav that PageHeader renders. Other navs inside
  // <main> (previous / next, segment rails, section tabs) carry an aria-label and are not "up".
  const trail = [document.querySelector('main nav[aria-label*="readcrumb" i]'), document.querySelector("main header nav:not([aria-label])"), document.querySelector("main nav:not([aria-label])")]
    .map(elsewhere).find((links) => links.length);
  if (trail) { const a = trail[trail.length - 1]; navigate(a.pathname + a.search + a.hash); return; }
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (idx > 0) navigate(-1);                       // no trail on this page: back to where the reader came from
  else if (here !== "/") navigate(to.home());      // opened directly: there is nothing to go back to
  else say("Already at the top");
}

/* ------------------------------------------------------------------ r : something at random */
const index = <R,>(file: string) => ({ queryKey: ["index", file], queryFn: () => getJSON<R>(indexUrl(file)), staleTime: Infinity, gcTime: 30 * 60_000 });
const any = <X,>(xs: readonly X[]) => xs[Math.floor(Math.random() * xs.length)];
/**
 * Draws from the talks and letters once those lists are in the query cache (shared with the list pages; the first press
 * starts loading them) and from the 200 most-cited verses. Dated items honour the time lens.
 */
async function pickRandom(qc: QueryClient): Promise<{ href: string; label: string; kind: string } | null> {
  const lens = useTimeLens.getState(), lensOn = !!(lens.from || lens.to);
  const lectures = qc.getQueryData<LectureStub[]>(["index", "lectures.json"]), letters = qc.getQueryData<LetterStub[]>(["index", "letters.json"]);
  if (!lectures) void qc.prefetchQuery(index<LectureStub[]>("lectures.json"));
  if (!letters) void qc.prefetchQuery(index<LetterStub[]>("letters.json"));
  const L = lectures?.filter((l) => inLens(l.d, lens)) ?? [], T = letters?.filter((l) => inLens(l.d, lens)) ?? [];
  const pools: (() => { href: string; label: string; kind: string })[] = [];
  if (L.length) pools.push(() => { const l = any(L); return { href: to.lecture(l.id), label: l.t, kind: "Talk" }; });
  if (T.length) pools.push(() => { const l = any(T); return { href: to.letter(l.id), label: `To ${l.to}`, kind: "Letter" }; });
  if (!lensOn || !pools.length) {      // verses carry no date: they join the draw only while no period is set
    const stats = qc.getQueryData<Stats>(["index", "stats.json"]) ?? (pools.length ? undefined : await qc.fetchQuery(index<Stats>("stats.json")).catch(() => undefined));
    if (stats?.topCited?.length) pools.push(() => { const [id] = any(stats.topCited); return { href: to.verse(id), label: verseLabel(id), kind: "Verse" }; });
  }
  return pools.length ? any(pools)() : null;
}

/* ------------------------------------------------------------------ the component */
export function Shortcuts() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const help = useShell((s) => s.help), zen = useShell((s) => s.zen);
  const paletteOpen = useUi((s) => s.paletteOpen);
  const [toast, setToast] = useState<{ key: number; body: ReactNode } | null>(null);
  const toastTimer = useRef(0);
  const chord = useRef<{ prefix: string; timer: number } | null>(null);
  const block = useRef<HTMLElement | null>(null);

  const say = useCallback<Say>((body, ms = 1600) => {
    window.clearTimeout(toastTimer.current);
    setToast({ key: performance.now(), body });
    if (ms > 0) toastTimer.current = window.setTimeout(() => setToast(null), ms);
  }, []);
  const hush = useCallback(() => { window.clearTimeout(toastTimer.current); setToast(null); }, []);

  /** One handler per non-navigation shortcut; the Record type makes a missing or stray entry a compile error. */
  const actions = useMemo<Record<ActionId, () => void>>(() => {
    const resize = (d: number) => {
      const p = usePrefs.getState();
      p.setReadingScale(Math.round((p.readingScale + d) * 100) / 100);
      say(<>Reading size <b className="font-semibold tabular-nums">{Math.round(usePrefs.getState().readingScale * 100)}%</b></>);
    };
    return {
      help: () => useShell.getState().setHelp(true),
      palette: () => useUi.getState().setPaletteOpen(true),
      random: () => {
        void pickRandom(qc).then((hit) => {
          if (!hit) { say("Nothing to draw from yet — try again in a moment"); return; }
          navigate(hit.href);
          say(<><span className="text-muted">{hit.kind} at random ·</span> <b className="max-w-[60vw] truncate font-semibold">{hit.label}</b></>, 2200);
        });
      },
      up: () => goUp(navigate, say),
      escape: () => { const s = useShell.getState(); if (s.help) s.setHelp(false); else if (s.zen) s.setZen(false); },
      next: () => stepBlock(1, block),
      prev: () => stepBlock(-1, block),
      bigger: () => resize(0.05),
      smaller: () => resize(-0.05),
      theme: () => {
        const p = usePrefs.getState(), next = THEMES[(THEMES.indexOf(p.theme) + 1) % THEMES.length];
        p.setTheme(next);
        say(<><span className="text-muted">Theme ·</span> <b className="font-semibold capitalize">{next}</b></>);
      },
      zen: () => {
        const s = useShell.getState();
        s.setZen(!s.zen);
        if (s.zen) say("Zen mode off"); else say(<>Zen mode · <kbd className="kbd">.</kbd> or <kbd className="kbd">Esc</kbd> brings the header back</>, 2600);
      },
    };
  }, [navigate, qc, say]);
  const run = useCallback((s: Shortcut) => { if (s.href) navigate(s.href); else actions[s.id as ActionId](); }, [actions, navigate]);

  /* ---- the dispatcher ---- */
  useEffect(() => {
    let layerAtPress = false;
    let watch: ReturnType<typeof watchPage> | null = null;
    const endChord = () => { const c = chord.current; if (!c) return false; window.clearTimeout(c.timer); chord.current = null; hush(); return true; };

    const act = (e: KeyboardEvent) => {
      const paged = watch?.acted() ?? false;
      watch?.stop(); watch = null;
      if (e.isComposing || e.key === "Shift") return;
      if (e.key === "Escape") {
        // a pending chord first; then zen — unless the key press belonged to a dialog, a field, or another handler
        if (!endChord() && useShell.getState().zen && !layerAtPress && !e.defaultPrevented && !isTypingTarget(e.target)) useShell.getState().setZen(false);
        return;
      }
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target) || isWidgetTarget(e.target) || layerOpen('[aria-modal="true"]')) { endChord(); return; }
      const k = norm(e.key);
      if (chord.current) {
        const s = CHORD.get(chord.current.prefix)?.get(k);
        endChord();
        if (s) { e.preventDefault(); if (!e.repeat) run(s); return; }
        if (SINGLE.get(k)?.id !== "help") return;      // a stray second key cancels the chord and does nothing else ("?" still explains)
      }
      if (CHORD.has(k)) {
        e.preventDefault();
        if (e.repeat) return;
        chord.current = { prefix: k, timer: window.setTimeout(() => { chord.current = null; hush(); }, CHORD_MS) };
        say(<ChordHint prefix={k} />, 0);
        return;
      }
      const s = SINGLE.get(k);
      if (!s || (e.repeat && !s.repeat)) return;
      if ((s.id === "next" || s.id === "prev") && paged) return;      // the page stepped by itself
      e.preventDefault();
      run(s);
    };
    // Capture phase, before anyone else: (1) move `act` to the end of window's listeners so that it runs after every
    // page-level handler and can honour their preventDefault; (2) note what the key press is about to meet.
    const pre = (e: KeyboardEvent) => {
      window.removeEventListener("keydown", act);
      window.addEventListener("keydown", act);
      if (e.key === "Escape") {
        if (useShell.getState().help) { e.preventDefault(); e.stopPropagation(); useShell.getState().setHelp(false); return; }   // the overlay is the top layer
        layerAtPress = layerOpen('[role="dialog"], [aria-modal="true"]');
        return;
      }
      watch?.stop(); watch = null;
      const k = norm(e.key);
      if ((k === "j" || k === "k") && !chord.current && !e.metaKey && !e.ctrlKey && !e.altKey && !useShell.getState().help && !isTypingTarget(e.target)) watch = watchPage();
    };
    // the ring follows focus: it goes when the reader clicks or tabs elsewhere
    const blur = (e: FocusEvent) => { if (e.target === block.current && block.current) unmark(block.current); };
    window.addEventListener("keydown", pre, true);
    window.addEventListener("keydown", act);
    document.addEventListener("focusout", blur);
    return () => {
      window.removeEventListener("keydown", pre, true);
      window.removeEventListener("keydown", act);
      document.removeEventListener("focusout", blur);
      watch?.stop(); endChord();
    };
  }, [run, say, hush]);

  /* ---- zen: site chrome off, reading stays ---- */
  useEffect(() => {
    document.documentElement.classList.toggle("zen", zen);
    return () => document.documentElement.classList.remove("zen");
  }, [zen]);
  // one layer at a time: the palette replaces the help overlay
  useEffect(() => { if (paletteOpen) useShell.getState().setHelp(false); }, [paletteOpen]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  return (
    <>
      <style>{SHELL_CSS}</style>
      {help && <HelpOverlay onClose={() => useShell.getState().setHelp(false)} onRun={(s) => { useShell.getState().setHelp(false); if (s.id !== "help" && s.id !== "escape") run(s); }} />}
      {zen && createPortal(
        <button type="button" onClick={() => useShell.getState().setZen(false)} aria-label="Leave zen mode"
          className="fixed right-3 top-3 z-[45] flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-xs text-muted opacity-40 shadow-e1 backdrop-blur transition-opacity hover:opacity-100 focus-visible:opacity-100">
          <Minimize2 aria-hidden className="size-3.5" />Exit zen <kbd className="kbd">Esc</kbd>
        </button>, document.body)}
      {createPortal(
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 z-[90] flex justify-center px-4" style={{ bottom: "calc(var(--tabbar-h, 0px) + 1.5rem)" }}>
          {toast && <div key={toast.key} className="vani-kbd-toast glass-strong flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 text-sm text-ink">{toast.body}</div>}
        </div>, document.body)}
    </>
  );
}

const ChordHint = ({ prefix }: { prefix: string }) => (
  <>
    <kbd className="kbd">{prefix}</kbd><span aria-hidden className="tracking-widest text-faint">…</span>
    <span className="text-muted">go to — press a letter</span>
    <span className="hidden items-center gap-1.5 text-faint sm:flex">· <kbd className="kbd">?</kbd> lists them</span>
  </>
);

/* ------------------------------------------------------------------ "?" overlay */
const Keys = ({ s }: { s: Shortcut }) => (
  <span className="flex shrink-0 items-center gap-1">
    {[s.keys, ...(s.also ?? [])].map((seq, i) => (
      <Fragment key={i}>
        {i > 0 && <span className="px-0.5 text-[10px] text-faint">or</span>}
        {seq.map((k, j) => <Fragment key={j}>{j > 0 && <span className="text-[10px] text-faint">then</span>}<kbd className="kbd">{k}</kbd></Fragment>)}
      </Fragment>
    ))}
  </span>
);

function HelpOverlay({ onClose, onRun }: { onClose: () => void; onRun: (s: Shortcut) => void }) {
  const [q, setQ] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // hand focus back on close — unless the chosen shortcut has already put it somewhere (a reading block, a new page)
  useEffect(() => {
    const before = document.activeElement;
    return () => { if ((!document.activeElement || document.activeElement === document.body) && before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  const groups = useMemo(() => {
    const tokens = fold(q).split(/\s+/).filter(Boolean);
    const hit = (s: Shortcut) => { const hay = fold(`${s.label} ${s.group} ${[s.keys, ...(s.also ?? [])].map((k) => k.join(" ")).join(" ")}`); return tokens.every((t) => hay.includes(t)); };
    return GROUPS.map((group) => ({ group, items: SHORTCUTS.filter((s) => s.group === group && hit(s)) })).filter((g) => g.items.length);
  }, [q]);
  const first = q.trim() ? groups[0]?.items[0] : undefined;
  return createPortal(
    <div className="vani-kbd-scrim fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-3 pt-[max(0.75rem,9vh)] backdrop-blur-[3px]" style={{ background: "var(--scrim, rgb(0 0 0 / 0.5))" }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={(e) => trapTab(e, panel.current)}
        className="vani-kbd-panel glass-strong flex max-h-[min(86dvh,46rem)] w-[min(100%,46rem)] flex-col overflow-hidden rounded-2xl text-ink">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Keyboard aria-hidden className="size-4" /></span>
          <div className="min-w-0 shrink-0">
            <h2 id={titleId} className="font-display text-lg font-semibold leading-tight tracking-tight">Keyboard shortcuts</h2>
            <p className="hidden text-xs text-faint sm:block">Press a key anywhere outside a text field</p>
          </div>
          <label className="ml-auto flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors focus-within:border-[var(--ring,var(--accent))] sm:max-w-56">
            <Search aria-hidden className="size-4 shrink-0 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus spellCheck={false} placeholder="Filter…" aria-label="Filter shortcuts"
              onKeyDown={(e) => { if (e.key === "Enter" && first) { e.preventDefault(); onRun(first); } }}
              className="h-full w-full min-w-0 bg-transparent text-ink outline-none placeholder:text-faint" />
          </label>
          <kbd className="kbd hidden sm:inline-flex">Esc</kbd>
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
          {groups.length === 0 && <p className="px-2 py-10 text-center text-sm text-muted">No shortcut matches “{q.trim()}”.</p>}
          <div className="gap-x-6 sm:columns-2">
            {groups.map(({ group, items }) => (
              <section key={group} aria-label={group} className="mb-4 break-inside-avoid">
                <h3 className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">{group}</h3>
                <ul>
                  {items.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => onRun(s)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-muted transition-colors hover:bg-[var(--hover)] hover:text-ink focus-visible:bg-[var(--hover)] focus-visible:text-ink">
                        <span className="min-w-0 truncate">{s === first ? <span className="text-ink">{s.label}</span> : s.label}</span>
                        <Keys s={s} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[11px] text-faint">
          <span className="flex items-center gap-1.5"><kbd className="kbd">g</kbd> waits a moment for its second key</span>
          <span className="hidden sm:inline">Shortcuts pause while you type</span>
          {first && <span className="ml-auto flex items-center gap-1.5"><kbd className="kbd">↵</kbd> runs “{first.label}”</span>}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* Injected here because the shell cannot edit index.css. */
const SHELL_CSS = `
html.zen { --tabbar-h: 0px; }
html.zen [data-shell="header"], html.zen [data-shell="footer"], html.zen [data-shell="tabbar"],
html.zen header.sticky:not(main header), html.zen footer:not(main footer):not([role="dialog"] footer) { display: none !important; }
[data-kbd-block] { outline: 2px solid var(--ring, var(--accent)) !important; outline-offset: 6px; }
@keyframes vani-kbd-rise { from { opacity: 0; transform: translateY(6px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes vani-kbd-pop { from { opacity: 0; transform: translateY(-8px) scale(.985); } to { opacity: 1; transform: none; } }
@keyframes vani-kbd-fade { from { opacity: 0; } to { opacity: 1; } }
.vani-kbd-toast { animation: vani-kbd-rise .16s cubic-bezier(.16,1,.3,1); }
.vani-kbd-panel { animation: vani-kbd-pop .18s cubic-bezier(.16,1,.3,1); }
.vani-kbd-scrim { animation: vani-kbd-fade .16s ease-out; }
@media (prefers-reduced-motion: reduce) { .vani-kbd-toast, .vani-kbd-panel, .vani-kbd-scrim { animation: none; } }
`;
