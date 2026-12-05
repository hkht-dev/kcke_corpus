/** Pathname → section / item classification for the reading-time tracker and progress recorder. */
import { BOOK_TITLES, divisionLabel, verseLabel } from "@/lib/refs";
import type { Section } from "./store";

export interface PathItem {
  kind: "verse" | "chapter" | "lecture" | "letter";
  id: string;
  href: string;
  /** used when the page has not set a document.title of its own */
  fallbackTitle: string;
  /** progress set key + the compact entry stored in it (see store.ts) */
  book: string;
  entry: string;
}
export interface PathInfo { track: boolean; section: Section; item?: PathItem }

const VERSE_BOOK = /^(BG|SB|CC|ISO|NOI)(?=_|$)/;
const EXPLORE = new Set(["explore", "timeline", "globe", "places", "people", "day", "today", "dictionary", "slokas", "search"]);
const SCRIPTURE = new Set(["read", "verse", "compare"]);
/** the dashboard and sign-in pages are not reading */
const UNTRACKED = new Set(["me", "login"]);
const pretty = (s: string) => s.replace(/_/g, " ").replace(/\s+/g, " ").trim();
const dec = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

export function classify(pathname: string): PathInfo {
  const p = pathname.split("/").filter(Boolean).map(dec);
  const head = p[0] ?? "";
  if (UNTRACKED.has(head)) return { track: false, section: "other" };
  const href = `/${p.map(encodeURIComponent).join("/")}`;

  if (SCRIPTURE.has(head)) {
    if (head === "verse" && p[1] && VERSE_BOOK.test(p[1])) {
      const id = p[1]; const book = id.match(VERSE_BOOK)![1];
      return { track: true, section: "scriptures", item: { kind: "verse", id, href, fallbackTitle: verseLabel(id), book: `v:${book}`, entry: id.slice(book.length + 1) || id } };
    }
    if (head === "read" && p[1] && p[2] && VERSE_BOOK.test(p[2])) {
      const key = p[2]; const book = key.match(VERSE_BOOK)![1];
      const title = key === book ? (BOOK_TITLES[book] ?? book) : `${BOOK_TITLES[book] ?? book} · ${divisionLabel(key)}`;
      return { track: true, section: "scriptures", item: { kind: "chapter", id: key, href, fallbackTitle: title, book: `c:${book}`, entry: key } };
    }
    return { track: true, section: "scriptures" };
  }
  if (head === "books") {
    if (p[1] && p[2]) return { track: true, section: "books", item: { kind: "chapter", id: p[2], href, fallbackTitle: pretty(p[2]), book: `p:${p[1]}`, entry: p[2] } };
    return { track: true, section: "books" };
  }
  if (head === "lectures") {
    if (p[1] && /^\d{4,}/.test(p[1])) return { track: true, section: "talks", item: { kind: "lecture", id: p[1], href, fallbackTitle: pretty(p[1]), book: "lectures", entry: p[1] } };
    return { track: true, section: "talks" };
  }
  if (head === "letters") {
    if (p[1] && /^LTR_/.test(p[1])) return { track: true, section: "letters", item: { kind: "letter", id: p[1], href, fallbackTitle: pretty(p[1].replace(/^LTR_/, "Letter ")), book: "letters", entry: p[1] } };
    return { track: true, section: "letters" };
  }
  if (head === "qa") return { track: true, section: "qa" };
  if (EXPLORE.has(head)) return { track: true, section: "explore" };
  return { track: true, section: "other" };
}

const SITE = "Vāṇī Atlas";
/** Title for an item page: the page's own document.title (site name stripped) or a label derived from the id. */
export function titleFor(item: PathItem): string {
  const raw = (typeof document !== "undefined" ? document.title : "").trim();
  if (!raw || raw.startsWith(SITE)) return item.fallbackTitle;
  const cleaned = raw.replace(new RegExp(`\\s*[—–|·:-]\\s*${SITE}.*$`), "").trim();
  return cleaned || item.fallbackTitle;
}
