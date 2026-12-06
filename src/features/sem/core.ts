/**
 * Search by meaning — the pure part: decode the files of public/index/sem and score. No fetching, no React.
 * Twin of scripts/sem/eval_sem.py (class Shipped), which scores the same files the same way; the formats are written by
 * scripts/sem/build_sem.py and described in docs/SEM_NOTES.md.
 *
 *   score(unit) = 0.8 · word score / best word score of the query (1 when none) + 0.2 · cosine of the meaning vectors
 *
 * Word score: BM25 over word stems, read from the postings files of the query's stems (impact × scale per unit).
 * Meaning vector of the query: the sum of the shipped word rows of its words (SIF weights and the removal of the common
 * direction are already folded into them), normalised; a unit's cosine = (query · its 4-bit row) / |row|.
 * Units without a meaning vector (flag 1 unset) and units of duplicate talks (flag 2) are never ranked.
 */
import { words } from "./tokenize";

export const KINDS = ["verse", "talk", "letter", "book"] as const;
export type SemKind = (typeof KINDS)[number];

export interface Manifest {
  format: number;
  built: string;
  stage3: string;
  dims: number;
  kinds: SemKind[];
  ranges: Record<SemKind, [number, number]>;
  counts: Record<string, number>;
  model: {
    lexical: { shards: number; dropped: string[] };
    dense: { unit_bits: number; dense_words: number };
    fusion: { lexical: number; dense: number };
    neighbours: { k: number; shards: [number, number][] };
    [k: string]: unknown;
  };
  files: Record<string, { bytes: number; sha256: string }>;
  first_query: { raw: number; gzip: number; files: string[]; postings_file_median?: number; postings_file_max?: number };
  /** the rail files (rail/**): one small file per group of works with what "Close in meaning" shows — absent in an
   *  index built before they existed */
  rail?: { limit: number; share: number; verse_block: number; book_shards: number; works: number; files: number; bytes: number };
  eval?: Record<string, unknown>;
}

/* ------------------------------------------------------------------------------------------------ words.txt */
export interface WordTable {
  /** word → its index in stem / row */
  index: Map<string, number>;
  /** stem id of each word (= its line in words.txt) */
  stem: Int32Array;
  /** row in wvec.bin, or −1 for a word without a vector */
  row: Int32Array;
  nStems: number;
  nDense: number;
}

/** One line per stem: the words with a vector, then "|" and the words without one (if any), space-separated. */
export function parseWords(text: string): WordTable {
  const lines = text.split("\n");
  const index = new Map<string, number>();
  const stem: number[] = [];
  const row: number[] = [];
  let r = 0;
  lines.forEach((line, s) => {
    const bar = line.indexOf("|");
    const dense = bar < 0 ? line : line.slice(0, bar);
    const rest = bar < 0 ? "" : line.slice(bar + 1);
    if (dense) for (const w of dense.split(" ")) { index.set(w, stem.length); stem.push(s); row.push(r++); }
    if (rest) for (const w of rest.split(" ")) { index.set(w, stem.length); stem.push(s); row.push(-1); }
  });
  return { index, stem: Int32Array.from(stem), row: Int32Array.from(row), nStems: lines.length, nDense: r };
}

/* ------------------------------------------------------------------------------------------------ vectors */
export interface WordVectors { scale: Float32Array; q: Int8Array; dims: number }

/** wvec.bin: float32 scale × n, then int8 × n × dims (row = scale · int8). */
export function parseWordVectors(buf: ArrayBuffer, n: number, dims: number): WordVectors {
  return { scale: new Float32Array(buf, 0, n), q: new Int8Array(buf, 4 * n, n * dims), dims };
}

export interface UnitVectors { q: Int8Array; inv: Float32Array; dims: number }

/** uvec.bin: per unit `dims` signed values — 4-bit: two per byte, high nibble first, each stored as value + 8. */
export function parseUnitVectors(buf: ArrayBuffer, n: number, dims: number, bits: number): UnitVectors {
  const q = new Int8Array(n * dims);
  if (bits === 4) {
    const b = new Uint8Array(buf);
    for (let i = 0, j = 0; i < b.length; i++, j += 2) { q[j] = (b[i] >> 4) - 8; q[j + 1] = (b[i] & 15) - 8; }
  } else q.set(new Int8Array(buf));
  const inv = new Float32Array(n);
  for (let u = 0, o = 0; u < n; u++, o += dims) {
    let s = 0;
    for (let d = 0; d < dims; d++) s += q[o + d] * q[o + d];
    inv[u] = s > 0 ? 1 / Math.sqrt(s) : 0;
  }
  return { q, inv, dims };
}

/** The query's meaning vector: Σ of the rows of its words that have one, normalised (null when none has). */
export function embedRows(wv: WordVectors, rows: number[]): Float64Array | null {
  if (!rows.length) return null;
  const D = wv.dims;
  const v = new Float64Array(D);
  for (const r of rows) { const s = wv.scale[r]; const o = r * D; for (let d = 0; d < D; d++) v[d] += wv.q[o + d] * s; }
  let n = 0;
  for (let d = 0; d < D; d++) n += v[d] * v[d];
  if (n <= 1e-24) return null;
  n = Math.sqrt(n);
  for (let d = 0; d < D; d++) v[d] /= n;
  return v;
}

/* ------------------------------------------------------------------------------------------------ postings */
export interface PostShard { stems: Map<number, { off: number; n: number; scale: number }>; data: Uint8Array; base: number }

/** post/NNN.bin: u32 n · n × (u32 stem, u32 offset, u32 count, f32 scale) · data (varint gaps of the unit indices, then one u8 impact each). */
export function parsePostShard(buf: ArrayBuffer): PostShard {
  const dv = new DataView(buf);
  const n = dv.getUint32(0, true);
  const stems = new Map<number, { off: number; n: number; scale: number }>();
  for (let j = 0; j < n; j++) {
    const o = 4 + 16 * j;
    stems.set(dv.getUint32(o, true), { off: dv.getUint32(o + 4, true), n: dv.getUint32(o + 8, true), scale: dv.getFloat32(o + 12, true) });
  }
  return { stems, data: new Uint8Array(buf), base: 4 + 16 * n };
}

/** Adds the stem's word score to `scores`; false when the stem has no postings (one of the dropped common stems). */
export function addPostings(sh: PostShard, stem: number, scores: Float32Array): boolean {
  const e = sh.stems.get(stem);
  if (!e) return false;
  const d = sh.data;
  let p = sh.base + e.off;
  const ids = new Int32Array(e.n);
  let u = 0;
  for (let k = 0; k < e.n; k++) {
    let v = 0, shift = 0, c: number;
    do { c = d[p++]; v |= (c & 127) << shift; shift += 7; } while (c & 128);
    u += v;
    ids[k] = u;
  }
  const s = Math.fround(e.scale);
  for (let k = 0; k < e.n; k++) scores[ids[k]] += d[p + k] * s;
  return true;
}

/** The largest word score one unit can get from this stem (used to weigh the query's words inside a passage). */
export const stemWeight = (sh: PostShard | undefined, stem: number) => (sh?.stems.get(stem)?.scale ?? 0) * 255;

/* ------------------------------------------------------------------------------------------------ the query */
export interface ParsedQuery {
  /** words of the query that are in the texts (folded) */
  known: string[];
  /** words that occur nowhere in the texts — shown to the reader, never dropped silently */
  unknown: string[];
  /** distinct stem ids of the known words */
  stems: number[];
  /** rows of the words that have a vector (repeats kept) */
  rows: number[];
}

export function parseQuery(wt: WordTable, text: string): ParsedQuery {
  const known: string[] = [], unknown: string[] = [], rows: number[] = [];
  const stems = new Set<number>();
  for (const w of words(text)) {
    const i = wt.index.get(w);
    if (i === undefined) { if (!unknown.includes(w)) unknown.push(w); continue; }
    known.push(w);
    stems.add(wt.stem[i]);
    if (wt.row[i] >= 0) rows.push(wt.row[i]);
  }
  return { known, unknown, stems: [...stems].sort((a, b) => a - b), rows };
}

/* ------------------------------------------------------------------------------------------------ ranking */
export interface Hit { i: number; score: number; lex: number; cos: number }

export interface RankInput {
  n: number;
  lex: Float32Array;
  qv: Float64Array | null;
  uv: UnitVectors;
  flags: Uint8Array;
  fuseLex: number;
  /** keep only units for which this returns true (kinds, years) */
  keep?: (i: number) => boolean;
  k: number;
}

/** The k best units (score falling; ties: lower unit index first). */
export function rank({ n, lex, qv, uv, flags, fuseLex, keep, k }: RankInput): Hit[] {
  let mx = 0;
  for (let i = 0; i < n; i++) if (lex[i] > mx) mx = lex[i];
  const norm = mx > 0 ? mx : 1;
  const D = uv.dims;
  const heapS = new Float64Array(k), heapI = new Int32Array(k);
  let size = 0;
  const worse = (a: number, b: number) => heapS[a] < heapS[b] || (heapS[a] === heapS[b] && heapI[a] > heapI[b]);
  const down = (j: number) => {
    for (;;) {
      const l = 2 * j + 1, r = l + 1;
      let m = j;
      if (l < size && worse(l, m)) m = l;
      if (r < size && worse(r, m)) m = r;
      if (m === j) return;
      [heapS[j], heapS[m]] = [heapS[m], heapS[j]];
      [heapI[j], heapI[m]] = [heapI[m], heapI[j]];
      j = m;
    }
  };
  const up = (j: number) => {
    while (j > 0) {
      const p = (j - 1) >> 1;
      if (!worse(j, p)) return;
      [heapS[j], heapS[p]] = [heapS[p], heapS[j]];
      [heapI[j], heapI[p]] = [heapI[p], heapI[j]];
      j = p;
    }
  };
  for (let i = 0; i < n; i++) {
    const f = flags[i];
    if (!(f & 1) || f & 2) continue;
    if (keep && !keep(i)) continue;
    let cos = 0;
    if (qv) {
      const o = i * D;
      let s = 0;
      for (let d = 0; d < D; d++) s += uv.q[o + d] * qv[d];
      cos = s * uv.inv[i];
    }
    const score = fuseLex * (lex[i] / norm) + (1 - fuseLex) * cos;
    if (size < k) { heapS[size] = score; heapI[size] = i; up(size++); }
    else if (score > heapS[0] || (score === heapS[0] && i < heapI[0])) { heapS[0] = score; heapI[0] = i; down(0); }
  }
  const out: Hit[] = [];
  for (let j = 0; j < size; j++) {
    const i = heapI[j];
    let cos = 0;
    if (qv) { const o = i * D; let s = 0; for (let d = 0; d < D; d++) s += uv.q[o + d] * qv[d]; cos = s * uv.inv[i]; }
    out.push({ i, score: heapS[j], lex: lex[i] / norm, cos });
  }
  return out.sort((a, b) => b.score - a.score || a.i - b.i);
}

/* ------------------------------------------------------------------------------------------------ units (labels.json) */
export interface Labels {
  format: number;
  verse: { ids: string[]; end: Record<string, number> };
  /** id, collection, title, date, place, category, segments (a count n = segments 1…n, or the list), duplicate of */
  talk: [string, string, string, string | null, string | null, string, number | number[], string | null][];
  /** id, recipient, date, place */
  letter: [string, string, string | null, string | null][];
  /** stem, book code, chapter title, chapter number, chunk offsets [a0, b0, a1, b1 …] (UTF-16) */
  book: { titles: Record<string, string>; rows: [string, string, string, number | null, number[]][] };
}

export interface UnitTable {
  n: number;
  labels: Labels;
  kind: Uint8Array;
  /** row in the kind's table */
  row: Int32Array;
  /** talk: segment index · book: chunk number · otherwise 0 */
  part: Int32Array;
  /** first unit of each talk row / book row */
  talkFirst: Int32Array;
  letterFirst: number;
  bookFirst: Int32Array;
  verseIndex: Map<string, number>;
  talkIndex: Map<string, number>;
  letterIndex: Map<string, number>;
  bookIndex: Map<string, number>;
}

export function buildUnits(L: Labels): UnitTable {
  const kind: number[] = [], row: number[] = [], part: number[] = [];
  const verseIndex = new Map<string, number>(), talkIndex = new Map<string, number>(), letterIndex = new Map<string, number>(), bookIndex = new Map<string, number>();
  L.verse.ids.forEach((id, r) => { verseIndex.set(id, r); kind.push(0); row.push(r); part.push(0); });
  const talkFirst = new Int32Array(L.talk.length);
  L.talk.forEach((t, r) => {
    talkIndex.set(t[0], r);
    talkFirst[r] = kind.length;
    const segs = Array.isArray(t[6]) ? t[6] : Array.from({ length: t[6] }, (_, i) => i + 1);
    for (const s of segs) { kind.push(1); row.push(r); part.push(s); }
  });
  const letterFirst = kind.length;
  L.letter.forEach((l, r) => { letterIndex.set(l[0], r); kind.push(2); row.push(r); part.push(0); });
  const bookFirst = new Int32Array(L.book.rows.length);
  L.book.rows.forEach((b, r) => {
    bookIndex.set(b[0], r);
    bookFirst[r] = kind.length;
    for (let j = 0; j < b[4].length / 2; j++) { kind.push(3); row.push(r); part.push(j); }
  });
  return {
    n: kind.length, labels: L, kind: Uint8Array.from(kind), row: Int32Array.from(row), part: Int32Array.from(part),
    talkFirst, letterFirst, bookFirst, verseIndex, talkIndex, letterIndex, bookIndex,
  };
}

/** The units of one work: a verse, a talk (or one of its segments), a letter, a prose chapter. */
export function unitsOf(t: UnitTable, kind: SemKind, id: string, seg?: number | null): number[] {
  if (kind === "verse") { const r = t.verseIndex.get(id); return r === undefined ? [] : [r]; }
  if (kind === "letter") { const r = t.letterIndex.get(id); return r === undefined ? [] : [t.letterFirst + r]; }
  if (kind === "talk") {
    const r = t.talkIndex.get(id);
    if (r === undefined) return [];
    const out: number[] = [];
    for (let i = t.talkFirst[r]; i < t.n && t.kind[i] === 1 && t.row[i] === r; i++) if (seg == null || t.part[i] === seg) out.push(i);
    return out;
  }
  const r = t.bookIndex.get(id);
  if (r === undefined) return [];
  const out: number[] = [];
  for (let i = t.bookFirst[r]; i < t.n && t.kind[i] === 3 && t.row[i] === r; i++) out.push(i);
  return out;
}

/** BG_2_13 → BG_2 · SB_1_02_006 → SB_1_02 · ISO_02 → ISO (verse_chapter in scripts/sem/build_sem.py). */
export function verseChapter(id: string): string {
  const p = id.split("_");
  return p[0] === "ISO" || p[0] === "NOI" ? p[0] : p.slice(0, -1).join("_");
}

const canon = new WeakMap<UnitTable, Int32Array>();
/** Per talk row: the row of the recording's first file — itself, unless the talk is a second transcript file of a
 *  recording (labels: "duplicate of"). The two files of one recording are one work. */
export function talkCanon(t: UnitTable): Int32Array {
  let c = canon.get(t);
  if (!c) {
    const L = t.labels.talk;
    c = new Int32Array(L.length);
    for (let r0 = 0; r0 < L.length; r0++) {
      let r = r0;
      const seen = new Set([r]);
      for (;;) {
        const d = L[r][7];
        const n = d ? t.talkIndex.get(d) : undefined;
        if (n === undefined || seen.has(n)) break;
        seen.add(n);
        r = n;
      }
      c[r0] = r;
    }
    canon.set(t, c);
  }
  return c;
}

/** The name of a work from its kind and id — the same names workKey gives ("v:BG_2", "t:<talk id>", "l:<letter id>",
 *  "b:<chapter stem>"; a talk id here is taken as the recording's first file). */
export function workOf(kind: SemKind, id: string): string {
  return kind === "verse" ? "v:" + verseChapter(id) : `${kind[0]}:${id}`;
}

/** The work a unit belongs to — a talk (the two files of one recording are one work), a letter, a prose chapter; for
 *  a verse its chapter (twin: label_works in scripts/sem/build_sem.py). */
export function workKey(t: UnitTable, i: number): string {
  const r = t.row[i], L = t.labels;
  switch (t.kind[i]) {
    case 0: return "v:" + verseChapter(L.verse.ids[r]);
    case 1: return "t:" + L.talk[talkCanon(t)[r]][0];
    case 2: return "l:" + L.letter[r][0];
    default: return "b:" + L.book.rows[r][0];
  }
}

/** What one result card stands for: a talk or a prose chapter (their other passages fold under the card), or the
 *  single verse or letter. */
export function cardKey(t: UnitTable, i: number): string {
  return t.kind[i] === 1 || t.kind[i] === 3 ? workKey(t, i) : `u:${i}`;
}

export interface Card { head: Hit; more: Hit[] }

/**
 * The hits as cards: one card per work — the work's closest passage; its other passages fold under it — and the
 * collections in turn while their closest remaining cards are close to each other (a card's score within `close` of the
 * best remaining one); otherwise simply closest first. Measured on the test sets: scripts/sem/eval_sem.py.
 */
export function arrange(hits: Hit[], cardOf: (i: number) => string, kindOf: (i: number) => number, close = 0.9): Card[] {
  const cards: Card[] = [];
  const at = new Map<string, number>();
  for (const h of hits) {
    const c = cardOf(h.i), k = at.get(c);
    if (k === undefined) { at.set(c, cards.length); cards.push({ head: h, more: [] }); }
    else cards[k].more.push(h);
  }
  const queues: Card[][] = KINDS.map(() => []);
  for (const c of cards) queues[kindOf(c.head.i)].push(c);
  const pos = queues.map(() => 0), dealt = queues.map(() => 0);
  const out: Card[] = [];
  while (out.length < cards.length) {
    let best = -Infinity;
    queues.forEach((q, k) => { if (pos[k] < q.length) best = Math.max(best, q[pos[k]].head.score); });
    let pick = -1;
    queues.forEach((q, k) => {
      if (pos[k] >= q.length) return;
      const s = q[pos[k]].head.score;
      if (s < close * best) return;
      if (pick < 0 || dealt[k] < dealt[pick] || (dealt[k] === dealt[pick] && s > queues[pick][pos[pick]].head.score)) pick = k;
    });
    out.push(queues[pick][pos[pick]++]);
    dealt[pick]++;
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------ neighbours */
export interface NbShard { lo: number; hi: number; k: number; width: number; idx: Uint16Array; score: Uint8Array }

/** nb/NN.bin for units [lo, hi): per unit `width` u16 indices (65535 = none), then per unit `width` u8 scores
 *  (cosine × 255). Slots: the k nearest, then the best `extra` of each other collection (verse, talk, letter, book order,
 *  the unit's own collection skipped). */
export function parseNbShard(buf: ArrayBuffer, lo: number, hi: number, k: number, width: number): NbShard {
  const n = (hi - lo) * width;
  return { lo, hi, k, width, idx: new Uint16Array(buf, 0, n), score: new Uint8Array(buf, 2 * n, n) };
}

/** Every neighbour of unit i: the nearest (`near`), then those that stand for another collection. */
export function nbOf(sh: NbShard, i: number): { i: number; score: number; near: boolean }[] {
  const out: { i: number; score: number; near: boolean }[] = [];
  const o = (i - sh.lo) * sh.width;
  for (let j = 0; j < sh.width; j++) {
    const v = sh.idx[o + j];
    if (v !== 65535) out.push({ i: v, score: sh.score[o + j] / 255, near: j < sh.k });
  }
  return out;
}

/* ------------------------------------------------------------------------------------------------ sentences */
const ABBR = /(?:\b(?:Bg|Cc|SB|Dr|Mr|Mrs|Ms|St|Prof|No|Nos|Vol|ch|cf|vs|viz|etc|i\.e|e\.g|Ādi|Śrī|Sri|Srila)|\b[A-Z])\.$/;

/** [start, end) of each sentence of `text` (exact substrings; whitespace trimmed). A full stop ends a sentence only
 *  when the next word does not start with a small letter or a digit, and not after a common abbreviation. */
export function sentences(text: string): [number, number][] {
  const out: [number, number][] = [];
  const push = (a: number, b: number) => {
    while (a < b && /\s/.test(text[a])) a++;
    while (b > a && /\s/.test(text[b - 1])) b--;
    if (b > a) out.push([a, b]);
  };
  let start = 0;
  for (const m of text.matchAll(/[.?!…]+["”’)\]*]*(?=\s)|\n+/g)) {
    const end = m.index! + m[0].length;
    if (m[0][0] !== "\n") {
      const next = text.slice(end).match(/^\s*(\S)/)?.[1] ?? "";
      if (/[a-z0-9]/.test(next)) continue;
      if (m[0] === "." && ABBR.test(text.slice(Math.max(start, end - 8), end))) continue;
    }
    push(start, end);
    start = end;
  }
  push(start, text.length);
  return out;
}

export interface Excerpt {
  /** consecutive sentences of the passage, exactly as written; `br`: a new paragraph of the text starts with this one */
  parts: { text: string; best: boolean; br?: boolean }[];
  /** [0]: the passage has text before the excerpt (the excerpt itself is one continuous piece: the others are false) */
  gapBefore: boolean[];
  gapAfter: boolean;
  /** talks: the transcript's own speaker mark that the first sentence stands under, when it does not carry one itself */
  speaker?: string;
  /** the closest sentence, whole — what a link to the passage carries (see arrive.ts) */
  best?: string;
}

// the talk page's own rule for a speaker mark at the start of a paragraph (src/features/lectures/lib.ts)
const BOLD_MARK = /^\*\*\s*['"“‘]?([^*\n:]{1,60}?)\s*(?::\s*\*\*|\*\*\s*:)/;
const PLAIN_MARK = /^([A-ZÀ-ſḀ-ỿ][^:\n*[\]"“]{0,40}?):\s+(?=\S)/;
// a mark inside a paragraph (a few transcripts run the speakers on in one paragraph): after the end of a sentence
const INLINE_MARK = /[.?!…"”’)\]][ \t]+(?:\*\*)?([A-ZÀ-ſḀ-ỿ][^:\n*[\]"“.?!]{0,40}?)(?:\*\*)?:(?:\*\*)?(?=[ \t]+\S)/g;
const markAt = (text: string, at: number): string | null => {
  const head = text.slice(at, at + 80);
  const m = BOLD_MARK.exec(head) ?? PLAIN_MARK.exec(head);
  return m ? m[1].trim() : null;
};

/**
 * The speaker mark of the transcript that the text at `pos` stands under: the nearest mark before it — at the start of
 * a paragraph, or inside one when that name is a speaker elsewhere in the text. null when the text at `pos` begins with
 * a mark of its own, when there is none before it, or when the nearest one is doubtful: a label is never guessed.
 */
export function speakerAt(text: string, pos: number): string | null {
  if (markAt(text, pos)) return null;
  const paras: { at: number; name: string }[] = [];
  for (let at = 0; at >= 0 && at < text.length; ) {
    const name = markAt(text, at);
    if (name) paras.push({ at, name });
    const nl = text.indexOf("\n", at);
    if (nl < 0) break;
    at = nl + 1;
    while (text[at] === "\n" || text[at] === " " || text[at] === "\t") at++;
  }
  const inline: { at: number; name: string }[] = [];
  for (const m of text.matchAll(INLINE_MARK)) inline.push({ at: m.index! + m[0].indexOf(m[1]), name: m[1].trim() });
  let near: { at: number; name: string; inline: boolean } | null = null;
  for (const p of paras) if (p.at < pos) near = { ...p, inline: false };
  for (const p of inline) if (p.at < pos && (!near || p.at > near.at)) near = { ...p, inline: true };
  if (!near) return null;
  if (near.at + near.name.length + 3 >= pos && text.slice(near.at, pos).trim().replace(/[*:\s]/g, "") === near.name.replace(/\s/g, "")) return null;
  // a name counts as a speaker when the transcript marks it at least twice (or it is Śrīla Prabhupāda): a paragraph that
  // begins "So Kṛṣṇa says: …" is not a change of speaker, and after such a doubtful mark nothing is said at all
  const name = near.name;
  const times = paras.filter((p) => p.name === name).length + inline.filter((p) => p.name === name).length;
  return times >= 2 || /Prabhup[āa]da/.test(name) ? name : null;
}

/**
 * The sentence of a passage closest to the query with the sentences directly before and after it — one continuous
 * piece, exactly as written, the closest sentence marked. (Until 6 Dec 2026 this gave the three closest sentences
 * wherever they stood; joined by "…" they could read as the opposite of what the passage says.) The sentence before
 * and the one after are added in turn while the piece stays within `budget` characters and `take` sentences; only
 * the closest sentence itself is ever cut (at `maxChars`). Closest = the rule of the ranking: 0.8 · (weight of the
 * query's stems in the sentence / best sentence) + 0.2 · cosine. With `speaker` (talks) the excerpt also says under
 * which speaker mark of the transcript its first sentence stands.
 */
export function closestSentences(text: string, q: ParsedQuery, wt: WordTable, wv: WordVectors, qv: Float64Array | null,
  weight: (stem: number) => number, fuseLex: number, take = 5, maxChars = 360, budget = 520, speaker = false): Excerpt {
  const spans = sentences(text);
  const qs = new Set(q.stems);
  const D = wv.dims;
  const scored = spans.map(([a, b], j) => {
    const ws = words(text.slice(a, b));
    let lex = 0;
    const seen = new Set<number>();
    const v = new Float64Array(D);
    let any = false;
    for (const w of ws) {
      const i = wt.index.get(w);
      if (i === undefined) continue;
      const s = wt.stem[i];
      if (qs.has(s) && !seen.has(s)) { seen.add(s); lex += weight(s); }
      const r = wt.row[i];
      if (r >= 0 && qv) { const sc = wv.scale[r], o = r * D; for (let d = 0; d < D; d++) v[d] += wv.q[o + d] * sc; any = true; }
    }
    let cos = 0;
    if (any && qv) {
      let n = 0, dot = 0;
      for (let d = 0; d < D; d++) { n += v[d] * v[d]; dot += v[d] * qv[d]; }
      cos = n > 0 ? dot / Math.sqrt(n) : 0;
    }
    return { j, a, b, lex, cos, short: ws.length < 5 };
  });
  const mx = Math.max(0, ...scored.map((s) => s.lex)) || 1;
  const order = scored.map((s) => ({ ...s, score: fuseLex * (s.lex / mx) + (1 - fuseLex) * s.cos - (s.short ? 1 : 0) }))
    .sort((x, y) => y.score - x.score || x.j - y.j);
  const bestJ = order[0]?.j;
  if (bestJ === undefined) return { parts: [], gapBefore: [], gapAfter: false };
  const len = (j: number) => Math.min(spans[j][1] - spans[j][0], maxChars);
  let a = bestJ, b = bestJ, used = len(bestJ), side = 0;        // side 0: the sentence before · 1: the one after
  const open = [true, true];
  while ((open[0] || open[1]) && b - a + 1 < take) {
    if (open[side]) {
      const j = side === 0 ? a - 1 : b + 1;
      if (j < 0 || j >= spans.length || used + len(j) > budget) open[side] = false;
      else { used += len(j); if (side === 0) a = j; else b = j; }
    }
    side = 1 - side;
  }
  const parts: Excerpt["parts"] = [];
  for (let j = a; j <= b; j++) {
    let t = text.slice(spans[j][0], spans[j][1]);
    if (j === bestJ && t.length > maxChars) { const cut = t.lastIndexOf(" ", maxChars); t = t.slice(0, cut > maxChars / 2 ? cut : maxChars) + " …"; }
    parts.push({ text: t, best: j === bestJ, ...(j > a && text.slice(spans[j - 1][1], spans[j][0]).includes("\n") ? { br: true } : {}) });
  }
  const who = speaker ? speakerAt(text, spans[a][0]) : null;
  return {
    parts, gapBefore: parts.map((_, k) => k === 0 && a > 0), gapAfter: b < spans.length - 1,
    best: text.slice(spans[bestJ][0], spans[bestJ][1]), ...(who ? { speaker: who } : {}),
  };
}
