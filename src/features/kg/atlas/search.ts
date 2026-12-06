/* Concept lookup: the one way of matching names used by every search box of the knowledge layer (hub, galaxy, list,
   Themes over time). No JSX, so that other parts of the site (the ⌘K palette) can use the same matching.

   A name is compared under two keys, and labels and queries are folded the same way:
   · the plain key — diacritics folded, punctuation as a space:           "Kṛṣṇa" -> "krsna", "Bhagavad-gītā" -> "bhagavad gita"
   · the spelling key — the way a name is commonly typed in English:       "Krishna", "Krsna", "Kṛṣṇa" -> "krsn";
     "Chaitanya" / "Caitanya" -> "caitany"; "Shiva" / "Śiva" / "Shiv" -> "siv"; "Vrindavan" / "Vṛndāvana" -> "vrndavan";
     "Vishnu" / "Viṣṇu" -> "visnu"; "Swami" / "Svāmī" -> "svami"; "Geeta" / "Gītā" -> "git".
   Devanagari is read as IAST first (कृष्ण -> kṛṣṇa).

   Ranking (review findings A5a-07, A5a-08): entries whose name IS what was typed come first, the most mentioned of them
   first — so Enter opens the main entry of a name, never a small duplicate; then entries known under that name (the
   optional fifth field of a row: other names and Sanskrit labels); then everything else by mentions, with a bonus for a
   match at the start of the name or of a word, never by class alone. */
import { fold } from "@/lib/refs";
import { devanagariToIast, hasDevanagari } from "@/features/search/deva";
import type { ConceptSearchRow } from "@/lib/kg";

const CONS = "bcdfghjklmnpqrstvxyz";
const RI_INSIDE = new RegExp(`([${CONS}])ri(?=[${CONS}])`, "g");
const RI_START = new RegExp(`(^| )ri(?=[${CONS}])`, "g");
/** final "a" of a word of four letters or more ("vrindavana" / "vrindavan", "rama" / "ram") */
const FINAL_A = /([a-z]{2}[^aeiou ])a(?= |$)/g;

/** Diacritics folded, everything that is not a letter or a digit as one space. */
export const plainKey = (s: string): string => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
/** The plain key brought to the common English way of typing a Sanskrit name (see the head of this file). */
export function spellKey(plain: string): string {
  return plain
    .replace(/sh/g, "s").replace(/ch/g, "c").replace(/w/g, "v")
    .replace(/ee/g, "i").replace(/oo/g, "u").replace(/aa/g, "a")
    .replace(RI_INSIDE, "$1r").replace(RI_START, "$1r")
    .replace(FINAL_A, "$1");
}
/** Titles and articles that do not tell one name from another ("Lord Śiva" is the entry for "Śiva"). */
const TITLES = new Set(["the", "sri", "srila", "srimati", "lord", "mahaprabhu", "maharaja", "maharaj", "thakura", "thakur", "gosvami", "goswami"].map((w) => spellKey(w)));
/** A spelling key without titles; a name made of titles only keeps its key. */
function bareKey(key: string): string {
  const kept = key.split(" ").filter((w) => !TITLES.has(w));
  return kept.length ? kept.join(" ") : key;
}

export interface Prepared {
  r: ConceptSearchRow;
  /** the name as written: plain key and spelling key */ p: string; k: string;
  /** every form the entry's own name takes — the whole label, the label without a bracketed gloss ("Ātmā (self)" -> "Ātmā")
      and the gloss itself ("Spiritual master (guru)" -> "guru"): plain keys and spelling keys; `bare` are the spelling
      keys of the first two without titles ("Lord Śiva" -> "siv") */
  ps: string[]; ks: string[]; bare: string[];
  /** other names of the entry, when the digest lists them: the name as written, its plain key and its spelling key */
  alt: { name: string; p: string; k: string }[];
}
/** The other names of a row (aliases and Sanskrit labels) when the digest carries them as a fifth field — an array of
    names, or one string with the names separated by "|". Absent in a digest written before the field existed. */
export function altNames(r: readonly unknown[]): string[] {
  const x = r[4];
  const list = Array.isArray(x) ? x : typeof x === "string" ? x.split("|") : [];
  return list.filter((s): s is string => typeof s === "string" && s.trim().length > 0).map((s) => s.trim());
}
const GLOSS = /^([^()]+?)\s*\(([^()]+)\)\s*$/;
/** Rows ready for searching, most mentioned first. Computed once per list. */
export function prepare(rows: ConceptSearchRow[]): Prepared[] {
  return [...rows].sort((a, b) => b[3] - a[3]).map((r) => {
    const p = plainKey(r[1]), k = spellKey(p);
    const ps = [p], ks = [k], bare = [bareKey(k)];
    const g = GLOSS.exec(r[1]);
    if (g) {
      const base = plainKey(g[1]), gloss = plainKey(g[2]);
      if (base) { ps.push(base); ks.push(spellKey(base)); bare.push(bareKey(spellKey(base))); }
      if (gloss) { ps.push(gloss); ks.push(spellKey(gloss)); }
    }
    const alt = altNames(r).map((name) => { const ap = plainKey(hasDevanagari(name) ? devanagariToIast(name) : name); return { name, p: ap, k: spellKey(ap) }; }).filter((a) => a.p && !ps.includes(a.p));
    return { r, p, k, ps, ks, bare, alt };
  });
}

export interface Hit {
  r: ConceptSearchRow;
  /** the other name through which the entry was found (shown as "also called …"), when it was not found by its own name */
  via?: string;
  /** set when several matching entries carry this very name: how many there are, and whether this is the most mentioned */
  twin?: { of: number; first: boolean };
}
export interface Found {
  hits: Hit[];
  /** true when nothing matched and `hits` are the nearest names instead ("Did you mean …") */
  guess: boolean;
}
/** How many entries of one and the same name a list shows (the extraction recorded "Lord Śiva" under nine entries: the
    three most mentioned are listed, and the first says how many there are; the concept page lists the others). */
export const SAME_NAME_CAP = 3;
/** How many entries of the name that was typed open the list before everything else is ranked by mentions. */
const SAME_HEAD = 5;

/** Where `needle` stands in `hay`: 3 at its start, 2 at the start of a later word, 1 inside a word, 0 not at all. */
function where(hay: string, needle: string): number {
  const at = hay.indexOf(needle);
  if (at < 0) return 0;
  if (at === 0) return 3;
  if (hay[at - 1] === " ") return 2;
  return hay.indexOf(` ${needle}`) >= 0 ? 2 : 1;
}
/** weight of a match by where it stands: inside a word counts little ("rama" inside "Paramātmā") */
const BONUS = [0, 0.1, 2, 4];

/** The entries that match `query`, best first (see the ranking at the head of this file). */
export function searchConcepts(list: Prepared[], query: string, limit = 10): Found {
  const q = query.trim();
  const qp = plainKey(hasDevanagari(q) ? devanagariToIast(q) : q);
  if (!qp) return { hits: [], guess: false };
  const qk = spellKey(qp), qb = bareKey(qk);
  const same: Hit[] = [], known: Hit[] = [];
  const rest: { h: Hit; s: number }[] = [];
  for (const x of list) {                                   // most mentioned first, so `same` and `known` come out in that order
    if (x.ps.includes(qp) || x.ks.includes(qk) || x.bare.includes(qb)) { same.push({ r: x.r }); continue; }
    // found by the spelling key only: half the bonus of a match in the name as it is written
    const own = Math.max(BONUS[where(x.p, qp)], BONUS[where(x.k, qk)] * 0.5);
    let via: string | undefined, viaExact = false, other = 0;
    for (const a of x.alt) {
      if (a.p === qp || a.k === qk) { via = a.name; viaExact = true; break; }
      const w = Math.max(BONUS[where(a.p, qp)], BONUS[where(a.k, qk)] * 0.5);
      if (w > other) { other = w; via = a.name; }
    }
    // "also called …" is said only where the entry's own name does not show why it is listed
    if (viaExact) { known.push(own > 0 ? { r: x.r } : { r: x.r, via }); continue; }
    if (own <= 0 && other <= 0) continue;
    // found by another name of the entry: half again, so that an entry found by its own name stands above it
    const byOwn = x.r[3] * own, byOther = x.r[3] * other * 0.5;
    rest.push({ h: own > 0 ? { r: x.r } : { r: x.r, via }, s: Math.max(byOwn, byOther) });
  }
  if (!same.length && !known.length && !rest.length) return { hits: qp.length >= 4 ? nearest(list, qk, 3) : [], guess: true };
  // entries that carry the very same name: the most mentioned ones are listed and told apart for the reader
  const names = new Map<string, number>();
  for (const h of same) { const n = fold(h.r[1]); names.set(n, (names.get(n) ?? 0) + 1); }
  for (const h of known) { const n = fold(h.r[1]); names.set(n, (names.get(n) ?? 0) + 1); }
  for (const x of rest) { const n = fold(x.h.r[1]); names.set(n, (names.get(n) ?? 0) + 1); }
  const shown = new Map<string, number>();
  const keep = (h: Hit): Hit | null => {
    const n = fold(h.r[1]), of = names.get(n) ?? 1, at = shown.get(n) ?? 0;
    if (at >= SAME_NAME_CAP) return null;
    shown.set(n, at + 1);
    return of > 1 ? { ...h, twin: { of, first: at === 0 } } : h;
  };
  // the head of the list: the entries of that name, most mentioned first. A name the extraction recorded under many
  // small entries must not fill the whole list ("krsna": twelve entries named Kṛṣṇa, five named Lord Kṛṣṇa …), so the
  // head holds SAME_HEAD of them and the others take their place among the rest, by mentions, with the highest bonus.
  const head: Hit[] = [];
  for (const h of same) {
    if (head.length < SAME_HEAD) { const k = keep(h); if (k) head.push(k); }
    else rest.push({ h, s: h.r[3] * 8 });
  }
  rest.sort((a, b) => b.s - a.s || a.h.r[1].length - b.h.r[1].length);
  const hits: Hit[] = head;
  for (const h of [...known, ...rest.map((x) => x.h)]) {
    if (hits.length >= limit) break;
    const k = keep(h); if (k) hits.push(k);
  }
  return { hits: hits.slice(0, limit), guess: false };
}

/* ------------------------------------------------------------------ nearest names, when nothing matches */
/** Edit distance (insert, delete, replace, swap of neighbours), given up as soon as it must exceed `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v; if (v < low) low = v;
    }
    if (low > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}
/** The entries whose name (or one word of it) is nearest to what was typed: at most one slip in four letters. */
function nearest(list: Prepared[], qk: string, limit: number): Hit[] {
  const max = Math.max(1, Math.min(3, Math.floor(qk.length / 4)));
  const out: { r: ConceptSearchRow; d: number }[] = [];
  const seen = new Set<string>();
  for (const x of list) {
    let d = Math.min(...x.bare.map((b) => distance(qk, b, max)));
    if (d > max && x.k.includes(" ")) for (const w of x.k.split(" ")) { if (w.length >= 4) d = Math.min(d, distance(qk, w, max) + 0.5); }
    if (d > max + 0.5) continue;
    const name = fold(x.r[1]);
    if (seen.has(name)) continue;                           // a name once, with its most mentioned entry
    seen.add(name);
    out.push({ r: x.r, d });
  }
  return out.sort((a, b) => a.d - b.d || b.r[3] - a.r[3]).slice(0, limit).map((x) => ({ r: x.r }));
}
