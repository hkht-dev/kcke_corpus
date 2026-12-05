import { Fragment, type ReactNode } from "react";
import { CITE_RE, citeToId } from "@/lib/refs";
import { useUi } from "@/lib/store";
import { cn } from "@/lib/cn";

/** A clickable scripture reference: opens the verse in the global side drawer (keeps the reader's place). */
export function VerseRef({ id, children, className }: { id: string; children?: ReactNode; className?: string }) {
  const open = useUi((s) => s.openVerse);
  return (
    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(id); }}
      className={cn("inline rounded px-0.5 text-accent underline decoration-accent/40 decoration-dotted underline-offset-4 hover:decoration-solid", className)}>
      {children}
    </button>
  );
}

function linkCites(s: string, key: string): ReactNode[] {
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of s.matchAll(CITE_RE)) {
    if (m.index! > last) out.push(s.slice(last, m.index));
    out.push(<VerseRef key={`${key}c${i++}`} id={citeToId(m)}>{m[0]}</VerseRef>);
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
/** Inline markdown-ish: **bold**, *italic*, and auto-linked scripture citations. */
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g);
  return <>{parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i}>{linkCites(p.slice(2, -2), `b${i}`)}</strong>;
    if (p.startsWith("*") && p.endsWith("*") && p.length > 2) return <em key={i}>{linkCites(p.slice(1, -1), `i${i}`)}</em>;
    return <Fragment key={i}>{linkCites(p, `t${i}`)}</Fragment>;
  })}</>;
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
