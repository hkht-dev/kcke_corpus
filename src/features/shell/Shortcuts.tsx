/**
 * Global keyboard navigation (mounted once in the layout) and the "?" help overlay.
 *
 * SHORTCUTS is the single source of truth: the key dispatcher is built from it and the overlay renders it, so the
 * two cannot drift. Shortcuts stand down while the reader types, while a modifier other than Shift is held, inside
 * dialogs / menus / sliders, and whenever a page-level handler has already dealt with the key.
 *
 * Keys a page handles itself (← → on a verse, f on a talk …) are listed in the overlay under "On this page": the page
 * names them with `usePageKeys(KEYS)` next to its own handler.
 *
 * The reader can turn every single-character shortcut off (WCAG 2.1.4) — the switch is in the overlay and in the
 * header's display menu (`<ShortcutsSwitch/>`). While they are off, a letter, figure or sign typed outside a text field
 * reaches no window-level handler at all: neither the shortcuts here nor the keys the pages add. Esc, the arrow keys,
 * Enter, Space and ⌘K / Ctrl+K keep working.
 */
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate, type NavigateFunction } from "react-router-dom";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Keyboard, Minimize2, Search } from "lucide-react";
import { getJSON, indexUrl } from "@/lib/data";
import { fold, to, verseLabel } from "@/lib/refs";
import { kgTo } from "@/lib/kg";
import { inLens, usePrefs, useTimeLens, useUi, type Theme } from "@/lib/store";
import type { LectureStub, LetterStub, Manifest, ProseBook, VerseChapter, VerseToc } from "@/lib/types";
import { activeNav, NAV_GROUPS } from "@/components/shell/nav";
import { cn } from "@/lib/cn";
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
  { id: "random", keys: ["r"], label: "Open a text at random: verse, talk, letter, chapter or song", group: "General" },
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

/** Each destination is called what the site menu calls it (src/components/shell/nav.ts), so the two never differ. */
const MENU_NAME = new Map<string, string>(NAV_GROUPS.flatMap((g) => g.items.map((i) => [i.to, i.label] as [string, string])));
const go = (key: string, href: string, label = MENU_NAME.get(href) ?? href): Shortcut => ({ id: `go-${key}`, keys: ["g", key], label, group: "Go to", href });
const GO: Shortcut[] = [
  go("h", to.home(), "Home"), go("r", to.library()), go("b", to.proseBooks()), go("n", to.songs()), go("t", to.lectures()),
  go("q", to.qa()), go("l", to.letters()), go("i", to.timeline()), go("g", to.globe()), go("p", to.people()),
  go("d", to.dictionary()), go("s", to.slokas()), go("j", to.journeys()), go("e", to.explore()), go("o", to.today()),
  go("k", kgTo.hub()), go("m", to.me()),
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
/** How long a chord's first key ("g") waits for its second. */
const CHORD_MS = 1600;
const THEMES: Theme[] = ["light", "sepia", "dark"];

/* ------------------------------------------------------------------ the reader's switch (WCAG 2.1.4) */
/** Single-character shortcuts on (the default) or off; kept on this device. */
export const useShortcutPrefs = create<{ singleKeys: boolean; setSingleKeys: (on: boolean) => void }>()(persist((set) => ({
  singleKeys: true, setSingleKeys: (singleKeys) => set({ singleKeys }),
}), { name: "vani-shortcuts" }));
/** A letter, figure, sign or punctuation mark typed without Ctrl, ⌘ or Alt — what the switch turns off. Space is not one. */
const isCharacterKey = (e: KeyboardEvent) => e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey;
const keysOff = () => !useShortcutPrefs.getState().singleKeys;
/** A key sequence made only of such characters ("t", "g h", "?") stops working while the switch is off; "Esc", "←" do not. */
const isCharacterSequence = (seq: readonly string[]) => seq.every((k) => k.length === 1);

/** The switch itself, for the overlay and for the display menu in the header. */
export function ShortcutsSwitch({ className, note = true }: { className?: string; note?: boolean }) {
  const on = useShortcutPrefs((s) => s.singleKeys), set = useShortcutPrefs((s) => s.setSingleKeys);
  const noteId = useId();
  return (
    <div className={className}>
      <button type="button" role="switch" aria-checked={on} aria-describedby={note ? noteId : undefined} onClick={() => set(!on)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl text-left text-sm text-ink sm:min-h-9">
        <span className="font-medium">Single-key shortcuts</span>
        <span className="flex items-center gap-2 text-xs text-muted">
          {on ? "On" : "Off"}
          <span aria-hidden className={cn("relative h-5 w-9 rounded-full border transition-colors", on ? "border-accent/60 bg-accent-soft" : "border-line-strong bg-raised")}>
            <span className={cn("absolute top-0.5 size-3.5 rounded-full transition-all", on ? "left-[1.05rem] bg-accent" : "left-0.5 bg-muted")} />
          </span>
        </span>
      </button>
      {note && (
        <p id={noteId} className="mt-0.5 text-xs leading-snug text-faint">
          {on ? "Keys such as t, r, j, / and ? work anywhere outside a text field." : "Letters and signs do nothing outside a text field. Esc, the arrow keys and ⌘K still work."}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ keys a page adds */
/** A key that one page handles itself, for the "?" list. `keys` as in Shortcut: ["f"], ["←"], or a chord. */
export interface PageKey { keys: readonly string[]; also?: readonly (readonly string[])[]; label: string }
const usePageKeyLists = create<{ lists: (readonly PageKey[])[] }>(() => ({ lists: [] }));
/**
 * List the keys this page handles itself in the "?" overlay ("On this page"), for as long as the page is mounted.
 * Pass a constant (a module-level array, or one made with useMemo): a new array on every render re-registers it.
 */
export function usePageKeys(keys: readonly PageKey[] | null | undefined) {
  useEffect(() => {
    if (!keys?.length) return;
    usePageKeyLists.setState((s) => ({ lists: [...s.lists, keys] }));
    return () => usePageKeyLists.setState((s) => ({ lists: s.lists.filter((l) => l !== keys) }));
  }, [keys]);
}

/* ------------------------------------------------------------------ shell state */
/** What had focus when the overlay was asked to open — noted here, before its filter box takes focus. */
let helpOpener: Element | null = null;
const useShell = create<{ help: boolean; zen: boolean; setHelp: (help: boolean) => void; setZen: (zen: boolean) => void }>((set, get) => ({
  help: false, zen: false,
  setHelp: (help) => { if (help && !get().help && typeof document !== "undefined") helpOpener = document.activeElement; set({ help }); },
  setZen: (zen) => set({ zen }),
}));
/** Open the shortcuts overlay from anywhere — a footer link, a menu item, a palette command. */
export const openShortcutsHelp = () => useShell.getState().setHelp(true);
/** Run a shortcut's action by its id from elsewhere — the palette's commands ("random", "zen", "bigger", "smaller").
 *  False for an unknown id, and while the dispatcher is not mounted. */
let runner: ((id: string) => boolean) | null = null;
export const runShortcut = (id: string): boolean => runner?.(id) ?? false;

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
/** A block's own scroll margin (and the inline value to put back), noted when the dispatcher first marks it. */
const ownMargin = new WeakMap<HTMLElement, { inline: string; px: number }>();
/** Where `el` really comes to rest when scrolled to: the landing line, or lower when the page gives it a larger scroll
 *  margin of its own. Every comparison in stepBlock uses this line: measured against the general one, a block that
 *  rested a little higher (a song's stanza) was taken again and again for "the block above". */
function restingLine(el: HTMLElement, line: number): number {
  const own = ownMargin.get(el)?.px ?? (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  return Math.max(line, Math.round(own));
}
function unmark(el: HTMLElement) {
  el.removeAttribute("data-kbd-block");
  if (el.hasAttribute("data-kbd-tab")) { el.removeAttribute("tabindex"); el.removeAttribute("data-kbd-tab"); }
  const m = ownMargin.get(el);
  if (m) { el.style.scrollMarginTop = m.inline; ownMargin.delete(el); }
}
/** Ring + focus (so Tab and screen readers continue from here); while marked, the block rests on its resting line. */
function mark(el: HTMLElement, line: number, cur: { current: HTMLElement | null }) {
  if (cur.current && cur.current !== el) unmark(cur.current);
  cur.current = el;
  el.setAttribute("data-kbd-block", "");
  if (!el.hasAttribute("tabindex")) { el.setAttribute("tabindex", "-1"); el.setAttribute("data-kbd-tab", ""); }
  if (!ownMargin.has(el)) ownMargin.set(el, { inline: el.style.scrollMarginTop, px: parseFloat(getComputedStyle(el).scrollMarginTop) || 0 });
  el.style.scrollMarginTop = `${restingLine(el, line)}px`;
  el.focus({ preventScroll: true });
}
function stepBlock(dir: 1 | -1, cur: { current: HTMLElement | null }) {
  const behavior: ScrollBehavior = prefersReducedMotion() ? "instant" : "smooth";
  const page = () => window.scrollBy({ top: dir * Math.round(window.innerHeight * 0.8), behavior });
  const blocks = readingBlocks();
  if (!blocks.length) { page(); return; }
  const line = landingLine(), top = (el: HTMLElement) => el.getBoundingClientRect().top, rest = (el: HTMLElement) => restingLine(el, line);
  // continue from the marked block while it is still on screen; otherwise from whatever sits at its resting line
  let i = cur.current ? blocks.indexOf(cur.current) : -1;
  if (i >= 0) { const r = blocks[i].getBoundingClientRect(); if (r.bottom < line || r.top > window.innerHeight) i = -1; }
  let target: HTMLElement | undefined;
  if (dir > 0) {
    const at = i >= 0 ? i : blocks.findIndex((b) => { const r = b.getBoundingClientRect(), l = rest(b); return r.top <= l + 4 && r.bottom > l + 4; });
    // more of this block lies below the fold: read on inside it instead of skipping to the next one
    if (at >= 0 && blocks[at].getBoundingClientRect().bottom > window.innerHeight + 8) { page(); return; }
    target = at >= 0 ? blocks[at + 1] : blocks.find((b) => top(b) > rest(b) + 4);
  } else if (i >= 0) target = top(blocks[i]) < rest(blocks[i]) - 4 ? blocks[i] : blocks[i - 1];
  else for (let j = blocks.length - 1; j >= 0; j--) if (top(blocks[j]) < rest(blocks[j]) - 4) { target = blocks[j]; break; }
  if (!target) { page(); return; }
  mark(target, line, cur);
  target.scrollIntoView({ behavior, block: "start" });
}

/* ------------------------------------------------------------------ u : up one level */
function goUp(navigate: NavigateFunction, say: Say) {
  const path = (p: string) => p.replace(/\/+$/, "") || "/";
  const here = path(location.pathname);
  if (here === "/") { say("Already at the top"); return; }
  const elsewhere = (nav: Element | null) => (nav ? Array.from(nav.querySelectorAll<HTMLAnchorElement>("a[href]")) : [])
    .filter((a) => a.origin === location.origin && (path(a.pathname) !== here || (!!a.search && a.search !== location.search)));
  // The breadcrumb trail: an explicitly labelled one, else the unlabelled nav that PageHeader renders. Other navs inside
  // <main> (previous / next, segment rails, section tabs) carry an aria-label and are not "up".
  const trail = [document.querySelector('main nav[aria-label*="readcrumb" i]'), document.querySelector("main header nav:not([aria-label])"), document.querySelector("main nav:not([aria-label])")]
    .map(elsewhere).find((links) => links.length);
  if (trail) { const a = trail[trail.length - 1]; navigate(a.pathname + a.search + a.hash); return; }
  // No trail on this page: the menu entry it belongs to, else the home page. Never back in history — "up" must not lead
  // to wherever the reader happened to come from.
  const section = activeNav(here);
  navigate(section && path(section) !== here ? section : to.home());
}

/* ------------------------------------------------------------------ r : a text at random */
const index = <R,>(file: string) => ({ queryKey: ["index", file], queryFn: () => getJSON<R>(indexUrl(file)), staleTime: Infinity, gcTime: 30 * 60_000 });
const fetchIndex = <R,>(qc: QueryClient, file: string) => qc.fetchQuery(index<R>(file));
/** The songs feature keeps its index under its own key (src/features/songs/lib.ts useSongIndex): shared, not fetched twice. */
const fetchSongs = (qc: QueryClient) => qc.fetchQuery({ queryKey: ["songs", "index"], queryFn: () => getJSON<{ songs: { id: string; t: string }[] }>(indexUrl("songs/index.json")), staleTime: Infinity, gcTime: 30 * 60_000 });
const any = <X,>(xs: readonly X[]) => xs[Math.floor(Math.random() * xs.length)];
/** One of `xs`, each as likely as its weight. */
function weighted<X>(xs: readonly X[], w: (x: X) => number): X | undefined {
  let r = Math.random() * xs.reduce((s, x) => s + Math.max(0, w(x)), 0);
  for (const x of xs) if ((r -= Math.max(0, w(x))) < 0) return x;
  return xs[xs.length - 1];
}
/** A date known only to its year or month ("1972", "1972-02") is inside the lens when that period touches it — the
 *  lists' own rule (features/lectures/lib.ts talkInLens, features/letters/lib.ts inLensLoose). */
function datedInLens(l: { d: string | null; dp?: string }, lens: { from: string | null; to: string | null }): boolean {
  if (l.d) return inLens(l.d, lens);
  if (!l.dp) return false;
  const month = l.dp.length > 4, start = month ? `${l.dp}-01` : `${l.dp}-01-01`, end = month ? `${l.dp}-31` : `${l.dp}-12-31`;
  return (!lens.to || start <= lens.to) && (!lens.from || end >= lens.from);
}
/** Prose files this short are title pages and headings, not something to read. */
const MIN_CHAPTER_WORDS = 150;
type Hit = { href: string; label: string; kind: string };
type Kind = "verse" | "talk" | "letter" | "chapter" | "song";
/**
 * Any text of the library, each equally likely: the collection is weighted by its number of texts (index/manifest.json),
 * then one text is drawn from it — a verse from the whole canon (book by its verses, chapter by its verses), a talk
 * (each recording once), a letter, a chapter of a prose book, a song. While the time lens is set only the dated
 * collections take part, talks and letters inside the period. Only the list that is drawn from is fetched.
 */
async function pickRandom(qc: QueryClient): Promise<Hit | null> {
  const lens = useTimeLens.getState();
  if (lens.from || lens.to) {
    const [talks, letters] = await Promise.all([fetchIndex<LectureStub[]>(qc, "lectures.json"), fetchIndex<LetterStub[]>(qc, "letters.json")]);
    const L = talks.filter((l) => !l.dupOf && datedInLens(l, lens)), T = letters.filter((l) => datedInLens(l, lens));
    const pool = weighted([{ k: "talk" as const, n: L.length }, { k: "letter" as const, n: T.length }], (x) => x.n);
    if (!pool?.n) return null;
    if (pool.k === "talk") { const l = any(L); return { href: to.lecture(l.id), label: l.t, kind: "Talk" }; }
    const l = any(T); return { href: to.letter(l.id), label: `To ${l.to}`, kind: "Letter" };
  }
  const m = await fetchIndex<Manifest>(qc, "manifest.json");
  const c = m.counts;
  // files = verses + talks + letters + prose files + songs (types.ts): the songs are the rest when not counted apart
  const songs = c.songs ?? Math.max(0, c.files - c.verses - c.lectures - c.letters - c.bookChapters);
  const kinds: { k: Kind; n: number }[] = [{ k: "verse", n: c.verses }, { k: "talk", n: c.lectures }, { k: "letter", n: c.letters }, { k: "chapter", n: c.bookChapters }, { k: "song", n: songs }];
  const k = weighted(kinds, (x) => x.n)?.k ?? "verse";
  if (k === "verse") {
    const book = weighted(m.verseBooks, (b) => b.verses)?.book ?? "BG";
    const toc = await fetchIndex<VerseToc>(qc, `verses/toc/${book}.json`);
    const div = weighted(toc.groups.flatMap((g) => g.divisions), (d) => d.count);
    if (!div) return null;
    const ch = await fetchIndex<VerseChapter>(qc, `verses/ch/${div.key}.json`);
    const v = any(ch.verses);
    return v ? { href: to.verse(v.id), label: verseLabel(v.id), kind: "Verse" } : null;
  }
  if (k === "talk") { const l = any((await fetchIndex<LectureStub[]>(qc, "lectures.json")).filter((x) => !x.dupOf)); return { href: to.lecture(l.id), label: l.t, kind: "Talk" }; }
  if (k === "letter") { const l = any(await fetchIndex<LetterStub[]>(qc, "letters.json")); return { href: to.letter(l.id), label: `To ${l.to}`, kind: "Letter" }; }
  if (k === "chapter") {
    const books = await fetchIndex<ProseBook[]>(qc, "books.json");
    const ch = any(books.flatMap((b) => b.chapters.filter((x) => x.wc >= MIN_CHAPTER_WORDS).map((x) => ({ b, x }))));
    return ch ? { href: to.proseChapter(ch.b.code, ch.x.id), label: `${ch.b.title} · ${ch.x.title}`, kind: "Chapter" } : null;
  }
  const s = any((await fetchSongs(qc)).songs);
  return s ? { href: to.song(s.id), label: s.t, kind: "Song" } : null;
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
  const drawing = useRef(false);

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
        if (drawing.current) return;
        drawing.current = true;
        // a list that is not on the device yet takes a moment: say so instead of seeming to ignore the key
        const slow = window.setTimeout(() => say("Choosing a text at random…", 0), 250);
        void pickRandom(qc).then((hit) => {
          window.clearTimeout(slow);
          if (!hit) { const l = useTimeLens.getState(); say(l.from || l.to ? "No talk or letter inside the time lens" : "Nothing to draw from yet — try again in a moment"); return; }
          navigate(hit.href);
          say(<><span className="text-muted">{hit.kind} at random ·</span> <b className="max-w-[60vw] truncate font-semibold">{hit.label}</b></>, 2200);
        }, () => { window.clearTimeout(slow); say("The library could not be reached — try again in a moment", 2600); })
          .finally(() => { drawing.current = false; });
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
  useEffect(() => {
    runner = (id) => { const s = SHORTCUTS.find((x) => x.id === id); if (s) run(s); return !!s; };
    return () => { runner = null; };
  }, [run]);

  /* ---- the dispatcher ---- */
  useEffect(() => {
    let layerAtPress = false;
    const endChord = () => { const c = chord.current; if (!c) return false; window.clearTimeout(c.timer); chord.current = null; hush(); return true; };

    // Bubble phase, last in line: single keys, and the first key of a chord. A page that handles a key itself (j / k on
    // talk and chapter pages, the result list on the search page) calls preventDefault, and the shortcut stands down.
    const act = (e: KeyboardEvent) => {
      if (e.isComposing || e.key === "Shift") return;
      if (e.key === "Escape") {
        // zen — unless the key press belonged to a dialog, a field, or another handler
        if (useShell.getState().zen && !layerAtPress && !e.defaultPrevented && !isTypingTarget(e.target)) useShell.getState().setZen(false);
        return;
      }
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target) || isWidgetTarget(e.target) || layerOpen('[aria-modal="true"]')) return;
      if (keysOff() && isCharacterKey(e)) return;
      const k = norm(e.key);
      if (CHORD.has(k)) {
        e.preventDefault();
        if (e.repeat) return;
        chord.current = { prefix: k, timer: window.setTimeout(() => { chord.current = null; hush(); }, CHORD_MS) };
        say(<ChordHint prefix={k} />, 0);
        return;
      }
      const s = SINGLE.get(k);
      if (!s || (e.repeat && !s.repeat)) return;
      e.preventDefault();
      run(s);
    };
    // Capture phase, before anyone else: (1) move `act` to the end of window's listeners so that it runs after every
    // page-level handler and can honour their preventDefault; (2) take the second key of a pending chord, so that no page
    // mistakes it for a key of its own ("g j" is Journeys, not the next segment of a talk); (3) note what Esc is about to meet.
    const pre = (e: KeyboardEvent) => {
      window.removeEventListener("keydown", act);
      window.addEventListener("keydown", act);
      if (e.isComposing || e.key === "Shift") return;
      if (chord.current) {
        const prefix = chord.current.prefix;
        endChord();
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return; }      // Esc cancels the chord, nothing more
        if (!e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target)) {
          const s = CHORD.get(prefix)?.get(norm(e.key));
          if (s) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) run(s); return; }
          // a stray second key cancels the chord and does nothing else ("?" still explains; Tab, arrows and Space keep their use)
          if (e.key.length === 1 && e.key !== " " && SINGLE.get(norm(e.key))?.id !== "help") { e.stopPropagation(); return; }
        }
      }
      if (e.key === "Escape") {
        if (useShell.getState().help) { e.preventDefault(); e.stopPropagation(); useShell.getState().setHelp(false); return; }   // the overlay is the top layer
        layerAtPress = layerOpen('[role="dialog"], [aria-modal="true"]');
      }
    };
    // Switched off: a character typed outside a text field goes no further than the document. Every component has had
    // it by then (React listens on its root, below the document), so a list or a menu that has focus keeps its own keys;
    // what it no longer reaches are the listeners on window — the shortcuts here and the single keys the pages add.
    const silence = (e: KeyboardEvent) => { if (keysOff() && !e.isComposing && isCharacterKey(e) && !isTypingTarget(e.target)) e.stopPropagation(); };
    // the ring follows focus: it goes when the reader clicks or tabs elsewhere
    const blur = (e: FocusEvent) => { if (e.target === block.current && block.current) unmark(block.current); };
    window.addEventListener("keydown", pre, true);
    window.addEventListener("keydown", act);
    document.addEventListener("keydown", silence);
    document.addEventListener("focusout", blur);
    return () => {
      window.removeEventListener("keydown", pre, true);
      window.removeEventListener("keydown", act);
      document.removeEventListener("keydown", silence);
      document.removeEventListener("focusout", blur);
      endChord();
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
/** The keys of one row; a sequence made of characters is shown faded while the switch is off. */
const Keys = ({ s, off }: { s: { keys: readonly string[]; also?: readonly (readonly string[])[] }; off: boolean }) => (
  <span className="flex shrink-0 items-center gap-1">
    {[s.keys, ...(s.also ?? [])].map((seq, i) => (
      <Fragment key={i}>
        {i > 0 && <span className="px-0.5 text-[10px] text-faint">or</span>}
        <span className={cn("flex items-center gap-1", off && isCharacterSequence(seq) && "opacity-45")}>
          {seq.map((k, j) => <Fragment key={j}>{j > 0 && <span className="text-[10px] text-faint">then</span>}<kbd className="kbd">{k}</kbd></Fragment>)}
        </span>
      </Fragment>
    ))}
  </span>
);
const ROW = "flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-sm text-muted";

function HelpOverlay({ onClose, onRun }: { onClose: () => void; onRun: (s: Shortcut) => void }) {
  const [q, setQ] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const off = !useShortcutPrefs((s) => s.singleKeys);
  const lists = usePageKeyLists((s) => s.lists);
  // hand focus back on close — unless the chosen shortcut has already put it somewhere (a reading block, a new page)
  useEffect(() => {
    const before = helpOpener;
    return () => { if ((!document.activeElement || document.activeElement === document.body) && before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  const { here, groups } = useMemo(() => {
    const tokens = fold(q).split(/\s+/).filter(Boolean);
    const hit = (s: { label: string; keys: readonly string[]; also?: readonly (readonly string[])[] }, group: string) => {
      const hay = fold(`${s.label} ${group} ${[s.keys, ...(s.also ?? [])].map((k) => k.join(" ")).join(" ")}`);
      return tokens.every((t) => hay.includes(t));
    };
    const seen = new Set<string>();
    const pageKeys = lists.flat().filter((k) => !seen.has(k.label) && !!seen.add(k.label));
    return {
      here: pageKeys.filter((k) => hit(k, "On this page")),
      groups: GROUPS.map((group) => ({ group, items: SHORTCUTS.filter((s) => s.group === group && hit(s, group)) })).filter((g) => g.items.length),
    };
  }, [q, lists]);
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
        <ShortcutsSwitch className="border-b border-line px-4 py-2" />

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
          {groups.length === 0 && here.length === 0 && <p className="px-2 py-10 text-center text-sm text-muted">No shortcut matches “{q.trim()}”.</p>}
          <div className="gap-x-6 sm:columns-2">
            {here.length > 0 && (
              <section aria-label="On this page" className="mb-4 break-inside-avoid">
                <h3 className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">On this page</h3>
                <ul>{here.map((k) => <li key={k.label} className={ROW}><span className="min-w-0 truncate">{k.label}</span><Keys s={k} off={off} /></li>)}</ul>
              </section>
            )}
            {groups.map(({ group, items }) => (
              <section key={group} aria-label={group} className="mb-4 break-inside-avoid">
                <h3 className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">{group}</h3>
                <ul>
                  {items.map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => onRun(s)} className={cn(ROW, "transition-colors hover:bg-[var(--hover)] hover:text-ink focus-visible:bg-[var(--hover)] focus-visible:text-ink")}>
                        <span className="min-w-0 truncate">{s === first ? <span className="text-ink">{s.label}</span> : s.label}</span>
                        <Keys s={s} off={off} />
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
          <span className="hidden sm:inline">Shortcuts pause while you type · a row runs when clicked</span>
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
