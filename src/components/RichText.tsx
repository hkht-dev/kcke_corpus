import { Fragment, type ReactNode, type SyntheticEvent } from "react";
import { fold, hasWiki, readLinks, unwiki, wikiTarget } from "@/lib/refs";
import { useUi } from "@/lib/store";
import { cn } from "@/lib/cn";

/** A clickable scripture reference: opens the verse in the global side drawer (keeps the reader's place).
 *  A span with the button role, not a <button>: a button is always laid out as one unbreakable box, so a long reference
 *  ("Śrīmad-Bhāgavatam (10.47.66-67)") jumped whole to the next line and left "(" alone at the end of the line before. */
export function VerseRef({ id, children, className }: { id: string; children?: ReactNode; className?: string }) {
  const open = useUi((s) => s.openVerse);
  const go = (e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); open(id); };
  return (
    <span role="button" tabIndex={0} data-verse={id} onClick={go} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") go(e); }}
      className={cn("cursor-pointer rounded px-0.5 text-accent underline decoration-accent/40 decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-accent", className)}>
      {children}
    </span>
  );
}

/* Scripture citations in running text — a superset of the shared CITE_RE (src/lib/refs.ts) for corpus prose. It also
   finds titles that begin with a non-ASCII letter ("Śrīmad-Bhāgavatam 1.2.6": `\b` never matches before "Ś"), the
   bracketed form "Śrīmad-Bhāgavatam (3.33.7)" / "Caitanya-caritāmṛta (Antya-līlā 4.174)", and an italic or bold title
   ("*Bhagavad-gītā* 2.30", "*Śrīmad-Bhāgavatam* (1.8.35)"), so the scan runs before the emphasis split. About 1,100 more
   references in purports and prose books open in the drawer. Best effort: the drawer handles a guessed id that does not
   exist. No lookbehind (older Safari cannot parse it): group 1 is the character before the title, kept as plain text; it is
   never "*", so an emphasised run that is a whole citation ("*Bg 4.3*") is taken as emphasis and linked inside it.
   Also (finding A1a-11): the Gītā named alone ("Gītā (18.66)", "*Śrī Gītā* (4.34)"); Śrī Īśopaniṣad ("[Īśo mantra 1]",
   "(Īśopaniṣad 7)", "(*Śrī Īśopaniṣad*, Mantra 4)", "*Īśopaniṣad, mantra* 11"); The Nectar of Instruction by its name
   Upadeśāmṛta ("Upadeśāmṛta (9)", "(Upadeśāmṛta 3)"); the book written without its hyphen ("Caitanya caritāmṛta (Ādi
   5.142)"); and a līlā of Caitanya-caritāmṛta named without the book ("Madhya-līlā 8.227", "Ādi-līlā (10.149)") — but
   not where the words just before name another life of Lord Caitanya divided the same way ("Caitanya-bhāgavata,
   Antya-līlā 5.318-94", in Cc. Ādi 10.53): that reference stays text. A division without "-līlā" and without the book
   is not linked ("the Mahābhārata (Ādi 85.34)" is the Mahābhārata's Ādi-parva), nor is a bare number ("(1.2.6)"): it
   names no book, and in a purport it often belongs to the work named just before it. */
const T_BG = String.raw`Bhagavad-g[īi]t[āa]|Bg\.?|BG|(?:Śrī\s+)?G[īi]t[āa]`;
const T_SB = String.raw`Śrīmad-Bhāgavatam|Srimad-Bhagavatam|Bh[āa]gavatam|Bh[āa]g\.?|SB`;
const T_CC = String.raw`(?:Śrī\s+)?Caitanya[-\s]carit[āa]mṛta|Cc\.?|CC`;
const T_ISO = String.raw`(?:(?:Śrī|Sri)\s+)?(?:Īśopaniṣad|Isopanisad|Īśo)`;
const T_NOI = String.raw`Upade[śs][āa]m[ṛr]ta|(?:The\s+)?Nectar of Instruction`;
const LILA = String.raw`(Ādi|Adi|Madhya|Antya)`;
const OPEN = String.raw`,?\s*(\(\s*)?`; // an optional comma, then an optional opening bracket
const ONE = String.raw`(\d{1,2})(?!\.?\d)`; // a text or mantra of a one-chapter book: "9", never "1.2" or "123"
const MANTRA = String.raw`(?:,?\s+[Mm]antra)?`;
// groups: 1 the character before · 2 stars · Bg 3 ( 4 5 · SB 6 ( 7 8 9 · Cc 10 ( 11 līlā 12 13 · Īśo 14 · NoI 15 ( 16 ·
// a līlā alone 17 līlā 18 "-līlā" 19 ( 20 21
const CITE = String.raw`(^|[^\p{L}\p{N}_*])(\*{0,2})(?:(?:${T_BG})\2${OPEN}(\d{1,2})\.(\d{1,2})|(?:${T_SB})\2${OPEN}(\d{1,2})\.(\d{1,2})\.(\d{1,3})|(?:${T_CC})\2${OPEN}${LILA}(?:-l[īi]l[āa])?\s*(\d{1,2})\.(\d{1,3})|(?:${T_ISO})${MANTRA}\2${MANTRA}\s+${ONE}|(?:${T_NOI})\2${OPEN}${ONE}|${LILA}(-l[īi]l[āa])\2${OPEN}(\d{1,2})\.(\d{1,3}))`;
const CITE_ONLY = new RegExp(CITE, "gu");
const TOKENS = new RegExp(String.raw`${CITE}|(\*\*[^*]+\*\*|\*[^*\n]+\*)`, "gu"); // group 22: **bold** or *italic*
const EM = 22;
/** What closes a bracketed citation: ")" or "-20)", ", 21)", " and 10.15.14)". */
const CLOSE = /^(?:\s*(?:[-–,]|and)\s*\d{1,3}(?:\.\d{1,3}){0,2})*\s*\)/;
const pad = (s: string, n: number) => String(parseInt(s, 10)).padStart(n, "0");
/** Another life of Lord Caitanya with the same three divisions, named in the words before a līlā reference. */
const OTHER_LIFE = /Caitanya-(?:bh[āa]gavata|ma[ṅn]gala)[^.!?;]*$/;
/** File stems: BG_{chapter}_{verse:02}, SB_{canto}_{chapter:02}_{verse:03}, CC_{LILA}_{chapter:02}_{verse:03}, ISO_{mantra:02},
 *  NOI_{text:02}; null for a līlā named alone that is not linked (see above) — `s` is the text the match was found in. */
function citeId(m: RegExpMatchArray, s: string): string | null {
  if (m[4]) return `BG_${parseInt(m[4], 10)}_${pad(m[5], 2)}`;
  if (m[7]) return `SB_${parseInt(m[7], 10)}_${pad(m[8], 2)}_${pad(m[9], 3)}`;
  if (m[11]) return `CC_${fold(m[11]).toUpperCase()}_${pad(m[12], 2)}_${pad(m[13], 3)}`;
  if (m[14]) return `ISO_${pad(m[14], 2)}`;
  if (m[16]) return `NOI_${pad(m[16], 2)}`;
  if (OTHER_LIFE.test(s.slice(Math.max(0, m.index! - 80), m.index! + m[1].length))) return null;
  return `CC_${fold(m[17]).toUpperCase()}_${pad(m[20], 2)}_${pad(m[21], 3)}`;
}
/** How a piece of plain text is put on the page: as it is, or with the links of the source that stand in it (Inline). */
type Plain = (s: string, key: string) => ReactNode;
const asIs: Plain = (s) => s;
/** Push one citation (and the character before it) to `out`; returns where the citation ends in `s`. */
function pushCite(out: ReactNode[], s: string, m: RegExpMatchArray, key: string, plain: Plain = asIs): number {
  const from = m.index! + m[1].length;
  let end = m.index! + m[0].length;
  const id = citeId(m, s);
  if (id && (m[3] ?? m[6] ?? m[10] ?? m[15] ?? m[19])) { const c = CLOSE.exec(s.slice(end)); if (c) end += c[0].length; }
  if (m[1]) out.push(plain(m[1], `${key}b`));
  const text = s.slice(from, end); const stars = m[2];
  let body: ReactNode = text;
  if (stars) {
    const shut = text.indexOf(stars, stars.length); const title = text.slice(stars.length, shut);
    body = <>{stars.length === 2 ? <strong>{title}</strong> : <em>{title}</em>}{text.slice(shut + stars.length)}</>;
  }
  out.push(id ? <VerseRef key={key} id={id}>{body}</VerseRef> : <Fragment key={key}>{body}</Fragment>);
  return end;
}
function linkCites(s: string, key: string, plain: Plain = asIs): ReactNode[] {
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of s.matchAll(CITE_ONLY)) {
    if (m.index! < last) continue;
    if (m.index! > last) out.push(plain(s.slice(last, m.index), `${key}s${i}`));
    last = pushCite(out, s, m, `${key}c${i++}`, plain);
  }
  if (last < s.length) out.push(plain(s.slice(last), `${key}e`));
  return out;
}

/** The text as it reads, every link reduced to its label (@/lib/refs), for the callers of RichText. */
export { unwiki };
interface Wiki { id: string | null; label: string }
/** While a line is read, the character PH + i stands for its link i — a character of Unicode's private use area, which
 *  no text of the collection uses (checked over stage 3, stage 4 and the indexes), so that a link inside an *italic*
 *  run (nine places in the prose books: "*mayādhyakṣeṇa prakṛtiḥ … [Bg. 9.10]*") stays inside it. */
const PH = 0xe000, PH_LAST = 0xf8ff;
const PH_ANY = /[\ue000-\uf8ff]/, PH_ALL = /[\ue000-\uf8ff]/g;
/** A link of the source: its label as the file writes it, opening the verse its path names. Brackets around the label
 *  stay outside the link, as they do around every other reference: "(Bg. 10.14)", "[SB 7.5.23]". */
function wikiRef(w: Wiki, key: string): ReactNode {
  const pair = /^\(([^()]+)\)$|^\[([^\][]+)\]$/.exec(w.label);
  const inner = pair ? (pair[1] ?? pair[2]) : w.label;
  if (!w.id || !inner.trim()) return <Fragment key={key}>{linkCites(w.label, key)}</Fragment>;
  return <Fragment key={key}>{pair && w.label[0]}<VerseRef id={w.id}>{inner}</VerseRef>{pair && w.label[w.label.length - 1]}</Fragment>;
}
/** Asterisks that a letter writes as a sign (Inline `notes`): "*" the sign of a note, "***…" a divider. */
interface Sign { sign: string }
const signOf = (s: Sign, key: string): ReactNode => s.sign.length === 1
  ? <sup key={key} title="A sign of the letter: it refers to a note">{s.sign}</sup>
  : <Fragment key={key}>{s.sign}</Fragment>;
/** Inline markdown-ish: **bold**, *italic*, auto-linked scripture citations, and the links of the source shown as their
 *  labels. Nothing of the text is dropped but the link code itself.
 *  `notes`: the text of a letter, whose asterisks are signs, never emphasis (finding A12-10). "… approval to this
 *  book.*" points to the note that the postscript begins with the same sign ("*The picture of my Spiritual Master …"):
 *  each "*" is printed as the file has it, raised as the sign of a note, and two of them on one line no longer set the
 *  words between them in italics (four letters were, over 100–1,350 characters). "**…**" stays bold (three headings);
 *  a run of three or more asterisks (a divider in one letter) is printed as it stands. */
export function Inline({ text: raw, notes = false }: { text: string; notes?: boolean }) {
  const marks: (Wiki | Sign)[] = [];
  const put = (m: Wiki | Sign, asText: string) => {
    if (PH + marks.length > PH_LAST) return asText;
    marks.push(m);
    return String.fromCharCode(PH + marks.length - 1);
  };
  let text = !hasWiki(raw) ? raw : readLinks(raw, (path, label) => put({ id: wikiTarget(path), label }, label));
  if (notes && text.includes("*")) text = text.replace(/\*+/g, (run) => (run.length === 2 ? run : put({ sign: run }, run)));
  const plain: Plain = !marks.length ? asIs : (s, key) => {
    if (!PH_ANY.test(s)) return s;
    const out: ReactNode[] = []; let last = 0; let i = 0;
    for (const m of s.matchAll(PH_ALL)) {
      const w = marks[m[0].charCodeAt(0) - PH];
      if (!w) continue;
      if (m.index! > last) out.push(s.slice(last, m.index));
      out.push("sign" in w ? signOf(w, `${key}n${i++}`) : wikiRef(w, `${key}w${i++}`));
      last = m.index! + 1;
    }
    if (last < s.length) out.push(s.slice(last));
    return <Fragment key={key}>{out}</Fragment>;
  };
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of text.matchAll(TOKENS)) {
    if (m.index! < last) continue;
    if (m.index! > last) out.push(plain(text.slice(last, m.index), `s${i}`));
    const em = m[EM]; const key = `t${i++}`;
    if (!em) { last = pushCite(out, text, m, key, plain); continue; }
    out.push(em.startsWith("**")
      ? <strong key={key}>{linkCites(em.slice(2, -2), key, plain)}</strong>
      : <em key={key}>{linkCites(em.slice(1, -1), key, plain)}</em>);
    last = m.index! + em.length;
  }
  if (last < text.length) out.push(plain(text.slice(last), "end"));
  return <>{out}</>;
}
/** Block text from the corpus: blank-line separated paragraphs; short multi-line blocks render as verse quotes. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={cn("prose-reading", className)}>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        const isVerse = lines.length >= 2 && lines.every((l) => unwiki(l).length < 70);   // measured as the line reads
        return isVerse
          ? <blockquote key={i} className="my-4 border-l-2 border-accent/60 pl-4 italic text-ink/90">{lines.map((l, j) => <div key={j}><Inline text={l} /></div>)}</blockquote>
          : <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}<Inline text={l} /></Fragment>)}</p>;
      })}
    </div>
  );
}
