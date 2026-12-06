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

/* ------------------------------------------------------------------ everyday spellings */
/**
 * Names and words of Sanskrit as they are commonly written in English, and as the texts spell them once diacritics
 * are set aside (Kṛṣṇa → krsna). The texts use the scholarly spelling almost everywhere; "Krishna", "Chaitanya" or
 * "Vrindavan" are found mostly in letters, where the spelling is the writer's (review finding A4a-07: "Krishna"
 * 3,711 results against 29,330 for "krsna"). The search goes both ways: an everyday spelling is searched together
 * with the texts' one, and the texts' spelling together with its most common everyday one, so that "Krishna", "krsna"
 * and "kṛṣṇa" find the same texts. Only whole words are looked up; a shorter form finds the longer ones by itself
 * ("vrndavan" finds vṛndāvana).
 */
const LISTS: Record<string, string> = {
  krsna: "krishna krisna krishn krshna", krsnas: "krishnas", krsnaloka: "krishnaloka", krsnadasa: "krishnadas krishnadasa", radhakrsna: "radhakrishna",
  caitanya: "chaitanya chaitanyas", caritamrta: "charitamrita charitamrta", caitanyacaritamrta: "chaitanyacharitamrita", mahaprabhu: "mahaprabhu",
  vrndavana: "vrindavan vrindavana vrindaban vrindabana brindavan brindaban brindavana", vraja: "braj brij vraj", navadvipa: "navadwip navadvip nabadwip",
  dvaraka: "dwarka dwaraka dvarka", kuruksetra: "kurukshetra", jagannatha: "jagannath jagnnath", prabhupada: "prabhupad prabhupadji",
  sri: "shri shree", srila: "shrila", srimad: "shrimad", srimati: "shrimati", bhagavata: "bhagwat bhagvat", bhagavatam: "bhagwatam bhagvatam",
  bhagavad: "bhagvad bhagwad", bhagavan: "bhagwan bhagvan", gita: "geeta", siva: "shiva shiv", visnu: "vishnu", vaisnava: "vaishnava vaishnav vaisnav",
  vaisnavas: "vaishnavas", narayana: "narayan", nrsimha: "nrisimha nrisingha narsingh narasingha", prahlada: "prahlad", dhruva: "dhruv", prthu: "prithu",
  hrsikesa: "hrishikesh hrishikesha", rsi: "rishi", rsis: "rishis", maharsi: "maharishi", upanisad: "upanishad", upanisads: "upanishads",
  isopanisad: "ishopanishad isopanishad", sastra: "shastra", sastras: "shastras", sloka: "shloka", slokas: "shlokas", asrama: "ashram ashrama",
  asramas: "ashrams ashramas", varnasrama: "varnashram varnashrama", grhastha: "grihastha grihasta", grhasthas: "grihasthas", brahmacari: "brahmachari",
  brahmacaris: "brahmacharis", brahmacarya: "brahmacharya", sannyasa: "sanyas sannyas sanyasa", sannyasi: "sanyasi", acarya: "acharya", acaryas: "acharyas",
  ksatriya: "kshatriya", ksatriyas: "kshatriyas", vaisya: "vaishya", sudra: "shudra", sudras: "shudras", kirtana: "kirtan", sankirtana: "sankirtan",
  harinama: "harinam", prasada: "prasad", svami: "swami", svamis: "swamis", isvara: "ishwar ishvara iswara", sakti: "shakti", sankara: "shankar shankara",
  sankaracarya: "shankaracharya", canakya: "chanakya", candra: "chandra", laksmi: "lakshmi laxmi", laksmana: "lakshman lakshmana", dhrtarastra: "dhritarashtra",
  yudhisthira: "yudhishthir yudhishthira yudhistir", bhisma: "bhishma", moksa: "moksha", amrta: "amrita", smrti: "smriti", sruti: "shruti", prakrti: "prakriti",
  krpa: "kripa", ramayana: "ramayan", mahabharata: "mahabharat", nityananda: "nityanand", gauranga: "gaurang", haridasa: "haridas", kesava: "keshava keshav",
};
/** everyday spelling → the texts' spelling */
const EVERYDAY: Record<string, string> = Object.fromEntries(Object.entries(LISTS).flatMap(([corpus, everyday]) => everyday.split(" ").filter((e) => e !== corpus).map((e) => [e, corpus])));
/**
 * The texts' spelling → the everyday spelling searched with it, only where that spelling adds at least ten records of
 * its own (measured on the bundle of 6 Dec 2026, en_ab3686bc61: "krishna" adds 2,887 records to "krsna", "vrindaban"
 * 1,416 to "vrndavana", "swami" 7,070 to "svami"; "geeta", "shastra" or "shloka" add fewer than ten and are not
 * searched). A shortened form that would also find other words ("shiv" finds Shivaji, "vraj" Vrajendra) is not used.
 */
const COMMON: Record<string, string> = {
  krsna: "krishna", krsnas: "krishnas", radhakrsna: "radhakrishna", caitanya: "chaitanya", caritamrta: "charitamrita",
  caitanyacaritamrta: "chaitanyacharitamrita", vrndavana: "vrindaban", vraja: "braj", navadvipa: "nabadwip", dvaraka: "dwarka",
  kuruksetra: "kurukshetra", jagannatha: "jagannath", prabhupada: "prabhupad", sri: "shri", srila: "shrila", srimad: "shrimad",
  bhagavata: "bhagwat", bhagavatam: "bhagwatam", bhagavad: "bhagwad", bhagavan: "bhagvan", siva: "shiva", visnu: "vishnu",
  vaisnava: "vaishnava", vaisnavas: "vaishnavas", narayana: "narayan", rsi: "rishi", rsis: "rishis", maharsi: "maharishi",
  upanisad: "upanishad", upanisads: "upanishads", asrama: "ashram", asramas: "ashrams", brahmacari: "brahmachari",
  brahmacaris: "brahmacharis", sannyasa: "sanyas", sannyasi: "sanyasi", acarya: "acharya", acaryas: "acharyas", kirtana: "kirtan",
  sankirtana: "sankirtan", harinama: "harinam", prasada: "prasad", svami: "swami", svamis: "swamis", sakti: "shakti",
  sankara: "shankar", candra: "chandra", laksmi: "lakshmi", krpa: "kripa", ramayana: "ramayan", gauranga: "gaurang", haridasa: "haridas",
};
/** Lower case, diacritics off, punctuation out: how a word is looked up in the table above. */
const plainWord = (w: string) => w.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’']s$/, "s").replace(/[^a-z0-9]/g, "");
function respell(text: string, map: Record<string, string>): string | null {
  if (/^\s*".+"\s*$/.test(text) || hasDevanagari(text)) return null;
  let changed = false;
  const out = text.trim().split(/\s+/).map((w) => {
    const parts = w.split(/-/);
    const mapped = parts.map((p) => { const k = plainWord(p); const c = map[k]; if (c) { changed = true; return c; } return p; });
    return mapped.join("-");
  });
  return changed ? out.join(" ") : null;
}
/** The query again with the texts' spelling of every everyday name in it ("Krishna consciousness" → "krsna consciousness"); null when there is none. */
export function spellingsOf(text: string): string | null {
  return respell(text, EVERYDAY);
}
/**
 * The other way: the query with the everyday spelling of every name the texts spell their own way ("kṛṣṇa" →
 * "krishna"), so that the letters and talks that write it so are found as well; null when there is none.
 */
export function everydayOf(text: string): string | null {
  return respell(text, COMMON);
}
/**
 * A forgiving key for comparing a typed word with a head-word of the dictionary or the śloka index (review idea
 * A1b-19): Devanagari read as IAST, diacritics off, and the common English ways of writing Sanskrit sounds made one —
 * sh/ṣ/ś → s, ch → c (chh → ch), w → v, ee → i, oo → u, a ṛ written "ri" → r, a final a dropped. Use it on BOTH sides:
 * looseKey("Krishna") === looseKey("kṛṣṇa") === "krsn".
 */
export function looseKey(s: string): string {
  let t = (hasDevanagari(s) ? devanagariToIast(s) : s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z\s]/g, "");
  t = t.split(/\s+/).map((w) => EVERYDAY[w] ?? w).join(" ");
  t = t.replace(/chh/g, "\u0001").replace(/ch/g, "c").replace(/\u0001/g, "ch").replace(/sh/g, "s").replace(/w/g, "v").replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/(^|\s|[^aeiou\s])ri(?=[^aeiouy\s])/g, "$1r");
  return t.split(/\s+/).map((w) => (w.length > 3 ? w.replace(/a$/, "") : w)).join(" ").trim();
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
