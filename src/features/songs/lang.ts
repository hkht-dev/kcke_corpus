/* The language of a lyric, for screen readers (WCAG 3.1.2 Language of Parts; audit A9b-19). The song files name no
   language, so it is told from the words — a guess, and said to be one: what matters is that a screen reader reads
   Bengali and Sanskrit lines with rules nearer to theirs than English ones.

   · Bengali or Devanagari script: "bn" / "hi" (as the talks do, src/features/lectures/Transcript.tsx, passageLang).
   · Transliteration: words that only Bengali uses ("āmi", "tumi", "kori", "hoilo", "kabe" …, Bengali spellings such as
     "gobinda", "nitāi", a "w", a genitive in "-era") make it "bn-Latn"; words
     only Hindi or Braj uses ("mero", "hai", "kaise" …) "hi-Latn"; else, as for any verse in transliteration, "sa-Latn".
     A word both languages share ("nā", "ke", "yadi", "mama") counts for neither. */

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = (s: string) => fold(s).split(/[^a-z]+/).filter(Boolean);

/** Bengali: pronouns, particles and verb forms that are not Sanskrit words (folded: no diacritics). */
const BN = new Set(("ami amar amara amare amra amay amai tumi tomar tomara tomare tomay tomake amake tar tare tahe tahar tanra tanhar "
  + "kori koro kore koriya kariya karila korilo korila koilo koila karibe koribo koribe karite korite "
  + "haila hoilo hoila hoiya haiya hoya hoy hoibe haibe habe hobe hoite haite hoile haile "
  + "kabe kothay kotha ebe ebar ebara ekhon nai nahe mora more mor mui dekhi dekhiya dekhilo dekhila "
  + "boli bole bhai bhaire keno kibe kiba tabe tobe jabe yabe jodi ei sei yei jei oi yara yahe jahe "
  + "pailo paila paibe paiya diya laiya loiya ache achhe chhe chilo chila gelo gela elo ela rahilo rahila thako "
  + "hena emon eman jemon temon kemone kemane kothai ara "
  // Bengali (and Brajabuli) spellings of names and words that Sanskrit spells otherwise
  + "gobinda nitai gora jadi cao nece tuya tunhu tuhu hama").split(" "));
/** Hindi and Braj: words that are neither Bengali nor Sanskrit. */
const HI = new Set(("mero meri mera mere tero teri tera tere hai hain hun kaise jaise aise vaise kyon kyo nahin "
  + "mohe mohi tohe tohi hamare hamaro tumhare tumharo aur jo main mujhe tujhe diyo kiyo liyo gayo bhayo ayo saiyan "
  + "ne").split(" "));

export type LyricLang = "bn" | "hi" | "bn-Latn" | "hi-Latn" | "sa-Latn";

/** The language of these lyric lines, or undefined when they hold too little to tell (a line or two of a few words). */
export function lyricLang(lines: string[]): LyricLang | undefined {
  const text = lines.join("\n");
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (!letters) return undefined;
  if ((text.match(/[ঀ-৿]/g)?.length ?? 0) * 2 > letters) return "bn";
  if ((text.match(/[ऀ-ॿ]/g)?.length ?? 0) * 2 > letters) return "hi";
  const w = words(text);
  if (w.length < 4) return undefined;
  let bn = 0, hi = 0;
  // a "w" is never in Sanskrit transliteration and the Bengali genitive ends in "-era" (gadādharera, kṛṣṇera)
  for (const x of w) { if (BN.has(x) || x.includes("w") || (x.length >= 6 && x.endsWith("era"))) bn++; else if (HI.has(x)) hi++; }
  if (bn >= 2 && bn >= hi) return "bn-Latn";
  if (hi >= 2) return "hi-Latn";
  return "sa-Latn";
}

/** The language of a song's own lyric, all its stanzas together (a short stanza alone holds too little to tell). */
export const songLang = (stanzas: { lyric: { kind: string; parts: string[] }[] }[]): LyricLang | undefined =>
  lyricLang(stanzas.flatMap((s) => s.lyric.filter((l) => l.kind === "line" || l.kind === "refrain").flatMap((l) => l.parts)));
