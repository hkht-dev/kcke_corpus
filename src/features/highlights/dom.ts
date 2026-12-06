/**
 * Text anchoring. A page is flattened into one string (text nodes in document order, UI chrome skipped) and a
 * passage is remembered as quote + ≈32 characters of context on each side. Matching ignores whitespace, so a
 * highlight survives re-renders, layer toggles, font changes and a different node structure.
 *
 * What may be quoted. Only the source text of a reading page (verse, chapter, prose chapter, talk, letter, song) is
 * a passage that can be highlighted, copied with its citation or put on a share card. AI-extracted text — the knowledge
 * layer box on a reading page, and the knowledge pages themselves — is kept as a study note (kind "kg"), never as a
 * quotation. The site's own words (notes, notices, labels, the "Close in meaning" rail) are never part of a quote.
 */
import { KG_PAGE, type HlKind } from "./store";

export interface TextIndex {
  /** flattened text; "\n" marks a block boundary (never part of a node) */
  text: string;
  nodes: Text[];
  /** offset of each node in `text` */
  starts: number[];
  /** `text` without any whitespace … */
  sq: string;
  /** … and where each of its characters sits in `text` */
  map: Int32Array;
}
export interface Captured {
  quote: string; prefix: string; suffix: string; anchor: string | null; title: string;
  /** where on the page, in words ("purport", "segment 4"), or null */
  section: string | null;
  /** the full source line of a citation, or null */
  cite: string | null;
  /** a passage of the source text, or AI-extracted study notes */
  kind: HlKind;
  range: Range;
}

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA", "INPUT", "SELECT", "OPTION", "NAV", "CANVAS", "IFRAME", "VIDEO", "AUDIO", "OBJECT"]);
const BLOCK = new Set(["P", "DIV", "LI", "UL", "OL", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "H5", "H6", "SECTION", "ARTICLE", "HEADER", "FOOTER", "ASIDE", "MAIN",
  "TABLE", "TR", "TD", "TH", "DL", "DT", "DD", "PRE", "FIGURE", "FIGCAPTION", "HR", "BR", "DETAILS", "SUMMARY", "FORM", "ADDRESS"]);
/**
 * The site's own words on a reading page, which are not part of the source text: notes and notices (role "note"), the
 * knowledge-file line, the "Close in meaning" rail (titles and dates of other works), a talk's labels and speaker
 * names. Never captured, never part of a quote. A page marks any other such text with `data-no-quote`.
 */
const NO_QUOTE_ATTRS = ["data-no-quote", "data-close-in-meaning", "data-s4-marker", "data-nofind", "data-name"];
export const NO_QUOTE = "[data-no-quote], [data-close-in-meaning], [data-s4-marker], [data-nofind], [data-name], [role='note']";
/** Where a selection must not start the toolbar (form fields, controls, navigation, our own UI, the site's own words). */
export const IGNORE_SEL = `input, textarea, select, button, nav, [contenteditable]:not([contenteditable='false']), [data-vani-ui], svg, canvas, ${NO_QUOTE}`;
/** AI-extracted text inside a reading page: the knowledge layer box (and anything a page marks `data-kg`). */
export const KG_SEL = "[data-kg-panel], [data-kg]";
/**
 * Reading pages — their text is a source text that can be quoted: a verse, a chapter of verses, a prose chapter, a
 * comparison of a verse, a talk, a letter, a song. Knowledge pages hold AI-extracted text only. Every other page (lists,
 * search, explore, My Atlas …) offers search on a selection, nothing that would store or cite its words as a passage.
 */
const READING = /^\/(?:verse\/[^/]+|read\/[^/]+\/[^/]+|books\/[^/]+\/[^/]+|compare\/[^/]+|lectures\/[^/]+|letters\/[^/]+|songs\/(?!ragas$|authors$|books$|moods$)[^/]+)$/;
export function pageKind(path: string): HlKind | null {
  if (KG_PAGE.test(path)) return "kg";
  return READING.test(path) ? "text" : null;
}

const isWs = (c: number) => c <= 32 || c === 160 || c === 0xfeff || c === 0x3000 || c === 0x202f || c === 0x205f || (c >= 0x2000 && c <= 0x200d) || c === 0x2028 || c === 0x2029;
const tidy = (s: string) => s.replace(/\s+/g, " ");
export const squash = (s: string) => { let o = ""; for (let i = 0; i < s.length; i++) if (!isWs(s.charCodeAt(i))) o += s[i]; return o; };
/** letters, marks and digits (and an apostrophe or hyphen inside a word): a selection is widened to whole words */
const WORD = /[\p{L}\p{M}\p{N}'’-]/u;

/**
 * Buttons are usually controls ("copy link", "¶ 3"), but the corpus renders scripture citations and
 * word-for-word entries as inline buttons inside the running text. Inline ones count as text.
 */
function isChrome(el: Element): boolean {
  if (el.namespaceURI !== "http://www.w3.org/1999/xhtml") return true;            // svg / mathml
  if (SKIP.has(el.tagName)) return true;
  if (el.hasAttribute("data-vani-ui")) return true;
  if (NO_QUOTE_ATTRS.some((a) => el.hasAttribute(a)) || el.getAttribute("role") === "note") return true;
  if (el.tagName === "BUTTON") { const d = getComputedStyle(el).display; return d !== "inline" && d !== "inline-block"; }
  return false;
}

export function indexText(root: Element): TextIndex {
  const nodes: Text[] = []; const starts: number[] = []; const parts: string[] = [];
  let len = 0; let brk = false;
  const walk = (parent: Node) => {
    for (let c = parent.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        const data = (c as Text).data;
        if (!data) continue;
        if (brk && len > 0) { parts.push("\n"); len += 1; }
        brk = false;
        nodes.push(c as Text); starts.push(len); parts.push(data); len += data.length;
      } else if (c.nodeType === 1) {
        const el = c as Element;
        if (isChrome(el)) continue;
        const block = BLOCK.has(el.tagName);
        if (block) brk = true;
        walk(el);
        if (block) brk = true;
      }
    }
  };
  walk(root);
  const text = parts.join("");
  const map = new Int32Array(text.length); let n = 0; let sq = ""; let run = -1;
  for (let i = 0; i < text.length; i++) {
    if (isWs(text.charCodeAt(i))) { if (run >= 0) { sq += text.slice(run, i); run = -1; } }
    else { if (run < 0) run = i; map[n++] = i; }
  }
  if (run >= 0) sq += text.slice(run);
  return { text, nodes, starts, sq, map: map.subarray(0, n) };
}

/** index of the node that holds text offset `off` */
function nodeAt(ix: TextIndex, off: number): number {
  let lo = 0, hi = ix.nodes.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ix.starts[mid] <= off) lo = mid; else hi = mid - 1; }
  return lo;
}
/** DOM range for text offsets [s, e) — both ends must sit on real (non-break) characters. */
export function spanRange(ix: TextIndex, s: number, e: number): Range | null {
  if (!ix.nodes.length || e <= s) return null;
  const a = nodeAt(ix, s), b = nodeAt(ix, e - 1);
  const r = document.createRange();
  try {
    r.setStart(ix.nodes[a], Math.min(s - ix.starts[a], ix.nodes[a].length));
    r.setEnd(ix.nodes[b], Math.min(e - ix.starts[b], ix.nodes[b].length));
  } catch { return null; }
  return r;
}
/** The same span as per-text-node slices (for the <mark> fallback). */
export function spanPieces(ix: TextIndex, s: number, e: number): { node: Text; from: number; to: number }[] {
  if (!ix.nodes.length || e <= s) return [];
  const a = nodeAt(ix, s), b = nodeAt(ix, e - 1);
  const out: { node: Text; from: number; to: number }[] = [];
  for (let i = a; i <= b; i++) {
    const node = ix.nodes[i];
    out.push({ node, from: i === a ? Math.min(s - ix.starts[a], node.length) : 0, to: i === b ? Math.min(e - ix.starts[b], node.length) : node.length });
  }
  return out;
}
/** Text offset of a DOM boundary point. */
function pointOffset(ix: TextIndex, container: Node, offset: number): number {
  if (container.nodeType === 3) {
    const i = ix.nodes.indexOf(container as Text);
    if (i >= 0) return ix.starts[i] + Math.min(offset, ix.nodes[i].length);
  }
  // not a text node of the model: the first model node at or after the point
  const p = document.createRange();
  try { p.setStart(container, offset); p.collapse(true); } catch { return 0; }
  let lo = 0, hi = ix.nodes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    let after = false;
    try { after = p.comparePoint(ix.nodes[mid], 0) >= 0; } catch { after = false; }
    if (after) hi = mid; else lo = mid + 1;
  }
  return lo < ix.nodes.length ? ix.starts[lo] : ix.text.length;
}

const SIMPLE_ID = /^[A-Za-z][\w.-]*$/;
/** Closest ancestor (inside `root`) that carries a linkable id, e.g. a purport paragraph `p3` or a segment `S04`. */
export function nearestId(node: Node, root: Element): string | null {
  let el: Element | null = node.nodeType === 1 ? (node as Element) : node.parentElement;
  while (el && el !== root && root.contains(el)) {
    if (el.id && SIMPLE_ID.test(el.id) && el.id.length <= 120) return el.id;
    el = el.parentElement;
  }
  return null;
}
const oneLine = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
export const pageTitle = (root: ParentNode = document) =>
  oneLine(root.querySelector("h1")?.textContent) || document.title.replace(/\s+[·—|]\s+.*$/, "").trim();
const elOf = (node: Node): Element | null => (node.nodeType === 1 ? (node as Element) : node.parentElement);
const has = (hay: string, needle: string) => !!needle && hay.toLowerCase().includes(needle.toLowerCase());
const upFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** The day of a talk, from its id ("/lectures/690424_RC1_BOSTON" → "24 April 1969"); null when the id gives none. */
function talkDate(path: string): string | null {
  const m = path.match(/^\/lectures\/(\d{2})(\d{2})(\d{2})(?=_|$)/);
  if (!m) return null;
  const mo = Number(m[2]), d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${d} ${MONTHS[mo - 1]} 19${m[1]}` : null;
}

/** Nearest labelled section around a node ("Purport", "Segment 4"), lower-cased for a citation. */
function sectionLabel(node: Node, root: Element, title: string): string | null {
  const el = elOf(node)?.closest("section[aria-label], article[aria-label], [data-cite-label]");
  if (!el || !root.contains(el)) return null;
  const label = oneLine(el.getAttribute("data-cite-label") ?? el.getAttribute("aria-label"));
  if (!label || label.length > 60 || label === title) return null;
  return label.charAt(0).toLowerCase() + label.slice(1);
}

/** Does the range touch AI-extracted text (the knowledge layer box)? */
export function touchesKg(range: Range): boolean {
  if (elOf(range.startContainer)?.closest(KG_SEL) || elOf(range.endContainer)?.closest(KG_SEL)) return true;
  const root = mainOf(range.commonAncestorContainer) ?? document.body;
  for (const el of root.querySelectorAll(KG_SEL)) { try { if (range.intersectsNode(el)) return true; } catch { /* detached */ } }
  return false;
}

/** Under whose name the words of a talk stand (the transcript's `data-voice` / `data-speaker`), or null: not marked, or several people. */
function speakerOf(range: Range, root: Element): string | null {
  const who = (t: Element) => {
    const v = t.getAttribute("data-voice");
    return v === "P" ? "Śrīla Prabhupāda" : v === "other" ? oneLine(t.getAttribute("data-speaker")) : "";
  };
  const turns = [...root.querySelectorAll("[data-voice]")].filter((t) => { try { return range.intersectsNode(t); } catch { return false; } });
  if (!turns.length) return null;
  const first = who(turns[0]);
  return first && turns.every((t) => who(t) === first) ? first : null;
}
/** The book a chapter belongs to, as the page's breadcrumb names it (the last linked crumb), for chapter pages. */
function workOf(root: Element, path: string): string | null {
  if (!/^\/(books|read)\//.test(path)) return null;
  const links = (root.querySelector("nav[aria-label='Breadcrumb']") ?? document.querySelector("main nav[aria-label='Breadcrumb']"))?.querySelectorAll("a");
  const last = links && links.length ? oneLine(links[links.length - 1].textContent) : "";
  return last && !/^(home|books|library|read|scriptures)$/i.test(last) ? last : null;
}
/** A song's author, as the song page names it in its header. */
function songAuthor(root: Element): string | null {
  const a = oneLine(root.querySelector("header a[href*='/songs/authors/']")?.textContent);
  return a && !/not named/i.test(a) ? a : null;
}

/**
 * The full source line of a citation. A page may state it once (`data-cite-source` on the text or on <main>); otherwise
 * it is put together from the page: the speaker of a talk passage (never anyone but the person the transcript gives),
 * a song's author, the book of a chapter, the page title and the section — without saying the same thing twice
 * ("Letter to Mahatma Gandhi, 12 July 1947", not "To Mahatma Gandhi, letter to Mahatma Gandhi, 12 July 1947").
 */
function citeOf(range: Range, root: Element, title: string, section: string | null, path: string): string | null {
  const stated = oneLine(elOf(range.startContainer)?.closest("[data-cite-source]")?.getAttribute("data-cite-source") ?? root.getAttribute("data-cite-source"));
  const parts: string[] = [];
  const by = path.startsWith("/lectures/") ? speakerOf(range, root) : path.startsWith("/songs/") ? songAuthor(root) : null;
  if (by && !has(stated, by)) parts.push(by);
  let head = title; let sec = section;
  if (sec && has(sec, head)) { head = ""; sec = upFirst(sec); }                     // the section label already names the page
  if (stated) parts.push(stated);
  else {
    const work = workOf(root, path);
    if (work && !has(head || sec || "", work)) parts.push(work);
    if (head) parts.push(head);
    const when = talkDate(path);                                                       // a talk's title rarely says when
    if (when && !parts.some((p) => has(p, when))) parts.push(when);
  }
  if (sec && !parts.some((p) => has(p, sec!))) parts.push(sec);
  return parts.join(", ") || null;
}
/** What study notes are about: the text's own label when the page has one ("Letter to Mahatma Gandhi, 12 July 1947"), else its title. */
function aboutOf(root: Element, title: string): string {
  const label = oneLine(root.querySelector("article[aria-label]")?.getAttribute("aria-label"));
  return label && label.length <= 90 && has(label, title) ? label : title;
}

/** Turn the reader's selection into something that can be stored (null when it is too short to be a passage). */
export function capture(range: Range, root: Element, path: string): Captured | null {
  const ix = indexText(root);
  let s = pointOffset(ix, range.startContainer, range.startOffset);
  let e = pointOffset(ix, range.endContainer, range.endOffset);
  while (s < e && isWs(ix.text.charCodeAt(s))) s++;
  while (e > s && isWs(ix.text.charCodeAt(e - 1))) e--;
  // whole words: a selection that starts or ends inside a word takes the whole word ("… be killed? T" → "… be killed? The")
  for (let k = 0; k < 48 && s > 0 && WORD.test(ix.text[s - 1]) && WORD.test(ix.text[s]); k++) s--;
  for (let k = 0; k < 48 && e < ix.text.length && e > 0 && WORD.test(ix.text[e - 1]) && WORD.test(ix.text[e]); k++) e++;
  const quote = tidy(ix.text.slice(s, e));
  if (squash(quote).length < 3) return null;
  const clean = spanRange(ix, s, e);
  if (!clean) return null;
  const title = pageTitle(root);
  const kind: HlKind = pageKind(path) === "kg" || touchesKg(clean) ? "kg" : "text";
  const section = kind === "kg" ? null : sectionLabel(clean.startContainer, root, title);
  return {
    quote, range: clean, title, kind, section,
    cite: kind === "kg" ? aboutOf(root, title) : citeOf(clean, root, title, section, path),
    prefix: tidy(ix.text.slice(Math.max(0, s - 64), s)).slice(-32),
    suffix: tidy(ix.text.slice(e, e + 64)).slice(0, 32),
    anchor: nearestId(clean.startContainer, root),
  };
}

/** Find a stored passage again (text offsets). Several identical quotes on a page are told apart by their context. */
export function locateSpan(ix: TextIndex, h: { quote: string; prefix: string; suffix: string }): { s: number; e: number } | null {
  const q = squash(h.quote);
  if (!q || q.length > ix.sq.length) return null;
  const pre = squash(h.prefix), suf = squash(h.suffix);
  let best = -1, bestScore = -1, seen = 0;
  for (let i = ix.sq.indexOf(q); i !== -1 && seen < 400; i = ix.sq.indexOf(q, i + 1), seen++) {
    let score = 0;
    for (let k = 1; k <= pre.length && i - k >= 0 && ix.sq.charCodeAt(i - k) === pre.charCodeAt(pre.length - k); k++) score++;
    const after = i + q.length;
    for (let k = 0; k < suf.length && after + k < ix.sq.length && ix.sq.charCodeAt(after + k) === suf.charCodeAt(k); k++) score++;
    if (score > bestScore) { best = i; bestScore = score; }
    if (score === pre.length + suf.length) break;
  }
  if (best < 0) return null;
  return { s: ix.map[best], e: ix.map[best + q.length - 1] + 1 };
}

/** The reader's `<main>` for a node, or null when the node is outside the page content. */
export function mainOf(node: Node | null): HTMLElement | null {
  const el = node ? elOf(node) : null;
  return (el?.closest("main") as HTMLElement | null) ?? null;
}

/** Citation context ("purport", "segment 4") for a passage that is already on the page. */
export function sectionOf(range: Range): string | null {
  const main = mainOf(range.startContainer);
  return main ? sectionLabel(range.startContainer, main, pageTitle(main)) : null;
}

type Citable = { quote: string; title: string; path: string; anchor: string | null; kind?: HlKind; section?: string | null; cite?: string | null };
/** The source line of a stored highlight: its citation, or (older highlights) the page title and section. */
export const sourceLine = (h: Citable) => h.cite || [h.title, h.section].filter(Boolean).join(", ");
/**
 * Text for the clipboard.
 *   a passage:   “quote” — Bg. 2.13, purport · https://site/verse/BG_2_13#p2
 *   study notes: Study note on Bg. 2.13 (AI-extracted, pending review): words · https://site/verse/BG_2_13
 * Study notes are never put in quotation marks: they are not words of the text.
 */
export function citation(h: Citable): string {
  const src = sourceLine(h);
  if (h.kind === "kg") return `Study note on ${src || "this page"} (AI-extracted, pending review): ${h.quote} · ${permalink(h)}`;
  return `“${h.quote}”${src ? ` — ${src}` : ""} · ${permalink(h)}`;
}
export const permalink = (h: { path: string; anchor: string | null }) => `${window.location.origin}${h.path}${h.anchor ? `#${h.anchor}` : ""}`;

/** Who holds the rights in the words, for the share card: Śrīla Prabhupāda's works, or none named (songs: see the card). */
export function creditFor(path: string): "bbt" | "song" | null {
  if (/^\/songs\//.test(path)) return "song";
  return /^\/(verse|read|books|compare|lectures|letters)\//.test(path) ? "bbt" : null;
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through to the legacy path */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.setAttribute("data-vani-ui", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}

/** A single word (for the dictionary), stripped of surrounding punctuation — or null. */
export function singleWord(quote: string): string | null {
  const w = quote.trim().replace(/^[^\p{L}\p{M}]+|[^\p{L}\p{M}]+$/gu, "");
  return w && w.length <= 48 && !/[\s,;:!?()"“”]/.test(w) ? w : null;
}
