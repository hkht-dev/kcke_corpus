/**
 * The English stemmer Pagefind applies to every word searched: Snowball "english" (the Porter2 algorithm) as revised
 * in Snowball 3.0, the version the Pagefind 1.6 search carries (it reads "evening" and "university" as whole stems,
 * which the older version cut to "even" and "univers"). Pagefind turns a word into its stem ("devotional" → "devot")
 * and finds every word of the index that begins with the stem (devoted, devotee, devotion…), but only in the index
 * chunks it has loaded, so features/search/pagefind.ts loads every chunk the stem's words lie in before a search
 * (review findings A4a-37, A11-10). Checked word for word against Snowball 3.0.1 on 93,369 words of the corpus. If
 * Pagefind is upgraded, compare the two again.
 */
const VOWELS = "aeiouy";
const isV = (c: string | undefined): boolean => c !== undefined && VOWELS.includes(c);
const isNonV = (c: string | undefined): boolean => c !== undefined && !VOWELS.includes(c);
const hasVowel = (s: string): boolean => /[aeiouy]/.test(s);

/** words the rules do not apply to, and what they become */
const WHOLE: Record<string, string> = {
  skies: "sky", idly: "idl", gently: "gentl", ugly: "ugli", early: "earli", only: "onli", singly: "singl",
  sky: "sky", news: "news", howe: "howe", atlas: "atlas", cosmos: "cosmos", bias: "bias", andes: "andes",
};
/** beginnings that are a word's first region whole */
const PREFIXES = ["arsen", "commun", "emerg", "gener", "later", "organ", "past", "univers"];

const STEP1A = ["sses", "ied", "ies", "s", "us", "ss"];
const STEP1B = ["eed", "eedly", "ed", "edly", "ing", "ingly"];
/** "-ing" words kept whole ("evening", not "even") */
const ING_KEPT = ["even", "cann", "inn", "earr", "herr", "out"];
const STEP2: Record<string, string> = {
  tional: "tion", enci: "ence", anci: "ance", abli: "able", entli: "ent", izer: "ize", ization: "ize",
  ational: "ate", ation: "ate", ator: "ate", alism: "al", aliti: "al", alli: "al", fulness: "ful", ousli: "ous",
  ousness: "ous", iveness: "ive", iviti: "ive", biliti: "ble", bli: "ble", ogi: "og", ogist: "og", fulli: "ful",
  lessli: "less", li: "",
};
const STEP2_ENDS = Object.keys(STEP2);
const STEP3: Record<string, string> = {
  tional: "tion", ational: "ate", alize: "al", icate: "ic", iciti: "ic", ical: "ic", ful: "", ness: "", ative: "",
};
const STEP3_ENDS = Object.keys(STEP3);
const STEP4 = ["al", "ance", "ence", "er", "ic", "able", "ible", "ant", "ement", "ment", "ent", "ism", "ate", "iti",
  "ous", "ive", "ize", "ion"];

/** the longest ending in `list` that `s` has ("" when none) */
function ending(s: string, list: readonly string[]): string {
  let best = "";
  for (const x of list) if (x.length > best.length && s.endsWith(x)) best = x;
  return best;
}

/** s[0, n) ends in a short syllable: consonant, vowel, consonant (not w, x or Y); vowel, consonant at the start; "past" */
function shortAt(s: string, n: number): boolean {
  const a = s[n - 1], b = s[n - 2];
  if (isNonV(a) && isV(b) && ((a !== "w" && a !== "x" && a !== "Y" && isNonV(s[n - 3])) || n === 2)) return true;
  return s.slice(0, n).endsWith("past");
}

/** the position after the first consonant that follows a vowel, from `from` on (-1 when none) */
function regionAfter(s: string, from: number): number {
  let i = from;
  while (i < s.length && !isV(s[i])) i++;
  while (i < s.length && isV(s[i])) i++;
  return i < s.length ? i + 1 : -1;
}

/** the stem of one word (lower case, as Pagefind reads it) */
export function stemEnglish(word: string): string {
  if (Object.hasOwn(WHOLE, word)) return WHOLE[word] ?? word;
  if (word.length < 3) return word;
  // a y that is a consonant (at the start, or after a vowel) is written Y while the rules run
  const chars = [...(word.startsWith("'") ? word.slice(1) : word)];
  for (let i = 0; i < chars.length; i++) if (chars[i] === "y" && (i === 0 || isV(chars[i - 1]))) chars[i] = "Y";
  let s = chars.join("");

  let p1 = s.length, p2 = s.length;
  const prefix = PREFIXES.find((x) => s.startsWith(x));
  const r1 = prefix ? prefix.length : regionAfter(s, 0);
  if (r1 >= 0) { p1 = r1; const r2 = regionAfter(s, r1); if (r2 >= 0) p2 = r2; }

  // step 1a: possessives and plurals
  const apo = ending(s, ["'s'", "'s", "'"]);
  if (apo) s = s.slice(0, -apo.length);
  const a = ending(s, STEP1A);
  if (a === "sses") s = s.slice(0, -2);
  else if (a === "ied" || a === "ies") { const k = s.length - 3; s = s.slice(0, k) + (k >= 2 ? "i" : "ie"); }
  else if (a === "s" && hasVowel(s.slice(0, -2))) s = s.slice(0, -1);

  // step 1b: -eed, -ed, -ing
  const b = ending(s, STEP1B);
  const before = s.slice(0, s.length - b.length);
  if (b === "eed" || b === "eedly") {
    if (!["succ", "proc", "exc"].includes(before) && before.length >= p1) s = `${before}ee`;
  } else if (b === "ing" && /^[^aeiouy]y$/.test(before)) {
    s = `${before[0]}ie`;                                          // dying → die
  } else if (b && !(b === "ing" && ING_KEPT.includes(before)) && hasVowel(before)) {
    s = before;
    if (/(?:at|bl|iz)$/.test(s)) s += "e";
    else if (/(?:bb|dd|ff|gg|mm|nn|pp|rr|tt)$/.test(s)) { if (!/^[aeo]..$/.test(s)) s = s.slice(0, -1); }  // add stays
    else if (s.length === p1 && shortAt(s, s.length)) s += "e";
  }
  // step 1c: a final y after a consonant (not the first letter) becomes i
  if (/[yY]$/.test(s) && s.length > 2 && isNonV(s[s.length - 2])) s = `${s.slice(0, -1)}i`;

  // step 2
  const x2 = ending(s, STEP2_ENDS);
  if (x2 && s.length - x2.length >= p1) {
    const k = s.length - x2.length, prev = s[k - 1] ?? "";
    if (x2 === "ogi") { if (prev === "l") s = `${s.slice(0, k)}og`; }
    else if (x2 === "li") { if (prev && "cdeghkmnrt".includes(prev)) s = s.slice(0, k); }
    else s = s.slice(0, k) + STEP2[x2];
  }
  // step 3
  const x3 = ending(s, STEP3_ENDS);
  if (x3) {
    const k = s.length - x3.length;
    if (k >= p1 && (x3 !== "ative" || k >= p2)) s = s.slice(0, k) + STEP3[x3];
  }
  // step 4
  const x4 = ending(s, STEP4);
  if (x4) {
    const k = s.length - x4.length;
    if (k >= p2 && (x4 !== "ion" || s[k - 1] === "s" || s[k - 1] === "t")) s = s.slice(0, k);
  }
  // step 5: a final e, or the second l of -ll
  const k = s.length - 1;
  if (s.endsWith("e")) { if (k >= p2 || (k >= p1 && !shortAt(s, k))) s = s.slice(0, k); }
  else if (s.endsWith("l")) { if (k >= p2 && s[k - 1] === "l") s = s.slice(0, k); }
  return s.replaceAll("Y", "y");
}
