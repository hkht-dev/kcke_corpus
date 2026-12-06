/**
 * Paints stored highlights onto the page. Preferred: the CSS Custom Highlight API (no DOM changes at all, so React
 * never notices). Fallback for older browsers: text is wrapped in <mark> and unwrapped again before every repaint.
 */
import { indexText, locateSpan, spanPieces, spanRange, type TextIndex } from "./dom";
import type { Highlight } from "./store";

export interface Painted { id: string; h: Highlight; range: Range }

type Registry = { set: (name: string, hl: unknown) => void; delete: (name: string) => void };
type HighlightCtor = new (...ranges: Range[]) => { priority: number };
const g = (typeof window !== "undefined" ? window : {}) as unknown as { Highlight?: HighlightCtor; CSS?: { highlights?: Registry } };
const registry = (): Registry | null => (g.CSS?.highlights && typeof g.Highlight === "function" ? g.CSS.highlights : null);
export const usesHighlightApi = () => registry() !== null;

const NAMES = ["vani-hl-1", "vani-hl-2", "vani-hl-3", "vani-hl-4", "vani-hl-note", "vani-hl-on"];

/* ───────────────────────────── styles (index.css is not ours to edit) ───────────────────────────── */
// ::highlight() rules use literal colours on purpose: custom properties inside highlight pseudos are unreliable in older engines.
// The four inks (yellow, green, blue, magenta — store.ts HL_COLORS) stay clear of the five collection colours, which mean
// nothing else (DESIGN_RULES R2: amber verses, teal talks, pink letters, periwinkle books, lavender songs).
const INK: Record<"light" | "sepia" | "dark", string[]> = {
  light: ["rgba(246,226,32,.48)", "rgba(72,186,92,.30)", "rgba(58,156,232,.28)", "rgba(206,84,206,.24)"],
  sepia: ["rgba(222,200,20,.46)", "rgba(58,160,78,.30)", "rgba(48,136,206,.28)", "rgba(186,76,186,.25)"],
  dark: ["rgba(226,214,64,.30)", "rgba(86,200,104,.28)", "rgba(72,170,236,.30)", "rgba(214,104,214,.30)"],
};
const SOLID: Record<"light" | "sepia" | "dark", string[]> = {
  light: ["#b5a600", "#2f9441", "#1f7fc4", "#ab42ab"],
  sepia: ["#a39400", "#2a8a3a", "#1d70ad", "#9a3d9a"],
  dark: ["#ddd64a", "#5fcf6f", "#4fb0f0", "#d873d8"],
};
function css(): string {
  // the un-classed root is the dark theme (site default); .light / .sepia override it
  const scope = { dark: ":root,.dark", light: ".light", sepia: ".sepia" } as const;
  let out = "";
  for (const t of ["dark", "light", "sepia"] as const) {
    out += `${scope[t]}{${INK[t].map((c, i) => `--vani-hl-${i + 1}:${c};`).join("")}${SOLID[t].map((c, i) => `--vani-hl-s${i + 1}:${c};`).join("")}}\n`;
    const pre = t === "dark" ? "" : `.${t} `;
    INK[t].forEach((c, i) => { out += `${pre}::highlight(vani-hl-${i + 1}){background-color:${c};}\n`; });
    out += `${pre}::highlight(vani-hl-on){background-color:${t === "dark" ? "rgba(255,255,255,.17)" : "rgba(70,45,0,.14)"};}\n`;
  }
  out += "::highlight(vani-hl-note){text-decoration:underline dotted;text-decoration-thickness:1.5px;text-underline-offset:.24em;}\n";
  out += "mark.vani-hl{background:var(--vani-hl-1);color:inherit;border-radius:.2em;box-decoration-break:clone;-webkit-box-decoration-break:clone;cursor:pointer;}\n";
  for (const i of [2, 3, 4]) out += `mark.vani-hl[data-c="${i}"]{background:var(--vani-hl-${i});}\n`;
  out += "mark.vani-hl[data-note]{text-decoration:underline dotted;text-underline-offset:.24em;}\n";
  out += "mark.vani-hl[data-on]{box-shadow:0 0 0 2px var(--accent);}\n";
  out += "html.vani-hl-hover main,html.vani-hl-hover main *{cursor:pointer;}\n";
  out += "@media print{mark.vani-hl{background:none!important;box-shadow:none!important;}}\n";
  return out;
}
export function ensureStyle(): void {
  if (typeof document === "undefined" || document.getElementById("vani-hl-style")) return;
  const el = document.createElement("style");
  el.id = "vani-hl-style"; el.textContent = css();
  document.head.appendChild(el);
}

/* ───────────────────────────── <mark> fallback ───────────────────────────── */
interface Wrap { mark: HTMLElement; orig: Text; from: number; mid: Text; tail: Text }
const stack: Wrap[] = [];
let lastSig = "";

function wrapPiece(node: Text, from: number, to: number, h: Highlight): HTMLElement | null {
  if (to <= from || !node.parentNode || !node.data.slice(from, to).trim()) return null;
  // `node` keeps [0, from) and stays exactly where React put it; only our own split-off pieces move
  const mid = node.splitText(from);
  const tail = mid.splitText(to - from);
  const mark = document.createElement("mark");
  mark.className = "vani-hl";
  mark.setAttribute("data-vani-hl", h.id); mark.setAttribute("data-c", String(h.color));
  if (h.note) mark.setAttribute("data-note", "");
  mid.parentNode!.insertBefore(mark, mid);
  mark.appendChild(mid);
  stack.push({ mark, orig: node, from, mid, tail });
  return mark;
}
function unwrapAll(): void {
  for (let i = stack.length - 1; i >= 0; i--) {
    const { mark, orig, from, mid, tail } = stack[i];
    try {
      // give the original node its text back — unless React rewrote it in the meantime
      if (orig.data.length === from) orig.data = orig.data + mid.data + tail.data;
      mark.remove(); tail.remove();
    } catch { /* the nodes are already gone */ }
  }
  stack.length = 0;
}

/* ───────────────────────────── paint ───────────────────────────── */
export function clearPaint(): void {
  const reg = registry();
  if (reg) NAMES.forEach((n) => reg.delete(n)); else unwrapAll();
  lastSig = "";
}

/** Find every highlight of this page in the live DOM and paint it. Cheap when the page has none. */
export function paint(items: Highlight[], prev: Painted[] = []): Painted[] {
  const main = document.querySelector("main");
  if (!items.length || !main) { clearPaint(); return []; }
  const reg = registry();
  const out: Painted[] = [];

  if (reg && g.Highlight) {
    const cache = new Map<Element, TextIndex>();
    const ix = (el: Element) => { let v = cache.get(el); if (!v) cache.set(el, (v = indexText(el))); return v; };
    for (const h of items) {
      let range: Range | null = null;
      const scope = h.anchor ? document.getElementById(h.anchor) : null;
      if (scope && scope !== main && main.contains(scope)) { const i = ix(scope); const sp = locateSpan(i, h); if (sp) range = spanRange(i, sp.s, sp.e); }
      if (!range) { const i = ix(main); const sp = locateSpan(i, h); if (sp) range = spanRange(i, sp.s, sp.e); }
      if (range) out.push({ id: h.id, h, range });
    }
    for (const c of [1, 2, 3, 4]) {
      const rs = out.filter((p) => p.h.color === c).map((p) => p.range);
      if (rs.length) reg.set(`vani-hl-${c}`, new g.Highlight(...rs)); else reg.delete(`vani-hl-${c}`);
    }
    const notes = out.filter((p) => p.h.note).map((p) => p.range);
    if (notes.length) { const hl = new g.Highlight(...notes); hl.priority = 1; reg.set("vani-hl-note", hl); } else reg.delete("vani-hl-note");
    return out;
  }

  // Fallback. Wrapping is the expensive, DOM-touching path, so skip it when nothing relevant changed.
  const sig = items.map((h) => `${h.id}:${h.color}:${h.note ? 1 : 0}`).join("|");
  if (sig === lastSig && prev.length === items.length && stack.length > 0 && stack.every((w) => w.mark.isConnected && w.orig.data.length === w.from) && main.contains(stack[0].mark)) return prev;
  unwrapAll();
  for (const h of items) {
    // a fresh index per highlight: wrapping the previous one changed the text nodes
    const scope = h.anchor ? document.getElementById(h.anchor) : null;
    let ix: TextIndex | null = scope && scope !== main && main.contains(scope) ? indexText(scope) : null;
    let sp = ix ? locateSpan(ix, h) : null;
    if (!sp) { ix = indexText(main); sp = locateSpan(ix, h); }
    if (!ix || !sp) continue;
    const marks = spanPieces(ix, sp.s, sp.e).map((p) => wrapPiece(p.node, p.from, p.to, h)).filter((m): m is HTMLElement => m !== null);
    if (!marks.length) continue;
    const range = document.createRange();
    range.setStartBefore(marks[0]); range.setEndAfter(marks[marks.length - 1]);
    out.push({ id: h.id, h, range });
  }
  lastSig = sig;
  return out;
}

/** Emphasise one highlight (its popover is open, or the reader just arrived at it from the library). */
export function emphasise(p: Painted | null): void {
  const reg = registry();
  if (reg && g.Highlight) {
    if (p) { const hl = new g.Highlight(p.range); hl.priority = 2; reg.set("vani-hl-on", hl); } else reg.delete("vani-hl-on");
    return;
  }
  for (const w of stack) { if (p && w.mark.getAttribute("data-vani-hl") === p.id) w.mark.setAttribute("data-on", ""); else w.mark.removeAttribute("data-on"); }
}

export interface Rects { first: DOMRect; last: DOMRect; box: DOMRect }
/** First / last line boxes of a range (null when it is not rendered). */
export function rectsOf(range: Range | null | undefined): Rects | null {
  if (!range) return null;
  let first: DOMRect | null = null, last: DOMRect | null = null;
  try {
    for (const r of range.getClientRects()) { if (r.width < 1 || r.height < 1) continue; first ??= r; last = r; }
    if (!first || !last) return null;
    return { first, last, box: range.getBoundingClientRect() };
  } catch { return null; }
}

/** Which painted highlight is under a point (the Highlight API has no events of its own). The shortest wins when several overlap. */
export function hitTest(list: Painted[], x: number, y: number, target?: Element | null): Painted | null {
  const mark = target?.closest?.("mark[data-vani-hl]");
  if (mark) return list.find((p) => p.id === mark.getAttribute("data-vani-hl")) ?? null;
  let best: Painted | null = null;
  for (const p of list) {
    try {
      const b = p.range.getBoundingClientRect();
      if (x < b.left || x > b.right || y < b.top || y > b.bottom) continue;
      for (const r of p.range.getClientRects()) {
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) { if (!best || p.h.quote.length < best.h.quote.length) best = p; break; }
      }
    } catch { /* detached range */ }
  }
  return best;
}
