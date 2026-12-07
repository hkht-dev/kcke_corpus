import { fold } from "@/lib/refs";

/* =====================================================================================
   Find in a talk: a diacritic-insensitive text search over the transcript as it is rendered.
   "krsna" finds "Kṛṣṇa", "bhagavad-gita" finds "Bhagavad-gītā". The DOM is never changed: matches
   are DOM Ranges painted with the CSS Custom Highlight API (::highlight(talk-find) in index.css);
   where a browser lacks it, the current match is shown as the text selection instead.
   Elements marked `data-nofind` (segment headers, interface labels) are left out.
   ===================================================================================== */

export interface FindIndex {
  /** the folded text of every block, blocks separated by "\n" so that a match never runs from one into the next */
  text: string;
  nodes: Text[];
  /** per folded character: index into `nodes` (-1 for a separator) and the source offsets it stands for */
  node: Int32Array; from: Int32Array; to: Int32Array;
}
export interface FindMatch { a: number; b: number }

const BLOCK = new Set(["P", "DIV", "BLOCKQUOTE", "FIGCAPTION", "LI", "SECTION", "HEADER", "FIGURE", "ARTICLE"]);
const blockOf = (n: Node): Element | null => { let e = n.parentElement; while (e && !BLOCK.has(e.tagName)) e = e.parentElement; return e; };
const foldCache = new Map<string, string>();
function foldChar(ch: string): string {
  let f = foldCache.get(ch);
  if (f === undefined) { f = fold(ch); foldCache.set(ch, f); }
  return f;
}

export function buildFindIndex(root: HTMLElement): FindIndex {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue && n.parentElement && !n.parentElement.closest("[data-nofind]") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  const node: number[] = [], from: number[] = [], to: number[] = [];
  const out: string[] = [];
  let len = 0, lastBlock: Element | null = null, lastSpace = true;
  const push = (c: string, ni: number, a: number, b: number) => { out.push(c); node.push(ni); from.push(a); to.push(b); len++; };
  nodes.forEach((t, ni) => {
    const s = t.nodeValue ?? "";
    const block = blockOf(t);
    if (block !== lastBlock) { if (len) push("\n", -1, 0, 0); lastBlock = block; lastSpace = true; }
    for (let i = 0; i < s.length;) {
      const cp = s.codePointAt(i)!;
      const w = cp > 0xffff ? 2 : 1;
      if (cp === 32 || cp === 160 || cp === 9 || cp === 10 || cp === 13 || cp === 0x2009 || cp === 0x202f) {
        if (!lastSpace) { push(" ", ni, i, i + w); lastSpace = true; }
        else if (len && node[len - 1] === ni) to[len - 1] = i + w;        // a run of white space counts as one
        i += w; continue;
      }
      const f = cp < 128 ? (cp >= 65 && cp <= 90 ? String.fromCharCode(cp + 32) : s[i]) : foldChar(s.slice(i, i + w));
      if (f === "") { if (len && node[len - 1] === ni) to[len - 1] = i + w; }      // a combining mark belongs to the letter before it
      else for (let k = 0; k < f.length; k++) push(f[k], ni, i, i + w);
      lastSpace = false;
      i += w;
    }
  });
  return { text: out.join(""), nodes, node: Int32Array.from(node), from: Int32Array.from(from), to: Int32Array.from(to) };
}

/** What a reader typed, folded the same way as the index. */
export const findNeedle = (q: string) => fold(q).replace(/\s+/g, " ").trim();
export const FIND_MIN = 2;
export const FIND_MAX = 3000;

export function findAll(index: FindIndex, needle: string): FindMatch[] {
  const out: FindMatch[] = [];
  if (needle.length < FIND_MIN) return out;
  for (let at = index.text.indexOf(needle); at >= 0 && out.length < FIND_MAX; at = index.text.indexOf(needle, at + needle.length)) out.push({ a: at, b: at + needle.length });
  return out;
}

export function matchRange(index: FindIndex, m: FindMatch): Range | null {
  const first = index.nodes[index.node[m.a]], last = index.nodes[index.node[m.b - 1]];
  if (!first?.isConnected || !last?.isConnected) return null;
  try {
    const r = document.createRange();
    r.setStart(first, Math.min(index.from[m.a], first.length));
    r.setEnd(last, Math.min(index.to[m.b - 1], last.length));
    return r;
  } catch { return null; }
}

/* ---------- painting ---------- */
type Registry = { set: (name: string, h: unknown) => void; delete: (name: string) => void };
const registry = (): Registry | null => (typeof CSS !== "undefined" ? ((CSS as unknown as { highlights?: Registry }).highlights ?? null) : null);
const HighlightCtor = (): (new (...r: Range[]) => unknown) | null => (typeof window !== "undefined" ? ((window as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight ?? null) : null);
export const canHighlight = () => !!registry() && !!HighlightCtor();

export function paintMatches(ranges: Range[]): void {
  const reg = registry(), H = HighlightCtor();
  if (!reg || !H) return;
  if (ranges.length) reg.set("talk-find", new H(...ranges)); else reg.delete("talk-find");
}
export function paintCurrent(range: Range | null): void {
  const reg = registry(), H = HighlightCtor();
  if (reg && H) { if (range) reg.set("talk-find-current", new H(range)); else reg.delete("talk-find-current"); return; }
  // no Highlight API: show the current match as the selection
  const sel = window.getSelection();
  if (!sel) return;
  sel.removeAllRanges();
  if (range) sel.addRange(range);
}
export function clearPaint(): void {
  const reg = registry();
  if (reg) { reg.delete("talk-find"); reg.delete("talk-find-current"); }
}

/* ---------- a passage named by a link: "?mark=<words>" (finding A10b-36) ----------
   The knowledge layer gives each statement the words of the text it rests on (the digest's passage, found there by
   program). A link to a talk segment or a chapter passage may carry the first of those words; the reader opens there and
   the words are looked for — never inserted — in the text as it is rendered, with the same folding as the find above.
   Nothing found: the page behaves as without them. */
/** The words a "?mark=" asks for, as given: at most 160 characters, up to a cut ("…") of the passage. "" when unusable. */
export function markWords(raw: string | null | undefined): string {
  if (!raw) return "";
  let s = raw.split("…")[0].replace(/\s+/g, " ").trim();
  // a transcript's speaker label ("Prabhupāda: ", "Guest (2): ") is drawn apart from the words and not searched: leave it out
  const label = /^[\p{Lu}][\p{L}.'’-]*(?: [\p{Lu}(][\p{L}\d.'’()-]*){0,3}: /u.exec(s);
  if (label && s.length - label[0].length >= 12) s = s.slice(label[0].length);
  return s.length >= 12 ? s.slice(0, 160) : "";
}
/** The needles tried, longest first: the words, then shorter beginnings of them (whole words, at least 20 characters),
    so that a passage which runs on into the next paragraph is still found by its start. */
function needlesOf(words: string): string[] {
  const full = findNeedle(words);
  const out = [full];
  for (const n of [80, 48, 28]) {
    if (full.length <= n) continue;
    const cut = full.slice(0, n).replace(/\s+\S*$/, "");
    if (cut.length >= 20 && !out.includes(cut)) out.push(cut);
  }
  return out;
}
/** The first place of `words` inside `root` (at or after `from`, an element inside root, when given), or null. */
export function findPassage(root: HTMLElement, words: string, from?: Element | null): Range | null {
  const w = markWords(words);
  if (!w) return null;
  const index = buildFindIndex(root);
  for (const needle of needlesOf(w)) {
    for (const m of findAll(index, needle)) {
      const r = matchRange(index, m);
      if (!r) continue;
      if (from && from !== root && !from.contains(r.startContainer) && !(from.compareDocumentPosition(r.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      return r;
    }
  }
  return null;
}
/** Paint a passage (the soft tint of the find's matches); null takes it away. Without the Highlight API: the selection. */
export function paintMark(range: Range | null): void {
  const reg = registry(), H = HighlightCtor();
  if (reg && H) { if (range) reg.set("talk-find", new H(range)); else reg.delete("talk-find"); return; }
  const sel = window.getSelection();
  if (!sel) return;
  sel.removeAllRanges();
  if (range) sel.addRange(range);
}
/** Bring a painted passage to the upper third of the window (clear of the sticky header and bars). */
export function scrollToRange(range: Range, behavior: ScrollBehavior = "instant"): void {
  const box = range.getBoundingClientRect();
  if (!box.height && !box.width) return;
  window.scrollTo({ top: Math.max(0, box.top + window.scrollY - Math.max(150, window.innerHeight * 0.3)), behavior });
}
