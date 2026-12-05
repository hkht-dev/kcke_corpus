/**
 * Global ⌘K palette (useUi().paletteOpen). Owned by the search feature.
 * Reference jumps · section navigation · commands (themes, keyboard shortcuts) · people / places / books / songs lookup ·
 * live full-text hits · recents. Order matters, because Enter takes the first row: a reference, then whatever the
 * typed text names — a section or a command — then the lookups, and only then "search the texts for …".
 * Nothing heavy is loaded until the palette is opened for the first time.
 */
import { useEffect, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import {
  Activity, ArrowRight, Bookmark, BookMarked, BookOpen, Braces, BrainCircuit, CalendarDays, Check, CodeXml, Compass, CornerDownLeft, Database, Earth, FileText, Highlighter, History, House, Info,
  Keyboard, Languages, Library, LoaderCircle, Mail, MapPin, MapPinned, MessageCircleQuestion, MicVocal, Moon, Music, Network, Orbit, Palette, Route, ScrollText, Search, Shapes, Sparkles, Sun, TextSearch, User, Users, Waypoints,
} from "lucide-react";
import { usePrefs, useUi, type Theme } from "@/lib/store";
import { getJSON, indexUrl } from "@/lib/data";
import { BOOK_TITLES, fmtDate, fold, to } from "@/lib/refs";
import type { PersonStub, Place, ProseBook } from "@/lib/types";
import { cn } from "@/lib/cn";
import { KIND_META, SearchIndexMissing, bestOfEachKind, exactTitleFirst, hitHref, keptKindIndex, kindIndexSoon, kindOf, loadKindIndex, loadPagefind, pagefindSearch, type Kind, type PagefindDoc } from "@/features/search/pagefind";
import { parseRef, resolveRef, useRefsFile, useSongsFile } from "@/features/search/refparse";
import { planQuery } from "@/features/search/deva";
import { kgTo } from "@/lib/kg";
import { songTo } from "@/features/songs/lib";
import { openShortcutsHelp } from "@/features/shell/Shortcuts";

type IconKey = "nav" | "verse" | "chapter" | "day" | "person" | "place" | "book" | "talk" | "letter" | "song" | "search";
type Icon = ComponentType<{ className?: string }>;
const ICONS: Record<IconKey, Icon> = { nav: ArrowRight, verse: BookOpen, chapter: Library, day: CalendarDays, person: User, place: MapPin, book: BookMarked, talk: MicVocal, letter: Mail, song: Music, search: TextSearch };
const KIND_ICON: Record<Kind, IconKey> = { Verse: "verse", Talk: "talk", Letter: "letter", Book: "book", Song: "song" };

interface Entry {
  id: string;
  label: string;
  sub?: string;
  href: string;
  icon: IconKey;
  hint?: string;      // right-aligned note
  keywords?: string;
}

/* ------------------------------------------------------------------ recents */
const RECENT_KEY = "vani-palette-recent";
const MAX_RECENT = 8;
type Recent = Pick<Entry, "label" | "sub" | "href" | "icon">;
function readRecent(): Recent[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((r) => r && typeof r.href === "string" && typeof r.label === "string").slice(0, MAX_RECENT) : [];
  } catch { return []; }
}
function pushRecent(e: Recent): Recent[] {
  const next = [{ label: e.label, sub: e.sub, href: e.href, icon: e.icon }, ...readRecent().filter((r) => r.href !== e.href)].slice(0, MAX_RECENT);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}

/* ------------------------------------------------------------------ static commands */
/** `more` entries are offered only when the typed text matches them, to keep the opening list short. */
const NAV: (Omit<Entry, "id" | "icon"> & { Icon: Icon; more?: boolean })[] = [
  { label: "Home", href: to.home(), Icon: House, keywords: "start atlas" },
  { label: "Scriptures", sub: "Verse-by-verse library", href: to.library(), Icon: Library, keywords: "read verses library sastra" },
  { label: BOOK_TITLES.BG, sub: "700 verses · 18 chapters", href: to.book("BG"), Icon: BookOpen, keywords: "bg gita bhagavad" },
  { label: BOOK_TITLES.SB, sub: "Cantos 1–10", href: to.book("SB"), Icon: BookOpen, keywords: "sb bhagavatam bhagavata purana" },
  { label: BOOK_TITLES.CC, sub: "Ādi · Madhya · Antya", href: to.book("CC"), Icon: BookOpen, keywords: "cc caitanya caritamrta" },
  { label: BOOK_TITLES.ISO, href: to.book("ISO"), Icon: BookOpen, keywords: "iso isopanisad upanisad" },
  { label: BOOK_TITLES.NOI, href: to.book("NOI"), Icon: BookOpen, keywords: "noi upadesamrta" },
  { label: "Books", sub: "Prose books, chapter by chapter", href: to.proseBooks(), Icon: BookMarked, keywords: "prose krsna book nectar of devotion" },
  { label: "Songs", sub: "Vaiṣṇava songbook: lyrics, word-for-word, translation", href: songTo.library(), Icon: Music, keywords: "bhajan bhajans kirtan kirtana songbook gitavali saranagati prarthana vaishnava acaryas lyrics" },
  { label: "Songbooks", sub: "Songs book by book", href: songTo.library("books"), Icon: Music, keywords: "songs books gitavali saranagati kalyana kalpataru", more: true },
  { label: "Song authors", sub: "Songs by ācārya and poet", href: songTo.library("authors"), Icon: Music, keywords: "songs authors bhaktivinoda narottama acaryas poets", more: true },
  { label: "Talks", sub: "Lectures, conversations, morning walks", href: to.lectures(), Icon: MicVocal, keywords: "lectures classes conversations walks audio" },
  { label: "Q&A", sub: "Questions asked, and how they were answered", href: to.qa(), Icon: MessageCircleQuestion, keywords: "qa q & a questions answers asked" },
  { label: "Letters", sub: "Correspondence 1947–1977", href: to.letters(), Icon: Mail, keywords: "correspondence mail" },
  { label: "People", sub: "Disciples, correspondents, guests", href: to.people(), Icon: Users, keywords: "persons devotees recipients speakers" },
  { label: "Network", sub: "Who wrote to and spoke with whom", href: to.network(), Icon: Network, keywords: "people network graph connections relationships social" },
  { label: "Constellation", sub: "Everything connected to one verse, person or place", href: to.constellation(), Icon: Orbit, keywords: "network graph connections links star map" },
  { label: "Knowledge hub", sub: "The teachings as a map of ideas", href: kgTo.hub(), Icon: BrainCircuit, keywords: "knowledge graph kg concepts ideas domains stage 4 atlas" },
  { label: "Concept galaxy", sub: "Every concept on one map", href: kgTo.atlas(), Icon: BrainCircuit, keywords: "knowledge atlas galaxy concepts map graph", more: true },
  { label: "Catalogues", sub: "Knowledge: analogies, stories, questions, instructions…", href: to.catalogues(), Icon: Shapes, keywords: "knowledge browse catalogues catalogs", more: true },
  { label: "Analogies", sub: "Knowledge catalogue", href: kgTo.catalog("analogies"), Icon: Shapes, keywords: "knowledge examples comparisons", more: true },
  { label: "Views answered", sub: "Knowledge catalogue", href: kgTo.catalog("refuted"), Icon: Shapes, keywords: "knowledge refuted views refutations mayavada arguments philosophies examined", more: true },
  { label: "Processes", sub: "Knowledge catalogue", href: kgTo.catalog("chains"), Icon: Shapes, keywords: "knowledge step by step processes reasoning logic arguments chains", more: true },
  { label: "Instructions", sub: "Knowledge catalogue", href: kgTo.catalog("instructions"), Icon: Shapes, keywords: "knowledge practice orders duties", more: true },
  { label: "Stories", sub: "Knowledge catalogue", href: kgTo.catalog("stories"), Icon: Shapes, keywords: "knowledge narratives pastimes", more: true },
  { label: "Questions", sub: "Knowledge catalogue", href: kgTo.catalog("questions"), Icon: Shapes, keywords: "knowledge questions asked answered", more: true },
  { label: "Review status", sub: "Knowledge: what a person has checked, and what is pending", href: kgTo.review(), Icon: Activity, keywords: "knowledge review status pipeline health checked pending team", more: true },
  { label: "Extraction coverage", sub: "Which texts have a knowledge file, and which are waiting", href: to.pipeline(), Icon: Activity, keywords: "pipeline coverage stage 3 stage 4 extraction knowledge files", more: true },
  { label: "Journeys", sub: "Guided paths through the teachings", href: to.journeys(), Icon: Route, keywords: "journey guided tour path story" },
  { label: "Timeline", href: to.timeline(), Icon: History, keywords: "years chronology history" },
  { label: "Globe", sub: "Where it was spoken and written", href: to.globe(), Icon: Earth, keywords: "map places world travel journey" },
  { label: "Places", sub: "Every city and temple in the record", href: to.places(), Icon: MapPinned, keywords: "cities temples locations map", more: true },
  { label: "On this day", href: to.today(), Icon: CalendarDays, keywords: "today calendar anniversary" },
  { label: "Sanskrit dictionary", sub: "Word-for-word meanings", href: to.dictionary(), Icon: Languages, keywords: "synonyms words glossary" },
  { label: "Śloka index", sub: "Verses by first line", href: to.slokas(), Icon: ScrollText, keywords: "sloka first line index verse finder" },
  { label: "Explore hub", sub: "Charts and connections", href: to.explore(), Icon: Compass, keywords: "visualisations graphs statistics citations" },
  { label: "Full-text search", href: to.search(), Icon: Search, keywords: "find query" },
  { label: "My Atlas", sub: "Reading time, bookmarks and history", href: to.me(), Icon: Bookmark, keywords: "me my library dashboard saved bookmarks notes streak" },
  { label: "Highlights", sub: "Passages you marked, as quote cards", href: to.highlights(), Icon: Highlighter, keywords: "my highlights quotes marked passages notes share" },
  { label: "Embed", sub: "Put a verse, letter or talk on your own site", href: to.embed(), Icon: CodeXml, keywords: "embeds embed widget iframe share website", more: true },
  { label: "What’s new", href: to.whatsNew(), Icon: Sparkles, keywords: "what's whats new changelog updates sync" },
  { label: "Source files", sub: "The untouched stage-3 JSON", href: to.source(""), Icon: Braces, keywords: "json raw provenance files" },
  { label: "Open data", href: to.openData(), Icon: Database, keywords: "download api dataset" },
  { label: "About", href: to.about(), Icon: Info, keywords: "bbt credits" },
];
const THEMES: { theme: Theme; label: string; Icon: Icon }[] = [
  { theme: "light", label: "Light", Icon: Sun }, { theme: "sepia", label: "Sepia", Icon: Palette }, { theme: "dark", label: "Dark", Icon: Moon },
];
/** Commands: rows that do something here instead of going somewhere. Found by name like the sections ("sepia", "dark mode", "keys"). */
interface Action { id: string; label: string; Icon: Icon; group: "Theme" | "Help"; hay: string; hint?: string }
const ACTIONS: Action[] = [
  ...THEMES.map(({ theme, label, Icon }): Action => ({ id: `theme:${theme}`, label: `${label} theme`, Icon, group: "Theme", hay: fold(`${label} theme appearance mode colour color display`) })),
  { id: "help:shortcuts", label: "Keyboard shortcuts", Icon: Keyboard, group: "Help", hay: fold("keyboard shortcuts keys hotkeys help ?"), hint: "?" },
];

/* ------------------------------------------------------------------ helpers */
/** All query tokens must occur; a hit at the start of the name (or of a word) ranks higher. 0 = no match. */
function score(hay: string, tokens: string[]): number {
  let s = 0;
  for (const t of tokens) {
    const i = hay.indexOf(t);
    if (i < 0) return 0;
    s += i === 0 ? 3 : /[\s\-(,.]/.test(hay[i - 1]) ? 2 : 1;
  }
  return s;
}
/** Song titles are matched without diacritics and punctuation: "jaya radha-madhava" = "Jaya Rādhā Mādhava". */
const songKey = (t: string) => fold(t).replace(/[^a-z0-9]+/g, " ").trim();
function top<T>(items: T[], hayOf: (x: T) => string, weightOf: (x: T) => number, tokens: string[], n: number): T[] {
  const out: [number, number, T][] = [];
  for (const it of items) { const s = score(hayOf(it), tokens); if (s) out.push([s, weightOf(it), it]); }
  return out.sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, n).map((x) => x[2]);
}
const lazyIndex = <R,>(file: string, enabled: boolean) =>
  // same query key as src/lib/data.ts, so pages that use usePeople()/usePlaces()/useBooks() share the cache
  useQuery({ queryKey: ["index", file], queryFn: () => getJSON<R>(indexUrl(file)), enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });

/** Debounced top-N full-text hits. Keeps the previous hits on screen while the next query is running. */
function useLiveHits(q: string, fallback: string | null, enabled: boolean, n = 6) {
  const [state, setState] = useState<{ q: string; docs: PagefindDoc[]; total: number; status: "idle" | "loading" | "ready" | "missing" }>({ q: "", docs: [], total: 0, status: "idle" });
  const run = useRef(0);
  useEffect(() => {
    const id = ++run.current;
    if (!enabled || q.length < 2) { setState({ q: "", docs: [], total: 0, status: "idle" }); return; }
    setState((s) => (s.status === "missing" ? s : { ...s, status: "loading" }));
    const t = setTimeout(async () => {
      try {
        // kept for a moment (pagefindSearch): "all results" opens the search page on the same words without a second search
        let res = await pagefindSearch("fast", q);
        if (!res.results.length && fallback) res = await pagefindSearch("fast", fallback);
        // one of each kind first (verse, talk, letter, book chapter, song) rather than six songs. The kind index is kept
        // between visits; on a first visit it is worked out after these first results are shown, and Pagefind's own
        // order does for this keystroke.
        const kinds = await kindIndexSoon();
        const hits = kinds ? bestOfEachKind(res.results, kinds) : res.results;
        const docs = exactTitleFirst(await Promise.all(hits.slice(0, n).map((h) => h.data())), q);
        if (id === run.current) setState({ q, docs, total: res.results.length, status: "ready" });
        if (!kinds) loadKindIndex().catch(() => {});
      } catch (e) {
        if (id === run.current) setState({ q, docs: [], total: 0, status: e instanceof SearchIndexMissing ? "missing" : "ready" });
      }
    }, 140);
    return () => clearTimeout(t);
  }, [q, fallback, enabled, n]);
  return state;
}

/* ------------------------------------------------------------------ palette */
/** What had focus when the palette was asked to open — noted in the store's own callback, before the dialog takes focus. */
let opener: Element | null = null;

export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen);
  const [opened, setOpened] = useState(false);
  useEffect(() => { if (open) setOpened(true); }, [open]);
  useEffect(() => useUi.subscribe((now, before) => { if (now.paletteOpen && !before.paletteOpen) opener = document.activeElement; }), []);
  // nothing is mounted (and nothing fetched) until the first ⌘K
  return opened || open ? <PaletteDialog /> : null;
}

function PaletteDialog() {
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPaletteOpen);
  const { theme, setTheme } = usePrefs();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<Recent[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  /** false once a row has been chosen: the reader is on their way somewhere, focus is not put back */
  const dismissed = useRef(true);
  useEffect(() => {
    if (open) { dismissed.current = true; setRecent(readRecent()); loadPagefind().catch(() => {}); keptKindIndex().catch(() => {}); return; }
    setQ("");
    // Closed without choosing (Esc, a click outside, ⌘K again): focus goes back to where it was. The dialog itself
    // only knows how to return focus to a trigger button of its own, which this palette does not have.
    const el = opener; opener = null;
    if (!dismissed.current || !(el instanceof HTMLElement)) return;
    const t = window.setTimeout(() => { if (el.isConnected && (!document.activeElement || document.activeElement === document.body)) el.focus({ preventScroll: true }); }, 30);
    return () => window.clearTimeout(t);
  }, [open]);
  useEffect(() => { listRef.current?.scrollTo({ top: 0 }); }, [q]);

  // light indexes, fetched on first open only
  const people = lazyIndex<PersonStub[]>("people.json", true);
  const places = lazyIndex<Place[]>("places.json", true);
  const books = lazyIndex<ProseBook[]>("books.json", true);
  const refs = useRefsFile(true);
  const songs = useSongsFile(true);

  // Devanagari is read as IAST everywhere in the palette; the text as typed is the second attempt for full-text hits
  const typed = q.trim();
  const plan = useMemo(() => planQuery(typed), [typed]);
  const query = plan.primary;
  const tokens = useMemo(() => fold(query).split(/\s+/).filter(Boolean), [query]);
  const live = useLiveHits(query, plan.fallback, open);

  const folded = useMemo(() => ({
    people: (people.data ?? []).map((p) => ({ p, hay: fold(p.name) })),
    places: (places.data ?? []).map((p) => ({ p, hay: fold(`${p.name} ${p.country ?? ""}`) })),
    books: (books.data ?? []).map((b) => ({ b, hay: fold(`${b.title} ${b.code}`) })),
    nav: NAV.map((n) => ({ n, name: fold(n.label), hay: fold(`${n.label} ${n.keywords ?? ""} ${n.sub ?? ""}`) })),
    // a song is found by its title or other names (ranked first) or by its first line
    songs: (songs.data?.songs ?? []).map((row) => ({ row, title: songKey(`${row[1]} ${row.slice(4).join(" ")}`), first: songKey(row[2] ?? "") })),
  }), [people.data, places.data, books.data, songs.data]);

  const jump = useMemo<Entry | null>(() => {
    const t = resolveRef(parseRef(query), refs.data);
    return t ? { id: `jump:${t.href}`, label: t.label, sub: t.sub, href: t.href, icon: t.type === "verse" ? "verse" : t.type === "day" ? "day" : "chapter", hint: "Jump" } : null;
  }, [query, refs.data]);

  const groups = useMemo(() => {
    if (!tokens.length) return null;
    const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
    const personEntries: Entry[] = top(folded.people, (x) => x.hay, (x) => x.p.letters + x.p.talks, tokens, 5).map(({ p }) => ({
      id: `person:${p.slug}`, label: p.name, href: to.person(p.slug), icon: "person",
      sub: [p.letters ? plural(p.letters, "letter", "letters") : "", p.talks ? plural(p.talks, "talk", "talks") : ""].filter(Boolean).join(" · ") || undefined,
    }));
    const placeEntries: Entry[] = top(folded.places, (x) => x.hay, (x) => x.p.lectures + x.p.letters, tokens, 4).map(({ p }) => ({
      id: `place:${p.slug}`, label: p.name, href: to.place(p.slug), icon: "place",
      sub: [p.country, p.lectures ? plural(p.lectures, "talk", "talks") : "", p.letters ? plural(p.letters, "letter", "letters") : ""].filter(Boolean).join(" · ") || undefined,
    }));
    const bookEntries: Entry[] = top(folded.books, (x) => x.hay, (x) => x.b.words, tokens, 4).map(({ b }) => ({
      id: `book:${b.code}`, label: b.title, href: to.proseBook(b.code), icon: "book", sub: plural(b.chapters.length, "chapter", "chapters"),
    }));
    // a section the typed text names leads the list; one found only through a keyword or its description follows the
    // lookups ("nectar of devotion" is the book, not the Books section that mentions it)
    const navScored = folded.nav.map((x) => ({ n: x.n, name: score(x.name, tokens), any: score(x.hay, tokens) })).filter((x) => x.any > 0);
    const navNamed = navScored.filter((x) => x.name > 0).sort((a, b) => b.name - a.name).slice(0, 6);
    const navRelated = navScored.filter((x) => x.name === 0).sort((a, b) => b.any - a.any).slice(0, 6 - navNamed.length).map((x) => x.n);
    const songTokens = tokens.map(songKey).filter(Boolean);
    const songHits: [number, (typeof folded.songs)[number]][] = [];
    if (songTokens.length) for (const sng of folded.songs) {
      const sc = score(sng.title, songTokens) * 2 || score(sng.first, songTokens);
      if (sc) songHits.push([sc, sng]);
    }
    const songEntries: Entry[] = songHits.sort((a, b) => b[0] - a[0] || a[1].row[1].length - b[1].row[1].length).slice(0, 5).map(([, { row }]) => ({
      id: `song:${row[0]}`, label: row[1], href: songTo.song(row[0]), icon: "song", sub: [row[3], row[2]].filter(Boolean).join(" · ") || undefined,
    }));
    return { personEntries, placeEntries, bookEntries, navEntries: navNamed.map((x) => x.n), navBest: navNamed[0]?.name ?? 0, navRelated, songEntries };
  }, [tokens, folded]);

  // commands the typed text names; they lead the list when they match better than any section ("light" is the theme, not "My highlights")
  const actions = useMemo(() => {
    if (!tokens.length) return { list: ACTIONS, first: false };
    const scored = ACTIONS.map((a) => ({ a, s: score(a.hay, tokens) })).filter((x) => x.s > 0).sort((x, y) => y.s - x.s);
    return { list: scored.map((x) => x.a), first: scored.length > 0 && fold(query).length >= 3 && scored[0].s > (groups?.navBest ?? 0) };
  }, [tokens, groups, query]);

  const go = (e: Recent) => {
    setRecent(pushRecent(e));
    dismissed.current = false;
    setOpen(false);
    navigate(e.href);
  };
  const runAction = (a: Action) => {
    setOpen(false);
    if (a.id.startsWith("theme:")) setTheme(a.id.slice("theme:".length) as Theme);
    // after the palette has gone and handed focus back: the overlay then takes focus, and returns it there when it closes
    else if (a.id === "help:shortcuts") window.setTimeout(openShortcutsHelp, 80);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // ⌘K / Ctrl+K toggles: close here and keep the Layout's window listener from re-opening
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setOpen(false); }
  };

  const hasLookups = !!groups && (groups.personEntries.length + groups.placeEntries.length + groups.bookEntries.length + groups.navEntries.length + groups.navRelated.length + groups.songEntries.length > 0);
  const showHits = query.length >= 2 && live.docs.length > 0;
  const searching = query.length >= 2 && live.status === "loading";
  const nothing = !!query && !jump && !hasLookups && !actions.list.length && !showHits && !searching;
  const actionRows = (list: Action[]) => list.map((a) => (
    <Command.Item key={a.id} value={a.id} onSelect={() => runAction(a)} className={cn(ITEM, "items-center")}>
      <IconBox><a.Icon className="size-4" /></IconBox>
      <span className="flex-1 text-ink">{a.label}</span>
      {a.id === `theme:${theme}` && <Check className="size-4 text-accent" aria-label="current theme" />}
      {a.hint && <Kbd>{a.hint}</Kbd>}
    </Command.Item>
  ));
  const matchedActions = !!query && actions.list.length > 0 && (
    <Group heading={actions.list.every((a) => a.group === actions.list[0].group) ? actions.list[0].group : "Commands"}>{actionRows(actions.list)}</Group>
  );

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Search or jump anywhere" shouldFilter={false} loop onKeyDown={onKeyDown}
      overlayClassName="vani-pal-overlay fixed inset-0 z-[70] bg-black/45 backdrop-blur-[3px]"
      contentClassName="vani-pal fixed left-1/2 top-[max(1rem,11vh)] z-[71] w-[min(94vw,44rem)] -translate-x-1/2 outline-none"
      className="flex max-h-[min(78dvh,40rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-[0_24px_80px_-12px_rgba(0,0,0,0.55)]">
      <style>{PALETTE_CSS}</style>
      <div className="flex items-center gap-3 border-b border-line px-4">
        {searching ? <LoaderCircle className="size-5 shrink-0 animate-spin text-accent" aria-hidden /> : <Search className="size-5 shrink-0 text-faint" aria-hidden />}
        <Command.Input value={q} onValueChange={setQ} autoFocus placeholder="Search the teachings, or jump: bg 2.13 · 19 apr 1975 · a name · a song…"
          className="h-14 w-full min-w-0 bg-transparent text-base text-ink outline-none placeholder:text-faint" />
        <kbd className="shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] uppercase text-faint">esc</kbd>
      </div>

      <Command.List ref={listRef} label="Suggestions" className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {nothing && (
          <div className="px-3 py-8 text-center text-sm text-muted">
            {live.status === "missing"
              ? <>No match in names or sections. <span className="text-faint">The full-text index is not built in this environment (npm run search-index).</span></>
              : <>Nothing found for “{query}”.</>}
          </div>
        )}

        {jump && (
          <Group heading="Jump to">
            <Row entry={jump} onSelect={() => go(jump)} accent />
          </Group>
        )}

        {!query && recent.length > 0 && (
          <Group heading="Recent">
            {recent.map((r) => <Row key={`recent:${r.href}`} entry={{ ...r, id: `recent:${r.href}` }} onSelect={() => go(r)} />)}
          </Group>
        )}

        {actions.first && matchedActions}
        {groups && groups.navEntries.length > 0 && (
          <Group heading="Go to">
            {groups.navEntries.map((n) => <NavRow key={n.href} n={n} onSelect={() => go({ label: n.label, sub: n.sub, href: n.href, icon: "nav" })} />)}
          </Group>
        )}
        {!actions.first && matchedActions}
        {groups && groups.personEntries.length > 0 && <Group heading="People">{groups.personEntries.map((e) => <Row key={e.id} entry={e} onSelect={() => go(e)} />)}</Group>}
        {groups && groups.placeEntries.length > 0 && <Group heading="Places">{groups.placeEntries.map((e) => <Row key={e.id} entry={e} onSelect={() => go(e)} />)}</Group>}
        {groups && groups.bookEntries.length > 0 && <Group heading="Books">{groups.bookEntries.map((e) => <Row key={e.id} entry={e} onSelect={() => go(e)} />)}</Group>}
        {groups && groups.songEntries.length > 0 && <Group heading="Songs">{groups.songEntries.map((e) => <Row key={e.id} entry={e} onSelect={() => go(e)} />)}</Group>}
        {groups && groups.navRelated.length > 0 && (
          <Group heading="Related sections">
            {groups.navRelated.map((n) => <NavRow key={n.href} n={n} onSelect={() => go({ label: n.label, sub: n.sub, href: n.href, icon: "nav" })} />)}
          </Group>
        )}

        {showHits && (
          <Group heading={<span className="flex items-center justify-between"><span>In the texts</span><span className="font-normal normal-case tracking-normal tabular-nums text-faint">{live.total.toLocaleString("en-US")} {live.total === 1 ? "result" : "results"}</span></span>}>
            {live.docs.map((d, i) => {
              const kind = kindOf(d); const href = hitHref(d);
              const sub = [d.meta.date ? fmtDate(d.meta.date, { year: "numeric", month: "short", day: "numeric" }) : "", d.meta.place ?? "", kind === "Verse" || kind === "Book" ? d.meta.sub ?? "" : "", kind === "Song" ? d.meta.author ?? "" : ""].filter(Boolean).join(" · ");
              return (
                <Command.Item key={`hit:${href}:${i}`} value={`hit:${href}:${i}`} onSelect={() => go({ label: d.meta.title || href, sub: sub || KIND_META[kind].label, href, icon: KIND_ICON[kind] })} className={ITEM}>
                  <span className={cn("mt-0.5 w-[3.6rem] shrink-0 rounded-full border px-1.5 py-0.5 text-center text-[10px] font-semibold uppercase tracking-wider", KIND_META[kind].badge)}>{KIND_META[kind].label}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate font-medium text-ink">{d.meta.title}</span>
                      {sub && <span className="hidden shrink-0 truncate text-xs text-faint sm:inline">{sub}</span>}
                    </span>
                    <span className="line-clamp-1 text-[13px] text-muted [&_mark]:rounded-sm [&_mark]:bg-accent-soft [&_mark]:px-0.5 [&_mark]:text-ink" dangerouslySetInnerHTML={{ __html: d.excerpt }} />
                  </span>
                </Command.Item>
              );
            })}
          </Group>
        )}
        {query.length >= 2 && live.status !== "missing" && (
          <Command.Item value={`all:${query}`} onSelect={() => go({ label: `Search “${typed}”`, sub: "Full-text search", href: to.search(typed), icon: "search" })} className={cn(ITEM, "items-center")}>
            <IconBox><TextSearch className="size-4" /></IconBox>
            <span className="min-w-0 flex-1 truncate">{live.status === "ready" && live.q === query && live.total > 0 ? (live.total === 1 ? "See the one result for " : `See all ${live.total.toLocaleString("en-US")} results for `) : "See all results for "}<b className="font-semibold text-ink">“{query}”</b>{plan.transliterated && <span className="text-faint"> · from Devanagari</span>}</span>
            <CornerDownLeft className="size-3.5 shrink-0 text-faint" aria-hidden />
          </Command.Item>
        )}

        {!query && (
          <>
            <Group heading="Go to">
              {NAV.filter((n) => !n.more).map((n) => <NavRow key={n.href} n={n} onSelect={() => go({ label: n.label, sub: n.sub, href: n.href, icon: "nav" })} />)}
            </Group>
            <Group heading="Theme">{actionRows(ACTIONS.filter((a) => a.group === "Theme"))}</Group>
            <Group heading="Help">{actionRows(ACTIONS.filter((a) => a.group === "Help"))}</Group>
          </>
        )}
      </Command.List>

      <div className="flex items-center gap-4 border-t border-line bg-bg/60 px-4 py-2 text-[11px] text-faint">
        <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
        <span className="flex items-center gap-1"><Kbd>↵</Kbd> open</span>
        <span className="hidden items-center gap-1 sm:flex"><Kbd>esc</Kbd> close</span>
        <span className="ml-auto flex items-center gap-1.5"><Waypoints className="size-3.5" aria-hidden />Vāṇī Atlas</span>
      </div>
    </Command.Dialog>
  );
}

/* ------------------------------------------------------------------ rows */
const ITEM = "flex cursor-pointer select-none items-start gap-3 rounded-xl px-3 py-2 text-sm text-muted outline-none transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-ink";
const Kbd = ({ children }: { children: ReactNode }) => <kbd className="rounded border border-line bg-surface px-1 py-px font-sans text-[10px] text-muted">{children}</kbd>;
const IconBox = ({ children, accent }: { children: ReactNode; accent?: boolean }) => (
  <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg border", accent ? "border-accent bg-accent text-accent-ink" : "border-line bg-bg text-muted")}>{children}</span>
);
function Group({ heading, children }: { heading: ReactNode; children: ReactNode }) {
  return (
    <Command.Group heading={heading} className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-faint">
      {children}
    </Command.Group>
  );
}
function Row({ entry, onSelect, accent }: { entry: Entry; onSelect: () => void; accent?: boolean }) {
  const I = ICONS[entry.icon] ?? ArrowRight;
  return (
    <Command.Item value={entry.id} onSelect={onSelect} className={cn(ITEM, "items-center")}>
      <IconBox accent={accent}><I className="size-4" /></IconBox>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-ink", accent && "font-display text-base font-semibold")}>{entry.label}</span>
        {entry.sub && <span className="block truncate text-xs text-faint">{entry.sub}</span>}
      </span>
      {entry.hint && <span className="flex shrink-0 items-center gap-1 text-[11px] text-faint">{entry.hint}<CornerDownLeft className="size-3" aria-hidden /></span>}
    </Command.Item>
  );
}
function NavRow({ n, onSelect }: { n: (typeof NAV)[number]; onSelect: () => void }) {
  return (
    <Command.Item value={`nav:${n.href}:${n.label}`} onSelect={onSelect} className={cn(ITEM, "items-center")}>
      <IconBox><n.Icon className="size-4" /></IconBox>
      <span className="truncate text-ink">{n.label}</span>
      {n.sub && <span className="hidden min-w-0 flex-1 truncate text-xs text-faint sm:block">{n.sub}</span>}
    </Command.Item>
  );
}

const PALETTE_CSS = `
@keyframes vani-pal-in { from { opacity: 0; transform: translate(-50%, -6px) scale(.985); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }
@keyframes vani-pal-fade { from { opacity: 0; } to { opacity: 1; } }
.vani-pal { animation: vani-pal-in .16s cubic-bezier(.2,.8,.2,1); }
.vani-pal-overlay { animation: vani-pal-fade .16s ease-out; }
.vani-pal [cmdk-list] { scroll-padding-block: .5rem; }
.vani-pal [cmdk-group][hidden] { display: none; }
@media (prefers-reduced-motion: reduce) { .vani-pal, .vani-pal-overlay { animation: none; } }
`;
