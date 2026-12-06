/**
 * Arriving on a passage — the page side (loaded only when the address carries ?hl=…, see arrive.ts and ArriveMark.tsx).
 *
 * The words are looked for in the text the page has drawn inside <main>, reduced on both sides to letters and digits
 * (case, diacritics, spaces, punctuation and the stars of the markup do not count), so a sentence cut from a stage 3
 * file is found in the rendered page whatever the page did with its quotes and line breaks. When the whole passage is
 * not there its beginning is tried (shorter and shorter), so a long sentence the page broke up still lands at its start.
 * What is found is marked with the CSS Custom Highlight API — no element of the page is changed, React never notices —
 * and the window scrolls there once. Nothing found: nothing happens.
 */
const NAME = "vani-arrive";
const SKIP = "script,style,nav,button,select,textarea,[aria-hidden='true'],[data-close-in-meaning],[data-no-arrive]";
/** the beginnings tried when the whole passage is not on the page (reduced characters) */
const PREFIXES = [96, 48, 24];
const MIN = 12;

type HighlightCtor = new (...r: Range[]) => unknown;
interface Registry { set(name: string, h: unknown): void; delete(name: string): void }
const g = globalThis as unknown as { CSS?: { highlights?: Registry }; Highlight?: HighlightCtor };
const registry = (): Registry | null => (g.CSS?.highlights && typeof g.Highlight === "function" ? g.CSS.highlights : null);

/** Letters and digits of `s`, diacritics folded, lower case. */
export function reduce(s: string): string {
  return s.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

interface PageText { text: string; nodes: Text[]; node: number[]; off: number[]; len: number[] }

/** The reduced text of the page with, for every character, the text node and the place in it that it came from. */
function readPage(root: Element): PageText {
  const nodes: Text[] = [], node: number[] = [], off: number[] = [], len: number[] = [];
  const out: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let skipUnder: Element | null = null;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const el = n.parentElement;
    if (!el) continue;
    if (skipUnder?.contains(el)) continue;
    const s = el.closest(SKIP);
    if (s) { skipUnder = s; continue; }
    const d = n.data;
    if (!d.trim()) continue;
    const k = nodes.push(n) - 1;
    for (let i = 0; i < d.length;) {
      const c = d.charCodeAt(i);
      if (c < 128) {
        if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) { out.push(d[i]); node.push(k); off.push(i); len.push(1); }
        else if (c >= 65 && c <= 90) { out.push(String.fromCharCode(c + 32)); node.push(k); off.push(i); len.push(1); }
        i++;
        continue;
      }
      const cp = d.codePointAt(i)!, w = cp > 0xffff ? 2 : 1;
      const r = reduce(String.fromCodePoint(cp));
      for (const ch of r) { out.push(ch); node.push(k); off.push(i); len.push(w); }
      i += w;
    }
  }
  // a reduced character can be more than one UTF-16 unit (letters beyond the basic plane): index by unit
  const text = out.join("");
  if (text.length !== out.length) {
    const n2: number[] = [], o2: number[] = [], l2: number[] = [];
    out.forEach((ch, j) => { for (let x = 0; x < ch.length; x++) { n2.push(node[j]); o2.push(off[j]); l2.push(len[j]); } });
    return { text, nodes, node: n2, off: o2, len: l2 };
  }
  return { text, nodes, node, off, len };
}

function rangeOf(p: PageText, a: number, b: number): Range {
  const r = document.createRange();
  r.setStart(p.nodes[p.node[a]], p.off[a]);
  r.setEnd(p.nodes[p.node[b - 1]], p.off[b - 1] + p.len[b - 1]);
  return r;
}

const visible = (r: Range) => { const b = r.getBoundingClientRect(); return b.height > 0 && b.width > 0; };

/** The first place on the page that shows `needle` (already reduced) or, failing that, its beginning. */
function find(p: PageText, needle: string): Range | null {
  const tries = [needle, ...PREFIXES.filter((n) => n < needle.length).map((n) => needle.slice(0, n))].filter((t) => t.length >= Math.min(MIN, needle.length));
  for (const t of tries) {
    for (let at = p.text.indexOf(t); at >= 0; at = p.text.indexOf(t, at + 1)) {
      const r = rangeOf(p, at, at + t.length);
      if (visible(r)) return r;
    }
  }
  return null;
}

let styled = false;
function style() {
  if (styled || typeof document === "undefined") return;
  styled = true;
  const el = document.createElement("style");
  el.dataset.vaniArrive = "";
  // literal colours: custom properties inside ::highlight() are unreliable in older engines (as in highlights/paint.ts);
  // the un-classed root is the dark theme
  el.textContent = `::highlight(${NAME}){background-color:rgba(255,214,102,.30);}\n`
    + `.light ::highlight(${NAME}){background-color:rgba(255,196,46,.42);}\n.sepia ::highlight(${NAME}){background-color:rgba(214,150,30,.36);}\n`;
  document.head.appendChild(el);
}

export interface Arrival { stop(): void }

/**
 * Looks for the passages (as the link carried them) until the page has drawn them — at most `wait` ms —, marks them and,
 * with `scroll`, brings the first one into view once. `stop()` removes the mark.
 */
export function arrive(passages: string[], opts: { scroll: boolean; wait?: number }): Arrival {
  const needles = passages.map(reduce).filter((n) => n.length >= 3);
  const reg = registry();
  let ranges: Range[] = [], done = false, stopped = false, moved = false, timer = 0, settle: number[] = [];
  const t0 = performance.now(), wait = opts.wait ?? 12_000;
  const root = () => document.querySelector("main") ?? document.getElementById("content");
  const userMoved = () => { moved = true; };
  const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

  const place = () => {
    const first = ranges[0];
    if (!first || moved || stopped) return;
    const b = first.getBoundingClientRect();
    const want = Math.max(96, Math.round(window.innerHeight * 0.28));
    if (Math.abs(b.top - want) > 24) window.scrollTo({ top: Math.max(0, window.scrollY + b.top - want), behavior: "instant" as ScrollBehavior });
  };

  const attempt = () => {
    timer = 0;
    if (stopped) return;
    const el = root();
    if (!el) return;
    if (done) {                                             // the page drew its text again: mark it again, do not scroll
      if (ranges.every((r) => r.startContainer.isConnected && !r.collapsed)) return;
    }
    const page = readPage(el);
    const found = needles.map((n) => find(page, n)).filter((r): r is Range => !!r)
      .sort((a, b) => a.compareBoundaryPoints(Range.START_TO_START, b));
    if (!found.length) {
      if (!done && performance.now() - t0 > wait) mo.disconnect();
      return;
    }
    ranges = found;
    if (reg) { style(); reg.set(NAME, new g.Highlight!(...found)); }
    document.documentElement.dataset.arrived = String(found.length);
    if (!done) {
      done = true;
      if (opts.scroll) {
        place();
        // the page may still move (its own jump to a #part, late pictures): look again twice, unless the reader has moved
        settle = [window.setTimeout(place, 450), window.setTimeout(place, 1300)];
      }
    }
  };
  const schedule = () => { if (!timer && !stopped) timer = window.setTimeout(attempt, done ? 400 : 90); };
  const mo = new MutationObserver(schedule);
  const el0 = document.getElementById("content") ?? document.body;
  mo.observe(el0, { childList: true, subtree: true, characterData: true });
  for (const e of events) window.addEventListener(e, userMoved, { passive: true, capture: true });
  schedule();

  return {
    stop() {
      stopped = true;
      mo.disconnect();
      window.clearTimeout(timer);
      settle.forEach((t) => window.clearTimeout(t));
      for (const e of events) window.removeEventListener(e, userMoved, { capture: true });
      reg?.delete(NAME);
      delete document.documentElement.dataset.arrived;
    },
  };
}
