/** Site map: the single source for the header mega-menu, the mobile menu sheet, the tab bar and the footer. */
import {
  BookMarked, BookOpen, Braces, BrainCircuit, CalendarDays, CalendarRange, ClipboardCheck, Compass, Database, Globe, Highlighter, House, Info,
  LayoutDashboard, Languages, Library, Lightbulb, Mail, MapPin, MessageCircleQuestion, MicVocal, Music, Orbit, Route, ScrollText, Search, Shapes, Sparkles,
  TextSearch, TrendingUp, UserRound, Users, Waypoints, Workflow, type LucideIcon,
} from "lucide-react";
import { to } from "@/lib/refs";
import { kgTo } from "@/lib/kg";

/** Only the five collections carry their colour in the menus (verses, talks, letters, books, songs); every other entry is accent. */
export type Tone = "accent" | "verses" | "lectures" | "letters" | "books" | "songs";
export interface NavChild { to: string; label: string }
/** `children` are the item's sub-pages: shown as small links under it; any of them makes the item current. */
export interface NavItem { to: string; label: string; desc: string; icon: LucideIcon; tone: Tone; children?: NavChild[] }
/** A standing caveat that travels with a group wherever it is listed; `tag` is its two-letter form for the header. */
export interface NavNote { tag: string; title: string; detail: string }
/** `short` is the header label between lg and xl. */
export interface NavGroup { id: string; label: string; short: string; blurb: string; note?: NavNote; items: NavItem[] }
export const noteText = (n: NavNote) => `${n.title} · ${n.detail}`;

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "read", label: "Read", short: "Read", blurb: "The books, verse by verse and chapter by chapter — with Sanskrit, synonyms, translation and purport.",
    items: [
      { to: to.library(), label: "Scriptures", desc: "Bhagavad-gītā, Bhāgavatam, Caitanya-caritāmṛta and more", icon: BookOpen, tone: "verses" },
      { to: to.proseBooks(), label: "Books", desc: "The prose books, chapter by chapter", icon: Library, tone: "books" },
      { to: to.songs(), label: "Songs", desc: "Vaiṣṇava songs: lyrics, translations, sing-along", icon: Music, tone: "songs" },
      { to: to.slokas(), label: "Śloka index", desc: "Find any verse by its first line", icon: ScrollText, tone: "accent" },
      { to: to.dictionary(), label: "Sanskrit dictionary", desc: "Every word-for-word meaning, across the corpus", icon: Languages, tone: "accent" },
    ],
  },
  {
    id: "listen", label: "Talks & Letters", short: "Talks", blurb: "The spoken and written word: classes, walks, conversations and correspondence, dated and placed.",
    items: [
      { to: to.lectures(), label: "Talks", desc: "Lectures, morning walks and room conversations", icon: MicVocal, tone: "lectures" },
      { to: to.qa(), label: "Questions people asked", desc: "Each question and his answer, in the exact words of the talks", icon: MessageCircleQuestion, tone: "accent" },
      { to: to.letters(), label: "Letters", desc: "Three decades of correspondence", icon: Mail, tone: "letters" },
      { to: to.people(), label: "People", desc: "Disciples, guests and correspondents", icon: Users, tone: "accent" },
      { to: to.network(), label: "Network", desc: "Who spoke in the same talks, and who received letters", icon: Waypoints, tone: "accent" },
    ],
  },
  {
    id: "explore", label: "Explore", short: "Explore", blurb: "See the teachings in time and space — where each word was spoken, and how everything connects.",
    items: [
      { to: to.timeline(), label: "Timeline", desc: "Every talk and letter along the years", icon: CalendarRange, tone: "accent" },
      { to: to.globe(), label: "Globe", desc: "Follow the travels around the world", icon: Globe, tone: "accent" },
      { to: to.places(), label: "Places", desc: "Cities, temples and what was said there", icon: MapPin, tone: "accent" },
      { to: to.today(), label: "On this day", desc: "What happened on today's date", icon: CalendarDays, tone: "accent" },
      { to: to.journeys(), label: "Journeys", desc: "Guided paths through the corpus", icon: Route, tone: "accent" },
      { to: to.explore(), label: "Explore hub", desc: "Atlases, flows and trends", icon: Compass, tone: "accent" },
      { to: to.constellation(), label: "Constellation", desc: "The corpus as a night sky", icon: Orbit, tone: "accent" },
      // not under Knowledge: the results are the texts themselves, not AI-extracted items (src/features/sem)
      { to: to.meaning(), label: "Search by meaning", desc: "A thought in your own words; passages close in meaning", icon: TextSearch, tone: "accent" },
      { to: "/ask", label: "Ask", desc: "A question answered only with his own passages, never a written answer", icon: MessageCircleQuestion, tone: "accent" },   // audit package ask (U3)
    ],
  },
  {
    id: "knowledge", label: "Knowledge", short: "Knowledge", note: { tag: "AI", title: "AI-extracted", detail: "pending review" },
    blurb: "A study layer drawn out of the texts — concepts, analogies, arguments, instructions — each tied back to the passage it came from.",
    items: [
      { to: kgTo.hub(), label: "Knowledge hub", desc: "The teachings as a map of ideas — start here", icon: Lightbulb, tone: "accent" },
      { to: kgTo.atlas(), label: "Concept galaxy", desc: "The concept atlas: every idea on one map", icon: BrainCircuit, tone: "accent" },
      {
        to: to.catalogues(), label: "Catalogues", desc: "Six catalogues, every entry linked to its source passage", icon: Shapes, tone: "accent",
        // names and order as on the catalogue pages themselves
        children: [
          { to: kgTo.catalog("questions"), label: "Questions" }, { to: kgTo.catalog("analogies"), label: "Analogies" }, { to: kgTo.catalog("refuted"), label: "Views answered" },
          { to: kgTo.catalog("chains"), label: "Processes" }, { to: kgTo.catalog("instructions"), label: "Instructions" }, { to: kgTo.catalog("stories"), label: "Stories" },
        ],
      },
      { to: kgTo.asked(), label: "Question atlas", desc: "The questions of the talks, mapped by year, kind, theme and asker", icon: MessageCircleQuestion, tone: "accent" },
      { to: kgTo.time(), label: "Themes over time", desc: "How subject areas and concepts rise and fall across the years", icon: TrendingUp, tone: "accent" },
      { to: kgTo.review(), label: "Review status", desc: "How far the extraction has got and what awaits review", icon: ClipboardCheck, tone: "accent" },
    ],
  },
  {
    id: "more", label: "More", short: "More", blurb: "Your own reading, and how this site is made: every page is traceable to its unaltered source file.",
    items: [
      { to: to.me(), label: "My Atlas", desc: "Reading time, streaks and saved items", icon: LayoutDashboard, tone: "accent" },
      // each label is the page's own h1 (design rule "nav label = page h1"; the tab title follows the label)
      { to: to.highlights(), label: "Highlights & notes", desc: "Passages you have marked", icon: Highlighter, tone: "accent" },
      { to: "/plans", label: "Reading plans", desc: "Continue where you stopped, on any device; read a book at your pace", icon: BookMarked, tone: "accent" },   // plans (U9)
      { to: to.whatsNew(), label: "What’s new", desc: "Recent additions and changes", icon: Sparkles, tone: "accent" },
      { to: to.sources(), label: "Source files", desc: "Browse the original JSON, untouched", icon: Braces, tone: "accent" },
      { to: to.pipeline(), label: "Extraction coverage", desc: "Which texts have a knowledge file, and which are waiting", icon: Workflow, tone: "accent" },
      // not "Open data": the files are served to signed-in, approved readers only (the page says so); "open data" stays a palette word
      { to: to.openData(), label: "Data files", desc: "The JSON files behind the site, for approved readers", icon: Database, tone: "accent" },
      // Embed (/embed) is not listed while it is on hold: on a locked site an embed frame shows the sign-in page (STATUS_REPORT 9.5)
      { to: to.about(), label: "About", desc: "The project and its sources", icon: Info, tone: "accent" },
    ],
  },
];

/** Routes that belong to a menu entry without sharing its path prefix: [what the path looks like, the entry it belongs to]. */
const ALIASES: [RegExp, string][] = [
  [/^\/(verse|compare)(\/|$)/, to.library()],
  [/^\/day(\/|$)/, to.today()],
  [/^\/login(\/|$)/, to.me()],
  [/^\/knowledge\/(concept|domain)(\/|$)/, kgTo.atlas()],
  [/^\/stage4(\/|$)/, to.pipeline()],
];
const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);
const under = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

/** The `to` of the sub-page link the current path belongs to, or null. */
export function activeChild(pathname: string): string | null {
  for (const it of ALL_ITEMS) for (const c of it.children ?? []) if (under(pathname, c.to)) return c.to;
  return null;
}
/** The `to` of the menu entry the current path belongs to (a sub-page, an alias, else the longest matching prefix), or null. */
export function activeNav(pathname: string): string | null {
  for (const it of ALL_ITEMS) if (it.children?.some((c) => under(pathname, c.to))) return it.to;
  for (const [re, to] of ALIASES) if (re.test(pathname)) return to;
  let best: string | null = null;
  for (const it of ALL_ITEMS) if (under(pathname, it.to) && (!best || it.to.length > best.length)) best = it.to;
  return best;
}
export const activeGroup = (pathname: string): string | null => {
  const a = activeNav(pathname);
  return a ? NAV_GROUPS.find((g) => g.items.some((i) => i.to === a))?.id ?? null : null;
};

/**
 * The tab a page lights in the bottom bar. The bar has five places and the menu five groups, so every page of the menu
 * belongs to one tab, by the menu's own grouping: Read → Read; Talks & Letters, and the pages that place the talks and
 * letters in time and space (timeline, globe, places, days) → Talks; the rest of Explore and the knowledge layer → Search
 * (ways of finding); More → Me (your own reading, and how the site is made — where an app keeps its "about" pages).
 * Only a page that is in no menu (the not-found page) lights nothing.
 */
const TALKS_TOO = new Set<string>([to.timeline(), to.globe(), to.places(), to.today()]);
export function tabOf(pathname: string): string | null {
  if (pathname === "/") return "home";
  if (/^\/search(\/|$)/.test(pathname)) return "search";
  if (/^\/(login|admin|embed)(\/|$)/.test(pathname)) return "me";
  const item = activeNav(pathname);
  const group = item ? NAV_GROUPS.find((g) => g.items.some((i) => i.to === item))?.id : null;
  switch (group) {
    case "read": return "read";
    case "listen": return "talks";
    case "explore": return TALKS_TOO.has(item!) ? "talks" : "search";
    case "knowledge": return "search";
    case "more": return "me";
    default: return null;
  }
}
export interface TabDef { id: string; to: string; label: string; icon: LucideIcon }
export const TABS: TabDef[] = [
  { id: "home", to: to.home(), label: "Home", icon: House },
  { id: "read", to: to.library(), label: "Read", icon: BookMarked },
  { id: "talks", to: to.lectures(), label: "Talks", icon: MicVocal },
  { id: "search", to: to.search(), label: "Search", icon: Search },
  { id: "me", to: to.me(), label: "Me", icon: UserRound },
];

/** Tailwind classes per collection tone (kept literal so the compiler sees them). */
export const TONE: Record<Tone, { text: string; tile: string }> = {
  accent: { text: "text-accent", tile: "bg-accent/12 text-accent ring-accent/20" },
  verses: { text: "text-verses", tile: "bg-verses/12 text-verses ring-verses/20" },
  lectures: { text: "text-lectures", tile: "bg-lectures/12 text-lectures ring-lectures/20" },
  letters: { text: "text-letters", tile: "bg-letters/12 text-letters ring-letters/20" },
  books: { text: "text-books", tile: "bg-books/12 text-books ring-books/20" },
  songs: { text: "text-songs", tile: "bg-songs/12 text-songs ring-songs/20" },
};
