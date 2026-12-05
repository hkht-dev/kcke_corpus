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
    <span role="button" tabIndex={0} onClick={go} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") go(e); }}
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
/** Push one citation (and the character before it) to `out`; returns where the citation ends in `s`. */
function pushCite(out: ReactNode[], s: string, m: RegExpMatchArray, key: string): number {
  const from = m.index! + m[1].length;
  let end = m.index! + m[0].length;
  if (m[3] ?? m[6] ?? m[10]) { const c = CLOSE.exec(s.slice(end)); if (c) end += c[0].length; }
  if (m[1]) out.push(m[1]);
  const text = s.slice(from, end); const stars = m[2];
  let body: ReactNode = text;
  if (stars) {
    const shut = text.indexOf(stars, stars.length); const title = text.slice(stars.length, shut);
    body = <>{stars.length === 2 ? <strong>{title}</strong> : <em>{title}</em>}{text.slice(shut + stars.length)}</>;
  }
  out.push(<VerseRef key={key} id={citeId(m)}>{body}</VerseRef>);
  return end;
}
function linkCites(s: string, key: string): ReactNode[] {
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of s.matchAll(CITE_ONLY)) {
    if (m.index! < last) continue;
    if (m.index! > last) out.push(s.slice(last, m.index));
    last = pushCite(out, s, m, `${key}c${i++}`);
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
/** Wiki-link markup left in the source text by its conversion: "[[bg/11/39|(Bg. 11.39)]]" (1,687 times in 1,127 verse
 *  and prose files). Only its label is shown; the citation in the label is then linked like any other. */
const WIKI = /\[\[[^\]|]*\|([^\][]*)\]\]/g;
/** Inline markdown-ish: **bold**, *italic*, and auto-linked scripture citations. */
export function Inline({ text: raw }: { text: string }) {
  const text = raw.includes("[[") ? raw.replace(WIKI, "$1") : raw;
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of text.matchAll(TOKENS)) {
    if (m.index! < last) continue;
    if (m.index! > last) out.push(text.slice(last, m.index));
    const em = m[14]; const key = `t${i++}`;
    if (!em) { last = pushCite(out, text, m, key); continue; }
    out.push(em.startsWith("**")
      ? <strong key={key}>{linkCites(em.slice(2, -2), key)}</strong>
      : <em key={key}>{linkCites(em.slice(1, -1), key)}</em>);
    last = m.index! + em.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
/** Block text from the corpus: blank-line separated paragraphs; short multi-line blocks render as verse quotes. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={cn("prose-reading", className)}>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        const isVerse = lines.length >= 2 && lines.every((l) => l.length < 70);
        return isVerse
          ? <blockquote key={i} className="my-4 border-l-2 border-accent/60 pl-4 italic text-ink/90">{lines.map((l, j) => <div key={j}><Inline text={l} /></div>)}</blockquote>
          : <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}<Inline text={l} /></Fragment>)}</p>;
      })}
    </div>
  );
}
