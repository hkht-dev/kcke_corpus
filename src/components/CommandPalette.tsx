/**
 * Global ⌘K palette (useUi().paletteOpen).
 *
 * It finds: verse, chapter and date references · every page of the menu, under the menu's own names (shell/nav.ts) and
 * under the words people use for them · commands (surprise me, time lens, zen mode, reading size, themes, shortcuts) ·
 * people, places, books and songs by name, in any everyday spelling · concepts of the knowledge layer (AI-extracted,
 * pending review: labelled, and listed after the texts) · live full-text hits · recents.
 *
 * Order matters, because Enter takes the first row:
 *   1. a reference;
 *   2. what the typed text names: the name groups, the best match first — an exact name before one that only begins
 *      with the typed words; among equals pages, commands, books, places, people, songs;
 *   3. pages that merely relate to the words;
 *   4. the texts: "See all results" first, so that plain words and Enter is a search, then the best hit of each kind;
 *   5. concepts; names that match only inside a word; the same words in the other search pages.
 * Nothing heavy is loaded until the palette is opened for the first time; the concept list waits for a word of three
 * letters (not a reference).
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type ComponentType, type KeyboardEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { Command } from "cmdk";
import {
  AArrowDown, AArrowUp, Activity, ArrowDownAZ, ArrowRight, BookMarked, BookOpen, CalendarDays, CalendarRange, CalendarX, Check, CornerDownLeft, Dices, Grid3x3, House,
  Keyboard, Languages, LayoutGrid, Library, Lightbulb, LoaderCircle, Mail, MapPin, Maximize2, MicVocal, Minimize2, Moon, Music, Palette, RotateCcw, Route, Search, ShieldCheck, Sun,
  TextSearch, Type, User, Users, Waypoints, X,
} from "lucide-react";
import { usePrefs, useTimeLens, useUi, type Theme } from "@/lib/store";
import { getJSON, indexUrl } from "@/lib/data";
import { BOOK_TITLES, fmtDate, fold, to } from "@/lib/refs";
import type { Manifest, PersonStub, Place, ProseBook } from "@/lib/types";
import { cn } from "@/lib/cn";
import { useBackCloses } from "@/components/ui";
import {
  KIND_META, SearchIndexMissing, bestOfEachKind, exactTitleFirst, hitHref, keptKindIndex, kindIndexSoon, kindOf, loadKindIndex, loadPagefind, resultCount, searchWords,
  type Kind, type KindIndex, type PagefindDoc, type PagefindHit,
} from "@/features/search/pagefind";
import { SearchTable, type Period } from "@/features/search/table";
import { parseRef, resolveRef, useRefsFile, useSongsFile, type RefsFile } from "@/features/search/refparse";
import { planQuery } from "@/features/search/deva";
import { kgTo, kgUrl, type ConceptSearchRow } from "@/lib/kg";
import { KgNotice } from "@/features/kg/KgNotice";
import { songTo } from "@/features/songs/lib";
import { NAV_GROUPS, noteText, type NavNote } from "@/components/shell/nav";
import { NoteChip } from "@/components/shell/NoteChip";
import * as shortcuts from "@/features/shell/Shortcuts";
import { lensLabel, openTimeLens } from "@/features/shell/TimeLens";
import { accessRequired, useAccess } from "@/features/me/access";
import { useJourneys } from "@/features/journeys/useJourneys";
import type { Journey } from "@/features/journeys/definitions";

type IconKey = "nav" | "verse" | "chapter" | "day" | "person" | "place" | "book" | "talk" | "letter" | "song" | "search" | "concept" | "journey";
type Icon = ComponentType<{ className?: string }>;
const ICONS: Record<IconKey, Icon> = { nav: ArrowRight, verse: BookOpen, chapter: Library, day: CalendarDays, person: User, place: MapPin, book: BookMarked, talk: MicVocal, letter: Mail, song: Music, search: TextSearch, concept: Lightbulb, journey: Route };
const KIND_ICON: Record<Kind, IconKey> = { Verse: "verse", Talk: "talk", Letter: "letter", Book: "book", Song: "song" };
/** A text hit's kind badge stands on the panel's own colour (the chosen row's tint would darken it) with a lighter tint than
 *  the search page's /15: the verse saffron on that tint is 4.4:1 in the light theme, under 4.5:1 (A11-24). */
const HIT_TINT: Record<Kind, string> = { Verse: "bg-verses/10", Talk: "bg-lectures/10", Letter: "bg-letters/10", Book: "bg-books/10", Song: "bg-songs/10" };
const nf = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`;

/** One row that leads somewhere. */
export interface Entry {
  id: string;
  label: string;
  sub?: string;
  href: string;
  icon: IconKey;
  hint?: string;      // right-aligned note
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

/* ------------------------------------------------------------------ pages */
/**
 * The menu (shell/nav.ts) is the list of pages: its labels and descriptions are shown as they are, so the palette and
 * the menu cannot name a page differently, and a page added to the menu is in the palette the same day. What is added
 * here: the words people type for a page, and the few pages the menu reaches only through another page.
 */
interface Page {
  href: string;
  label: string;
  sub?: string;
  Icon: Icon;
  /** other names the page answers to: they count as its name ("lectures" is Talks) */
  also?: string[];
  /** words that only relate to it: such a match is listed under "Related sections" */
  keywords?: string;
  /** kept out of the opening list; offered as soon as the typed text finds it */
  typed?: boolean;
  /** a page of the knowledge layer: the menu's caveat travels with it */
  note?: NavNote;
  /** a book of verses: its counts come from the manifest */
  book?: string;
}
const WORDS: Record<string, Pick<Page, "also" | "keywords">> = {
  [to.library()]: { also: ["library", "verses", "scripture"], keywords: "read sastra sanskrit synonyms translation purport" },
  [to.proseBooks()]: { also: ["prose books"], keywords: "chapters krsna book nectar of devotion teachings of lord caitanya" },
  [to.songs()]: { also: ["songbook", "songbooks", "bhajans", "kirtans"], keywords: "bhajan kirtan kirtana gitavali saranagati prarthana vaisnava acaryas lyrics sing along" },
  [to.slokas()]: { also: ["slokas", "verse index", "first lines"], keywords: "verse finder first line" },
  [to.dictionary()]: { also: ["dictionary", "glossary", "word for word"], keywords: "synonyms words meanings bengali" },
  [to.lectures()]: { also: ["lectures", "classes", "conversations", "morning walks"], keywords: "audio recordings room conversations" },
  [to.qa()]: { also: ["qa", "q and a", "questions and answers"], keywords: "questions answers asked exchanges" },
  [to.letters()]: { also: ["correspondence"], keywords: "mail written" },
  [to.people()]: { also: ["persons", "devotees", "disciples"], keywords: "recipients speakers correspondents guests" },
  [to.network()]: { also: ["people network"], keywords: "graph connections relationships" },
  [to.timeline()]: { also: ["chronology"], keywords: "years history dates calendar" },
  [to.globe()]: { also: ["world map", "map", "travels"], keywords: "places world tour" },
  [to.places()]: { also: ["cities", "temples", "locations"], keywords: "map city temple" },
  [to.today()]: { also: ["today", "calendar"], keywords: "anniversary date" },
  [to.journeys()]: { also: ["guided paths", "tours"], keywords: "journey guided tour path story" },
  [to.explore()]: { also: ["explore", "charts", "visualisations", "visualizations"], keywords: "graphs statistics citations atlas heat grids trends flows words" },
  [to.constellation()]: { also: ["night sky", "star map"], keywords: "connections links graph" },
  "/meaning": { also: ["meaning", "semantic search", "meaning search"], keywords: "similar passages own words thought ask a question" },
  [kgTo.hub()]: { also: ["knowledge", "knowledge graph", "kg"], keywords: "concepts ideas domains study layer" },
  [kgTo.atlas()]: { also: ["concept atlas", "concepts", "galaxy"], keywords: "map of ideas graph" },
  [to.catalogues()]: { also: ["catalogs", "knowledge catalogues"], keywords: "analogies stories questions instructions processes views browse" },
  [kgTo.catalog("questions")]: { also: ["knowledge questions"], keywords: "answered answers" },
  [kgTo.catalog("analogies")]: { also: ["examples", "comparisons"] },
  [kgTo.catalog("refuted")]: { also: ["refuted views", "refutations", "philosophies examined"], keywords: "mayavada arguments" },
  [kgTo.catalog("chains")]: { also: ["chains", "step by step", "reasoning"], keywords: "logic arguments" },
  [kgTo.catalog("instructions")]: { also: ["orders", "duties"], keywords: "practice" },
  [kgTo.catalog("stories")]: { also: ["narratives", "pastimes"] },
  "/knowledge/asked": { also: ["questions asked", "question map"], keywords: "year kind theme asker who asked" },
  "/knowledge/time": { also: ["themes", "concepts over time"], keywords: "years rise fall subject areas trends" },
  [kgTo.review()]: { also: ["review", "knowledge review"], keywords: "checked pending reviewers" },
  [to.me()]: { also: ["me", "my library", "dashboard", "bookmarks", "history"], keywords: "saved reading time streak continue account notes" },
  [to.highlights()]: { also: ["my highlights", "notes", "my notes", "quote cards", "marked passages"], keywords: "quotes share" },
  [to.whatsNew()]: { also: ["changelog", "updates", "news"], keywords: "recent additions sync" },
  [to.sources()]: { also: ["sources", "json", "raw files"], keywords: "stage 3 provenance original untouched" },
  [to.pipeline()]: { also: ["coverage", "pipeline", "stage 4"], keywords: "knowledge files extraction waiting" },
  [to.openData()]: { also: ["open data", "data files", "downloads", "datasets"], keywords: "download indexes json api" },
  [to.embed()]: { also: ["embeds", "widget", "iframe"], keywords: "share website card" },
  [to.about()]: { also: ["about vani atlas", "credits", "copyright"], keywords: "project sources bbt" },
};
const START: Page[] = [
  { href: to.home(), label: "Home", Icon: House, also: ["start", "front page"] },
  { href: to.search(), label: "Search the teachings", sub: "Full-text search, with filters", Icon: Search, also: ["search", "full-text search", "full text search", "find"] },
];
const VERSE_BOOK_ALSO: Record<string, string[]> = {
  BG: ["bg", "gita", "bhagavad gita"], SB: ["sb", "bhagavatam", "bhagavata purana"], CC: ["cc", "caitanya caritamrta"], ISO: ["iso", "isopanisad"], NOI: ["noi", "upadesamrta"],
};
const VERSE_BOOKS: Page[] = ["BG", "SB", "CC", "ISO", "NOI"].map((book) => ({ href: to.book(book), label: BOOK_TITLES[book], Icon: BookOpen, book, also: VERSE_BOOK_ALSO[book] }));
const SONG_WAYS: Page[] = [
  { href: songTo.library("authors"), label: "Songs by ācārya", sub: "Songs · author by author", Icon: Users, typed: true, also: ["song authors", "acaryas", "authors of songs"] },
  { href: songTo.library("az"), label: "Songs A–Z", sub: "Songs · every title and first line", Icon: ArrowDownAZ, typed: true, also: ["all songs", "song titles", "songs a to z"] },
];
/** The five views of the Explore hub, named as their pages are (src/features/explore/viz.tsx is too heavy to import here). */
const VIEWS: Page[] = [
  { href: `${to.explore()}/atlas`, label: "Corpus atlas", sub: "Explore · every scripture, talk, letter and book as one map, sized by words", Icon: LayoutGrid, typed: true, also: ["atlas", "treemap"], keywords: "explore map size words" },
  { href: `${to.explore()}/heat`, label: "Verse heat grids", sub: "Explore · each verse a cell, lit by how often it is cited", Icon: Grid3x3, typed: true, also: ["heat", "heat grid", "heat map", "heatmap"], keywords: "explore cited citations verses" },
  { href: `${to.explore()}/trends`, label: "Trends", sub: "Explore · speaking and writing, year by year", Icon: Activity, typed: true, also: ["trend"], keywords: "explore chart talks letters per year" },
  { href: `${to.explore()}/flows`, label: "Citation flows", sub: "Explore · which talks, letters and books draw on which scriptures", Icon: Waypoints, typed: true, also: ["flows", "citations", "sankey"], keywords: "explore quoted scriptures" },
  { href: `${to.explore()}/words`, label: "Sanskrit words", sub: "Explore · the most frequent words of the word-for-word synonyms", Icon: Type, typed: true, also: ["words", "word cloud"], keywords: "explore frequent synonyms" },
];
const AFTER: Record<string, Page[]> = { [to.library()]: VERSE_BOOKS, [to.songs()]: SONG_WAYS, [to.explore()]: VIEWS };
const MENU: { label: string; note?: NavNote; pages: Page[] }[] = [
  { label: "Go to", pages: START },
  ...NAV_GROUPS.map((g) => ({
    label: g.label, note: g.note,
    pages: g.items.flatMap((it): Page[] => [
      { href: it.to, label: it.label, sub: it.desc, Icon: it.icon, note: g.note, ...WORDS[it.to] },
      ...(it.children ?? []).map((c): Page => ({ href: c.to, label: c.label, sub: `${it.label} · ${g.label}`, Icon: it.icon, typed: true, note: g.note, ...WORDS[c.to] })),
      ...(AFTER[it.to] ?? []),
    ]),
  })),
];
const PAGES: Page[] = MENU.flatMap((g) => g.pages);
const PAGE_AT = new Map(PAGES.map((p) => [p.href, p]));
/** Administrators only (the page itself and the server decide who may use it; this row is a way to find it by name). */
const ADMIN_PAGE: Page = { href: to.admin(), label: "Access", sub: "Administration · who may read the atlas", Icon: ShieldCheck, typed: true, also: ["admin", "administration", "manage access", "members", "requests"] };

/* ------------------------------------------------------------------ commands */
const THEMES: { theme: Theme; label: string; Icon: Icon; also: string[] }[] = [
  { theme: "light", label: "Light", Icon: Sun, also: ["day", "day mode"] }, { theme: "sepia", label: "Sepia", Icon: Palette, also: ["paper"] }, { theme: "dark", label: "Dark", Icon: Moon, also: ["night", "night mode"] },
];
/** A row that does something here instead of going somewhere. Found by name like the pages ("sepia", "bigger text", "random"). */
interface Cmd { id: string; label: string; sub?: string; Icon: Icon; also: string[]; hint?: string; on?: boolean }
/**
 * The keyboard shortcuts own "something at random", zen mode and the reading-size step (with their on-screen notes); the
 * palette runs them by id. Read through the module object, so that a build of the shortcuts without `runShortcut` only
 * loses these commands instead of failing.
 */
const shell: { openShortcutsHelp?: () => void; runShortcut?: (id: string) => boolean } = shortcuts as unknown as { openShortcutsHelp?: () => void; runShortcut?: (id: string) => boolean };
const canRun = typeof shell.runShortcut === "function";
const runShortcut = (id: string) => shell.runShortcut?.(id) ?? false;

/* ------------------------------------------------------------------ names, as people type them */
/**
 * One key for the many spellings of a word, used on both sides of every comparison: no diacritics, and the everyday
 * transliterations folded into the scholarly one — Krishna = Kṛṣṇa, Vrindavan = Brindaban = Vṛndāvana, Chaitanya =
 * Caitanya, Swami = Svāmī, Geeta = Gītā. A final -a, -e or -am does not count (Rama = Ram, Aṣṭaka = Aṣṭakam).
 */
function keyOf(w: string): string {
  if (w.length < 2 || /^\d/.test(w)) return w;
  let k = w.replace(/w/g, "v").replace(/b(?!h)/g, "v").replace(/chh?/g, "c").replace(/sh/g, "s").replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/(^|[^aeiou])ri(?=[^aeiou])/g, "$1r");
  if (k.length >= 6 && k.endsWith("am")) k = k.slice(0, -2);
  else if (k.length >= 4 && /[ae]$/.test(k)) k = k.slice(0, -1);
  return k;
}
/** The names repeat their words (dāsa, śrī, kṛṣṇa…): each word is worked out once per visit. */
const KEYS = new Map<string, string>();
function wordKey(w: string): string {
  let k = KEYS.get(w);
  if (k === undefined) { k = keyOf(w); if (KEYS.size < 60_000) KEYS.set(w, k); }
  return k;
}
const wordsOf = (s: string) => fold(s).replace(/['’`]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
/** Words in front of a name that are not the name: "The Nectar of Devotion" is found under N, "Śrī Īśopaniṣad" under I. */
const LEADING = new Set(["the", "a", "an", "sri", "srila", "srimad", "sriman", "srimati", "lord", "dr", "mr", "mrs", "miss", "ms", "prof", "professor", "rev"].map(wordKey));
/** A word that may still be growing: "kri" can yet become "krishna" (kṛṣṇa). */
const growing = (k: string) => (/(^|[^aeiou])ri$/.test(k) ? [k, k.slice(0, -1)] : [k]);
/** A name ready for comparison: its words, how many leading words may be skipped, and its letters run together. */
interface Name { w: string[]; lead: number; sq: string }
function nameOf(s: string): Name {
  const raw = wordsOf(s), w = raw.map(wordKey);
  let lead = 0;
  while (lead < w.length - 1 && LEADING.has(w[lead])) lead++;
  return { w, lead, sq: wordKey(raw.slice(lead).join("")) };
}
/** The typed text, the same way; its last word and its run-together form may be unfinished. */
interface Typed { w: string[]; last: string[]; sq: string[] }
function typedOf(s: string): Typed | null {
  const raw = wordsOf(s);
  if (!raw.length) return null;
  const w = raw.map(wordKey);
  return { w, last: growing(w[w.length - 1]), sq: growing(wordKey(raw.join(""))) };
}
/**
 * How well the typed words name this:
 *   100 its whole name · 98 its whole name, joined or split differently ("radhamadhava") · 90 its first words ·
 *   80 whole words of it · 70 its beginning, as far as typed · 68 the same, run together · 60 beginnings of its words
 *   (three letters or more) · 30 only inside a word (four letters or more) · 0 not at all.
 */
function rank(n: Name, t: Typed): number {
  const m = t.w.length, end = m - 1;
  const fits = (word: string | undefined) => (word === undefined ? 0 : word === t.w[end] ? 2 : t.last.some((p) => word.startsWith(p)) ? 1 : 0);
  let top = 0;
  for (const s of n.lead ? [n.lead, 0] : [0]) {
    let ok = true;
    for (let i = 0; i < end && ok; i++) ok = n.w[s + i] === t.w[i];
    const f = ok ? fits(n.w[s + end]) : 0;
    const r = f === 2 ? (n.w.length - s === m ? 100 : 90) : f === 1 ? 70 : 0;
    if (r > top) top = r;
  }
  if (top >= 90) return top;
  if (t.sq[0].length >= 4) {
    if (n.sq === t.sq[0]) return 98;
    if (!top && t.sq.some((p) => n.sq.startsWith(p))) top = 68;
  }
  let worst = 2;
  for (let i = 0; i < m && worst >= 0; i++) {
    let got = -1;
    for (const word of n.w) {
      let f = i === end ? fits(word) : word === t.w[i] ? 2 : word.startsWith(t.w[i]) ? 1 : 0;
      if (f === 1 && t.w[i].length < 3) f = 0;      // two letters begin too many words to mean one of them
      if (f > got) got = f;
      if (got === 2) break;
    }
    if (got <= 0) got = t.w[i].length >= 4 && n.w.some((word) => word.includes(t.w[i])) ? 0 : -1;
    if (got < worst) worst = got;
  }
  return Math.max(top, worst === 2 ? 80 : worst === 1 ? 60 : worst === 0 ? 30 : 0);
}
/** The best of an item's names; a name it merely also goes by counts a little less than its own. */
function best(names: Name[], t: Typed): number {
  let r = rank(names[0], t);
  for (let i = 1; i < names.length && r < 99; i++) r = Math.max(r, rank(names[i], t) - 1);
  return r;
}
/** All of an item's names, word keys and run-together forms, in one string: the quick test before `rank`. */
const hayOf = (names: Name[]) => names.map((n) => `${n.w.join(" ")} ${n.sq}`).join("  ");
/**
 * False only where `rank` is 0 for every name in the hay — each way of matching needs every typed word (the last one
 * perhaps unfinished) inside one of its words, or the typed text run together inside its run-together form. About
 * twenty thousand names are looked at per keystroke; this test lets `rank` see only the few hundred that can match.
 */
function may(hay: string, t: Typed): boolean {
  const end = t.w.length - 1;
  let ok = t.last.some((p) => hay.includes(p));
  for (let i = 0; i < end && ok; i++) ok = hay.includes(t.w[i]);
  return ok || (t.sq[0].length >= 4 && t.sq.some((p) => hay.includes(p)));
}
/** From here on the typed text names the thing (whole words, or the beginnings of words); below, it only occurs inside a word. */
const STRONG = 50;
function pick<T>(items: T[], rankOf: (x: T) => number, weightOf: (x: T) => number, n: number): { best: number; list: T[] } {
  const hits: [number, number, T][] = [];
  for (const it of items) { const r = rankOf(it); if (r > 0) hits.push([r, weightOf(it), it]); }
  hits.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const top = hits[0]?.[0] ?? 0;
  return { best: top, list: hits.slice(0, top >= STRONG ? n : 3).map((h) => h[2]) };
}

/* Everyday names the data does not carry (each checked against the index it belongs to). */
const PLACE_ALSO: Record<string, string[]> = {
  bombay: ["Mumbai"], calcutta: ["Kolkata"], madras: ["Chennai"], poona: ["Pune"], allahabad: ["Prayag", "Prayagraj"], delhi: ["New Delhi"], honolulu: ["Hawaii"],
  "los-angeles": ["LA"], "new-york": ["NYC", "New York City"], "san-francisco": ["SF"], "washington-d-c": ["Washington DC", "DC"], visakhapatnam: ["Vizag"], "jagannatha-puri": ["Puri"],
};
const BOOK_ALSO: Record<string, string[]> = { KRSNA: ["Kṛṣṇa book", "KB"], NOD: ["Bhakti-rasāmṛta-sindhu"], BG_FRONT_MATTER: ["Gītā introduction", "Gītā preface"] };
/** A song's best-known name, where the file keeps it only inside a longer one. These count as the title itself. */
const SONG_ALSO: Record<string, string[]> = { SONG_SAMSARA_DAVANALA_LIDHA_LOKA: ["Gurv-aṣṭakam", "Gurvastakam", "Guru-aṣṭakam"] };
/** Talks at a place as the place page counts them: `lectures` of places.json counts recordings (two files of one
 *  recording are one talk; `talkFiles` counts the files). */
const talksAt = (p: Place) => p.lectures;
/** The song files spell the author as their source does; where the site itself speaks, it says Śrīla Prabhupāda. */
const songAuthor = (a: string | undefined) => (a && /Bhaktivedanta Swami Prabhup[aā]da/i.test(a) ? "Śrīla Prabhupāda" : a ?? "");

const lazyIndex = <R,>(file: string, enabled: boolean) =>
  // same query key as src/lib/data.ts, so pages that use usePeople()/usePlaces()/useBooks() share the cache
  useQuery({ queryKey: ["index", file], queryFn: () => getJSON<R>(indexUrl(file)), enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });

/** The kinds of name other search boxes are given (useNamedMatches); the palette adds single journeys of its own. */
type NameKind = "book" | "place" | "person" | "song" | "concept";
/** The entries of one kind that the typed text finds, best first; `best` is the rank of the first (see `rank`). */
export interface NameGroup { kind: NameKind; heading: string; best: number; entries: Entry[] }
const HEADING: Record<NameKind | "journey", string> = { book: "Books", place: "Places", person: "People", song: "Songs", concept: "Concepts", journey: "Journeys" };

/** The lists the names come from, loaded on first use and prepared once. `deep` adds the 17,000 concepts of the knowledge layer. */
function useNameSources(enabled: boolean, deep: boolean) {
  const people = lazyIndex<PersonStub[]>("people.json", enabled);
  const places = lazyIndex<Place[]>("places.json", enabled);
  const books = lazyIndex<ProseBook[]>("books.json", enabled);
  const songs = useSongsFile(enabled);
  // same query key as useConceptSearch() in src/lib/kg.ts: the knowledge pages share the file
  const kg = useQuery({ queryKey: ["kg", "concepts/search.json"], queryFn: () => getJSON<ConceptSearchRow[]>(kgUrl("concepts/search.json")), enabled: enabled && deep, staleTime: Infinity, retry: 0 });
  const light = useMemo(() => ({
    people: (people.data ?? []).map((p) => { const n = [nameOf(p.name)]; return { p, n, hay: hayOf(n) }; }),
    places: (places.data ?? []).map((p) => { const n = [p.name, ...(PLACE_ALSO[p.slug] ?? [])].map(nameOf); return { p, n, hay: hayOf(n) }; }),
    books: (books.data ?? []).map((b) => { const n = [b.title, b.code.replace(/_/g, " "), ...(BOOK_ALSO[b.code] ?? [])].map(nameOf); return { b, n, hay: hayOf(n) }; }),
    // a song is found by its title, by its other names, or by its first line
    songs: (songs.data?.songs ?? []).map((row) => {
      const n = [row[1], ...(SONG_ALSO[row[0]] ?? [])].map(nameOf), aka = row.slice(4).filter((a) => /[a-z]/i.test(a)).map(nameOf), first = nameOf(row[2] ?? "");
      return { row, n, aka, first, hay: hayOf([...n, ...aka, first]) };
    }),
  }), [people.data, places.data, books.data, songs.data]);
  const concepts = useMemo(() => {
    const seen = new Set<string>(), out: { row: ConceptSearchRow; n: Name[]; hay: string }[] = [];
    // The extraction often made several concepts of one name: the most used one stands for them here.
    for (const row of [...(kg.data ?? [])].sort((a, b) => b[3] - a[3])) {
      const m = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(row[1]);      // "Devotional service (bhakti)" answers to both
      // … and to its other names when the digest lists them (a fifth field, "|" between them: "partha" finds Arjuna, A5a-29)
      const n = [...(m ? [m[1], m[2]] : [row[1]]), ...(row[4] ?? "").split("|").filter((a) => a.trim())].map(nameOf), key = n[0].w.join(" ");
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({ row, n, hay: hayOf(n) });
    }
    return out;
  }, [kg.data]);
  return useMemo(() => ({ ...light, concepts }), [light, concepts]);
}
type NameSources = ReturnType<typeof useNameSources>;

function findNames(src: NameSources, t: Typed): NameGroup[] {
  const out: NameGroup[] = [];
  const add = <T,>(kind: NameKind, got: { best: number; list: T[] }, entry: (x: T) => Entry) => { if (got.list.length) out.push({ kind, heading: HEADING[kind], best: got.best, entries: got.list.map(entry) }); };
  add("book", pick(src.books, (x) => (may(x.hay, t) ? best(x.n, t) : 0), (x) => x.b.words, 4), ({ b }) => ({ id: `book:${b.code}`, label: b.title, href: to.proseBook(b.code), icon: "book", sub: plural(b.chapters.length, "chapter", "chapters") }));
  add("place", pick(src.places, (x) => (may(x.hay, t) ? best(x.n, t) : 0), (x) => talksAt(x.p) + x.p.letters, 4), ({ p }) => ({
    id: `place:${p.slug}`, label: p.name, href: to.place(p.slug), icon: "place",
    sub: [p.country, talksAt(p) ? plural(talksAt(p), "talk", "talks") : "", p.letters ? plural(p.letters, "letter", "letters") : ""].filter(Boolean).join(" · ") || undefined,
  }));
  add("person", pick(src.people, (x) => (may(x.hay, t) ? best(x.n, t) : 0), (x) => x.p.letters + x.p.talks, 5), ({ p }) => ({
    id: `person:${p.slug}`, label: p.name, href: to.person(p.slug), icon: "person",
    sub: [p.letters ? plural(p.letters, "letter", "letters") : "", p.talks ? plural(p.talks, "talk", "talks") : ""].filter(Boolean).join(" · ") || undefined,
  }));
  add("song", pick(src.songs, (x) => {
    if (!may(x.hay, t)) return 0;
    let r = 0;
    for (const n of x.n) r = Math.max(r, rank(n, t));
    for (const n of x.aka) { if (r >= 99) break; r = Math.max(r, rank(n, t) - 1); }
    if (r >= 98) return r;
    // a first line is long: one word of it counts only whole, or as the line's beginning
    const line = rank(x.first, t);
    return line >= 70 || (line >= STRONG && t.w.length > 1) ? Math.max(r, line - 2) : r;
  }, (x) => -x.row[1].length, 5), ({ row }) => ({ id: `song:${row[0]}`, label: row[1], href: songTo.song(row[0]), icon: "song", sub: [songAuthor(row[3]), row[2]].filter(Boolean).join(" · ") || undefined }));
  add("concept", pick(src.concepts, (x) => (may(x.hay, t) ? best(x.n, t) : 0), (x) => x.row[3], 4), ({ row }) => ({
    id: `concept:${row[0]}`, label: row[1], href: kgTo.concept(row[0]), icon: "concept",
    sub: `${row[2].charAt(0).toUpperCase()}${row[2].slice(1).replace(/_/g, " ")} · ${plural(row[3], "mention", "mentions")}`,
  }));
  return out;
}
/**
 * For other search boxes ("pages that match"): the books, places, people, songs and — after a third letter — concepts
 * that a query names, each group best first. Concept entries are knowledge-layer content: show them with <KgNotice compact/>.
 */
export function useNamedMatches(query: string, enabled = true): NameGroup[] {
  const text = planQuery(query.trim()).primary;
  const src = useNameSources(enabled, enabled && text.length >= 3);
  return useMemo(() => { const t = typedOf(text); return t ? findNames(src, t) : []; }, [src, text]);
}

/* ------------------------------------------------------------------ references the parser leaves to the palette */
const squeeze = (s: string) => fold(s).trim().replace(/\s+/g, " ");
const RE_NUM_DATE = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/;
/**
 * Spellings of a reference that `parseRef` (features/search/refparse) does not read, put in a form it does:
 * "SB 1/2/6" → "sb 1.2.6"; "19.4.1975", "19/4/1975" → "1975-4-19" — the day first, as written outside the United
 * States, unless the second number cannot be a month ("4/19/1975"); "19th of April 1975" → "19th april 1975".
 */
function refText(text: string): string {
  const q = squeeze(text);
  const d = RE_NUM_DATE.exec(q);
  if (d) {
    const [a, b] = [+d[1], +d[2]];
    return a <= 12 && b > 12 ? `${d[3]}-${a}-${b}` : `${d[3]}-${b}-${a}`;
  }
  if (/^[a-z]/.test(q)) return q.replace(/(\d)\s*\/\s*(?=\d)/g, "$1.");
  return q.replace(/^(\d{1,2}(?:st|nd|rd|th)?) of /, "$1 ");
}
const RE_CANTO = /^(?:(?:sb|bhag|bhagavatam|srimad[- ]?bhagavatam)\.?\s*(?:canto\s*)?|canto\s*)(\d{1,2})$/;
const RE_LILA = /^(?:(?:cc|caitanya[- ]?caritamrta)\.?\s*(adi|madhya|antya)(?:[- ]?lila)?|(adi|madhya|antya)[- ]?lila)$/;
const LILA_NAME: Record<string, string> = { ADI: "Ādi-līlā", MADHYA: "Madhya-līlā", ANTYA: "Antya-līlā" };
/**
 * A canto or a līlā as a whole ("sb 10", "canto 10", "cc madhya", "antya-lila"): its tab of the book's contents
 * (`/read/SB?g=SB_10`, the tab the contents page opens on). Only cantos the index holds.
 */
function wholeDivision(text: string, refs: RefsFile | null | undefined): Entry | null {
  const q = squeeze(text);
  const canto = RE_CANTO.exec(q);
  if (canto) {
    const n = +canto[1];
    const known = refs?.divisions ? Object.keys(refs.divisions).some((k) => k.startsWith(`SB:${n}:`)) : n >= 1 && n <= 12;
    return known ? { id: `jump:canto:${n}`, label: `${BOOK_TITLES.SB} · Canto ${n}`, sub: "The chapters of the canto", href: `${to.book("SB")}?g=SB_${n}`, icon: "chapter", hint: "Jump" } : null;
  }
  const lila = RE_LILA.exec(q);
  if (lila) {
    const key = (lila[1] ?? lila[2]).toUpperCase();
    return { id: `jump:lila:${key}`, label: `${BOOK_TITLES.CC} · ${LILA_NAME[key]}`, sub: "The chapters of the līlā", href: `${to.book("CC")}?g=CC_${key}`, icon: "chapter", hint: "Jump" };
  }
  return null;
}

/* ------------------------------------------------------------------ full-text hits */
/**
 * The hits the search page lists for the same words: those its record table knows and, under a time lens, the talks
 * and letters of the period with every verse, book chapter and song (they carry no date).
 */
function asListed(hits: PagefindHit[], index: KindIndex | null, period: Period): PagefindHit[] {
  if (!(index instanceof SearchTable)) return hits;
  const lens = !!(period.from || period.to);
  return hits.filter((h) => { const u = index.unitOf(h.id); return u >= 0 && (!lens || index.inPeriod(u, period)); });
}
interface LiveHits {
  q: string;
  docs: PagefindDoc[];
  /** how many results the search page lists for these words (a talk once, however many of its passages hold them) */
  total: number;
  /** false while the record table, which says what a result is, has not arrived: no number is promised then */
  exact: boolean;
  /** the words are nowhere in the texts, in any year */
  none: boolean;
  status: "idle" | "loading" | "ready" | "missing";
}
const NO_HITS: LiveHits = { q: "", docs: [], total: 0, exact: false, none: false, status: "idle" };
/**
 * Debounced top-N full-text hits, found and counted as the search page finds and counts them (review findings A4a-07,
 * A4a-22): the same word search ("Krishna" also as the texts spell it, krsna), one row and one count per talk, inside
 * the time lens. Keeps the previous hits on screen while the next query is running.
 */
function useLiveHits(q: string, fallback: string | null, enabled: boolean, from: string | null, until: string | null, n = 6) {
  const [state, setState] = useState<LiveHits>(NO_HITS);
  const run = useRef(0);
  useEffect(() => {
    const id = ++run.current;
    if (!enabled || q.length < 2) { setState(NO_HITS); return; }
    setState((s) => (s.status === "missing" ? s : { ...s, status: "loading" }));
    const period: Period = { from, to: until };
    const t = setTimeout(async () => {
      try {
        // the page's own word search, kept for a moment: "all results" opens the page on the same words without a second search
        let res = (await searchWords(q)).results;
        if (!res.length && fallback) res = (await searchWords(fallback)).results;
        // one of each kind first (verse, talk, letter, book chapter, song) rather than six songs. The kind index is kept
        // between visits; on a first visit it may arrive after these first rows: Pagefind's own order does for this
        // keystroke, and only the count follows when it comes (rows that moved under the reader's Enter would mislead).
        const kinds = await kindIndexSoon();
        const listed = asListed(res, kinds, period);
        const hits = kinds ? bestOfEachKind(listed, kinds) : listed;
        const docs = exactTitleFirst(await Promise.all(hits.slice(0, n).map((h) => h.data())), q);
        if (id === run.current) setState({ q, docs, total: kinds ? resultCount(listed, kinds) : 0, exact: !!kinds, none: !res.length, status: "ready" });
        if (!kinds) {
          loadKindIndex().then((k) => {
            if (id === run.current) setState((s) => ({ ...s, total: resultCount(asListed(res, k, period), k), exact: true }));
          }).catch(() => {});
        }
      } catch (e) {
        if (id === run.current) setState({ q, docs: [], total: 0, exact: false, none: false, status: e instanceof SearchIndexMissing ? "missing" : "ready" });
      }
    }, 140);
    return () => clearTimeout(t);
  }, [q, fallback, enabled, from, until, n]);
  return state;
}

/* ------------------------------------------------------------------ palette */
const PLACEHOLDER = "Search the teachings, or jump: bg 2.13 · 19 apr 1975 · a name · a song…";
/** Below 640 px the field is too short for the examples: they move to a line of their own under it. */
const PLACEHOLDER_PHONE = "Search the teachings, or jump…";
const PHONE = "(max-width: 639.98px)";
const usePhone = () => useSyncExternalStore(
  (changed) => { const m = window.matchMedia(PHONE); m.addEventListener("change", changed); return () => m.removeEventListener("change", changed); },
  () => window.matchMedia(PHONE).matches, () => false);

/** What had focus when the palette was asked to open — noted in the store's own callback, before the dialog takes focus. */
let opener: Element | null = null;

/** Words the palette is to show in its field when it opens next (null: none); taken, and cleared, by the open dialog. */
const usePaletteWords = create<{ words: string | null }>(() => ({ words: null }));
/**
 * Opens the ⌘K palette with `words` already typed in its field (selected, so that typing replaces them and Enter
 * searches for them); without words, or with blank ones, it opens empty, as ⌘K does. When the palette is already open,
 * its field takes the words. For a page that offers "search for this", e.g. the not-found page with the address's
 * words (A10a-22): `openPalette("bhagavad gita 2 13")`.
 */
export function openPalette(words?: string) {
  usePaletteWords.setState({ words: words?.replace(/\s+/g, " ").trim() || null });
  useUi.getState().setPaletteOpen(true);
}

export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen);
  const [opened, setOpened] = useState(false);
  useEffect(() => { if (open) setOpened(true); }, [open]);
  useEffect(() => useUi.subscribe((now, before) => { if (now.paletteOpen && !before.paletteOpen) opener = document.activeElement; }), []);
  // nothing is mounted (and nothing fetched) until the first ⌘K
  return opened || open ? <PaletteDialog /> : null;
}

type Block =
  | { kind: "page"; best: number; pages: Page[] }
  | { kind: "cmd"; best: number; cmds: Cmd[] }
  | (NameGroup & { kind: Exclude<NameKind, "concept"> })
  | (Omit<NameGroup, "kind"> & { kind: "journey" });
/** Among groups that match equally well: pages, commands, then the larger things before the smaller. */
const ORDER: Record<Block["kind"], number> = { page: 0, cmd: 1, book: 2, place: 3, person: 4, song: 5, journey: 6 };
/** An exact name and a name the thing also goes by are one class; so are first words and their aliases, and so on. */
const tier = (r: number) => Math.ceil(r / 10);

function PaletteDialog() {
  const open = useUi((s) => s.paletteOpen);
  const setOpen = useUi((s) => s.setPaletteOpen);
  useBackCloses(open, () => setOpen(false));          // on a phone, Back closes the palette instead of leaving the page (A13-04)
  const { theme, setTheme, readingScale } = usePrefs();
  const lensFrom = useTimeLens((s) => s.from), lensTo = useTimeLens((s) => s.to);
  const lensOn = !!(lensFrom || lensTo);
  const admin = useAccess((s) => s.isAdmin) && accessRequired;
  const navigate = useNavigate();
  const phone = usePhone();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<Recent[]>([]);
  const [deep, setDeep] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  /** true once the reader has moved the selection (arrows, pointer) since the last keystroke */
  const moved = useRef(false);
  /** what each row on screen does, by its value (see RowActions) */
  const actions = useRef(new Map<string, () => void>());

  /** false once a row has been chosen: the reader is on their way somewhere, focus is not put back */
  const dismissed = useRef(true);
  useEffect(() => {
    if (open) { dismissed.current = true; moved.current = false; setRecent(readRecent()); loadPagefind().catch(() => {}); keptKindIndex().catch(() => {}); return; }
    setQ("");
    actions.current.clear();
    // Closed without choosing (Esc, a click outside, ⌘K again): focus goes back to where it was. The dialog itself
    // only knows how to return focus to a trigger button of its own, which this palette does not have.
    const el = opener; opener = null;
    if (!dismissed.current || !(el instanceof HTMLElement)) return;
    const t = window.setTimeout(() => { if (el.isConnected && (!document.activeElement || document.activeElement === document.body)) el.focus({ preventScroll: true }); }, 30);
    return () => window.clearTimeout(t);
  }, [open]);
  useEffect(() => { moved.current = false; listRef.current?.scrollTo({ top: 0 }); }, [q]);
  // words handed over by openPalette(): put in the field and selected once the dialog is open
  const words = usePaletteWords((s) => s.words);
  useEffect(() => {
    if (!open || words == null) return;
    usePaletteWords.setState({ words: null });
    setQ(words);
    // not cancelled on the re-render that clearing the words causes
    requestAnimationFrame(() => inputRef.current?.select());
  }, [open, words]);
  // On a phone the keyboard covers the lower part of the screen: the panel is kept inside what is left of it.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!open || !vv) return;
    const fit = () => rootRef.current?.style.setProperty("--pal-vh", `${Math.round(vv.height)}px`);
    fit();
    vv.addEventListener("resize", fit);
    return () => vv.removeEventListener("resize", fit);
  }, [open]);

  // Devanagari is read as IAST everywhere in the palette; the text as typed is the second attempt for full-text hits
  const typed = q.trim();
  const plan = useMemo(() => planQuery(typed), [typed]);
  const query = plan.primary;
  const t = useMemo(() => typedOf(query), [query]);

  // light indexes, fetched on first open only
  const src = useNameSources(true, deep);
  const refs = useRefsFile(true);
  const manifest = lazyIndex<Manifest>("manifest.json", true);
  const live = useLiveHits(query, plan.fallback, open, lensFrom, lensTo);

  const subOf = (p: Page) => {
    if (!p.book) return p.sub;
    const b = manifest.data?.verseBooks?.find((x) => x.book === p.book);
    return b ? [plural(b.verses, "verse", "verses"), b.divisions > 1 ? plural(b.divisions, "chapter", "chapters") : ""].filter(Boolean).join(" · ") : undefined;
  };
  const pages = useMemo(() => (admin ? [...PAGES, ADMIN_PAGE] : PAGES).map((p) => ({ p, n: [p.label, ...(p.also ?? [])].map(nameOf), bag: nameOf(`${p.label} ${(p.also ?? []).join(" ")} ${p.keywords ?? ""}`) })), [admin]);

  const zen = open && document.documentElement.classList.contains("zen");
  const cmds = useMemo(() => {
    const pct = `Now ${Math.round(readingScale * 100)}%`;
    const size = ["font size", "text size", "reading size"];
    const list: Cmd[] = [];
    if (canRun) list.push({ id: "do:random", label: "Surprise me", sub: "Open a talk, a letter or a verse at random", Icon: Dices, also: ["random", "something at random", "open something at random", "lucky", "shuffle"], hint: "r" });
    list.push({ id: "lens:open", label: "Time lens", sub: lensOn ? `${lensLabel(lensFrom, lensTo)} · change the period` : "Limit the whole site to a period", Icon: CalendarRange, also: ["lens", "period", "limit to years", "date range", "filter by year"] });
    if (lensOn) list.push({ id: "lens:clear", label: "Clear the time lens", sub: "Show all years again", Icon: CalendarX, also: ["clear lens", "all years", "remove the period", "reset lens"] });
    if (canRun) list.push({ id: "do:zen", label: zen ? "Leave zen mode" : "Zen mode", sub: zen ? "Bring the header and footer back" : "Hide the header and footer", Icon: zen ? Minimize2 : Maximize2, also: ["zen", "zen mode", "focus mode", "distraction free", "hide the header", "full screen"], hint: "." });
    list.push({ id: "size:bigger", label: "Larger reading text", sub: pct, Icon: AArrowUp, also: ["bigger text", "larger text", "increase text size", "zoom in", ...size], hint: "+" });
    list.push({ id: "size:smaller", label: "Smaller reading text", sub: pct, Icon: AArrowDown, also: ["smaller text", "decrease text size", "zoom out", ...size], hint: "-" });
    // listed at 100 % too: "normal size" typed then answers "already" rather than opening a search for the words
    const normal = Math.abs(readingScale - 1) <= 0.001;
    list.push({ id: "size:reset", label: "Reading text at its normal size", sub: normal ? "Now 100% · already the normal size" : pct, Icon: RotateCcw, also: ["reset text size", "normal text size", "normal size", "default text size", "reset font size", "reset reading size", ...size] });
    for (const th of THEMES) list.push({ id: `theme:${th.theme}`, label: `${th.label} theme`, Icon: th.Icon, also: [th.label, `${th.label} mode`, "theme", "appearance", "colours", "colors", ...th.also], on: th.theme === theme });
    list.push({ id: "help:shortcuts", label: "Keyboard shortcuts", Icon: Keyboard, also: ["shortcuts", "keys", "hotkeys", "help"], hint: "?" });
    return list.map((c) => ({ c, n: [c.label, ...c.also].map(nameOf) }));
  }, [readingScale, lensOn, lensFrom, lensTo, zen, theme]);

  const jump = useMemo<Entry | null>(() => {
    const r = resolveRef(parseRef(refText(query)), refs.data);
    return r ? { id: `jump:${r.href}`, label: r.label, sub: r.sub, href: r.href, icon: r.type === "verse" ? "verse" : r.type === "day" ? "day" : "chapter", hint: "Jump" } : wholeDivision(query, refs.data);
  }, [query, refs.data]);
  // The concepts (a large list) are fetched once a word of three letters is typed — not for a reference such as "bg 2.13"
  useEffect(() => { if (!jump && t?.w.some((w) => /[a-z]{3}/.test(w))) setDeep(true); }, [jump, t]);
  // Single journeys are worked out from twelve indexes, the talks and letters among them (about 590 kB compressed): too
  // much for every ⌘K. They are loaded when the typed text asks for them ("journey london", "journeys 1976") and from
  // then on listed for any text, in this visit.
  const askJourneys = !!t?.w.some((w) => w.startsWith("journ"));
  const [wantJourneys, setWantJourneys] = useState(false);
  const [journeys, setJourneys] = useState<Journey[] | null>(null);
  useEffect(() => { if (askJourneys) setWantJourneys(true); }, [askJourneys]);
  const journeyNames = useMemo(() => (journeys ?? []).map((j, i) => { const n = [nameOf(j.title), nameOf(j.family)]; return { j, i, n, hay: hayOf(n) }; }), [journeys]);
  const journeysPending = askJourneys && !journeys;

  /** Everything the typed text names, in the order it is listed. */
  const found = useMemo(() => {
    if (!t) return typed === "?" ? { strong: cmds.filter((x) => x.c.id === "help:shortcuts").map((x): Block => ({ kind: "cmd", best: 100, cmds: [x.c] })), weak: [], related: [], concepts: null } : null;
    const blocks: Block[] = [];
    const named = pick(pages, (x) => best(x.n, t), () => 0, 6);
    if (named.list.length) blocks.push({ kind: "page", best: named.best, pages: named.list.map((x) => x.p) });
    const shown = new Set(named.list.map((x) => x.p.href));
    const related = pages.filter((x) => !shown.has(x.p.href) && best(x.n, t) === 0 && rank(x.bag, t) >= STRONG).slice(0, Math.max(0, 6 - named.list.length)).map((x) => x.p);
    const acts = pick(cmds, (x) => best(x.n, t), () => 0, 6);
    if (acts.list.length) blocks.push({ kind: "cmd", best: acts.best, cmds: acts.list.map((x) => x.c) });
    let concepts: NameGroup | null = null;
    for (const g of findNames(src, t)) { if (g.kind === "concept") concepts = g; else blocks.push(g as Block); }
    // "journey london": the word that asks for the journeys is not part of their names
    const tj = askJourneys ? typedOf(wordsOf(query).filter((w) => !w.startsWith("journ")).join(" ")) : t;
    const paths = tj && journeyNames.length ? pick(journeyNames, (x) => (may(x.hay, tj) ? best(x.n, tj) : 0), (x) => -x.i, 6) : null;
    if (paths?.list.length) blocks.push({ kind: "journey", heading: HEADING.journey, best: paths.best, entries: paths.list.map(({ j }) => ({ id: `journey:${j.slug}`, label: j.title, sub: j.blurb, href: to.journey(j.slug), icon: "journey" })) });
    blocks.sort((a, b) => tier(b.best) - tier(a.best) || ORDER[a.kind] - ORDER[b.kind]);
    return { strong: blocks.filter((b) => b.best >= STRONG), weak: blocks.filter((b) => b.best < STRONG), related, concepts };
  }, [t, typed, query, pages, cmds, src, askJourneys, journeyNames]);

  const go = (e: Recent) => {
    setRecent(pushRecent(e));
    dismissed.current = false;
    setOpen(false);
    navigate(e.href);
  };
  const goPage = (p: Page) => go({ label: p.label, sub: subOf(p), href: p.href, icon: "nav" });
  const runCmd = (id: string) => {
    if (id === "do:random") dismissed.current = false;      // off to another page: focus is not put back here
    setOpen(false);
    // "later": after the palette has gone and handed focus back — what opens then takes focus, and returns it there when it closes
    const later = (fn: () => void) => window.setTimeout(fn, 80);
    const scale = (d: number) => { const p = usePrefs.getState(); p.setReadingScale(Math.round((p.readingScale + d) * 100) / 100); };
    if (id.startsWith("theme:")) setTheme(id.slice("theme:".length) as Theme);
    else if (id === "help:shortcuts") later(() => shell.openShortcutsHelp?.());
    else if (id === "lens:open") later(() => { if (document.documentElement.classList.contains("zen")) runShortcut("zen"); openTimeLens(); });      // the lens opens from the header, which zen mode hides
    else if (id === "lens:clear") useTimeLens.getState().clearLens();
    else if (id === "size:reset") usePrefs.getState().setReadingScale(1);
    else if (id === "size:bigger") { if (!runShortcut("bigger")) scale(0.05); }
    else if (id === "size:smaller") { if (!runShortcut("smaller")) scale(-0.05); }
    else if (id.startsWith("do:")) runShortcut(id.slice("do:".length));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!e.nativeEvent.isTrusted) return;      // the "Home" this component sends itself (below)
    // ⌘K / Ctrl+K toggles: close here and keep the Layout's window listener from re-opening
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setOpen(false); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End" || (e.ctrlKey && /^[njp]$/.test(e.key))) moved.current = true;
    // Enter: the selected row's action, from the rows' own record (RowActions); cmdk then leaves the key alone
    if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      const v = rootRef.current?.querySelector('[cmdk-item][aria-selected="true"]')?.getAttribute("data-value");
      const act = v == null ? undefined : actions.current.get(v);
      if (act) { e.preventDefault(); act(); }
    }
  };
  /** A real button inside the palette keeps its own Enter and Space: the palette would take Enter for the selected row. */
  const ownKeys = (e: KeyboardEvent<HTMLElement>) => { if (e.key === "Enter" || e.key === " ") e.stopPropagation(); };
  // Enter takes the first row. Lists that arrive after the text was typed (names on a first visit, concepts) can put a
  // new row first: unless the reader has moved the selection, it follows. "Home" is the library's own way to say so.
  useEffect(() => {
    const root = rootRef.current;
    if (!open || moved.current || !root) return;
    const first = root.querySelector('[cmdk-item]:not([aria-disabled="true"])');
    if (first && first.getAttribute("aria-selected") !== "true") root.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
  });

  const showHits = query.length >= 2 && live.docs.length > 0;
  const searching = query.length >= 2 && live.status === "loading";
  // "See all results" stays while the text search could not be loaded (the search page tries again, and says so if it
  // cannot); it goes only when the words are nowhere in the texts — then the meaning search is the next row
  const showAll = query.length >= 2 && !(live.status === "ready" && live.q === query && live.none);
  // the words are in the texts, but only in talks and letters outside the time lens
  const lensHidesAll = lensOn && query.length >= 2 && live.status === "ready" && live.q === query && !live.none && !live.docs.length;
  const nothing = !!query && !jump && !found?.strong.length && !found?.weak.length && !found?.related.length && !found?.concepts && !showHits && !searching && !journeysPending;
  const elsewhere = query.length >= 3 && !jump;
  // the number the search page will show, or none: never a count of Pagefind's records (A4a-07)
  const counted = live.status === "ready" && live.q === query && live.exact && live.total > 0;

  const pageRow = (p: Page) => <PageRow key={p.href} p={p} sub={subOf(p)} onSelect={() => goPage(p)} />;
  const cmdRow = (c: Cmd) => (
    <Item key={c.id} value={c.id} onSelect={() => runCmd(c.id)} className={cn(ITEM, "items-center")}>
      <IconBox><c.Icon className="size-4" /></IconBox>
      <span className="shrink-0 text-ink">{c.label}</span>
      <span className="hidden min-w-0 flex-1 truncate text-xs text-faint sm:block">{c.sub}</span>
      <span className="flex-1 sm:hidden" />
      {c.on && <Check className="size-4 shrink-0 text-accent" aria-label="current theme" />}
      {c.hint && <kbd className="kbd hidden shrink-0 sm:inline-flex">{c.hint}</kbd>}
    </Item>
  );
  const block = (b: Block) => (
    b.kind === "page" ? <Group key="page" heading="Go to">{b.pages.map(pageRow)}</Group>
      : b.kind === "cmd" ? <Group key="cmd" heading="Commands">{b.cmds.map(cmdRow)}</Group>
        : <Group key={b.kind} heading={b.heading}>{b.entries.map((e) => <Row key={e.id} entry={e} onSelect={() => go(e)} />)}</Group>
  );

  return (
    <Command.Dialog ref={rootRef} open={open} onOpenChange={setOpen} label="Search or jump anywhere" shouldFilter={false} loop onKeyDown={onKeyDown}
      overlayClassName="vani-pal-overlay fixed inset-0 z-[70] bg-[var(--scrim)] backdrop-blur-[3px]"
      contentClassName="vani-pal fixed left-1/2 top-2 z-[71] w-[min(94vw,44rem)] -translate-x-1/2 outline-none sm:top-[max(1rem,11vh)]"
      className="popover flex max-h-[calc(var(--pal-vh,100dvh)-1rem)] flex-col overflow-hidden rounded-2xl sm:max-h-[min(78dvh,40rem)]">
      <style>{PALETTE_CSS}</style>
      {wantJourneys && !journeys && <JourneyFeed onReady={setJourneys} />}
      <div className="border-b border-line">
        <div className="flex items-center gap-2 pl-4 pr-1.5 sm:gap-3 sm:pr-3">
          {searching ? <LoaderCircle className="size-5 shrink-0 animate-spin text-accent" aria-hidden /> : <Search className="size-5 shrink-0 text-faint" aria-hidden />}
          <Command.Input ref={inputRef} value={q} onValueChange={setQ} autoFocus placeholder={phone ? PLACEHOLDER_PHONE : PLACEHOLDER} enterKeyHint="go" autoCapitalize="none"
            className="h-14 w-full min-w-0 bg-transparent text-base text-ink outline-none placeholder:text-faint" />
          <button type="button" onClick={() => setOpen(false)} onKeyDown={ownKeys}
            // the name holds what it shows, "Esc" on a wide screen (outside brackets: axe reads a bracketed word as not
            // part of the name), the cross alone on a phone (WCAG 2.5.3, A11-24)
            aria-label={phone ? "Close" : "Close, Esc"} title={phone ? "Close" : "Close (Esc)"}
            className="btn btn-ghost btn-icon shrink-0 sm:h-8 sm:w-auto sm:rounded-lg sm:px-1.5">
            <X className="size-5 sm:hidden" aria-hidden />
            <kbd className="kbd hidden sm:inline-flex" aria-hidden>Esc</kbd>
          </button>
        </div>
        {phone && !q && <p className="-mt-1 px-4 pb-2.5 text-xs text-faint">Try: bg 2.13 · 19 apr 1975 · a name · a song</p>}
      </div>

      {/* outside the list: a listbox holds only options and groups (A11-24); the list is empty whenever this shows */}
      <div role="status" aria-live="polite" className="px-2">
        {nothing && (
          <p className="px-3 py-8 text-center text-sm text-muted">
            {live.status === "missing"
              ? <>No match in names or sections.</>
              : lensHidesAll
                ? <>Nothing for “{query}” in the time lens {lensLabel(lensFrom, lensTo, true)}.</>
                : <>Nothing found for “{query}”.</>}
          </p>
        )}
      </div>
      <RowActions.Provider value={actions.current}>
      <Command.List ref={listRef} label="Suggestions" onPointerMove={() => { moved.current = true; }}
        // a finger that scrolls the list puts the keyboard away, so that the rows under it can be seen
        onTouchMove={() => { if (document.activeElement === inputRef.current) listRef.current?.focus({ preventScroll: true }); }}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 outline-none">

        {jump && (
          <Group heading="Jump to">
            <Row entry={jump} onSelect={() => go(jump)} accent />
          </Group>
        )}

        {!query && recent.length > 0 && (
          <Group heading="Recent">
            {recent.map((r) => <Row key={`recent:${r.href}`} entry={{ ...r, id: `recent:${r.href}` }} Icon={r.icon === "nav" ? PAGE_AT.get(r.href)?.Icon : undefined} onSelect={() => go(r)} />)}
          </Group>
        )}

        {found?.strong.map(block)}
        {journeysPending && (
          <Group heading={HEADING.journey}>
            <p className="flex items-center gap-2 px-3 py-2 text-sm text-faint"><LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden />Working out the journeys…</p>
          </Group>
        )}
        {found && found.related.length > 0 && <Group heading="Related sections">{found.related.map(pageRow)}</Group>}

        {(showAll || showHits) && (
          <Group heading={<span className="flex items-baseline justify-between gap-3"><span className="label">In the texts</span>{showHits && counted && <span className="text-xs tabular-nums text-faint">{plural(live.total, "result", "results")}{lensOn && ` · time lens ${lensLabel(lensFrom, lensTo, true)}`}</span>}</span>}>
            {showAll && (
              <Item value={`all:${query}`} onSelect={() => go({ label: `Search “${typed}”`, sub: "Full-text search", href: to.search(typed), icon: "search" })} className={cn(ITEM, "items-center")}>
                <IconBox><TextSearch className="size-4" /></IconBox>
                <span className="min-w-0 flex-1 truncate">{counted ? (live.total === 1 ? "See the one result for " : `See all ${nf(live.total)} results for `) : "See all results for "}<b className="font-semibold text-ink">“{query}”</b>{plan.transliterated && <span className="text-faint"> · from Devanagari</span>}</span>
                <CornerDownLeft className="size-3.5 shrink-0 text-faint" aria-hidden />
              </Item>
            )}
            {live.status === "missing" && (
              // on the site this is a dropped connection or an expired pass, never a missing build (A4a-09)
              <p className="px-3 py-1.5 text-xs text-faint">
                The text search could not be loaded just now; the search page tries again.{import.meta.env.DEV && " Development: the index is built with npm run search-index."}
              </p>
            )}
            {lensHidesAll && (
              // the palette stays open: the same words, all years
              <Item value="lens:clear:texts" onSelect={() => useTimeLens.getState().clearLens()} className={cn(ITEM, "items-center")}>
                <IconBox><CalendarX className="size-4" /></IconBox>
                <span className="min-w-0 flex-1 truncate">Clear the time lens <span className="text-faint">· found in talks and letters of other years</span></span>
              </Item>
            )}
            {showHits && live.docs.map((d, i) => {
              const kind = kindOf(d); const href = hitHref(d);
              const sub = [d.meta.date ? fmtDate(d.meta.date, { year: "numeric", month: "short", day: "numeric" }) : "", d.meta.place ?? "", kind === "Verse" || kind === "Book" ? d.meta.sub ?? "" : "", kind === "Song" ? songAuthor(d.meta.author) : ""].filter(Boolean).join(" · ");
              return (
                <Item key={`hit:${href}:${i}`} value={`hit:${href}:${i}`} onSelect={() => go({ label: d.meta.title || href, sub: sub || KIND_META[kind].label, href, icon: KIND_ICON[kind] })} className={ITEM}>
                  <span className="mt-0.5 shrink-0 rounded-full bg-surface"><span className={cn("block w-[4.25rem] rounded-full border px-1.5 py-0.5 text-center text-xs font-semibold uppercase tracking-wide sm:w-[3.6rem] sm:text-[10px] sm:tracking-wider", KIND_META[kind].badge, HIT_TINT[kind])}>{KIND_META[kind].label}</span></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate font-medium text-ink">{d.meta.title}</span>
                      {sub && <span className="hidden shrink-0 truncate text-xs text-faint sm:inline">{sub}</span>}
                    </span>
                    {/* the index holds the text without its source markup (scripts/build_search.mjs plain()), as the search page shows it */}
                    <span className="line-clamp-1 text-[13px] text-muted [&_mark]:rounded-sm [&_mark]:bg-accent-soft [&_mark]:px-0.5 [&_mark]:text-ink" dangerouslySetInnerHTML={{ __html: d.excerpt }} />
                  </span>
                </Item>
              );
            })}
          </Group>
        )}

        {found?.concepts && (
          <Group heading="Concepts" note={<KgNotice compact className="mt-1.5 py-1.5" />}>
            {found.concepts.entries.map((e) => <Row key={e.id} entry={e} onSelect={() => go(e)} />)}
          </Group>
        )}
        {found?.weak.map(block)}
        {elsewhere && (
          <Group heading="Search elsewhere">
            <Item value={`meaning:${query}`} onSelect={() => go({ label: `By meaning: “${typed}”`, sub: "Search by meaning", href: to.meaning(typed), icon: "search" })} className={cn(ITEM, "items-center")}>
              <IconBox><TextSearch className="size-4" /></IconBox>
              <span className="min-w-0 flex-1 truncate">Search by meaning: passages close to <b className="font-semibold text-ink">“{query}”</b></span>
            </Item>
            {t && t.w.length <= 3 && !/\d/.test(query) && (
              <Item value={`dictionary:${query}`} onSelect={() => go({ label: `Dictionary: “${query}”`, sub: "Sanskrit dictionary", href: `${to.dictionary()}?q=${encodeURIComponent(query)}`, icon: "search" })} className={cn(ITEM, "items-center")}>
                <IconBox><Languages className="size-4" /></IconBox>
                <span className="min-w-0 flex-1 truncate">Sanskrit dictionary: words like <b className="font-semibold text-ink">“{query}”</b></span>
              </Item>
            )}
          </Group>
        )}

        {!query && (
          <>
            {MENU.map((g) => (
              <Group key={g.label} heading={g.label} note={g.note && <NoteChip note={g.note} className="mt-1.5 max-sm:text-xs" />}>
                {g.pages.filter((p) => !p.typed).map(pageRow)}
              </Group>
            ))}
            <Group heading="Commands">{cmds.map((x) => cmdRow(x.c))}</Group>
          </>
        )}
      </Command.List>
      </RowActions.Provider>

      <div className="hidden items-center gap-4 border-t border-line bg-bg/60 px-4 py-2 text-xs text-faint sm:flex">
        <span className="flex items-center gap-1"><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> navigate</span>
        <span className="flex items-center gap-1"><kbd className="kbd">↵</kbd> open</span>
        <span className="flex items-center gap-1"><kbd className="kbd">esc</kbd> close</span>
        <span className="ml-auto flex items-center gap-1.5"><Waypoints className="size-3.5" aria-hidden />Vāṇī Atlas</span>
      </div>
    </Command.Dialog>
  );
}

/** Mounted once the journeys are asked for: loads their indexes (shared with the journeys pages) and hands the list up
 *  once — an empty one when they cannot be worked out. */
function JourneyFeed({ onReady }: { onReady: (list: Journey[]) => void }) {
  const { list, pending } = useJourneys();
  useEffect(() => { if (!pending) onReady(list); }, [pending, list, onReady]);
  return null;
}

/* ------------------------------------------------------------------ rows */
/** The chosen row's faint lines take the muted ink: faint on accent-soft is under 4.5:1 in dark and light (A11-24). */
const ITEM = "flex cursor-pointer select-none items-start gap-3 rounded-xl px-3 py-2 text-sm text-muted outline-none transition-colors data-[selected=true]:bg-accent-soft data-[selected=true]:text-ink data-[selected=true]:[&_.text-faint]:text-muted";
const IconBox = ({ children, accent }: { children: ReactNode; accent?: boolean }) => (
  <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg border", accent ? "border-accent bg-accent text-accent-ink" : "border-line bg-bg text-muted")}>{children}</span>
);
/** `note` stands under the heading and is read with it: the group is named "Concepts, AI-extracted, pending review". */
function Group({ heading, note, children }: { heading: ReactNode; note?: ReactNode; children: ReactNode }) {
  return (
    <Command.Group heading={<>{typeof heading === "string" ? <span className="label block">{heading}</span> : heading}{note}</>} className="mb-1 [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5">
      {children}
    </Command.Group>
  );
}
/**
 * What each row does, by its value. Enter is answered from here (PaletteDialog's onKeyDown) before cmdk answers it: cmdk
 * gives a row its listener in an effect, so a row drawn a moment before Enter — a list that arrived after the typing,
 * on a slow device — could let the Enter go by and leave the palette open.
 */
const RowActions = createContext<Map<string, () => void> | null>(null);
type ItemProps = Omit<ComponentProps<typeof Command.Item>, "value" | "onSelect"> & { value: string; onSelect: () => void };
function Item({ value, onSelect, ...rest }: ItemProps) {
  useContext(RowActions)?.set(value.trim(), onSelect);      // cmdk keeps the value trimmed in data-value
  return <Command.Item value={value} onSelect={onSelect} {...rest} />;
}
function Row({ entry, onSelect, accent, Icon }: { entry: Entry; onSelect: () => void; accent?: boolean; Icon?: Icon }) {
  const I = Icon ?? ICONS[entry.icon] ?? ArrowRight;
  return (
    <Item value={entry.id} onSelect={onSelect} className={cn(ITEM, "items-center")}>
      <IconBox accent={accent}><I className="size-4" /></IconBox>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-ink", accent && "font-display text-base font-semibold")}>{entry.label}</span>
        {entry.sub && <span className="block truncate text-xs text-faint">{entry.sub}</span>}
      </span>
      {entry.hint && <span className="flex shrink-0 items-center gap-1 text-xs text-faint">{entry.hint}<CornerDownLeft className="size-3" aria-hidden /></span>}
    </Item>
  );
}
function PageRow({ p, sub, onSelect }: { p: Page; sub?: string; onSelect: () => void }) {
  return (
    <Item value={`nav:${p.href}:${p.label}`} onSelect={onSelect} className={cn(ITEM, "items-center")}>
      <IconBox><p.Icon className="size-4" /></IconBox>
      <span className="truncate text-ink">{p.label}</span>
      {p.note && (
        <>
          <span aria-hidden title={noteText(p.note)} className="shrink-0 rounded-[5px] border border-line-strong px-1 text-xs font-semibold leading-[0.9375rem] tracking-[0.06em] text-muted sm:text-[0.625rem]">{p.note.tag}</span>
          <span className="sr-only"> ({noteText(p.note)})</span>
        </>
      )}
      {sub && <span className="hidden min-w-0 flex-1 truncate text-xs text-faint sm:block">{sub}</span>}
    </Item>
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
