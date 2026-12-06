/** Pathname → section / item classification for the reading-time tracker and progress recorder. */
import { BOOK_TITLES, divisionLabel, verseLabel } from "@/lib/refs";
import { dateOfId } from "./stats";
import { useSaved, type Section } from "./store";

export interface PathItem {
  kind: "verse" | "chapter" | "lecture" | "letter" | "song";
  id: string;
  href: string;
  /** used when the page has not named the text itself (see titleFor) */
  fallbackTitle: string;
  /** the name is this, whatever the page under it says (a verse open in the side panel over another page) */
  fixedTitle?: string;
  /** progress set key + the compact entry stored in it (see store.ts) */
  book: string;
  entry: string;
}
export interface PathInfo { track: boolean; section: Section; item?: PathItem }

export const VERSE_BOOK = /^(BG|SB|CC|ISO|NOI)(?=_|$)/;
const EXPLORE = new Set(["explore", "timeline", "globe", "places", "people", "day", "today", "dictionary", "slokas", "search", "meaning", "journeys", "constellation"]);
/** the AI-extracted knowledge layer: its time is told apart from the time spent with the texts themselves */
const KNOWLEDGE = new Set(["knowledge", "stage4"]);
const SCRIPTURE = new Set(["read", "verse", "compare"]);
/** the dashboard, sign-in and the administrators' page are not reading */
const UNTRACKED = new Set(["me", "login", "admin"]);
/** /songs/<these>/… are lists of songs, not songs */
const SONG_LISTS = new Set(["authors", "books", "moods", "ragas"]);
/* Fallback titles — shown only when a page was left before it had named itself. They say what the text is in words
   a reader knows ("Talk of 19 February 1966"), never the file's id ("660219 BG UNKNOWN NEW YORK"). */
const talkTitle = (id: string) => { const d = dateOfId("lecture", id); return d ? `Talk of ${d}` : "A talk"; };
const letterTitle = (id: string) => { const d = dateOfId("letter", id); return d ? `Letter of ${d}` : "A letter"; };
function proseTitle(stem: string): string {
  const ch = stem.match(/_CH0*(\d+)[A-Z]?$/i);
  if (ch) return `Chapter ${ch[1]}`;
  const words = stem.replace(/^[A-Z0-9]+_/, "").replace(/_/g, " ").trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : "A chapter";
}
function songTitle(id: string): string {
  const words = id.replace(/^SONG_/i, "").replace(/_/g, " ").trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : "A song";
}
const dec = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
/** "BG_2_13" → its entry in the progress set "v:BG": "2_13" */
export const verseEntry = (id: string) => { const m = id.match(VERSE_BOOK); return m ? id.slice(m[1].length + 1) || id : id; };

export function classify(pathname: string): PathInfo {
  const p = pathname.split("/").filter(Boolean).map(dec);
  const head = p[0] ?? "";
  if (UNTRACKED.has(head)) return { track: false, section: "other" };
  const href = `/${p.map(encodeURIComponent).join("/")}`;

  if (SCRIPTURE.has(head)) {
    if (head === "verse" && p[1] && VERSE_BOOK.test(p[1])) {
      const id = p[1]; const book = id.match(VERSE_BOOK)![1];
      return { track: true, section: "scriptures", item: { kind: "verse", id, href, fallbackTitle: verseLabel(id), book: `v:${book}`, entry: verseEntry(id) } };
    }
    if (head === "read" && p[1] && p[2] && VERSE_BOOK.test(p[2])) {
      const key = p[2]; const book = key.match(VERSE_BOOK)![1];
      const title = key === book ? (BOOK_TITLES[book] ?? book) : `${BOOK_TITLES[book] ?? book} · ${divisionLabel(key)}`;
      return { track: true, section: "scriptures", item: { kind: "chapter", id: key, href, fallbackTitle: title, book: `c:${book}`, entry: key } };
    }
    return { track: true, section: "scriptures" };
  }
  if (head === "books") {
    if (p[1] && p[2]) return { track: true, section: "books", item: { kind: "chapter", id: p[2], href, fallbackTitle: proseTitle(p[2]), book: `p:${p[1]}`, entry: p[2] } };
    return { track: true, section: "books" };
  }
  if (head === "lectures") {
    if (p[1] && /^\d{4,}/.test(p[1])) return { track: true, section: "talks", item: { kind: "lecture", id: p[1], href, fallbackTitle: talkTitle(p[1]), book: "lectures", entry: p[1] } };
    return { track: true, section: "talks" };
  }
  if (head === "letters") {
    if (p[1] && /^LTR_/.test(p[1])) return { track: true, section: "letters", item: { kind: "letter", id: p[1], href, fallbackTitle: letterTitle(p[1]), book: "letters", entry: p[1] } };
    return { track: true, section: "letters" };
  }
  if (head === "songs") {
    if (p[1] && !SONG_LISTS.has(p[1]) && /^[A-Za-z0-9_-]+$/.test(p[1])) return { track: true, section: "songs", item: { kind: "song", id: p[1], href, fallbackTitle: songTitle(p[1]), book: "songs", entry: p[1] } };
    return { track: true, section: "songs" };
  }
  if (head === "qa") return { track: true, section: "qa" };
  if (KNOWLEDGE.has(head)) return { track: true, section: "knowledge" };
  if (EXPLORE.has(head)) return { track: true, section: "explore" };
  return { track: true, section: "other" };
}

/** A verse open in the side panel (useUi().drawerVerse) is what is being read while the panel is open. */
export function drawerItem(id: string | null | undefined): PathItem | null {
  if (!id || !/^(BG|SB|CC|ISO|NOI)_[\w-]+$/.test(id)) return null;
  const book = id.match(VERSE_BOOK)![1];
  const label = verseLabel(id);
  return { kind: "verse", id, href: `/verse/${encodeURIComponent(id)}`, fallbackTitle: label, fixedTitle: label, book: `v:${book}`, entry: verseEntry(id) };
}

const SITE = "Vāṇī Atlas";
/**
 * The name of a text, the same everywhere on /me ("Recently read", "Continue reading" and "Bookmarks" agree; review
 * finding A7b-35): the title of its bookmark when it has one, else the title its page gives its bookmark button, else
 * the page's document title (site name stripped), else a label made from the id.
 */
export function titleFor(item: PathItem): string {
  const saved = useSaved.getState().items.find((i) => i.href === item.href);
  if (saved?.title.trim()) return saved.title;
  if (item.fixedTitle) return item.fixedTitle;
  if (typeof document === "undefined") return item.fallbackTitle;
  for (const el of document.querySelectorAll<HTMLElement>("[data-bookmark-href]")) {
    if (el.dataset.bookmarkHref === item.href && el.dataset.bookmarkTitle?.trim()) return el.dataset.bookmarkTitle.trim();
  }
  const raw = document.title.trim();
  if (!raw || raw.startsWith(SITE)) return item.fallbackTitle;
  const cleaned = raw.replace(new RegExp(`\\s*[—–|·:-]\\s*${SITE}.*$`), "").trim();
  return cleaned || item.fallbackTitle;
}

/* ------------------------------------------------------------------ where the reader is in a text */
/**
 * The elements that name a place in each kind of text, as the pages render them and honour them in an address:
 * purport paragraphs of a verse (#p3, VerseLayers), paragraphs of a book chapter (#p12, Prose) and of a letter,
 * the verses of a chapter (#v-BG_2_13, Chapter), the segments of a talk (#S07, Transcript), the stanzas of a song (#st3).
 */
function placeSpec(item: PathItem): { sel: string; re: RegExp } | null {
  switch (item.kind) {
    case "verse": case "letter": return { sel: "[id^='p']", re: /^p\d+$/ };
    case "chapter": return item.book.startsWith("p:") ? { sel: "[id^='p']", re: /^p\d+$/ } : { sel: "article[data-vid]", re: /^v-/ };
    case "lecture": return { sel: "section[data-seg]", re: /^S\d+$/ };
    case "song": return { sel: "section[id^='st']", re: /^st\d+$/ };
    default: return null;
  }
}
/** "#p12" for the place the reader has reached (the last one whose top has passed a quarter of the window), or "". */
export function placeOf(item: PathItem): string {
  // at the top of the text there is no place to return to
  if (typeof document === "undefined" || item.fixedTitle || window.scrollY < 200) return "";
  const spec = placeSpec(item);
  if (!spec) return "";
  const line = window.innerHeight * 0.25;
  let best = "";
  for (const el of document.querySelectorAll<HTMLElement>(spec.sel)) {
    if (!spec.re.test(el.id)) continue;
    const r = el.getBoundingClientRect();
    if (!r.height) continue;
    if (r.top <= line) best = el.id; else break;
  }
  return best ? `#${encodeURIComponent(best)}` : "";
}
/** The part of an address that says how the text was reached and must come back with it: a journey and its stop, a song's book. */
export function keptQuery(search: string): string {
  const from = new URLSearchParams(search); const keep = new URLSearchParams();
  for (const k of ["journey", "stop", "book"]) { const v = from.get(k); if (v) keep.set(k, v); }
  const s = keep.toString();
  return s ? `?${s}` : "";
}
/** Where "Continue reading" takes the reader back to: the text, in its journey, at the place reached. */
export const resumeAddress = (item: PathItem, search: string) => `${item.href}${item.fixedTitle ? "" : keptQuery(search)}${placeOf(item)}`;
