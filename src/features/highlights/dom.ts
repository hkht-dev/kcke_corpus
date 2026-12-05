/**
 * Text anchoring. A page is flattened into one string (text nodes in document order, UI chrome skipped) and a
 * passage is remembered as quote + ≈32 characters of context on each side. Matching ignores whitespace, so a
 * highlight survives re-renders, layer toggles, font changes and a different node structure.
 */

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
export interface Captured { quote: string; prefix: string; suffix: string; anchor: string | null; title: string; section: string | null; range: Range }

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA", "INPUT", "SELECT", "OPTION", "NAV", "CANVAS", "IFRAME", "VIDEO", "AUDIO", "OBJECT"]);
const BLOCK = new Set(["P", "DIV", "LI", "UL", "OL", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "H5", "H6", "SECTION", "ARTICLE", "HEADER", "FOOTER", "ASIDE", "MAIN",
  "TABLE", "TR", "TD", "TH", "DL", "DT", "DD", "PRE", "FIGURE", "FIGCAPTION", "HR", "BR", "DETAILS", "SUMMARY", "FORM", "ADDRESS"]);
/** Where a selection must not start the toolbar (form fields, controls, navigation, our own UI). */
export const IGNORE_SEL = "input, textarea, select, button, nav, [contenteditable]:not([contenteditable='false']), [data-vani-ui], svg, canvas";

const isWs = (c: number) => c <= 32 || c === 160 || c === 0xfeff || c === 0x3000 || c === 0x202f || c === 0x205f || (c >= 0x2000 && c <= 0x200d) || c === 0x2028 || c === 0x2029;
const tidy = (s: string) => s.replace(/\s+/g, " ");
export const squash = (s: string) => { let o = ""; for (let i = 0; i < s.length; i++) if (!isWs(s.charCodeAt(i))) o += s[i]; return o; };

/**
 * Buttons are usually controls ("copy link", "¶ 3"), but the corpus renders scripture citations and
 * word-for-word entries as inline buttons inside the running text. Inline ones count as text.
 */
function isChrome(el: Element): boolean {
  if (el.namespaceURI !== "http://www.w3.org/1999/xhtml") return true;            // svg / mathml
  if (SKIP.has(el.tagName)) return true;
  if (el.hasAttribute("data-vani-ui")) return true;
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

const SIMPLE_ID = /^[A-Za-z][\w.\-]*$/;
/** Closest ancestor (inside `root`) that carries a linkable id, e.g. a purport paragraph `p3` or a segment `S04`. */
export function nearestId(node: Node, root: Element): string | null {
  let el: Element | null = node.nodeType === 1 ? (node as Element) : node.parentElement;
  while (el && el !== root && root.contains(el)) {
    if (el.id && SIMPLE_ID.test(el.id)) return el.id;
    el = el.parentElement;
  }
  return null;
}
export const pageTitle = (root: ParentNode = document) =>
  (root.querySelector("h1")?.textContent ?? "").replace(/\s+/g, " ").trim() || document.title.replace(/\s+[·—|]\s+.*$/, "").trim();

/** Nearest labelled section around a node ("Purport", "Segment 4"), lower-cased for a citation. */
function sectionLabel(node: Node, root: Element, title: string): string | null {
  const el = (node.nodeType === 1 ? (node as Element) : node.parentElement)?.closest("section[aria-label], article[aria-label], [data-cite-label]");
  if (!el || !root.contains(el)) return null;
  const label = (el.getAttribute("data-cite-label") ?? el.getAttribute("aria-label") ?? "").trim();
  if (!label || label.length > 48 || label === title) return null;
  return label.charAt(0).toLowerCase() + label.slice(1);
}

/** Turn the reader's selection into something that can be stored (null when it is too short to be a passage). */
export function capture(range: Range, root: Element): Captured | null {
  const ix = indexText(root);
  let s = pointOffset(ix, range.startContainer, range.startOffset);
  let e = pointOffset(ix, range.endContainer, range.endOffset);
  while (s < e && isWs(ix.text.charCodeAt(s))) s++;
  while (e > s && isWs(ix.text.charCodeAt(e - 1))) e--;
  const quote = tidy(ix.text.slice(s, e));
  if (squash(quote).length < 3) return null;
  const clean = spanRange(ix, s, e);
  if (!clean) return null;
  const title = pageTitle(root);
  return {
    quote, range: clean, title,
    prefix: tidy(ix.text.slice(Math.max(0, s - 64), s)).slice(-32),
    suffix: tidy(ix.text.slice(e, e + 64)).slice(0, 32),
    anchor: nearestId(clean.startContainer, root),
    section: sectionLabel(clean.startContainer, root, title),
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
  const el = node ? (node.nodeType === 1 ? (node as Element) : node.parentElement) : null;
  return (el?.closest("main") as HTMLElement | null) ?? null;
}

/** Citation context ("purport", "segment 4") for a passage that is already on the page. */
export function sectionOf(range: Range): string | null {
  const main = mainOf(range.startContainer);
  return main ? sectionLabel(range.startContainer, main, pageTitle(main)) : null;
}

/** `“quote” — Bg. 2.13, purport · https://site/verse/BG_02_13#p2` */
export function citation(h: { quote: string; title: string; path: string; anchor: string | null }, section?: string | null): string {
  const src = [h.title, section].filter(Boolean).join(", ");
  return `“${h.quote}”${src ? ` — ${src}` : ""} · ${permalink(h)}`;
}
export const permalink = (h: { path: string; anchor: string | null }) => `${window.location.origin}${h.path}${h.anchor ? `#${h.anchor}` : ""}`;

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
