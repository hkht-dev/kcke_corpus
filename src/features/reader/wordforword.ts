/* The word-for-word list of a verse: cut out of the file's `synonyms_text` without changing a character, and matched
 * to the words of the verse line.
 *
 * This file imports nothing and uses no syntax that Node cannot strip, on purpose: the checks that run over every
 * verse file of the mirror load it as it stands (`import … from "…/src/features/reader/wordforword.ts"`) — see
 * scripts/qa/flows/audit-reader-verse.mjs and the hand-back of the audit build (docs/audit/fix/handback/reader-verse.md).
 *
 * The file's text reads   *dehinaḥ*—of the embodied; *asmin*—in this; … *na*—never; *muhyati*—is deluded.
 * A pair is a term, a long dash and a gloss; pairs are divided by ";". But glosses hold ";" of their own
 * ("*viṣama*—unequal (your religion, my religion; your belief, my belief)"), and 24 terms are not written as one
 * italic word ("*ātman* (*ātmani*)—by self", "*atri* to *nārada*—…"; in SB 9.4.61 no term is italic at all). So:
 *   · the text is cut at every ";" and nothing is thrown away — the pieces, put together again, are the text;
 *   · a piece is a pair of its own only where that is certain: it begins with an italic term and a dash, or the
 *     file's own list of pairs (`synonyms`) names its term, or it is the first piece (nothing stands before it);
 *   · every other piece belongs to the gloss before it and stays there exactly as the file has it. */

/* ------------------------------------------------------------------ the pairs, as the file has them */
/** One pair in the file's own characters: `term + dash + gloss + end`, joined over all pairs, is the text again. */
export interface SynPiece {
  /** "*dehinaḥ*" — with the file's emphasis marks; "" for a first piece that has no dash at all */
  term: string;
  /** the dash between term and gloss with the spaces around it: "—" (242,762 pairs), "--" (2), " — " (the 14 of SB 9.4.61) */
  dash: string;
  /** everything up to the mark that closes the pair, ";" of its own included */
  gloss: string;
  /** what closes the pair: "; " between pairs; after the last one "." (20,040 verses), ";" (16) or nothing (245) */
  end: string;
}
/** One pair as the page sets it. */
export interface Syn {
  /** the term in plain letters, emphasis marks removed: asked of the dictionary, shown as the popover's heading */
  word: string;
  /** the term with the file's emphasis marks ("*dehinaḥ*", "*ātman* (*ātmani*)", "kāmam"): drawn with them, so
   *  that what the file sets in italics is italic and what it sets in roman is roman */
  term: string;
  /** the file's dash between term and gloss, as the page draws it: "—" with the page's own spaces around it (" — ");
   *  a dash the file types otherwise exactly as typed, spaces and all ("--" in BG_8_10 and CC_MADHYA_12_219) */
  dash: string;
  /** the gloss, with its own emphasis marks (for <Inline>) and without the mark that closes the pair */
  meaning: string;
  /** the mark that closes the pair in the file: ";", or after the last pair "." / ";" / nothing */
  end: string;
}

const DASH = /\s*(?:—|–|--)+\s*/;
const MARKED = /^(\*[^*]+\*)(\s*(?:—|–|--)+\s*)/;      // *term*—
/** A term without its emphasis marks, single-spaced: "*ātman* (*ātmani*)" → "ātman (ātmani)". */
export const plainTerm = (s: string) => s.replace(/\*/g, "").replace(/\s+/g, " ").trim();

/** An asterisk in these files is only ever the mark of emphasis, and the page draws the pairs of them as italics
 *  (left to right, as <Inline> pairs them). One that is left without a partner — 6 places in the word-for-word lists
 *  of 5 verses, 2 translations; the source files are unbalanced there — emphasises nothing, and is not printed as a
 *  character. Every letter and every other mark stays. */
export function dropLoneAsterisk(s: string): string {
  let n = 0;
  for (let i = s.indexOf("*"); i >= 0; i = s.indexOf("*", i + 1)) n++;
  if (n % 2 === 0) return s;
  const i = s.lastIndexOf("*");
  return s.slice(0, i) + s.slice(i + 1);
}

/** Cut `synonyms_text` into its pairs. `known`: the terms the file's own list of pairs names (plainTerm of the keys
 *  of `synonyms`), which settle whether an unusual piece is a pair. Nothing is dropped, added or moved:
 *  `pieces.map((p) => p.term + p.dash + p.gloss + p.end).join("") === text.trim()`. */
export function splitSynonyms(text: string, known?: ReadonlySet<string>): SynPiece[] {
  const t = text.trim();
  const out: SynPiece[] = [];
  const place = (part: string, end: string) => {
    const last = out[out.length - 1];
    if (!part) {                                         // nothing between two ";" (or after the last one): only the mark is kept
      if (last) last.end += end; else if (end) out.push({ term: "", dash: "", gloss: "", end });
      return;
    }
    const m = MARKED.exec(part);
    if (m) { out.push({ term: m[1], dash: m[2], gloss: part.slice(m[0].length), end }); return; }
    const d = DASH.exec(part);
    if (d && (!last || known?.has(plainTerm(part.slice(0, d.index))))) {
      out.push({ term: part.slice(0, d.index), dash: d[0], gloss: part.slice(d.index + d[0].length), end });
      return;
    }
    if (last) { last.gloss += last.end + part; last.end = end; }      // the gloss before it goes on
    else out.push({ term: "", dash: "", gloss: part, end });
  };
  const sep = /;\s*/g;
  for (let at = 0; ;) {
    const m = sep.exec(t);
    place(t.slice(at, m ? m.index : t.length), m ? m[0] : "");
    if (!m) break;
    at = m.index + m[0].length;
  }
  // the full stop that closes the list is the list's, not the last gloss's (but "etc." keeps its own)
  const last = out[out.length - 1];
  if (last && !last.end && last.gloss.endsWith(".") && !/\betc\.$/.test(last.gloss)) { last.gloss = last.gloss.slice(0, -1); last.end = "."; }
  return out;
}

const drawnDash = (d: string) => { const t = d.trim(); return !t || t === "—" || t === "–" ? ` ${t || "—"} ` : d; };
const shown = (p: SynPiece): Syn => ({ word: plainTerm(p.term), term: dropLoneAsterisk(p.term.trim()), dash: drawnDash(p.dash), meaning: dropLoneAsterisk(p.gloss.trim()), end: p.end.trim() });

/** The pairs of a verse file, in the order and the words of its `synonyms_text`. Only a file without that text falls
 *  back on its `synonyms` list (no verse of the present corpus does). */
export function parseSynonyms(v: { synonyms_text?: string | null; synonyms?: Record<string, unknown> | null }): Syn[] {
  const text = (v.synonyms_text ?? "").trim();
  const list = Object.entries(v.synonyms ?? {});
  if (text) return splitSynonyms(text, new Set(list.map(([k]) => plainTerm(k)))).map(shown);
  return list.map(([k, gloss], i) => shown({ term: k.includes("*") ? k : `*${k}*`, dash: "—", gloss: String(gloss), end: i < list.length - 1 ? "; " : "" }));
}

/** The words of a term that are looked for in the verse: its italic words. Roman words between them are the editor's
 *  ("*atri* to *nārada*", "*pradyumnāya, aniruddhāya* and *saṅkarṣaṇāya*"). A term the file sets wholly in roman is
 *  taken as it stands. */
export function searchWords(s: Pick<Syn, "term" | "word">): string {
  const em = s.term.match(/\*[^*]+\*/g);
  return em ? em.join(" ").replace(/\*/g, "") : s.word;
}

/* ------------------------------------------------------------------ matching the pairs to the verse line */
/** Diacritics off, lower case — the same folding as fold() of @/lib/refs (repeated here so that this file imports nothing). */
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const foldKey = (s: string) => fold(s).replace(/[^a-z]/g, "");
export interface Tok { text: string; key: string | null; i: number }
/** Split verse lines into word tokens (key = folded letters, i = running word index) and separators (key null). */
export function tokenizeLines(text: string): { lines: Tok[][]; keys: string[] } {
  const keys: string[] = [];
  const lines = text.replace(/\r/g, "").split("\n").map((line) =>
    line.split(/([\s\-—–]+|[.,;:!?'"‘’“”()[\]|/]+)/).filter(Boolean).map((text): Tok => {
      const k = foldKey(text);
      if (!k) return { text, key: null, i: -1 };
      keys.push(k);
      return { text, key: k, i: keys.length - 1 };
    }));
  return { lines, keys };
}
function near(tok: string, part: string): boolean {
  if (tok === part) return true;
  if (part.endsWith("ah") && tok === `${part.slice(0, -2)}o`) return true; // visarga sandhi: paraḥ → paro, yataḥ → yato
  const max = Math.max(tok.length, part.length), min = Math.min(tok.length, part.length);
  if (min < 2) return false;
  let n = 0;
  while (n < min && tok[n] === part[n]) n++;
  return n >= Math.max(2, max <= 5 ? max - 1 : max - 2); // differs only in a sandhi ending
}
function affix(tok: string, part: string): boolean {
  if (part.length < 4) return false;
  if (tok.length > part.length && tok.startsWith(part.slice(0, -1))) return true; // yayātmā ← yayā
  return tok.length >= part.length - 1 && tok.endsWith(part.slice(1));             // …ātmā, 'smin ← asmin
}
/** One place a synonym can sit in the verse: consecutive verse-word indexes (a compound may span several words). */
type Occ = number[];
/** `alt`: the places are alternatives (the same word several times in the verse) rather than the members of a compound.
 *  `stage`: how they were found — 0 the compound as consecutive words or as one word, 1 an exact word, 2 a word differing
 *  only in its sandhi ending, 3 a word the synonym is fused into. Up to 2 the verse word is the synonym, whole. */
interface Found { occ: Occ[]; alt: boolean; stage: 0 | 1 | 2 | 3 }
/** Where a synonym could sit, tried in that order and stopping at the first stage that finds anything. */
function candidates(parts: string[], keys: string[]): Found {
  const one = (test: (k: string) => boolean): Occ[] => keys.flatMap((k, i) => (test(k) ? [[i]] : []));
  const joined = parts.join(""), alt = parts.length === 1;
  if (parts.length > 1) {
    const runs: Occ[] = [];
    for (let i = 0; i + parts.length <= keys.length; i++) if (parts.every((p, j) => near(keys[i + j], p))) runs.push(parts.map((_, j) => i + j));
    const all = [...runs, ...one((k) => near(k, joined))].sort((x, y) => x[0] - y[0]);
    if (all.length) return { occ: all, alt: true, stage: 0 };
  }
  const cands = [...new Set([joined, ...parts])].filter(Boolean);
  let occ = one((k) => cands.includes(k));
  if (occ.length) return { occ, alt, stage: 1 };
  occ = one((k) => cands.some((c) => near(k, c)));
  if (occ.length) return { occ, alt, stage: 2 };
  return { occ: one((k) => cands.some((c) => affix(k, c))), alt, stage: 3 };
}
/** Positions (or null) → which of them form the longest run that never steps backwards. Two glosses of the same word
 *  cannot both stand on one verse word, so for them the run must move forward. */
function inOrder(pos: (number | null)[], word: string[]): boolean[] {
  const len = pos.map(() => 0), from = pos.map(() => -1);
  let best = -1;
  for (let i = 0; i < pos.length; i++) {
    const at = pos[i];
    if (at == null) continue;
    len[i] = 1;
    for (let j = 0; j < i; j++) {
      const pj = pos[j];
      if (pj != null && (pj < at || (pj === at && word[j] !== word[i])) && len[j] + 1 > len[i]) { len[i] = len[j] + 1; from[i] = j; }
    }
    if (best < 0 || len[i] > len[best]) best = i;
  }
  const keep = pos.map(() => false);
  for (let i = best; i >= 0; i = from[i]) keep[i] = true;
  return keep;
}
/** Could `part` be hidden inside `tok` by sandhi? Loose on purpose: only ever asked about the few words between two fixed points. */
const fused = (tok: string, part: string) => part.length >= 2 && tok !== part
  && (tok.includes(part) || (part.length >= 3 && (tok.includes(part.slice(1)) || tok.includes(part.slice(0, -1)))));

/** For every synonym, the verse-word indexes it corresponds to (sandhi-tolerant, best effort), plus the reverse map.
 *  The word-for-word follows the order of the verse, so after finding where each synonym *could* sit (see `candidates`):
 *  · the synonyms with a single possible place — taken in the longest run that never steps backwards — are fixed points;
 *  · a word that occurs several times (ca, na, tat…) is tied to the occurrence between its neighbours' fixed points,
 *    the n-th gloss of it to the n-th occurrence there;
 *  · a synonym that found no word of its own, or only one that an equal gloss already stands on, is looked for inside
 *    the sandhi-joined words of that same stretch (ca + eva + aham → caivāham). */
export function matchSynonyms(syns: Pick<Syn, "term" | "word">[], keys: string[]): { bySyn: number[][]; byTok: number[][] } {
  const parts = syns.map((s) => searchWords(s).split(/[\s\-—–]+/).map(foldKey).filter(Boolean));
  const word = parts.map((p) => p.join(" "));
  const found = parts.map((p) => candidates(p, keys));
  const glosses = new Map<string, number>();
  word.forEach((w, i) => { if (found[i].alt) glosses.set(w, (glosses.get(w) ?? 0) + 1); });
  // verse words that are some synonym, whole (and which one): a fused word is never one of these
  const wholeOf = new Map<number, string>();
  found.forEach((f, i) => { if (f.stage <= 2) for (const o of f.occ) for (const t of o) if (!wholeOf.has(t)) wholeOf.set(t, word[i]); });
  const open = (t: number, w: string) => !wholeOf.has(t) || wholeOf.get(t) === w;
  // a word glossed more often than it was found: its other occurrences are altered or fused by sandhi (aham … 'ham … svadhāham)
  found.forEach((f, i) => {
    const p = parts[i][0], want = glosses.get(word[i]) ?? 0;
    if (!f.alt || parts[i].length !== 1 || f.stage > 2 || f.occ.length >= want) return;
    const have = new Set(f.occ.map((o) => o[0]));
    const add = (test: (k: string) => boolean) => keys.forEach((k, t) => { if (!have.has(t) && open(t, word[i]) && test(k)) { have.add(t); f.occ.push([t]); } });
    if (f.stage === 1) add((k) => near(k, p));
    if (f.occ.length < want) add((k) => affix(k, p));
    f.occ.sort((x, y) => x[0] - y[0]);
  });

  const anchor = inOrder(found.map((f) => (f.alt && f.occ.length === 1 ? f.occ[0][0] : null)), word);
  // the stretch of the verse each synonym must fall in: from the fixed point before it to the fixed point after it
  const lo: number[] = [], hi: number[] = [], since: number[] = [];
  for (let i = 0, at = -1, last = -1; i < syns.length; i++) { lo[i] = at; since[i] = last; if (anchor[i]) { at = found[i].occ[0][found[i].occ[0].length - 1]; last = i; } }
  for (let i = syns.length - 1, at = keys.length; i >= 0; i--) { hi[i] = at; if (anchor[i]) at = found[i].occ[0][0]; }
  const stands = new Set<string>();      // "word@verse-word" of every fixed point
  found.forEach((f, i) => { if (anchor[i]) stands.add(`${word[i]}@${f.occ[0][0]}`); });

  const hidden = (i: number): number[] => {
    const free: number[] = [];
    for (let t = Math.max(0, lo[i]); t <= Math.min(keys.length - 1, hi[i]); t++) if (!wholeOf.has(t)) free.push(t);
    if (!free.length || free.length > 5) return [];
    return free.filter((t) => parts[i].some((p) => fused(keys[t], p)));
  };
  const bySyn = found.map((f, i) => {
    if (!f.alt || anchor[i]) return f.occ.flat();
    const inside = f.occ.filter((o) => o[0] >= lo[i] && o[o.length - 1] <= hi[i] && !stands.has(`${word[i]}@${o[0]}`));
    if (inside.length > 1) {
      // the same word several times in this stretch: n-th gloss ↔ n-th occurrence; the last gloss also takes what is left over
      let rank = 0, later = 0;
      for (let j = since[i] + 1; j < syns.length && !anchor[j]; j++) if (j !== i && word[j] === word[i] && found[j].alt) { if (j < i) rank++; else later++; }
      if (rank >= inside.length) return inside[inside.length - 1];
      return later ? inside[rank] : inside.slice(rank).flat();
    }
    if (inside.length === 1) return inside[0];
    // nothing of its own in this stretch: no match at all, or only words outside it / already stood on by an equal gloss
    if (!f.occ.length || (glosses.get(word[i]) ?? 0) > 1) { const h = hidden(i); if (h.length) return h; }
    return f.occ.flat();
  });
  const byTok: number[][] = keys.map(() => []);
  bySyn.forEach((hits, si) => { for (const t of hits) byTok[t].push(si); });
  return { bySyn, byTok };
}
