/**
 * Devanagari → IAST, small and dependency-free, for search queries: typing धर्मक्षेत्रे searches for dharmakṣetre.
 * Follows the corpus's conventions: anusvāra is ṁ (the class nasal ṅ ñ ṇ n m when a stop follows inside the word),
 * visarga ḥ, avagraha written as a separate apostrophe ("dehino 'smin").
 */
const VOWELS: Record<string, string> = {
  अ: "a", आ: "ā", इ: "i", ई: "ī", उ: "u", ऊ: "ū", ऋ: "ṛ", ॠ: "ṝ", ऌ: "ḷ", ॡ: "ḹ", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऍ: "e", ऑ: "o",
};
const MATRAS: Record<string, string> = {
  "ा": "ā", "ि": "i", "ी": "ī", "ु": "u", "ू": "ū", "ृ": "ṛ", "ॄ": "ṝ", "ॢ": "ḷ", "ॣ": "ḹ", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॅ": "e", "ॉ": "o",
};
const CONSONANTS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "ṅ", च: "c", छ: "ch", ज: "j", झ: "jh", ञ: "ñ", ट: "ṭ", ठ: "ṭh", ड: "ḍ", ढ: "ḍh", ण: "ṇ",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v",
  श: "ś", ष: "ṣ", स: "s", ह: "h", ळ: "ḷ",
};
/** the nasal an anusvāra stands for before each class of stop */
const CLASS_NASAL: Record<string, string> = {
  क: "ṅ", ख: "ṅ", ग: "ṅ", घ: "ṅ", च: "ñ", छ: "ñ", ज: "ñ", झ: "ñ", ट: "ṇ", ठ: "ṇ", ड: "ṇ", ढ: "ṇ",
  त: "n", थ: "n", द: "n", ध: "n", न: "n", प: "m", फ: "m", ब: "m", भ: "m", म: "m",
};
const VIRAMA = "्", ANUSVARA = "ं", CANDRABINDU = "ँ", VISARGA = "ः", NUKTA = "़", AVAGRAHA = "ऽ";
const DIGIT_ZERO = 0x0966;

export const hasDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);

/** Transliterate every Devanagari run of `text`; other characters pass through unchanged. */
export function devanagariToIast(text: string): string {
  // NFC splits the precomposed nukta letters (क़ ज़ फ़ …) into letter + nukta; the nukta is then dropped
  const s = text.normalize("NFC").replace(new RegExp(NUKTA, "g"), "");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], next = s[i + 1];
    if (CONSONANTS[ch]) {
      out += CONSONANTS[ch];
      if (next === VIRAMA) i++;                             // halant: no inherent vowel
      else if (next && MATRAS[next]) { out += MATRAS[next]; i++; }
      else out += "a";
    } else if (VOWELS[ch]) out += VOWELS[ch];
    else if (MATRAS[ch]) out += MATRAS[ch];                  // stray vowel sign
    else if (ch === ANUSVARA || ch === CANDRABINDU) out += (next && CLASS_NASAL[next]) || "ṁ";
    else if (ch === VISARGA) out += "ḥ";
    else if (ch === AVAGRAHA) out += " '";
    else if (ch === "ॐ") out += "oṁ";
    else if (ch === "।" || ch === "॥") out += " ";
    else if (ch === VIRAMA || ch === "‌" || ch === "‍") continue;
    else {
      const c = ch.charCodeAt(0);
      out += c >= DIGIT_ZERO && c <= DIGIT_ZERO + 9 ? String(c - DIGIT_ZERO) : ch;
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

export interface QueryPlan {
  /** what to search first */
  primary: string;
  /** what to try when the first search finds nothing (the query as typed, in its own script) */
  fallback: string | null;
  /** true when `primary` is a transliteration of what was typed */
  transliterated: boolean;
}
/** A query typed in Devanagari is searched as IAST first; the original script is the second attempt. */
export function planQuery(q: string): QueryPlan {
  const typed = q.trim();
  if (!hasDevanagari(typed)) return { primary: typed, fallback: null, transliterated: false };
  const iast = devanagariToIast(typed);
  return iast && iast !== typed ? { primary: iast, fallback: typed, transliterated: true } : { primary: typed, fallback: null, transliterated: false };
}
