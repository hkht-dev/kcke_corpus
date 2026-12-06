import { Fragment, type ReactNode, type SyntheticEvent } from "react";
import { fold } from "@/lib/refs";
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
   never "*", so an emphasised run that is a whole citation ("*Bg 4.3*") is taken as emphasis and linked inside it. */
const T_BG = String.raw`Bhagavad-g[īi]t[āa]|Bg\.?|BG`;
const T_SB = String.raw`Śrīmad-Bhāgavatam|Srimad-Bhagavatam|Bh[āa]gavatam|Bh[āa]g\.?|SB`;
const T_CC = String.raw`(?:Śrī\s+)?Caitanya-carit[āa]mṛta|Cc\.?|CC`;
const OPEN = String.raw`,?\s*(\(\s*)?`; // an optional comma, then an optional opening bracket
const CITE = String.raw`(^|[^\p{L}\p{N}_*])(\*{0,2})(?:(?:${T_BG})\2${OPEN}(\d{1,2})\.(\d{1,2})|(?:${T_SB})\2${OPEN}(\d{1,2})\.(\d{1,2})\.(\d{1,3})|(?:${T_CC})\2${OPEN}(Ādi|Adi|Madhya|Antya)(?:-l[īi]l[āa])?\s*(\d{1,2})\.(\d{1,3}))`;
const CITE_ONLY = new RegExp(CITE, "gu");
const TOKENS = new RegExp(String.raw`${CITE}|(\*\*[^*]+\*\*|\*[^*\n]+\*)`, "gu"); // group 14: **bold** or *italic*
/** What closes a bracketed citation: ")" or "-20)", ", 21)", " and 10.15.14)". */
const CLOSE = /^(?:\s*(?:[-–,]|and)\s*\d{1,3}(?:\.\d{1,3}){0,2})*\s*\)/;
const pad = (s: string, n: number) => String(parseInt(s, 10)).padStart(n, "0");
/** File stems: BG_{chapter}_{verse:02}, SB_{canto}_{chapter:02}_{verse:03}, CC_{LILA}_{chapter:02}_{verse:03}. */
function citeId(m: RegExpMatchArray): string {
  if (m[4]) return `BG_${parseInt(m[4], 10)}_${pad(m[5], 2)}`;
  if (m[7]) return `SB_${parseInt(m[7], 10)}_${pad(m[8], 2)}_${pad(m[9], 3)}`;
  return `CC_${fold(m[11]).toUpperCase()}_${pad(m[12], 2)}_${pad(m[13], 3)}`;
}
/** How a piece of plain text is put on the page: as it is, or with the links of the source that stand in it (Inline). */
type Plain = (s: string, key: string) => ReactNode;
const asIs: Plain = (s) => s;
/** Push one citation (and the character before it) to `out`; returns where the citation ends in `s`. */
function pushCite(out: ReactNode[], s: string, m: RegExpMatchArray, key: string, plain: Plain = asIs): number {
  const from = m.index! + m[1].length;
  let end = m.index! + m[0].length;
  if (m[3] ?? m[6] ?? m[10]) { const c = CLOSE.exec(s.slice(end)); if (c) end += c[0].length; }
  if (m[1]) out.push(plain(m[1], `${key}b`));
  const text = s.slice(from, end); const stars = m[2];
  let body: ReactNode = text;
  if (stars) {
    const shut = text.indexOf(stars, stars.length); const title = text.slice(stars.length, shut);
    body = <>{stars.length === 2 ? <strong>{title}</strong> : <em>{title}</em>}{text.slice(shut + stars.length)}</>;
  }
  out.push(<VerseRef key={key} id={citeId(m)}>{body}</VerseRef>);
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

/* ---------- the link code of the source ---------- */
/** Link code that the source's conversion left in the text: 3,221 links in 1,550 verse files and 88 prose chapters
 *  (counted over the stage 3 mirror, 6 Dec 2026) — "[[bg/11/39|(Bg. 11.39)]]" and, with the label in square brackets,
 *  "[[sb/2/3/19|[SB 2.3.19] ]]". The page shows the label and links it to the verse the path names (wikiTarget).
 *  Read as the search index reads it (scripts/build_search.mjs, WIKI and plain()): a path has no space in it, so the
 *  "[[Someone may say …" of 18 talk passages — words of the transcript — is left alone. Group 3: closing brackets
 *  between the label and the link's "]]" — a "]" that ends a bracket the text opened before the link stays on the page
 *  ("hearing [*śravaṇaṁ kīrtanaṁ viṣṇoḥ* [[sb/7/5/23|SB 7.5.23] ]]," in SB 10.6.3; "[\"Hari, Kṛṣṇa, is constantly to
 *  be praised\" … [[cc/adi/17/31|[Cc. Ādi 17.31] ] ]]" in The Science of Self-Realization); any other is the
 *  conversion's own and is not shown. */
const WIKI = /\[\[([^\s\][|]+)\|\s*((?:[^\][]|\[[^\][]*\])*?)(\]*)\s*\]\]/g;
/** What is left of a link whose other end the source lost: the opening of a link written around another link
 *  ("[[bg/2/13|[[bg/2/13|(Bg. 2.13)]]] ]]", once) and a closing "]]" right after a label that closes no bracket of the
 *  text ("(Bg. 15.15)]]", twice). */
const WIKI_OPEN = /\[\[[^\s\][|]+\|/g;
const WIKI_CLOSE = /(\([^()\n]{2,40}\)|\[[^\][\n]{2,40}\])\s?\]\](?!\])/g;
/** How many square brackets the text has opened and not closed, after `s`, from `depth` before it. */
function depthAfter(depth: number, s: string): number {
  for (const c of s) depth = c === "[" ? depth + 1 : c === "]" ? Math.max(0, depth - 1) : depth;
  return depth;
}
/** The text with each link replaced by what `put` makes of it (path, label without its outer spaces) and the link
 *  code that lost its other end taken out. One reading for the page (Inline) and for plain text (unwiki). */
function readLinks(raw: string, put: (path: string, label: string) => string): string {
  let depth = 0, at = 0;
  const text = raw.replace(WIKI, (all: string, path: string, label: string, extra: string, offset: number) => {
    depth = depthAfter(depth, raw.slice(at, offset).replace(WIKI_OPEN, ""));
    at = offset + all.length;
    const l = label.trim(), keep = extra.slice(0, depth);
    depth = depthAfter(depthAfter(depth, l), keep);
    return put(path, l) + keep;
  }).replace(WIKI_OPEN, "");
  return text.replace(WIKI_CLOSE, (all: string, label: string, offset: number) => (depthAfter(0, text.slice(0, offset) + label) >= 2 ? all : label));
}
const hasWiki = (s: string) => s.includes("[[") || s.includes("]]");
const num = (s: string | undefined) => (s && /^\d/.test(s) ? parseInt(s, 10) : NaN);
const p2 = (n: number) => String(n).padStart(2, "0");
const p3 = (n: number) => String(n).padStart(3, "0");
/** The verse a link's path names, as a file stem: "bg/4/9" → BG_4_09; "sb/7/5/23-24" → SB_7_05_023 (a group of verses
 *  lives in the file of its first; the drawer finds the group of any verse in it); "cc/madhya/22/31" →
 *  CC_MADHYA_22_031; "iso/1" → ISO_01; "iso/0b", the Invocation → ISO_00; "noi/2" → NOI_02; "Bhāg./2/3/10" →
 *  SB_2_03_010. Anything else → null, and the label is read like any other text.
 *  The path is the target, not the number in the label: in 19 of the 3,221 links the label carries a slip of the source
 *  and the path names the verse that is quoted — "[Bg. 9.59]" (nine times; the Gītā's ninth chapter has 34 verses) for
 *  Bg. 2.59, "[Cc. Antya 20.29, Śikṣāṣṭaka 5]" (nine) for Antya 20.32 ("ayi nanda-tanuja"), "(Bg. 6.28)" for Bg. 6.27
 *  ("praśānta-manasaṁ"). Every one of the 3,221 paths names a verse of the library. */
export function wikiTarget(path: string): string | null {
  const [head, ...rest] = path.split("/");
  const book = fold(head ?? "").replace(/\.$/, "");
  if (book === "cc") {
    const lila = fold(rest[0] ?? ""), c = num(rest[1]), v = num(rest[2]);
    return rest.length === 3 && /^(adi|madhya|antya)$/.test(lila) && c >= 0 && v >= 0 ? `CC_${lila.toUpperCase()}_${p2(c)}_${p3(v)}` : null;
  }
  const n = rest.map(num);
  if (!n.length || n.some(Number.isNaN)) return null;
  if (book === "bg" && n.length === 2) return `BG_${n[0]}_${p2(n[1])}`;
  if ((book === "sb" || book === "bhag") && n.length === 3) return `SB_${n[0]}_${p2(n[1])}_${p3(n[2])}`;
  if ((book === "iso" || book === "noi") && n.length === 1) return `${book.toUpperCase()}_${p2(n[0])}`;
  return null;
}
/** The text as it reads, every link reduced to its label — for measuring a line, and for places that show the text
 *  plain (an excerpt, a list). The same words as the search index's plain() gives, as far as link code goes. */
export function unwiki(text: string): string {
  return hasWiki(text) ? readLinks(text, (_path, label) => label) : text;
}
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
/** Inline markdown-ish: **bold**, *italic*, auto-linked scripture citations, and the links of the source shown as their
 *  labels. Nothing of the text is dropped but the link code itself. */
export function Inline({ text: raw }: { text: string }) {
  const links: Wiki[] = [];
  const text = !hasWiki(raw) ? raw : readLinks(raw, (path, label) => {
    if (PH + links.length > PH_LAST) return label;
    links.push({ id: wikiTarget(path), label });
    return String.fromCharCode(PH + links.length - 1);
  });
  const plain: Plain = !links.length ? asIs : (s, key) => {
    if (!PH_ANY.test(s)) return s;
    const out: ReactNode[] = []; let last = 0; let i = 0;
    for (const m of s.matchAll(PH_ALL)) {
      const w = links[m[0].charCodeAt(0) - PH];
      if (!w) continue;
      if (m.index! > last) out.push(s.slice(last, m.index));
      out.push(wikiRef(w, `${key}w${i++}`));
      last = m.index! + 1;
    }
    if (last < s.length) out.push(s.slice(last));
    return <Fragment key={key}>{out}</Fragment>;
  };
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of text.matchAll(TOKENS)) {
    if (m.index! < last) continue;
    if (m.index! > last) out.push(plain(text.slice(last, m.index), `s${i}`));
    const em = m[14]; const key = `t${i++}`;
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
