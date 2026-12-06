import { createContext, memo, useContext, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, Link2, MessageCircle, MessageCircleQuestion } from "lucide-react";
import { Inline, VerseRef } from "@/components/RichText";
import { CITE_RE, citeToId, verseLabel } from "@/lib/refs";
import { cn } from "@/lib/cn";
import { nf } from "@/components/ui";
import type { RawSegment } from "@/lib/types";
import { VERSE_CHIP, nameKey, readTime, segAnchor, showsName, stemRef, voiceOfTurn, type Block, type RefResolver, type Turn, type Voice } from "./lib";

/** Pill styling for a <VerseRef> (its own base utilities would otherwise win over the `.chip` component class). */
export { VERSE_CHIP };

/** Maps any spelling of a cited verse to the id the drawer can open (the talk page provides its own ref list). */
export const RefContext = createContext<RefResolver>(stemRef);

const BRACKET = /(\[[^[\]\n]{1,140}\])/g;
/** The shared reference pattern, which also takes "SB." in a bracket ("[SB. 1.14.43]"); its groups are the same. */
const CITE_T = new RegExp(CITE_RE.source.replace("(SB|", "(SB\\.?|"), "g");
const TIME = /^\d{1,2}:\d{2}(?::\d{2})?$/;
const unbracket = (s: string) => s.replace(/^\[/, "").replace(/\]\.?$/, "").trim();

/* The language of a quoted passage, for screen readers (WCAG 3.1.2): a verse in transliteration is read with Sanskrit
   rules, not English ones. Single terms and names inside an English sentence are left alone. */
const IAST_LETTER = /[āīūṛṝḷṅñṭḍṇśṣḥṁ]/i;
const ENGLISH_WORD = /\b(?:the|and|of|is|are|in|that|this|you|it|we|for|not|with|was|have|there|by|on|they|his|be|as|at|or|from|what|all|will|my|your|means?|because|but|if|so)\b/gi;
export function passageLang(text: string): string | undefined {
  const plain = text.replace(/\[[^\]]*\]/g, " ").replace(/[*_"“”]/g, "");
  const letters = plain.match(/\p{L}/gu)?.length ?? 0;
  if (!letters) return undefined;
  const bengali = plain.match(/[\u0980-\u09FF]/g)?.length ?? 0, devanagari = plain.match(/[\u0900-\u097F]/g)?.length ?? 0;
  if (bengali * 2 > letters) return "bn";
  if (devanagari * 2 > letters) return "hi";
  const words = plain.match(/[\p{L}\p{M}'’-]+/gu) ?? [];
  if (words.length < 4 || !IAST_LETTER.test(plain)) return undefined;
  const english = plain.match(ENGLISH_WORD)?.length ?? 0;
  return english >= 2 && english * 7 > words.length ? undefined : "sa-Latn";
}

/** An emphasis pair; any other asterisk in a transcript is an orphan of the source's markup and is not shown. */
const EMPH = /(\*\*[^*]+\*\*|\*[^*\n]+\*)/;
const dropOrphanStars = (s: string) => (s.includes("*") ? s.split(EMPH).map((p, i) => (i % 2 ? p : p.replace(/\*/g, ""))).join("") : s);
/* A reference whose emphasis does not end right after its title, which the shared matcher cannot see ("*Cc. Madhya*
   22.22", "*Cc* *Madhya* 20.121", "*strī-śūdra-dvijabandhūnāṁ SB* 1.4.25"): the emphasis is made to end after the
   title ("*Cc.* Madhya 22.22", "*strī-śūdra-dvijabandhūnāṁ* SB 1.4.25"), so that the reference links (A2a-20). */
const LILA = String.raw`(?:Ādi|Adi|Madhya|Antya)(?:-l[īi]l[āa])?`;
const CC_SPLIT = new RegExp(String.raw`(\*{1,2})(Cc\.?|CC)\1(\s+)\1(${LILA})\1(?=\s*\d)`, "g");
const CC_WHOLE = new RegExp(String.raw`(\*{1,2})([ \t]*)(Cc\.?|CC)(\s+)(${LILA})\1(?=\s*\d)`, "g");
const TITLE_LAST = new RegExp(String.raw`(^|[\s[(“"‘])(\*{1,2})([^*\s][^*\n]*?)\s+(SB|Bg\.?|(?:Cc\.?|CC)\s+${LILA})\2(?=\s+\d)`, "g");
const unstarTitles = (s: string) => (s.includes("*") ? s.replace(CC_SPLIT, "$1$2$1$3$4").replace(CC_WHOLE, "$2$1$3$1$4$5").replace(TITLE_LAST, "$1$2$3$2 $4") : s);
/** `**bold**`, `*italic*` and linked citations through the shared <Inline> of the reading pages, so a talk links every
 *  spelling they link ("*Bg* 2.13", "Śrīmad-Bhāgavatam (1.2.6)", "Caitanya-caritāmṛta (Antya-līlā 4.174)" …), after
 *  dropping the orphaned asterisks that the transcripts contain. */
const EMPH_ALL = /\*\*[^*]+\*\*|\*[^*\n]+\*/g;
function Md({ text }: { text: string }) {
  const s = unstarTitles(dropOrphanStars(text));
  if (!s.includes("*")) return <Inline text={s} />;
  // An emphasised run with a number in it ("*Bg 4.3*", "**SB 1.2.6**") is set apart, so the citation inside it is linked
  // within the emphasis instead of leaving its stars on the page. Title-only runs ("*Bg* 2.13") stay in the text, where
  // <Inline> reads them together with the number that follows. A quoted passage in transliteration ("*sarva-dharmān
  // parityajya mām ekaṁ śaraṇaṁ vraja*") is set apart too, to carry its language.
  const out: ReactNode[] = []; let last = 0, k = 0;
  for (const m of s.matchAll(EMPH_ALL)) {
    const run = m[0];
    const lang = passageLang(run);
    if (!/\d/.test(run) && !lang) continue;
    const at = m.index ?? 0, bold = run.startsWith("**"), inner = run.slice(bold ? 2 : 1, bold ? -2 : -1);
    if (at > last) out.push(<Inline key={k++} text={s.slice(last, at)} />);
    out.push(bold ? <strong key={k++} lang={lang}><Inline text={inner} /></strong> : <em key={k++} lang={lang}><Inline text={inner} /></em>);
    last = at + run.length;
  }
  if (!out.length) return <Inline text={s} />;
  if (last < s.length) out.push(<Inline key={k++} text={s.slice(last)} />);
  return <>{out}</>;
}

/** Inline corpus text for transcripts: markdown + citations, plus [stage directions], [12:30] time marks and bracketed
 *  citations such as `[*Bg*. *2.13*]` that a plain citation matcher cannot see through the asterisks. */
export function TalkInline({ text }: { text: string }) {
  const resolve = useContext(RefContext);
  const parts = text.split(BRACKET);
  let open = false; // an *italic* run interrupted by a bracket
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 1) {
          const inner = part.slice(1, -1).trim();
          const plain = inner.replace(/\*/g, "").replace(/\s+/g, " ");
          const cites = [...plain.matchAll(CITE_T)];
          if (cites.length === 1) return <VerseRef key={i} id={resolve(citeToId(cites[0]))} className={cn("mx-0.5 whitespace-nowrap", CITE_CHIP, "no-underline hover:underline")}>[{plain}]</VerseRef>;
          if (cites.length > 1) return <span key={i} className={cn("mx-0.5", CITE_CHIP)}>[<CiteLinks plain={plain} cites={cites} resolve={resolve} />]</span>;
          if (TIME.test(plain)) return <span key={i} className="mx-1 rounded bg-raised px-1.5 py-px font-sans text-[0.68em] not-italic tabular-nums text-faint" title="Position in the recording">[{plain}]</span>;
          return <span key={i} className="font-sans text-[0.78em] italic text-faint">[<Md text={inner} />]</span>;
        }
        if (!part) return null;
        let s = part;
        if (open) { if (s.startsWith("*") && !s.startsWith("**")) { s = s.slice(1); open = false; } else s = `*${s}`; }
        const singles = s.replace(/\*\*/g, "").split("*").length - 1;
        open = singles % 2 === 1;
        if (open) s = `${s}*`;
        return <Md key={i} text={s} />;
      })}
    </>
  );
}

const CITE_CHIP = "rounded-md bg-accent-soft px-1.5 py-px font-sans text-[0.72em] font-medium not-italic text-accent";
/** A bracket that holds more than one reference ("[SB 4.8.41, Cc. Ādi 1.90]"): each opens its own verse. */
function CiteLinks({ plain, cites, resolve }: { plain: string; cites: RegExpMatchArray[]; resolve: RefResolver }) {
  const out: ReactNode[] = []; let last = 0;
  cites.forEach((m, k) => {
    const at = m.index ?? 0;
    if (at > last) out.push(plain.slice(last, at));
    out.push(<VerseRef key={k} id={resolve(citeToId(m))} className="text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent">{m[0]}</VerseRef>);
    last = at + m[0].length;
  });
  if (last < plain.length) out.push(plain.slice(last));
  return <>{out}</>;
}

/** The reference the transcript sets under a verse, with its brackets ("[Bg. 18.44]"). */
function CiteTag({ cite }: { cite: string }) {
  const resolve = useContext(RefContext);
  const plain = cite.replace(/\*/g, "").replace(/\s+/g, " ");
  const cites = [...plain.matchAll(CITE_T)];
  if (cites.length === 1) return <VerseRef id={resolve(citeToId(cites[0]))} className="font-sans text-xs font-medium not-italic text-accent">{plain}</VerseRef>;
  if (cites.length > 1) return <span className="font-sans text-xs font-medium not-italic text-muted"><CiteLinks plain={plain} cites={cites} resolve={resolve} /></span>;
  return <span className="font-sans text-xs not-italic text-muted"><Md text={cite} /></span>;
}

/** A note set apart between two rules ("[break]"). A reference in it opens its verse: "[Bg 9.33]" that opens a part
 *  when the verse it names ends the part before, "[asks a question about Bg. 6.47]" (A2a-20). */
function NoteText({ text }: { text: string }) {
  const resolve = useContext(RefContext);
  const plain = text.replace(/\*/g, "").replace(/\s+/g, " ");
  const cites = [...plain.matchAll(CITE_T)];
  return cites.length ? <span><CiteLinks plain={plain} cites={cites} resolve={resolve} /></span> : <span><Md text={text} /></span>;
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case "verse":
      return (
        <figure className="my-5 overflow-hidden rounded-2xl border border-verses/25 bg-verses/[0.07] px-5 py-4 sm:px-6">
          <div lang={passageLang(b.lines.join(" "))} className="font-serif text-[1.02em] italic leading-[1.7] text-ink">
            {b.lines.map((l, i) => <div key={i} className="pl-5 -indent-5"><TalkInline text={l} /></div>)}
          </div>
          {b.cite && <figcaption className="mt-2.5 flex items-center gap-2"><span className="h-px w-6 bg-verses/50" /><CiteTag cite={b.cite} /></figcaption>}
        </figure>
      );
    case "tr": {
      // the brackets around the whole translation are printed here, outside <TalkInline>, which would read a short
      // translation in its brackets as a stage direction and set it small and faint
      const m = b.text.match(/^\[([\s\S]*)\]([.,;:]?)$/);
      const paras = (m ? m[1].trim() : b.text).split(/\n{2,}/);
      return (
        <blockquote className="my-4 border-l-2 border-accent/50 pl-4 text-[0.94em] leading-[1.65] text-muted">
          <div data-nofind className="label mb-0.5">Translation</div>
          {paras.map((p, i) => (
            <p key={i} lang={paraLang(p)} className="!mb-2 last:!mb-0">
              {m && i === 0 && "["}<TalkInline text={p.replace(/\n/g, " ")} />{m && i === paras.length - 1 && `]${m[2]}`}
            </p>
          ))}
        </blockquote>
      );
    }
    case "head":
      return <h2 className="mb-3 mt-8 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-muted">{b.text}</h2>;
    case "note":
      return (
        <div className="my-4 flex items-center gap-3 font-sans text-xs italic text-faint" role="note">
          <span className="h-px flex-1 bg-line" />
          {TIME.test(unbracket(b.text)) ? <span className="not-italic tabular-nums">{b.text}</span> : <NoteText text={b.text} />}
          <span className="h-px flex-1 bg-line" />
        </div>
      );
    default:
      return <p lang={paraLang(b.text)}><TalkInline text={b.text} /></p>;
  }
}
/** A whole paragraph in another script (the Hindi transcripts) carries its language; an English one carries none. */
const paraLang = (text: string) => (/[\u0900-\u09FF]/.test(text) ? passageLang(text) : undefined);

/** The name of a speaker as the page shows it (the transcripts write "Prabhupāda"). */
export const voiceName = (v: Pick<Voice, "name" | "isP">) => (v.isP ? P_NAME : v.name);
const P_NAME = "Śrīla Prabhupāda";

/** A speaker's name as a chip. People are not collections, so the chip is grey; only Śrīla Prabhupāda's is the accent. */
export function NameChip({ voice, href, className }: { voice: Voice; href?: string; className?: string }) {
  const chip = (
    <span className={cn("inline-flex max-w-full items-center rounded-full px-2 py-0.5 font-sans text-xs font-medium", voice.isP ? "bg-accent-soft text-accent" : "bg-raised text-muted", className)}>
      <span className="truncate">{voiceName(voice)}</span>
    </span>
  );
  return href ? <Link to={href} title={`${voice.name} — letters and talks`} className="inline-flex max-w-full rounded-full underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-accent [&>span]:hover:text-ink">{chip}</Link> : chip;
}

/** One turn of a talk (exported for pages that show passages of several talks side by side, such as /compare/:id).
 *  Śrīla Prabhupāda's words and words the transcript marks for no one are running text; the others' words are replies.
 *  `data-voice` (P · other · none) and `data-speaker` say under whom the words stand, `data-name` marks the name shown
 *  above them; scripts/qa/fidelity/talks.mjs reads these to prove every page against its file. */
export const TurnView = memo(function TurnView({ turn, voice, showName, href, dim }: { turn: Turn; voice: Voice; showName: boolean; href?: string; dim: boolean }) {
  const blocks = turn.blocks.map((b, i) => <BlockView key={i} b={b} />);
  if (turn.isP || !turn.speaker) {
    // the transcript's own heading over the Hindi rendering is nobody's words: no note about a speaker over it alone
    const headOnly = turn.blocks.every((b) => b.t === "head");
    return (
      <div data-voice={turn.isP ? "P" : "none"} data-speaker={turn.speaker} className={cn("transition-opacity duration-300", dim && "opacity-30")}>
        {showName && !headOnly && (turn.isP
          ? <div data-name className="mb-1 mt-5 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-accent sm:text-[11px]">{P_NAME}</div>
          : <div data-nofind className="mb-1 mt-5 font-sans text-xs italic text-muted">Speaker not marked in the transcript</div>)}
        <div className="prose-reading text-ink [&>p:last-child]:mb-3">{blocks}</div>
      </div>
    );
  }
  return (
    <div data-voice="other" data-speaker={turn.speaker} className={cn("ml-4 transition-opacity duration-300 sm:ml-10", showName ? "mt-4" : "mt-1.5", "mb-3", dim && "opacity-30")}>
      {showName && <div data-name className="mb-1 pl-1"><NameChip voice={voice} href={href} /></div>}
      <div className="w-fit max-w-full rounded-2xl rounded-tl-md border border-line bg-raised/50 px-4 py-2.5 font-serif leading-[1.6] text-ink/90 [&_p]:mb-2 [&_p:last-child]:mb-0"
        style={{ fontSize: "calc(1rem * var(--reading-scale, 1))" }}>
        {blocks}
      </div>
    </div>
  );
});

export interface SegmentProps {
  seg: RawSegment; turns: Turn[]; refs: string[]; voices: Map<string, Voice>; links: Map<string, string>;
  dialogue: boolean; focus: string | null; onlyP: boolean; flash: boolean;
}
/** One transcript segment: anchor header (#S01), verse chips, then its turns as a dialogue. */
export const SegmentView = memo(function SegmentView({ seg, turns, refs, voices, links, dialogue, focus, onlyP, flash }: SegmentProps) {
  const [copied, setCopied] = useState(false);
  const n = seg.segment_index;
  const anchor = segAnchor(n);
  const copy = () => {
    const url = `${window.location.origin}${window.location.pathname}#${anchor}`;
    window.history.replaceState(window.history.state, "", `#${anchor}`);
    void navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopied(true); window.setTimeout(() => setCopied(false), 1600);
  };
  let prev: string | null = null;
  let hidden = 0, hiddenUnmarked = 0;
  const out: ReactNode[] = [];
  const flushHidden = (key: string) => {
    if (!hidden && !hiddenUnmarked) return;
    const what = [hidden ? `${hidden} ${hidden === 1 ? "reply" : "replies"} from others` : "",
      hiddenUnmarked ? `${hiddenUnmarked} ${hiddenUnmarked === 1 ? "passage" : "passages"} without a speaker mark` : ""].filter(Boolean).join(" and ");
    out.push(<div key={key} data-nofind className="my-2 ml-4 flex items-center gap-2 font-sans text-xs text-faint sm:ml-10"><MessageCircle className="size-3" aria-hidden />{what} hidden</div>);
    hidden = 0; hiddenUnmarked = 0;
  };
  for (const t of turns) {
    const key = nameKey(t.speaker);
    if (onlyP && !t.isP) { if (t.speaker) hidden++; else hiddenUnmarked++; prev = key; continue; }
    flushHidden(`h${t.key}`);
    out.push(<TurnView key={t.key} turn={t} voice={voiceOfTurn(voices, t)} href={t.speaker ? links.get(key) : undefined} showName={showsName(t, prev, dialogue)} dim={!!focus && focus !== key} />);
    prev = key;
  }
  flushHidden("hend");
  return (
    <section id={anchor} data-seg={n} aria-label={`Segment ${n}`}
      className={cn("-mx-3 scroll-mt-32 rounded-3xl px-3 pb-2 transition-[background-color,box-shadow] duration-700 sm:-mx-5 sm:px-5", flash ? "bg-accent-soft/70 shadow-[0_0_0_1px_var(--accent)]" : "bg-transparent")}>
      <header data-nofind className="group flex flex-wrap items-center gap-x-3 gap-y-1 pb-3 pt-7 font-sans">
        <button type="button" onClick={copy} aria-label={`${copied ? "Copied" : anchor}: copy link to segment ${n}`} title="Copy link to this segment"
          className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold tabular-nums tracking-wider text-muted hover:border-accent hover:text-accent max-sm:min-h-11 max-sm:px-3 print:border-0 print:bg-transparent print:px-0">
          {copied ? <Check className="size-3 print:hidden" /> : <Link2 className="size-3 print:hidden" />}{copied ? "Copied" : anchor}
        </button>
        <span className="h-px min-w-6 flex-1 bg-line" />
        {refs.slice(0, 6).map((r) => <VerseRef key={r} id={r} className={cn(VERSE_CHIP, "max-sm:min-h-11 max-sm:items-center max-sm:px-3")}>{verseLabel(r)}</VerseRef>)}
        {refs.length > 6 && <span className="text-xs text-faint">+{refs.length - 6}</span>}
        {seg.has_audience_qa && <span className="chip"><MessageCircleQuestion className="size-3" aria-hidden />Q&amp;A</span>}
        <span className="text-xs tabular-nums text-faint">{nf(seg.word_count)} words · {readTime(seg.word_count)}</span>
      </header>
      {out}
    </section>
  );
});
