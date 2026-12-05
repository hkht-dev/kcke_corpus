/** Site map: the single source for the header mega-menu, the mobile menu sheet, the tab bar and the footer. */
import {
  BookMarked, BookOpen, Braces, BrainCircuit, CalendarDays, CalendarRange, ClipboardCheck, CodeXml, Compass, Database, Globe, Highlighter, House, Info,
  LayoutDashboard, Languages, Library, Lightbulb, Mail, MapPin, MessageCircleQuestion, MicVocal, Music, Orbit, Route, ScrollText, Search, Shapes, Sparkles,
  UserRound, Users, Waypoints, Workflow, type LucideIcon,
} from "lucide-react";

export type Tone = "accent" | "verses" | "lectures" | "letters" | "books" | "convo";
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
      { to: "/read", label: "Scriptures", desc: "Bhagavad-gītā, Bhāgavatam, Caitanya-caritāmṛta and more, verse by verse", icon: BookOpen, tone: "verses" },
      { to: "/books", label: "Books", desc: "The prose books, chapter by chapter", icon: Library, tone: "books" },
      { to: "/songs", label: "Songs", desc: "Vaiṣṇava songs: lyrics, translations, songbooks and sing-along", icon: Music, tone: "letters" },
      { to: "/slokas", label: "Śloka index", desc: "Find any verse by its first line", icon: ScrollText, tone: "verses" },
      { to: "/dictionary", label: "Sanskrit dictionary", desc: "Every word-for-word meaning, across the corpus", icon: Languages, tone: "convo" },
    ],
  },
  {
    id: "listen", label: "Listen & Letters", short: "Listen", blurb: "The spoken and written word: classes, walks, conversations and correspondence, dated and placed.",
    items: [
      { to: "/lectures", label: "Talks", desc: "Lectures, morning walks and room conversations", icon: MicVocal, tone: "lectures" },
      { to: "/qa", label: "Q&A", desc: "Questions asked, and how they were answered", icon: MessageCircleQuestion, tone: "convo" },
      { to: "/letters", label: "Letters", desc: "Three decades of correspondence", icon: Mail, tone: "letters" },
      { to: "/people", label: "People", desc: "Disciples, guests and correspondents", icon: Users, tone: "letters" },
      { to: "/people/network", label: "Network", desc: "Who is connected to whom", icon: Waypoints, tone: "books" },
    ],
  },
  {
    id: "explore", label: "Explore", short: "Explore", blurb: "See the teachings in time and space — where each word was spoken, and how everything connects.",
    items: [
      { to: "/timeline", label: "Timeline", desc: "Every talk and letter along the years", icon: CalendarRange, tone: "lectures" },
      { to: "/globe", label: "Globe", desc: "Follow the travels around the world", icon: Globe, tone: "books" },
      { to: "/places", label: "Places", desc: "Cities, temples and what was said there", icon: MapPin, tone: "letters" },
      { to: "/today", label: "On this day", desc: "What happened on today's date", icon: CalendarDays, tone: "accent" },
      { to: "/journeys", label: "Journeys", desc: "Guided paths through the corpus", icon: Route, tone: "verses" },
      { to: "/explore", label: "Explore hub", desc: "Atlases, flows and trends", icon: Compass, tone: "convo" },
      { to: "/constellation", label: "Constellation", desc: "The corpus as a night sky", icon: Orbit, tone: "books" },
    ],
  },
  {
    id: "knowledge", label: "Knowledge", short: "Knowledge", note: { tag: "AI", title: "AI-extracted", detail: "pending review" },
    blurb: "A study layer drawn out of the texts — concepts, analogies, arguments, instructions — each tied back to the passage it came from.",
    items: [
      { to: "/knowledge", label: "Knowledge hub", desc: "The teachings as a map of ideas — start here", icon: Lightbulb, tone: "accent" },
      { to: "/knowledge/atlas", label: "Concept galaxy", desc: "The concept atlas: every idea on one map", icon: BrainCircuit, tone: "convo" },
      {
        to: "/knowledge/browse", label: "Catalogues", desc: "Six catalogues, every entry linked to its source passage", icon: Shapes, tone: "books",
        // names and order as on the catalogue pages themselves
        children: [
          { to: "/knowledge/questions", label: "Questions" }, { to: "/knowledge/analogies", label: "Analogies" }, { to: "/knowledge/refuted", label: "Views answered" },
          { to: "/knowledge/chains", label: "Processes" }, { to: "/knowledge/instructions", label: "Instructions" }, { to: "/knowledge/stories", label: "Stories" },
        ],
      },
      { to: "/knowledge/review", label: "Review status", desc: "Pipeline health: what a person has checked, what is pending", icon: ClipboardCheck, tone: "lectures" },
      { to: "/pipeline", label: "Stage 3 → Stage 4", desc: "Which source files have a knowledge extraction, with coverage", icon: Workflow, tone: "letters" },
    ],
  },
  {
    id: "more", label: "More", short: "More", blurb: "Your own reading, and how this site is made: every page is traceable to its unaltered source file.",
    items: [
      { to: "/me", label: "My dashboard", desc: "Reading time, streaks and saved items", icon: LayoutDashboard, tone: "accent" },
      { to: "/me/highlights", label: "Highlights", desc: "Passages you have marked", icon: Highlighter, tone: "verses" },
      { to: "/whats-new", label: "What's new", desc: "Recent additions and changes", icon: Sparkles, tone: "convo" },
      { to: "/source", label: "Source files", desc: "Browse the original JSON, untouched", icon: Braces, tone: "lectures" },
      { to: "/open-data", label: "Open data", desc: "Download the indexes", icon: Database, tone: "books" },
      { to: "/embed", label: "Embed", desc: "Put a verse or a talk on your own site", icon: CodeXml, tone: "letters" },
      { to: "/about", label: "About", desc: "The project and its sources", icon: Info, tone: "accent" },
    ],
  },
];

/** Routes that belong to a menu entry without sharing its path prefix. */
const ALIASES: [RegExp, string][] = [
  [/^\/(verse|compare)(\/|$)/, "/read"],
  [/^\/day(\/|$)/, "/today"],
  [/^\/login(\/|$)/, "/me"],
  [/^\/knowledge\/(concept|domain)(\/|$)/, "/knowledge/atlas"],
  [/^\/knowledge\/unit(\/|$)/, "/knowledge/browse"],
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

export interface TabDef { to: string; label: string; icon: LucideIcon; match: (p: string) => boolean }
export const TABS: TabDef[] = [
  { to: "/", label: "Home", icon: House, match: (p) => p === "/" },
  { to: "/read", label: "Read", icon: BookMarked, match: (p) => /^\/(read|verse|compare|books|songs|slokas|dictionary)(\/|$)/.test(p) },
  { to: "/lectures", label: "Talks", icon: MicVocal, match: (p) => /^\/(lectures|qa)(\/|$)/.test(p) },
  { to: "/search", label: "Search", icon: Search, match: (p) => /^\/search(\/|$)/.test(p) },
  { to: "/me", label: "Me", icon: UserRound, match: (p) => /^\/(me|login)(\/|$)/.test(p) },
];

/** Tailwind classes per collection tone (kept literal so the compiler sees them). */
export const TONE: Record<Tone, { text: string; tile: string }> = {
  accent: { text: "text-accent", tile: "bg-accent/12 text-accent ring-accent/20" },
  verses: { text: "text-verses", tile: "bg-verses/12 text-verses ring-verses/20" },
  lectures: { text: "text-lectures", tile: "bg-lectures/12 text-lectures ring-lectures/20" },
  letters: { text: "text-letters", tile: "bg-letters/12 text-letters ring-letters/20" },
  books: { text: "text-books", tile: "bg-books/12 text-books ring-books/20" },
  convo: { text: "text-convo", tile: "bg-convo/12 text-convo ring-convo/20" },
};
